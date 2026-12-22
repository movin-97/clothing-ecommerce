// ==============================================================================
// ELAVIN FASHION HUB — Supabase Edge Function: razorpay-webhook
// Idempotent Webhook Processing, Raw Body HMAC Validation,
// Structured Diagnostic Logging, Strict Payment Attempt Isolation &
// Exact-Once Sales Order Finalization
// ==============================================================================

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { isExactPaiseMatch, rupeesToPaise } from '../_shared/checkout-money.ts';

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return result === 0;
}

async function computeHmacSha256(secret: string, message: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const signature = await crypto.subtle.sign('HMAC', key, enc.encode(message));
  return Array.from(new Uint8Array(signature))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

interface DiagnosticLog {
  event: string;
  eventId: string;
  razorpayOrderId: string | null;
  razorpayPaymentId: string | null;
  checkoutSessionId: string | null;
  paymentAttemptId: string | null;
  prevAttemptStatus: string | null;
  newAttemptStatus: string | null;
  prevCheckoutStatus: string | null;
  newCheckoutStatus: string | null;
  finalizationAttempted: boolean;
  finalizationSucceeded: boolean;
  rejectionReason: string | null;
}

function logDiagnostic(diag: DiagnosticLog) {
  console.log(JSON.stringify({ source: 'razorpay-webhook', ...diag }));
}

interface RazorpayPaymentApiEntity {
  id: string;
  status: string;
  captured?: boolean;
  amount: number;
  currency: string;
  order_id: string;
  method?: string;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return new Response('Method Not Allowed', { status: 405 });
  }

  let retryContext: { client: ReturnType<typeof createClient>; eventId: string } | null = null;
  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    const webhookSecret = Deno.env.get('RAZORPAY_WEBHOOK_SECRET') ?? '';
    const razorpayKeyId =
      Deno.env.get('RAZORPAY_KEY_ID') || Deno.env.get('NEXT_PUBLIC_RAZORPAY_KEY_ID') || '';
    const razorpayKeySecret = Deno.env.get('RAZORPAY_KEY_SECRET') ?? '';
    const basicAuth =
      razorpayKeyId && razorpayKeySecret ? btoa(`${razorpayKeyId}:${razorpayKeySecret}`) : null;

    const receivedSignature = req.headers.get('x-razorpay-signature');
    if (!webhookSecret || !receivedSignature) {
      return new Response('Bad Request: Missing signature', { status: 400 });
    }

    // 1. Mandatory Raw HTTP Body HMAC-SHA256 Signature Validation
    const rawBody = await req.text();
    const expectedSignature = await computeHmacSha256(webhookSecret, rawBody);
    if (!timingSafeEqual(expectedSignature.toLowerCase(), receivedSignature.toLowerCase())) {
      return new Response('Invalid signature', { status: 400 });
    }

    const event = JSON.parse(rawBody);
    const headerEventId = req.headers.get('x-razorpay-event-id')?.trim();
    const eventId = headerEventId || String(event?.id || '').trim();
    const eventType = String(event?.event || '').trim();

    if (!eventId || !eventType || !/^[a-zA-Z0-9_.-]{1,128}$/.test(eventId)) {
      return new Response('Missing or invalid event id or type', { status: 400 });
    }

    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

    // 2. Durable Idempotency Check via payment_events (safe parameterized equality checks)
    const { data: existingById, error: existingByIdError } = await supabaseAdmin
      .from('payment_events')
      .select('id, processing_status, processing_started_at')
      .eq('id', eventId)
      .maybeSingle();

    const { data: existingByRzpId, error: existingByRzpIdError } = existingById
      ? { data: null, error: null }
      : await supabaseAdmin
          .from('payment_events')
          .select('id, processing_status, processing_started_at')
          .eq('razorpay_event_id', eventId)
          .maybeSingle();

    const existingEvent = existingById || existingByRzpId;
    const existingEventError = existingByIdError || existingByRzpIdError;

    if (existingEventError) return new Response('Unable to check event ledger; retry delivery.', { status: 503 });

    let eventReclaimed = false;
    if (existingEvent) {
      if (existingEvent.processing_status === 'PROCESSING') {
        const staleBefore = new Date(Date.now() - 5 * 60 * 1000).toISOString();
        const isStale = !existingEvent.processing_started_at || existingEvent.processing_started_at < staleBefore;
        if (!isStale) return new Response('Event is already processing; retry delivery.', { status: 503 });
        const { data: reclaimedEvent } = await supabaseAdmin
          .from('payment_events')
          .update({ processing_started_at: new Date().toISOString() })
          .eq('id', existingEvent.id)
          .eq('processing_status', 'PROCESSING')
          .lt('processing_started_at', staleBefore)
          .select('id')
          .maybeSingle();
        if (!reclaimedEvent) return new Response('Event is already processing; retry delivery.', { status: 503 });
        retryContext = { client: supabaseAdmin, eventId: String(existingEvent.id) };
        eventReclaimed = true;
      } else {
      logDiagnostic({
        event: eventType,
        eventId,
        razorpayOrderId: null,
        razorpayPaymentId: null,
        checkoutSessionId: null,
        paymentAttemptId: null,
        prevAttemptStatus: null,
        newAttemptStatus: null,
        prevCheckoutStatus: null,
        newCheckoutStatus: null,
        finalizationAttempted: false,
        finalizationSucceeded: false,
        rejectionReason: 'duplicate_event_id',
      });
      return new Response('OK (Duplicate)', { status: 200 });
      }
    }

    let insertError: { code?: string } | null = null;
    if (!eventReclaimed) {
      const result = await supabaseAdmin.from('payment_events').insert({
        id: eventId,
        razorpay_event_id: eventId,
        type: eventType,
        payload: event,
        processing_status: 'PROCESSING',
        processing_started_at: new Date().toISOString(),
        processed_at: new Date().toISOString(),
      });
      insertError = result.error;
    }

    if (insertError) {
        if (insertError.code === '23505') {
        return new Response('Event is already processing; retry delivery.', { status: 503 });
      }
      return new Response('Failed to log event', { status: 500 });
    }
    retryContext = { client: supabaseAdmin, eventId };

    const markEventProcessed = async (): Promise<boolean> => {
      const { error } = await supabaseAdmin
        .from('payment_events')
        .update({ processing_status: 'PROCESSED', processing_started_at: null, processed_at: new Date().toISOString() })
        .eq('id', eventId);
      if (error) {
        await supabaseAdmin.from('payment_events').delete().eq('id', eventId);
        retryContext = null;
        return false;
      }
      retryContext = null;
      return true;
    };
    const retryEvent = async (message: string): Promise<Response> => {
      const { error } = await supabaseAdmin.from('payment_events').delete().eq('id', eventId);
      if (error) console.error('[razorpayWebhook] Failed to release event for retry.');
      retryContext = null;
      return new Response(message, { status: 500 });
    };

    const payload = event.payload;
    const paymentEntity = payload?.payment?.entity;
    const orderEntity = payload?.order?.entity;
    const rzpOrderId = String(paymentEntity?.order_id ?? orderEntity?.id ?? '').trim() || null;
    const rzpPaymentId = paymentEntity?.id ? String(paymentEntity.id).trim() : null;
    const paymentMethod = paymentEntity?.method ? String(paymentEntity.method) : 'RAZORPAY';

    if (rzpOrderId) {
      // Locate exact Payment Attempt & Checkout Session for this Razorpay Order ID
      const { data: attemptRow } = await supabaseAdmin
        .from('payment_attempts')
        .select('*')
        .eq('razorpay_order_id', rzpOrderId)
        .order('attempt_number', { ascending: false })
        .limit(1)
        .maybeSingle();

      let session: Record<string, unknown> | null = null;
      if (attemptRow?.checkout_session_id) {
        const { data: sRow } = await supabaseAdmin
          .from('checkout_sessions')
          .select('*')
          .eq('id', attemptRow.checkout_session_id)
          .maybeSingle();
        session = sRow as Record<string, unknown> | null;
      } else {
        const { data: sRow } = await supabaseAdmin
          .from('checkout_sessions')
          .select('*')
          .eq('current_razorpay_order_id', rzpOrderId)
          .maybeSingle();
        session = sRow as Record<string, unknown> | null;
      }

      const prevAttemptStatus = attemptRow ? String(attemptRow.status) : null;
      const prevCheckoutStatus = session ? String(session.status) : null;
      const attemptId = attemptRow ? String(attemptRow.id) : null;
      const sessionId = session ? String(session.id) : null;

      // ------------------------------------------------------------------------
      // EVENT: payment.captured / order.paid
      // ------------------------------------------------------------------------
      if (eventType === 'payment.captured' || eventType === 'order.paid') {
        if (session) {
          const expectedPaise = rupeesToPaise(String(session.estimated_total));
          let verifiedPaymentId = rzpPaymentId;
          let verifiedStatus = String(paymentEntity?.status || '').toLowerCase();
          let verifiedCaptured = paymentEntity?.captured === true || verifiedStatus === 'captured';
          let verifiedAmount = Number(paymentEntity?.amount ?? orderEntity?.amount_paid ?? 0);
          let verifiedCurrency = String(
            paymentEntity?.currency ?? orderEntity?.currency ?? 'INR'
          ).toUpperCase();
          let verifiedMethod = paymentMethod;

          // Authoritative Razorpay REST API check when credentials are configured
          if (basicAuth && verifiedPaymentId) {
            try {
              const apiRes = await fetch(
                `https://api.razorpay.com/v1/payments/${verifiedPaymentId}`,
                { headers: { Authorization: `Basic ${basicAuth}` } }
              );
              if (apiRes.ok) {
                const apiPay = (await apiRes.json()) as RazorpayPaymentApiEntity;
                if (apiPay.order_id && apiPay.order_id !== rzpOrderId) {
                  logDiagnostic({
                    event: eventType,
                    eventId,
                    razorpayOrderId: rzpOrderId,
                    razorpayPaymentId: verifiedPaymentId,
                    checkoutSessionId: sessionId,
                    paymentAttemptId: attemptId,
                    prevAttemptStatus,
                    newAttemptStatus: prevAttemptStatus,
                    prevCheckoutStatus,
                    newCheckoutStatus: prevCheckoutStatus,
                    finalizationAttempted: false,
                    finalizationSucceeded: false,
                    rejectionReason: 'gateway_order_id_mismatch',
                  });
                  if (!(await markEventProcessed())) return new Response('Event completion failed; retry delivery.', { status: 503 });
                  return new Response('OK (Order ID Mismatch)', { status: 200 });
                }
                verifiedStatus = String(apiPay.status).toLowerCase();
                verifiedCaptured = apiPay.captured === true || verifiedStatus === 'captured';
                verifiedAmount = Number(apiPay.amount);
                verifiedCurrency = String(apiPay.currency).toUpperCase();
                if (apiPay.method) verifiedMethod = apiPay.method;
              }
            } catch {
              // Non-fatal network fallback to signed webhook entity
            }
          } else if (basicAuth && !verifiedPaymentId && eventType === 'order.paid') {
            try {
              const listRes = await fetch(
                `https://api.razorpay.com/v1/orders/${rzpOrderId}/payments`,
                { headers: { Authorization: `Basic ${basicAuth}` } }
              );
              if (listRes.ok) {
                const listJson = (await listRes.json()) as { items?: RazorpayPaymentApiEntity[] };
                const cap = (listJson.items || []).find(
                  (p) => p.status === 'captured' || p.captured === true
                );
                if (cap) {
                  verifiedPaymentId = cap.id;
                  verifiedStatus = cap.status;
                  verifiedCaptured = true;
                  verifiedAmount = Number(cap.amount);
                  verifiedCurrency = String(cap.currency).toUpperCase();
                  if (cap.method) verifiedMethod = cap.method;
                }
              }
            } catch {
              // Non-fatal
            }
          }

          if (!verifiedPaymentId || !verifiedCaptured || verifiedStatus !== 'captured') {
            logDiagnostic({
              event: eventType,
              eventId,
              razorpayOrderId: rzpOrderId,
              razorpayPaymentId: verifiedPaymentId,
              checkoutSessionId: sessionId,
              paymentAttemptId: attemptId,
              prevAttemptStatus,
              newAttemptStatus: prevAttemptStatus,
              prevCheckoutStatus,
              newCheckoutStatus: prevCheckoutStatus,
              finalizationAttempted: false,
              finalizationSucceeded: false,
              rejectionReason: `not_captured_status_${verifiedStatus || 'missing'}`,
            });
            if (!(await markEventProcessed())) return new Response('Event completion failed; retry delivery.', { status: 503 });
            return new Response('OK (Not Captured)', { status: 200 });
          }

          if (!isExactPaiseMatch(expectedPaise, verifiedAmount) || verifiedCurrency !== 'INR') {
            await supabaseAdmin
              .from('checkout_sessions')
              .update({
                status: 'PAYMENT_VERIFICATION_REQUIRED',
                discrepancy_notes: `Webhook ${eventType} mismatch: expected ${expectedPaise} INR, got ${verifiedAmount} ${verifiedCurrency}.`,
                updated_at: new Date().toISOString(),
              })
              .eq('id', sessionId);

            logDiagnostic({
              event: eventType,
              eventId,
              razorpayOrderId: rzpOrderId,
              razorpayPaymentId: verifiedPaymentId,
              checkoutSessionId: sessionId,
              paymentAttemptId: attemptId,
              prevAttemptStatus,
              newAttemptStatus: prevAttemptStatus,
              prevCheckoutStatus,
              newCheckoutStatus: 'PAYMENT_VERIFICATION_REQUIRED',
              finalizationAttempted: false,
              finalizationSucceeded: false,
              rejectionReason: 'amount_or_currency_mismatch',
            });
            if (!(await markEventProcessed())) return new Response('Event completion failed; retry delivery.', { status: 503 });
            return new Response('OK (Discrepancy Logged)', { status: 200 });
          }

          // Mark ONLY the matching Payment Attempt as CAPTURED
          const { data: capturedAttempt, error: attemptUpdateError } = await supabaseAdmin
            .from('payment_attempts')
            .update({
              status: 'CAPTURED',
              razorpay_payment_id: verifiedPaymentId,
              payment_method: verifiedMethod,
              raw_gateway_status: 'captured',
              updated_at: new Date().toISOString(),
            })
            .eq('checkout_session_id', sessionId)
            .eq('razorpay_order_id', rzpOrderId)
            .select('id')
            .maybeSingle();

          if (attemptUpdateError || !capturedAttempt) {
            await supabaseAdmin.from('payment_events').delete().eq('id', eventId);
            return new Response('Payment attempt update failed; retry delivery.', { status: 500 });
          }

          let paidOrderId: string | null = session.finalized_order_id || null;
          if (!paidOrderId) {
            const { data: finData, error: finErr } = await supabaseAdmin.rpc(
              'finalize_checkout_order',
              {
                p_checkout_session_id: sessionId,
                p_razorpay_order_id: rzpOrderId,
                p_razorpay_payment_id: verifiedPaymentId,
                p_razorpay_signature: null,
                p_payment_method: verifiedMethod,
              }
            );

            paidOrderId = (finData as { order_id?: string })?.order_id || null;

            logDiagnostic({
              event: eventType,
              eventId,
              razorpayOrderId: rzpOrderId,
              razorpayPaymentId: verifiedPaymentId,
              checkoutSessionId: sessionId,
              paymentAttemptId: attemptId,
              prevAttemptStatus,
              newAttemptStatus: 'CAPTURED',
              prevCheckoutStatus,
              newCheckoutStatus: finErr ? prevCheckoutStatus : 'PAID',
              finalizationAttempted: true,
              finalizationSucceeded: !finErr,
              rejectionReason: finErr ? finErr.message : null,
            });

            if (finErr || !paidOrderId) {
              const { error: eventReleaseError } = await supabaseAdmin
                .from('payment_events')
                .delete()
                .eq('id', eventId);

              if (eventReleaseError) {
                console.error(
                  JSON.stringify({
                    event: 'payment.webhook_retry_release_failed',
                    function: 'razorpay-webhook',
                    eventId,
                  })
                );
              }

              return new Response('Order finalization failed; retry delivery.', { status: 500 });
            }
          } else {
            logDiagnostic({
              event: eventType,
              eventId,
              razorpayOrderId: rzpOrderId,
              razorpayPaymentId: verifiedPaymentId,
              checkoutSessionId: sessionId,
              paymentAttemptId: attemptId,
              prevAttemptStatus,
              newAttemptStatus: 'CAPTURED',
              prevCheckoutStatus,
              newCheckoutStatus: prevCheckoutStatus,
              finalizationAttempted: false,
              finalizationSucceeded: true,
              rejectionReason: 'already_finalized',
            });
          }

          if (session.coupon_code && paidOrderId) {
            const { error: couponUsageError } = await supabaseAdmin.rpc('increment_coupon_usage', {
              p_code: session.coupon_code,
              p_order_id: paidOrderId,
              p_customer_id: session.customer_id,
              p_discount_applied: Number(session.discount_amount || 0),
            });
            if (couponUsageError) {
              console.error('[razorpayWebhook] Paid coupon redemption reconciliation failed.');
              await supabaseAdmin.from('payment_events').delete().eq('id', eventId);
              return new Response('Coupon redemption update failed; retry delivery.', { status: 500 });
            }
          }
        } else {
          // Legacy orders table fallback (never finalize unless amount & status verified)
          const { data: order } = await supabaseAdmin
            .from('orders')
            .select('id, payment_status, estimated_total')
            .eq('razorpay_order_id', rzpOrderId)
            .maybeSingle();

          if (
            order &&
            order.payment_status !== 'PAID' &&
            rzpPaymentId &&
            (paymentEntity?.captured === true || paymentEntity?.status === 'captured')
          ) {
            const expectedPaise = rupeesToPaise(String(order.estimated_total));
            const paidPaise = Number(paymentEntity?.amount ?? orderEntity?.amount_paid ?? 0);
            const paidCurrency = String(paymentEntity?.currency ?? orderEntity?.currency ?? '').toUpperCase();
            if (isExactPaiseMatch(expectedPaise, paidPaise) && paidCurrency === 'INR') {
              await supabaseAdmin
                .from('orders')
                .update({
                  payment_status: 'PAID',
                  order_status: 'CONFIRMED',
                  razorpay_payment_id: rzpPaymentId,
                  updated_at: new Date().toISOString(),
                })
                .eq('id', order.id);
            }
          }
        }
      }
      // ------------------------------------------------------------------------
      // EVENT: payment.authorized (NEVER marks PAID or finalizes Sales Order)
      // ------------------------------------------------------------------------
      else if (eventType === 'payment.authorized') {
        if (session && session.status !== 'PAID') {
          const { error: authorizedUpdateError } = await supabaseAdmin
            .from('payment_attempts')
            .update({
              status: 'AUTHORIZED',
              ...(rzpPaymentId ? { razorpay_payment_id: rzpPaymentId } : {}),
              payment_method: paymentMethod,
              raw_gateway_status: 'authorized',
              updated_at: new Date().toISOString(),
            })
            .eq('checkout_session_id', sessionId)
            .eq('razorpay_order_id', rzpOrderId)
            .neq('status', 'CAPTURED');

          if (authorizedUpdateError) {
            await supabaseAdmin.from('payment_events').delete().eq('id', eventId);
            return new Response('Payment attempt update failed; retry delivery.', { status: 500 });
          }

          await supabaseAdmin
            .from('checkout_sessions')
            .update({
              status: 'PAYMENT_VERIFICATION_REQUIRED',
              updated_at: new Date().toISOString(),
            })
            .eq('id', sessionId)
            .neq('status', 'PAID');

          logDiagnostic({
            event: eventType,
            eventId,
            razorpayOrderId: rzpOrderId,
            razorpayPaymentId: rzpPaymentId,
            checkoutSessionId: sessionId,
            paymentAttemptId: attemptId,
            prevAttemptStatus,
            newAttemptStatus: prevAttemptStatus === 'CAPTURED' ? 'CAPTURED' : 'AUTHORIZED',
            prevCheckoutStatus,
            newCheckoutStatus: 'PAYMENT_VERIFICATION_REQUIRED',
            finalizationAttempted: false,
            finalizationSucceeded: false,
            rejectionReason: 'authorized_only_awaiting_capture',
          });
        } else {
          logDiagnostic({
            event: eventType,
            eventId,
            razorpayOrderId: rzpOrderId,
            razorpayPaymentId: rzpPaymentId,
            checkoutSessionId: sessionId,
            paymentAttemptId: attemptId,
            prevAttemptStatus,
            newAttemptStatus: prevAttemptStatus,
            prevCheckoutStatus,
            newCheckoutStatus: prevCheckoutStatus,
            finalizationAttempted: false,
            finalizationSucceeded: false,
            rejectionReason: 'session_already_paid_or_missing',
          });
        }
      }
      // ------------------------------------------------------------------------
      // EVENT: payment.failed (NEVER finalizes, NEVER downgrades PAID)
      // ------------------------------------------------------------------------
      else if (eventType === 'payment.failed') {
        const failReason = String(
          paymentEntity?.error_description || paymentEntity?.error_reason || 'Payment failed'
        );

        if (session) {
          const { data: failureResult, error: failureError } = await supabaseAdmin.rpc(
            'record_checkout_payment_failure',
            {
              p_session_id: sessionId,
              p_razorpay_order_id: rzpOrderId,
              p_razorpay_payment_id: rzpPaymentId || null,
              p_failure_reason: failReason,
              p_next_status: 'FAILED',
            }
          );
          if (failureError) {
            await supabaseAdmin.from('payment_events').delete().eq('id', eventId);
            return new Response('Payment failure update failed; retry delivery.', { status: 500 });
          }
          const failureState = String(failureResult?.state || '');
          const preservedCaptured = failureState === 'CAPTURED' || failureState === 'PAID';
          if (!preservedCaptured && session.coupon_code) {
            const { error: couponReleaseError } = await supabaseAdmin.rpc('release_coupon_usage_reservation', {
              p_code: session.coupon_code,
              p_customer_id: session.customer_id,
              p_checkout_session_id: session.id,
            });
            if (couponReleaseError) {
              await supabaseAdmin.from('payment_events').delete().eq('id', eventId);
              return new Response('Coupon reservation release failed; retry delivery.', { status: 500 });
            }
          }
          const newCheckoutStatus = preservedCaptured ? prevCheckoutStatus : 'PAYMENT_FAILED';

          logDiagnostic({
            event: eventType,
            eventId,
            razorpayOrderId: rzpOrderId,
            razorpayPaymentId: rzpPaymentId,
            checkoutSessionId: sessionId,
            paymentAttemptId: attemptId,
            prevAttemptStatus,
            newAttemptStatus: preservedCaptured ? 'CAPTURED' : 'FAILED',
            prevCheckoutStatus,
            newCheckoutStatus,
            finalizationAttempted: false,
            finalizationSucceeded: false,
            rejectionReason: 'payment_failed_event',
          });
        } else {
          await supabaseAdmin
            .from('orders')
            .update({
              payment_status: 'FAILED',
              updated_at: new Date().toISOString(),
            })
            .eq('razorpay_order_id', rzpOrderId)
            .neq('payment_status', 'PAID');
        }
      }
    }

    // Refund status webhooks (reconciles refund_transactions, orders, order_requests, and timeline)
    const refundEntity = payload?.refund?.entity;
    if (refundEntity?.id && (eventType === 'refund.processed' || eventType === 'refund.failed')) {
      const rzpRefundId = String(refundEntity.id);
      const isSuccess = eventType === 'refund.processed';
      const nowIso = new Date().toISOString();
      const failureReason = isSuccess
        ? null
        : String(
            refundEntity?.error_description || 'Gateway refund reported failed by Razorpay webhook'
          );

      const { data: refundTx, error: refundFetchError } = await supabaseAdmin
        .from('refund_transactions')
        .select('id, order_id, order_request_id, amount, status')
        .eq('razorpay_refund_id', rzpRefundId)
        .maybeSingle();
      if (refundFetchError) return await retryEvent('Refund lookup failed; retry delivery.');

      // Never downgrade an already SUCCESSFUL refund
      if (refundTx && refundTx.status !== 'SUCCESSFUL') {
        const { error: refundUpdateError } = await supabaseAdmin
          .from('refund_transactions')
          .update({
            status: isSuccess ? 'SUCCESSFUL' : 'FAILED',
            completed_at: isSuccess ? nowIso : null,
            failure_reason: failureReason,
            gateway_response: refundEntity,
            updated_at: nowIso,
          })
          .eq('id', refundTx.id);
        if (refundUpdateError) return await retryEvent('Refund update failed; retry delivery.');
      }

      const targetOrderId = refundTx?.order_id || null;
      if (targetOrderId) {
        const { data: allOrderRefunds, error: allRefundsError } = await supabaseAdmin
          .from('refund_transactions')
          .select('amount, status')
          .eq('order_id', targetOrderId);
        if (allRefundsError) return await retryEvent('Refund reconciliation failed; retry delivery.');

        const totalSuccessful = (allOrderRefunds || [])
          .filter((r) => r.status === 'SUCCESSFUL')
          .reduce((sum, r) => sum + Number(r.amount || 0), 0);

        const { error: orderRefundUpdateError } = await supabaseAdmin
          .from('orders')
          .update({
            refund_status: isSuccess ? 'COMPLETED' : 'FAILED',
            refund_amount: totalSuccessful > 0 ? totalSuccessful : refundTx?.amount,
            refund_error: failureReason,
            updated_at: nowIso,
          })
          .eq('id', targetOrderId);
        if (orderRefundUpdateError) return await retryEvent('Order refund update failed; retry delivery.');

        if (refundTx?.status !== (isSuccess ? 'SUCCESSFUL' : 'FAILED')) {
        const { error: historyError } = await supabaseAdmin.from('order_status_history').insert([
          {
            order_id: targetOrderId,
            status: isSuccess ? 'REFUNDED' : 'REFUND_FAILED',
            title: isSuccess ? 'Refund Confirmed by Razorpay' : 'Refund Failed',
            description: isSuccess
              ? `Razorpay confirmed refund ${rzpRefundId} of ₹${Number(refundTx?.amount || 0).toLocaleString('en-IN')}.`
              : `Razorpay reported refund ${rzpRefundId} failed: ${failureReason}`,
          },
        ]);
        if (historyError) return await retryEvent('Refund history update failed; retry delivery.');
        }
      } else {
        const { error: orderRefundUpdateError } = await supabaseAdmin
          .from('orders')
          .update({
            refund_status: isSuccess ? 'COMPLETED' : 'FAILED',
            refund_error: failureReason,
            updated_at: nowIso,
          })
          .eq('razorpay_refund_id', rzpRefundId);
        if (orderRefundUpdateError) return await retryEvent('Order refund update failed; retry delivery.');
      }

      const { error: requestRefundUpdateError } = await supabaseAdmin
        .from('order_requests')
        .update({
          status: isSuccess ? 'COMPLETED' : 'REFUND_FAILED',
          refund_status: isSuccess ? 'COMPLETED' : 'REJECTED',
          refund_completed_at: isSuccess ? nowIso : null,
          refund_error: failureReason,
          updated_at: nowIso,
        })
        .eq('razorpay_refund_id', rzpRefundId);
      if (requestRefundUpdateError) return await retryEvent('Refund request update failed; retry delivery.');
    }

    if (!(await markEventProcessed())) return new Response('Event completion failed; retry delivery.', { status: 503 });
    return new Response('OK', { status: 200 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Internal server error';
    if (retryContext) {
      const { error: releaseError } = await retryContext.client
        .from('payment_events')
        .delete()
        .eq('id', retryContext.eventId);
      if (releaseError) console.error('[razorpayWebhook] Failed to release event for retry.');
      retryContext = null;
    }
    console.error('[razorpayWebhook] Unhandled webhook error:', message);
    return new Response('Internal Server Error', { status: 500 });
  }
});
