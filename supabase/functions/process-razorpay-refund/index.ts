// ==============================================================================
// ELAVIN FASHION HUB — Supabase Edge Function: process-razorpay-refund
// Secure Server-side Razorpay Gateway Refund Processing (Resolves WKF-02)
// ==============================================================================

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') || '';
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
    const razorpayKeyId = Deno.env.get('NEXT_PUBLIC_RAZORPAY_KEY_ID') || Deno.env.get('RAZORPAY_KEY_ID') || '';
    const razorpayKeySecret = Deno.env.get('RAZORPAY_KEY_SECRET') || '';

    if (!supabaseUrl || !serviceRoleKey) {
      return new Response(
        JSON.stringify({ error: 'Server misconfiguration: missing Supabase credentials' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'Missing Authorization header' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // 1. Authenticate the caller session
    const supabaseClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user }, error: authError } = await supabaseClient.auth.getUser();

    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized: invalid or expired session' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // 2. Verify active staff with PAYMENT_REFUND_EXECUTE or SuperAdmin
    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey);
    const { data: callerRole, error: roleError } = await supabaseAdmin
      .from('staff_roles')
      .select('role, permissions, is_active')
      .eq('user_id', user.id)
      .eq('is_active', true)
      .single();

    if (roleError || !callerRole) {
      return new Response(
        JSON.stringify({ error: 'Forbidden: caller is not active staff' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const isSuperAdmin = callerRole.role === 'SuperAdmin';
    const hasRefundPerm = Array.isArray(callerRole.permissions) && callerRole.permissions.includes('PAYMENT_REFUND_EXECUTE');

    if (!isSuperAdmin && !hasRefundPerm) {
      return new Response(
        JSON.stringify({ error: 'Forbidden: caller lacks PAYMENT_REFUND_EXECUTE permission' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // 3. Parse and validate payload
    const body = await req.json();
    const { orderId, amount, notes, requestId } = body;

    if (!orderId) {
      return new Response(
        JSON.stringify({ error: 'orderId is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // 4. Fetch order details
    const { data: order, error: orderError } = await supabaseAdmin
      .from('orders')
      .select('*')
      .eq('id', orderId)
      .single();

    if (orderError || !order) {
      return new Response(
        JSON.stringify({ error: `Order not found: ${orderId}` }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const refundAmount = amount ? Number(amount) : Number(order.estimated_total || 0);

    if (refundAmount <= 0) {
      return new Response(
        JSON.stringify({ error: 'Refund amount must be greater than zero' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (refundAmount > Number(order.estimated_total || 0)) {
      return new Response(
        JSON.stringify({ error: `Refund amount cannot exceed order total of ₹${order.estimated_total}` }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // 5. Execute Razorpay Gateway Refund (Truthful confirmation: never fake success)
    const nowIso = new Date().toISOString();
    const paymentId = order.razorpay_payment_id ? String(order.razorpay_payment_id) : '';

    if (!razorpayKeyId || !razorpayKeySecret || !paymentId || paymentId.startsWith('pay_mock_')) {
      const failureReason = !paymentId
        ? 'Missing Razorpay payment ID on order.'
        : paymentId.startsWith('pay_mock_')
          ? 'Mock payment IDs cannot be refunded via live Razorpay API.'
          : 'Razorpay API credentials are not configured.';

      await supabaseAdmin
        .from('orders')
        .update({ refund_status: 'FAILED', refund_amount: refundAmount, refund_notes: failureReason, updated_at: nowIso })
        .eq('id', orderId);

      if (requestId) {
        await supabaseAdmin
          .from('order_requests')
          .update({ status: 'REFUND_FAILED', refund_error: failureReason, refund_amount: refundAmount, updated_at: nowIso })
          .eq('id', requestId);
      }

      return new Response(
        JSON.stringify({ success: false, refundStatus: 'FAILED', error: failureReason }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    let razorpayRefundId = '';
    let rzpRawStatus = 'pending';

    try {
      const credentials = btoa(`${razorpayKeyId}:${razorpayKeySecret}`);
      const rzpResponse = await fetch(`https://api.razorpay.com/v1/payments/${paymentId}/refund`, {
        method: 'POST',
        headers: {
          'Authorization': `Basic ${credentials}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: Math.round(refundAmount * 100),
          notes: {
            orderId,
            requestId: requestId || '',
            orderNumber: order.order_number || order.id,
            initiatedBy: user.email,
            notes: notes || 'Admin dashboard authorized refund',
          },
        }),
      });

      const rzpData = await rzpResponse.json();

      if (!rzpResponse.ok || !rzpData?.id) {
        throw new Error(rzpData?.error?.description || 'Razorpay Gateway Refund request failed');
      }

      razorpayRefundId = String(rzpData.id);
      rzpRawStatus = typeof rzpData.status === 'string' ? rzpData.status.toLowerCase() : 'pending';
    } catch (rzpErr: unknown) {
      const msg = rzpErr instanceof Error ? rzpErr.message : 'Gateway refund failed';
      await supabaseAdmin
        .from('orders')
        .update({ refund_status: 'FAILED', refund_amount: refundAmount, refund_notes: msg, updated_at: nowIso })
        .eq('id', orderId);

      if (requestId) {
        await supabaseAdmin
          .from('order_requests')
          .update({ status: 'REFUND_FAILED', refund_error: msg, refund_amount: refundAmount, updated_at: nowIso })
          .eq('id', requestId);
      }

      return new Response(
        JSON.stringify({ success: false, refundStatus: 'FAILED', error: `Gateway error: ${msg}` }),
        { status: 502, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const orderRefundStatus =
      rzpRawStatus === 'processed' ? 'COMPLETED' : rzpRawStatus === 'failed' ? 'FAILED' : 'PROCESSING';
    const requestRefundStatus =
      orderRefundStatus === 'COMPLETED' ? 'COMPLETED' : orderRefundStatus === 'FAILED' ? 'REFUND_FAILED' : 'REFUND_PENDING';

    // 6. Update order status and refund record
    const { error: updateOrderError } = await supabaseAdmin
      .from('orders')
      .update({
        refund_status: orderRefundStatus,
        refund_amount: refundAmount,
        razorpay_refund_id: razorpayRefundId,
        refund_notes: notes || `Razorpay refund ${razorpayRefundId} (${orderRefundStatus})`,
        updated_at: nowIso,
      })
      .eq('id', orderId);

    if (updateOrderError) {
      console.error('Failed to update order refund status:', updateOrderError);
    }

    // Update order_requests if present
    const reqQuery = supabaseAdmin
      .from('order_requests')
      .update({
        status: requestRefundStatus,
        refund_amount: refundAmount,
        razorpay_refund_id: razorpayRefundId,
        refund_initiated_at: nowIso,
        refund_completed_at: orderRefundStatus === 'COMPLETED' ? nowIso : null,
        refund_error: orderRefundStatus === 'FAILED' ? `Razorpay refund ${razorpayRefundId} failed` : null,
        admin_notes: notes || `Refund ${razorpayRefundId} (${requestRefundStatus})`,
        updated_at: nowIso,
      });

    if (requestId) {
      await reqQuery.eq('id', requestId);
    } else {
      await reqQuery.eq('order_id', orderId);
    }

    if (order.customer_id) {
      await supabaseAdmin.from('customer_notifications').insert([{
        user_id: order.customer_id,
        order_id: orderId,
        title: orderRefundStatus === 'COMPLETED' ? 'Refund Completed' : 'Refund Initiated',
        message: `Refund of ₹${refundAmount.toLocaleString('en-IN')} (${razorpayRefundId}) is ${orderRefundStatus}.`,
        type: 'REFUND_UPDATE',
      }]);
    }

    // 7. Write immutable audit log
    await supabaseAdmin.from('audit_logs').insert([{
      actor_id: user.id,
      actor_role: callerRole.role,
      action: 'PAYMENT_REFUND_EXECUTED',
      entity_type: 'orders',
      entity_id: orderId,
      metadata: {
        orderNumber: order.order_number,
        requestId: requestId || null,
        refundAmount,
        razorpayRefundId,
        razorpayStatus: rzpRawStatus,
        mappedStatus: orderRefundStatus,
        paymentId,
        notes: notes || null,
      },
      created_at: nowIso,
    }]);

    return new Response(
      JSON.stringify({
        success: orderRefundStatus !== 'FAILED',
        refundStatus: orderRefundStatus,
        message: `Refund ${razorpayRefundId} status: ${orderRefundStatus}.`,
        refundId: razorpayRefundId,
        orderId,
        refundAmount,
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Internal server error';
    return new Response(
      JSON.stringify({ error: msg }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
