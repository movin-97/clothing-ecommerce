// ==============================================================================
// ELAVIN FASHION HUB — Audit-Ready Export Serializers (CSV, XLSX, PDF)
// Pure formatting utilities with:
//   - Spreadsheet formula-injection defense (without corrupting valid numbers)
//   - UTF-8 BOM for Excel Tamil/English Unicode support
//   - Genuine multi-sheet Excel (.xlsx) via exceljs
//   - Multi-page landscape A4 structured PDF via pdf-lib
// ==============================================================================

import ExcelJS from 'exceljs';
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib';

// ------------------------------------------------------------------------------
// Canonical Export Data Models (Never contain secrets, signatures, or tokens)
// ------------------------------------------------------------------------------

export interface ExportOrderRow {
  orderId: string;
  orderNumber: string;
  invoiceNumber: string;
  invoiceDate: string;
  invoiceStatus: string;
  financialYear?: string;
  sequenceNumber?: number;
  orderDateIst: string;
  orderCreatedUtc: string;
  orderUpdatedUtc: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  customerType: 'GUEST' | 'REGISTERED' | 'CLAIMED';
  customerGstCategory?: 'B2B' | 'B2C';
  customerGstin?: string;
  salesChannel?: string;
  guestContactEmail: string;
  supplierLegalName?: string;
  supplierGstin?: string;
  supplierState?: string;
  supplierStateCode?: string;
  placeOfSupply?: string;
  placeOfSupplyStateCode?: string;
  reconciliationFlags?: string;
  orderStatus: string;
  paymentStatus: string;
  shippingStatus: string;
  currency: string;
  subtotal: number;
  discountAmount: number;
  couponCode: string;
  shippingFee: number;
  taxableValue: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  cessAmount?: number;
  taxAmount: number;
  taxRate: number;
  estimatedTotal: number;
  amountPaid: number;
  amountPending: number;
  refundedAmount: number;
  paymentMethod: string;
  razorpayOrderId: string;
  razorpayPaymentId: string;
  refundStatus: string;
  razorpayRefundId: string;
  shippingState: string;
  shippingPincode: string;
  shippingAddress: string;
  courierName: string;
  trackingNumber: string;
  trackingUrl: string;
  dispatchedAtIst: string;
  deliveredAtIst: string;
  cancellationReason: string;
  cancelledAtIst: string;
  itemsCount: number;
}

export interface ExportOrderItemRow {
  orderNumber: string;
  orderId: string;
  invoiceNumber: string;
  invoiceStatus?: string;
  customerGstCategory?: 'B2B' | 'B2C';
  placeOfSupply?: string;
  placeOfSupplyStateCode?: string;
  lineNo: number;
  productId: string;
  productName: string;
  sku: string;
  color: string;
  size: string;
  hsnCode: string;
  hsnMissing?: boolean;
  uqc?: string;
  quantity: number;
  unitPrice: number;
  grossItemValue?: number;
  discountAmount: number;
  taxableValue: number;
  gstRate: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  cessAmount?: number;
  taxAmount: number;
  lineTotal: number;
}

export interface ExportTaxRow {
  orderNumber: string;
  invoiceNumber: string;
  invoiceDate: string;
  invoiceStatus: string;
  customerName: string;
  placeOfSupply: string;
  taxType: 'INTRA_STATE' | 'INTER_STATE' | 'UNKNOWN';
  taxableSubtotal: number;
  cgstTotal: number;
  sgstTotal: number;
  igstTotal: number;
  totalTax: number;
  invoiceTotal: number;
}

export interface ExportPaymentRow {
  recordId: string;
  orderId: string;
  orderNumber: string;
  invoiceNumber: string;
  paymentDateIst: string;
  createdAtUtc: string;
  updatedAtUtc: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  customerType: 'GUEST' | 'REGISTERED' | 'CLAIMED';
  gateway: string;
  razorpayOrderId: string;
  razorpayPaymentId: string;
  paymentMethod: string;
  paymentStatus: string;
  settlementStatus: string;
  orderStatus: string;
  currency: string;
  grossAmount: number;
  capturedAmount: number;
  taxAmount: number;
  refundAmount: number;
  processingRefundAmount: number;
  netCollectedAmount: number;
  outstandingAmount: number;
  refundStatus: string;
  razorpayRefundId: string;
  refundError: string;
}

export interface ExportRefundRow {
  refundId: string;
  orderId: string;
  orderNumber: string;
  razorpayPaymentId: string;
  razorpayRefundId: string;
  amount: number;
  currency: string;
  status: string;
  failureReason: string;
  notes: string;
  initiatedAtIst: string;
  completedAtIst: string;
  createdAtUtc: string;
}

export interface ExportMetadata {
  storeName: string;
  reportTitle: string;
  dateRangeLabel: string;
  dateBasisLabel: string;
  appliedFilters: string[];
  generatedAtIst: string;
  recordCount: number;
}

export interface ExportCreditNoteRow {
  creditNoteNumber: string;
  creditNoteDate: string;
  originalInvoiceNumber: string;
  originalInvoiceDate: string;
  customerGstin: string;
  reason: string;
  taxableAdjustment: number;
  cgstAdjustment: number;
  sgstAdjustment: number;
  igstAdjustment: number;
  cessAdjustment: number;
  totalAdjustment: number;
  status: string;
}

export interface OrdersExportBundle {
  metadata: ExportMetadata;
  orders: ExportOrderRow[];
  items: ExportOrderItemRow[];
  taxes: ExportTaxRow[];
  payments: ExportPaymentRow[];
  refunds: ExportRefundRow[];
  creditNotes?: ExportCreditNoteRow[];
}

export interface PaymentsExportBundle {
  metadata: ExportMetadata;
  payments: ExportPaymentRow[];
  linkedOrders: ExportOrderRow[];
  refunds: ExportRefundRow[];
}

// ------------------------------------------------------------------------------
// CSV Injection Protection & Escaping
// ------------------------------------------------------------------------------

const FORMULA_START_RE = /^[\t\r\n]*[=+\-@\t\r]/;

export function sanitizeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number') {
    return Number.isFinite(value) ? String(value) : '';
  }
  if (typeof value === 'boolean') {
    return value ? 'TRUE' : 'FALSE';
  }
  const str = String(value);
  if (FORMULA_START_RE.test(str)) {
    return `'${str}`;
  }
  return str;
}

export function escapeCsvValue(value: unknown): string {
  const safe = sanitizeCsvCell(value);
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

function buildCsvWithBom(headers: readonly string[], rows: ReadonlyArray<ReadonlyArray<unknown>>): string {
  const lines: string[] = [headers.map((h) => escapeCsvValue(h)).join(',')];
  for (const row of rows) {
    lines.push(row.map((cell) => escapeCsvValue(cell)).join(','));
  }
  return `\uFEFF${lines.join('\r\n')}`;
}

/**
 * Normalized Orders CSV (one row per order line item, repeating parent order/invoice/tax
 * metadata so auditors can inspect every garment line without losing order relationships).
 * Orders with 0 items emit 1 order-level row.
 */
export function buildOrdersCsvString(bundle: OrdersExportBundle): string {
  const headers = [
    'Row Type',
    'Order Number',
    'Order UUID',
    'Invoice Number',
    'Invoice Date',
    'Invoice Status',
    'Order Date (IST)',
    'Customer Name',
    'Customer Email',
    'Customer Phone',
    'Customer Type',
    'Order Status',
    'Payment Status',
    'Shipping Status',
    'Currency',
    'Order Subtotal',
    'Order Discount',
    'Coupon Code',
    'Order Shipping Fee',
    'Order Taxable Value',
    'Order CGST',
    'Order SGST',
    'Order IGST',
    'Order Total Tax',
    'Order Total (INR)',
    'Amount Paid',
    'Amount Pending',
    'Refunded Amount',
    'Payment Method',
    'Razorpay Order ID',
    'Razorpay Payment ID',
    'Refund Status',
    'Razorpay Refund ID',
    'Courier',
    'Tracking Number',
    'Shipping State',
    'Shipping Pincode',
    'Shipping Address',
    'Dispatched At (IST)',
    'Delivered At (IST)',
    'Line No',
    'Product ID',
    'Product Name',
    'SKU',
    'Color',
    'Size',
    'HSN Code',
    'Qty',
    'Unit Price',
    'Line Discount',
    'Line Taxable Value',
    'Line GST Rate (%)',
    'Line CGST',
    'Line SGST',
    'Line IGST',
    'Line Tax',
    'Line Total',
  ];

  const itemsByOrder = new Map<string, ExportOrderItemRow[]>();
  for (const item of bundle.items) {
    const list = itemsByOrder.get(item.orderId) ?? [];
    list.push(item);
    itemsByOrder.set(item.orderId, list);
  }

  const rows: unknown[][] = [];
  for (const o of bundle.orders) {
    const orderItems = itemsByOrder.get(o.orderId) ?? [];
    if (orderItems.length === 0) {
      rows.push([
        'ORDER', o.orderNumber, o.orderId, o.invoiceNumber, o.invoiceDate, o.invoiceStatus,
        o.orderDateIst, o.customerName, o.customerEmail, o.customerPhone, o.customerType,
        o.orderStatus, o.paymentStatus, o.shippingStatus, o.currency, o.subtotal, o.discountAmount,
        o.couponCode, o.shippingFee, o.taxableValue, o.cgstAmount, o.sgstAmount, o.igstAmount,
        o.taxAmount, o.estimatedTotal, o.amountPaid, o.amountPending, o.refundedAmount,
        o.paymentMethod, o.razorpayOrderId, o.razorpayPaymentId, o.refundStatus, o.razorpayRefundId,
        o.courierName, o.trackingNumber, o.shippingState, o.shippingPincode, o.shippingAddress,
        o.dispatchedAtIst, o.deliveredAtIst,
        '', '', '', '', '', '', '', 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
      ]);
      continue;
    }

    for (const it of orderItems) {
      rows.push([
        'ORDER_ITEM', o.orderNumber, o.orderId, o.invoiceNumber, o.invoiceDate, o.invoiceStatus,
        o.orderDateIst, o.customerName, o.customerEmail, o.customerPhone, o.customerType,
        o.orderStatus, o.paymentStatus, o.shippingStatus, o.currency, o.subtotal, o.discountAmount,
        o.couponCode, o.shippingFee, o.taxableValue, o.cgstAmount, o.sgstAmount, o.igstAmount,
        o.taxAmount, o.estimatedTotal, o.amountPaid, o.amountPending, o.refundedAmount,
        o.paymentMethod, o.razorpayOrderId, o.razorpayPaymentId, o.refundStatus, o.razorpayRefundId,
        o.courierName, o.trackingNumber, o.shippingState, o.shippingPincode, o.shippingAddress,
        o.dispatchedAtIst, o.deliveredAtIst,
        it.lineNo, it.productId, it.productName, it.sku, it.color, it.size, it.hsnCode,
        it.quantity, it.unitPrice, it.discountAmount, it.taxableValue, Number((it.gstRate * 100).toFixed(2)),
        it.cgstAmount, it.sgstAmount, it.igstAmount, it.taxAmount, it.lineTotal,
      ]);
    }
  }

  return buildCsvWithBom(headers, rows);
}

export function buildPaymentsCsvString(bundle: PaymentsExportBundle): string {
  const headers = [
    'Payment Record ID',
    'Order Number',
    'Order UUID',
    'Invoice Number',
    'Payment Date (IST)',
    'Created UTC',
    'Customer Name',
    'Customer Email',
    'Customer Phone',
    'Customer Type',
    'Gateway',
    'Razorpay Order ID',
    'Razorpay Payment ID',
    'Payment Method',
    'Payment Status',
    'Settlement Status',
    'Order Status',
    'Currency',
    'Gross Amount (INR)',
    'Captured Amount (INR)',
    'Tax Amount (INR)',
    'Refunded Amount (INR)',
    'Processing Refund (INR)',
    'Net Collected (INR)',
    'Outstanding (INR)',
    'Refund Status',
    'Razorpay Refund ID',
    'Refund Error',
  ];

  const rows = bundle.payments.map((p) => [
    p.recordId, p.orderNumber, p.orderId, p.invoiceNumber, p.paymentDateIst, p.createdAtUtc,
    p.customerName, p.customerEmail, p.customerPhone, p.customerType,
    p.gateway, p.razorpayOrderId, p.razorpayPaymentId, p.paymentMethod,
    p.paymentStatus, p.settlementStatus, p.orderStatus, p.currency,
    p.grossAmount, p.capturedAmount, p.taxAmount, p.refundAmount,
    p.processingRefundAmount, p.netCollectedAmount, p.outstandingAmount,
    p.refundStatus, p.razorpayRefundId, p.refundError,
  ]);

  return buildCsvWithBom(headers, rows);
}

// ------------------------------------------------------------------------------
// Excel (.xlsx) Workbook Helpers
// ------------------------------------------------------------------------------

function styleSheetHeader(sheet: ExcelJS.Worksheet, columnCount: number) {
  const headerRow = sheet.getRow(1);
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10 };
  headerRow.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF141413' },
  };
  headerRow.alignment = { vertical: 'middle', horizontal: 'left' };
  headerRow.height = 24;
  sheet.views = [{ state: 'frozen', ySplit: 1 }];
  sheet.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: Math.max(1, sheet.rowCount), column: Math.max(1, columnCount) },
  };
}

function safeExcelText(val: unknown): string {
  return sanitizeCsvCell(val);
}

function addSummarySheet(
  wb: ExcelJS.Workbook,
  meta: ExportMetadata,
  stats: Array<[string, string | number]>
) {
  const sheet = wb.addWorksheet('Export Summary');
  sheet.columns = [
    { header: 'Field', key: 'field', width: 32 },
    { header: 'Value', key: 'value', width: 48 },
  ];
  sheet.addRow({ field: 'Store', value: safeExcelText(meta.storeName) });
  sheet.addRow({ field: 'Report Title', value: safeExcelText(meta.reportTitle) });
  sheet.addRow({ field: 'Date Range (IST)', value: safeExcelText(meta.dateRangeLabel) });
  sheet.addRow({ field: 'Date Basis', value: safeExcelText(meta.dateBasisLabel) });
  sheet.addRow({
    field: 'Applied Filters',
    value: safeExcelText(meta.appliedFilters.length > 0 ? meta.appliedFilters.join(' | ') : 'None'),
  });
  sheet.addRow({ field: 'Generated At (IST)', value: safeExcelText(meta.generatedAtIst) });
  sheet.addRow({ field: 'Matching Record Count', value: meta.recordCount });
  for (const [k, v] of stats) {
    const r = sheet.addRow({ field: k, value: typeof v === 'number' ? v : safeExcelText(v) });
    if (typeof v === 'number' && !k.toLowerCase().includes('count')) {
      r.getCell(2).numFmt = '#,##0.00';
    }
  }
  styleSheetHeader(sheet, 2);
}

export async function buildOrdersExcelBuffer(bundle: OrdersExportBundle): Promise<ArrayBuffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = bundle.metadata.storeName || 'Admin Export';
  wb.created = new Date();

  // 1. Orders Sheet (Operational + GST + Reconciliation Flags)
  const wsOrders = wb.addWorksheet('Orders');
  wsOrders.columns = [
    { header: 'Order Number', key: 'orderNumber', width: 16 },
    { header: 'Order UUID', key: 'orderId', width: 38 },
    { header: 'Invoice Number', key: 'invoiceNumber', width: 22 },
    { header: 'Invoice Date', key: 'invoiceDate', width: 14 },
    { header: 'Invoice Status', key: 'invoiceStatus', width: 14 },
    { header: 'Order Date (IST)', key: 'orderDateIst', width: 20 },
    { header: 'Customer Name', key: 'customerName', width: 22 },
    { header: 'Customer Email', key: 'customerEmail', width: 28 },
    { header: 'Customer Phone', key: 'customerPhone', width: 16 },
    { header: 'Account Type', key: 'customerType', width: 14 },
    { header: 'GST Category', key: 'customerGstCategory', width: 12 },
    { header: 'Customer GSTIN', key: 'customerGstin', width: 18 },
    { header: 'Sales Channel', key: 'salesChannel', width: 14 },
    { header: 'Supplier GSTIN', key: 'supplierGstin', width: 18 },
    { header: 'Place of Supply', key: 'placeOfSupply', width: 18 },
    { header: 'POS Code', key: 'placeOfSupplyStateCode', width: 10 },
    { header: 'Order Status', key: 'orderStatus', width: 16 },
    { header: 'Payment Status', key: 'paymentStatus', width: 15 },
    { header: 'Currency', key: 'currency', width: 10 },
    { header: 'Subtotal', key: 'subtotal', width: 14 },
    { header: 'Discount', key: 'discountAmount', width: 14 },
    { header: 'Coupon Code', key: 'couponCode', width: 16 },
    { header: 'Shipping Fee', key: 'shippingFee', width: 14 },
    { header: 'Taxable Value', key: 'taxableValue', width: 14 },
    { header: 'CGST', key: 'cgstAmount', width: 12 },
    { header: 'SGST', key: 'sgstAmount', width: 12 },
    { header: 'IGST', key: 'igstAmount', width: 12 },
    { header: 'Total Tax', key: 'taxAmount', width: 14 },
    { header: 'Order Total', key: 'estimatedTotal', width: 15 },
    { header: 'Amount Paid', key: 'amountPaid', width: 15 },
    { header: 'Amount Pending', key: 'amountPending', width: 15 },
    { header: 'Refunded', key: 'refundedAmount', width: 14 },
    { header: 'Razorpay Order ID', key: 'razorpayOrderId', width: 24 },
    { header: 'Razorpay Payment ID', key: 'razorpayPaymentId', width: 24 },
    { header: 'Reconciliation Flags', key: 'reconciliationFlags', width: 36 },
  ];
  for (const o of bundle.orders) {
    const r = wsOrders.addRow({
      ...o,
      orderNumber: safeExcelText(o.orderNumber),
      customerName: safeExcelText(o.customerName),
      customerEmail: safeExcelText(o.customerEmail),
      customerPhone: safeExcelText(o.customerPhone),
      customerGstCategory: o.customerGstCategory || 'B2C',
      customerGstin: safeExcelText(o.customerGstin || ''),
      salesChannel: o.salesChannel || 'DIRECT',
      couponCode: safeExcelText(o.couponCode),
      reconciliationFlags: safeExcelText(o.reconciliationFlags || ''),
    });
    for (const col of [20, 21, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32]) {
      r.getCell(col).numFmt = '#,##0.00';
    }
  }
  styleSheetHeader(wsOrders, 35);

  // 2. Order Items Sheet
  const wsItems = wb.addWorksheet('Order Items');
  wsItems.columns = [
    { header: 'Order Number', key: 'orderNumber', width: 16 },
    { header: 'Invoice Number', key: 'invoiceNumber', width: 22 },
    { header: 'Line', key: 'lineNo', width: 8 },
    { header: 'Product Name', key: 'productName', width: 32 },
    { header: 'SKU', key: 'sku', width: 20 },
    { header: 'Color', key: 'color', width: 14 },
    { header: 'Size', key: 'size', width: 10 },
    { header: 'HSN', key: 'hsnCode', width: 14 },
    { header: 'UQC', key: 'uqc', width: 8 },
    { header: 'Qty', key: 'quantity', width: 8 },
    { header: 'Unit Price', key: 'unitPrice', width: 14 },
    { header: 'Discount', key: 'discountAmount', width: 14 },
    { header: 'Taxable Value', key: 'taxableValue', width: 14 },
    { header: 'GST Rate', key: 'gstRate', width: 10 },
    { header: 'CGST', key: 'cgstAmount', width: 12 },
    { header: 'SGST', key: 'sgstAmount', width: 12 },
    { header: 'IGST', key: 'igstAmount', width: 12 },
    { header: 'Cess', key: 'cessAmount', width: 10 },
    { header: 'Total Tax', key: 'taxAmount', width: 12 },
    { header: 'Line Total', key: 'lineTotal', width: 14 },
  ];
  for (const it of bundle.items) {
    const r = wsItems.addRow({
      ...it,
      uqc: it.uqc || 'PCS',
      cessAmount: it.cessAmount ?? 0,
      productName: safeExcelText(it.productName),
      sku: safeExcelText(it.sku),
      color: safeExcelText(it.color),
      size: safeExcelText(it.size),
    });
    for (const col of [11, 12, 13, 15, 16, 17, 18, 19, 20]) {
      r.getCell(col).numFmt = '#,##0.00';
    }
    r.getCell(14).numFmt = '0%';
  }
  styleSheetHeader(wsItems, 20);

  // 3. Invoice Sales Register (STRICTLY ISSUED tax invoices only)
  const issuedOrderRows = bundle.orders.filter((o) => o.invoiceStatus === 'ISSUED');
  const issuedOrderIds = new Set(issuedOrderRows.map((o) => o.orderId));
  const issuedItems = bundle.items.filter((it) => issuedOrderIds.has(it.orderId));

  const wsInvReg = wb.addWorksheet('Invoice Sales Register');
  wsInvReg.columns = wsItems.columns.map((c) => ({ ...c }));
  for (const it of issuedItems) {
    const r = wsInvReg.addRow({
      ...it,
      uqc: it.uqc || 'PCS',
      cessAmount: it.cessAmount ?? 0,
      productName: safeExcelText(it.productName),
      sku: safeExcelText(it.sku),
      color: safeExcelText(it.color),
      size: safeExcelText(it.size),
    });
    for (const col of [11, 12, 13, 15, 16, 17, 18, 19, 20]) {
      r.getCell(col).numFmt = '#,##0.00';
    }
    r.getCell(14).numFmt = '0%';
  }
  styleSheetHeader(wsInvReg, 20);

  // 4. Invoice Summary (1 row per ISSUED invoice)
  const wsInvSum = wb.addWorksheet('Invoice Summary');
  wsInvSum.columns = [
    { header: 'Invoice Number', key: 'invoiceNumber', width: 22 },
    { header: 'Invoice Date', key: 'invoiceDate', width: 16 },
    { header: 'FY', key: 'financialYear', width: 10 },
    { header: 'Order Number', key: 'orderNumber', width: 16 },
    { header: 'Customer Name', key: 'customerName', width: 22 },
    { header: 'GST Category', key: 'customerGstCategory', width: 12 },
    { header: 'Customer GSTIN', key: 'customerGstin', width: 18 },
    { header: 'Place of Supply', key: 'placeOfSupply', width: 18 },
    { header: 'POS Code', key: 'placeOfSupplyStateCode', width: 10 },
    { header: 'Taxable Value', key: 'taxableValue', width: 14 },
    { header: 'CGST', key: 'cgstAmount', width: 12 },
    { header: 'SGST', key: 'sgstAmount', width: 12 },
    { header: 'IGST', key: 'igstAmount', width: 12 },
    { header: 'Total Tax', key: 'taxAmount', width: 12 },
    { header: 'Invoice Total', key: 'estimatedTotal', width: 15 },
  ];
  for (const o of issuedOrderRows) {
    const r = wsInvSum.addRow({
      ...o,
      customerGstCategory: o.customerGstCategory || 'B2C',
      customerGstin: safeExcelText(o.customerGstin || 'N/A'),
    });
    for (const col of [10, 11, 12, 13, 14, 15]) {
      r.getCell(col).numFmt = '#,##0.00';
    }
  }
  styleSheetHeader(wsInvSum, 15);

  // 5. Tax Breakdown Sheet (Issued invoices only)
  const wsTax = wb.addWorksheet('Tax Breakdown');
  wsTax.columns = [
    { header: 'Order Number', key: 'orderNumber', width: 16 },
    { header: 'Invoice Number', key: 'invoiceNumber', width: 22 },
    { header: 'Invoice Date', key: 'invoiceDate', width: 16 },
    { header: 'Invoice Status', key: 'invoiceStatus', width: 14 },
    { header: 'Customer Name', key: 'customerName', width: 22 },
    { header: 'Place of Supply', key: 'placeOfSupply', width: 18 },
    { header: 'Tax Type', key: 'taxType', width: 14 },
    { header: 'Taxable Subtotal', key: 'taxableSubtotal', width: 16 },
    { header: 'CGST', key: 'cgstTotal', width: 14 },
    { header: 'SGST', key: 'sgstTotal', width: 14 },
    { header: 'IGST', key: 'igstTotal', width: 14 },
    { header: 'Total Tax', key: 'totalTax', width: 14 },
    { header: 'Invoice Total', key: 'invoiceTotal', width: 16 },
  ];
  for (const t of bundle.taxes) {
    const r = wsTax.addRow({ ...t, customerName: safeExcelText(t.customerName) });
    for (const col of [8, 9, 10, 11, 12, 13]) {
      r.getCell(col).numFmt = '#,##0.00';
    }
  }
  styleSheetHeader(wsTax, 13);

  // 6. HSN Summary (B2B and B2C separated — GSTR-1 Table 12, issued invoices only)
  const wsHsn = wb.addWorksheet('HSN Summary');
  wsHsn.columns = [
    { header: 'Segment (B2B/B2C)', key: 'segment', width: 16 },
    { header: 'HSN Code', key: 'hsnCode', width: 14 },
    { header: 'UQC', key: 'uqc', width: 8 },
    { header: 'Quantity', key: 'qty', width: 10 },
    { header: 'GST Rate', key: 'rate', width: 10 },
    { header: 'Taxable Value', key: 'taxable', width: 14 },
    { header: 'CGST', key: 'cgst', width: 12 },
    { header: 'SGST', key: 'sgst', width: 12 },
    { header: 'IGST', key: 'igst', width: 12 },
    { header: 'Cess', key: 'cess', width: 10 },
    { header: 'Total Value', key: 'total', width: 14 },
  ];
  const hsnMap = new Map<
    string,
    { segment: string; hsnCode: string; uqc: string; qty: number; rate: number; taxable: number; cgst: number; sgst: number; igst: number; cess: number; total: number }
  >();
  for (const it of issuedItems) {
    const seg = it.customerGstCategory || 'B2C';
    const hsn = it.hsnCode || 'MISSING_HSN';
    const uqc = it.uqc || 'PCS';
    const key = `${seg}|${hsn}|${uqc}|${it.gstRate}`;
    const cur = hsnMap.get(key) ?? { segment: seg, hsnCode: hsn, uqc, qty: 0, rate: it.gstRate, taxable: 0, cgst: 0, sgst: 0, igst: 0, cess: 0, total: 0 };
    cur.qty += it.quantity;
    cur.taxable += it.taxableValue;
    cur.cgst += it.cgstAmount;
    cur.sgst += it.sgstAmount;
    cur.igst += it.igstAmount;
    cur.cess += it.cessAmount ?? 0;
    cur.total += it.lineTotal;
    hsnMap.set(key, cur);
  }
  for (const h of hsnMap.values()) {
    const r = wsHsn.addRow({
      ...h,
      taxable: Number(h.taxable.toFixed(2)),
      cgst: Number(h.cgst.toFixed(2)),
      sgst: Number(h.sgst.toFixed(2)),
      igst: Number(h.igst.toFixed(2)),
      cess: Number(h.cess.toFixed(2)),
      total: Number(h.total.toFixed(2)),
    });
    r.getCell(5).numFmt = '0%';
    for (const col of [6, 7, 8, 9, 10, 11]) {
      r.getCell(col).numFmt = '#,##0.00';
    }
  }
  styleSheetHeader(wsHsn, 11);

  // 7. B2C Place of Supply Summary (state-wise & rate-wise)
  const wsB2c = wb.addWorksheet('B2C Place of Supply Summary');
  wsB2c.columns = [
    { header: 'Place of Supply', key: 'pos', width: 22 },
    { header: 'POS State Code', key: 'code', width: 14 },
    { header: 'GST Rate', key: 'rate', width: 10 },
    { header: 'Taxable Value', key: 'taxable', width: 14 },
    { header: 'CGST', key: 'cgst', width: 12 },
    { header: 'SGST', key: 'sgst', width: 12 },
    { header: 'IGST', key: 'igst', width: 12 },
    { header: 'Total Value', key: 'total', width: 14 },
  ];
  const b2cMap = new Map<
    string,
    { pos: string; code: string; rate: number; taxable: number; cgst: number; sgst: number; igst: number; total: number }
  >();
  for (const it of issuedItems) {
    if ((it.customerGstCategory || 'B2C') !== 'B2C') continue;
    const code = it.placeOfSupplyStateCode || '—';
    const key = `${code}|${it.gstRate}`;
    const cur = b2cMap.get(key) ?? { pos: it.placeOfSupply || 'Unknown', code, rate: it.gstRate, taxable: 0, cgst: 0, sgst: 0, igst: 0, total: 0 };
    cur.taxable += it.taxableValue;
    cur.cgst += it.cgstAmount;
    cur.sgst += it.sgstAmount;
    cur.igst += it.igstAmount;
    cur.total += it.lineTotal;
    b2cMap.set(key, cur);
  }
  for (const b of b2cMap.values()) {
    const r = wsB2c.addRow({
      ...b,
      taxable: Number(b.taxable.toFixed(2)),
      cgst: Number(b.cgst.toFixed(2)),
      sgst: Number(b.sgst.toFixed(2)),
      igst: Number(b.igst.toFixed(2)),
      total: Number(b.total.toFixed(2)),
    });
    r.getCell(3).numFmt = '0%';
    for (const col of [4, 5, 6, 7, 8]) {
      r.getCell(col).numFmt = '#,##0.00';
    }
  }
  styleSheetHeader(wsB2c, 8);

  // 8. Documents Issued (GSTR-1 Table 13)
  const wsDocs = wb.addWorksheet('Documents Issued');
  wsDocs.columns = [
    { header: 'Document Type', key: 'documentType', width: 28 },
    { header: 'Series Prefix', key: 'seriesPrefix', width: 20 },
    { header: 'Serial From', key: 'serialFrom', width: 22 },
    { header: 'Serial To', key: 'serialTo', width: 22 },
    { header: 'Total Issued', key: 'totalIssued', width: 14 },
    { header: 'Cancelled', key: 'cancelled', width: 12 },
    { header: 'Net Issued', key: 'netIssued', width: 12 },
  ];
  const allInvoiced = bundle.orders.filter((o) => Boolean(o.invoiceNumber));
  if (allInvoiced.length > 0) {
    const sortedInv = [...allInvoiced].sort(
      (a, b) => (a.sequenceNumber ?? 0) - (b.sequenceNumber ?? 0)
    );
    const cancelledInv = sortedInv.filter((i) => i.invoiceStatus === 'CANCELLED').length;
    wsDocs.addRow({
      documentType: 'Invoices for outward supply',
      seriesPrefix: sortedInv[0].invoiceNumber.replace(/[0-9]+$/, ''),
      serialFrom: sortedInv[0].invoiceNumber,
      serialTo: sortedInv[sortedInv.length - 1].invoiceNumber,
      totalIssued: sortedInv.length,
      cancelled: cancelledInv,
      netIssued: sortedInv.length - cancelledInv,
    });
  }
  styleSheetHeader(wsDocs, 7);

  // 9. Payment Transactions Sheet (separate payment reconciliation)
  const wsOrdersPay = wb.addWorksheet('Payment Transactions');
  wsOrdersPay.columns = [
    { header: 'Order Number', key: 'orderNumber', width: 16 },
    { header: 'Invoice Number', key: 'invoiceNumber', width: 22 },
    { header: 'Payment Date (IST)', key: 'paymentDateIst', width: 20 },
    { header: 'Gateway', key: 'gateway', width: 12 },
    { header: 'Razorpay Order ID', key: 'razorpayOrderId', width: 24 },
    { header: 'Razorpay Payment ID', key: 'razorpayPaymentId', width: 24 },
    { header: 'Method', key: 'paymentMethod', width: 16 },
    { header: 'Payment Status', key: 'paymentStatus', width: 15 },
    { header: 'Settlement Status', key: 'settlementStatus', width: 18 },
    { header: 'Gross Amount', key: 'grossAmount', width: 14 },
    { header: 'Captured Amount', key: 'capturedAmount', width: 15 },
    { header: 'Refunded Amount', key: 'refundAmount', width: 15 },
    { header: 'Net Collected', key: 'netCollectedAmount', width: 15 },
    { header: 'Outstanding', key: 'outstandingAmount', width: 14 },
  ];
  for (const p of bundle.payments) {
    const r = wsOrdersPay.addRow({
      ...p,
      orderNumber: safeExcelText(p.orderNumber),
      invoiceNumber: safeExcelText(p.invoiceNumber),
      paymentMethod: safeExcelText(p.paymentMethod),
    });
    for (const col of [10, 11, 12, 13, 14]) {
      r.getCell(col).numFmt = '#,##0.00';
    }
  }
  styleSheetHeader(wsOrdersPay, 14);

  // 10. Shipping & Dispatch Sheet (preserved operational sheet)
  const wsShip = wb.addWorksheet('Shipping & Dispatch');
  wsShip.columns = [
    { header: 'Order Number', key: 'orderNumber', width: 16 },
    { header: 'Order Status', key: 'orderStatus', width: 16 },
    { header: 'Courier', key: 'courierName', width: 20 },
    { header: 'Tracking Number', key: 'trackingNumber', width: 22 },
    { header: 'Tracking URL', key: 'trackingUrl', width: 32 },
    { header: 'Shipping State', key: 'shippingState', width: 18 },
    { header: 'Pincode', key: 'shippingPincode', width: 12 },
    { header: 'Shipping Address', key: 'shippingAddress', width: 42 },
    { header: 'Dispatched At (IST)', key: 'dispatchedAtIst', width: 20 },
    { header: 'Delivered At (IST)', key: 'deliveredAtIst', width: 20 },
  ];
  for (const o of bundle.orders) {
    wsShip.addRow({
      orderNumber: safeExcelText(o.orderNumber),
      orderStatus: safeExcelText(o.orderStatus),
      courierName: safeExcelText(o.courierName),
      trackingNumber: safeExcelText(o.trackingNumber),
      trackingUrl: safeExcelText(o.trackingUrl),
      shippingState: safeExcelText(o.shippingState),
      shippingPincode: safeExcelText(o.shippingPincode),
      shippingAddress: safeExcelText(o.shippingAddress),
      dispatchedAtIst: safeExcelText(o.dispatchedAtIst),
      deliveredAtIst: safeExcelText(o.deliveredAtIst),
    });
  }
  styleSheetHeader(wsShip, 10);

  // 11. Refunds and Credit Notes (explicitly distinguished)
  const wsRef = wb.addWorksheet('Refunds and Credit Notes');
  wsRef.columns = [
    { header: 'Record Type', key: 'recordType', width: 18 },
    { header: 'Reference ID', key: 'refId', width: 28 },
    { header: 'Order / Invoice', key: 'linkedRef', width: 22 },
    { header: 'Gateway / Orig. Ref', key: 'secondaryRef', width: 24 },
    { header: 'Amount', key: 'amount', width: 14 },
    { header: 'Status', key: 'status', width: 14 },
    { header: 'Date (IST)', key: 'dateIst', width: 20 },
    { header: 'Reason / Notes', key: 'notes', width: 32 },
  ];
  for (const rf of bundle.refunds) {
    const r = wsRef.addRow({
      recordType: 'RAZORPAY_REFUND',
      refId: safeExcelText(rf.razorpayRefundId || rf.refundId),
      linkedRef: safeExcelText(rf.orderNumber),
      secondaryRef: safeExcelText(rf.razorpayPaymentId),
      amount: rf.amount,
      status: safeExcelText(rf.status),
      dateIst: safeExcelText(rf.completedAtIst || rf.initiatedAtIst),
      notes: safeExcelText(rf.notes || rf.failureReason || 'Payment refund (NOT a GST credit note)'),
    });
    r.getCell(5).numFmt = '#,##0.00';
  }
  for (const cn of bundle.creditNotes ?? []) {
    const r = wsRef.addRow({
      recordType: 'GST_CREDIT_NOTE',
      refId: safeExcelText(cn.creditNoteNumber),
      linkedRef: safeExcelText(cn.originalInvoiceNumber),
      secondaryRef: safeExcelText(cn.customerGstin || 'B2C'),
      amount: cn.totalAdjustment,
      status: safeExcelText(cn.status),
      dateIst: safeExcelText(cn.creditNoteDate),
      notes: safeExcelText(cn.reason),
    });
    r.getCell(5).numFmt = '#,##0.00';
  }
  styleSheetHeader(wsRef, 8);

  // 11. Export Summary Sheet (strictly separates Issued GST Totals vs Operational Order Totals)
  const issuedTaxable = issuedOrderRows.reduce((s, o) => s + o.taxableValue, 0);
  const issuedCgst = issuedOrderRows.reduce((s, o) => s + o.cgstAmount, 0);
  const issuedSgst = issuedOrderRows.reduce((s, o) => s + o.sgstAmount, 0);
  const issuedIgst = issuedOrderRows.reduce((s, o) => s + o.igstAmount, 0);
  const issuedTotalTax = issuedOrderRows.reduce((s, o) => s + o.taxAmount, 0);
  const issuedTotalValue = issuedOrderRows.reduce((s, o) => s + o.estimatedTotal, 0);

  const totalOrdered = bundle.orders.reduce((s, o) => s + o.estimatedTotal, 0);
  const totalShipping = bundle.orders.reduce((s, o) => s + o.shippingFee, 0);
  const totalPaid = bundle.orders.reduce((s, o) => s + o.amountPaid, 0);
  const totalRefunded = bundle.refunds
    .filter((r) => r.status === 'SUCCESSFUL')
    .reduce((s, r) => s + r.amount, 0);
  const flaggedOrdersCount = bundle.orders.filter(
    (o) => (o.reconciliationFlags ?? '').trim().length > 0
  ).length;
  const missingHsnLinesCount = bundle.items.filter((it) => it.hsnMissing || it.hsnCode === 'MISSING_HSN').length;

  const issuedCreditNotes = (bundle.creditNotes ?? []).filter((c) => c.status === 'ISSUED');
  const cnTaxableAdj = issuedCreditNotes.reduce((s, c) => s + c.taxableAdjustment, 0);
  const cnTaxAdj = issuedCreditNotes.reduce(
    (s, c) => s + c.cgstAdjustment + c.sgstAdjustment + c.igstAdjustment + c.cessAdjustment,
    0
  );
  const cnTotalAdj = issuedCreditNotes.reduce((s, c) => s + c.totalAdjustment, 0);

  addSummarySheet(wb, bundle.metadata, [
    ['--- ISSUED TAX INVOICES (GST RETURN BASIS — INCL. UNPAID ISSUED) ---', ''],
    ['Issued Invoices Count', issuedOrderRows.length],
    ['Issued Taxable Value (INR)', Number(issuedTaxable.toFixed(2))],
    ['Issued CGST (INR)', Number(issuedCgst.toFixed(2))],
    ['Issued SGST (INR)', Number(issuedSgst.toFixed(2))],
    ['Issued IGST (INR)', Number(issuedIgst.toFixed(2))],
    ['Issued Total GST (INR)', Number(issuedTotalTax.toFixed(2))],
    ['Issued Invoice Value (INR)', Number(issuedTotalValue.toFixed(2))],
    ['Issued GST Credit Notes Count', issuedCreditNotes.length],
    ['Credit Notes Taxable Adjustment (INR)', Number(cnTaxableAdj.toFixed(2))],
    ['Credit Notes GST Adjustment (INR)', Number(cnTaxAdj.toFixed(2))],
    ['Credit Notes Total Adjustment (INR)', Number(cnTotalAdj.toFixed(2))],
    ['Net Taxable Value After Credit Notes (INR)', Number((issuedTaxable - cnTaxableAdj).toFixed(2))],
    ['Net GST After Credit Notes (INR)', Number((issuedTotalTax - cnTaxAdj).toFixed(2))],
    ['--- OPERATIONAL ORDER TOTALS (NOT GST TURNOVER) ---', ''],
    ['Total Orders Count (incl. uninvoiced/cancelled)', bundle.orders.length],
    ['Total Order Line Items Count', bundle.items.length],
    ['Total Gross Order Value (INR)', Number(totalOrdered.toFixed(2))],
    ['Total Shipping Fee (INR)', Number(totalShipping.toFixed(2))],
    ['Total Captured Payments (INR)', Number(totalPaid.toFixed(2))],
    ['Total Successful Razorpay Refunds (INR)', Number(totalRefunded.toFixed(2))],
    ['--- RECONCILIATION FLAGS ---', ''],
    ['Orders Requiring Review Count', flaggedOrdersCount],
    ['Line Items Missing Valid HSN Count', missingHsnLinesCount],
  ]);

  return await wb.xlsx.writeBuffer();
}

export async function buildPaymentsExcelBuffer(bundle: PaymentsExportBundle): Promise<ArrayBuffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = bundle.metadata.storeName || 'Admin Export';
  wb.created = new Date();

  const wsPay = wb.addWorksheet('Payment Transactions');
  wsPay.columns = [
    { header: 'Order Number', key: 'orderNumber', width: 16 },
    { header: 'Invoice Number', key: 'invoiceNumber', width: 22 },
    { header: 'Payment Date (IST)', key: 'paymentDateIst', width: 20 },
    { header: 'Customer Name', key: 'customerName', width: 22 },
    { header: 'Customer Email', key: 'customerEmail', width: 28 },
    { header: 'Customer Type', key: 'customerType', width: 14 },
    { header: 'Gateway', key: 'gateway', width: 12 },
    { header: 'Razorpay Order ID', key: 'razorpayOrderId', width: 24 },
    { header: 'Razorpay Payment ID', key: 'razorpayPaymentId', width: 24 },
    { header: 'Method', key: 'paymentMethod', width: 16 },
    { header: 'Payment Status', key: 'paymentStatus', width: 15 },
    { header: 'Settlement Status', key: 'settlementStatus', width: 18 },
    { header: 'Gross Amount', key: 'grossAmount', width: 14 },
    { header: 'Captured Amount', key: 'capturedAmount', width: 15 },
    { header: 'Tax Amount', key: 'taxAmount', width: 14 },
    { header: 'Refunded Amount', key: 'refundAmount', width: 15 },
    { header: 'Net Collected', key: 'netCollectedAmount', width: 15 },
    { header: 'Outstanding', key: 'outstandingAmount', width: 14 },
    { header: 'Refund Status', key: 'refundStatus', width: 14 },
  ];
  for (const p of bundle.payments) {
    const r = wsPay.addRow({
      ...p,
      customerName: safeExcelText(p.customerName),
      customerEmail: safeExcelText(p.customerEmail),
    });
    for (const col of [13, 14, 15, 16, 17, 18]) {
      r.getCell(col).numFmt = '#,##0.00';
    }
  }
  styleSheetHeader(wsPay, 19);

  // 2. Linked Orders Sheet
  const wsLinked = wb.addWorksheet('Linked Orders');
  wsLinked.columns = [
    { header: 'Order Number', key: 'orderNumber', width: 16 },
    { header: 'Invoice Number', key: 'invoiceNumber', width: 22 },
    { header: 'Order Date (IST)', key: 'orderDateIst', width: 20 },
    { header: 'Customer Name', key: 'customerName', width: 22 },
    { header: 'Customer Type', key: 'customerType', width: 14 },
    { header: 'Order Status', key: 'orderStatus', width: 16 },
    { header: 'Payment Status', key: 'paymentStatus', width: 15 },
    { header: 'Subtotal', key: 'subtotal', width: 14 },
    { header: 'Discount', key: 'discountAmount', width: 14 },
    { header: 'Shipping Fee', key: 'shippingFee', width: 14 },
    { header: 'Total Tax', key: 'taxAmount', width: 14 },
    { header: 'Order Total', key: 'estimatedTotal', width: 15 },
    { header: 'Amount Paid', key: 'amountPaid', width: 15 },
    { header: 'Refunded', key: 'refundedAmount', width: 14 },
  ];
  for (const o of bundle.linkedOrders) {
    const r = wsLinked.addRow({
      ...o,
      orderNumber: safeExcelText(o.orderNumber),
      customerName: safeExcelText(o.customerName),
    });
    for (const col of [8, 9, 10, 11, 12, 13, 14]) {
      r.getCell(col).numFmt = '#,##0.00';
    }
  }
  styleSheetHeader(wsLinked, 14);

  // 3. Refund Details Sheet
  const wsRef = wb.addWorksheet('Refund Details');
  wsRef.columns = [
    { header: 'Refund ID', key: 'refundId', width: 38 },
    { header: 'Order Number', key: 'orderNumber', width: 16 },
    { header: 'Razorpay Payment ID', key: 'razorpayPaymentId', width: 24 },
    { header: 'Razorpay Refund ID', key: 'razorpayRefundId', width: 24 },
    { header: 'Amount', key: 'amount', width: 14 },
    { header: 'Status', key: 'status', width: 14 },
    { header: 'Initiated (IST)', key: 'initiatedAtIst', width: 20 },
    { header: 'Completed (IST)', key: 'completedAtIst', width: 20 },
    { header: 'Failure Reason', key: 'failureReason', width: 28 },
  ];
  for (const rf of bundle.refunds) {
    const r = wsRef.addRow({ ...rf, failureReason: safeExcelText(rf.failureReason) });
    r.getCell(5).numFmt = '#,##0.00';
  }
  styleSheetHeader(wsRef, 9);

  const capturedTotal = bundle.payments.reduce((s, p) => s + p.capturedAmount, 0);
  const refundedTotal = bundle.payments.reduce((s, p) => s + p.refundAmount, 0);
  const netCollectedTotal = bundle.payments.reduce((s, p) => s + p.netCollectedAmount, 0);
  const outstandingTotal = bundle.payments.reduce((s, p) => s + p.outstandingAmount, 0);
  const taxTotal = bundle.payments
    .filter((p) => p.paymentStatus === 'PAID')
    .reduce((s, p) => s + p.taxAmount, 0);

  // 4. Reconciliation Summary Sheet
  const wsRecon = wb.addWorksheet('Reconciliation Summary');
  wsRecon.columns = [
    { header: 'Settlement Status', key: 'status', width: 24 },
    { header: 'Transaction Count', key: 'count', width: 18 },
    { header: 'Gross Amount (INR)', key: 'gross', width: 18 },
    { header: 'Captured Amount (INR)', key: 'captured', width: 20 },
    { header: 'Refunded Amount (INR)', key: 'refunded', width: 20 },
    { header: 'Net Collected (INR)', key: 'net', width: 18 },
  ];
  const bySettlement = new Map<
    string,
    { count: number; gross: number; captured: number; refunded: number; net: number }
  >();
  for (const p of bundle.payments) {
    const key = p.settlementStatus || p.paymentStatus || 'UNKNOWN';
    const cur = bySettlement.get(key) ?? { count: 0, gross: 0, captured: 0, refunded: 0, net: 0 };
    cur.count += 1;
    cur.gross += p.grossAmount;
    cur.captured += p.capturedAmount;
    cur.refunded += p.refundAmount;
    cur.net += p.netCollectedAmount;
    bySettlement.set(key, cur);
  }
  for (const [status, agg] of bySettlement.entries()) {
    const r = wsRecon.addRow({
      status: safeExcelText(status),
      count: agg.count,
      gross: Number(agg.gross.toFixed(2)),
      captured: Number(agg.captured.toFixed(2)),
      refunded: Number(agg.refunded.toFixed(2)),
      net: Number(agg.net.toFixed(2)),
    });
    for (const col of [3, 4, 5, 6]) {
      r.getCell(col).numFmt = '#,##0.00';
    }
  }
  styleSheetHeader(wsRecon, 6);

  // 5. Export Summary Sheet
  addSummarySheet(wb, bundle.metadata, [
    ['Total Transactions Count', bundle.payments.length],
    ['Successful Captures Count', bundle.payments.filter((p) => p.paymentStatus === 'PAID').length],
    ['Pending Count', bundle.payments.filter((p) => p.paymentStatus === 'PENDING').length],
    ['Failed / Cancelled Count', bundle.payments.filter((p) => ['FAILED', 'CANCELLED'].includes(p.paymentStatus)).length],
    ['Total Captured Amount (INR)', capturedTotal],
    ['Total Refunded Amount (INR)', refundedTotal],
    ['Net Collected Amount (INR)', netCollectedTotal],
    ['Total Outstanding Amount (INR)', outstandingTotal],
    ['GST on Paid Payments (INR)', taxTotal],
  ]);

  return await wb.xlsx.writeBuffer();
}

// ------------------------------------------------------------------------------
// Multi-Page Structured PDF Generators (Landscape A4 via pdf-lib)
// ------------------------------------------------------------------------------

function pdfSafe(input: unknown): string {
  return String(input ?? '')
    .replace(/₹/g, 'Rs. ')
    .replace(/[—–]/g, '-')
    .replace(/•/g, '|')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function fmtRs(amount: number): string {
  const val = Number.isFinite(amount) ? amount : 0;
  return `Rs. ${val.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function truncateText(text: string, font: PDFFont, size: number, maxWidth: number): string {
  const clean = pdfSafe(text);
  if (font.widthOfTextAtSize(clean, size) <= maxWidth) return clean;
  let cut = clean;
  while (cut.length > 0 && font.widthOfTextAtSize(`${cut}...`, size) > maxWidth) {
    cut = cut.slice(0, -1);
  }
  return cut ? `${cut}...` : '';
}

interface PdfColumnDef {
  label: string;
  x: number;
  width: number;
  align?: 'left' | 'right';
}

async function generateLandscapeReportPdf(params: {
  meta: ExportMetadata;
  summaryCards: Array<{ label: string; value: string }>;
  columns: PdfColumnDef[];
  rows: string[][];
}): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(pdfSafe(params.meta.reportTitle));
  pdfDoc.setAuthor(pdfSafe(params.meta.storeName || 'Elavin Fashion Hub'));
  pdfDoc.setSubject(pdfSafe(`${params.meta.reportTitle} (${params.meta.dateRangeLabel})`));
  pdfDoc.setCreator('Elavin Fashion Hub Admin Export');
  pdfDoc.setCreationDate(new Date());
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const PAGE_W = 841.89; // A4 landscape
  const PAGE_H = 595.28;
  const M = 28;
  const CONTENT_W = PAGE_W - M * 2;
  const BOTTOM = 36;

  const BLACK = rgb(0.08, 0.08, 0.08);
  const MUTED = rgb(0.4, 0.39, 0.37);
  const BORDER = rgb(0.85, 0.84, 0.81);
  const BG = rgb(0.97, 0.96, 0.94);

  let page: PDFPage = pdfDoc.addPage([PAGE_W, PAGE_H]);
  let y = PAGE_H - M;

  const drawHeader = (isContinuation: boolean) => {
    const title = params.meta.storeName
      ? `${pdfSafe(params.meta.storeName)} — ${pdfSafe(params.meta.reportTitle)}`
      : pdfSafe(params.meta.reportTitle);
    page.drawText(isContinuation ? `${title} (Continued)` : title, {
      x: M,
      y,
      size: isContinuation ? 10 : 13,
      font: fontBold,
      color: BLACK,
    });
    page.drawText(`Generated: ${pdfSafe(params.meta.generatedAtIst)} IST`, {
      x: PAGE_W - M - font.widthOfTextAtSize(`Generated: ${pdfSafe(params.meta.generatedAtIst)} IST`, 7.5),
      y,
      size: 7.5,
      font,
      color: MUTED,
    });
    y -= 13;
    const sub = `Date Range (${pdfSafe(params.meta.dateBasisLabel)}, IST): ${pdfSafe(params.meta.dateRangeLabel)}  |  Filters: ${pdfSafe(params.meta.appliedFilters.join(', ') || 'None')}  |  Records: ${params.meta.recordCount}`;
    page.drawText(truncateText(sub, font, 7.5, CONTENT_W), { x: M, y, size: 7.5, font, color: MUTED });
    y -= 10;
    page.drawLine({ start: { x: M, y }, end: { x: PAGE_W - M, y }, thickness: 1, color: BLACK });
    y -= 12;
  };

  const drawTableHeader = () => {
    page.drawRectangle({ x: M, y: y - 13, width: CONTENT_W, height: 17, color: BLACK });
    for (const col of params.columns) {
      const txt = pdfSafe(col.label);
      const w = fontBold.widthOfTextAtSize(txt, 7);
      const tx = col.align === 'right' ? col.x + col.width - w : col.x;
      page.drawText(txt, { x: tx, y: y - 8, size: 7, font: fontBold, color: rgb(1, 1, 1) });
    }
    y -= 20;
  };

  drawHeader(false);

  // Summary cards row
  const cardGap = 8;
  const cardCount = params.summaryCards.length;
  const cardW = (CONTENT_W - cardGap * (cardCount - 1)) / Math.max(1, cardCount);
  for (let i = 0; i < cardCount; i += 1) {
    const cx = M + i * (cardW + cardGap);
    page.drawRectangle({ x: cx, y: y - 30, width: cardW, height: 34, color: BG, borderColor: BORDER, borderWidth: 0.6 });
    page.drawText(truncateText(params.summaryCards[i].label.toUpperCase(), fontBold, 6, cardW - 10), {
      x: cx + 6,
      y: y - 8,
      size: 6,
      font: fontBold,
      color: MUTED,
    });
    page.drawText(truncateText(params.summaryCards[i].value, fontBold, 9, cardW - 10), {
      x: cx + 6,
      y: y - 22,
      size: 9,
      font: fontBold,
      color: BLACK,
    });
  }
  y -= 42;

  drawTableHeader();

  for (let rIdx = 0; rIdx < params.rows.length; rIdx += 1) {
    if (y - 16 < BOTTOM) {
      page = pdfDoc.addPage([PAGE_W, PAGE_H]);
      y = PAGE_H - M;
      drawHeader(true);
      drawTableHeader();
    }
    const row = params.rows[rIdx];
    if (rIdx % 2 === 1) {
      page.drawRectangle({ x: M, y: y - 4, width: CONTENT_W, height: 14, color: BG });
    }
    for (let c = 0; c < params.columns.length; c += 1) {
      const col = params.columns[c];
      const txt = truncateText(row[c] ?? '', font, 6.8, col.width - 2);
      const w = font.widthOfTextAtSize(txt, 6.8);
      const tx = col.align === 'right' ? col.x + col.width - w : col.x;
      page.drawText(txt, { x: tx, y, size: 6.8, font, color: BLACK });
    }
    y -= 14;
  }

  const pages = pdfDoc.getPages();
  pages.forEach((p, idx) => {
    const label = `Page ${idx + 1} of ${pages.length}`;
    p.drawText(label, {
      x: PAGE_W - M - font.widthOfTextAtSize(label, 7),
      y: 16,
      size: 7,
      font,
      color: MUTED,
    });
    p.drawText('Note: Full Unicode/Tamil text and nested line-item tables are preserved in CSV and Excel (.xlsx) exports.', {
      x: M,
      y: 16,
      size: 6.5,
      font,
      color: MUTED,
    });
  });

  return await pdfDoc.save();
}

export async function buildOrdersPdfBytes(bundle: OrdersExportBundle): Promise<Uint8Array> {
  const totalGross = bundle.orders.reduce((s, o) => s + o.estimatedTotal, 0);
  const totalTax = bundle.orders.reduce((s, o) => s + o.taxAmount, 0);
  const totalPaid = bundle.orders.reduce((s, o) => s + o.amountPaid, 0);
  const paidCount = bundle.orders.filter((o) => o.paymentStatus === 'PAID').length;
  const cancelledCount = bundle.orders.filter((o) => o.orderStatus === 'CANCELLED').length;

  return generateLandscapeReportPdf({
    meta: bundle.metadata,
    summaryCards: [
      { label: 'Total Orders', value: String(bundle.orders.length) },
      { label: 'Paid Orders', value: String(paidCount) },
      { label: 'Cancelled', value: String(cancelledCount) },
      { label: 'Gross Order Value', value: fmtRs(totalGross) },
      { label: 'Total GST', value: fmtRs(totalTax) },
      { label: 'Total Paid', value: fmtRs(totalPaid) },
    ],
    columns: [
      { label: 'Order Ref', x: 30, width: 72 },
      { label: 'Date (IST)', x: 106, width: 82 },
      { label: 'Customer', x: 192, width: 92 },
      { label: 'Type', x: 288, width: 48 },
      { label: 'Order Status', x: 340, width: 78 },
      { label: 'Payment', x: 422, width: 52 },
      { label: 'Invoice No.', x: 478, width: 92 },
      { label: 'Subtotal', x: 574, width: 58, align: 'right' },
      { label: 'GST', x: 636, width: 50, align: 'right' },
      { label: 'Shipping', x: 690, width: 50, align: 'right' },
      { label: 'Total', x: 744, width: 68, align: 'right' },
    ],
    rows: bundle.orders.map((o) => [
      o.orderNumber,
      o.orderDateIst,
      o.customerName,
      o.customerType,
      o.orderStatus.replace(/_/g, ' '),
      o.paymentStatus,
      o.invoiceNumber || '-',
      o.subtotal.toFixed(2),
      o.taxAmount.toFixed(2),
      o.shippingFee.toFixed(2),
      o.estimatedTotal.toFixed(2),
    ]),
  });
}

export async function buildPaymentsPdfBytes(bundle: PaymentsExportBundle): Promise<Uint8Array> {
  const captured = bundle.payments.reduce((s, p) => s + p.capturedAmount, 0);
  const refunded = bundle.payments.reduce((s, p) => s + p.refundAmount, 0);
  const net = bundle.payments.reduce((s, p) => s + p.netCollectedAmount, 0);
  const okCount = bundle.payments.filter((p) => p.paymentStatus === 'PAID').length;
  const failCount = bundle.payments.filter((p) => ['FAILED', 'CANCELLED'].includes(p.paymentStatus)).length;

  return generateLandscapeReportPdf({
    meta: bundle.metadata,
    summaryCards: [
      { label: 'Transactions', value: String(bundle.payments.length) },
      { label: 'Captured Count', value: String(okCount) },
      { label: 'Failed / Cancel', value: String(failCount) },
      { label: 'Amount Captured', value: fmtRs(captured) },
      { label: 'Total Refunded', value: fmtRs(refunded) },
      { label: 'Net Collected', value: fmtRs(net) },
    ],
    columns: [
      { label: 'Order Ref', x: 30, width: 72 },
      { label: 'Payment Date', x: 106, width: 82 },
      { label: 'Customer', x: 192, width: 92 },
      { label: 'Razorpay Payment ID', x: 288, width: 112 },
      { label: 'Method', x: 404, width: 64 },
      { label: 'Status', x: 472, width: 76 },
      { label: 'Gross', x: 552, width: 62, align: 'right' },
      { label: 'Captured', x: 618, width: 62, align: 'right' },
      { label: 'Refunded', x: 684, width: 62, align: 'right' },
      { label: 'Net', x: 750, width: 62, align: 'right' },
    ],
    rows: bundle.payments.map((p) => [
      p.orderNumber,
      p.paymentDateIst,
      p.customerName,
      p.razorpayPaymentId || '-',
      p.paymentMethod,
      p.settlementStatus.replace(/_/g, ' '),
      p.grossAmount.toFixed(2),
      p.capturedAmount.toFixed(2),
      p.refundAmount.toFixed(2),
      p.netCollectedAmount.toFixed(2),
    ]),
  });
}

// ------------------------------------------------------------------------------
// Authoritative Export MIME Types & Hardened Browser Download Helper
// ------------------------------------------------------------------------------

export const EXPORT_MIME_TYPES = {
  csv: 'text/csv;charset=utf-8',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  pdf: 'application/pdf',
} as const;

const ALLOWED_EXPORT_EXTENSIONS = ['.csv', '.xlsx', '.pdf'] as const;

export function createExportBlob(
  format: 'csv' | 'xlsx' | 'pdf',
  payload: string | ArrayBuffer | Uint8Array
): Blob {
  if (format === 'csv') {
    if (typeof payload !== 'string') {
      throw new Error('CSV export payload must be a UTF-8 string.');
    }
    return new Blob([payload], { type: EXPORT_MIME_TYPES.csv });
  }
  if (typeof payload === 'string') {
    throw new Error(`${format.toUpperCase()} export payload must be binary bytes.`);
  }
  const bytes = payload instanceof Uint8Array ? payload : new Uint8Array(payload);
  if (bytes.byteLength === 0) {
    throw new Error(`${format.toUpperCase()} export generated an empty file.`);
  }
  // Verify magic bytes before offering file to browser
  if (format === 'xlsx' && !(bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04)) {
    throw new Error('Generated Excel file failed XLSX ZIP signature validation.');
  }
  if (format === 'pdf' && !(bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46)) {
    throw new Error('Generated PDF file failed %PDF signature validation.');
  }
  return new Blob([bytes as BlobPart], { type: EXPORT_MIME_TYPES[format] });
}

export function triggerBrowserDownload(blob: Blob, filename: string): void {
  const lower = filename.trim().toLowerCase();
  if (!ALLOWED_EXPORT_EXTENSIONS.some((ext) => lower.endsWith(ext))) {
    throw new Error(`Invalid export file extension for "${filename}". Expected .csv, .xlsx, or .pdf.`);
  }
  if (!blob || blob.size === 0) {
    throw new Error('Cannot download an empty export file.');
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.style.display = 'none';
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 10000);
}
