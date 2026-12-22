// ==============================================================================
// ELAVIN FASHION HUB â€” Supabase Edge Function: process-razorpay-refund
// Secure Server-side Razorpay Gateway Refund & Retry Processing
// ==============================================================================

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { paiseToRupees, rupeesToPaise } from '../_shared/checkout-money.ts';
import { buildCorsHeaders } from '../_shared/cors.ts';

export const corsHeaders = {
  'Access-Control-Allow-Origin': 'https://elavinfashionhub.elavintechsolution.in',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Vary': 'Origin',
};

Deno.serve(async (req: Request) => {
  const reqCorsHeaders = buildCorsHeaders(req);
  const jsonResponse = (payload: Record<string, unknown>, status = 200): Response =>
    new Response(JSON.stringify(payload), {
      status,
      headers: { ...reqCorsHeaders, 'Content-Type': 'application/json' },
    });
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: reqCorsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') || '';
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
    const razorpayKeyId =
      Deno.env.get('RAZORPAY_KEY_ID') || Deno.env.get('NEXT_PUBLIC_RAZORPAY_KEY_ID') || '';
    const razorpayKeySecret = Deno.env.get('RAZORPAY_KEY_SECRET') || '';

    if (!supabaseUrl || !serviceRoleKey) {
      return jsonResponse({ error: 'Server misconfiguration: missing Supabase credentials' }, 500);
    }

    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return jsonResponse({ error: 'Missing Authorization header' }, 401);
    }

    // 1. Authenticate caller session
    const supabaseClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const {
      data: { user },
      error: authError,
    } = await supabaseClient.auth.getUser();

    if (authError || !user) {
      return jsonResponse({ error: 'Unauthorized: invalid or expired session' }, 401);
    }

    // 2. Verify active staff with SuperAdmin, Admin, or PAYMENT_REFUND_EXECUTE
    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey);
    const { data: callerRole, error: roleError } = await supabaseAdmin
      .from('staff_roles')
      .select('role, permissions, is_active')
      .eq('user_id', user.id)
      .eq('is_active', true)
      .maybeSingle();

    if (roleError || !callerRole) {
      return jsonResponse({ error: 'Forbidden: caller is not active staff' }, 403);
    }

    const isSuperOrAdmin = callerRole.role === 'SuperAdmin' || callerRole.role === 'Admin';
    const hasRefundPerm =
      Array.isArray(callerRole.permissions) &&
      callerRole.permissions.includes('PAYMENT_REFUND_EXECUTE');

    if (!isSuperOrAdmin && !hasRefundPerm) {
      return jsonResponse(
        { error: 'Forbidden: caller lacks PAYMENT_REFUND_EXECUTE permission' },
        403
      );
    }

    // 3. Parse & validate payload
    const body = (await req.json()) as {
      orderId?: string;
      requestId?: string | null;
      amount?: number;
      notes?: string;
      retryOfRefundId?: string | null;
      idempotencyKey?: string;
    };

    const orderId = body.orderId?.trim() || '';
    const requestId = body.requestId?.trim() || null;
    const retryOfRefundId = body.retryOfRefundId?.trim() || null;
    const notes = body.notes?.trim() || '';

    if (!orderId) {
      return jsonResponse({ error: 'orderId is required' }, 400);
    }

    // 4. Fetch order & verify captured payment
    const { data: order, error: orderError } = await supabaseAdmin
      .from('orders')
      .select('*')
      .eq('id', orderId)
      .single();

    if (orderError || !order) {
      return jsonResponse({ error: `Order not found: ${orderId}` }, 404);
    }

    if (order.payment_status !== 'PAID') {
      return jsonResponse(
        { error: `Cannot refund order with payment status ${order.payment_status}` },
        400
      );
    }

    // 5. If retrying a failed refund, verify prior attempt is FAILED and has no active retry
    let priorRefund: Record<string, unknown> | null = null;
    if (retryOfRefundId) {
      const { data: prevRow, error: prevErr } = await supabaseAdmin
        .from('refund_transactions')
        .select('*')
        .eq('id', retryOfRefundId)
        .eq('order_id', orderId)
        .single();

      if (prevErr || !prevRow) {
        return jsonResponse({ error: 'Original failed refund record not found.' }, 404);
      }
      if (prevRow.status !== 'FAILED') {
        return jsonResponse(
          { error: `Only FAILED refunds can be retried (current status: ${prevRow.status}).` },
          409
        );
      }

      const { data: existingRetry } = await supabaseAdmin
        .from('refund_transactions')
        .select('id, status')
        .eq('parent_refund_id', retryOfRefundId)
        .in('status', ['PROCESSING', 'SUCCESSFUL'])
        .maybeSingle();

      if (existingRetry) {
        return jsonResponse(
          { error: `A retry for this refund is already ${existingRetry.status}.` },
          409
        );
      }

      priorRefund = prevRow;
    }

    const effectiveRequestId =
      requestId || (priorRefund?.order_request_id ? String(priorRefund.order_request_id) : null);

    // 6. Verify associated order_request if provided
    if (effectiveRequestId) {
      const { data: reqRow, error: reqErr } = await supabaseAdmin
        .from('order_requests')
        .select('id, order_id, request_type, status, video_verification_status, refund_amount')
        .eq('id', effectiveRequestId)
        .eq('order_id', orderId)
        .single();

      if (reqErr || !reqRow) {
        return jsonResponse({ error: 'Associated order request not found for this order.' }, 404);
      }
      if (reqRow.request_type === 'EXCHANGE') {
        return jsonResponse(
          { error: 'Size exchange requests cannot trigger monetary refunds.' },
          400
        );
      }
      if (!['APPROVED', 'REFUND_FAILED'].includes(String(reqRow.status))) {
        return jsonResponse(
          {
            error: `Request must be APPROVED before refunding (current status: ${reqRow.status}).`,
          },
          400
        );
      }
      if (reqRow.request_type === 'RETURN' && reqRow.video_verification_status !== 'VERIFIED') {
        return jsonResponse(
          { error: 'Defect return unboxing video must be manually verified before refunding.' },
          400
        );
      }
      if (
        reqRow.request_type === 'RETURN' &&
        body.amount !== undefined &&
        rupeesToPaise(body.amount) !== rupeesToPaise(Number(reqRow.refund_amount || 0))
      ) {
        return jsonResponse(
          { error: 'Refund amount must match the coupon-adjusted amount persisted for the returned item.' },
          400
        );
      }
    }

    // 7. Compute remaining refundable balance with integer paise.
    const { data: existingRefunds, error: refundListError } = await supabaseAdmin
      .from('refund_transactions')
      .select('id, amount, status, idempotency_key, razorpay_refund_id')
      .eq('order_id', orderId);
    if (refundListError) {
      return jsonResponse({ error: 'Unable to reconcile the existing refund ledger. Please retry.' }, 503);
    }

    const capturedAmountPaise = rupeesToPaise(Number(order.estimated_total || 0));
    const alreadyCommittedPaise = (existingRefunds || [])
      .filter((r) => r.status === 'PROCESSING' || r.status === 'SUCCESSFUL')
      .reduce((sum, r) => sum + rupeesToPaise(Number(r.amount || 0)), 0);
    const remainingBalancePaise = Math.max(0, capturedAmountPaise - alreadyCommittedPaise);
    let refundAmountPaise: number;
    try {
      refundAmountPaise = body.amount !== undefined
        ? rupeesToPaise(body.amount)
        : priorRefund
          ? rupeesToPaise(Number(priorRefund.amount))
          : remainingBalancePaise;
    } catch {
      return jsonResponse({ error: 'Refund amount must use a valid INR amount with at most two decimal places.' }, 400);
    }
    const refundAmount = paiseToRupees(refundAmountPaise);
    const remainingBalance = paiseToRupees(remainingBalancePaise);

    if (!Number.isSafeInteger(refundAmountPaise) || refundAmountPaise <= 0) {
      return jsonResponse({ error: 'Refund amount must be greater than zero.' }, 400);
    }

    // 8. Idempotency check
    const idempotencyKey =
      body.idempotencyKey?.trim() ||
      (retryOfRefundId
        ? `retry-${retryOfRefundId}`
        : effectiveRequestId
          ? `req-${effectiveRequestId}`
          : `order-${orderId}-${refundAmountPaise}-${alreadyCommittedPaise}`);

    const duplicateAttempt = (existingRefunds || []).find(
      (r) =>
        r.idempotency_key === idempotencyKey &&
        (r.status === 'PROCESSING' || r.status === 'SUCCESSFUL')
    );

    if (duplicateAttempt?.status === 'SUCCESSFUL') {
      return jsonResponse({
        success: true,
        deduplicated: true,
        refundStatus: 'COMPLETED',
        refundId: duplicateAttempt.razorpay_refund_id || duplicateAttempt.id,
        refundTransactionId: duplicateAttempt.id,
        orderId,
        refundAmount: Number(duplicateAttempt.amount),
        message: 'Existing refund attempt already recorded for this idempotency key.',
      });
    }
    if (duplicateAttempt && rupeesToPaise(Number(duplicateAttempt.amount)) !== refundAmountPaise) {
      return jsonResponse({ error: 'The refund idempotency key is already associated with a different amount.' }, 409);
    }
    if (!duplicateAttempt && refundAmountPaise > remainingBalancePaise) {
      return jsonResponse({ error: 'Refund amount exceeds the remaining captured payment balance.' }, 400);
    }

    const nowIso = new Date().toISOString();
    const paymentId = order.razorpay_payment_id ? String(order.razorpay_payment_id) : '';

    if (!razorpayKeyId || !razorpayKeySecret || !paymentId || paymentId.startsWith('pay_mock_')) {
      const failureReason = !paymentId
        ? 'Missing Razorpay payment ID on order.'
        : paymentId.startsWith('pay_mock_')
          ? 'Mock payment IDs cannot be refunded via live Razorpay API.'
          : 'Razorpay API credentials are not configured.';

      const { data: failedTx } = await supabaseAdmin
        .from('refund_transactions')
        .insert({
          order_id: orderId,
          order_request_id: effectiveRequestId,
          parent_refund_id: retryOfRefundId,
          idempotency_key: idempotencyKey,
          razorpay_payment_id: paymentId || 'MISSING',
          amount: refundAmount,
          currency: 'INR',
          status: 'FAILED',
          failure_reason: failureReason,
          notes: notes || null,
          initiated_by: user.id,
          initiated_at: nowIso,
        })
        .select('id')
        .single();

      await supabaseAdmin
        .from('orders')
        .update({
          refund_status: 'FAILED',
          refund_error: failureReason,
          refund_notes: failureReason,
          updated_at: nowIso,
        })
        .eq('id', orderId);

      if (effectiveRequestId) {
        await supabaseAdmin
          .from('order_requests')
          .update({
            status: 'REFUND_FAILED',
            refund_error: failureReason,
            refund_amount: refundAmount,
            updated_at: nowIso,
          })
          .eq('id', effectiveRequestId);
      }

      return jsonResponse(
        {
          success: false,
          refundStatus: 'FAILED',
          refundTransactionId: failedTx?.id || null,
          error: failureReason,
        },
        400
      );
    }

    // Reserve against the order while holding its database row lock. This
    // serializes distinct refund idempotency keys and prevents over-refunding.
    const { data: reservation, error: reservationError } = await supabaseAdmin.rpc(
      'reserve_razorpay_refund',
      {
        p_order_id: orderId,
        p_order_request_id: effectiveRequestId,
        p_parent_refund_id: retryOfRefundId,
        p_idempotency_key: idempotencyKey,
        p_razorpay_payment_id: paymentId,
        p_amount_paise: refundAmountPaise,
        p_initiated_by: user.id,
        p_notes: notes || 'Admin dashboard authorized refund',
      }
    );

    if (reservationError || !reservation || !['CREATED', 'EXISTING'].includes(reservation.state)) {
      console.error('[processRazorpayRefund] Refund reservation failed.');
      return jsonResponse(
        {
          error:
            'Refund could not be reserved safely. Refresh the refund ledger and retry if no active refund exists.',
        },
        reservationError ? 503 : 409
      );
    }
    const txRowId = String(reservation.refund_transaction_id || '');
    if (!txRowId) return jsonResponse({ error: 'Refund reservation returned no ledger record.' }, 503);
    if (reservation.state === 'EXISTING' && reservation.status === 'SUCCESSFUL') {
      return jsonResponse({
        success: true,
        deduplicated: true,
        refundStatus: 'COMPLETED',
        refundId: reservation.razorpay_refund_id || txRowId,
        refundTransactionId: txRowId,
        orderId,
        refundAmount,
        message: 'Existing successful refund already recorded for this idempotency key.',
      });
    }

    // 10. Call Razorpay Refunds API
    let razorpayRefundId = '';
    let rzpRawStatus = 'pending';
    let rzpData: Record<string, unknown> = {};

    try {
      const credentials = btoa(`${razorpayKeyId}:${razorpayKeySecret}`);
      const rzpResponse = await fetch(`https://api.razorpay.com/v1/payments/${paymentId}/refund`, {
        method: 'POST',
        headers: {
          Authorization: `Basic ${credentials}`,
          'Content-Type': 'application/json',
          'X-Razorpay-Idempotency': idempotencyKey,
        },
        body: JSON.stringify({
          amount: refundAmountPaise,
          notes: {
            orderId,
            requestId: effectiveRequestId || '',
            refundTransactionId: txRowId,
            orderNumber: order.order_number || order.id,
            initiatedBy: user.email || user.id,
            notes: notes || 'Admin dashboard authorized refund',
          },
        }),
      });

      rzpData = (await rzpResponse.json()) as Record<string, unknown>;

      if (!rzpResponse.ok || !rzpData?.id) {
        const errObj = rzpData?.error as { description?: string } | undefined;
        throw new Error(errObj?.description || 'Razorpay Gateway Refund request failed');
      }

      razorpayRefundId = String(rzpData.id);
      rzpRawStatus = typeof rzpData.status === 'string' ? rzpData.status.toLowerCase() : 'pending';
    } catch (rzpErr: unknown) {
      const msg = rzpErr instanceof Error ? rzpErr.message : 'Gateway refund failed';

      await supabaseAdmin
        .from('refund_transactions')
        .update({
          status: 'FAILED',
          failure_reason: msg,
          gateway_response: rzpData,
          updated_at: nowIso,
        })
        .eq('id', txRowId);

      await supabaseAdmin
        .from('orders')
        .update({
          refund_status: 'FAILED',
          refund_error: msg,
          refund_notes: msg,
          updated_at: nowIso,
        })
        .eq('id', orderId);

      if (effectiveRequestId) {
        await supabaseAdmin
          .from('order_requests')
          .update({
            status: 'REFUND_FAILED',
            refund_error: msg,
            refund_amount: refundAmount,
            updated_at: nowIso,
          })
          .eq('id', effectiveRequestId);
      }

      await supabaseAdmin.from('audit_logs').insert([
        {
          actor_id: user.id,
          actor_role: callerRole.role,
          action: retryOfRefundId ? 'PAYMENT_REFUND_RETRY_FAILED' : 'PAYMENT_REFUND_FAILED',
          entity_type: 'orders',
          entity_id: orderId,
          metadata: {
            refundTransactionId: txRowId,
            parentRefundId: retryOfRefundId,
            requestId: effectiveRequestId,
            refundAmount,
            error: msg,
          },
          created_at: nowIso,
        },
      ]);

      return jsonResponse(
        {
          success: false,
          refundStatus: 'FAILED',
          refundTransactionId: txRowId,
          error: `Gateway error: ${msg}`,
        },
        502
      );
    }

    // Only mark SUCCESSFUL when Razorpay explicitly confirms 'processed'
    const txStatus =
      rzpRawStatus === 'processed'
        ? 'SUCCESSFUL'
        : rzpRawStatus === 'failed'
          ? 'FAILED'
          : 'PROCESSING';
    const orderRefundStatus =
      txStatus === 'SUCCESSFUL' ? 'COMPLETED' : txStatus === 'FAILED' ? 'FAILED' : 'PROCESSING';
    const requestRefundStatus =
      txStatus === 'SUCCESSFUL'
        ? 'COMPLETED'
        : txStatus === 'FAILED'
          ? 'REFUND_FAILED'
          : 'REFUND_PENDING';

    const newTotalRefunded =
      txStatus === 'SUCCESSFUL'
        ? Number(
            (
              (existingRefunds || [])
                .filter((r) => r.status === 'SUCCESSFUL')
                .reduce((sum, r) => sum + Number(r.amount || 0), 0) + refundAmount
            ).toFixed(2)
          )
        : Number(order.refund_amount || 0);

    const { error: refundTransactionUpdateError } = await supabaseAdmin
      .from('refund_transactions')
      .update({
        razorpay_refund_id: razorpayRefundId,
        status: txStatus,
        gateway_response: rzpData,
        completed_at: txStatus === 'SUCCESSFUL' ? nowIso : null,
        failure_reason: txStatus === 'FAILED' ? 'Gateway reported refund failed' : null,
        updated_at: nowIso,
      })
      .eq('id', txRowId);
    if (refundTransactionUpdateError) {
      console.error('[processRazorpayRefund] Gateway response could not be persisted to the refund ledger.');
      return jsonResponse({ error: 'Refund was submitted and is being reconciled. Retry with the same idempotency key.' }, 503);
    }

    const { error: orderRefundUpdateError } = await supabaseAdmin
      .from('orders')
      .update({
        refund_status: orderRefundStatus,
        refund_amount: newTotalRefunded || refundAmount,
        razorpay_refund_id: razorpayRefundId,
        refund_error: txStatus === 'FAILED' ? `Razorpay refund ${razorpayRefundId} failed` : null,
        refund_notes: notes || `Razorpay refund ${razorpayRefundId} (${orderRefundStatus})`,
        updated_at: nowIso,
      })
      .eq('id', orderId);
    if (orderRefundUpdateError) {
      return jsonResponse({ error: 'Refund was submitted; order reconciliation will be retried.' }, 503);
    }

    if (effectiveRequestId) {
      const { error: requestRefundUpdateError } = await supabaseAdmin
        .from('order_requests')
        .update({
          status: requestRefundStatus,
          refund_status:
            txStatus === 'SUCCESSFUL'
              ? 'COMPLETED'
              : txStatus === 'FAILED'
                ? 'REJECTED'
                : 'PROCESSING',
          refund_amount: refundAmount,
          razorpay_refund_id: razorpayRefundId,
          refund_initiated_at: nowIso,
          refund_completed_at: txStatus === 'SUCCESSFUL' ? nowIso : null,
          refund_error: txStatus === 'FAILED' ? `Razorpay refund ${razorpayRefundId} failed` : null,
          admin_notes: notes || `Refund ${razorpayRefundId} (${requestRefundStatus})`,
          updated_at: nowIso,
        })
        .eq('id', effectiveRequestId);
      if (requestRefundUpdateError) {
        return jsonResponse({ error: 'Refund was submitted; return request reconciliation will be retried.' }, 503);
      }
    }

    await supabaseAdmin.from('order_status_history').insert([
      {
        order_id: orderId,
        status: txStatus === 'SUCCESSFUL' ? 'REFUNDED' : 'REFUND_PROCESSING',
        title:
          txStatus === 'SUCCESSFUL'
            ? 'Refund Processed'
            : retryOfRefundId
              ? 'Refund Retry Initiated'
              : 'Refund Initiated',
        description: `Refund of â‚¹${refundAmount.toLocaleString('en-IN')} (${razorpayRefundId}) status: ${orderRefundStatus}.`,
        created_by: user.id,
      },
    ]);

    if (order.customer_id) {
      await supabaseAdmin.from('customer_notifications').insert([
        {
          user_id: order.customer_id,
          order_id: orderId,
          title: txStatus === 'SUCCESSFUL' ? 'Refund Completed' : 'Refund Initiated',
          message: `Refund of â‚¹${refundAmount.toLocaleString('en-IN')} (${razorpayRefundId}) is ${orderRefundStatus}.`,
          type: 'REFUND_UPDATE',
        },
      ]);
    }

    await supabaseAdmin.from('audit_logs').insert([
      {
        actor_id: user.id,
        actor_role: callerRole.role,
        action: retryOfRefundId ? 'PAYMENT_REFUND_RETRIED' : 'PAYMENT_REFUND_EXECUTED',
        entity_type: 'orders',
        entity_id: orderId,
        metadata: {
          orderNumber: order.order_number,
          requestId: effectiveRequestId,
          refundTransactionId: txRowId,
          parentRefundId: retryOfRefundId,
          refundAmount,
          razorpayRefundId,
          razorpayStatus: rzpRawStatus,
          mappedStatus: orderRefundStatus,
          paymentId,
          notes: notes || null,
        },
        created_at: nowIso,
      },
    ]);

    return jsonResponse({
      success: txStatus !== 'FAILED',
      refundStatus: orderRefundStatus,
      refundTransactionId: txRowId,
      refundId: razorpayRefundId,
      orderId,
      refundAmount,
      message: `Refund ${razorpayRefundId} status: ${orderRefundStatus}.`,
    });
  } catch (err: unknown) {
    console.error('[processRazorpayRefund] Unexpected error:', err);
    return jsonResponse({ error: 'Internal server error' }, 500);
  }
});
