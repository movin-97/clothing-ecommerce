// ==============================================================================
// ELAVIN FASHION HUB — Supabase Edge Function: verify-razorpay-payment
// Cryptographic Signature Verification, Gateway Capture Verification,
// Checkout Session Reconciliation & Idempotent Sales Order Finalization
// ==============================================================================

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface VerifyPaymentPayload {
  checkoutSessionId?: string;
  orderId?: string; // Legacy pending order reconciliation support
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  razorpaySignature?: string;
  reconcileWithGateway?: boolean;
  syncOnly?: boolean;
  reportAttemptStatus?: 'FAILED' | 'CANCELLED';
  failureReason?: string;
}

interface RazorpayPaymentEntity {
  id: string;
  entity: 'payment';
  amount: number;
  currency: string;
  status: 'created' | 'authorized' | 'captured' | 'refunded' | 'failed';
  order_id: string;
  captured?: boolean;
  method?: string;
  error_description?: string;
  error_reason?: string;
}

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

async function captureRazorpayPayment(
  paymentId: string,
  amountPaise: number,
  basicAuth: string
): Promise<RazorpayPaymentEntity | null> {
  try {
    const res = await fetch(`https://api.razorpay.com/v1/payments/${paymentId}/capture`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Basic ${basicAuth}`,
      },
      body: JSON.stringify({ amount: amountPaise, currency: 'INR' }),
    });
    if (res.ok) {
      return (await res.json()) as RazorpayPaymentEntity;
    }
    return null;
  } catch {
    return null;
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    const razorpayKeyId = Deno.env.get('RAZORPAY_KEY_ID') ?? '';
    const razorpayKeySecret = Deno.env.get('RAZORPAY_KEY_SECRET') ?? '';

    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'Authentication required to verify payment.' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const token = authHeader.replace(/^Bearer\s+/i, '');
    const {
      data: { user },
      error: authError,
    } = await supabaseAdmin.auth.getUser(token);

    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: 'Invalid or expired session.' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const uid = user.id;
    const payload = (await req.json()) as VerifyPaymentPayload;
    const {
      checkoutSessionId,
      orderId,
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature,
      reconcileWithGateway,
      syncOnly,
      reportAttemptStatus,
      failureReason,
    } = payload ?? {};

    const basicAuth =
      razorpayKeyId && razorpayKeySecret
        ? btoa(`${razorpayKeyId}:${razorpayKeySecret}`)
        : null;

    // --------------------------------------------------------------------------
    // BRANCH A: Checkout Session Lifecycle Verification & Finalization (Primary)
    // --------------------------------------------------------------------------
    if (checkoutSessionId) {
      const { data: session, error: sessErr } = await supabaseAdmin
        .from('checkout_sessions')
        .select('*')
        .eq('id', checkoutSessionId)
        .maybeSingle();

      if (sessErr || !session) {
        return new Response(
          JSON.stringify({ error: 'Checkout session not found.' }),
          { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      if (session.customer_id !== uid) {
        return new Response(
          JSON.stringify({ error: 'You are not authorized for this checkout session.' }),
          { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      if (session.status === 'PAID' && session.finalized_order_id) {
        return new Response(
          JSON.stringify({
            success: true,
            paymentStatus: 'PAID',
            orderId: session.finalized_order_id,
            checkoutSessionId: session.id,
          }),
          { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const expectedPaise = Math.round(Number(session.estimated_total) * 100);
      const targetRzpOrderId = razorpayOrderId || session.current_razorpay_order_id;

      // Helper to finalize a verified captured Razorpay payment
      const finalizeCaptured = async (payment: RazorpayPaymentEntity, signature?: string) => {
        if (payment.order_id && targetRzpOrderId && payment.order_id !== targetRzpOrderId) {
          return new Response(
            JSON.stringify({ error: 'Payment does not belong to the expected Razorpay order.' }),
            { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        if (
          Number(payment.amount) !== expectedPaise ||
          String(payment.currency).toUpperCase() !== 'INR'
        ) {
          const msg = `Amount/currency mismatch: expected ${expectedPaise} INR, received ${payment.amount} ${payment.currency}.`;
          await supabaseAdmin
            .from('checkout_sessions')
            .update({
              status: 'PAYMENT_VERIFICATION_REQUIRED',
              discrepancy_notes: msg,
              updated_at: new Date().toISOString(),
            })
            .eq('id', session.id);

          return new Response(
            JSON.stringify({
              success: false,
              paymentStatus: 'VERIFICATION_REQUIRED',
              error: msg,
            }),
            { status: 409, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        await supabaseAdmin
          .from('payment_attempts')
          .update({
            status: 'CAPTURED',
            razorpay_payment_id: payment.id,
            payment_method: payment.method || null,
            raw_gateway_status: payment.status,
            updated_at: new Date().toISOString(),
          })
          .eq('checkout_session_id', session.id)
          .eq('razorpay_order_id', payment.order_id || targetRzpOrderId);

        const { data: finData, error: finErr } = await supabaseAdmin.rpc(
          'finalize_checkout_order',
          {
            p_checkout_session_id: session.id,
            p_razorpay_order_id: payment.order_id || targetRzpOrderId,
            p_razorpay_payment_id: payment.id,
            p_razorpay_signature: signature || null,
            p_payment_method: payment.method || 'RAZORPAY',
          }
        );

        if (finErr) {
          console.error('[verifyRazorpayPayment] Finalization error:', finErr);
          return new Response(
            JSON.stringify({
              success: false,
              paymentStatus: 'VERIFICATION_REQUIRED',
              error: 'Payment was captured, but order finalization encountered a temporary error. Please click Verify Payment without paying again.',
            }),
            { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        const finalizedOrderId = (finData as { order_id?: string })?.order_id;
        if (session.coupon_code && finalizedOrderId) {
          try {
            await supabaseAdmin.rpc('increment_coupon_usage', {
              p_code: session.coupon_code,
              p_order_id: finalizedOrderId,
              p_customer_id: session.customer_id,
              p_discount_applied: Number(session.discount_amount || 0),
            });
          } catch {
            // Non-fatal
          }
        }

        return new Response(
          JSON.stringify({
            success: true,
            paymentStatus: 'PAID',
            orderId: finalizedOrderId,
            checkoutSessionId: session.id,
            razorpayPaymentId: payment.id,
          }),
          { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      };

      // Mode 1: Reconcile / Report Fail / Modal Dismiss (ALWAYS verify with Razorpay first!)
      if (reconcileWithGateway || syncOnly || reportAttemptStatus) {
        if (basicAuth && targetRzpOrderId) {
          try {
            const rzpRes = await fetch(
              `https://api.razorpay.com/v1/orders/${targetRzpOrderId}/payments`,
              { headers: { Authorization: `Basic ${basicAuth}` } }
            );
            if (rzpRes.ok) {
              const data = (await rzpRes.json()) as { items?: RazorpayPaymentEntity[] };
              const payments = Array.isArray(data?.items) ? data.items : [];
              const captured = payments.find(
                (p) => p.status === 'captured' || p.captured === true
              );
              if (captured) {
                return await finalizeCaptured(captured);
              }

              const authorized = payments.find((p) => p.status === 'authorized');
              if (authorized) {
                const cap = await captureRazorpayPayment(
                  authorized.id,
                  authorized.amount || expectedPaise,
                  basicAuth
                );
                if (cap && (cap.status === 'captured' || cap.captured === true)) {
                  return await finalizeCaptured(cap);
                }
                await supabaseAdmin
                  .from('payment_attempts')
                  .update({
                    status: 'AUTHORIZED',
                    razorpay_payment_id: authorized.id,
                    payment_method: authorized.method || null,
                    raw_gateway_status: 'authorized',
                    updated_at: new Date().toISOString(),
                  })
                  .eq('checkout_session_id', session.id)
                  .eq('razorpay_order_id', targetRzpOrderId);

                await supabaseAdmin
                  .from('checkout_sessions')
                  .update({
                    status: 'PAYMENT_VERIFICATION_REQUIRED',
                    updated_at: new Date().toISOString(),
                  })
                  .eq('id', session.id);

                return new Response(
                  JSON.stringify({
                    success: false,
                    paymentStatus: 'AUTHORIZED',
                    verificationRequired: true,
                    checkoutSessionId: session.id,
                  }),
                  { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
                );
              }

              const failed = payments.find((p) => p.status === 'failed');
              if (failed || reportAttemptStatus === 'FAILED') {
                const reason =
                  failureReason ||
                  failed?.error_description ||
                  failed?.error_reason ||
                  'Payment was not completed.';
                await supabaseAdmin
                  .from('payment_attempts')
                  .update({
                    status: 'FAILED',
                    razorpay_payment_id: failed?.id || razorpayPaymentId || null,
                    payment_method: failed?.method || null,
                    failure_reason: reason,
                    raw_gateway_status: failed?.status || 'failed',
                    updated_at: new Date().toISOString(),
                  })
                  .eq('checkout_session_id', session.id)
                  .eq('razorpay_order_id', targetRzpOrderId)
                  .neq('status', 'CAPTURED');

                await supabaseAdmin
                  .from('checkout_sessions')
                  .update({
                    status: 'PAYMENT_FAILED',
                    updated_at: new Date().toISOString(),
                  })
                  .eq('id', session.id)
                  .neq('status', 'PAID');

                console.log(JSON.stringify({
                  source: 'verify-razorpay-payment',
                  mode: 'reconcile',
                  checkoutSessionId: session.id,
                  razorpayOrderId: targetRzpOrderId,
                  razorpayPaymentId: failed?.id || razorpayPaymentId || null,
                  newStatus: 'FAILED',
                  finalizationAttempted: false,
                  reason,
                }));

                return new Response(
                  JSON.stringify({
                    success: false,
                    paymentStatus: 'FAILED',
                    checkoutSessionId: session.id,
                    reason,
                  }),
                  { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
                );
              }
            }
          } catch (err) {
            console.warn('[verifyRazorpayPayment] Gateway reconcile warning:', err);
          }
        }

        const nextAttemptStatus = reportAttemptStatus === 'FAILED' ? 'FAILED' : 'CANCELLED';
        const nextSessionStatus =
          reportAttemptStatus === 'FAILED' ? 'PAYMENT_FAILED' : 'PAYMENT_CANCELLED';

        if (targetRzpOrderId) {
          await supabaseAdmin
            .from('payment_attempts')
            .update({
              status: nextAttemptStatus,
              failure_reason: failureReason || null,
              updated_at: new Date().toISOString(),
            })
            .eq('checkout_session_id', session.id)
            .eq('razorpay_order_id', targetRzpOrderId)
            .neq('status', 'CAPTURED');
        }

        await supabaseAdmin
          .from('checkout_sessions')
          .update({
            status: nextSessionStatus,
            updated_at: new Date().toISOString(),
          })
          .eq('id', session.id)
          .neq('status', 'PAID');

        return new Response(
          JSON.stringify({
            success: false,
            paymentStatus: nextAttemptStatus,
            checkoutSessionId: session.id,
          }),
          { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // Mode 2: Standard Callback Signature + Gateway Capture Verification
      if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
        return new Response(
          JSON.stringify({ error: 'Missing required payment verification fields.' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      if (session.current_razorpay_order_id && session.current_razorpay_order_id !== razorpayOrderId) {
        return new Response(
          JSON.stringify({ error: 'Razorpay order ID does not match active checkout session.' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      if (!razorpayKeySecret || !basicAuth) {
        return new Response(
          JSON.stringify({ error: 'Server payment credentials are not configured.' }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const expectedSig = await computeHmacSha256(
        razorpayKeySecret,
        `${razorpayOrderId}|${razorpayPaymentId}`
      );
      if (!timingSafeEqual(expectedSig.toLowerCase(), razorpaySignature.toLowerCase())) {
        await supabaseAdmin
          .from('payment_attempts')
          .update({
            status: 'FAILED',
            razorpay_payment_id: razorpayPaymentId,
            failure_reason: 'HMAC signature verification failed.',
            updated_at: new Date().toISOString(),
          })
          .eq('checkout_session_id', session.id)
          .eq('razorpay_order_id', razorpayOrderId);

        return new Response(
          JSON.stringify({ error: 'Payment signature verification failed.' }),
          { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // Mandatory server-side Razorpay payment fetch to confirm capture, amount, currency & order_id
      const payRes = await fetch(`https://api.razorpay.com/v1/payments/${razorpayPaymentId}`, {
        headers: { Authorization: `Basic ${basicAuth}` },
      });
      if (!payRes.ok) {
        await supabaseAdmin
          .from('checkout_sessions')
          .update({
            status: 'PAYMENT_VERIFICATION_REQUIRED',
            updated_at: new Date().toISOString(),
          })
          .eq('id', session.id);

        return new Response(
          JSON.stringify({
            success: false,
            paymentStatus: 'UNKNOWN',
            verificationRequired: true,
            error: 'Unable to confirm payment capture with gateway right now. Please retry verification.',
          }),
          { status: 502, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const payData = (await payRes.json()) as RazorpayPaymentEntity;
      if (payData.status === 'authorized') {
        const captured = await captureRazorpayPayment(
          razorpayPaymentId,
          payData.amount || expectedPaise,
          basicAuth
        );
        if (captured && (captured.status === 'captured' || captured.captured === true)) {
          return await finalizeCaptured(captured, razorpaySignature);
        }

        await supabaseAdmin
          .from('payment_attempts')
          .update({
            status: 'AUTHORIZED',
            razorpay_payment_id: razorpayPaymentId,
            payment_method: payData.method || null,
            raw_gateway_status: 'authorized',
            updated_at: new Date().toISOString(),
          })
          .eq('checkout_session_id', session.id)
          .eq('razorpay_order_id', razorpayOrderId);

        await supabaseAdmin
          .from('checkout_sessions')
          .update({
            status: 'PAYMENT_VERIFICATION_REQUIRED',
            updated_at: new Date().toISOString(),
          })
          .eq('id', session.id);

        return new Response(
          JSON.stringify({
            success: false,
            paymentStatus: 'AUTHORIZED',
            verificationRequired: true,
            error: 'Payment is authorized and awaiting capture confirmation.',
          }),
          { status: 202, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      if (payData.status === 'captured' || payData.captured === true) {
        return await finalizeCaptured(payData, razorpaySignature);
      }

      const failMsg =
        payData.error_description || payData.error_reason || 'Payment was not captured.';
      await supabaseAdmin
        .from('payment_attempts')
        .update({
          status: 'FAILED',
          razorpay_payment_id: razorpayPaymentId,
          payment_method: payData.method || null,
          failure_reason: failMsg,
          raw_gateway_status: payData.status,
          updated_at: new Date().toISOString(),
        })
        .eq('checkout_session_id', session.id)
        .eq('razorpay_order_id', razorpayOrderId);

      await supabaseAdmin
        .from('checkout_sessions')
        .update({
          status: 'PAYMENT_FAILED',
          updated_at: new Date().toISOString(),
        })
        .eq('id', session.id);

      return new Response(
        JSON.stringify({
          success: false,
          paymentStatus: 'FAILED',
          error: failMsg,
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // --------------------------------------------------------------------------
    // BRANCH B: Legacy Order Reconciliation (for pre-existing pending orders)
    // --------------------------------------------------------------------------
    if (!orderId) {
      return new Response(
        JSON.stringify({ error: 'checkoutSessionId or orderId is required.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { data: order, error: fetchError } = await supabaseAdmin
      .from('orders')
      .select('*')
      .eq('id', orderId)
      .maybeSingle();

    if (fetchError || !order) {
      return new Response(
        JSON.stringify({ error: 'Order not found in database.' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (order.customer_id !== uid) {
      return new Response(
        JSON.stringify({ error: 'You are not authorized to verify this order.' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (order.payment_status === 'PAID') {
      return new Response(
        JSON.stringify({
          success: true,
          orderId,
          paymentStatus: 'PAID',
          orderStatus: order.order_status,
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (basicAuth && order.razorpay_order_id) {
      const rzpRes = await fetch(
        `https://api.razorpay.com/v1/orders/${order.razorpay_order_id}/payments`,
        { headers: { Authorization: `Basic ${basicAuth}` } }
      );
      if (rzpRes.ok) {
        const data = (await rzpRes.json()) as { items?: RazorpayPaymentEntity[] };
        const payments = Array.isArray(data?.items) ? data.items : [];
        const expectedPaise = Math.round(Number(order.estimated_total) * 100);
        const captured = payments.find((p) => p.status === 'captured' || p.captured === true);

        if (captured && Number(captured.amount) === expectedPaise) {
          await supabaseAdmin
            .from('orders')
            .update({
              payment_status: 'PAID',
              order_status: 'CONFIRMED',
              razorpay_payment_id: captured.id,
              updated_at: new Date().toISOString(),
            })
            .eq('id', order.id);

          return new Response(
            JSON.stringify({
              success: true,
              orderId,
              paymentStatus: 'PAID',
              orderStatus: 'CONFIRMED',
              razorpayPaymentId: captured.id,
            }),
            { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }
      }
    }

    return new Response(
      JSON.stringify({
        success: order.payment_status === 'PAID',
        orderId,
        paymentStatus: order.payment_status,
        orderStatus: order.order_status,
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Internal server error';
    console.error('[verifyRazorpayPayment] Unexpected error:', err);
    return new Response(
      JSON.stringify({ error: message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
