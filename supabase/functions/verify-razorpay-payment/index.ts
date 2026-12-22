// ==============================================================================
// ELAVIN FASHION HUB — Supabase Edge Function: verify-razorpay-payment
// Cryptographic Signature Verification, Gateway Capture Verification,
// Checkout Session Reconciliation & Idempotent Sales Order Finalization
// ==============================================================================

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { captureWithClaim } from '../_shared/capture-coordinator.ts';
import { isExactPaiseMatch, rupeesToPaise } from '../_shared/checkout-money.ts';
import { buildCorsHeaders } from '../_shared/cors.ts';

export const corsHeaders = {
  'Access-Control-Allow-Origin': 'https://elavinfashionhub.elavintechsolution.in',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Vary': 'Origin',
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

type CaptureClaimResult =
  | { state: 'CAPTURED'; payment: RazorpayPaymentEntity }
  | { state: 'AUTHORIZED'; payment: RazorpayPaymentEntity }
  | { state: 'BUSY' | 'UNKNOWN' | 'PAID' };

async function captureCheckoutPayment(
  supabaseAdmin: ReturnType<typeof createClient>,
  sessionId: string,
  payment: RazorpayPaymentEntity,
  amountPaise: number,
  basicAuth: string
): Promise<CaptureClaimResult> {
  const claimToken = crypto.randomUUID();
  const result = await captureWithClaim<RazorpayPaymentEntity>({
    claim: async () => {
      const { data, error } = await supabaseAdmin.rpc('claim_checkout_payment_capture', {
        p_session_id: sessionId,
        p_payment_id: payment.id,
        p_claim_token: claimToken,
        p_lease_seconds: 120,
      });
      if (error || !data) return 'UNKNOWN';
      if (data.state === 'BUSY' || data.state === 'PAID') return data.state;
      return data.state === 'CLAIMED' ? 'CLAIMED' : 'UNKNOWN';
    },
    capture: () => captureRazorpayPayment(payment.id, amountPaise, basicAuth),
    fetchCurrent: async () => {
      const response = await fetch(`https://api.razorpay.com/v1/payments/${payment.id}`, {
        headers: { Authorization: `Basic ${basicAuth}` },
      });
      return response.ok ? ((await response.json()) as RazorpayPaymentEntity) : null;
    },
    release: async () => {
      const { error } = await supabaseAdmin.rpc('release_checkout_payment_capture', {
        p_session_id: sessionId,
        p_claim_token: claimToken,
      });
      if (error) console.error('[verifyRazorpayPayment] Capture claim release failed.');
    },
  });
  return result;
}

Deno.serve(async (req) => {
  const corsHeaders = buildCorsHeaders(req);
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    const razorpayKeyId =
      Deno.env.get('RAZORPAY_KEY_ID') || Deno.env.get('NEXT_PUBLIC_RAZORPAY_KEY_ID') || '';
    const razorpayKeySecret = Deno.env.get('RAZORPAY_KEY_SECRET') ?? '';

    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Authentication required to verify payment.' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const token = authHeader.replace(/^Bearer\s+/i, '');
    const {
      data: { user },
      error: authError,
    } = await supabaseAdmin.auth.getUser(token);

    if (authError || !user) {
      return new Response(JSON.stringify({ error: 'Invalid or expired session.' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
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
      razorpayKeyId && razorpayKeySecret ? btoa(`${razorpayKeyId}:${razorpayKeySecret}`) : null;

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
        return new Response(JSON.stringify({ error: 'Checkout session not found.' }), {
          status: 404,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      if (session.customer_id !== uid) {
        return new Response(
          JSON.stringify({ error: 'You are not authorized for this checkout session.' }),
          { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      if (session.status === 'PAID' && session.finalized_order_id) {
        if (session.coupon_code) {
          const { error: couponUsageError } = await supabaseAdmin.rpc('increment_coupon_usage', {
            p_code: session.coupon_code,
            p_order_id: session.finalized_order_id,
            p_customer_id: session.customer_id,
            p_discount_applied: Number(session.discount_amount || 0),
          });
          if (couponUsageError) {
            return new Response(JSON.stringify({
              success: false,
              paymentStatus: 'VERIFICATION_REQUIRED',
              error: 'Payment was captured. Coupon usage reconciliation is pending; retry verification shortly.',
            }), { status: 503, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
          }
        }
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

      const expectedPaise = rupeesToPaise(String(session.estimated_total));
      const targetRzpOrderId = razorpayOrderId || session.current_razorpay_order_id;
      const recordFailure = async (
        gatewayOrderId: string,
        paymentId: string | null,
        reason: string,
        status: 'FAILED' | 'CANCELLED'
      ) => {
        const result = await supabaseAdmin.rpc('record_checkout_payment_failure', {
          p_session_id: session.id,
          p_razorpay_order_id: gatewayOrderId,
          p_razorpay_payment_id: paymentId,
          p_failure_reason: reason,
          p_next_status: status,
        });
        const failureState = String(result.data?.state || '');
        if (
          !result.error && session.coupon_code &&
          failureState !== 'CAPTURED' && failureState !== 'PAID'
        ) {
          const { error: releaseError } = await supabaseAdmin.rpc('release_coupon_usage_reservation', {
            p_code: session.coupon_code,
            p_customer_id: session.customer_id,
            p_checkout_session_id: session.id,
          });
          if (releaseError) console.error('[verifyRazorpayPayment] Coupon reservation release failed.');
        }
        return result;
      };

      // Helper to finalize a verified captured Razorpay payment
      const finalizeCaptured = async (payment: RazorpayPaymentEntity, signature?: string) => {
        if (payment.order_id && targetRzpOrderId && payment.order_id !== targetRzpOrderId) {
          return new Response(
            JSON.stringify({ error: 'Payment does not belong to the expected Razorpay order.' }),
            { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        if (
          !isExactPaiseMatch(expectedPaise, Number(payment.amount)) ||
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

        const { data: attemptRow, error: attemptError } = await supabaseAdmin
          .from('payment_attempts')
          .update({
            status: 'CAPTURED',
            razorpay_payment_id: payment.id,
            payment_method: payment.method || null,
            raw_gateway_status: payment.status,
            updated_at: new Date().toISOString(),
          })
          .eq('checkout_session_id', session.id)
          .eq('razorpay_order_id', payment.order_id || targetRzpOrderId)
          .select('id')
          .maybeSingle();

        if (attemptError || !attemptRow) {
          return new Response(
            JSON.stringify({ success: false, paymentStatus: 'VERIFICATION_REQUIRED', error: 'Captured payment could not be recorded. Please retry verification.' }),
            { status: 503, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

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
              error:
                'Payment was captured, but order finalization encountered a temporary error. Please click Verify Payment without paying again.',
            }),
            { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        const finalizedOrderId = (finData as { order_id?: string })?.order_id;
        if (!finalizedOrderId) {
          return new Response(
            JSON.stringify({ success: false, paymentStatus: 'VERIFICATION_REQUIRED', error: 'Payment was captured but order finalization is pending. Please retry verification.' }),
            { status: 503, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }
        if (session.coupon_code && finalizedOrderId) {
          const { error: couponUsageError } = await supabaseAdmin.rpc('increment_coupon_usage', {
            p_code: session.coupon_code,
            p_order_id: finalizedOrderId,
            p_customer_id: session.customer_id,
            p_discount_applied: Number(session.discount_amount || 0),
          });
          if (couponUsageError) {
            console.error('[verifyRazorpayPayment] Paid coupon redemption could not be recorded.');
            return new Response(JSON.stringify({
              success: false,
              paymentStatus: 'VERIFICATION_REQUIRED',
              error: 'Payment was captured. Coupon usage reconciliation is pending; retry verification shortly.',
            }), { status: 503, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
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
              const captured = payments.find((p) => p.status === 'captured' || p.captured === true);
              if (captured) {
                return await finalizeCaptured(captured);
              }

              const authorized = payments.find((p) => p.status === 'authorized');
              if (authorized) {
                const capture = await captureCheckoutPayment(
                  supabaseAdmin,
                  session.id,
                  authorized,
                  authorized.amount || expectedPaise,
                  basicAuth
                );
                if (capture.state === 'CAPTURED') return await finalizeCaptured(capture.payment);
                if (capture.state === 'BUSY' || capture.state === 'UNKNOWN' || capture.state === 'PAID') {
                  return new Response(JSON.stringify({ success: false, paymentStatus: 'VERIFICATION_REQUIRED', verificationRequired: true, error: 'Payment capture is being reconciled. Please retry verification shortly.' }), {
                    status: 202,
                    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
                  });
                }
                const { data: authorizedAttempt, error: authorizedAttemptError } = await supabaseAdmin
                  .from('payment_attempts')
                  .update({
                    status: 'AUTHORIZED',
                    razorpay_payment_id: authorized.id,
                    payment_method: authorized.method || null,
                    raw_gateway_status: 'authorized',
                    updated_at: new Date().toISOString(),
                  })
                  .eq('checkout_session_id', session.id)
                  .eq('razorpay_order_id', targetRzpOrderId)
                  .select('id')
                  .maybeSingle();

                if (authorizedAttemptError || !authorizedAttempt) {
                  return new Response(JSON.stringify({ error: 'Authorized payment could not be recorded. Retry verification.' }), {
                    status: 503,
                    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
                  });
                }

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
                const { data: failureResult, error: failureError } = await recordFailure(
                  targetRzpOrderId,
                  failed?.id || razorpayPaymentId || null,
                  reason,
                  'FAILED'
                );
                if (failureError) {
                  return new Response(JSON.stringify({ error: 'Payment status could not be saved. Retry verification.' }), {
                    status: 503,
                    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
                  });
                }
                if (failureResult?.state === 'CAPTURED' || failureResult?.state === 'PAID') {
                  return new Response(JSON.stringify({ success: false, paymentStatus: 'CAPTURED', verificationRequired: true }), {
                    status: 202,
                    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
                  });
                }

                console.log(
                  JSON.stringify({
                    source: 'verify-razorpay-payment',
                    mode: 'reconcile',
                    checkoutSessionId: session.id,
                    razorpayOrderId: targetRzpOrderId,
                    razorpayPaymentId: failed?.id || razorpayPaymentId || null,
                    newStatus: 'FAILED',
                    finalizationAttempted: false,
                    reason,
                  })
                );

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
        if (!targetRzpOrderId) {
          return new Response(JSON.stringify({ error: 'Payment order is not available for status reconciliation.' }), {
            status: 409,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }
        const { data: failureResult, error: failureError } = await recordFailure(
          targetRzpOrderId,
          razorpayPaymentId || null,
          failureReason || 'Payment was not completed.',
          nextAttemptStatus
        );
        if (failureError) {
          return new Response(JSON.stringify({ error: 'Payment status could not be saved. Retry verification.' }), {
            status: 503,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }
        if (failureResult?.state === 'CAPTURED' || failureResult?.state === 'PAID') {
          return new Response(JSON.stringify({ success: false, paymentStatus: 'CAPTURED', verificationRequired: true }), {
            status: 202,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }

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

      if (
        session.current_razorpay_order_id &&
        session.current_razorpay_order_id !== razorpayOrderId
      ) {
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
        return new Response(JSON.stringify({ error: 'Payment signature verification failed.' }), {
          status: 403,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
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
            error:
              'Unable to confirm payment capture with gateway right now. Please retry verification.',
          }),
          { status: 502, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const payData = (await payRes.json()) as RazorpayPaymentEntity;
      if (payData.status === 'authorized') {
        const capture = await captureCheckoutPayment(
          supabaseAdmin,
          session.id,
          payData,
          payData.amount || expectedPaise,
          basicAuth
        );
        if (capture.state === 'CAPTURED') return await finalizeCaptured(capture.payment, razorpaySignature);
        if (capture.state === 'BUSY' || capture.state === 'UNKNOWN' || capture.state === 'PAID') {
          return new Response(JSON.stringify({ success: false, paymentStatus: 'VERIFICATION_REQUIRED', verificationRequired: true, error: 'Payment capture is being reconciled. Please retry verification shortly.' }), {
            status: 202,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }

        const { data: authorizedAttempt, error: authorizedAttemptError } = await supabaseAdmin
          .from('payment_attempts')
          .update({
            status: 'AUTHORIZED',
            razorpay_payment_id: razorpayPaymentId,
            payment_method: payData.method || null,
            raw_gateway_status: 'authorized',
            updated_at: new Date().toISOString(),
          })
          .eq('checkout_session_id', session.id)
          .eq('razorpay_order_id', razorpayOrderId)
          .select('id')
          .maybeSingle();

        if (authorizedAttemptError || !authorizedAttempt) {
          return new Response(JSON.stringify({ error: 'Authorized payment could not be recorded. Retry verification.' }), {
            status: 503,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }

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
      const { data: failureResult, error: failureError } = await recordFailure(
        razorpayOrderId,
        razorpayPaymentId,
        failMsg,
        'FAILED'
      );
      if (failureError) {
        return new Response(JSON.stringify({ error: 'Payment status could not be saved. Retry verification.' }), {
          status: 503,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      if (failureResult?.state === 'CAPTURED' || failureResult?.state === 'PAID') {
        return new Response(JSON.stringify({ success: false, paymentStatus: 'CAPTURED', verificationRequired: true }), {
          status: 202,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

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
      return new Response(JSON.stringify({ error: 'checkoutSessionId or orderId is required.' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { data: order, error: fetchError } = await supabaseAdmin
      .from('orders')
      .select('*')
      .eq('id', orderId)
      .maybeSingle();

    if (fetchError || !order) {
      return new Response(JSON.stringify({ error: 'Order not found in database.' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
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
        const expectedPaise = rupeesToPaise(String(order.estimated_total));
        const captured = payments.find((p) => p.status === 'captured' || p.captured === true);

        if (
          captured &&
          captured.order_id === order.razorpay_order_id &&
          String(captured.currency).toUpperCase() === 'INR' &&
          isExactPaiseMatch(expectedPaise, Number(captured.amount))
        ) {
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
    console.error('[verifyRazorpayPayment] Unexpected error:', err);
    return new Response(JSON.stringify({ error: 'Internal server error' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
