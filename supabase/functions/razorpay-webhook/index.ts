// ==============================================================================
// ELAVIN FASHION HUB — Supabase Edge Function: razorpay-webhook
// Idempotent Webhook Processing, Raw HMAC Validation & Multi-Event Payment Sync
// ==============================================================================

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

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
  const hashArray = Array.from(new Uint8Array(signature));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return new Response('Method Not Allowed', { status: 405 });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    const webhookSecret = Deno.env.get('RAZORPAY_WEBHOOK_SECRET') ?? '';

    const receivedSignature = req.headers.get('x-razorpay-signature');

    if (!webhookSecret || !receivedSignature) {
      console.warn('[razorpayWebhook] Missing webhook secret or x-razorpay-signature header');
      return new Response('Bad Request: Missing signature', { status: 400 });
    }

    // 1. Mandatory Raw Body HMAC-SHA256 Signature Validation
    const rawBody = await req.text();
    const expectedSignature = await computeHmacSha256(webhookSecret, rawBody);

    if (!timingSafeEqual(expectedSignature.toLowerCase(), receivedSignature.toLowerCase())) {
      console.warn('[razorpayWebhook] Invalid webhook signature');
      return new Response('Invalid signature', { status: 400 });
    }

    // 2. Parse Validated Webhook Payload
    const event = JSON.parse(rawBody);
    const eventId = event?.id;
    const eventType = event?.event;

    if (!eventId || !eventType) {
      return new Response('Missing event id or type', { status: 400 });
    }

    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

    // 3. Idempotency: Check if event was already processed
    const { data: existingEvent } = await supabaseAdmin
      .from('payment_events')
      .select('id')
      .eq('id', eventId)
      .maybeSingle();

    if (existingEvent) {
      console.log('[razorpayWebhook] Duplicate event already processed, returning 200 OK:', eventId);
      return new Response('OK (Duplicate)', { status: 200 });
    }

    // 4. Record Event in payment_events table
    const { error: insertError } = await supabaseAdmin.from('payment_events').insert({
      id: eventId,
      type: eventType,
      payload: event,
      processed_at: new Date().toISOString(),
    });

    if (insertError) {
      if (insertError.code === '23505') {
        console.log('[razorpayWebhook] Concurrent insert handled gracefully, skipping:', eventId);
        return new Response('OK (Duplicate)', { status: 200 });
      }
      console.error('[razorpayWebhook] Error recording payment event:', insertError);
      return new Response('Failed to log event', { status: 500 });
    }

    // 5. Handle Verified Payment Events
    const payload = event.payload;
    const paymentEntity = payload?.payment?.entity;
    const orderEntity = payload?.order?.entity;
    const rzpOrderId = paymentEntity?.order_id ?? orderEntity?.id;
    const rzpPaymentId = paymentEntity?.id;

    if (rzpOrderId) {
      if (eventType === 'payment.captured' || eventType === 'order.paid') {
        const { data: order } = await supabaseAdmin
          .from('orders')
          .select('id, payment_status, razorpay_payment_id')
          .eq('razorpay_order_id', rzpOrderId)
          .maybeSingle();

        if (order && order.payment_status !== 'PAID') {
          await supabaseAdmin
            .from('orders')
            .update({
              payment_status: 'PAID',
              order_status: 'CONFIRMED',
              ...(rzpPaymentId ? { razorpay_payment_id: rzpPaymentId } : {}),
              updated_at: new Date().toISOString(),
            })
            .eq('id', order.id);

          try {
            await supabaseAdmin.from('order_status_history').insert({
              order_id: order.id,
              status: 'CONFIRMED',
              title: 'Payment Captured',
              description: `Payment confirmed via Razorpay (${rzpPaymentId || 'webhook'}). Order placed in Elavin fulfillment queue.`,
            });
          } catch {
            // Non-fatal if order_status_history table is not yet deployed
          }

          console.log('[razorpayWebhook] Order confirmed & marked PAID via webhook:', order.id);
        }
      } else if (eventType === 'payment.authorized') {
        const { data: order } = await supabaseAdmin
          .from('orders')
          .select('id, payment_status, estimated_total')
          .eq('razorpay_order_id', rzpOrderId)
          .maybeSingle();

        // Never downgrade an already PAID order to AUTHORIZED
        if (order && order.payment_status !== 'PAID') {
          const razorpayKeyId = Deno.env.get('RAZORPAY_KEY_ID') ?? '';
          const razorpayKeySecret = Deno.env.get('RAZORPAY_KEY_SECRET') ?? '';
          let wasCaptured = false;

          if (razorpayKeyId && razorpayKeySecret && rzpPaymentId) {
            try {
              const basicAuth = btoa(`${razorpayKeyId}:${razorpayKeySecret}`);
              const amountPaise = paymentEntity?.amount || Math.round(Number(order.estimated_total) * 100);
              const capRes = await fetch(`https://api.razorpay.com/v1/payments/${rzpPaymentId}/capture`, {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  Authorization: `Basic ${basicAuth}`,
                },
                body: JSON.stringify({ amount: amountPaise, currency: 'INR' }),
              });
              if (capRes.ok) {
                const capData = await capRes.json();
                if (capData.status === 'captured' || capData.captured === true) {
                  wasCaptured = true;
                  console.log('[razorpayWebhook] Auto-captured authorized payment:', rzpPaymentId);
                }
              }
            } catch (capErr) {
              console.warn('[razorpayWebhook] Failed to auto-capture authorized payment:', capErr);
            }
          }

          if (wasCaptured) {
            await supabaseAdmin
              .from('orders')
              .update({
                payment_status: 'PAID',
                order_status: 'CONFIRMED',
                ...(rzpPaymentId ? { razorpay_payment_id: rzpPaymentId } : {}),
                updated_at: new Date().toISOString(),
              })
              .eq('id', order.id);

            try {
              await supabaseAdmin.from('order_status_history').insert({
                order_id: order.id,
                status: 'CONFIRMED',
                title: 'Payment Captured',
                description: `Payment captured & verified via Razorpay (${rzpPaymentId}). Order confirmed.`,
              });
            } catch {
              // Non-fatal
            }
            console.log('[razorpayWebhook] Order marked PAID via auto-captured webhook:', order.id);
          } else {
            // Never treat AUTHORIZED as PAID if not captured
            await supabaseAdmin
              .from('orders')
              .update({
                payment_status: 'AUTHORIZED',
                ...(rzpPaymentId ? { razorpay_payment_id: rzpPaymentId } : {}),
                updated_at: new Date().toISOString(),
              })
              .eq('id', order.id);

            console.log('[razorpayWebhook] Order marked AUTHORIZED via webhook:', order.id);
          }
        }
      } else if (eventType === 'payment.failed') {
        const { data: order } = await supabaseAdmin
          .from('orders')
          .select('id, payment_status')
          .eq('razorpay_order_id', rzpOrderId)
          .maybeSingle();

        // Never overwrite a successfully PAID order with FAILED
        if (order && order.payment_status !== 'PAID') {
          await supabaseAdmin
            .from('orders')
            .update({
              payment_status: 'FAILED',
              updated_at: new Date().toISOString(),
            })
            .eq('id', order.id);

          console.log('[razorpayWebhook] Order marked failed via webhook:', order.id);
        }
      }
    }

    // Handle refund status webhooks truthfully (refund.processed / refund.failed)
    const refundEntity = payload?.refund?.entity;
    if (refundEntity?.id && (eventType === 'refund.processed' || eventType === 'refund.failed')) {
      const rzpRefundId = String(refundEntity.id);
      const isSuccess = eventType === 'refund.processed';
      const nowIso = new Date().toISOString();

      await supabaseAdmin
        .from('orders')
        .update({
          refund_status: isSuccess ? 'COMPLETED' : 'FAILED',
          updated_at: nowIso,
        })
        .eq('razorpay_refund_id', rzpRefundId);

      await supabaseAdmin
        .from('order_requests')
        .update({
          status: isSuccess ? 'COMPLETED' : 'REFUND_FAILED',
          refund_completed_at: isSuccess ? nowIso : null,
          refund_error: isSuccess ? null : 'Gateway refund reported failed by Razorpay webhook',
          updated_at: nowIso,
        })
        .eq('razorpay_refund_id', rzpRefundId);
    }

    return new Response('OK', { status: 200 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Internal server error';
    console.error('[razorpayWebhook] Unhandled webhook error:', message);
    return new Response('Internal Server Error', { status: 500 });
  }
});
