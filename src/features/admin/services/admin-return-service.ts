// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Admin Returns & Exchanges Service: QC Inspections, Restocks & Dispute Resolution
// ==============================================================================

import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { writeAuditLog } from './admin-audit-helper';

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

export type OrderRequestStatus =
  | 'PENDING'
  | 'UNDER_REVIEW'
  | 'APPROVED'
  | 'RECEIVED'
  | 'INSPECTED'
  | 'REJECTED'
  | 'PROCESSING'
  | 'REFUND_PENDING'
  | 'REFUND_FAILED'
  | 'COMPLETED';

export type OrderRequestType = 'RETURN' | 'EXCHANGE' | 'CANCELLATION';

export interface ReturnGarmentItem {
  productId: string;
  name: string;
  sku: string;
  selectedSize: string;
  price: number;
  quantity: number;
  image?: string;
}

export interface AdminReturnRequestItem {
  id: string;
  orderId: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  requestType: OrderRequestType;
  status: OrderRequestStatus;
  items: ReturnGarmentItem[];
  reason: string;
  customerNotes?: string;
  photos: string[];
  unboxingVideoUrl?: string;
  videoVerificationStatus?: string;
  adminVideoNotes?: string;
  requestedExchangeSize?: string;
  refundAmount: number;
  adminNotes?: string;
  orderTotal: number;
  paymentStatus: string;
  courierName?: string;
  trackingNumber?: string;
  receivedAt?: string;
  inspectedAt?: string;
  inspectionOutcome?: string;
  replacementOrderId?: string;
  razorpayRefundId?: string;
  refundError?: string;
  refundInitiatedAt?: string;
  refundCompletedAt?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdminReturnsKPIs {
  totalReturns: number;
  pendingReview: number;
  underReview: number;
  approvedProcessing: number;
  completedRefunded: number;
  rejected: number;
}

export interface AdminExchangesKPIs {
  totalExchanges: number;
  pendingExchanges: number;
  approvedExchanges: number;
  completedExchanges: number;
  rejectedExchanges: number;
}

export interface AdminReturnDetail extends AdminReturnRequestItem {
  deliveryAddress: Record<string, unknown>;
  orderCreatedAt: string;
  orderStatus: string;
  statusHistory: Array<{
    id: string;
    status: string;
    title: string;
    description: string | null;
    createdAt: string;
  }>;
}

export interface UpdateReturnStatusPayload {
  status: OrderRequestStatus;
  adminNotes?: string;
  refundAmount?: number;
  inspectionOutcome?: 'PASSED' | 'DAMAGED' | 'PARTIAL';
  restockInventory?: boolean;
  acceptedItems?: Array<{ sku: string; size: string; quantity: number }>;
  damagedItems?: Array<{ sku: string; size: string; quantity: number }>;
}

// ------------------------------------------------------------------------------
// Service Operations: Returns Ledger
// ------------------------------------------------------------------------------

export async function dispatchExchangeReplacementAdmin(
  requestId: string,
  courierName: string,
  trackingNumber: string
): Promise<{ success: boolean; status: string }> {
  const supabase = getClient();
  const { data, error } = await supabase.rpc('dispatch_exchange_replacement_atomic', {
    p_request_id: requestId,
    p_courier_name: courierName,
    p_tracking_number: trackingNumber,
  });

  if (error) {
    throw new Error(error.message || 'Failed to dispatch exchange replacement.');
  }
  const res = (data || {}) as { success?: boolean; status?: string };
  return {
    success: Boolean(res.success ?? true),
    status: String(res.status || 'REPLACEMENT_SHIPPED'),
  };
}

export async function fetchAdminReturns(options: {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: string;
  requestType?: string;
}): Promise<{
  returns: AdminReturnRequestItem[];
  totalCount: number;
  kpis: AdminReturnsKPIs;
}> {
  const supabase = getClient();
  const page = options.page || 1;
  const pageSize = options.pageSize || 20;

  // 1. Fetch from order_requests
  let query = supabase
    .from('order_requests')
    .select(`
      *,
      orders (
        id,
        delivery_address,
        estimated_total,
        payment_status,
        courier_name,
        tracking_number
      )
    `)
    .order('created_at', { ascending: false });

  if (options.requestType && options.requestType !== 'ALL') {
    query = query.eq('request_type', options.requestType);
  }

  const { data: rawRequests, error } = await query;

  if (error) {
    if (error.code === 'PGRST205' || error.code === '42P01') {
      console.warn('[AdminReturnService] order_requests table not yet present in schema, returning empty queue');
      return {
        returns: [],
        totalCount: 0,
        kpis: {
          totalReturns: 0,
          pendingReview: 0,
          underReview: 0,
          approvedProcessing: 0,
          completedRefunded: 0,
          rejected: 0,
        },
      };
    }
    console.error('[AdminReturnService] fetchAdminReturns error:', error);
    throw new Error(`Failed to load return requests: ${error.message}`);
  }

  const allRequests = rawRequests || [];

  // 2. Map and parse items
  const mappedList: AdminReturnRequestItem[] = allRequests.map((r: any) => {
    const ord = r.orders || {};
    let customerName = 'Patron';
    let customerPhone = '';
    let customerEmail = '';

    if (ord.delivery_address && typeof ord.delivery_address === 'object') {
      customerName = ord.delivery_address.name || customerName;
      customerPhone = ord.delivery_address.phone || customerPhone;
      customerEmail = ord.delivery_address.email || customerEmail;
    }

    let parsedItems: ReturnGarmentItem[] = [];
    if (Array.isArray(r.items)) {
      parsedItems = r.items.map((it: any) => ({
        productId: it.productId || it.id || '',
        name: it.name || 'Garment Item',
        sku: it.sku || 'SKU-UNKNOWN',
        selectedSize: it.selectedSize || it.size || 'M',
        price: Number(it.price || 0),
        quantity: Number(it.quantity || 1),
        image: it.image || undefined,
      }));
    }

    return {
      id: r.id,
      orderId: r.order_id,
      orderNumber: ord.order_number || `ORD-${r.order_id.slice(0, 8).toUpperCase()}`,
      customerId: r.customer_id,
      customerName,
      customerPhone,
      customerEmail,
      requestType: r.request_type as OrderRequestType,
      status: r.status as OrderRequestStatus,
      items: parsedItems,
      reason: r.reason,
      customerNotes: r.customer_notes || undefined,
      photos: Array.isArray(r.photos) ? r.photos : [],
      requestedExchangeSize: r.requested_exchange_size || undefined,
      refundAmount: Number(r.refund_amount || 0),
      adminNotes: r.admin_notes || undefined,
      orderTotal: Number(ord.estimated_total || 0),
      paymentStatus: ord.payment_status || 'PAID',
      courierName: ord.courier_name || undefined,
      trackingNumber: ord.tracking_number || undefined,
      receivedAt: r.received_at || undefined,
      inspectedAt: r.inspected_at || undefined,
      inspectionOutcome: r.inspection_outcome || undefined,
      replacementOrderId: r.replacement_order_id || undefined,
      razorpayRefundId: r.razorpay_refund_id || undefined,
      refundError: r.refund_error || undefined,
      refundInitiatedAt: r.refund_initiated_at || undefined,
      refundCompletedAt: r.refund_completed_at || undefined,
      reviewedBy: r.reviewed_by || undefined,
      reviewedAt: r.reviewed_at || undefined,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    };
  });

  // 3. Compute KPI metrics across returns (where request_type = 'RETURN')
  let pendingReview = 0;
  let underReview = 0;
  let approvedProcessing = 0;
  let completedRefunded = 0;
  let rejected = 0;

  for (const item of mappedList) {
    if (item.requestType === 'RETURN') {
      if (item.status === 'PENDING') pendingReview++;
      else if (item.status === 'UNDER_REVIEW' || item.status === 'RECEIVED' || item.status === 'INSPECTED') underReview++;
      else if (item.status === 'APPROVED' || item.status === 'PROCESSING' || item.status === 'REFUND_PENDING') approvedProcessing++;
      else if (item.status === 'COMPLETED') completedRefunded++;
      else if (item.status === 'REJECTED' || item.status === 'REFUND_FAILED') rejected++;
    }
  }

  const kpis: AdminReturnsKPIs = {
    totalReturns: mappedList.filter((r) => r.requestType === 'RETURN').length,
    pendingReview,
    underReview,
    approvedProcessing,
    completedRefunded,
    rejected,
  };

  // 4. Filter by status
  let filtered = mappedList;
  if (options.status && options.status !== 'ALL') {
    filtered = filtered.filter((r) => r.status === options.status);
  }

  // 5. Filter by search query
  if (options.search && options.search.trim() !== '') {
    const q = options.search.trim().toLowerCase();
    filtered = filtered.filter((r) => {
      return (
        r.orderNumber.toLowerCase().includes(q) ||
        r.customerName.toLowerCase().includes(q) ||
        r.customerPhone.includes(q) ||
        r.customerEmail.toLowerCase().includes(q) ||
        r.reason.toLowerCase().includes(q) ||
        (r.adminNotes && r.adminNotes.toLowerCase().includes(q))
      );
    });
  }

  const totalCount = filtered.length;
  const startIndex = (page - 1) * pageSize;
  const paginated = filtered.slice(startIndex, startIndex + pageSize);

  return {
    returns: paginated,
    totalCount,
    kpis,
  };
}

// ------------------------------------------------------------------------------
// Service Operations: Return Detail View
// ------------------------------------------------------------------------------

export async function fetchAdminReturnById(requestId: string): Promise<AdminReturnDetail | null> {
  const supabase = getClient();

  const { data: r, error } = await supabase
    .from('order_requests')
    .select(`
      *,
      orders (
        id,
        delivery_address,
        estimated_total,
        payment_status,
        order_status,
        courier_name,
        tracking_number,
        created_at
      )
    `)
    .eq('id', requestId)
    .single();

  if (error || !r) {
    console.error('[AdminReturnService] fetchAdminReturnById error:', error);
    return null;
  }

  const ord = (r as any).orders || {};
  let customerName = 'Patron';
  let customerPhone = '';
  let customerEmail = '';

  if (ord.delivery_address && typeof ord.delivery_address === 'object') {
    customerName = ord.delivery_address.name || customerName;
    customerPhone = ord.delivery_address.phone || customerPhone;
    customerEmail = ord.delivery_address.email || customerEmail;
  }

  let parsedItems: ReturnGarmentItem[] = [];
  if (Array.isArray(r.items)) {
    parsedItems = r.items.map((it: any) => ({
      productId: it.productId || it.id || '',
      name: it.name || 'Garment Item',
      sku: it.sku || 'SKU-UNKNOWN',
      selectedSize: it.selectedSize || it.size || 'M',
      price: Number(it.price || 0),
      quantity: Number(it.quantity || 1),
      image: it.image || undefined,
    }));
  }

  // Fetch status history for the order
  const { data: rawHistory } = await supabase
    .from('order_status_history')
    .select('id, status, title, description, created_at')
    .eq('order_id', r.order_id)
    .order('created_at', { ascending: false });

  const statusHistory = (rawHistory || []).map((h) => ({
    id: h.id,
    status: h.status,
    title: h.title,
    description: h.description,
    createdAt: h.created_at,
  }));

  return {
    id: r.id,
    orderId: r.order_id,
    orderNumber: ord.order_number || `ORD-${r.order_id.slice(0, 8).toUpperCase()}`,
    customerId: r.customer_id,
    customerName,
    customerPhone,
    customerEmail,
    requestType: r.request_type as OrderRequestType,
    status: r.status as OrderRequestStatus,
    items: parsedItems,
    reason: r.reason,
    customerNotes: r.customer_notes || undefined,
    photos: Array.isArray(r.photos) ? r.photos : [],
    unboxingVideoUrl: typeof (r as Record<string, unknown>).unboxing_video_url === 'string'
      ? ((r as Record<string, unknown>).unboxing_video_url as string)
      : undefined,
    videoVerificationStatus: typeof (r as Record<string, unknown>).video_verification_status === 'string'
      ? ((r as Record<string, unknown>).video_verification_status as string)
      : undefined,
    adminVideoNotes: typeof (r as Record<string, unknown>).admin_video_notes === 'string'
      ? ((r as Record<string, unknown>).admin_video_notes as string)
      : undefined,
    requestedExchangeSize: r.requested_exchange_size || undefined,
    refundAmount: Number(r.refund_amount || 0),
    adminNotes: r.admin_notes || undefined,
    orderTotal: Number(ord.estimated_total || 0),
    paymentStatus: ord.payment_status || 'PAID',
    orderStatus: ord.order_status || 'DELIVERED',
    courierName: ord.courier_name || undefined,
    trackingNumber: ord.tracking_number || undefined,
    deliveryAddress: ord.delivery_address || {},
    orderCreatedAt: ord.created_at || r.created_at,
    receivedAt: (r as any).received_at || undefined,
    inspectedAt: (r as any).inspected_at || undefined,
    inspectionOutcome: (r as any).inspection_outcome || undefined,
    replacementOrderId: (r as any).replacement_order_id || undefined,
    razorpayRefundId: (r as any).razorpay_refund_id || undefined,
    refundError: (r as any).refund_error || undefined,
    refundInitiatedAt: (r as any).refund_initiated_at || undefined,
    refundCompletedAt: (r as any).refund_completed_at || undefined,
    reviewedBy: r.reviewed_by || undefined,
    reviewedAt: r.reviewed_at || undefined,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    statusHistory,
  };
}

// ------------------------------------------------------------------------------
// Service Operations: Size Exchanges Ledger
// ------------------------------------------------------------------------------

export async function fetchAdminExchanges(options: {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: string;
}): Promise<{
  exchanges: AdminReturnRequestItem[];
  totalCount: number;
  kpis: AdminExchangesKPIs;
}> {
  const result = await fetchAdminReturns({
    ...options,
    requestType: 'EXCHANGE',
  });

  let pendingExchanges = 0;
  let approvedExchanges = 0;
  let completedExchanges = 0;
  let rejectedExchanges = 0;

  for (const ex of result.returns) {
    if (ex.status === 'PENDING' || ex.status === 'UNDER_REVIEW') pendingExchanges++;
    else if (ex.status === 'APPROVED' || ex.status === 'PROCESSING') approvedExchanges++;
    else if (ex.status === 'COMPLETED') completedExchanges++;
    else if (ex.status === 'REJECTED') rejectedExchanges++;
  }

  const kpis: AdminExchangesKPIs = {
    totalExchanges: result.totalCount,
    pendingExchanges,
    approvedExchanges,
    completedExchanges,
    rejectedExchanges,
  };

  return {
    exchanges: result.returns,
    totalCount: result.totalCount,
    kpis,
  };
}

// ------------------------------------------------------------------------------
// Service Operations: Update Return Status & QC Resolution
// ------------------------------------------------------------------------------

export async function updateAdminReturnStatus(
  requestId: string,
  payload: UpdateReturnStatusPayload,
  staffEmail?: string
): Promise<{ success: boolean; requestId: string }> {
  const supabase = getClient();

  // 1. Fetch current request
  const { data: req, error: reqErr } = await supabase
    .from('order_requests')
    .select('id, order_id, request_type, status, items, refund_amount')
    .eq('id', requestId)
    .single();

  if (reqErr || !req) {
    throw new Error(`Return request not found: ${reqErr?.message || requestId}`);
  }

  if (payload.status === 'COMPLETED' && req.request_type === 'RETURN') {
    const rawItems = Array.isArray(req.items)
      ? (req.items as Array<Record<string, unknown>>)
      : [];
    const acceptedItems = payload.acceptedItems || rawItems.map((item) => ({
      sku: String(item.sku || ''),
      size: String(item.selectedSize || item.size || 'M'),
      quantity: Number(item.quantity || 1),
    }));
    const { data, error } = await supabase.rpc('complete_return_with_restock_safe', {
      p_request_id: requestId,
      p_accepted_items: acceptedItems,
      p_damaged_items: payload.damagedItems || [],
      p_admin_notes: payload.adminNotes ?? null,
      p_restock: payload.restockInventory !== false,
    });
    if (error || !data?.success) {
      throw new Error(error?.message || 'Return completion requires reconciled refund and inventory updates.');
    }
    await writeAuditLog(
      supabase,
      'RETURN_STATUS_UPDATE',
      'order_requests',
      requestId,
      {
        orderId: req.order_id,
        requestType: req.request_type,
        previousStatus: req.status,
        newStatus: payload.status,
        refundAmount: req.refund_amount,
        notes: payload.adminNotes,
        staffEmail,
      }
    );
    return { success: true, requestId };
  }

  const nowIso = new Date().toISOString();
  const updateFields: Record<string, unknown> = {
    status: payload.status,
    updated_at: nowIso,
    reviewed_at: nowIso,
  };

  if (payload.status === 'RECEIVED') {
    updateFields.received_at = nowIso;
  } else if (payload.status === 'INSPECTED') {
    updateFields.inspected_at = nowIso;
    updateFields.inspection_outcome = payload.inspectionOutcome || 'PASSED';
  }

  if (payload.adminNotes !== undefined) {
    updateFields.admin_notes = payload.adminNotes.trim();
  }

  if (payload.refundAmount !== undefined && payload.refundAmount >= 0) {
    updateFields.refund_amount = payload.refundAmount;
  }

  // Set reviewer user id if logged in
  const { data: userRes } = await supabase.auth.getUser();
  if (userRes?.user) {
    updateFields.reviewed_by = userRes.user.id;
  }

  // 2. Update order_requests
  const { error: updateErr } = await supabase
    .from('order_requests')
    .update(updateFields)
    .eq('id', requestId);

  if (updateErr) {
    console.error('[AdminReturnService] updateAdminReturnStatus error:', updateErr);
    if (updateErr.code === 'PGRST205' || updateErr.code === '42P01') {
      throw new Error(`Database schema blocker: Table "public.order_requests" is not provisioned on remote Supabase. Please apply pending migration 20261124000002.`);
    }
    throw new Error(`Failed to update return request: ${updateErr.message}`);
  }

  // 3. Keep public.orders synchronized
  try {
    const orderUpdates: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };

    if (payload.status === 'APPROVED' || payload.status === 'RECEIVED' || payload.status === 'INSPECTED') {
      orderUpdates.order_status = 'RETURN_INITIATED';
      orderUpdates.refund_status = payload.status === 'APPROVED' ? 'APPROVED' : 'UNDER_REVIEW';
      if (payload.refundAmount !== undefined) {
        orderUpdates.refund_amount = payload.refundAmount;
      }
    } else if (payload.status === 'REFUND_PENDING' || payload.status === 'PROCESSING') {
      orderUpdates.refund_status = 'PROCESSING';
      if (payload.refundAmount !== undefined) {
        orderUpdates.refund_amount = payload.refundAmount;
      }
    } else if (payload.status === 'REFUND_FAILED') {
      orderUpdates.refund_status = 'FAILED';
    } else if (payload.status === 'COMPLETED') {
      orderUpdates.order_status = 'RETURNED';
      // Only set refund_status COMPLETED automatically for zero-refund exchanges;
      // monetary Razorpay refunds are marked COMPLETED solely by confirmed gateway response.
      if (req.request_type === 'EXCHANGE' || (payload.refundAmount ?? Number(req.refund_amount || 0)) <= 0) {
        orderUpdates.refund_status = req.request_type === 'RETURN' ? 'COMPLETED' : undefined;
      } else {
        orderUpdates.refund_status = 'APPROVED';
      }
      if (orderUpdates.refund_status === undefined) {
        delete orderUpdates.refund_status;
      }
      if (payload.refundAmount !== undefined) {
        orderUpdates.refund_amount = payload.refundAmount;
      }

      // Restock QC-approved inventory atomically via RPC (WKF-01 fix)
      if (payload.restockInventory !== false) {
        const rawItems = (req.items as any[]) || [];
        const accepted = payload.acceptedItems || rawItems.map((it) => ({
          sku: it.sku,
          size: it.selectedSize || it.size || 'M',
          quantity: it.quantity || 1,
        }));
        const damaged = payload.damagedItems || [];

        try {
          await supabase.rpc('complete_return_with_restock', {
            p_request_id: requestId,
            p_accepted_items: accepted,
            p_damaged_items: damaged,
            p_admin_notes: payload.adminNotes ?? null,
          });
        } catch (rpcErr) {
          console.warn('[AdminReturnService] complete_return_with_restock RPC warning:', rpcErr);
        }
      }
    } else if (payload.status === 'REJECTED') {
      orderUpdates.refund_status = 'REJECTED';
    }

    await supabase.from('orders').update(orderUpdates).eq('id', req.order_id);

    // Insert order status history entry
    const milestoneTitles: Record<OrderRequestStatus, string> = {
      PENDING: 'Return Pending',
      UNDER_REVIEW: 'QC Inspection Under Review',
      APPROVED: 'Return & Pickup Approved',
      RECEIVED: 'Returned Parcel Received at Warehouse',
      INSPECTED: 'Warehouse Quality Inspection Completed',
      PROCESSING: 'Processing Resolution',
      REFUND_PENDING: 'Gateway Refund Pending Settlement',
      REFUND_FAILED: 'Gateway Refund Attempt Failed',
      COMPLETED: 'Return Completed & Settled',
      REJECTED: 'Return Request Declined',
    };

    await supabase.from('order_status_history').insert([
      {
        order_id: req.order_id,
        status: payload.status === 'COMPLETED' ? 'RETURNED' : 'RETURN_INITIATED',
        title: milestoneTitles[payload.status] || 'Return Status Updated',
        description: payload.adminNotes || `Return request status moved to ${payload.status}.`,
        created_by: userRes?.user?.id || null,
      },
    ]);
  } catch (syncErr) {
    console.warn('[AdminReturnService] Order status sync warning:', syncErr);
  }

  // 4. Audit Log (via secure RPC — SEC-01 fix)
  await writeAuditLog(
    supabase,
    'RETURN_STATUS_UPDATE',
    'order_requests',
    requestId,
    {
      orderId: req.order_id,
      requestType: req.request_type,
      previousStatus: req.status,
      newStatus: payload.status,
      refundAmount: payload.refundAmount,
      notes: payload.adminNotes,
      staffEmail: staffEmail || userRes?.user?.email,
    }
  );

  return { success: true, requestId };
}

/**
 * Approve an exchange request and atomically validate/reserve replacement inventory.
 * Resolves WKF-01: prevents overbooking replacement sizes during size exchanges.
 */
export async function approveAdminExchangeWithReservation(
  requestId: string,
  replacementSku: string,
  replacementSize: string,
  replacementQty = 1
): Promise<{ success: boolean; requestId: string }> {
  const supabase = getClient();

  const { data, error } = await supabase.rpc('approve_exchange_with_reservation', {
    p_request_id: requestId,
    p_replacement_sku: replacementSku.trim().toUpperCase(),
    p_replacement_size: replacementSize.trim(),
    p_replacement_qty: replacementQty,
  });

  if (error) {
    console.error('[AdminReturnService] approve_exchange_with_reservation error:', error);
    throw new Error(`Failed to approve exchange with reservation: ${error.message}`);
  }

  return { success: true, requestId };
}
