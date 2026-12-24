import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import ExcelJS from 'exceljs';
import { PDFDocument } from 'pdf-lib';

import {
  buildOrdersCsvString,
  buildOrdersExcelBuffer,
  buildOrdersPdfBytes,
  buildPaymentsCsvString,
  buildPaymentsExcelBuffer,
  buildPaymentsPdfBytes,
  createExportBlob,
  EXPORT_MIME_TYPES,
  escapeCsvValue,
  sanitizeCsvCell,
} from '../../../src/features/admin/utils/export-serializers.ts';

const ROOT = path.resolve(process.cwd());
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

function makeOrdersBundle(count = 2) {
  const orders = [];
  const items = [];
  const taxes = [];
  const payments = [];
  const refunds = [];

  for (let i = 1; i <= count; i += 1) {
    const oid = `00000000-0000-0000-0000-${String(i).padStart(12, '0')}`;
    const orderNumber = `EFH-${1000 + i}`;
    const customerName = i === 1 ? 'கவிதா (Kavitha), Chennai' : '=CMD("calc") Patron';
    const invNo = `ELAVIN/2026-27/${1000 + i}`;

    orders.push({
      orderId: oid,
      orderNumber,
      invoiceNumber: invNo,
      invoiceDate: '2026-12-20',
      invoiceStatus: 'ISSUED',
      orderDateIst: '20/12/2026, 14:30:00',
      orderCreatedUtc: '2026-12-20T09:00:00.000Z',
      orderUpdatedUtc: '2026-12-20T09:10:00.000Z',
      customerId: `cust-${i}`,
      customerName,
      customerEmail: `patron${i}@example.com`,
      customerPhone: '+919876543210',
      customerType: i % 2 === 0 ? 'GUEST' : 'REGISTERED',
      guestContactEmail: i % 2 === 0 ? `guest${i}@example.com` : '',
      orderStatus: 'CONFIRMED',
      paymentStatus: 'PAID',
      shippingStatus: 'DISPATCHED',
      currency: 'INR',
      subtotal: 2000,
      discountAmount: 200,
      couponCode: 'FESTIVE10',
      shippingFee: 0,
      taxableValue: 1607.14,
      cgstAmount: 96.43,
      sgstAmount: 96.43,
      igstAmount: 0,
      taxAmount: 192.86,
      taxRate: 0.12,
      estimatedTotal: 1800,
      amountPaid: 1800,
      amountPending: 0,
      refundedAmount: i === 1 ? 300 : 0,
      paymentMethod: 'UPI',
      razorpayOrderId: `order_rzp_${i}`,
      razorpayPaymentId: `pay_rzp_${i}`,
      refundStatus: i === 1 ? 'PARTIAL' : 'NONE',
      razorpayRefundId: i === 1 ? 'rfnd_rzp_1' : '',
      shippingState: 'Tamil Nadu',
      shippingPincode: '600001',
      shippingAddress: '12 Anna Salai, Chennai',
      courierName: 'Blue Dart',
      trackingNumber: `AWB${i}`,
      trackingUrl: `https://track.example.com/${i}`,
      dispatchedAtIst: '21/12/2026, 10:00:00',
      deliveredAtIst: '',
      cancellationReason: '',
      cancelledAtIst: '',
      itemsCount: 1,
    });

    items.push({
      orderNumber,
      orderId: oid,
      invoiceNumber: invNo,
      lineNo: 1,
      productId: `prod-${i}`,
      productName: i === 1 ? 'பட்டு குர்த்தா (Silk Kurta)' : 'Cotton Kurti',
      sku: `EFH-SKU-${i}`,
      color: 'Burgundy',
      size: 'M',
      hsnCode: '6211',
      quantity: 1,
      unitPrice: 2000,
      discountAmount: 200,
      taxableValue: 1607.14,
      gstRate: 0.12,
      cgstAmount: 96.43,
      sgstAmount: 96.43,
      igstAmount: 0,
      taxAmount: 192.86,
      lineTotal: 1800,
    });

    taxes.push({
      orderNumber,
      invoiceNumber: invNo,
      invoiceDate: '2026-12-20',
      invoiceStatus: 'ISSUED',
      customerName,
      placeOfSupply: 'Tamil Nadu',
      taxType: 'INTRA_STATE',
      taxableSubtotal: 1607.14,
      cgstTotal: 96.43,
      sgstTotal: 96.43,
      igstTotal: 0,
      totalTax: 192.86,
      invoiceTotal: 1800,
    });

    payments.push({
      recordId: oid,
      orderId: oid,
      orderNumber,
      invoiceNumber: invNo,
      paymentDateIst: '20/12/2026, 14:30:00',
      createdAtUtc: '2026-12-20T09:00:00.000Z',
      updatedAtUtc: '2026-12-20T09:10:00.000Z',
      customerId: `cust-${i}`,
      customerName,
      customerEmail: `patron${i}@example.com`,
      customerPhone: '+919876543210',
      customerType: i % 2 === 0 ? 'GUEST' : 'REGISTERED',
      gateway: 'Razorpay',
      razorpayOrderId: `order_rzp_${i}`,
      razorpayPaymentId: `pay_rzp_${i}`,
      paymentMethod: 'UPI',
      paymentStatus: 'PAID',
      settlementStatus: i === 1 ? 'PARTIALLY_REFUNDED' : 'CAPTURED',
      orderStatus: 'CONFIRMED',
      currency: 'INR',
      grossAmount: 1800,
      capturedAmount: 1800,
      taxAmount: 192.86,
      refundAmount: i === 1 ? 300 : 0,
      processingRefundAmount: 0,
      netCollectedAmount: i === 1 ? 1500 : 1800,
      outstandingAmount: 0,
      refundStatus: i === 1 ? 'PARTIAL' : 'NONE',
      razorpayRefundId: i === 1 ? 'rfnd_rzp_1' : '',
      refundError: '',
    });

    if (i === 1) {
      refunds.push({
        refundId: 'ref-1',
        orderId: oid,
        orderNumber,
        razorpayPaymentId: 'pay_rzp_1',
        razorpayRefundId: 'rfnd_rzp_1',
        amount: 300,
        currency: 'INR',
        status: 'SUCCESSFUL',
        failureReason: '',
        notes: 'Partial size adjustment refund',
        initiatedAtIst: '21/12/2026, 11:00:00',
        completedAtIst: '22/12/2026, 15:00:00',
        createdAtUtc: '2026-12-21T05:30:00.000Z',
      });
    }
  }

  return {
    metadata: {
      storeName: 'Elavin Fashion Hub',
      reportTitle: 'Orders & GST Audit Export',
      dateRangeLabel: '2026-12-01 to 2026-12-24',
      dateBasisLabel: 'Order Date',
      appliedFilters: ['Payment Status: PAID'],
      generatedAtIst: '24/12/2026, 12:00:00',
      recordCount: orders.length,
    },
    orders,
    items,
    taxes,
    payments,
    refunds,
  };
}

function makePaymentsBundle(count = 2) {
  const ob = makeOrdersBundle(count);
  return {
    metadata: {
      ...ob.metadata,
      reportTitle: 'Payments & Settlements Reconciliation Export',
      dateBasisLabel: 'Payment Date',
    },
    payments: ob.payments,
    linkedOrders: ob.orders,
    refunds: ob.refunds,
  };
}

describe('Orders & Payments Export File Format Validation', () => {
  it('uses authoritative MIME types and rejects .txt or invalid extensions', () => {
    assert.equal(EXPORT_MIME_TYPES.csv, 'text/csv;charset=utf-8');
    assert.equal(
      EXPORT_MIME_TYPES.xlsx,
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    assert.equal(EXPORT_MIME_TYPES.pdf, 'application/pdf');

    const src = read('src/features/admin/utils/export-serializers.ts');
    assert.match(src, /ALLOWED_EXPORT_EXTENSIONS = \['\.csv', '\.xlsx', '\.pdf'\]/);
    assert.doesNotMatch(read('src/app/admin/orders/page.tsx'), /text\/plain|\.txt/);
    assert.doesNotMatch(read('src/app/admin/payments/page.tsx'), /text\/plain|\.txt/);
  });

  it('generates valid UTF-8 BOM CSV with Tamil Unicode, escaping, and formula defense', () => {
    const ordersCsv = buildOrdersCsvString(makeOrdersBundle(2));
    assert.ok(ordersCsv.startsWith('\uFEFF'), 'CSV must start with UTF-8 BOM');
    assert.ok(ordersCsv.includes('பட்டு குர்த்தா (Silk Kurta)'), 'Tamil Unicode must be preserved');
    assert.ok(ordersCsv.includes('"\'=CMD(""calc"") Patron"'), 'Formula injection must be neutralized and escaped');
    assert.equal(sanitizeCsvCell(1800), '1800');
    assert.equal(escapeCsvValue('A, "B"'), '"A, ""B"""');

    const csvBlob = createExportBlob('csv', ordersCsv);
    assert.equal(csvBlob.type, 'text/csv;charset=utf-8');

    const paymentsCsv = buildPaymentsCsvString(makePaymentsBundle(2));
    assert.ok(paymentsCsv.startsWith('\uFEFF'));
    assert.ok(paymentsCsv.includes('pay_rzp_1'));
    assert.ok(!paymentsCsv.includes('razorpay_signature'));
  });

  it('generates genuine multi-sheet Orders XLSX workbook (7 sheets) parseable by ExcelJS', async () => {
    const buffer = await buildOrdersExcelBuffer(makeOrdersBundle(3));
    const u8 = new Uint8Array(buffer);
    assert.equal(u8[0], 0x50); // P
    assert.equal(u8[1], 0x4b); // K
    assert.equal(u8[2], 0x03);
    assert.equal(u8[3], 0x04);

    const blob = createExportBlob('xlsx', buffer);
    assert.equal(blob.type, EXPORT_MIME_TYPES.xlsx);

    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buffer);
    assert.deepEqual(
      wb.worksheets.map((ws) => ws.name),
      [
        'Orders',
        'Order Items',
        'Invoice Sales Register',
        'Invoice Summary',
        'Tax Breakdown',
        'HSN Summary',
        'B2C Place of Supply Summary',
        'Documents Issued',
        'Payment Transactions',
        'Shipping & Dispatch',
        'Refunds and Credit Notes',
        'Export Summary',
      ]
    );
    const totalCell = wb.getWorksheet('Orders').getRow(2).getCell(29);
    assert.equal(typeof totalCell.value, 'number');
    assert.equal(totalCell.value, 1800);
    // Formula neutralization inside Excel sheet
    assert.equal(wb.getWorksheet('Orders').getRow(3).getCell(7).value, '\'=CMD("calc") Patron');
  });

  it('generates genuine multi-sheet Payments XLSX workbook (5 sheets) parseable by ExcelJS', async () => {
    const buffer = await buildPaymentsExcelBuffer(makePaymentsBundle(3));
    const u8 = new Uint8Array(buffer);
    assert.equal(u8[0], 0x50);
    assert.equal(u8[1], 0x4b);

    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buffer);
    assert.deepEqual(
      wb.worksheets.map((ws) => ws.name),
      [
        'Payment Transactions',
        'Linked Orders',
        'Refund Details',
        'Reconciliation Summary',
        'Export Summary',
      ]
    );
    const netCell = wb.getWorksheet('Payment Transactions').getRow(2).getCell(17);
    assert.equal(typeof netCell.value, 'number');
    assert.equal(netCell.value, 1500);
  });

  it('generates genuine multi-page PDF documents with %PDF- signature and metadata', async () => {
    const ordersPdf = await buildOrdersPdfBytes(makeOrdersBundle(45));
    assert.equal(Buffer.from(ordersPdf.slice(0, 5)).toString('ascii'), '%PDF-');
    const ordersBlob = createExportBlob('pdf', ordersPdf);
    assert.equal(ordersBlob.type, 'application/pdf');

    const parsedOrders = await PDFDocument.load(ordersPdf);
    assert.ok(parsedOrders.getPageCount() > 1, '45-row Orders PDF should span multiple pages');
    assert.equal(parsedOrders.getTitle(), 'Orders & GST Audit Export');
    assert.equal(parsedOrders.getAuthor(), 'Elavin Fashion Hub');

    const paymentsPdf = await buildPaymentsPdfBytes(makePaymentsBundle(45));
    assert.equal(Buffer.from(paymentsPdf.slice(0, 5)).toString('ascii'), '%PDF-');
    const parsedPayments = await PDFDocument.load(paymentsPdf);
    assert.ok(parsedPayments.getPageCount() > 1, '45-row Payments PDF should span multiple pages');
    assert.equal(parsedPayments.getTitle(), 'Payments & Settlements Reconciliation Export');
  });

  it('rejects corrupt binary payloads in createExportBlob', () => {
    assert.throws(() => createExportBlob('xlsx', new TextEncoder().encode('plain text')));
    assert.throws(() => createExportBlob('pdf', new TextEncoder().encode('plain text')));
    assert.throws(() => createExportBlob('xlsx', new Uint8Array(0)));
  });

  it('includes ISSUED unpaid invoices in GST sheets & reconciles Credit Notes separately from Razorpay refunds', async () => {
    const bundle = makeOrdersBundle(3);
    // Order 1: ISSUED & PAID (1800, taxable 1607.14, tax 192.86) + Razorpay refund 300 (NOT a credit note)
    bundle.orders[0].invoiceStatus = 'ISSUED';
    bundle.orders[0].paymentStatus = 'PAID';
    // Order 2: ISSUED & PENDING (unpaid!) — MUST BE INCLUDED in GST return sheets
    bundle.orders[1].invoiceStatus = 'ISSUED';
    bundle.orders[1].paymentStatus = 'PENDING';
    bundle.orders[1].amountPaid = 0;
    bundle.orders[1].amountPending = 1800;
    // Order 3: CANCELLED before invoice issuance — MUST BE EXCLUDED from GST return sheets
    bundle.orders[2].invoiceNumber = '';
    bundle.orders[2].invoiceStatus = '';
    bundle.orders[2].orderStatus = 'CANCELLED';
    bundle.orders[2].paymentStatus = 'PENDING';
    bundle.items[0].invoiceStatus = 'ISSUED';
    bundle.items[1].invoiceStatus = 'ISSUED';
    bundle.items[2].invoiceStatus = '';
    // Valid GST Credit Note against Order 1 (distinct from Razorpay refund)
    bundle.creditNotes = [
      {
        creditNoteNumber: 'CN/26-27/0001',
        creditNoteDate: '22/12/2026, 12:00:00',
        originalInvoiceNumber: bundle.orders[0].invoiceNumber,
        originalInvoiceDate: '20/12/2026, 14:30:00',
        customerGstin: '',
        reason: 'Partial return after invoice',
        taxableAdjustment: 100,
        cgstAdjustment: 6,
        sgstAdjustment: 6,
        igstAdjustment: 0,
        cessAdjustment: 0,
        totalAdjustment: 112,
        status: 'ISSUED',
      },
    ];

    const buffer = await buildOrdersExcelBuffer(bundle);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buffer);

    // Invoice Summary has BOTH Paid ISSUED (Order 1) AND Unpaid ISSUED (Order 2), NOT Order 3
    const invSum = wb.getWorksheet('Invoice Summary');
    assert.equal(invSum.rowCount, 3, 'Header + 2 ISSUED invoices (including unpaid Order 2)');

    // Export Summary reconciles exact Issued GST & Credit Note net values
    const summaryRows = new Map();
    wb.getWorksheet('Export Summary').eachRow((row) => {
      summaryRows.set(String(row.getCell(1).value), row.getCell(2).value);
    });
    assert.equal(summaryRows.get('Issued Invoices Count'), 2);
    assert.equal(summaryRows.get('Issued Taxable Value (INR)'), 3214.28);
    assert.equal(summaryRows.get('Issued Total GST (INR)'), 385.72);
    assert.equal(summaryRows.get('Issued GST Credit Notes Count'), 1);
    assert.equal(summaryRows.get('Credit Notes GST Adjustment (INR)'), 12);
    assert.equal(summaryRows.get('Net Taxable Value After Credit Notes (INR)'), 3114.28);
    assert.equal(summaryRows.get('Net GST After Credit Notes (INR)'), 373.72);
    // Razorpay refund (300) is NOT counted as a GST Credit Note adjustment (112)
    assert.equal(summaryRows.get('Total Successful Razorpay Refunds (INR)'), 300);
    assert.equal(summaryRows.get('Credit Notes Total Adjustment (INR)'), 112);
  });

  it('enforces REPORT_EXPORT permission gate and excludes sensitive DB columns', () => {
    const svc = read('src/features/admin/services/admin-export-service.ts');
    assert.match(svc, /CHUNK_SIZE = 500/);
    assert.doesNotMatch(svc, /'razorpay_signature'/);
    assert.doesNotMatch(svc, /'payment_capture_claim_token'/);
    assert.match(read('src/app/admin/orders/page.tsx'), /hasPermission\('REPORT_EXPORT'\)/);
    assert.match(read('src/app/admin/payments/page.tsx'), /hasPermission\('REPORT_EXPORT'\)/);
  });
});
