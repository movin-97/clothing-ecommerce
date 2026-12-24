// ==============================================================================
// ELAVIN FASHION HUB — Authoritative Orders & Payments Full-Dataset Export Service
// - Fetches ALL matching rows in 500-row chunks (never truncated by pagination
//   or Supabase's default 1000-row limit).
// - Enforces strict non-sensitive field allowlists (never exports signatures,
//   claim tokens, passwords, or secrets).
// - Preserves immutable order-item & invoice tax snapshots.
// - Logs every export attempt to public.audit_logs without PII or secrets.
// ==============================================================================

import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { writeAuditLog } from './admin-audit-helper';
import { deriveAdminPaymentOutcome } from './admin-payment-status';
import {
  computeOrderDateBounds,
  formatIstTimestamp,
  type AdminDatePreset,
} from '../utils/order-date-range';
import {
  buildPostgrestOrClause,
  matchesAllSearchTerms,
  tokenizeSearchTerms,
} from '../utils/admin-table-search';
import type {
  ExportCreditNoteRow,
  ExportOrderItemRow,
  ExportOrderRow,
  ExportPaymentRow,
  ExportRefundRow,
  ExportTaxRow,
  OrdersExportBundle,
  PaymentsExportBundle,
} from '../utils/export-serializers';
import {
  reconcileOrderGstLines,
  type ProductGstMeta,
} from '../utils/order-gst-reconciliation';
import type { AdminOrderCustomerTypeFilter } from './admin-order-service';

const CHUNK_SIZE = 500;

function getClient() {
  const client = getSupabaseBrowserClient();
  if (!client) {
    throw new Error('Supabase client is not available.');
  }
  return client;
}

function safeRecord(v: unknown): Record<string, unknown> {
  return v && typeof v === 'object' ? (v as Record<string, unknown>) : {};
}

function safeNum(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? Number(n.toFixed(2)) : 0;
}

function resolveCustomerType(row: Record<string, unknown>): 'GUEST' | 'REGISTERED' | 'CLAIMED' {
  if (row.claimed_from_guest_at) return 'CLAIMED';
  if (row.is_guest_order === true) return 'GUEST';
  return 'REGISTERED';
}

function extractAddressSummary(addrRaw: unknown): {
  name: string;
  email: string;
  phone: string;
  state: string;
  pincode: string;
  full: string;
} {
  const addr = safeRecord(addrRaw);
  const full = [
    addr.addressLine1 || addr.address_line_1,
    addr.addressLine2 || addr.address_line_2,
    addr.city,
    addr.state,
    addr.pincode,
  ]
    .filter((p) => typeof p === 'string' && p.trim().length > 0)
    .join(', ');

  return {
    name: String(addr.name || addr.fullName || 'Patron'),
    email: String(addr.email || ''),
    phone: String(addr.phone || addr.mobile || ''),
    state: String(addr.state || ''),
    pincode: String(addr.pincode || ''),
    full,
  };
}

// Explicit non-sensitive column list (excludes razorpay_signature & payment_capture_claim_token)
const SAFE_ORDER_COLUMNS = [
  'id',
  'order_number',
  'customer_id',
  'items',
  'delivery_address',
  'subtotal',
  'discount_amount',
  'coupon_code',
  'shipping_fee',
  'tax_amount',
  'tax_rate',
  'estimated_total',
  'razorpay_order_id',
  'razorpay_payment_id',
  'payment_method',
  'payment_status',
  'order_status',
  'courier_name',
  'tracking_number',
  'tracking_url',
  'dispatched_at',
  'delivered_at',
  'cancellation_reason',
  'cancelled_at',
  'refund_status',
  'refund_amount',
  'refund_error',
  'razorpay_refund_id',
  'shipping_state',
  'shipping_pincode',
  'sales_channel',
  'customer_gst_category',
  'customer_gstin',
  'customer_business_name',
  'is_guest_order',
  'guest_contact_email',
  'guest_contact_phone',
  'claimed_from_guest_at',
  'created_at',
  'updated_at',
].join(',');

export interface ExportOrdersFilterSnapshot {
  datePreset: AdminDatePreset;
  dateBasis?: 'ORDER_DATE' | 'INVOICE_DATE';
  startDate?: string;
  endDate?: string;
  search?: string;
  status?: string;
  paymentStatus?: string;
  customerType?: AdminOrderCustomerTypeFilter;
  storeName: string;
}

export interface ExportPaymentsFilterSnapshot {
  datePreset: AdminDatePreset;
  startDate?: string;
  endDate?: string;
  search?: string;
  status?: string;
  storeName: string;
}

/**
 * Fetches ALL matching orders in 500-row batches + related invoices, items, and refunds.
 */
export async function fetchCompleteOrdersExportBundle(
  filters: ExportOrdersFilterSnapshot
): Promise<OrdersExportBundle> {
  const supabase = getClient();
  const bounds = computeOrderDateBounds(filters.datePreset, {
    startDate: filters.startDate,
    endDate: filters.endDate,
  });

  // Authoritative supplier GST profile from store_settings.tax (zero hardcoding)
  const { data: taxSettingsRow } = await supabase
    .from('store_settings')
    .select('value')
    .eq('key', 'tax')
    .maybeSingle();
  const taxVal = safeRecord(taxSettingsRow?.value);
  const supplierLegalName = String(taxVal.legalBusinessName || '').trim();
  const supplierGstin = String(taxVal.gstin || '').trim();
  const supplierState = String(taxVal.registeredState || '').trim();
  const supplierStateCode = String(taxVal.stateCode || '').trim();

  const rawOrders: Record<string, unknown>[] = [];
  let from = 0;

  while (true) {
    let query = supabase
      .from('orders')
      .select(SAFE_ORDER_COLUMNS)
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .range(from, from + CHUNK_SIZE - 1);

    // Only apply Order Date filter at SQL layer when dateBasis !== 'INVOICE_DATE'
    if (bounds && filters.dateBasis !== 'INVOICE_DATE') {
      query = query.gte('created_at', bounds.startUtc).lt('created_at', bounds.endUtc);
    }
    if (filters.status && filters.status !== 'ALL') {
      query = query.eq('order_status', filters.status);
    }
    // Never exclude issued GST invoices solely due to pending/unpaid payment status
    // when exporting in INVOICE_DATE (Monthly GST Return) mode.
    if (filters.dateBasis !== 'INVOICE_DATE' && filters.paymentStatus && filters.paymentStatus !== 'ALL') {
      query = query.eq('payment_status', filters.paymentStatus);
    }
    if (filters.customerType === 'GUEST') {
      query = query.eq('is_guest_order', true).is('claimed_from_guest_at', null);
    } else if (filters.customerType === 'CLAIMED') {
      query = query.not('claimed_from_guest_at', 'is', null);
    } else if (filters.customerType === 'REGISTERED') {
      query = query.eq('is_guest_order', false).is('claimed_from_guest_at', null);
    }
    if (filters.search && filters.search.trim().length > 0) {
      const firstToken = tokenizeSearchTerms(filters.search)[0];
      const orClause = firstToken
        ? buildPostgrestOrClause(
            ['order_number', 'guest_contact_email', 'guest_contact_phone', 'tracking_number', 'courier_name'],
            firstToken
          )
        : '';
      if (orClause) {
        query = query.or(orClause);
      }
    }

    const { data, error } = await query;
    if (error) {
      throw new Error(`Failed to fetch orders for export: ${error.message}`);
    }

    const batch = (data ?? []) as unknown as Record<string, unknown>[];
    rawOrders.push(...batch);
    if (batch.length < CHUNK_SIZE) break;
    from += CHUNK_SIZE;
  }

  // Filter client-side with multi-word search (automatically skips secret/signature/token keys)
  const searchTerms = tokenizeSearchTerms(filters.search || '');
  const filteredOrders =
    searchTerms.length > 0
      ? rawOrders.filter((o) => matchesAllSearchTerms([o], searchTerms))
      : rawOrders;

  const orderIds = filteredOrders.map((o) => String(o.id));
  const invoicesByOrder = new Map<string, Record<string, unknown>>();
  const refundsByOrder = new Map<string, Record<string, unknown>[]>();
  const creditNotes: ExportCreditNoteRow[] = [];

  // Collect product IDs for real DB HSN/UQC/Cess lookup (never fabricates '6204')
  const productIdsSet = new Set<string>();
  for (const o of filteredOrders) {
    if (Array.isArray(o.items)) {
      for (const rawIt of o.items) {
        const it = safeRecord(rawIt);
        const pid = String(it.productId || it.product_id || '').trim();
        if (pid) productIdsSet.add(pid);
      }
    }
  }
  const productIds = Array.from(productIdsSet);
  const productMetaById = new Map<string, ProductGstMeta>();

  for (let i = 0; i < productIds.length; i += 200) {
    const pidChunk = productIds.slice(i, i + 200);
    const { data: pRows } = await supabase
      .from('products')
      .select('id, hsn_code, uqc, gst_description, cess_rate, gst_rate')
      .in('id', pidChunk);
    if (pRows) {
      for (const p of pRows as Record<string, unknown>[]) {
        productMetaById.set(String(p.id), {
          hsnCode: typeof p.hsn_code === 'string' ? p.hsn_code : null,
          uqc: typeof p.uqc === 'string' ? p.uqc : 'PCS',
          gstDescription: typeof p.gst_description === 'string' ? p.gst_description : null,
          cessRate: p.cess_rate != null ? Number(p.cess_rate) : 0,
          gstRate: p.gst_rate != null ? Number(p.gst_rate) : null,
        });
      }
    }
  }

  // Fetch linked invoices, refunds & credit notes in chunks of 200 order IDs
  for (let i = 0; i < orderIds.length; i += 200) {
    const idChunk = orderIds.slice(i, i + 200);
    const [invRes, refRes, cnRes] = await Promise.all([
      supabase
        .from('invoices')
        .select('id, order_id, invoice_number, invoice_date, financial_year, sequence_number, status, snapshot')
        .in('order_id', idChunk),
      supabase
        .from('refund_transactions')
        .select(
          'id, order_id, razorpay_payment_id, razorpay_refund_id, amount, currency, status, failure_reason, notes, initiated_at, completed_at, created_at'
        )
        .in('order_id', idChunk)
        .order('created_at', { ascending: false }),
      supabase
        .from('credit_notes')
        .select(
          'credit_note_number, credit_note_date, original_invoice_number, original_invoice_date, customer_gstin, reason, taxable_adjustment, cgst_adjustment, sgst_adjustment, igst_adjustment, cess_adjustment, total_adjustment, status'
        )
        .in('order_id', idChunk)
        .order('credit_note_date', { ascending: false }),
    ]);

    if (invRes.data) {
      for (const inv of invRes.data as Record<string, unknown>[]) {
        const oid = String(inv.order_id);
        const existing = invoicesByOrder.get(oid);
        if (!existing || inv.status === 'ISSUED') {
          invoicesByOrder.set(oid, inv);
        }
      }
    }
    if (refRes.data) {
      for (const rf of refRes.data as Record<string, unknown>[]) {
        const oid = String(rf.order_id);
        const list = refundsByOrder.get(oid) ?? [];
        list.push(rf);
        refundsByOrder.set(oid, list);
      }
    }
    if (cnRes.data) {
      for (const cn of cnRes.data as Record<string, unknown>[]) {
        creditNotes.push({
          creditNoteNumber: String(cn.credit_note_number || ''),
          creditNoteDate: formatIstTimestamp(String(cn.credit_note_date || '')),
          originalInvoiceNumber: String(cn.original_invoice_number || ''),
          originalInvoiceDate: formatIstTimestamp(String(cn.original_invoice_date || '')),
          customerGstin: String(cn.customer_gstin || ''),
          reason: String(cn.reason || ''),
          taxableAdjustment: safeNum(cn.taxable_adjustment),
          cgstAdjustment: safeNum(cn.cgst_adjustment),
          sgstAdjustment: safeNum(cn.sgst_adjustment),
          igstAdjustment: safeNum(cn.igst_adjustment),
          cessAdjustment: safeNum(cn.cess_adjustment),
          totalAdjustment: safeNum(cn.total_adjustment),
          status: String(cn.status || ''),
        });
      }
    }
  }

  // When filtering strictly by Invoice Date, keep ONLY orders with an invoice whose date falls in [startUtc, endUtc)
  const effectiveOrders =
    bounds && filters.dateBasis === 'INVOICE_DATE'
      ? filteredOrders.filter((o) => {
          const inv = invoicesByOrder.get(String(o.id));
          if (!inv || !inv.invoice_date) return false;
          const invTime = new Date(String(inv.invoice_date)).getTime();
          return (
            Number.isFinite(invTime) &&
            invTime >= new Date(bounds.startUtc).getTime() &&
            invTime < new Date(bounds.endUtc).getTime()
          );
        })
      : filteredOrders;

  const orders: ExportOrderRow[] = [];
  const items: ExportOrderItemRow[] = [];
  const taxes: ExportTaxRow[] = [];
  const payments: ExportPaymentRow[] = [];
  const refunds: ExportRefundRow[] = [];

  for (const o of effectiveOrders) {
    const oid = String(o.id);
    const orderNumber = String(o.order_number || `ORD-${oid.slice(0, 8).toUpperCase()}`);
    const addr = extractAddressSummary(o.delivery_address);
    const inv = invoicesByOrder.get(oid);
    const invSnap = safeRecord(inv?.snapshot);
    const orderRefunds = refundsByOrder.get(oid) ?? [];

    const refundedSuccessful = orderRefunds
      .filter((r) => r.status === 'SUCCESSFUL')
      .reduce((s, r) => s + safeNum(r.amount), 0);
    const processingRefunds = orderRefunds
      .filter((r) => r.status === 'REQUESTED' || r.status === 'PROCESSING')
      .reduce((s, r) => s + safeNum(r.amount), 0);

    const invoiceNumber = String(inv?.invoice_number || '');
    const invoiceDate = String(inv?.invoice_date || '');
    const invoiceStatus = String(inv?.status || '');
    const financialYear = String(inv?.financial_year || invSnap.financialYear || '');
    const sequenceNumber = inv?.sequence_number != null ? Number(inv.sequence_number) : undefined;
    const customerType = resolveCustomerType(o);
    const payStatus = String(o.payment_status || 'PENDING').toUpperCase();
    const isPaid = payStatus === 'PAID';
    const estTotal = safeNum(o.estimated_total);
    const amountPaid = isPaid ? estTotal : 0;
    const amountPending = isPaid ? 0 : estTotal;

    const invItems = Array.isArray(invSnap.items) ? (invSnap.items as Record<string, unknown>[]) : [];
    const orderItemsArr = Array.isArray(o.items) ? (o.items as Record<string, unknown>[]) : [];
    const sourceItems = invItems.length > 0 ? invItems : orderItemsArr;

    const invSeller = safeRecord(invSnap.seller);
    const reconciled = reconcileOrderGstLines({
      orderDiscountAmount: safeNum(o.discount_amount),
      shippingFee: safeNum(o.shipping_fee),
      estimatedTotal: estTotal,
      orderTaxRateRaw: o.tax_rate,
      orderStatus: String(o.order_status || ''),
      dispatchedAt: o.dispatched_at as string | null,
      hasIssuedInvoice: invoiceStatus === 'ISSUED' && Boolean(invoiceNumber),
      customerGstin: typeof o.customer_gstin === 'string' ? o.customer_gstin : null,
      supplierStateCode: String(invSeller.stateCode || supplierStateCode || ''),
      shippingState: String(o.shipping_state || addr.state || ''),
      shippingAddressText: addr.full,
      rawItems: sourceItems,
      productMetaById,
    });

    orders.push({
      orderId: oid,
      orderNumber,
      invoiceNumber,
      invoiceDate,
      invoiceStatus,
      financialYear,
      sequenceNumber,
      orderDateIst: formatIstTimestamp(String(o.created_at || '')),
      orderCreatedUtc: String(o.created_at || ''),
      orderUpdatedUtc: String(o.updated_at || ''),
      customerId: String(o.customer_id || ''),
      customerName: addr.name,
      customerEmail: String(o.guest_contact_email || addr.email || ''),
      customerPhone: String(o.guest_contact_phone || addr.phone || ''),
      customerType,
      customerGstCategory: reconciled.customerGstCategory,
      customerGstin: typeof o.customer_gstin === 'string' ? o.customer_gstin : '',
      salesChannel: String(o.sales_channel || 'DIRECT').toUpperCase(),
      guestContactEmail: String(o.guest_contact_email || ''),
      supplierLegalName: String(invSeller.legalName || supplierLegalName),
      supplierGstin: String(invSeller.gstin || supplierGstin),
      supplierState: String(invSeller.state || supplierState),
      supplierStateCode: String(invSeller.stateCode || supplierStateCode),
      placeOfSupply: reconciled.placeOfSupply,
      placeOfSupplyStateCode: reconciled.placeOfSupplyStateCode,
      reconciliationFlags: reconciled.reconciliationFlags.join('; '),
      orderStatus: String(o.order_status || ''),
      paymentStatus: payStatus,
      shippingStatus: o.delivered_at ? 'DELIVERED' : o.dispatched_at ? 'DISPATCHED' : 'NOT_DISPATCHED',
      currency: 'INR',
      subtotal: reconciled.subtotal,
      discountAmount: reconciled.discountAmount,
      couponCode: String(o.coupon_code || ''),
      shippingFee: reconciled.shippingFee,
      taxableValue: reconciled.taxableValue,
      cgstAmount: reconciled.cgstAmount,
      sgstAmount: reconciled.sgstAmount,
      igstAmount: reconciled.igstAmount,
      cessAmount: reconciled.cessAmount,
      taxAmount: reconciled.taxAmount,
      taxRate: reconciled.lines[0]?.gstRateDecimal ?? 0,
      estimatedTotal: reconciled.estimatedTotal,
      amountPaid,
      amountPending,
      refundedAmount: Number(refundedSuccessful.toFixed(2)),
      paymentMethod: String(o.payment_method || 'Razorpay'),
      razorpayOrderId: String(o.razorpay_order_id || ''),
      razorpayPaymentId: String(o.razorpay_payment_id || ''),
      refundStatus: String(o.refund_status || 'NONE'),
      razorpayRefundId: String(o.razorpay_refund_id || ''),
      shippingState: String(o.shipping_state || addr.state || ''),
      shippingPincode: String(o.shipping_pincode || addr.pincode || ''),
      shippingAddress: addr.full,
      courierName: String(o.courier_name || ''),
      trackingNumber: String(o.tracking_number || ''),
      trackingUrl: String(o.tracking_url || ''),
      dispatchedAtIst: formatIstTimestamp(o.dispatched_at as string | null),
      deliveredAtIst: formatIstTimestamp(o.delivered_at as string | null),
      cancellationReason: String(o.cancellation_reason || ''),
      cancelledAtIst: formatIstTimestamp(o.cancelled_at as string | null),
      itemsCount: reconciled.lines.length,
    });

    for (const line of reconciled.lines) {
      items.push({
        orderNumber,
        orderId: oid,
        invoiceNumber,
        invoiceStatus,
        customerGstCategory: reconciled.customerGstCategory,
        placeOfSupply: reconciled.placeOfSupply,
        placeOfSupplyStateCode: reconciled.placeOfSupplyStateCode,
        lineNo: line.lineNo,
        productId: line.productId,
        productName: line.productName,
        sku: line.sku,
        color: line.color,
        size: line.size,
        hsnCode: line.hsnCode,
        hsnMissing: line.hsnMissing,
        uqc: line.uqc,
        quantity: line.quantity,
        unitPrice: line.unitPrice,
        grossItemValue: line.grossItemValue,
        discountAmount: line.discountAmount,
        taxableValue: line.taxableValue,
        gstRate: line.gstRateDecimal,
        cgstAmount: line.cgstAmount,
        sgstAmount: line.sgstAmount,
        igstAmount: line.igstAmount,
        cessAmount: line.cessAmount,
        taxAmount: line.taxAmount,
        lineTotal: line.lineTotal,
      });
    }

    if (inv && invoiceStatus === 'ISSUED') {
      taxes.push({
        orderNumber,
        invoiceNumber,
        invoiceDate,
        invoiceStatus,
        customerName: addr.name,
        placeOfSupply: reconciled.placeOfSupply,
        taxType: reconciled.isIntraState ? 'INTRA_STATE' : 'INTER_STATE',
        taxableSubtotal: reconciled.taxableValue,
        cgstTotal: reconciled.cgstAmount,
        sgstTotal: reconciled.sgstAmount,
        igstTotal: reconciled.igstAmount,
        totalTax: reconciled.taxAmount,
        invoiceTotal: reconciled.estimatedTotal,
      });
    }

    const settlementStatus = deriveAdminPaymentOutcome({
      paymentStatus: payStatus,
      capturedAmount: amountPaid,
      confirmedRefundAmount: refundedSuccessful,
      processingRefundAmount: processingRefunds,
      hasProcessingRefund: processingRefunds > 0,
    });

    payments.push({
      recordId: oid,
      orderId: oid,
      orderNumber,
      invoiceNumber,
      paymentDateIst: formatIstTimestamp(String(o.created_at || '')),
      createdAtUtc: String(o.created_at || ''),
      updatedAtUtc: String(o.updated_at || ''),
      customerId: String(o.customer_id || ''),
      customerName: addr.name,
      customerEmail: String(o.guest_contact_email || addr.email || ''),
      customerPhone: String(o.guest_contact_phone || addr.phone || ''),
      customerType,
      gateway: 'Razorpay',
      razorpayOrderId: String(o.razorpay_order_id || ''),
      razorpayPaymentId: String(o.razorpay_payment_id || ''),
      paymentMethod: String(o.payment_method || 'Razorpay'),
      paymentStatus: payStatus,
      settlementStatus,
      orderStatus: String(o.order_status || ''),
      currency: 'INR',
      grossAmount: reconciled.estimatedTotal,
      capturedAmount: amountPaid,
      taxAmount: reconciled.taxAmount,
      refundAmount: Number(refundedSuccessful.toFixed(2)),
      processingRefundAmount: Number(processingRefunds.toFixed(2)),
      netCollectedAmount: Number(Math.max(0, amountPaid - refundedSuccessful).toFixed(2)),
      outstandingAmount: amountPending,
      refundStatus: String(o.refund_status || 'NONE'),
      razorpayRefundId: String(o.razorpay_refund_id || ''),
      refundError: String(o.refund_error || ''),
    });

    for (const rf of orderRefunds) {
      refunds.push({
        refundId: String(rf.id),
        orderId: oid,
        orderNumber,
        razorpayPaymentId: String(rf.razorpay_payment_id || ''),
        razorpayRefundId: String(rf.razorpay_refund_id || ''),
        amount: safeNum(rf.amount),
        currency: String(rf.currency || 'INR'),
        status: String(rf.status || ''),
        failureReason: String(rf.failure_reason || ''),
        notes: String(rf.notes || ''),
        initiatedAtIst: formatIstTimestamp(rf.initiated_at as string | null),
        completedAtIst: formatIstTimestamp(rf.completed_at as string | null),
        createdAtUtc: String(rf.created_at || ''),
      });
    }
  }

  const appliedFilters: string[] = [];
  if (filters.status && filters.status !== 'ALL') appliedFilters.push(`Order Status: ${filters.status}`);
  if (filters.paymentStatus && filters.paymentStatus !== 'ALL') appliedFilters.push(`Payment Status: ${filters.paymentStatus}`);
  if (filters.customerType && filters.customerType !== 'ALL') appliedFilters.push(`Customer Type: ${filters.customerType}`);
  if (filters.search && filters.search.trim()) appliedFilters.push(`Search: ${filters.search.trim()}`);

  const dateBasisLabel = filters.dateBasis === 'INVOICE_DATE' ? 'Invoice Date' : 'Order Date';

  return {
    metadata: {
      storeName: filters.storeName,
      reportTitle:
        filters.dateBasis === 'INVOICE_DATE'
          ? 'Monthly GST Sales Register Export'
          : 'Orders & GST Audit Export',
      dateRangeLabel: bounds ? `${bounds.startDateIst} to ${bounds.endDateIst}` : 'All Dates',
      dateBasisLabel,
      appliedFilters,
      generatedAtIst: formatIstTimestamp(new Date().toISOString()),
      recordCount: orders.length,
    },
    orders,
    items,
    taxes,
    payments,
    refunds,
    creditNotes,
  };
}

/**
 * Fetches ALL matching payment transactions in 500-row batches + refunds.
 */
export async function fetchCompletePaymentsExportBundle(
  filters: ExportPaymentsFilterSnapshot
): Promise<PaymentsExportBundle> {
  const ordersBundle = await fetchCompleteOrdersExportBundle({
    datePreset: filters.datePreset,
    startDate: filters.startDate,
    endDate: filters.endDate,
    search: filters.search,
    storeName: filters.storeName,
  });

  const targetStatus = (filters.status || 'ALL').toUpperCase();
  const payments =
    targetStatus === 'ALL'
      ? ordersBundle.payments
      : ordersBundle.payments.filter((p) => {
          if (targetStatus === 'PAID_CAPTURED') return p.paymentStatus === 'PAID';
          return p.settlementStatus === targetStatus || p.paymentStatus === targetStatus;
        });

  const includedIds = new Set(payments.map((p) => p.orderId));
  const linkedOrders = ordersBundle.orders.filter((o) => includedIds.has(o.orderId));
  const refunds = ordersBundle.refunds.filter((r) => includedIds.has(r.orderId));

  const appliedFilters: string[] = [];
  if (targetStatus !== 'ALL') appliedFilters.push(`Payment Status: ${targetStatus}`);
  if (filters.search && filters.search.trim()) appliedFilters.push(`Search: ${filters.search.trim()}`);

  return {
    metadata: {
      storeName: filters.storeName,
      reportTitle: 'Payments & Settlements Reconciliation Export',
      dateRangeLabel: ordersBundle.metadata.dateRangeLabel,
      dateBasisLabel: 'Payment Date',
      appliedFilters,
      generatedAtIst: formatIstTimestamp(new Date().toISOString()),
      recordCount: payments.length,
    },
    payments,
    linkedOrders,
    refunds,
  };
}

export async function recordExportAuditLog(params: {
  resource: 'orders' | 'payments';
  format: 'csv' | 'xlsx' | 'pdf';
  dateRangeLabel: string;
  filterCategories: string[];
  recordCount: number;
  status: 'COMPLETED' | 'FAILED';
}): Promise<void> {
  const supabase = getClient();
  await writeAuditLog(
    supabase,
    params.resource === 'orders' ? 'ORDERS_DATA_EXPORT' : 'PAYMENTS_DATA_EXPORT',
    params.resource,
    params.format.toUpperCase(),
    {
      format: params.format,
      dateRangeLabel: params.dateRangeLabel,
      filterCategories: params.filterCategories,
      recordCount: params.recordCount,
      status: params.status,
      timestamp: new Date().toISOString(),
    }
  );
}
