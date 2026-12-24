// ==============================================================================
// ELAVIN FASHION HUB — Monthly GST (GSTR-1 Supporting) Export Builders
// Reuses @/lib/gst/gst-engine aggregators and ExcelJS.
// Generates genuine 6-sheet .xlsx workbooks and UTF-8 BOM .csv Sales Registers.
// NOTE: This prepares accountant-ready supporting records — NOT a GST Portal
// JSON/Offline-Tool upload file unless formatted separately for the GST Portal.
// ==============================================================================

import ExcelJS from 'exceljs';
import {
  buildB2cStateWiseSummary,
  buildDocumentsIssuedSummary,
  buildHsnSummaryBySegment,
  type GstSalesLineInput,
} from '@/lib/gst/gst-engine';
import { escapeCsvValue } from './export-serializers';

export interface GstSalesRegisterRow {
  // Supplier
  supplierLegalName: string;
  supplierGstin: string;
  supplierState: string;
  supplierStateCode: string;
  // Invoice
  invoiceNumber: string;
  invoiceDate: string;
  financialYear: string;
  orderNumber: string;
  invoiceStatus: string;
  sequenceNumber: number;
  salesChannel: string;
  // Customer
  customerName: string;
  customerGstin: string;
  customerGstCategory: 'B2B' | 'B2C';
  billingState: string;
  deliveryState: string;
  placeOfSupply: string;
  placeOfSupplyStateCode: string;
  // Product
  productName: string;
  sku: string;
  hsnCode: string;
  productDescription: string;
  uqc: string;
  quantity: number;
  unitPrice: number;
  grossItemValue: number;
  discount: number;
  taxableValue: number;
  gstRatePercent: number;
  // Tax Breakup
  cgstRatePercent: number;
  cgstAmount: number;
  sgstRatePercent: number;
  sgstAmount: number;
  igstRatePercent: number;
  igstAmount: number;
  cessRatePercent: number;
  cessAmount: number;
  shippingCharges: number;
  shippingTax: number;
  totalTax: number;
  invoiceTotal: number;
}

export interface GstInvoiceSummaryRow {
  invoiceNumber: string;
  invoiceDate: string;
  financialYear: string;
  orderNumber: string;
  invoiceStatus: string;
  sequenceNumber: number;
  salesChannel: string;
  customerName: string;
  customerGstin: string;
  customerGstCategory: 'B2B' | 'B2C';
  placeOfSupply: string;
  placeOfSupplyStateCode: string;
  totalQuantity: number;
  taxableValue: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  cessAmount: number;
  shippingCharges: number;
  totalTax: number;
  invoiceTotal: number;
}

export interface GstCreditNoteRow {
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

export interface MonthlyGstExportBundle {
  storeName: string;
  returnPeriodLabel: string;
  financialYear: string;
  generatedAtIst: string;
  salesRows: GstSalesRegisterRow[];
  invoiceSummaries: GstInvoiceSummaryRow[];
  creditNotes: GstCreditNoteRow[];
}

function styleHeader(ws: ExcelJS.Worksheet, cols: number) {
  const row = ws.getRow(1);
  row.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10 };
  row.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF141413' } };
  row.height = 24;
  ws.views = [{ state: 'frozen', ySplit: 1 }];
  ws.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: Math.max(1, ws.rowCount), column: Math.max(1, cols) },
  };
}

function toSalesLineInputs(rows: readonly GstSalesRegisterRow[]): GstSalesLineInput[] {
  return rows.map((r) => ({
    customerGstCategory: r.customerGstCategory,
    hsnCode: r.hsnCode,
    description: r.productDescription || r.productName,
    uqc: r.uqc,
    quantity: r.quantity,
    gstRatePercent: r.gstRatePercent,
    taxableValue: r.taxableValue,
    cgstAmount: r.cgstAmount,
    sgstAmount: r.sgstAmount,
    igstAmount: r.igstAmount,
    cessAmount: r.cessAmount,
    totalValue: r.taxableValue + r.totalTax,
    placeOfSupply: r.placeOfSupply,
    placeOfSupplyStateCode: r.placeOfSupplyStateCode,
  }));
}

export function buildMonthlyGstCsvString(bundle: MonthlyGstExportBundle): string {
  const headers = [
    'Supplier Legal Name', 'Supplier GSTIN', 'Supplier State', 'Supplier State Code',
    'Invoice Number', 'Invoice Date', 'Financial Year', 'Order Number', 'Invoice Status', 'Sales Channel',
    'Customer Name', 'Customer GSTIN', 'Customer GST Category',
    'Billing State', 'Delivery State', 'Place of Supply', 'Place of Supply State Code',
    'Product Name', 'SKU', 'HSN Code', 'Product Description', 'UQC', 'Quantity',
    'Unit Price', 'Gross Item Value', 'Discount', 'Taxable Value', 'GST Rate (%)',
    'CGST Rate (%)', 'CGST Amount', 'SGST Rate (%)', 'SGST Amount',
    'IGST Rate (%)', 'IGST Amount', 'Cess Rate (%)', 'Cess Amount',
    'Shipping Charges', 'Shipping Tax', 'Total Tax', 'Invoice Total',
  ];

  const lines: string[] = [headers.map((h) => escapeCsvValue(h)).join(',')];
  for (const r of bundle.salesRows) {
    lines.push([
      r.supplierLegalName, r.supplierGstin, r.supplierState, r.supplierStateCode,
      r.invoiceNumber, r.invoiceDate, r.financialYear, r.orderNumber, r.invoiceStatus, r.salesChannel,
      r.customerName, r.customerGstin || 'N/A', r.customerGstCategory,
      r.billingState, r.deliveryState, r.placeOfSupply, r.placeOfSupplyStateCode,
      r.productName, r.sku, r.hsnCode, r.productDescription, r.uqc, r.quantity,
      r.unitPrice, r.grossItemValue, r.discount, r.taxableValue, r.gstRatePercent,
      r.cgstRatePercent, r.cgstAmount, r.sgstRatePercent, r.sgstAmount,
      r.igstRatePercent, r.igstAmount, r.cessRatePercent, r.cessAmount,
      r.shippingCharges, r.shippingTax, r.totalTax, r.invoiceTotal,
    ].map((cell) => escapeCsvValue(cell)).join(','));
  }

  return `\uFEFF${lines.join('\r\n')}`;
}

export async function buildMonthlyGstExcelBuffer(
  bundle: MonthlyGstExportBundle
): Promise<ArrayBuffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = bundle.storeName || 'Elavin Fashion Hub';
  wb.created = new Date();

  const lineInputs = toSalesLineInputs(bundle.salesRows);
  const hsnSummary = buildHsnSummaryBySegment(lineInputs);
  const b2cStates = buildB2cStateWiseSummary(lineInputs);
  const docsIssued = buildDocumentsIssuedSummary(
    bundle.invoiceSummaries.map((i) => ({
      invoiceNumber: i.invoiceNumber,
      sequenceNumber: i.sequenceNumber,
      status: i.invoiceStatus,
    }))
  );

  // 1. Sales Register (item-level)
  const wsSales = wb.addWorksheet('Sales Register');
  wsSales.columns = [
    { header: 'Supplier Legal Name', key: 'supplierLegalName', width: 28 },
    { header: 'Supplier GSTIN', key: 'supplierGstin', width: 18 },
    { header: 'Supplier State', key: 'supplierState', width: 16 },
    { header: 'Supplier State Code', key: 'supplierStateCode', width: 12 },
    { header: 'Invoice Number', key: 'invoiceNumber', width: 20 },
    { header: 'Invoice Date', key: 'invoiceDate', width: 14 },
    { header: 'FY', key: 'financialYear', width: 10 },
    { header: 'Order Number', key: 'orderNumber', width: 16 },
    { header: 'Invoice Status', key: 'invoiceStatus', width: 14 },
    { header: 'Sales Channel', key: 'salesChannel', width: 14 },
    { header: 'Customer Name', key: 'customerName', width: 22 },
    { header: 'Customer GSTIN', key: 'customerGstin', width: 18 },
    { header: 'GST Category', key: 'customerGstCategory', width: 12 },
    { header: 'Place of Supply', key: 'placeOfSupply', width: 18 },
    { header: 'POS Code', key: 'placeOfSupplyStateCode', width: 10 },
    { header: 'Product Name', key: 'productName', width: 26 },
    { header: 'SKU', key: 'sku', width: 16 },
    { header: 'HSN Code', key: 'hsnCode', width: 12 },
    { header: 'UQC', key: 'uqc', width: 8 },
    { header: 'Qty', key: 'quantity', width: 8 },
    { header: 'Unit Price', key: 'unitPrice', width: 12 },
    { header: 'Gross Value', key: 'grossItemValue', width: 12 },
    { header: 'Discount', key: 'discount', width: 12 },
    { header: 'Taxable Value', key: 'taxableValue', width: 14 },
    { header: 'GST %', key: 'gstRatePercent', width: 8 },
    { header: 'CGST %', key: 'cgstRatePercent', width: 8 },
    { header: 'CGST Amt', key: 'cgstAmount', width: 12 },
    { header: 'SGST %', key: 'sgstRatePercent', width: 8 },
    { header: 'SGST Amt', key: 'sgstAmount', width: 12 },
    { header: 'IGST %', key: 'igstRatePercent', width: 8 },
    { header: 'IGST Amt', key: 'igstAmount', width: 12 },
    { header: 'Cess Amt', key: 'cessAmount', width: 10 },
    { header: 'Shipping', key: 'shippingCharges', width: 12 },
    { header: 'Total Tax', key: 'totalTax', width: 12 },
    { header: 'Invoice Total', key: 'invoiceTotal', width: 14 },
  ];
  for (const r of bundle.salesRows) {
    const row = wsSales.addRow({ ...r, customerGstin: r.customerGstin || 'N/A' });
    for (const c of [21, 22, 23, 24, 27, 29, 31, 32, 33, 34, 35]) {
      row.getCell(c).numFmt = '#,##0.00';
    }
  }
  styleHeader(wsSales, 35);

  // 2. Invoice Summary (1 row per invoice)
  const wsInv = wb.addWorksheet('Invoice Summary');
  wsInv.columns = [
    { header: 'Invoice Number', key: 'invoiceNumber', width: 20 },
    { header: 'Invoice Date', key: 'invoiceDate', width: 14 },
    { header: 'FY', key: 'financialYear', width: 10 },
    { header: 'Order Number', key: 'orderNumber', width: 16 },
    { header: 'Status', key: 'invoiceStatus', width: 12 },
    { header: 'Sales Channel', key: 'salesChannel', width: 14 },
    { header: 'Customer Name', key: 'customerName', width: 22 },
    { header: 'Customer GSTIN', key: 'customerGstin', width: 18 },
    { header: 'GST Category', key: 'customerGstCategory', width: 12 },
    { header: 'Place of Supply', key: 'placeOfSupply', width: 18 },
    { header: 'POS Code', key: 'placeOfSupplyStateCode', width: 10 },
    { header: 'Total Qty', key: 'totalQuantity', width: 10 },
    { header: 'Taxable Value', key: 'taxableValue', width: 14 },
    { header: 'CGST', key: 'cgstAmount', width: 12 },
    { header: 'SGST', key: 'sgstAmount', width: 12 },
    { header: 'IGST', key: 'igstAmount', width: 12 },
    { header: 'Cess', key: 'cessAmount', width: 10 },
    { header: 'Shipping', key: 'shippingCharges', width: 12 },
    { header: 'Total Tax', key: 'totalTax', width: 12 },
    { header: 'Invoice Total', key: 'invoiceTotal', width: 14 },
  ];
  for (const inv of bundle.invoiceSummaries) {
    const row = wsInv.addRow({ ...inv, customerGstin: inv.customerGstin || 'N/A' });
    for (const c of [13, 14, 15, 16, 17, 18, 19, 20]) {
      row.getCell(c).numFmt = '#,##0.00';
    }
  }
  styleHeader(wsInv, 20);

  // 3. HSN Summary (B2B and B2C separated — GSTR-1 Table 12)
  const wsHsn = wb.addWorksheet('HSN Summary');
  wsHsn.columns = [
    { header: 'Segment (B2B/B2C)', key: 'segment', width: 16 },
    { header: 'HSN Code', key: 'hsnCode', width: 14 },
    { header: 'Description', key: 'description', width: 28 },
    { header: 'UQC', key: 'uqc', width: 10 },
    { header: 'Total Qty', key: 'totalQuantity', width: 12 },
    { header: 'GST Rate (%)', key: 'gstRatePercent', width: 12 },
    { header: 'Total Value', key: 'totalValue', width: 14 },
    { header: 'Taxable Value', key: 'taxableValue', width: 14 },
    { header: 'IGST Amount', key: 'igstAmount', width: 14 },
    { header: 'CGST Amount', key: 'cgstAmount', width: 14 },
    { header: 'SGST Amount', key: 'sgstAmount', width: 14 },
    { header: 'Cess Amount', key: 'cessAmount', width: 12 },
  ];
  for (const h of hsnSummary) {
    const row = wsHsn.addRow(h);
    for (const c of [7, 8, 9, 10, 11, 12]) {
      row.getCell(c).numFmt = '#,##0.00';
    }
  }
  styleHeader(wsHsn, 12);

  // 4. B2C State-wise Summary (GSTR-1 Table 7)
  const wsB2c = wb.addWorksheet('B2C State-wise Summary');
  wsB2c.columns = [
    { header: 'Place of Supply', key: 'placeOfSupply', width: 22 },
    { header: 'POS State Code', key: 'placeOfSupplyStateCode', width: 14 },
    { header: 'GST Rate (%)', key: 'gstRatePercent', width: 12 },
    { header: 'Taxable Value', key: 'taxableValue', width: 14 },
    { header: 'CGST Amount', key: 'cgstAmount', width: 14 },
    { header: 'SGST Amount', key: 'sgstAmount', width: 14 },
    { header: 'IGST Amount', key: 'igstAmount', width: 14 },
    { header: 'Cess Amount', key: 'cessAmount', width: 12 },
    { header: 'Total Value', key: 'totalValue', width: 14 },
  ];
  for (const b of b2cStates) {
    const row = wsB2c.addRow(b);
    for (const c of [4, 5, 6, 7, 8, 9]) {
      row.getCell(c).numFmt = '#,##0.00';
    }
  }
  styleHeader(wsB2c, 9);

  // 5. Credit Debit Notes (kept distinct from payment refunds)
  const wsCn = wb.addWorksheet('Credit Debit Notes');
  wsCn.columns = [
    { header: 'Credit Note No.', key: 'creditNoteNumber', width: 20 },
    { header: 'Credit Note Date', key: 'creditNoteDate', width: 16 },
    { header: 'Original Invoice No.', key: 'originalInvoiceNumber', width: 20 },
    { header: 'Original Invoice Date', key: 'originalInvoiceDate', width: 16 },
    { header: 'Customer GSTIN', key: 'customerGstin', width: 18 },
    { header: 'Reason', key: 'reason', width: 28 },
    { header: 'Taxable Adj.', key: 'taxableAdjustment', width: 14 },
    { header: 'CGST Adj.', key: 'cgstAdjustment', width: 12 },
    { header: 'SGST Adj.', key: 'sgstAdjustment', width: 12 },
    { header: 'IGST Adj.', key: 'igstAdjustment', width: 12 },
    { header: 'Cess Adj.', key: 'cessAdjustment', width: 12 },
    { header: 'Total Adj.', key: 'totalAdjustment', width: 14 },
    { header: 'Status', key: 'status', width: 12 },
  ];
  for (const cn of bundle.creditNotes) {
    const row = wsCn.addRow({ ...cn, customerGstin: cn.customerGstin || 'N/A' });
    for (const c of [7, 8, 9, 10, 11, 12]) {
      row.getCell(c).numFmt = '#,##0.00';
    }
  }
  styleHeader(wsCn, 13);

  // 6. Documents Issued (GSTR-1 Table 13)
  const wsDocs = wb.addWorksheet('Documents Issued');
  wsDocs.columns = [
    { header: 'Document Type', key: 'documentType', width: 30 },
    { header: 'Series Prefix', key: 'seriesPrefix', width: 20 },
    { header: 'Serial From', key: 'serialFrom', width: 20 },
    { header: 'Serial To', key: 'serialTo', width: 20 },
    { header: 'Total Issued', key: 'totalIssued', width: 14 },
    { header: 'Cancelled', key: 'cancelled', width: 12 },
    { header: 'Net Issued', key: 'netIssued', width: 12 },
  ];
  for (const d of docsIssued) {
    wsDocs.addRow(d);
  }
  styleHeader(wsDocs, 7);

  return await wb.xlsx.writeBuffer();
}
