// ==============================================================================
// ELAVIN FASHION HUB — Supabase Edge Function: sync-razorpay-payment
// Dedicated Live Gateway Payment Synchronization & State Reconciliation
// ==============================================================================

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { isExactPaiseMatch, rupeesToPaise } from '../_shared/checkout-money.ts';
import { buildCorsHeaders } from '../_shared/cors.ts';

export const corsHeaders = {
  'Access-Control-Allow-Origin': 'https://elavinfashionhub.elavintechsolution.in',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Vary': 'Origin',
};

interface SyncPaymentPayload {
  orderId: string;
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
      console.log(`[syncRazorpayPayment] Successfully captured payment ${paymentId}`);
      return data;
    } else {
      const errText = await res.text();
      console.warn(`[syncRazorpayPayment] Capture failed for payment ${paymentId}:`, errText);
      return null;
    }
  } catch (err) {
    console.warn(`[syncRazorpayPayment] Capture network exception for ${paymentId}:`, err);
    return null;
  }
}

async function captureLegacyOrderPayment(
  supabaseAdmin: ReturnType<typeof createClient>,
  orderId: string,
  customerId: string,
  payment: RazorpayPaymentEntity,
  amountPaise: number,
  basicAuth: string
): Promise<{ state: 'CAPTURED' | 'BUSY' | 'AUTHORIZED' | 'UNKNOWN'; payment?: RazorpayPaymentEntity }> {
  const claimToken = crypto.randomUUID();
  const { data, error } = await supabaseAdmin.rpc('claim_legacy_order_payment_capture', {
    p_order_id: orderId,
    p_customer_id: customerId,
    p_payment_id: payment.id,
    p_claim_token: claimToken,
    p_lease_seconds: 120,
  });
  if (error || !data) return { state: 'UNKNOWN' };
  if (data.state === 'BUSY') return { state: 'BUSY' };
  if (data.state !== 'CLAIMED') return { state: 'UNKNOWN' };

  const result = await captureRazorpayPayment(payment.id, amountPaise, basicAuth);
  if (result?.status === 'captured' || result?.captured === true) {
    return { state: 'CAPTURED', payment: result };
  }

  if (result?.status === 'authorized') {
    await supabaseAdmin.rpc('release_legacy_order_payment_capture', {
      p_order_id: orderId,
      p_claim_token: claimToken,
    });
    return { state: 'AUTHORIZED', payment: result };
  }

  // A failed request can have an ambiguous gateway outcome. Read the payment
  // before releasing the lock; keep the lease if the outcome cannot be known.
  try {
    const response = await fetch(`https://api.razorpay.com/v1/payments/${payment.id}`, {
      headers: { Authorization: `Basic ${basicAuth}` },
    });
    if (response.ok) {
      const latest = (await response.json()) as RazorpayPaymentEntity;
      if (latest.status === 'captured' || latest.captured === true) {
        return { state: 'CAPTURED', payment: latest };
      }
      if (latest.status === 'authorized') {
        await supabaseAdmin.rpc('release_legacy_order_payment_capture', {
          p_order_id: orderId,
          p_claim_token: claimToken,
        });
        return { state: 'AUTHORIZED', payment: latest };
      }
    }
  } catch {
    // Keep lease until expiry; retry will first reconcile with Razorpay.
  }
  return { state: 'UNKNOWN' };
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

    // Auth Guard
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'You must be signed in to sync order status.' }),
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

    // Parse Payload
    const payload = (await req.json()) as SyncPaymentPayload;
    const { orderId } = payload ?? {};

    if (!orderId) {
      return new Response(JSON.stringify({ error: 'orderId is required.' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Fetch Order & Ownership Check
    const { data: order, error: fetchError } = await supabaseAdmin
      .from('orders')
      .select('*')
      .eq('id', orderId)
      .maybeSingle();

    if (fetchError || !order) {
      return new Response(JSON.stringify({ error: 'Order not found.' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (order.customer_id !== uid) {
      return new Response(JSON.stringify({ error: 'You are not authorized to sync this order.' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const basicAuth =
      razorpayKeyId && razorpayKeySecret ? btoa(`${razorpayKeyId}:${razorpayKeySecret}`) : null;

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

    let reconciledStatus = order.payment_status;
    let reconciledOrderStatus = order.order_status;
    let capturedPaymentId = order.razorpay_payment_id;

    // Query Razorpay API for live payment status
    if (order.razorpay_order_id) {
      const rzpRes = await fetch(
        `https://api.razorpay.com/v1/orders/${order.razorpay_order_id}/payments`,
        {
          headers: { Authorization: `Basic ${basicAuth}` },
        }
      );

      if (rzpRes.ok) {
        const data = await rzpRes.json();
        const payments = (Array.isArray(data?.items) ? data.items : []) as RazorpayPaymentEntity[];

        const capturedPayment = payments.find(
          (p) => p.status === 'captured' || p.captured === true
        );
        const authorizedPayment = payments.find((p) => p.status === 'authorized');
        const failedPayment = payments.find((p) => p.status === 'failed');

        if (capturedPayment) {
          const orderAmountPaise = rupeesToPaise(String(order.estimated_total));
          if (
            capturedPayment.order_id !== order.razorpay_order_id ||
            !isExactPaiseMatch(orderAmountPaise, capturedPayment.amount) ||
            String(capturedPayment.currency).toUpperCase() !== 'INR'
          ) {
            return new Response(
              JSON.stringify({ error: 'Captured payment does not match the order amount, currency, or order ID.' }),
              { status: 409, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
            );
          }
          reconciledStatus = 'PAID';
          reconciledOrderStatus = 'CONFIRMED';
          capturedPaymentId = capturedPayment.id;
        } else if (authorizedPayment) {
          // Attempt server-side capture of authorized payment
          const orderAmountPaise = rupeesToPaise(String(order.estimated_total));
          if (
            authorizedPayment.order_id !== order.razorpay_order_id ||
            !isExactPaiseMatch(orderAmountPaise, authorizedPayment.amount) ||
            String(authorizedPayment.currency).toUpperCase() !== 'INR'
          ) {
            return new Response(JSON.stringify({ error: 'Authorized payment does not match the order amount or currency.' }), {
              status: 409,
              headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            });
          }
          const capture = await captureLegacyOrderPayment(
            supabaseAdmin,
            order.id,
            uid,
            authorizedPayment,
            orderAmountPaise,
            basicAuth
          );
          if (capture.state === 'BUSY') {
            return new Response(JSON.stringify({ success: false, orderId, paymentStatus: 'AUTHORIZED', verificationRequired: true }), {
              status: 202,
              headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            });
          }
          if (capture.state === 'CAPTURED' && capture.payment) {
            reconciledStatus = 'PAID';
            reconciledOrderStatus = 'CONFIRMED';
            capturedPaymentId = capture.payment.id;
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
          const orderAmountPaise = rupeesToPaise(String(order.estimated_total));
          if (
            (order.razorpay_order_id && payment.order_id !== order.razorpay_order_id) ||
            !isExactPaiseMatch(orderAmountPaise, payment.amount) ||
            String(payment.currency).toUpperCase() !== 'INR'
          ) {
            return new Response(
              JSON.stringify({ error: 'Captured payment does not match the order amount, currency, or order ID.' }),
              { status: 409, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
            );
          }
          reconciledStatus = 'PAID';
          reconciledOrderStatus = 'CONFIRMED';
          capturedPaymentId = payment.id;
        } else if (payment.status === 'authorized') {
          // Attempt server-side capture of authorized payment
          const orderAmountPaise = rupeesToPaise(String(order.estimated_total));
          if (
            payment.order_id !== order.razorpay_order_id ||
            !isExactPaiseMatch(orderAmountPaise, payment.amount) ||
            String(payment.currency).toUpperCase() !== 'INR'
          ) {
            return new Response(JSON.stringify({ error: 'Authorized payment does not match the order amount or currency.' }), {
              status: 409,
              headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            });
          }
          const capture = await captureLegacyOrderPayment(
            supabaseAdmin,
            order.id,
            uid,
            payment,
            orderAmountPaise,
            basicAuth
          );
          if (capture.state === 'BUSY') {
            return new Response(JSON.stringify({ success: false, orderId, paymentStatus: 'AUTHORIZED', verificationRequired: true }), {
              status: 202,
              headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            });
          }
          if (capture.state === 'CAPTURED' && capture.payment) {
            reconciledStatus = 'PAID';
            reconciledOrderStatus = 'CONFIRMED';
            capturedPaymentId = capture.payment.id;
          } else {
            reconciledStatus = 'AUTHORIZED';
            capturedPaymentId = payment.id;
          }
        } else if (payment.status === 'failed' && order.payment_status !== 'PAID') {
          reconciledStatus = 'FAILED';
        }
      }
    }

    // Never downgrade an already PAID order
    if (order.payment_status === 'PAID' && reconciledStatus !== 'PAID') {
      reconciledStatus = 'PAID';
      reconciledOrderStatus = order.order_status;
    }

    // Update if changed
    if (
      reconciledStatus !== order.payment_status ||
      reconciledOrderStatus !== order.order_status ||
      capturedPaymentId !== order.razorpay_payment_id
    ) {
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
  } catch (err: unknown) {
    console.error('[syncRazorpayPayment] Unexpected error:', err);
    return new Response(JSON.stringify({ error: 'Internal server error' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
