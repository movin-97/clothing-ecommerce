// ==============================================================================
// ELAVIN FASHION HUB — Supabase Edge Function: verify-razorpay-payment
// Cryptographic Signature Verification & Live Razorpay Payment Reconciliation
// ==============================================================================

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface VerifyPaymentPayload {
  orderId: string;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  razorpaySignature?: string;
  reconcileWithGateway?: boolean;
  syncOnly?: boolean;
}

// Constant-time string comparison to prevent timing attacks
function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return result === 0;
}

// Computes HMAC-SHA256 hex string using standard Web Crypto API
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
  const hashArray = Array.from(new Uint8Array(signature));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

interface RazorpayPaymentEntity {
  id: string;
  entity: 'payment';
  amount: number;
  currency: string;
  status: 'created' | 'authorized' | 'captured' | 'refunded' | 'failed';
  order_id: string;
  captured?: boolean;
}

// Server-side payment capture via official Razorpay REST API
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
      body: JSON.stringify({
        amount: amountPaise,
        currency: 'INR',
      }),
    });
    if (res.ok) {
      const data = (await res.json()) as RazorpayPaymentEntity;
      console.log(`[verifyRazorpayPayment] Successfully captured payment ${paymentId}`);
      return data;
    } else {
      const errText = await res.text();
      console.warn(`[verifyRazorpayPayment] Capture failed for payment ${paymentId}:`, errText);
      return null;
    }
  } catch (err) {
    console.warn(`[verifyRazorpayPayment] Capture network exception for ${paymentId}:`, err);
    return null;
  }
}

Deno.serve(async (req) => {
  // 1. Preflight CORS
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    const razorpayKeyId = Deno.env.get('RAZORPAY_KEY_ID') ?? '';
    const razorpayKeySecret = Deno.env.get('RAZORPAY_KEY_SECRET') ?? '';

    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

    // 2. Auth Guard
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'You must be signed in to verify payment.' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const token = authHeader.replace('Bearer ', '');
    const {
      data: { user },
      error: authError,
    } = await supabaseAdmin.auth.getUser(token);

    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: 'Invalid or expired session. Please log in again.' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const uid = user.id;

    // 3. Parse Payload
    const payload = (await req.json()) as VerifyPaymentPayload;
    const { orderId, razorpayOrderId, razorpayPaymentId, razorpaySignature, reconcileWithGateway, syncOnly } = payload ?? {};

    if (!orderId) {
      return new Response(
        JSON.stringify({ error: 'orderId is required.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // 4. Fetch Order & Ownership Check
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

    const basicAuth = (razorpayKeyId && razorpayKeySecret)
      ? btoa(`${razorpayKeyId}:${razorpayKeySecret}`)
      : null;

    // 5. LIVE GATEWAY RECONCILIATION MODE (Sync Live)
    if (reconcileWithGateway || syncOnly) {
      if (!basicAuth) {
        return new Response(
          JSON.stringify({
            success: true,
            orderId,
            paymentStatus: order.payment_status,
            orderStatus: order.order_status,
            message: 'Gateway credentials not configured on server; returning stored status.',
          }),
          { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // Check Razorpay API by order_id or payment_id
      const targetRzpOrderId = order.razorpay_order_id;
      let reconciledStatus = order.payment_status;
      let reconciledOrderStatus = order.order_status;
      let capturedPaymentId = order.razorpay_payment_id;

      try {
        if (targetRzpOrderId) {
          const rzpRes = await fetch(
            `https://api.razorpay.com/v1/orders/${targetRzpOrderId}/payments`,
            {
              headers: { Authorization: `Basic ${basicAuth}` },
            }
          );

          if (rzpRes.ok) {
            const data = await rzpRes.json();
            const payments = (Array.isArray(data?.items) ? data.items : []) as RazorpayPaymentEntity[];

            const capturedPayment = payments.find((p) => p.status === 'captured' || p.captured === true);
            const authorizedPayment = payments.find((p) => p.status === 'authorized');
            const failedPayment = payments.find((p) => p.status === 'failed');

            if (capturedPayment) {
              reconciledStatus = 'PAID';
              reconciledOrderStatus = 'CONFIRMED';
              capturedPaymentId = capturedPayment.id;
            } else if (authorizedPayment) {
              // Attempt server-side capture of authorized payment
              const orderAmountPaise = Math.round(Number(order.estimated_total) * 100);
              const amountToCapture = authorizedPayment.amount || orderAmountPaise;
              const captured = await captureRazorpayPayment(authorizedPayment.id, amountToCapture, basicAuth);
              if (captured && (captured.status === 'captured' || captured.captured === true)) {
                reconciledStatus = 'PAID';
                reconciledOrderStatus = 'CONFIRMED';
                capturedPaymentId = captured.id;
              } else {
                // Never mark AUTHORIZED as PAID if capture did not succeed
                reconciledStatus = 'AUTHORIZED';
                capturedPaymentId = authorizedPayment.id;
              }
            } else if (failedPayment && order.payment_status !== 'PAID') {
              reconciledStatus = 'FAILED';
            }
          }
        } else if (order.razorpay_payment_id) {
          const rzpRes = await fetch(
            `https://api.razorpay.com/v1/payments/${order.razorpay_payment_id}`,
            {
              headers: { Authorization: `Basic ${basicAuth}` },
            }
          );
          if (rzpRes.ok) {
            const payment = (await rzpRes.json()) as RazorpayPaymentEntity;
            if (payment.status === 'captured' || payment.captured === true) {
              reconciledStatus = 'PAID';
              reconciledOrderStatus = 'CONFIRMED';
              capturedPaymentId = payment.id;
            } else if (payment.status === 'authorized') {
              // Attempt server-side capture of authorized payment
              const orderAmountPaise = Math.round(Number(order.estimated_total) * 100);
              const amountToCapture = payment.amount || orderAmountPaise;
              const captured = await captureRazorpayPayment(payment.id, amountToCapture, basicAuth);
              if (captured && (captured.status === 'captured' || captured.captured === true)) {
                reconciledStatus = 'PAID';
                reconciledOrderStatus = 'CONFIRMED';
                capturedPaymentId = captured.id;
              } else {
                reconciledStatus = 'AUTHORIZED';
                capturedPaymentId = payment.id;
              }
            } else if (payment.status === 'failed' && order.payment_status !== 'PAID') {
              reconciledStatus = 'FAILED';
            }
          }
        }
      } catch (fetchErr) {
        console.warn('[verifyRazorpayPayment] Gateway live sync request error:', fetchErr);
      }

      // If status changed or needs persisting:
      if (
        reconciledStatus !== order.payment_status ||
        reconciledOrderStatus !== order.order_status ||
        capturedPaymentId !== order.razorpay_payment_id
      ) {
        // Enforce rule: never downgrade an already PAID order
        if (order.payment_status === 'PAID' && reconciledStatus !== 'PAID') {
          reconciledStatus = 'PAID';
          reconciledOrderStatus = order.order_status;
        }

        await supabaseAdmin
          .from('orders')
          .update({
            payment_status: reconciledStatus,
            order_status: reconciledOrderStatus,
            ...(capturedPaymentId ? { razorpay_payment_id: capturedPaymentId } : {}),
            updated_at: new Date().toISOString(),
          })
          .eq('id', orderId);

        if (reconciledStatus === 'PAID' && order.payment_status !== 'PAID') {
          try {
            await supabaseAdmin.from('order_status_history').insert({
              order_id: orderId,
              status: 'CONFIRMED',
              title: 'Payment Captured',
              description: `Payment captured via Razorpay Dashboard reconciliation (${capturedPaymentId}). Order confirmed.`,
            });
          } catch {
            // Non-fatal
          }
        }
      }

      return new Response(
        JSON.stringify({
          success: true,
          orderId,
          paymentStatus: reconciledStatus,
          orderStatus: reconciledOrderStatus,
          razorpayPaymentId: capturedPaymentId,
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // 6. STANDARD PAYMENT VERIFICATION MODE (HMAC Signature Check)
    if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
      return new Response(
        JSON.stringify({ error: 'Missing required payment verification fields.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Verify razorpay_order_id matches the order record
    if (order.razorpay_order_id !== razorpayOrderId) {
      return new Response(
        JSON.stringify({ error: 'Razorpay order identifier does not match order record.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Idempotency: if already paid, return early with success
    if (order.payment_status === 'PAID') {
      return new Response(
        JSON.stringify({ success: true, orderId, paymentStatus: 'PAID' }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (!razorpayKeySecret) {
      return new Response(
        JSON.stringify({ error: 'Server payment key secret not configured.' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const signingString = `${razorpayOrderId}|${razorpayPaymentId}`;
    const expectedSignature = await computeHmacSha256(razorpayKeySecret, signingString);

    const signaturesMatch = timingSafeEqual(
      expectedSignature.toLowerCase(),
      razorpaySignature.toLowerCase()
    );

    if (!signaturesMatch) {
      console.warn('[verifyRazorpayPayment] Signature mismatch for order:', orderId);
      await supabaseAdmin
        .from('orders')
        .update({
          payment_status: 'FAILED',
          updated_at: new Date().toISOString(),
        })
        .eq('id', orderId);

      return new Response(
        JSON.stringify({ error: 'Payment signature verification failed. Please contact support.' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Query Razorpay to inspect if payment is captured or authorized
    let finalPaymentStatus = 'PAID';
    let finalOrderStatus = 'CONFIRMED';

    if (basicAuth) {
      try {
        const rzpPayRes = await fetch(
          `https://api.razorpay.com/v1/payments/${razorpayPaymentId}`,
          { headers: { Authorization: `Basic ${basicAuth}` } }
        );
        if (rzpPayRes.ok) {
          const payData = (await rzpPayRes.json()) as RazorpayPaymentEntity;
          if (payData.status === 'authorized') {
            // Attempt server-side capture for authorized payment
            const orderAmountPaise = Math.round(Number(order.estimated_total) * 100);
            const amountToCapture = payData.amount || orderAmountPaise;
            const captured = await captureRazorpayPayment(razorpayPaymentId, amountToCapture, basicAuth);
            if (captured && (captured.status === 'captured' || captured.captured === true)) {
              finalPaymentStatus = 'PAID';
              finalOrderStatus = 'CONFIRMED';
            } else {
              // If capture fails, keep as AUTHORIZED (never treat AUTHORIZED as PAID)
              finalPaymentStatus = 'AUTHORIZED';
              finalOrderStatus = 'PENDING_PAYMENT';
            }
          } else if (payData.status === 'captured' || payData.captured === true) {
            finalPaymentStatus = 'PAID';
            finalOrderStatus = 'CONFIRMED';
          } else if (payData.status === 'failed') {
            finalPaymentStatus = 'FAILED';
            finalOrderStatus = 'CANCELLED';
          }
        }
      } catch (err) {
        console.warn('[verifyRazorpayPayment] Razorpay payment query error, defaulting to PAID on valid signature:', err);
      }
    }

    // Atomic Status Update
    const { error: updateError } = await supabaseAdmin
      .from('orders')
      .update({
        payment_status: finalPaymentStatus,
        order_status: finalOrderStatus,
        razorpay_payment_id: razorpayPaymentId,
        razorpay_signature: razorpaySignature,
        updated_at: new Date().toISOString(),
      })
      .eq('id', orderId);

    if (updateError) {
      console.error('[verifyRazorpayPayment] Database update failed:', updateError);
      return new Response(
        JSON.stringify({ error: 'Failed to update order status in database.' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (finalPaymentStatus === 'PAID') {
      if (order.coupon_code) {
        try {
          await supabaseAdmin.rpc('increment_coupon_usage', {
            p_code: order.coupon_code,
            p_order_id: orderId,
            p_customer_id: order.customer_id,
            p_discount_applied: Number(order.discount_amount || 0),
          });
        } catch {
          // Non-fatal
        }
      }
      try {
        await supabaseAdmin.from('order_status_history').insert({
          order_id: orderId,
          status: 'CONFIRMED',
          title: 'Payment Confirmed',
          description: `Payment verified (${razorpayPaymentId}). Order confirmed for fulfillment.`,
        });
      } catch {
        // Non-fatal
      }
    }

    return new Response(
      JSON.stringify({ success: true, orderId, paymentStatus: finalPaymentStatus }),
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
