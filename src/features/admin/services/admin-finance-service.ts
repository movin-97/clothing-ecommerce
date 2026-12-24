// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Admin Financial & Settlements Service: Payments Ledger, Gateway Settlements & Refunds
// ==============================================================================

import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { writeAuditLog } from './admin-audit-helper';
import { deriveAdminPaymentOutcome, type AdminPaymentOutcome } from './admin-payment-status';
import { computeOrderDateBounds, type AdminDatePreset } from '../utils/order-date-range';

function getClient() {
  const client = getSupabaseBrowserClient();
  if (!client) {
    throw new Error('Supabase client is not available in current environment.');
  }
  return client;
}

// ------------------------------------------------------------------------------
// Domain Interfaces
// ------------------------------------------------------------------------------

export interface AdminPaymentListItem {
  id: string;
  orderId: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  razorpayOrderId: string;
  razorpayPaymentId: string | null;
  amount: number;
  subtotal: number;
  taxAmount: number;
  shippingFee: number;
  paymentStatus: 'PAID' | 'PENDING' | 'FAILED' | 'CANCELLED' | 'VERIFICATION_PENDING';
  settlementStatus: AdminPaymentOutcome;
  orderStatus: string;
  paymentMethod: string;
  currency: string;
  refundStatus: string;
  refundAmount: number;
  processingRefundAmount: number;
  remainingCapturedAmount: number;
  razorpayRefundId: string | null;
  refundError: string | null;
  failedRefundId: string | null;
  failedRefundAmount: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminFinancialKPIs {
  grossSettled: number;
  netCaptured: number;
  gstCollected: number;
  totalRefundedVolume: number;
  successfulCount: number;
  pendingCount: number;
  failedCount: number;
  failedRefundCount: number;
  totalTransactions: number;
}

export type AdminRefundStatus =
  'REQUESTED' | 'UNDER_REVIEW' | 'APPROVED' | 'PROCESSING' | 'COMPLETED' | 'REJECTED';

export interface AdminRefundListItem {
  id: string;
  orderId: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  orderTotal: number;
  refundAmount: number;
  refundStatus: AdminRefundStatus;
  refundNotes: string | null;
  cancellationReason: string | null;
  razorpayPaymentId: string | null;
  razorpayOrderId: string | null;
  requestType: 'CANCELLATION' | 'RETURN' | 'EXCHANGE' | 'MANUAL_REVERSAL';
  createdAt: string;
  updatedAt: string;
}

export interface AdminRefundKPIs {
  totalRefundedVolume: number;
  pendingReviewCount: number;
  approvedProcessingCount: number;
  completedCount: number;
  rejectedCount: number;
  totalRefundClaims: number;
}

// ------------------------------------------------------------------------------
// Service Operations: Payments Ledger
// ------------------------------------------------------------------------------

export async function fetchAdminPayments(options: {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: string;
  datePreset?: AdminDatePreset;
  startDate?: string;
  endDate?: string;
}): Promise<{
  payments: AdminPaymentListItem[];
  totalCount: number;
  kpis: AdminFinancialKPIs;
}> {
  const supabase = getClient();
  const page = options.page || 1;
  const pageSize = options.pageSize || 20;
  const dateBounds = options.datePreset
    ? computeOrderDateBounds(options.datePreset, {
        startDate: options.startDate,
        endDate: options.endDate,
      })
    : null;

  // 1. Fetch orders from database (respecting IST date bounds when selected)
  let ordersQuery = supabase
    .from('orders')
    .select(
      `
      id,
      customer_id,
      delivery_address,
      subtotal,
      tax_amount,
      shipping_fee,
      estimated_total,
      payment_status,
      order_status,
      razorpay_order_id,
      razorpay_payment_id,
      order_number,
      refund_status,
      refund_amount,
      refund_error,
      razorpay_refund_id,
      created_at,
      updated_at
    `
    )
    .order('created_at', { ascending: false });

  if (dateBounds) {
    ordersQuery = ordersQuery
      .gte('created_at', dateBounds.startUtc)
      .lt('created_at', dateBounds.endUtc);
  }

  const { data: rawOrders, error } = await ordersQuery;

  if (error) {
    console.error('[AdminFinanceService] fetchAdminPayments error:', error);
    throw new Error(`Failed to retrieve payments ledger: ${error.message}`);
  }

  const allOrders = rawOrders || [];

  // 2. Compute aggregate financial KPIs across the complete database dataset
  let grossSettled = 0;
  let netCaptured = 0;
  let gstCollected = 0;
  let successfulCount = 0;
  let pendingCount = 0;
  let failedCount = 0;

  for (const o of allOrders) {
    const total = Number(o.estimated_total || 0);
    const sub = Number(o.subtotal || 0);
    const tax = Number(o.tax_amount || 0);
    const pStatus = (o.payment_status || 'PENDING').toUpperCase();

    if (pStatus === 'PAID') {
      grossSettled += total;
      netCaptured += sub;
      gstCollected += tax;
      successfulCount++;
    } else if (['PENDING', 'PROCESSING', 'VERIFICATION_PENDING'].includes(pStatus)) {
      pendingCount++;
    } else if (['FAILED', 'CANCELLED'].includes(pStatus)) {
      failedCount++;
    }
  }

  // Fetch latest refund_transactions for failed retry eligibility and accurate refund totals
  const refundTxByOrder = new Map<
    string,
    {
      failedId: string | null;
      failedAmount: number | null;
      failedReason: string | null;
      latestRzpId: string | null;
      latestStatus: string | null;
      successfulSum: number;
      processingSum: number;
      hasProcessing: boolean;
    }
  >();
  let failedRefundCount = 0;
  let totalRefundedVolume = 0;
  const { data: refundRows, error: refundReadError } = await supabase
    .from('refund_transactions')
    .select('id, order_id, amount, status, failure_reason, razorpay_refund_id, created_at')
    .order('created_at', { ascending: false });
  if (refundReadError) {
    throw new Error(`Failed to retrieve refund records: ${refundReadError.message}`);
  }

  if (refundRows) {
    for (const r of refundRows) {
        const oid = String(r.order_id);
        const existing = refundTxByOrder.get(oid) || {
          failedId: null,
          failedAmount: null,
          failedReason: null,
          latestRzpId: null,
          latestStatus: null,
          successfulSum: 0,
          processingSum: 0,
          hasProcessing: false,
        };
        if (r.status === 'SUCCESSFUL') {
          existing.successfulSum += Number(r.amount || 0);
          totalRefundedVolume += Number(r.amount || 0);
        }
        if (!existing.latestStatus) existing.latestStatus = String(r.status);
        if (existing.latestStatus === 'FAILED' && r.status === 'FAILED' && !existing.failedId) {
          existing.failedId = String(r.id);
          existing.failedAmount = Number(r.amount || 0);
          existing.failedReason = r.failure_reason ? String(r.failure_reason) : null;
          failedRefundCount += 1;
        }
        if (r.status === 'REQUESTED' || r.status === 'PROCESSING') {
          existing.processingSum += Number(r.amount || 0);
          existing.hasProcessing = true;
        }
        if (!existing.latestRzpId && r.razorpay_refund_id) {
          existing.latestRzpId = String(r.razorpay_refund_id);
        }
      refundTxByOrder.set(oid, existing);
    }
  }

  const kpis: AdminFinancialKPIs = {
    grossSettled,
    netCaptured,
    gstCollected,
    totalRefundedVolume,
    successfulCount,
    pendingCount,
    failedCount,
    failedRefundCount,
    totalTransactions: allOrders.length,
  };

  // 3. Map orders into AdminPaymentListItem domain models
  const mappedList: AdminPaymentListItem[] = allOrders.map((o) => {
    let customerName = 'Patron';
    let customerPhone = '';
    let customerEmail = '';

    if (o.delivery_address && typeof o.delivery_address === 'object') {
      const addr = o.delivery_address as Record<string, unknown>;
      customerName = (addr.name as string) || customerName;
      customerPhone = (addr.phone as string) || customerPhone;
      customerEmail = (addr.email as string) || customerEmail;
    }

    const paymentStatus = (
      o.payment_status || 'PENDING'
    ).toUpperCase() as AdminPaymentListItem['paymentStatus'];

    // Determine gateway method label
    let paymentMethod = 'Razorpay Gateway';
    if (o.razorpay_payment_id) {
      paymentMethod = 'Razorpay (Prepaid Verified)';
    } else if (paymentStatus === 'PAID') {
      paymentMethod = 'Online Gateway (Direct)';
    }

    const txSummary = refundTxByOrder.get(o.id);
    const rowRecord = o as unknown as Record<string, unknown>;
    const orderRefundStatus = String(rowRecord.refund_status || 'NONE').toUpperCase();
    const orderRefundAmount = Number(rowRecord.refund_amount || 0);
    const capturedAmount = paymentStatus === 'PAID' ? Number(o.estimated_total || 0) : 0;
    const successfulRefundAmount = txSummary?.successfulSum || 0;
    const processingRefundAmount = txSummary?.processingSum ||
      (['REQUESTED', 'APPROVED', 'PROCESSING'].includes(orderRefundStatus) ? orderRefundAmount : 0);
    const confirmedRefundAmount = txSummary?.successfulSum ||
      (orderRefundStatus === 'COMPLETED' ? orderRefundAmount : 0);
    const displayRefundStatus = processingRefundAmount > 0
      ? 'PROCESSING'
      : confirmedRefundAmount >= capturedAmount && confirmedRefundAmount > 0
        ? 'SUCCESSFUL'
        : confirmedRefundAmount > 0
          ? 'PARTIALLY_REFUNDED'
          : txSummary?.latestStatus === 'FAILED'
            ? 'FAILED'
            : orderRefundStatus;
    const hasProcessingRefund = txSummary?.hasProcessing ||
      ['REQUESTED', 'APPROVED', 'PROCESSING'].includes(orderRefundStatus);
    const settlementStatus = deriveAdminPaymentOutcome({
      paymentStatus,
      capturedAmount,
      confirmedRefundAmount,
      processingRefundAmount,
      hasProcessingRefund,
    });

    return {
      id: o.id,
      orderId: o.id,
      orderNumber: String(rowRecord.order_number || `ORD-${o.id.slice(0, 8).toUpperCase()}`),
      customerId: o.customer_id,
      customerName,
      customerEmail,
      customerPhone,
      razorpayOrderId: o.razorpay_order_id || '—',
      razorpayPaymentId: o.razorpay_payment_id || null,
      amount: Number(o.estimated_total || 0),
      subtotal: Number(o.subtotal || 0),
      taxAmount: Number(o.tax_amount || 0),
      shippingFee: Number(o.shipping_fee || 0),
      paymentStatus,
      settlementStatus,
      orderStatus: o.order_status || 'PENDING_PAYMENT',
      paymentMethod,
      currency: 'INR',
      refundStatus: displayRefundStatus,
      refundAmount: confirmedRefundAmount,
      processingRefundAmount,
      remainingCapturedAmount: Math.max(0, capturedAmount - confirmedRefundAmount),
      razorpayRefundId:
        txSummary?.latestRzpId ||
        (rowRecord.razorpay_refund_id ? String(rowRecord.razorpay_refund_id) : null),
      refundError:
        txSummary?.failedReason || (rowRecord.refund_error ? String(rowRecord.refund_error) : null),
      failedRefundId: txSummary?.latestStatus === 'FAILED' ? txSummary.failedId : null,
      failedRefundAmount:
        txSummary?.latestStatus === 'FAILED' ? txSummary.failedAmount : null,
      createdAt: o.created_at,
      updatedAt: o.updated_at,
    };
  });

  // 4. Apply status filtering
  let filtered = mappedList;
  if (options.status && options.status !== 'ALL') {
    filtered = filtered.filter((item) => item.settlementStatus === options.status);
  }

  // 5. Apply search filtering
  if (options.search && options.search.trim() !== '') {
    const q = options.search.trim().toLowerCase();
    filtered = filtered.filter((item) => {
      return (
        item.orderNumber.toLowerCase().includes(q) ||
        (item.razorpayPaymentId && item.razorpayPaymentId.toLowerCase().includes(q)) ||
        (item.razorpayOrderId && item.razorpayOrderId.toLowerCase().includes(q)) ||
        item.customerName.toLowerCase().includes(q) ||
        item.customerEmail.toLowerCase().includes(q) ||
        item.customerPhone.includes(q)
      );
    });
  }

  // 6. Paginate
  const totalCount = filtered.length;
  const startIndex = (page - 1) * pageSize;
  const paginated = filtered.slice(startIndex, startIndex + pageSize);

  return {
    payments: paginated,
    totalCount,
    kpis,
  };
}

// ------------------------------------------------------------------------------
// Service Operations: Refunds Ledger
// ------------------------------------------------------------------------------

export async function fetchAdminRefunds(options: {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: string;
}): Promise<{
  refunds: AdminRefundListItem[];
  totalCount: number;
  kpis: AdminRefundKPIs;
}> {
  const supabase = getClient();
  const page = options.page || 1;
  const pageSize = options.pageSize || 20;

  // 1. Fetch orders using deployed core columns to avoid HTTP 400 schema errors
  const primaryQuery = await supabase
    .from('orders')
    .select(
      `
      id,
      customer_id,
      delivery_address,
      estimated_total,
      payment_status,
      order_status,
      razorpay_payment_id,
      razorpay_order_id,
      created_at,
      updated_at
    `
    )
    .order('updated_at', { ascending: false });

  if (primaryQuery.error) {
    console.error('[AdminFinanceService] fetchAdminRefunds error:', primaryQuery.error);
    throw new Error(`Failed to retrieve refunds ledger: ${primaryQuery.error.message}`);
  }

  interface RefundOrderRow {
    id: string;
    customer_id: string;
    delivery_address: Record<string, unknown> | null;
    estimated_total: number | string;
    payment_status: string | null;
    order_status: string | null;
    razorpay_payment_id: string | null;
    razorpay_order_id: string | null;
    created_at: string;
    updated_at: string;
    refund_status?: string | null;
    refund_amount?: number | string | null;
    refund_notes?: string | null;
    cancellation_reason?: string | null;
  }

  const allOrders = (primaryQuery.data || []) as unknown as RefundOrderRow[];

  // Also query order_requests to discover any customer cancellation/return requests
  let orderRequestsByOrder: Record<
    string,
    { requestType: 'CANCELLATION' | 'RETURN' | 'EXCHANGE'; reason: string }
  > = {};
  try {
    const { data: rawRequests } = await supabase
      .from('order_requests')
      .select('order_id, request_type, reason')
      .order('created_at', { ascending: false });

    if (rawRequests) {
      for (const req of rawRequests) {
        if (!orderRequestsByOrder[req.order_id]) {
          orderRequestsByOrder[req.order_id] = {
            requestType: req.request_type as 'CANCELLATION' | 'RETURN' | 'EXCHANGE',
            reason: req.reason,
          };
        }
      }
    }
  } catch (reqErr) {
    console.warn('[AdminFinanceService] order_requests table read skipped:', reqErr);
  }

  // Filter orders that have refund activity:
  // refund_status != 'NONE' OR refund_amount > 0 OR has a linked order_request OR cancellation_reason exists
  const refundOrders = allOrders.filter((o) => {
    const status = (o.refund_status || 'NONE').toUpperCase();
    const amount = Number(o.refund_amount || 0);
    const hasLinkedRequest = Boolean(orderRequestsByOrder[o.id]);
    const hasCancelReason = Boolean(o.cancellation_reason);
    return status !== 'NONE' || amount > 0 || hasLinkedRequest || hasCancelReason;
  });

  // 2. Compute aggregate refund KPIs
  let totalRefundedVolume = 0;
  let pendingReviewCount = 0;
  let approvedProcessingCount = 0;
  let completedCount = 0;
  let rejectedCount = 0;

  for (const o of refundOrders) {
    const amount = Number(o.refund_amount || 0);
    let status = (o.refund_status || 'NONE').toUpperCase();

    // If status is NONE but there's a cancellation reason or request, treat as REQUESTED
    if (status === 'NONE') {
      status = 'REQUESTED';
    }

    if (status === 'COMPLETED') {
      totalRefundedVolume += amount;
      completedCount++;
    } else if (['REQUESTED', 'UNDER_REVIEW'].includes(status)) {
      pendingReviewCount++;
    } else if (['APPROVED', 'PROCESSING'].includes(status)) {
      approvedProcessingCount++;
    } else if (status === 'REJECTED') {
      rejectedCount++;
    }
  }

  const kpis: AdminRefundKPIs = {
    totalRefundedVolume,
    pendingReviewCount,
    approvedProcessingCount,
    completedCount,
    rejectedCount,
    totalRefundClaims: refundOrders.length,
  };

  // 3. Map orders into AdminRefundListItem
  const mappedRefunds: AdminRefundListItem[] = refundOrders.map((o) => {
    let customerName = 'Patron';
    let customerPhone = '';
    let customerEmail = '';

    if (o.delivery_address && typeof o.delivery_address === 'object') {
      const addr = o.delivery_address as Record<string, unknown>;
      customerName = (addr.name as string) || customerName;
      customerPhone = (addr.phone as string) || customerPhone;
      customerEmail = (addr.email as string) || customerEmail;
    }

    let refundStatus = (o.refund_status || 'NONE').toUpperCase() as AdminRefundStatus;
    if (refundStatus === ('NONE' as AdminRefundStatus)) {
      refundStatus = 'REQUESTED';
    }

    const linkedReq = orderRequestsByOrder[o.id];
    let requestType: AdminRefundListItem['requestType'] = 'MANUAL_REVERSAL';
    if (linkedReq?.requestType) {
      requestType = linkedReq.requestType;
    } else if (o.cancellation_reason) {
      requestType = 'CANCELLATION';
    }

    return {
      id: o.id,
      orderId: o.id,
      orderNumber: (o as any).order_number || `ORD-${o.id.slice(0, 8).toUpperCase()}`,
      customerId: o.customer_id,
      customerName,
      customerEmail,
      customerPhone,
      orderTotal: Number(o.estimated_total || 0),
      refundAmount: Number(o.refund_amount || 0),
      refundStatus,
      refundNotes: o.refund_notes || null,
      cancellationReason: o.cancellation_reason || linkedReq?.reason || null,
      razorpayPaymentId: o.razorpay_payment_id || null,
      razorpayOrderId: o.razorpay_order_id || null,
      requestType,
      createdAt: o.created_at,
      updatedAt: o.updated_at,
    };
  });

  // 4. Filter by refund status
  let filtered = mappedRefunds;
  if (options.status && options.status !== 'ALL') {
    filtered = filtered.filter((item) => item.refundStatus === options.status);
  }

  // 5. Filter by search query
  if (options.search && options.search.trim() !== '') {
    const q = options.search.trim().toLowerCase();
    filtered = filtered.filter((item) => {
      return (
        item.orderNumber.toLowerCase().includes(q) ||
        (item.razorpayPaymentId && item.razorpayPaymentId.toLowerCase().includes(q)) ||
        (item.razorpayOrderId && item.razorpayOrderId.toLowerCase().includes(q)) ||
        item.customerName.toLowerCase().includes(q) ||
        item.customerEmail.toLowerCase().includes(q) ||
        item.customerPhone.includes(q) ||
        (item.refundNotes && item.refundNotes.toLowerCase().includes(q)) ||
        (item.cancellationReason && item.cancellationReason.toLowerCase().includes(q))
      );
    });
  }

  // 6. Paginate
  const totalCount = filtered.length;
  const startIndex = (page - 1) * pageSize;
  const paginated = filtered.slice(startIndex, startIndex + pageSize);

  return {
    refunds: paginated,
    totalCount,
    kpis,
  };
}

// ------------------------------------------------------------------------------
// Service Operations: Update Refund Status & Reversals
// ------------------------------------------------------------------------------

export interface UpdateRefundStatusPayload {
  refundStatus: AdminRefundStatus;
  refundAmount?: number;
  refundNotes?: string;
  adminStaffEmail?: string;
}

export async function updateAdminRefundStatus(
  orderId: string,
  payload: UpdateRefundStatusPayload
): Promise<{ success: boolean; orderId: string }> {
  const supabase = getClient();

  const validStatuses: AdminRefundStatus[] = [
    'REQUESTED',
    'UNDER_REVIEW',
    'APPROVED',
    'PROCESSING',
    'COMPLETED',
    'REJECTED',
  ];

  if (!validStatuses.includes(payload.refundStatus)) {
    throw new Error(`Invalid refund status '${payload.refundStatus}'.`);
  }

  if (payload.refundAmount !== undefined && payload.refundAmount < 0) {
    throw new Error('Refund amount cannot be negative.');
  }

  // 1. Fetch current order to check bounds and existing status
  let order: any = null;
  const primaryOrder = await supabase
    .from('orders')
    .select('id, estimated_total, payment_status, order_status, refund_status, refund_amount')
    .eq('id', orderId)
    .maybeSingle();

  if (!primaryOrder.error && primaryOrder.data) {
    order = primaryOrder.data;
  } else {
    const fallbackOrder = await supabase
      .from('orders')
      .select('id, estimated_total, payment_status, order_status')
      .eq('id', orderId)
      .maybeSingle();

    if (fallbackOrder.error || !fallbackOrder.data) {
      throw new Error(`Order not found: ${fallbackOrder.error?.message || orderId}`);
    }
    order = fallbackOrder.data;
  }

  const orderTotal = Number(order.estimated_total || 0);
  const finalRefundAmount =
    payload.refundAmount !== undefined
      ? payload.refundAmount
      : Number(order.refund_amount || orderTotal);

  if (finalRefundAmount > orderTotal) {
    throw new Error(
      `Refund amount (₹${finalRefundAmount}) cannot exceed order total (₹${orderTotal}).`
    );
  }

  // 2. Update orders table
  const updateFields: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (payload.refundStatus) {
    updateFields.refund_status = payload.refundStatus;
    if (payload.refundStatus === 'COMPLETED') {
      updateFields.order_status = 'CANCELLED';
      updateFields.payment_status = 'REFUNDED';
    }
  }
  if (finalRefundAmount !== undefined) {
    updateFields.refund_amount = finalRefundAmount;
  }
  if (payload.refundNotes !== undefined) {
    updateFields.refund_notes = payload.refundNotes.trim();
  }

  const { error: updateErr } = await supabase.from('orders').update(updateFields).eq('id', orderId);

  if (updateErr) {
    // If refund_status column is missing, update order_status and payment_status directly
    if (updateErr.code === '42703') {
      await supabase
        .from('orders')
        .update({
          order_status: 'CANCELLED',
          payment_status: 'REFUNDED',
          updated_at: new Date().toISOString(),
        })
        .eq('id', orderId);
    } else {
      console.error('[AdminFinanceService] updateAdminRefundStatus error:', updateErr);
      throw new Error(`Failed to update refund status: ${updateErr.message}`);
    }
  }

  // 3. Keep order_requests synchronized if one exists
  try {
    const requestStatusMap: Record<AdminRefundStatus, string> = {
      REQUESTED: 'PENDING',
      UNDER_REVIEW: 'UNDER_REVIEW',
      APPROVED: 'APPROVED',
      PROCESSING: 'PROCESSING',
      COMPLETED: 'COMPLETED',
      REJECTED: 'REJECTED',
    };

    const mappedReqStatus = requestStatusMap[payload.refundStatus];

    const { error: reqErr } = await supabase
      .from('order_requests')
      .update({
        status: mappedReqStatus,
        refund_amount: finalRefundAmount,
        admin_notes: payload.refundNotes || undefined,
        updated_at: new Date().toISOString(),
        reviewed_at: new Date().toISOString(),
      })
      .eq('order_id', orderId);

    if (reqErr) {
      console.warn('[AdminFinanceService] order_requests status sync omitted:', reqErr.message);
    }
  } catch (syncErr) {
    console.warn('[AdminFinanceService] order_requests sync error:', syncErr);
  }

  // 4. Audit Log Entry (via secure RPC — SEC-01 fix)
  await writeAuditLog(supabase, 'REFUND_STATUS_UPDATE', 'orders', orderId, {
    orderNumber: order.order_number,
    previousStatus: order.refund_status,
    newStatus: payload.refundStatus,
    refundAmount: finalRefundAmount,
    notes: payload.refundNotes,
    staffEmail: payload.adminStaffEmail,
  });

  return { success: true, orderId };
}

/**
 * Execute an authoritative Razorpay payment refund (or retry) via the process-razorpay-refund Edge Function.
 */
export async function executeRazorpayRefund(
  orderId: string,
  amount?: number,
  notes?: string,
  options?: {
    requestId?: string | null;
    retryOfRefundId?: string | null;
    idempotencyKey?: string;
  }
): Promise<{
  success: boolean;
  refundStatus: string;
  message: string;
  refundId: string;
  refundTransactionId?: string | null;
}> {
  const supabase = getClient();

  const { data, error } = await supabase.functions.invoke('process-razorpay-refund', {
    body: {
      orderId,
      amount,
      notes,
      requestId: options?.requestId ?? null,
      retryOfRefundId: options?.retryOfRefundId ?? null,
      idempotencyKey: options?.idempotencyKey,
    },
  });

  if (error) {
    console.error('[AdminFinanceService] executeRazorpayRefund error:', error);
    throw new Error(error.message || 'Failed to execute payment refund');
  }

  if (data?.error) {
    throw new Error(String(data.error));
  }

  return {
    success: Boolean(data?.success ?? true),
    refundStatus: String(data?.refundStatus || 'PROCESSING'),
    message: String(data?.message || 'Refund initiated'),
    refundId: String(data?.refundId || ''),
    refundTransactionId: data?.refundTransactionId ? String(data.refundTransactionId) : null,
  };
}

export async function retryFailedRazorpayRefund(params: {
  orderId: string;
  refundTransactionId: string;
  amount?: number;
  notes?: string;
}) {
  return executeRazorpayRefund(params.orderId, params.amount, params.notes, {
    retryOfRefundId: params.refundTransactionId,
    idempotencyKey: `retry-${params.refundTransactionId}`,
  });
}

// ------------------------------------------------------------------------------
// Service Operations: Reconcile Payment With Gateway
// ------------------------------------------------------------------------------

export async function reconcilePaymentWithGateway(orderId: string): Promise<{
  success: boolean;
  paymentStatus: string;
  razorpayPaymentId?: string;
  message: string;
}> {
  const supabase = getClient();

  // Try invoking Edge Function sync-razorpay-payment
  try {
    const { data, error } = await supabase.functions.invoke('sync-razorpay-payment', {
      body: { orderId },
    });

    if (error) {
      console.warn('[AdminFinanceService] Edge function invoke error:', error);
      // Fallback: read directly from orders
      const { data: ord } = await supabase
        .from('orders')
        .select('payment_status, razorpay_payment_id')
        .eq('id', orderId)
        .single();

      return {
        success: false,
        paymentStatus: ord?.payment_status || 'UNKNOWN',
        razorpayPaymentId: ord?.razorpay_payment_id,
        message: 'Live Razorpay reconciliation is unavailable. Showing the saved payment status.',
      };
    }

    return {
      success: true,
      paymentStatus: data?.paymentStatus || 'PAID',
      razorpayPaymentId: data?.razorpayPaymentId,
      message: data?.message || 'Payment reconciled successfully with Razorpay gateway.',
    };
  } catch (err: unknown) {
    console.warn('[AdminFinanceService] sync-razorpay-payment exception:', err);
    // Fallback: read directly from orders
    const { data: ord } = await supabase
      .from('orders')
      .select('payment_status, razorpay_payment_id')
      .eq('id', orderId)
      .single();

    return {
      success: false,
      paymentStatus: ord?.payment_status || 'UNKNOWN',
      razorpayPaymentId: ord?.razorpay_payment_id,
      message: 'Live Razorpay reconciliation is unavailable. Showing the saved payment status.',
    };
  }
}
