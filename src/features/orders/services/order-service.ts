// ==============================================================================
// ELAVIN FASHION HUB — Order Service (Supabase PostgreSQL & Realtime Data Access)
// ==============================================================================

import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import type {
  CustomerOrder,
  OrderStatusHistoryItem,
  CustomerOrderRequest,
  CustomerNotification,
  CustomerRefundTransaction,
  OrderFilterTab,
  CreateCancellationPayload,
  CreateReturnPayload,
  CreateExchangePayload,
  OrderItemDetail,
} from '../types';

/**
 * Maps a raw PostgreSQL order row to the typed CustomerOrder domain model.
 */
function mapRowToCustomerOrder(row: Record<string, unknown>): CustomerOrder {
  const rawItems = (Array.isArray(row.items) ? row.items : []) as Record<string, unknown>[];
  const items: OrderItemDetail[] = rawItems.map((rawItem) => {
    const price = Number(rawItem.price || 0);
    const quantity = Number(rawItem.quantity || 1);
    const gstRate = rawItem.gstRate != null ? Number(rawItem.gstRate) : 0.12;
    const taxableAmount = rawItem.taxableAmount != null ? Number(rawItem.taxableAmount) : price * quantity;
    const gstAmount = rawItem.gstAmount != null ? Number(rawItem.gstAmount) : Math.round(taxableAmount * gstRate);
    const lineTotal = rawItem.lineTotal != null && Number(rawItem.lineTotal) > 0
      ? Number(rawItem.lineTotal)
      : taxableAmount + gstAmount;

    return {
      productId: String(rawItem.productId || ''),
      productSlug: String(rawItem.productSlug || ''),
      name: String(rawItem.name || 'Elavin Garment'),
      sku: String(rawItem.sku || ''),
      selectedSize: String(rawItem.selectedSize || 'Free Size'),
      selectedColor: String(rawItem.selectedColor || 'Classic'),
      colorHex: rawItem.colorHex ? String(rawItem.colorHex) : undefined,
      price,
      originalPrice: rawItem.originalPrice ? Number(rawItem.originalPrice) : undefined,
      image: String(rawItem.image || ''),
      quantity,
      maxStock: rawItem.maxStock ? Number(rawItem.maxStock) : undefined,
      gstRate,
      taxableAmount,
      gstAmount,
      lineTotal,
      grossLineTotalPaise: Number.isSafeInteger(Number(rawItem.grossLineTotalPaise))
        ? Number(rawItem.grossLineTotalPaise)
        : undefined,
      couponDiscountPaise: Number.isSafeInteger(Number(rawItem.couponDiscountPaise))
        ? Number(rawItem.couponDiscountPaise)
        : undefined,
      couponDiscountByUnitPaise: Array.isArray(rawItem.couponDiscountByUnitPaise)
        ? rawItem.couponDiscountByUnitPaise.map(Number)
        : undefined,
      discountedLineTotalPaise: Number.isSafeInteger(Number(rawItem.discountedLineTotalPaise))
        ? Number(rawItem.discountedLineTotalPaise)
        : undefined,
      couponSnapshot:
        rawItem.couponSnapshot && typeof rawItem.couponSnapshot === 'object'
          ? (rawItem.couponSnapshot as OrderItemDetail['couponSnapshot'])
          : null,
    };
  });

  const rawAddr = (row.delivery_address || {}) as Record<string, unknown>;
  const deliveryAddress: CustomerOrder['deliveryAddress'] = {
    id: String(rawAddr.id || ''),
    name: String(rawAddr.name || rawAddr.recipient_name || 'Valued Client'),
    phone: String(rawAddr.phone || rawAddr.phoneNumber || rawAddr.phone_number || ''),
    addressLine1: String(rawAddr.addressLine1 || rawAddr.address_line1 || 'Address on file'),
    addressLine2: rawAddr.addressLine2 ? String(rawAddr.addressLine2) : (rawAddr.address_line2 ? String(rawAddr.address_line2) : undefined),
    landmark: rawAddr.landmark ? String(rawAddr.landmark) : undefined,
    city: String(rawAddr.city || 'City'),
    state: String(rawAddr.state || 'State'),
    stateCode: rawAddr.stateCode ? String(rawAddr.stateCode) : undefined,
    pincode: String(rawAddr.pincode || rawAddr.postal_code || rawAddr.postalCode || ''),
    country: 'India',
    addressType: (rawAddr.addressType || rawAddr.address_type || 'HOME') as 'HOME' | 'WORK' | 'OTHER',
    isDefault: Boolean(rawAddr.isDefault ?? rawAddr.is_default ?? false),
  };

  const rawSubtotal = Number(row.subtotal || 0);
  const rawTaxAmount = Number(row.tax_amount || 0);
  const rawShippingFee = Number(row.shipping_fee || 0);
  const taxRate = Number(row.tax_rate || 0.12);

  // Derive subtotal and tax if legacy order stored 0
  const subtotal = rawSubtotal > 0
    ? rawSubtotal
    : items.reduce((sum, item) => sum + (item.taxableAmount || item.price * item.quantity), 0);

  const taxAmount = rawTaxAmount > 0
    ? rawTaxAmount
    : items.reduce((sum, item) => sum + (item.gstAmount || Math.round((item.taxableAmount || item.price * item.quantity) * (item.gstRate || taxRate))), 0);

  const rawEstimatedTotal = Number(row.estimated_total || 0);
  const estimatedTotal = rawEstimatedTotal > 0
    ? rawEstimatedTotal
    : subtotal + taxAmount + rawShippingFee;

  return {
    id: String(row.id),
    customerId: String(row.customer_id),
    brandId: String(row.brand_id || 'elavin-fashion-hub'),
    items,
    deliveryAddress,
    subtotal,
    discountAmount: Number(row.discount_amount || 0),
    couponCode: row.coupon_code ? String(row.coupon_code) : undefined,
    shippingFee: rawShippingFee,
    taxAmount,
    taxRate,
    estimatedTotal,
    razorpayOrderId: String(row.razorpay_order_id || ''),
    razorpayPaymentId: row.razorpay_payment_id ? String(row.razorpay_payment_id) : undefined,
    razorpaySignature: row.razorpay_signature ? String(row.razorpay_signature) : undefined,
    razorpayRefundId: row.razorpay_refund_id ? String(row.razorpay_refund_id) : undefined,
    paymentStatus: String(row.payment_status || 'PENDING'),
    orderStatus: String(row.order_status || 'PENDING_PAYMENT'),
    checkoutSessionId: String(row.checkout_session_id || ''),
    courierName: row.courier_name ? String(row.courier_name) : undefined,
    trackingNumber: row.tracking_number ? String(row.tracking_number) : undefined,
    trackingUrl: row.tracking_url ? String(row.tracking_url) : undefined,
    estimatedDeliveryAt: row.estimated_delivery_at ? String(row.estimated_delivery_at) : undefined,
    dispatchedAt: row.dispatched_at ? String(row.dispatched_at) : undefined,
    deliveredAt: row.delivered_at ? String(row.delivered_at) : undefined,
    cancellationReason: row.cancellation_reason ? String(row.cancellation_reason) : undefined,
    cancellationRequestedAt: row.cancellation_requested_at ? String(row.cancellation_requested_at) : undefined,
    cancelledAt: row.cancelled_at ? String(row.cancelled_at) : undefined,
    refundStatus: (row.refund_status || 'NONE') as CustomerOrder['refundStatus'],
    refundAmount: Number(row.refund_amount || 0),
    refundNotes: row.refund_notes ? String(row.refund_notes) : undefined,
    createdAt: String(row.created_at || new Date().toISOString()),
    updatedAt: String(row.updated_at || new Date().toISOString()),
  };
}

/**
 * Fetch local session orders for test / checkout flow preservation
 */
function getLocalSessionOrders(customerId: string): CustomerOrder[] {
  if (typeof window === 'undefined') return [];
  const results: CustomerOrder[] = [];
  try {
    for (let i = 0; i < sessionStorage.length; i++) {
      const key = sessionStorage.key(i);
      if (key && key.startsWith('atelier_order_')) {
        const raw = sessionStorage.getItem(key);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && (parsed.customerId === customerId || parsed.customerId === 'guest')) {
            results.push(mapRowToCustomerOrder(parsed));
          }
        }
      }
    }
  } catch {
    // Non-fatal
  }
  return results;
}

/**
 * Fetch customer orders from Supabase PostgreSQL with optional filter & pagination
 */
export async function fetchCustomerOrders(
  customerId: string,
  options?: {
    filter?: OrderFilterTab;
    page?: number;
    limit?: number;
  }
): Promise<{ orders: CustomerOrder[]; totalCount: number }> {
  const supabase = getSupabaseBrowserClient();
  const filter = options?.filter || 'ALL';
  const page = options?.page || 1;
  const limit = options?.limit || 10;
  const from = (page - 1) * limit;
  const to = from + limit - 1;

  if (supabase) {
    try {
      let query = supabase
        .from('orders')
        .select('*', { count: 'exact' })
        .eq('customer_id', customerId)
        .or('payment_status.eq.PAID,payment_method.eq.COD')
        .neq('order_status', 'PENDING_PAYMENT')
        .order('created_at', { ascending: false });

      // Apply filter conditions
      if (filter === 'PROCESSING') {
        query = query.in('order_status', [
          'ORDER_PLACED',
          'CONFIRMED',
          'PROCESSING',
          'ALLOCATED',
          'PACKED',
        ]);
      } else if (filter === 'SHIPPED') {
        query = query.in('order_status', ['SHIPPED', 'OUT_FOR_DELIVERY', 'DELIVERY_FAILED']);
      } else if (filter === 'DELIVERED') {
        query = query.eq('order_status', 'DELIVERED');
      } else if (filter === 'CANCELLED') {
        query = query.eq('order_status', 'CANCELLED');
      } else if (filter === 'RETURNED') {
        query = query.in('order_status', [
          'RETURN_INITIATED',
          'RETURNED',
          'RTO_INITIATED',
          'RTO_DELIVERED',
        ]);
      }

      query = query.range(from, to);

      const { data, count, error } = await query;

      if (!error && data && data.length > 0) {
        return {
          orders: data.map((row) => mapRowToCustomerOrder(row as Record<string, unknown>)),
          totalCount: count || data.length,
        };
      }
    } catch (err) {
      console.warn('[order-service] Supabase query error:', err);
    }
  }

  // Fallback to local session orders if DB returns empty
  const localOrders = getLocalSessionOrders(customerId);
  let filteredLocal = localOrders;
  if (filter === 'PROCESSING') {
    filteredLocal = localOrders.filter((o) =>
      ['PENDING_PAYMENT', 'CONFIRMED', 'ALLOCATED', 'PACKED'].includes(o.orderStatus)
    );
  } else if (filter === 'SHIPPED') {
    filteredLocal = localOrders.filter((o) =>
      ['SHIPPED', 'OUT_FOR_DELIVERY'].includes(o.orderStatus)
    );
  } else if (filter === 'DELIVERED') {
    filteredLocal = localOrders.filter((o) => o.orderStatus === 'DELIVERED');
  } else if (filter === 'CANCELLED') {
    filteredLocal = localOrders.filter((o) => o.orderStatus === 'CANCELLED');
  } else if (filter === 'RETURNED') {
    filteredLocal = localOrders.filter(
      (o) => ['RETURN_INITIATED', 'RETURNED'].includes(o.orderStatus) || o.refundStatus !== 'NONE'
    );
  }

  return {
    orders: filteredLocal.slice(from, to + 1),
    totalCount: filteredLocal.length,
  };
}

/**
 * Fetch a single customer order by ID
 */
export async function fetchCustomerOrderById(
  orderId: string,
  customerId: string
): Promise<CustomerOrder | null> {
  const supabase = getSupabaseBrowserClient();

  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('orders')
        .select('*')
        .eq('id', orderId)
        .eq('customer_id', customerId)
        .maybeSingle();

      if (!error && data) {
        return mapRowToCustomerOrder(data as Record<string, unknown>);
      }
    } catch (err) {
      console.warn('[order-service] Supabase fetch by ID error:', err);
    }
  }

  // Check local session storage
  if (typeof window !== 'undefined') {
    try {
      const raw = sessionStorage.getItem(`atelier_order_${orderId}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed) {
          return mapRowToCustomerOrder(parsed);
        }
      }
    } catch {
      // Non-fatal
    }
  }

  return null;
}

/**
 * Fetch order status milestone history for live tracking timeline
 */
export async function fetchOrderStatusHistory(
  orderId: string
): Promise<OrderStatusHistoryItem[]> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) return [];

  try {
    const { data, error } = await supabase
      .from('order_status_history')
      .select('*')
      .eq('order_id', orderId)
      .order('created_at', { ascending: true });

    if (!error && data) {
      return data.map((row) => ({
        id: String(row.id),
        orderId: String(row.order_id),
        status: String(row.status),
        title: String(row.title),
        description: row.description ? String(row.description) : null,
        location: row.location ? String(row.location) : null,
        createdAt: String(row.created_at),
      }));
    }
  } catch (err) {
    console.warn('[order-service] Status history fetch error:', err);
  }

  return [];
}

/**
 * Fetch customer requests (cancellations, returns, exchanges) for an order
 */
export async function fetchCustomerOrderRequests(
  orderId: string,
  customerId: string
): Promise<CustomerOrderRequest[]> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) return [];

  try {
    const { data, error } = await supabase
      .from('order_requests')
      .select('*')
      .eq('order_id', orderId)
      .eq('customer_id', customerId)
      .order('created_at', { ascending: false });

    if (!error && data) {
      return data.map((row) => ({
        id: String(row.id),
        requestNumber: row.request_number
          ? String(row.request_number)
          : `REQ-${String(row.id).slice(0, 8).toUpperCase()}`,
        orderId: String(row.order_id),
        customerId: String(row.customer_id),
        requestType: row.request_type as CustomerOrderRequest['requestType'],
        status: row.status as CustomerOrderRequest['status'],
        items: (Array.isArray(row.items) ? row.items : []) as OrderItemDetail[],
        defectType: row.defect_type ? String(row.defect_type) : null,
        reason: String(row.reason),
        customerNotes: row.customer_notes ? String(row.customer_notes) : null,
        photos: Array.isArray(row.photos) ? row.photos : [],
        hasUnboxingVideoConfirmed: Boolean(row.has_unboxing_video_confirmed),
        unboxingVideoUrl: row.unboxing_video_url ? String(row.unboxing_video_url) : null,
        videoVerificationStatus: row.video_verification_status
          ? (String(row.video_verification_status) as CustomerOrderRequest['videoVerificationStatus'])
          : 'PENDING',
        videoReceivedAt: row.video_received_at ? String(row.video_received_at) : null,
        videoVerifiedAt: row.video_verified_at ? String(row.video_verified_at) : null,
        adminVideoNotes: row.admin_video_notes ? String(row.admin_video_notes) : null,
        adminReviewHistory: Array.isArray(row.admin_review_history)
          ? (row.admin_review_history as CustomerOrderRequest['adminReviewHistory'])
          : [],
        requestedExchangeSize: row.requested_exchange_size ? String(row.requested_exchange_size) : null,
        replacementCourier: row.replacement_courier ? String(row.replacement_courier) : null,
        replacementTrackingNumber: row.replacement_tracking_number
          ? String(row.replacement_tracking_number)
          : null,
        replacementDispatchedAt: row.replacement_dispatched_at
          ? String(row.replacement_dispatched_at)
          : null,
        refundAmount: Number(row.refund_amount || 0),
        refundStatus: row.refund_status ? String(row.refund_status) : 'NONE',
        adminNotes: row.admin_notes ? String(row.admin_notes) : null,
        razorpayRefundId: row.razorpay_refund_id ? String(row.razorpay_refund_id) : null,
        refundError: row.refund_error ? String(row.refund_error) : null,
        refundInitiatedAt: row.refund_initiated_at ? String(row.refund_initiated_at) : null,
        refundCompletedAt: row.refund_completed_at ? String(row.refund_completed_at) : null,
        receivedAt: row.received_at ? String(row.received_at) : null,
        inspectedAt: row.inspected_at ? String(row.inspected_at) : null,
        inspectionOutcome: row.inspection_outcome ? String(row.inspection_outcome) : null,
        replacementOrderId: row.replacement_order_id ? String(row.replacement_order_id) : null,
        reviewedAt: row.reviewed_at ? String(row.reviewed_at) : null,
        createdAt: String(row.created_at),
        updatedAt: String(row.updated_at),
      }));
    }
  } catch (err) {
    console.warn('[order-service] Order requests fetch error:', err);
  }

  return [];
}

/**
 * Fetch persisted customer notifications for an order (cancellations, refunds, dispatch updates)
 */
export async function fetchCustomerOrderNotifications(
  orderId: string,
  customerId: string
): Promise<CustomerNotification[]> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) return [];

  try {
    const { data, error } = await supabase
      .from('customer_notifications')
      .select('id, order_id, title, message, type, is_read, created_at')
      .eq('order_id', orderId)
      .eq('user_id', customerId)
      .order('created_at', { ascending: false });

    if (!error && Array.isArray(data)) {
      return data.map((n) => ({
        id: String(n.id),
        orderId: n.order_id ? String(n.order_id) : null,
        title: String(n.title || 'Order Update'),
        message: String(n.message || ''),
        type: String(n.type || 'ORDER_UPDATE'),
        isRead: Boolean(n.is_read),
        createdAt: String(n.created_at),
      }));
    }
  } catch (err) {
    console.warn('[order-service] Customer notifications fetch error:', err);
  }

  return [];
}

/**
 * Submit an order cancellation request
 */
export async function submitCancellationRequest(
  payload: CreateCancellationPayload
): Promise<{ success: boolean; message: string }> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) throw new Error('Database client not available');

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Customer must be authenticated');

  // Insert into public.order_requests
  const record = {
    order_id: payload.orderId,
    customer_id: user.id,
    request_type: 'CANCELLATION',
    status: 'PENDING',
    reason: payload.reason,
    customer_notes: payload.customerNotes || null,
    items: [],
    refund_amount: 0,
  };

  const { error } = await supabase.from('order_requests').insert(record);
  if (error) {
    throw new Error(error.message || 'Failed to submit cancellation request');
  }

  // Update session order cache if present
  if (typeof window !== 'undefined') {
    try {
      const raw = sessionStorage.getItem(`atelier_order_${payload.orderId}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        parsed.cancellationReason = payload.reason;
        parsed.cancellationRequestedAt = new Date().toISOString();
        sessionStorage.setItem(`atelier_order_${payload.orderId}`, JSON.stringify(parsed));
      }
    } catch {
      // Non-fatal
    }
  }

  return {
    success: true,
    message: 'Cancellation request submitted successfully. Our Elavin Fashion Hub team will review it shortly.',
  };
}

/**
 * Fetch customer refund transaction attempts for an order (RLS-protected).
 */
export async function fetchCustomerOrderRefunds(
  orderId: string
): Promise<CustomerRefundTransaction[]> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) return [];

  try {
    const { data, error } = await supabase
      .from('refund_transactions')
      .select('*')
      .eq('order_id', orderId)
      .order('created_at', { ascending: false });

    if (!error && data) {
      return data.map((row) => ({
        id: String(row.id),
        orderId: String(row.order_id),
        orderRequestId: row.order_request_id ? String(row.order_request_id) : null,
        parentRefundId: row.parent_refund_id ? String(row.parent_refund_id) : null,
        razorpayRefundId: row.razorpay_refund_id ? String(row.razorpay_refund_id) : null,
        amount: Number(row.amount || 0),
        currency: String(row.currency || 'INR'),
        status: String(row.status) as CustomerRefundTransaction['status'],
        failureReason: row.failure_reason ? String(row.failure_reason) : null,
        notes: row.notes ? String(row.notes) : null,
        initiatedAt: String(row.initiated_at || row.created_at),
        completedAt: row.completed_at ? String(row.completed_at) : null,
      }));
    }
  } catch (err) {
    console.warn('[order-service] Refund transactions fetch error:', err);
  }

  return [];
}

/**
 * Defect-only product return request with mandatory unboxing video confirmation (shared via WhatsApp).
 * Ordinary change-of-mind returns are prohibited.
 */
export async function submitReturnRequest(
  payload: CreateReturnPayload
): Promise<{ success: boolean; requestId: string; requestNumber: string; message: string }> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) throw new Error('Database client not available');

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('Customer must be authenticated');

  if (!payload.hasUnboxingVideoConfirmed) {
    throw new Error(
      'You must confirm that a complete, unedited unboxing video is available to share on WhatsApp.'
    );
  }

  if (!payload.defectType) {
    throw new Error('Please select the defect or damage reason.');
  }

  if (!payload.items || payload.items.length !== 1) {
    throw new Error('Please select one delivered item for the defect return request.');
  }

  const item = payload.items[0]!;

  const record = {
    order_id: payload.orderId,
    customer_id: user.id,
    request_type: 'RETURN',
    status: 'AWAITING_VIDEO',
    defect_type: payload.defectType,
    reason: payload.reason.trim(),
    customer_notes: payload.customerNotes?.trim() || null,
    items: payload.items,
    product_id: item.productId,
    original_sku: item.sku,
    original_color: item.selectedColor,
    original_size: item.selectedSize,
    has_unboxing_video_confirmed: true,
    video_verification_status: 'PENDING',
    // The database trigger replaces this placeholder with the persisted order
    // line's coupon-adjusted value; the browser never determines a refund amount.
    refund_amount: 0,
  };

  const { data, error } = await supabase
    .from('order_requests')
    .insert(record)
    .select('id, request_number')
    .single();

  if (error || !data) {
    if (error?.code === 'PGRST204' || error?.message?.includes('schema cache')) {
      throw new Error(
        'Return request schema update is pending in Supabase. Please apply migration 20261130000001_consolidated_order_requests_and_refunds.sql and reload the schema cache.'
      );
    }
    throw new Error(error?.message || 'Failed to submit defect return request.');
  }

  const requestId = String(data.id);
  const requestNumber = data.request_number
    ? String(data.request_number)
    : `REQ-${requestId.slice(0, 8).toUpperCase()}`;

  return {
    success: true,
    requestId,
    requestNumber,
    message: `Defect return request ${requestNumber} submitted. Please send your complete unboxing video via WhatsApp for verification.`,
  };
}

/**
 * Fetch available inventory sizes (> 0 available_stock) for a product & color.
 * Used by Size Exchange UI so customers only see truly in-stock alternative sizes.
 */
export async function fetchAvailableExchangeSizes(
  productIdOrSku: string,
  color?: string
): Promise<Array<{ size: string; availableStock: number }>> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase || !productIdOrSku.trim()) return [];

  let query = supabase
    .from('inventory')
    .select('size, available_stock, color')
    .gt('available_stock', 0);

  if (color && color.trim()) {
    query = query.eq('product_id', productIdOrSku.trim()).ilike('color', color.trim());
  } else {
    query = query.eq('sku', productIdOrSku.trim());
  }

  const { data, error } = await query;
  if (error || !Array.isArray(data)) return [];

  return data.map((row) => ({
    size: String(row.size),
    availableStock: Number(row.available_stock || 0),
  }));
}

/**
 * Submit an item size exchange request (no video upload required).
 */
export async function submitExchangeRequest(
  payload: CreateExchangePayload
): Promise<{ success: boolean; message: string }> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) throw new Error('Database client not available');

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Customer must be authenticated');

  const item = payload.items[0];
  const record = {
    order_id: payload.orderId,
    customer_id: user.id,
    request_type: 'EXCHANGE',
    status: 'PENDING',
    reason: payload.reason,
    requested_exchange_size: payload.requestedExchangeSize,
    customer_notes: payload.customerNotes || null,
    items: payload.items,
    product_id: item?.productId || null,
    original_sku: item?.sku || null,
    original_color: item?.selectedColor || null,
    original_size: item?.selectedSize || null,
    refund_amount: 0,
  };

  const { error } = await supabase.from('order_requests').insert(record);
  if (error) {
    throw new Error(error.message || 'Failed to submit exchange request');
  }

  return {
    success: true,
    message: `Size exchange request for Size ${payload.requestedExchangeSize} submitted for Admin review.`,
  };
}

/**
 * Upload mandatory unboxing video proof to Supabase Storage (`return-proofs` with `user-uploads` fallback)
 */
export async function uploadReturnUnboxingVideo(
  userId: string,
  orderId: string,
  file: File
): Promise<string> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) throw new Error('Database client not available');

  const fileExt = file.name.split('.').pop() || 'mp4';
  const cleanExt = fileExt.toLowerCase().replace(/[^a-z0-9]/g, '');
  const fileName = `${orderId}_unboxing_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${cleanExt}`;
  const filePath = `${userId}/unboxing/${fileName}`;

  const primary = await supabase.storage
    .from('return-proofs')
    .upload(filePath, file, { cacheControl: '3600', upsert: false });

  if (!primary.error && primary.data) {
    return `return-proofs/${primary.data.path}`;
  }

  // Fallback to user-uploads bucket if return-proofs bucket is not yet provisioned
  const fallbackPath = `${userId}/returns/${fileName}`;
  const fallback = await supabase.storage
    .from('user-uploads')
    .upload(fallbackPath, file, { cacheControl: '3600', upsert: false });

  if (fallback.error || !fallback.data) {
    throw new Error(fallback.error?.message || primary.error?.message || 'Failed to upload unboxing video');
  }

  return `user-uploads/${fallback.data.path}`;
}

/**
 * Upload return evidence photo to private Supabase Storage `user-uploads` bucket
 */
export async function uploadReturnEvidencePhoto(
  userId: string,
  orderId: string,
  file: File
): Promise<string> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) throw new Error('Database client not available');

  // Enforce customer UUID folder path matching Storage RLS policy
  const fileExt = file.name.split('.').pop() || 'jpg';
  const cleanExt = fileExt.toLowerCase().replace(/[^a-z0-9]/g, '');
  const fileName = `${orderId}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${cleanExt}`;
  const filePath = `${userId}/returns/${fileName}`;

  const { data, error } = await supabase.storage
    .from('user-uploads')
    .upload(filePath, file, {
      cacheControl: '3600',
      upsert: false,
    });

  if (error) {
    throw new Error(error.message || 'Failed to upload return photo');
  }

  return data.path;
}

/**
 * Subscribe to Supabase Realtime updates for an order and related events
 */
export function subscribeToOrderRealtime(
  orderId: string,
  onUpdate: () => void
): () => void {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) return () => {};

  const channelName = `realtime_order_${orderId}_${Date.now()}`;
  const channel = supabase
    .channel(channelName)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'orders',
        filter: `id=eq.${orderId}`,
      },
      () => {
        onUpdate();
      }
    )
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'order_status_history',
        filter: `order_id=eq.${orderId}`,
      },
      () => {
        onUpdate();
      }
    )
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'order_requests',
        filter: `order_id=eq.${orderId}`,
      },
      () => {
        onUpdate();
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}

/**
 * Reconcile live payment status with Razorpay API (via Edge Function)
 * Queries Razorpay's authoritative status and synchronizes PostgreSQL orders table.
 */
export async function reconcileOrderLivePayment(
  orderId: string
): Promise<{ success: boolean; paymentStatus: string; orderStatus: string; razorpayPaymentId?: string }> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) {
    return { success: false, paymentStatus: 'UNKNOWN', orderStatus: 'UNKNOWN' };
  }

  try {
    const { data, error } = await supabase.functions.invoke<{
      success: boolean;
      orderId: string;
      paymentStatus: string;
      orderStatus: string;
      razorpayPaymentId?: string;
    }>('verify-razorpay-payment', {
      body: {
        orderId,
        reconcileWithGateway: true,
        syncOnly: true,
      },
    });

    if (error) {
      console.warn('[order-service] Payment reconciliation edge function error:', error);
      return { success: false, paymentStatus: 'UNKNOWN', orderStatus: 'UNKNOWN' };
    }

    if (data && data.success) {
      // Synchronize local session storage cache if present
      if (typeof window !== 'undefined') {
        try {
          const raw = sessionStorage.getItem(`atelier_order_${orderId}`);
          if (raw) {
            const parsed = JSON.parse(raw);
            parsed.paymentStatus = data.paymentStatus;
            parsed.orderStatus = data.orderStatus;
            if (data.razorpayPaymentId) {
              parsed.razorpayPaymentId = data.razorpayPaymentId;
            }
            sessionStorage.setItem(`atelier_order_${orderId}`, JSON.stringify(parsed));
          }
        } catch {
          // Non-fatal
        }
      }

      return {
        success: true,
        paymentStatus: data.paymentStatus,
        orderStatus: data.orderStatus,
        razorpayPaymentId: data.razorpayPaymentId,
      };
    }
  } catch (err) {
    console.warn('[order-service] Payment reconciliation exception:', err);
  }

  return { success: false, paymentStatus: 'UNKNOWN', orderStatus: 'UNKNOWN' };
}
