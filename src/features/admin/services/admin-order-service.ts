// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Admin Sales Operations Service: Orders, Manual Dispatch & Tax Invoices
// ==============================================================================

import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { writeAuditLog } from './admin-audit-helper';
import {
  computeOrderDateBounds,
  type OrderDatePreset,
  type OrderDateSummaryKey,
} from '../utils/order-date-range';
import {
  buildPostgrestOrClause,
  isUuid,
  normalizePagination,
  tokenizeSearchTerms,
} from '../utils/admin-table-search';

export interface AdminOrderDateSummary {
  key: OrderDateSummaryKey;
  label: string;
  orderCount: number;
  paidOrderCount: number;
  grossOrderValue: number;
  collectedValue: number;
}

export type AdminOrderCustomerTypeFilter = 'ALL' | 'GUEST' | 'REGISTERED' | 'CLAIMED';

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

export interface AdminOrderItem {
  productId: string;
  productSlug?: string;
  name: string;
  sku: string;
  selectedSize: string;
  selectedColor?: string;
  colorHex?: string;
  price: number;
  originalPrice?: number;
  image: string;
  quantity: number;
  gstRate: number; // e.g. 0.05 or 0.12
  taxableAmount: number;
  gstAmount: number;
  lineTotal: number;
  grossLineTotalPaise?: number;
  couponDiscountPaise?: number;
  couponDiscountByUnitPaise?: number[];
  discountedLineTotalPaise?: number;
  couponSnapshot?: {
    code: string;
    type: 'PERCENTAGE' | 'FIXED_AMOUNT';
    value: number;
    eligibleSubtotalPaise: number;
    originalMerchandiseSubtotalPaise: number;
    appliedDiscountPaise: number;
    eligibleProductIds: string[];
    eligibleCategorySlugs: string[];
  } | null;
}

export interface AdminOrderAddress {
  id?: string;
  name: string;
  phone: string;
  addressLine1: string;
  addressLine2?: string;
  landmark?: string;
  city: string;
  state: string;
  stateCode?: string;
  pincode: string;
  country: string;
  addressType: 'HOME' | 'WORK' | 'OTHER';
}

export interface AdminOrderStatusHistory {
  id: string;
  orderId: string;
  status: string;
  title: string;
  description: string | null;
  location: string | null;
  createdBy: string | null;
  createdAt: string;
}

export interface AdminOrderRequestItem {
  id: string;
  requestNumber: string;
  orderId: string;
  customerId: string;
  requestType: 'CANCELLATION' | 'RETURN' | 'EXCHANGE';
  status: string;
  previousStatus: string | null;
  items: AdminOrderItem[];
  defectType: string | null;
  reason: string;
  customerNotes: string | null;
  hasUnboxingVideoConfirmed: boolean;
  videoVerificationStatus: 'PENDING' | 'VERIFIED' | 'REJECTED' | 'MISSING';
  videoReceivedAt: string | null;
  videoVerifiedAt: string | null;
  adminVideoNotes: string | null;
  adminNotes: string | null;
  adminReviewHistory: Array<{
    timestamp: string;
    actor_id?: string | null;
    from_status?: string | null;
    to_status: string;
    video_status?: string | null;
    note?: string;
  }>;
  requestedExchangeSize: string | null;
  replacementSku: string | null;
  replacementSize: string | null;
  replacementCourier: string | null;
  replacementTrackingNumber: string | null;
  replacementDispatchedAt: string | null;
  refundAmount: number;
  refundStatus: string;
  razorpayRefundId: string | null;
  refundError: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminPaymentAttemptItem {
  id: string;
  attemptNumber: number;
  razorpayOrderId: string | null;
  razorpayPaymentId: string | null;
  paymentMethod: string | null;
  amount: number;
  currency: string;
  status: string;
  failureReason: string | null;
  rawGatewayStatus: string | null;
  createdAt: string;
}

export interface AdminRefundTransactionItem {
  id: string;
  orderId: string;
  orderRequestId: string | null;
  parentRefundId: string | null;
  idempotencyKey: string;
  razorpayPaymentId: string;
  razorpayRefundId: string | null;
  amount: number;
  currency: string;
  status: 'REQUESTED' | 'PROCESSING' | 'SUCCESSFUL' | 'FAILED';
  failureReason: string | null;
  notes: string | null;
  initiatedBy: string | null;
  initiatedAt: string;
  completedAt: string | null;
}

export interface AdminOrderListItem {
  id: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  isGuestOrder?: boolean;
  claimedFromGuestAt?: string | null;
  customerPhone: string;
  customerCity: string;
  customerState: string;
  itemsCount: number;
  garmentPreviewNames: string[];
  garmentThumbnails: string[];
  subtotal: number;
  discountAmount: number;
  couponCode?: string;
  taxAmount: number;
  shippingFee: number;
  estimatedTotal: number;
  paymentStatus: 'PAID' | 'PENDING' | 'FAILED' | 'CANCELLED' | 'VERIFICATION_PENDING';
  orderStatus:
    | 'PENDING_PAYMENT'
    | 'ORDER_PLACED'
    | 'CONFIRMED'
    | 'PROCESSING'
    | 'ALLOCATED'
    | 'PACKED'
    | 'SHIPPED'
    | 'OUT_FOR_DELIVERY'
    | 'DELIVERED'
    | 'DELIVERY_FAILED'
    | 'CANCELLED'
    | 'RTO_INITIATED'
    | 'RTO_DELIVERED'
    | 'RETURN_INITIATED'
    | 'RETURNED';
  courierName?: string;
  trackingNumber?: string;
  dispatchedAt?: string;
  deliveredAt?: string;
  createdAt: string;
}

export interface AdminOrderDetail {
  id: string;
  orderNumber: string;
  customerId: string;
  brandId: string;
  items: AdminOrderItem[];
  deliveryAddress: AdminOrderAddress;
  subtotal: number;
  discountAmount: number;
  couponCode?: string;
  taxAmount: number;
  taxRate: number;
  shippingFee: number;
  estimatedTotal: number;
  razorpayOrderId: string;
  razorpayPaymentId?: string;
  razorpaySignature?: string;
  razorpayRefundId?: string;
  paymentStatus: string;
  orderStatus: string;
  checkoutSessionId: string;
  courierName?: string;
  trackingNumber?: string;
  trackingUrl?: string;
  estimatedDeliveryAt?: string;
  dispatchedAt?: string;
  deliveredAt?: string;
  cancellationReason?: string;
  cancellationRequestedAt?: string;
  cancelledAt?: string;
  cancelledBy?: string;
  refundStatus: string;
  refundAmount: number;
  refundNotes?: string;
  refundError?: string;
  statusHistory: AdminOrderStatusHistory[];
  orderRequests: AdminOrderRequestItem[];
  paymentAttempts: AdminPaymentAttemptItem[];
  refundTransactions: AdminRefundTransactionItem[];
  createdAt: string;
  updatedAt: string;
}

export interface AdminManualDispatchPayload {
  courierName: string;
  trackingNumber: string;
  trackingUrl?: string;
  estimatedDeliveryAt?: string;
  dispatchedAt?: string;
  note?: string;
}

export interface StatutoryTaxInvoiceData {
  invoiceNumber: string;
  invoiceDate: string;
  orderId: string;
  orderNumber: string;
  orderDate: string;
  placeOfSupply: string;
  placeOfSupplyStateCode: string;
  reverseCharge: 'No';
  seller: {
    legalName: string;
    tradeName: string;
    address: string;
    city: string;
    state: string;
    pincode: string;
    gstin: string;
    pan: string;
    cin: string;
    email: string;
    phone: string;
  };
  buyer: {
    name: string;
    phone: string;
    addressLine1: string;
    addressLine2?: string;
    city: string;
    state: string;
    pincode: string;
    gstin?: string;
    stateCode: string;
  };
  items: Array<{
    serialNo: number;
    description: string;
    sku: string;
    size: string;
    hsnCode: string; // 6204 for women's apparel
    quantity: number;
    unitPrice: number;
    taxableValue: number;
    gstRate: number;
    cgstRate?: number;
    cgstAmount?: number;
    sgstRate?: number;
    sgstAmount?: number;
    igstRate?: number;
    igstAmount?: number;
    totalAmount: number;
  }>;
  subtotal: number;
  discountAmount?: number;
  couponCode?: string;
  totalTax: number;
  shippingFee: number;
  grandTotal: number;
  grandTotalInWords: string;
  isIntraState: boolean;
  paymentDetails: {
    paymentStatus: string;
    paymentMethod: string;
    transactionReference: string;
  };
}

// ------------------------------------------------------------------------------
// Allowed Order Status Transitions (State Machine)
// ------------------------------------------------------------------------------

export const ALLOWED_STATUS_TRANSITIONS: Record<string, string[]> = {
  PENDING_PAYMENT: ['CONFIRMED', 'CANCELLED'],
  ORDER_PLACED: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['PROCESSING', 'CANCELLED'],
  PROCESSING: ['PACKED', 'CANCELLED'],
  PACKED: ['SHIPPED', 'CANCELLED'],
  SHIPPED: ['OUT_FOR_DELIVERY', 'DELIVERY_FAILED'],
  OUT_FOR_DELIVERY: ['DELIVERED', 'DELIVERY_FAILED'],
  DELIVERY_FAILED: ['OUT_FOR_DELIVERY', 'RTO_INITIATED'],
  RTO_INITIATED: ['RTO_DELIVERED'],
  DELIVERED: [],
  CANCELLED: [],
  RTO_DELIVERED: [],
  RETURN_INITIATED: [],
  RETURNED: [],
};

// ------------------------------------------------------------------------------
// Helpers
// ------------------------------------------------------------------------------

function mapRowToAdminOrderItem(raw: Record<string, unknown>): AdminOrderItem {
  const price = Number(raw.price || 0);
  const quantity = Math.max(1, Number(raw.quantity || 1));
  const gstRate = raw.gstRate != null ? Number(raw.gstRate) : 0.12;
  const lineTotal =
    raw.lineTotal != null && Number(raw.lineTotal) > 0
      ? Number(raw.lineTotal)
      : Number((price * quantity).toFixed(2));
  const taxableAmount =
    raw.taxableAmount != null && Number(raw.taxableAmount) > 0
      ? Number(raw.taxableAmount)
      : Number((lineTotal / (1 + gstRate)).toFixed(2));
  const gstAmount =
    raw.gstAmount != null
      ? Number(raw.gstAmount)
      : Number((lineTotal - taxableAmount).toFixed(2));

  return {
    productId: String(raw.productId || ''),
    productSlug: raw.productSlug ? String(raw.productSlug) : undefined,
    name: String(raw.name || 'Handcrafted Luxury Garment'),
    sku: String(raw.sku || 'ATL-SKU'),
    selectedSize: String(raw.selectedSize || 'Free Size'),
    selectedColor: raw.selectedColor ? String(raw.selectedColor) : undefined,
    colorHex: raw.colorHex ? String(raw.colorHex) : undefined,
    price,
    originalPrice: raw.originalPrice ? Number(raw.originalPrice) : undefined,
    image: String(raw.image || '/images/products/placeholder.jpg'),
    quantity,
    gstRate,
    taxableAmount,
    gstAmount,
    lineTotal,
    grossLineTotalPaise: Number.isSafeInteger(Number(raw.grossLineTotalPaise))
      ? Number(raw.grossLineTotalPaise)
      : undefined,
    couponDiscountPaise: Number.isSafeInteger(Number(raw.couponDiscountPaise))
      ? Number(raw.couponDiscountPaise)
      : undefined,
    couponDiscountByUnitPaise: Array.isArray(raw.couponDiscountByUnitPaise)
      ? raw.couponDiscountByUnitPaise.map(Number)
      : undefined,
    discountedLineTotalPaise: Number.isSafeInteger(Number(raw.discountedLineTotalPaise))
      ? Number(raw.discountedLineTotalPaise)
      : undefined,
    couponSnapshot:
      raw.couponSnapshot && typeof raw.couponSnapshot === 'object'
        ? (raw.couponSnapshot as AdminOrderItem['couponSnapshot'])
        : null,
  };
}

function mapRowToAdminAddress(raw: Record<string, unknown>): AdminOrderAddress {
  return {
    id: raw.id ? String(raw.id) : undefined,
    name: String(raw.name || raw.recipient_name || 'Valued Client'),
    phone: String(raw.phone || raw.phoneNumber || raw.phone_number || ''),
    addressLine1: String(raw.addressLine1 || raw.address_line1 || 'Address on file'),
    addressLine2: raw.addressLine2 ? String(raw.addressLine2) : (raw.address_line2 ? String(raw.address_line2) : undefined),
    landmark: raw.landmark ? String(raw.landmark) : undefined,
    city: String(raw.city || 'Mumbai'),
    state: String(raw.state || 'Maharashtra'),
    stateCode: raw.stateCode ? String(raw.stateCode) : undefined,
    pincode: String(raw.pincode || raw.postal_code || raw.postalCode || '400001'),
    country: 'India',
    addressType: (raw.addressType || raw.address_type || 'HOME') as 'HOME' | 'WORK' | 'OTHER',
  };
}

function getStatusTitle(status: string): string {
  switch (status) {
    case 'PENDING_PAYMENT':
      return 'Awaiting Payment Verification';
    case 'ORDER_PLACED':
      return 'Order Placed';
    case 'CONFIRMED':
      return 'Payment Verified & Order Confirmed';
    case 'PROCESSING':
      return 'Processing Order & Quality Prep';
    case 'ALLOCATED':
      return 'Allocated to Warehouse';
    case 'PACKED':
      return 'Inspected & Packaged in Luxury Box';
    case 'SHIPPED':
      return 'Dispatched via Premium Courier';
    case 'OUT_FOR_DELIVERY':
      return 'Courier Out for Doorstep Delivery';
    case 'DELIVERED':
      return 'Delivered to Customer Doorstep';
    case 'DELIVERY_FAILED':
      return 'Delivery Attempt Failed';
    case 'CANCELLED':
      return 'Order Cancelled';
    case 'RTO_INITIATED':
      return 'Return to Origin (RTO) Initiated';
    case 'RTO_DELIVERED':
      return 'RTO Parcel Returned to Elavin Central Warehouse';
    case 'RETURN_INITIATED':
      return '7-Day Luxury Return Requested';
    case 'RETURNED':
      return 'QC Inspection Passed & Return Settled';
    default:
      return `Status Updated: ${status.replace(/_/g, ' ')}`;
  }
}

// ------------------------------------------------------------------------------
// Service API Implementations
// ------------------------------------------------------------------------------

export async function fetchAdminOrderDateSummaries(): Promise<
  Record<OrderDateSummaryKey, AdminOrderDateSummary>
> {
  const supabase = getClient();
  const keys: OrderDateSummaryKey[] = ['TODAY', 'YESTERDAY', 'THIS_WEEK', 'THIS_MONTH'];
  const now = new Date();

  const entries = await Promise.all(
    keys.map(async (key): Promise<[OrderDateSummaryKey, AdminOrderDateSummary]> => {
      const bounds = computeOrderDateBounds(key, { now });
      if (!bounds) {
        return [
          key,
          { key, label: '', orderCount: 0, paidOrderCount: 0, grossOrderValue: 0, collectedValue: 0 },
        ];
      }

      const { data, error } = await supabase
        .from('orders')
        .select('estimated_total, payment_status')
        .gte('created_at', bounds.startUtc)
        .lt('created_at', bounds.endUtc);

      if (error) {
        console.error(`[AdminOrderService] fetchAdminOrderDateSummaries (${key}) error:`, error);
        return [
          key,
          {
            key,
            label: bounds.label,
            orderCount: 0,
            paidOrderCount: 0,
            grossOrderValue: 0,
            collectedValue: 0,
          },
        ];
      }

      const rows = (data || []) as Array<{ estimated_total?: number | string | null; payment_status?: string | null }>;
      let orderCount = 0;
      let paidOrderCount = 0;
      let grossOrderValue = 0;
      let collectedValue = 0;

      for (const r of rows) {
        const amt = Number(r.estimated_total) || 0;
        orderCount += 1;
        grossOrderValue += amt;
        if (r.payment_status === 'PAID') {
          paidOrderCount += 1;
          collectedValue += amt;
        }
      }

      return [
        key,
        {
          key,
          label: bounds.label,
          orderCount,
          paidOrderCount,
          grossOrderValue: Number(grossOrderValue.toFixed(2)),
          collectedValue: Number(collectedValue.toFixed(2)),
        },
      ];
    })
  );

  return Object.fromEntries(entries) as Record<OrderDateSummaryKey, AdminOrderDateSummary>;
}

export const ADMIN_ORDER_STATUS_FILTERS = [
  { value: 'ALL', label: 'All Orders' },
  { value: 'CONFIRMED', label: 'Confirmed' },
  { value: 'PROCESSING', label: 'Processing' },
  { value: 'PACKED', label: 'Packed' },
  { value: 'SHIPPED', label: 'Shipped' },
  { value: 'OUT_FOR_DELIVERY', label: 'Out for Delivery' },
  { value: 'DELIVERED', label: 'Delivered' },
  { value: 'CANCELLED', label: 'Cancelled' },
  { value: 'DELIVERY_FAILED', label: 'Delivery Failed' },
] as const;

export const ADMIN_LEGACY_ORDER_STATUS_FILTERS = [
  { value: 'PENDING_PAYMENT', label: 'Pending Payment' },
  { value: 'ORDER_PLACED', label: 'Order Placed' },
  { value: 'ALLOCATED', label: 'Allocated' },
  { value: 'RTO_INITIATED', label: 'RTO Initiated' },
  { value: 'RTO_DELIVERED', label: 'RTO Delivered' },
] as const;

export async function fetchAdminOrders(filters: {
  search?: string;
  status?: string;
  paymentStatus?: string;
  customerType?: AdminOrderCustomerTypeFilter;
  datePreset?: OrderDatePreset;
  startDate?: string;
  endDate?: string;
  page?: number;
  pageSize?: number;
} = {}): Promise<{
  orders: AdminOrderListItem[];
  totalCount: number;
  kpis: {
    totalOrders: number;
    awaitingDispatch: number;
    inTransit: number;
    delivered: number;
  };
  statusCounts: Record<string, number>;
}> {
  const supabase = getClient();
  const page = Math.max(1, filters.page || 1);
  const pageSize = Math.max(1, filters.pageSize || 20);
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = supabase
    .from('orders')
    .select('*', { count: 'exact' })
    .is('archived_at', null)
    .order('created_at', { ascending: false });

  if (filters.status && filters.status !== 'ALL') {
    query = query.eq('order_status', filters.status);
  }

  if (filters.paymentStatus && filters.paymentStatus !== 'ALL') {
    query = query.eq('payment_status', filters.paymentStatus);
  }

  if (filters.customerType && filters.customerType !== 'ALL') {
    if (filters.customerType === 'GUEST') {
      query = query.eq('is_guest_order', true).is('claimed_from_guest_at', null);
    } else if (filters.customerType === 'CLAIMED') {
      query = query.not('claimed_from_guest_at', 'is', null);
    } else if (filters.customerType === 'REGISTERED') {
      query = query.eq('is_guest_order', false);
    }
  }

  if (filters.datePreset && filters.datePreset !== 'ALL') {
    const bounds = computeOrderDateBounds(filters.datePreset, {
      startDate: filters.startDate,
      endDate: filters.endDate,
    });
    if (bounds) {
      // Strictly filter by order creation timestamp (`created_at`), never `updated_at`.
      query = query.gte('created_at', bounds.startUtc).lt('created_at', bounds.endUtc);
    }
  }

  if (filters.search && filters.search.trim() !== '') {
    const tokens = tokenizeSearchTerms(filters.search);
    const textFields = [
      'order_number',
      'guest_contact_email',
      'guest_contact_phone',
      'razorpay_order_id',
      'razorpay_payment_id',
      'checkout_session_id',
      'courier_name',
      'tracking_number',
      'order_status',
      'payment_status',
      'delivery_address->>name',
      'delivery_address->>phone',
      'delivery_address->>city',
      'delivery_address->>state',
      'delivery_address->>pincode',
    ];
    for (const token of tokens) {
      if (isUuid(token)) {
        query = query.or(`id.eq.${token},${buildPostgrestOrClause(textFields, token)}`);
      } else if (/^\d+(\.\d+)?$/.test(token)) {
        query = query.or(`estimated_total.eq.${token},${buildPostgrestOrClause(textFields, token)}`);
      } else {
        const clause = buildPostgrestOrClause(textFields, token);
        if (clause) query = query.or(clause);
      }
    }
  }

  query = query.order('id', { ascending: false });

  const { data, count, error } = await query.range(from, to);

  const orderPagination = normalizePagination(page, pageSize, count || 0, 100);
  void orderPagination;

  if (error) {
    console.error('[AdminOrderService] fetchAdminOrders error:', error);
    throw new Error(`Failed to load sales orders: ${error.message}`);
  }

  const rawOrders = data || [];

  const orders: AdminOrderListItem[] = rawOrders.map((row: any) => {
    const rawItems = (Array.isArray(row.items) ? row.items : []) as Record<string, unknown>[];
    const items = rawItems.map(mapRowToAdminOrderItem);
    const address = mapRowToAdminAddress(row.delivery_address || {});

    const rawOrderNumber = (row as unknown as Record<string, unknown>).order_number;
    const orderNumber =
      typeof rawOrderNumber === 'string' && rawOrderNumber.trim()
        ? rawOrderNumber.trim()
        : `ORD-${row.id.slice(0, 8).toUpperCase()}`;

    return {
      id: row.id,
      orderNumber,
      customerId: row.customer_id || 'guest',
      customerName: address.name,
      isGuestOrder: Boolean((row as unknown as Record<string, unknown>).is_guest_order),
      claimedFromGuestAt: (row as unknown as Record<string, unknown>).claimed_from_guest_at
        ? String((row as unknown as Record<string, unknown>).claimed_from_guest_at)
        : null,
      customerPhone: address.phone,
      customerCity: address.city,
      customerState: address.state,
      itemsCount: items.reduce((acc, it) => acc + it.quantity, 0),
      garmentPreviewNames: items.map((it) => it.name).slice(0, 2),
      garmentThumbnails: items.map((it) => it.image).filter(Boolean).slice(0, 3),
      subtotal: Number(row.subtotal) || 0,
      discountAmount: Number(row.discount_amount) || 0,
      couponCode: row.coupon_code || undefined,
      taxAmount: Number(row.tax_amount) || 0,
      shippingFee: Number(row.shipping_fee) || 0,
      estimatedTotal: Number(row.estimated_total) || 0,
      paymentStatus: row.payment_status || 'PENDING',
      orderStatus: row.order_status || 'PENDING_PAYMENT',
      courierName: row.courier_name,
      trackingNumber: row.tracking_number,
      dispatchedAt: row.dispatched_at,
      deliveredAt: row.delivered_at,
      createdAt: row.created_at,
    };
  });

  // Calculate authoritative KPIs and per-status counts (excluding archived orders)
  const { data: allStatuses } = await supabase
    .from('orders')
    .select('order_status, payment_status')
    .is('archived_at', null);

  const statusRows = allStatuses || [];
  const totalOrders = statusRows.length;
  let awaitingDispatch = 0;
  let inTransit = 0;
  let delivered = 0;
  const statusCounts: Record<string, number> = { ALL: totalOrders };

  for (const s of statusRows) {
    const statusKey = String(s.order_status || '').trim().toUpperCase();
    if (statusKey) {
      statusCounts[statusKey] = (statusCounts[statusKey] || 0) + 1;
    }

    if (
      statusKey === 'ORDER_PLACED' ||
      statusKey === 'CONFIRMED' ||
      statusKey === 'PROCESSING' ||
      statusKey === 'ALLOCATED' ||
      statusKey === 'PACKED'
    ) {
      awaitingDispatch++;
    } else if (
      statusKey === 'SHIPPED' ||
      statusKey === 'OUT_FOR_DELIVERY' ||
      statusKey === 'DELIVERY_FAILED'
    ) {
      inTransit++;
    } else if (statusKey === 'DELIVERED') {
      delivered++;
    }
  }

  return {
    orders,
    totalCount: count ?? orders.length,
    kpis: {
      totalOrders,
      awaitingDispatch,
      inTransit,
      delivered,
    },
    statusCounts,
  };
}

export async function fetchAdminOrderById(orderId: string): Promise<AdminOrderDetail | null> {
  const supabase = getClient();

  const { data: row, error } = await supabase
    .from('orders')
    .select('*')
    .eq('id', orderId)
    .maybeSingle();

  if (error || !row) {
    console.warn('[AdminOrderService] Order not found:', orderId, error);
    return null;
  }

  const rawItems = (Array.isArray(row.items) ? row.items : []) as Record<string, unknown>[];
  const items = rawItems.map(mapRowToAdminOrderItem);
  const deliveryAddress = mapRowToAdminAddress(row.delivery_address || {});

  // Fetch status history
  const { data: historyRows } = await supabase
    .from('order_status_history')
    .select('*')
    .eq('order_id', row.id)
    .order('created_at', { ascending: true });

  const statusHistory: AdminOrderStatusHistory[] = (historyRows || []).map((h: any) => ({
    id: h.id,
    orderId: h.order_id,
    status: h.status,
    title: h.title,
    description: h.description,
    location: h.location,
    createdBy: h.created_by,
    createdAt: h.created_at,
  }));

  // Fetch consolidated post-purchase requests for this order
  const { data: requestRows } = await supabase
    .from('order_requests')
    .select('*')
    .eq('order_id', row.id)
    .order('created_at', { ascending: false });

  const orderRequests: AdminOrderRequestItem[] = (requestRows || []).map((r: any) => ({
    id: String(r.id),
    requestNumber: r.request_number
      ? String(r.request_number)
      : `REQ-${String(r.id).slice(0, 8).toUpperCase()}`,
    orderId: String(r.order_id),
    customerId: String(r.customer_id),
    requestType: r.request_type as AdminOrderRequestItem['requestType'],
    status: String(r.status),
    previousStatus: r.previous_status ? String(r.previous_status) : null,
    items: (Array.isArray(r.items) ? r.items : []).map(mapRowToAdminOrderItem),
    defectType: r.defect_type ? String(r.defect_type) : null,
    reason: String(r.reason || ''),
    customerNotes: r.customer_notes ? String(r.customer_notes) : null,
    hasUnboxingVideoConfirmed: Boolean(r.has_unboxing_video_confirmed),
    videoVerificationStatus: (r.video_verification_status || 'PENDING') as AdminOrderRequestItem['videoVerificationStatus'],
    videoReceivedAt: r.video_received_at ? String(r.video_received_at) : null,
    videoVerifiedAt: r.video_verified_at ? String(r.video_verified_at) : null,
    adminVideoNotes: r.admin_video_notes ? String(r.admin_video_notes) : null,
    adminNotes: r.admin_notes ? String(r.admin_notes) : null,
    adminReviewHistory: Array.isArray(r.admin_review_history) ? r.admin_review_history : [],
    requestedExchangeSize: r.requested_exchange_size ? String(r.requested_exchange_size) : null,
    replacementSku: r.replacement_sku ? String(r.replacement_sku) : null,
    replacementSize: r.replacement_size ? String(r.replacement_size) : null,
    replacementCourier: r.replacement_courier ? String(r.replacement_courier) : null,
    replacementTrackingNumber: r.replacement_tracking_number
      ? String(r.replacement_tracking_number)
      : null,
    replacementDispatchedAt: r.replacement_dispatched_at
      ? String(r.replacement_dispatched_at)
      : null,
    refundAmount: Number(r.refund_amount || 0),
    refundStatus: String(r.refund_status || 'NONE'),
    razorpayRefundId: r.razorpay_refund_id ? String(r.razorpay_refund_id) : null,
    refundError: r.refund_error ? String(r.refund_error) : null,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  }));

  // Fetch payment attempts via checkout_session_uuid (non-fatal)
  let paymentAttempts: AdminPaymentAttemptItem[] = [];
  if (row.checkout_session_uuid) {
    try {
      const { data: attemptRows } = await supabase
        .from('payment_attempts')
        .select('*')
        .eq('checkout_session_id', row.checkout_session_uuid)
        .order('attempt_number', { ascending: false });
      paymentAttempts = (attemptRows || []).map((a: any) => ({
        id: String(a.id),
        attemptNumber: Number(a.attempt_number || 1),
        razorpayOrderId: a.razorpay_order_id ? String(a.razorpay_order_id) : null,
        razorpayPaymentId: a.razorpay_payment_id ? String(a.razorpay_payment_id) : null,
        paymentMethod: a.payment_method ? String(a.payment_method) : null,
        amount: Number(a.amount || 0),
        currency: String(a.currency || 'INR'),
        status: String(a.status || 'CREATED'),
        failureReason: a.failure_reason ? String(a.failure_reason) : null,
        rawGatewayStatus: a.raw_gateway_status ? String(a.raw_gateway_status) : null,
        createdAt: String(a.created_at),
      }));
    } catch {
      // Non-fatal
    }
  }

  // Fetch refund transactions (non-fatal if migration not yet applied)
  let refundTransactions: AdminRefundTransactionItem[] = [];
  try {
    const { data: refundRows } = await supabase
      .from('refund_transactions')
      .select('*')
      .eq('order_id', row.id)
      .order('created_at', { ascending: false });
    refundTransactions = (refundRows || []).map((tx: any) => ({
      id: String(tx.id),
      orderId: String(tx.order_id),
      orderRequestId: tx.order_request_id ? String(tx.order_request_id) : null,
      parentRefundId: tx.parent_refund_id ? String(tx.parent_refund_id) : null,
      idempotencyKey: String(tx.idempotency_key),
      razorpayPaymentId: String(tx.razorpay_payment_id),
      razorpayRefundId: tx.razorpay_refund_id ? String(tx.razorpay_refund_id) : null,
      amount: Number(tx.amount || 0),
      currency: String(tx.currency || 'INR'),
      status: String(tx.status) as AdminRefundTransactionItem['status'],
      failureReason: tx.failure_reason ? String(tx.failure_reason) : null,
      notes: tx.notes ? String(tx.notes) : null,
      initiatedBy: tx.initiated_by ? String(tx.initiated_by) : null,
      initiatedAt: String(tx.initiated_at || tx.created_at),
      completedAt: tx.completed_at ? String(tx.completed_at) : null,
    }));
  } catch {
    // Non-fatal
  }

  const rawOrderNumber = (row as unknown as Record<string, unknown>).order_number;
  const orderNumber =
    typeof rawOrderNumber === 'string' && rawOrderNumber.trim()
      ? rawOrderNumber.trim()
      : `ORD-${row.id.slice(0, 8).toUpperCase()}`;

  return {
    id: row.id,
    orderNumber,
    customerId: row.customer_id || 'guest',
    brandId: row.brand_id || 'elavin-fashion-hub',
    items,
    deliveryAddress,
    subtotal: Number(row.subtotal) || 0,
    discountAmount: Number(row.discount_amount) || 0,
    couponCode: row.coupon_code || undefined,
    taxAmount: Number(row.tax_amount) || 0,
    taxRate: Number(row.tax_rate) || 0.12,
    shippingFee: Number(row.shipping_fee) || 0,
    estimatedTotal: Number(row.estimated_total) || 0,
    razorpayOrderId: row.razorpay_order_id,
    razorpayPaymentId: row.razorpay_payment_id,
    razorpaySignature: row.razorpay_signature,
    razorpayRefundId: row.razorpay_refund_id,
    paymentStatus: row.payment_status || 'PENDING',
    orderStatus: row.order_status || 'PENDING_PAYMENT',
    checkoutSessionId: row.checkout_session_id || '',
    courierName: row.courier_name,
    trackingNumber: row.tracking_number,
    trackingUrl: row.tracking_url,
    estimatedDeliveryAt: row.estimated_delivery_at,
    dispatchedAt: row.dispatched_at,
    deliveredAt: row.delivered_at,
    cancellationReason: row.cancellation_reason,
    cancellationRequestedAt: row.cancellation_requested_at,
    cancelledAt: row.cancelled_at,
    cancelledBy: row.cancelled_by,
    refundStatus: row.refund_status || 'NONE',
    refundAmount: Number(row.refund_amount) || 0,
    refundNotes: row.refund_notes,
    refundError: row.refund_error || undefined,
    statusHistory,
    orderRequests,
    paymentAttempts,
    refundTransactions,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/**
 * Cancel an order atomically prior to dispatch with a mandatory audit reason,
 * restoring inventory and notifying the customer. Refunds for PAID orders are
 * queued as separate review/execution records rather than auto-completed.
 */
export async function cancelAdminOrderWithReason(
  orderId: string,
  reason: string
): Promise<{ success: boolean; refundQueued: boolean; reason: string }> {
  const cleanReason = reason.trim();
  if (cleanReason.length < 5) {
    throw new Error('Please enter a descriptive cancellation reason (at least 5 characters).');
  }

  const supabase = getClient();
  const { data: userRes } = await supabase.auth.getUser();
  const staffUserId = userRes?.user?.id || null;

  const { data, error } = await supabase.rpc('cancel_order_admin_atomic', {
    p_order_id: orderId,
    p_reason: cleanReason,
    p_actor_id: staffUserId,
  });

  if (error) {
    console.error('[AdminOrderService] cancelAdminOrderWithReason error:', error);
    throw new Error(error.message || 'Failed to cancel order atomically.');
  }

  const result = (data || {}) as Record<string, unknown>;
  return {
    success: true,
    refundQueued: Boolean(result.refundQueued),
    reason: cleanReason,
  };
}

/**
 * Record manual WhatsApp unboxing video receipt / verification for a Defect Return request.
 */
export async function recordDefectReturnVideoAction(params: {
  requestId: string;
  orderId: string;
  action: 'VIDEO_RECEIVED' | 'VERIFY_VIDEO' | 'REJECT_VIDEO';
  note?: string;
}): Promise<void> {
  const supabase = getClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const nowIso = new Date().toISOString();

  const updatePayload: Record<string, unknown> = {
    reviewed_by: user?.id || null,
    reviewed_at: nowIso,
    admin_video_notes: params.note?.trim() || null,
    updated_at: nowIso,
  };

  let historyTitle = 'Unboxing Video Updated';
  if (params.action === 'VIDEO_RECEIVED') {
    updatePayload.status = 'VIDEO_RECEIVED';
    updatePayload.video_received_at = nowIso;
    updatePayload.video_verification_status = 'PENDING';
    historyTitle = 'Unboxing Video Received via WhatsApp';
  } else if (params.action === 'VERIFY_VIDEO') {
    updatePayload.status = 'UNDER_REVIEW';
    updatePayload.video_verification_status = 'VERIFIED';
    updatePayload.video_verified_by = user?.id || null;
    updatePayload.video_verified_at = nowIso;
    historyTitle = 'Unboxing Video Proof Verified';
  } else {
    updatePayload.status = 'REJECTED';
    updatePayload.video_verification_status = 'REJECTED';
    updatePayload.admin_notes = params.note?.trim() || 'Unboxing video proof rejected.';
    historyTitle = 'Unboxing Video Proof Rejected';
  }

  const { error } = await supabase
    .from('order_requests')
    .update(updatePayload)
    .eq('id', params.requestId)
    .eq('order_id', params.orderId);

  if (error) {
    throw new Error(error.message || 'Failed to update defect return video verification.');
  }

  await supabase.from('order_status_history').insert({
    order_id: params.orderId,
    status: String(updatePayload.status),
    title: historyTitle,
    description: params.note?.trim() || historyTitle,
    created_by: user?.id || null,
  });

  await writeAuditLog(supabase, `DEFECT_RETURN_${params.action}`, 'order_requests', params.requestId, {
    orderId: params.orderId,
    note: params.note?.trim() || null,
  });
}

/**
 * Approve or reject a Defect Return request (requires video_verification_status = VERIFIED for approval).
 */
export async function reviewDefectReturnAction(params: {
  requestId: string;
  orderId: string;
  decision: 'APPROVE' | 'REJECT';
  note?: string;
}): Promise<void> {
  const supabase = getClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const nowIso = new Date().toISOString();

  const { data: reqRow, error: fetchErr } = await supabase
    .from('order_requests')
    .select('id, video_verification_status, status')
    .eq('id', params.requestId)
    .eq('order_id', params.orderId)
    .single();

  if (fetchErr || !reqRow) {
    throw new Error('Defect return request not found.');
  }

  if (params.decision === 'APPROVE' && reqRow.video_verification_status !== 'VERIFIED') {
    throw new Error('Unboxing video proof must be verified before approving a defect return.');
  }

  const nextStatus = params.decision === 'APPROVE' ? 'APPROVED' : 'REJECTED';
  const { error } = await supabase
    .from('order_requests')
    .update({
      status: nextStatus,
      refund_status: params.decision === 'APPROVE' ? 'APPROVED' : 'REJECTED',
      admin_notes: params.note?.trim() || null,
      reviewed_by: user?.id || null,
      reviewed_at: nowIso,
      updated_at: nowIso,
    })
    .eq('id', params.requestId);

  if (error) {
    throw new Error(error.message || 'Failed to update defect return decision.');
  }

  await supabase.from('order_status_history').insert({
    order_id: params.orderId,
    status: nextStatus,
    title:
      params.decision === 'APPROVE'
        ? 'Defect Return Approved (Ready for Refund)'
        : 'Defect Return Rejected',
    description: params.note?.trim() || `Admin ${params.decision.toLowerCase()}ed defect return.`,
    created_by: user?.id || null,
  });

  await writeAuditLog(
    supabase,
    params.decision === 'APPROVE' ? 'DEFECT_RETURN_APPROVED' : 'DEFECT_RETURN_REJECTED',
    'order_requests',
    params.requestId,
    { orderId: params.orderId, note: params.note?.trim() || null }
  );
}

/**
 * Approve or reject a pre-dispatch Cancellation request.
 * Approval delegates to cancel_order_admin_atomic (preserving inventory & pre-dispatch guard).
 */
export async function reviewCancellationRequestAction(params: {
  requestId: string;
  orderId: string;
  decision: 'APPROVE' | 'REJECT';
  note?: string;
}): Promise<void> {
  const supabase = getClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const nowIso = new Date().toISOString();

  if (params.decision === 'APPROVE') {
    await cancelAdminOrderWithReason(
      params.orderId,
      params.note?.trim() || 'Customer cancellation request approved by administrator.'
    );
    await supabase
      .from('order_requests')
      .update({
        status: 'APPROVED',
        refund_status: 'REQUESTED',
        admin_notes: params.note?.trim() || 'Cancellation approved.',
        reviewed_by: user?.id || null,
        reviewed_at: nowIso,
        updated_at: nowIso,
      })
      .eq('id', params.requestId);
    return;
  }

  const { error } = await supabase
    .from('order_requests')
    .update({
      status: 'REJECTED',
      admin_notes: params.note?.trim() || 'Cancellation request rejected.',
      reviewed_by: user?.id || null,
      reviewed_at: nowIso,
      updated_at: nowIso,
    })
    .eq('id', params.requestId);

  if (error) {
    throw new Error(error.message || 'Failed to reject cancellation request.');
  }

  await supabase.from('order_status_history').insert({
    order_id: params.orderId,
    status: 'CANCELLATION_REJECTED',
    title: 'Cancellation Request Rejected',
    description: params.note?.trim() || 'Cancellation request rejected by administrator.',
    created_by: user?.id || null,
  });

  await writeAuditLog(supabase, 'CANCELLATION_REQUEST_REJECTED', 'order_requests', params.requestId, {
    orderId: params.orderId,
    note: params.note?.trim() || null,
  });
}

/**
 * Transition order status according to strict state machine and record audit history
 */
export async function updateAdminOrderStatus(
  orderId: string,
  payload: {
    newStatus: string;
    note?: string;
    location?: string;
  }
): Promise<{ success: boolean; newStatus: string }> {
  const supabase = getClient();

  // 1. Fetch current status & payment state
  const { data: current, error: fetchErr } = await supabase
    .from('orders')
    .select('id, order_status, payment_status, razorpay_order_id')
    .eq('id', orderId)
    .single();

  if (fetchErr || !current) {
    throw new Error('Order not found.');
  }

  const isCod = String(current.razorpay_order_id || '').toUpperCase().startsWith('COD_');
  if (
    ['ALLOCATED', 'PACKED', 'SHIPPED', 'OUT_FOR_DELIVERY'].includes(payload.newStatus) &&
    !isCod &&
    String(current.payment_status || '').toUpperCase() !== 'PAID'
  ) {
    throw new Error(
      `Cannot transition order to "${payload.newStatus}" while payment status is "${current.payment_status}". Confirmed payment capture is required.`
    );
  }

  const currentStatus = current.order_status;
  const allowed = ALLOWED_STATUS_TRANSITIONS[currentStatus] || [];

  if (!allowed.includes(payload.newStatus)) {
    throw new Error(
      `Invalid state transition: Cannot change order from "${currentStatus}" to "${payload.newStatus}". Allowed transitions: ${allowed.join(', ') || 'None (Terminal state)'}`
    );
  }

  // Automatic GST Tax Invoice issuance at PACKED -> SHIPPED (CGST Sec 31)
  if (payload.newStatus === 'SHIPPED') {
    const { fetchIssuedInvoiceByOrderId, issueOrderInvoiceAdmin } = await import(
      '@/features/invoices'
    );
    const existingInvoice = await fetchIssuedInvoiceByOrderId(orderId);
    if (!existingInvoice) {
      try {
        await issueOrderInvoiceAdmin(orderId);
      } catch (invErr) {
        const msg =
          invErr instanceof Error
            ? invErr.message
            : 'Unable to issue GST Tax Invoice prior to dispatch.';
        throw new Error(
          `Transition to SHIPPED halted — automatic GST Tax Invoice could not be issued: ${msg}`
        );
      }
    }
  }

  const { data: userRes } = await supabase.auth.getUser();
  const staffUserId = userRes?.user?.id || null;
  const staffEmail = userRes?.user?.email || null;

  const updateFields: Record<string, unknown> = {
    order_status: payload.newStatus,
    updated_at: new Date().toISOString(),
  };

  if (payload.newStatus === 'DELIVERED') {
    updateFields.delivered_at = new Date().toISOString();
  }

  // 2. Atomic optimistic-lock update on authoritative current status (prevents stale/concurrent overwrites)
  let { data: updatedRow, error: updateErr } = await supabase
    .from('orders')
    .update(updateFields)
    .eq('id', orderId)
    .eq('order_status', currentStatus)
    .select('id, order_status')
    .maybeSingle();

  if (updateErr && (updateErr.code === '42703' || updateErr.message?.includes('does not exist'))) {
    // Retry with core deployed columns only
    const coreUpdate = await supabase
      .from('orders')
      .update({
        order_status: payload.newStatus,
        updated_at: new Date().toISOString(),
      })
      .eq('id', orderId)
      .eq('order_status', currentStatus)
      .select('id, order_status')
      .maybeSingle();
    updatedRow = coreUpdate.data;
    updateErr = coreUpdate.error;
  }

  if (updateErr) {
    console.error('[AdminOrderService] update order error:', updateErr);
    throw new Error(`Failed to update order status: ${updateErr.message}`);
  }

  if (!updatedRow) {
    throw new Error(
      `Order status was changed by another session while you were viewing it (expected "${currentStatus}"). Please refresh and try again.`
    );
  }

  // 3. Insert status history entry (catch non-fatal if table not yet deployed)
  try {
    const title = getStatusTitle(payload.newStatus);
    await supabase.from('order_status_history').insert([
      {
        order_id: orderId,
        status: payload.newStatus,
        title,
        description: payload.note || null,
        location: payload.location || 'Elavin Fulfillment Center, Mumbai',
        created_by: staffUserId,
      },
    ]);
  } catch (histErr) {
    console.warn('[AdminOrderService] order_status_history insert omitted:', histErr);
  }

  // 4. Write audit log
  await writeAuditLog(
    supabase,
    'ORDER_STATUS_UPDATE',
    'ORDER',
    orderId,
    {
      fromStatus: currentStatus,
      toStatus: payload.newStatus,
      note: payload.note,
    }
  );

  return { success: true, newStatus: payload.newStatus };
}

/**
 * Record manual shipping dispatch with Courier and AWB Tracking
 */
export async function recordManualDispatch(
  orderId: string,
  payload: AdminManualDispatchPayload
): Promise<{ success: boolean; trackingNumber: string }> {
  const supabase = getClient();

  const cleanCourierName = payload.courierName.trim();
  if (!cleanCourierName || cleanCourierName.toLowerCase() === 'others') {
    throw new Error('Please enter a valid delivery partner name (cannot be blank or "Others").');
  }

  if (!payload.trackingNumber.trim()) {
    throw new Error('Courier AWB / Tracking number is required.');
  }

  const { data: orderCheck, error: orderCheckErr } = await supabase
    .from('orders')
    .select('id, payment_status, order_status, razorpay_order_id')
    .eq('id', orderId)
    .single();

  if (orderCheckErr || !orderCheck) {
    throw new Error('Order could not be found.');
  }
  const isCodOrder = String(orderCheck.razorpay_order_id || '').toUpperCase().startsWith('COD_');
  if (orderCheck.order_status === 'CANCELLED') {
    throw new Error('Cancelled orders cannot be dispatched.');
  }
  if (orderCheck.order_status !== 'PACKED') {
    throw new Error(
      `Courier dispatch can only be recorded once the order is PACKED (current status: "${orderCheck.order_status}"). Please progress the order through CONFIRMED -> PROCESSING -> PACKED first.`
    );
  }
  if (!isCodOrder && String(orderCheck.payment_status || '').toUpperCase() !== 'PAID') {
    throw new Error(
      `Unpaid prepaid order cannot be dispatched (payment status: ${orderCheck.payment_status}). Reconcile payment capture first.`
    );
  }

  const { data: userRes } = await supabase.auth.getUser();
  const staffUserId = userRes?.user?.id || null;
  const staffEmail = userRes?.user?.email || null;

  const dispatchedAt = payload.dispatchedAt || new Date().toISOString();

  // 0. Automatic GST Tax Invoice issuance at PACKED -> SHIPPED (CGST Sec 31)
  // Idempotent: reuses an existing issued invoice if present. Works for both PREPAID & COD.
  const { fetchIssuedInvoiceByOrderId, issueOrderInvoiceAdmin } = await import(
    '@/features/invoices'
  );
  const existingInvoice = await fetchIssuedInvoiceByOrderId(orderId);
  if (!existingInvoice) {
    try {
      await issueOrderInvoiceAdmin(orderId);
    } catch (invErr) {
      const msg =
        invErr instanceof Error
          ? invErr.message
          : 'Unable to issue GST Tax Invoice prior to dispatch.';
      throw new Error(
        `Dispatch halted — automatic GST Tax Invoice could not be issued: ${msg}`
      );
    }
  }

  // 1. Update order record (with column missing fallback)
  let { error: updateErr } = await supabase
    .from('orders')
    .update({
      order_status: 'SHIPPED',
      courier_name: payload.courierName.trim(),
      tracking_number: payload.trackingNumber.trim().toUpperCase(),
      tracking_url: payload.trackingUrl?.trim() || null,
      estimated_delivery_at: payload.estimatedDeliveryAt || null,
      dispatched_at: dispatchedAt,
      updated_at: new Date().toISOString(),
    })
    .eq('id', orderId);

  if (updateErr && (updateErr.code === '42703' || updateErr.message?.includes('does not exist'))) {
    // Retry with core deployed columns only
    const coreUpdate = await supabase
      .from('orders')
      .update({
        order_status: 'SHIPPED',
        updated_at: new Date().toISOString(),
      })
      .eq('id', orderId);
    updateErr = coreUpdate.error;
  }

  if (updateErr) {
    console.error('[AdminOrderService] recordManualDispatch error:', updateErr);
    throw new Error(`Failed to record dispatch: ${updateErr.message}`);
  }

  // 2. Append history (catch non-fatal if table not yet deployed)
  try {
    await supabase.from('order_status_history').insert([
      {
        order_id: orderId,
        status: 'SHIPPED',
        title: 'Dispatched via Courier',
        description: `Handed over to ${payload.courierName.trim()} with AWB #${payload.trackingNumber.trim().toUpperCase()}.${payload.note ? ` Note: ${payload.note}` : ''}`,
        location: 'Elavin Dispatch Hub, Mumbai',
        created_by: staffUserId,
      },
    ]);
  } catch (histErr) {
    console.warn('[AdminOrderService] order_status_history append omitted:', histErr);
  }

  // 3. Write audit log
  await writeAuditLog(
    supabase,
    'ORDER_DISPATCH',
    'ORDER',
    orderId,
    {
      courierName: payload.courierName,
      trackingNumber: payload.trackingNumber,
      dispatchedAt,
    }
  );

  return { success: true, trackingNumber: payload.trackingNumber.trim().toUpperCase() };
}

export interface InvoiceConfigOptions {
  invoicePrefix?: string;
  legalBusinessName?: string;
  tradeName?: string;
  address?: string;
  city?: string;
  state?: string;
  pincode?: string;
  gstin?: string;
  pan?: string;
  cin?: string;
  email?: string;
  phone?: string;
  stateCode?: string;
  defaultGstRate?: number;
}

/**
 * Generate statutory Indian Tax Invoice layout data conforming to Rule 46 of CGST Rules
 * Uses GST-inclusive unit prices back-calculated into Taxable Value + CGST/SGST or IGST.
 */
export function generateInvoiceData(
  order: AdminOrderDetail,
  config?: InvoiceConfigOptions
): StatutoryTaxInvoiceData {
  const sellerState = config?.state || 'Maharashtra';
  const sellerStateCode = config?.stateCode || '27';
  const buyerState = order.deliveryAddress.state || 'Maharashtra';
  const isIntraState = buyerState.trim().toLowerCase() === sellerState.toLowerCase();

  const prefix = config?.invoicePrefix || `INV-${new Date(order.createdAt).getFullYear()}-`;
  const invoiceNumber = `${prefix}${order.id.slice(0, 6).toUpperCase()}`;

  const rawDefaultRate = Number(config?.defaultGstRate);
  const defaultRate =
    Number.isFinite(rawDefaultRate) && rawDefaultRate > 0
      ? rawDefaultRate > 1
        ? rawDefaultRate / 100
        : rawDefaultRate
      : 0.12;

  const grossItemsTotal = order.items.reduce(
    (sum, it) => sum + (it.lineTotal > 0 ? it.lineTotal : it.price * it.quantity),
    0
  );
  const discountRatio =
    order.discountAmount > 0 && grossItemsTotal > 0
      ? Math.max(0, 1 - order.discountAmount / grossItemsTotal)
      : 1;

  let totalTaxable = 0;
  let totalTax = 0;

  const items = order.items.map((item, idx) => {
    const rawRate = Number(item.gstRate);
    const rate =
      Number.isFinite(rawRate) && rawRate > 0
        ? rawRate > 1
          ? rawRate / 100
          : rawRate
        : defaultRate;
    const grossLine = item.lineTotal > 0 ? item.lineTotal : item.price * item.quantity;
    const inclusiveLineTotal = Math.round(grossLine * discountRatio * 100) / 100;
    const taxableValue = Math.round((inclusiveLineTotal / (1 + rate)) * 100) / 100;
    const itemTotalGst = Math.round((inclusiveLineTotal - taxableValue) * 100) / 100;

    totalTaxable += taxableValue;
    totalTax += itemTotalGst;

    let cgstRate: number | undefined;
    let cgstAmount: number | undefined;
    let sgstRate: number | undefined;
    let sgstAmount: number | undefined;
    let igstRate: number | undefined;
    let igstAmount: number | undefined;

    if (isIntraState) {
      cgstRate = rate / 2;
      cgstAmount = Math.round((itemTotalGst / 2) * 100) / 100;
      sgstRate = rate / 2;
      sgstAmount = Math.round((itemTotalGst - cgstAmount) * 100) / 100;
    } else {
      igstRate = rate;
      igstAmount = itemTotalGst;
    }

    return {
      serialNo: idx + 1,
      description: item.name,
      sku: item.sku,
      size: item.selectedSize,
      hsnCode: '6204', // Indian GST HSN for Women's apparel
      quantity: item.quantity,
      unitPrice: item.price,
      taxableValue,
      gstRate: rate,
      cgstRate,
      cgstAmount,
      sgstRate,
      sgstAmount,
      igstRate,
      igstAmount,
      totalAmount: inclusiveLineTotal,
    };
  });

  totalTaxable = Math.round(totalTaxable * 100) / 100;
  totalTax = Math.round(totalTax * 100) / 100;

  return {
    invoiceNumber,
    invoiceDate: new Date().toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }),
    orderId: order.id,
    orderNumber: order.orderNumber,
    orderDate: new Date(order.createdAt).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }),
    placeOfSupply: buyerState,
    placeOfSupplyStateCode: order.deliveryAddress.stateCode || (isIntraState ? sellerStateCode : '—'),
    reverseCharge: 'No',
    seller: {
      legalName: config?.legalBusinessName || 'ELAVIN FASHION HUB PRIVATE LIMITED',
      tradeName: config?.tradeName || 'Elavin Fashion Hub',
      address: config?.address || 'Plot 14, Luxury Fashion Enclave, Bandra West',
      city: config?.city || 'Mumbai',
      state: sellerState,
      pincode: config?.pincode || '400050',
      gstin: config?.gstin || '27AABCA1234F1Z5',
      pan: config?.pan || 'AABCA1234F',
      cin: config?.cin || 'U18101MH2024PTC123456',
      email: config?.email || 'concierge@elavinfashionhub.com',
      phone: config?.phone || '+91 22 2640 1000',
    },
    buyer: {
      name: order.deliveryAddress.name,
      phone: order.deliveryAddress.phone,
      addressLine1: order.deliveryAddress.addressLine1,
      addressLine2: order.deliveryAddress.addressLine2,
      city: order.deliveryAddress.city,
      state: order.deliveryAddress.state,
      pincode: order.deliveryAddress.pincode,
      stateCode: order.deliveryAddress.stateCode || (isIntraState ? sellerStateCode : '—'),
    },
    items,
    subtotal: totalTaxable > 0 ? totalTaxable : order.subtotal,
    discountAmount: order.discountAmount > 0 ? order.discountAmount : undefined,
    couponCode: order.couponCode,
    totalTax: totalTax > 0 ? totalTax : order.taxAmount,
    shippingFee: order.shippingFee,
    grandTotal: order.estimatedTotal,
    grandTotalInWords: convertNumberToWordsINR(order.estimatedTotal),
    isIntraState,
    paymentDetails: {
      paymentStatus: order.paymentStatus,
      paymentMethod: order.razorpayPaymentId ? 'Razorpay Online (Prepaid)' : 'Online Banking',
      transactionReference: order.razorpayPaymentId || order.razorpayOrderId || 'PREPAID',
    },
  };
}

/**
 * Fetch complete statutory tax invoice, reading store settings for custom prefix and legal details
 */
export async function fetchAdminOrderInvoice(orderId: string): Promise<StatutoryTaxInvoiceData | null> {
  const order = await fetchAdminOrderById(orderId);
  if (!order) return null;

  const supabase = getClient();
  let taxConfig: InvoiceConfigOptions = {};

  try {
    const { data } = await supabase
      .from('store_settings')
      .select('key, value')
      .in('key', ['tax', 'general']);

    if (Array.isArray(data)) {
      const settingsMap = new Map<string, Record<string, unknown>>();
      for (const row of data) {
        if (row?.key && row?.value && typeof row.value === 'object') {
          settingsMap.set(String(row.key), row.value as Record<string, unknown>);
        }
      }

      const taxVal = settingsMap.get('tax') || {};
      const genVal = settingsMap.get('general') || {};

      taxConfig = {
        invoicePrefix: typeof taxVal.invoicePrefix === 'string' ? taxVal.invoicePrefix : undefined,
        legalBusinessName:
          typeof taxVal.legalBusinessName === 'string' ? taxVal.legalBusinessName : undefined,
        tradeName: typeof genVal.businessName === 'string' ? genVal.businessName : undefined,
        address: typeof genVal.address === 'string' ? genVal.address : undefined,
        city: typeof genVal.city === 'string' ? genVal.city : undefined,
        state:
          typeof taxVal.registeredState === 'string'
            ? taxVal.registeredState
            : typeof genVal.state === 'string'
              ? genVal.state
              : undefined,
        pincode: typeof genVal.pincode === 'string' ? genVal.pincode : undefined,
        gstin: typeof taxVal.gstin === 'string' ? taxVal.gstin : undefined,
        pan: typeof taxVal.pan === 'string' ? taxVal.pan : undefined,
        cin: typeof taxVal.cin === 'string' ? taxVal.cin : undefined,
        email: typeof genVal.contactEmail === 'string' ? genVal.contactEmail : undefined,
        phone: typeof genVal.contactPhone === 'string' ? genVal.contactPhone : undefined,
        stateCode: typeof taxVal.stateCode === 'string' ? taxVal.stateCode : undefined,
        defaultGstRate:
          taxVal.defaultGstRate !== undefined ? Number(taxVal.defaultGstRate) : undefined,
      };
    }
  } catch (err) {
    console.warn('[AdminOrderService] Failed to load store settings for invoice, using defaults:', err);
  }

  return generateInvoiceData(order, taxConfig);
}

/**
 * Currency amount in words helper for Indian Rupees
 */
function convertNumberToWordsINR(amount: number): string {
  const integerPart = Math.floor(amount);
  if (integerPart === 0) return 'Zero Rupees Only';

  const ones = [
    '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
    'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
    'Seventeen', 'Eighteen', 'Nineteen'
  ];
  const tens = [
    '', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'
  ];

  function helper(num: number): string {
    if (num < 20) return ones[num];
    if (num < 100) return tens[Math.floor(num / 10)] + (num % 10 !== 0 ? ` ${ones[num % 10]}` : '');
    if (num < 1000) return `${ones[Math.floor(num / 100)]} Hundred${num % 100 !== 0 ? ` and ${helper(num % 100)}` : ''}`;
    return '';
  }

  let words = '';
  const crore = Math.floor(integerPart / 10000000);
  let remainder = integerPart % 10000000;

  const lakh = Math.floor(remainder / 100000);
  remainder = remainder % 100000;

  const thousand = Math.floor(remainder / 1000);
  remainder = remainder % 1000;

  if (crore > 0) words += `${helper(crore)} Crore `;
  if (lakh > 0) words += `${helper(lakh)} Lakh `;
  if (thousand > 0) words += `${helper(thousand)} Thousand `;
  if (remainder > 0) words += helper(remainder);

  return `${words.trim()} Rupees Only`;
}

export interface UpdateCourierDetailsPayload {
  courierName: string;
  trackingNumber: string;
  trackingUrl?: string;
  estimatedDeliveryAt?: string;
}

/**
 * Edit courier / tracking details AFTER dispatch without changing order status
 * or modifying historical GST invoice snapshots.
 * Permitted strictly in SHIPPED and OUT_FOR_DELIVERY; locked in DELIVERED/CANCELLED.
 */
export async function updateAdminCourierDetails(
  orderId: string,
  payload: UpdateCourierDetailsPayload
): Promise<void> {
  const supabase = getClient();
  const cleanCourier = payload.courierName.trim();
  const cleanAwb = payload.trackingNumber.trim().toUpperCase();
  const cleanUrl = payload.trackingUrl?.trim() || null;

  if (!cleanCourier || cleanCourier.toLowerCase() === 'others') {
    throw new Error('Please enter a valid courier / delivery partner name.');
  }
  if (!cleanAwb) {
    throw new Error('AWB / Tracking ID is required.');
  }

  const { data: current, error: fetchErr } = await supabase
    .from('orders')
    .select('id, order_status, courier_name, tracking_number, tracking_url')
    .eq('id', orderId)
    .single();

  if (fetchErr || !current) {
    throw new Error('Order could not be found.');
  }

  const allowedStatuses = ['SHIPPED', 'OUT_FOR_DELIVERY'];
  if (!allowedStatuses.includes(String(current.order_status))) {
    throw new Error(
      `Courier details can only be edited while the order is SHIPPED or OUT_FOR_DELIVERY (current status: ${current.order_status}).`
    );
  }

  const { data: userRes } = await supabase.auth.getUser();
  const staffEmail = userRes?.user?.email || null;

  const { error: updateErr } = await supabase
    .from('orders')
    .update({
      courier_name: cleanCourier,
      tracking_number: cleanAwb,
      tracking_url: cleanUrl,
      estimated_delivery_at: payload.estimatedDeliveryAt || null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', orderId);

  if (updateErr) {
    throw new Error(`Failed to update courier details: ${updateErr.message}`);
  }

  await writeAuditLog(
    supabase,
    'ORDER_COURIER_UPDATED',
    'orders',
    orderId,
    {
      previousCourierName: current.courier_name ?? null,
      newCourierName: cleanCourier,
      previousAwb: current.tracking_number ?? null,
      newAwb: cleanAwb,
      previousTrackingUrl: current.tracking_url ?? null,
      newTrackingUrl: cleanUrl,
      updatedBy: staffEmail,
      updatedAt: new Date().toISOString(),
    }
  );
}

/**
 * Safely archive a DELIVERED order that is at least 7 complete days old and has
 * no unresolved return/exchange requests. Calls the atomic DB RPC which enforces
 * staff RBAC, 7-day window, and zero cascade deletion of financial/GST records.
 */
export async function archiveAdminOrder(
  orderId: string,
  reason?: string
): Promise<{ archived: boolean; alreadyArchived: boolean }> {
  const supabase = getClient();
  const { data, error } = await supabase.rpc('archive_order', {
    p_order_id: orderId,
    p_reason: reason?.trim() || null,
  });

  if (error) {
    throw new Error(error.message || 'Unable to archive order.');
  }

  const res = (data ?? {}) as { archived?: boolean; alreadyArchived?: boolean };
  return {
    archived: Boolean(res.archived),
    alreadyArchived: Boolean(res.alreadyArchived),
  };
}
