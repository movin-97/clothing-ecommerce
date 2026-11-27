'use server';

// ==============================================================================
// ELAVIN FASHION HUB — Admin Razorpay Refund Server Action
// Authoritative staff-verified Razorpay Refund API execution with truthful
// PENDING / PROCESSING / FAILED / COMPLETED status tracking (never faked).
// ==============================================================================

import { getSupabaseServerClient } from '@/lib/supabase/server';
import { getSupabaseAdminClient } from '@/lib/supabase/admin';

export interface ProcessRefundResult {
  success: boolean;
  refundStatus: 'PROCESSING' | 'COMPLETED' | 'FAILED';
  razorpayRefundId?: string;
  message: string;
}

export async function processAdminRazorpayRefundAction(params: {
  orderId: string;
  amount: number;
  notes?: string;
  requestId?: string;
}): Promise<ProcessRefundResult> {
  const { orderId, amount, notes, requestId } = params;

  const serverClient = await getSupabaseServerClient();
  const adminClient = getSupabaseAdminClient();

  if (!serverClient || !adminClient) {
    throw new Error('Supabase server services are unavailable.');
  }

  // 1. Authenticate caller session & verify active staff role
  const {
    data: { user },
    error: authError,
  } = await serverClient.auth.getUser();

  if (authError || !user) {
    throw new Error('Unauthorized: please sign in to an active staff session.');
  }

  const { data: staffRole, error: roleError } = await adminClient
    .from('staff_roles')
    .select('role, permissions, is_active')
    .eq('user_id', user.id)
    .eq('is_active', true)
    .maybeSingle();

  if (roleError || !staffRole) {
    throw new Error('Forbidden: staff account is not active.');
  }

  const isSuperAdmin = staffRole.role === 'SuperAdmin';
  const permissions = Array.isArray(staffRole.permissions)
    ? (staffRole.permissions as string[])
    : [];
  if (!isSuperAdmin && !permissions.includes('PAYMENT_REFUND_EXECUTE')) {
    throw new Error('Forbidden: missing PAYMENT_REFUND_EXECUTE permission.');
  }

  // 2. Load order & validate refundable eligibility
  const { data: order, error: orderErr } = await adminClient
    .from('orders')
    .select(
      'id, customer_id, estimated_total, payment_status, razorpay_payment_id, refund_status, razorpay_refund_id'
    )
    .eq('id', orderId)
    .maybeSingle();

  if (orderErr || !order) {
    throw new Error(`Order not found: ${orderId}`);
  }

  if (order.payment_status !== 'PAID') {
    throw new Error('Cannot issue gateway refund because order payment is not PAID.');
  }

  const refundAmount = Math.round(Number(amount) * 100) / 100;
  const maxTotal = Number(order.estimated_total || 0);
  if (!Number.isFinite(refundAmount) || refundAmount <= 0) {
    throw new Error('Refund amount must be greater than ₹0.');
  }
  if (refundAmount > maxTotal) {
    throw new Error(`Refund amount ₹${refundAmount} exceeds order total ₹${maxTotal}.`);
  }

  const paymentId = order.razorpay_payment_id ? String(order.razorpay_payment_id) : '';
  const keyId =
    process.env.RAZORPAY_KEY_ID || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || '';
  const keySecret = process.env.RAZORPAY_KEY_SECRET || '';
  const nowIso = new Date().toISOString();

  const recordFailure = async (reason: string): Promise<ProcessRefundResult> => {
    await adminClient
      .from('orders')
      .update({
        refund_status: 'FAILED',
        refund_amount: refundAmount,
        refund_notes: reason,
        updated_at: nowIso,
      })
      .eq('id', orderId);

    if (requestId) {
      await adminClient
        .from('order_requests')
        .update({
          status: 'REFUND_FAILED',
          refund_amount: refundAmount,
          refund_error: reason,
          updated_at: nowIso,
        })
        .eq('id', requestId);
    }

    await adminClient.from('audit_logs').insert([
      {
        actor_id: user.id,
        actor_role: staffRole.role,
        action: 'PAYMENT_REFUND_FAILED',
        entity_type: 'orders',
        entity_id: orderId,
        metadata: {
          requestId: requestId || null,
          refundAmount,
          paymentId: paymentId || null,
          error: reason,
        },
        created_at: nowIso,
      },
    ]);

    return {
      success: false,
      refundStatus: 'FAILED',
      message: reason,
    };
  };

  if (!paymentId || paymentId.startsWith('pay_mock_') || !keyId || !keySecret) {
    return recordFailure(
      !paymentId
        ? 'Missing Razorpay Payment ID on order. Refund could not be sent to gateway.'
        : paymentId.startsWith('pay_mock_')
          ? 'Test/mock payment ID cannot be refunded via live Razorpay API.'
          : 'Razorpay API credentials (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET) are not configured on server.'
    );
  }

  // 3. Call Razorpay Refunds API
  const basicAuth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
  let rzpData: Record<string, unknown> = {};

  try {
    const res = await fetch(`https://api.razorpay.com/v1/payments/${paymentId}/refund`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basicAuth}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: Math.round(refundAmount * 100),
        notes: {
          orderId,
          requestId: requestId || '',
          initiatedBy: user.email || user.id,
          reason: notes || 'Admin authorized refund',
        },
      }),
    });

    rzpData = (await res.json()) as Record<string, unknown>;
    if (!res.ok) {
      const errObj = rzpData.error as Record<string, unknown> | undefined;
      const errDesc =
        (errObj && typeof errObj.description === 'string' && errObj.description) ||
        `Razorpay gateway rejected refund (HTTP ${res.status}).`;
      return recordFailure(errDesc);
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Network error calling Razorpay API.';
    return recordFailure(msg);
  }

  const rzpRefundId = typeof rzpData.id === 'string' ? rzpData.id : '';
  const rzpRawStatus = typeof rzpData.status === 'string' ? rzpData.status.toLowerCase() : 'pending';

  if (!rzpRefundId) {
    return recordFailure('Razorpay gateway did not return a valid refund reference ID.');
  }

  const mappedOrderRefundStatus: 'PROCESSING' | 'COMPLETED' | 'FAILED' =
    rzpRawStatus === 'processed'
      ? 'COMPLETED'
      : rzpRawStatus === 'failed'
        ? 'FAILED'
        : 'PROCESSING';

  const mappedRequestStatus =
    mappedOrderRefundStatus === 'COMPLETED'
      ? 'COMPLETED'
      : mappedOrderRefundStatus === 'FAILED'
        ? 'REFUND_FAILED'
        : 'REFUND_PENDING';

  const statusNote =
    mappedOrderRefundStatus === 'COMPLETED'
      ? `Refund ${rzpRefundId} confirmed processed by Razorpay.`
      : mappedOrderRefundStatus === 'PROCESSING'
        ? `Refund ${rzpRefundId} accepted by Razorpay and awaiting bank settlement.`
        : `Refund ${rzpRefundId} reported failed by Razorpay.`;

  await adminClient
    .from('orders')
    .update({
      refund_status: mappedOrderRefundStatus,
      refund_amount: refundAmount,
      razorpay_refund_id: rzpRefundId,
      refund_notes: notes ? `${notes} (${statusNote})` : statusNote,
      updated_at: nowIso,
    })
    .eq('id', orderId);

  if (requestId) {
    await adminClient
      .from('order_requests')
      .update({
        status: mappedRequestStatus,
        refund_amount: refundAmount,
        razorpay_refund_id: rzpRefundId,
        refund_initiated_at: nowIso,
        refund_completed_at: mappedOrderRefundStatus === 'COMPLETED' ? nowIso : null,
        refund_error: mappedOrderRefundStatus === 'FAILED' ? statusNote : null,
        updated_at: nowIso,
      })
      .eq('id', requestId);
  }

  if (order.customer_id) {
    await adminClient.from('customer_notifications').insert([
      {
        user_id: order.customer_id,
        order_id: orderId,
        title:
          mappedOrderRefundStatus === 'COMPLETED'
            ? 'Refund Completed'
            : mappedOrderRefundStatus === 'PROCESSING'
              ? 'Refund Initiated'
              : 'Refund Update',
        message: `Refund of ₹${refundAmount.toLocaleString('en-IN')} (${rzpRefundId}) is ${mappedOrderRefundStatus}.`,
        type: 'REFUND_UPDATE',
      },
    ]);
  }

  await adminClient.from('audit_logs').insert([
    {
      actor_id: user.id,
      actor_role: staffRole.role,
      action: 'PAYMENT_REFUND_EXECUTED',
      entity_type: 'orders',
      entity_id: orderId,
      metadata: {
        requestId: requestId || null,
        refundAmount,
        razorpayRefundId: rzpRefundId,
        razorpayStatus: rzpRawStatus,
        mappedStatus: mappedOrderRefundStatus,
      },
      created_at: nowIso,
    },
  ]);

  return {
    success: mappedOrderRefundStatus !== 'FAILED',
    refundStatus: mappedOrderRefundStatus,
    razorpayRefundId: rzpRefundId,
    message: statusNote,
  };
}
