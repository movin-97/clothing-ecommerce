import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';

import {
  buildB2cStateWiseSummary,
  buildDocumentsIssuedSummary,
  buildHsnSummaryBySegment,
  calculateInclusiveGstLinePaise,
  determineCustomerGstCategory,
  determinePlaceOfSupply,
  formatGstInvoiceNumber,
  validateGstStatePair,
  validateGstin,
  validateHsnCode,
} from '../../../src/lib/gst/gst-engine.ts';

const ROOT = path.resolve(process.cwd());
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

describe('GST Engine Validation & Calculation Rules', () => {
  it('validates GSTIN format and state code match (catches live invalid data)', () => {
    assert.equal(validateGstin('27AADCE1234F1Z5', '27').valid, true);
    // Live DB value had 17 chars — must be rejected
    assert.equal(validateGstin('27AADCE1234F1Z555', '27').valid, false);
    // Mismatched state code must be rejected
    assert.equal(validateGstin('33AADCE1234F1Z5', '27').valid, false);
    // Invalid state name "Maharashtra221" must be rejected
    assert.equal(validateGstStatePair('Maharashtra221', '27').valid, false);
    assert.equal(validateGstStatePair('Maharashtra', '27').valid, true);
    assert.equal(validateGstStatePair('Tamil Nadu', '33').valid, true);
  });

  it('validates HSN codes and rejects placeholders like 29', () => {
    assert.equal(validateHsnCode('6211').valid, true);
    assert.equal(validateHsnCode('620442').valid, true);
    assert.equal(validateHsnCode('62044290').valid, true);
    assert.equal(validateHsnCode('29').valid, false);
    assert.equal(validateHsnCode('').valid, false);
    assert.equal(validateHsnCode('62AB').valid, false);
  });

  it('classifies B2B vs B2C strictly by valid GSTIN (not GUEST/REGISTERED account status)', () => {
    assert.equal(determineCustomerGstCategory('33AABCU9603R1ZM'), 'B2B');
    assert.equal(determineCustomerGstCategory(''), 'B2C');
    assert.equal(determineCustomerGstCategory('INVALID'), 'B2C');
  });

  it('determines Place of Supply and intra-state vs inter-state accurately', () => {
    const intra = determinePlaceOfSupply({ supplierStateCode: '27', deliveryState: 'Maharashtra' });
    assert.equal(intra.isIntraState, true);
    assert.equal(intra.stateCode, '27');

    const inter = determinePlaceOfSupply({ supplierStateCode: '27', deliveryState: 'Tamil Nadu' });
    assert.equal(inter.isIntraState, false);
    assert.equal(inter.stateCode, '33');
  });

  it('calculates intra-state CGST+SGST and inter-state IGST in integer paise without drift', () => {
    const intra = calculateInclusiveGstLinePaise({
      finalLinePaise: 112000, // Rs 1,120.00 incl. 12%
      gstRatePercent: 12,
      isIntraState: true,
    });
    assert.equal(intra.taxablePaise, 100000);
    assert.equal(intra.cgstPaise, 6000);
    assert.equal(intra.sgstPaise, 6000);
    assert.equal(intra.igstPaise, 0);
    assert.equal(intra.taxablePaise + intra.totalTaxPaise, intra.finalLinePaise);

    const inter = calculateInclusiveGstLinePaise({
      finalLinePaise: 105000, // Rs 1,050.00 incl. 5%
      gstRatePercent: 5,
      isIntraState: false,
    });
    assert.equal(inter.taxablePaise, 100000);
    assert.equal(inter.igstPaise, 5000);
    assert.equal(inter.cgstPaise, 0);
    assert.equal(inter.sgstPaise, 0);
  });

  it('enforces Rule 46 max 16-character invoice number check', () => {
    assert.equal(formatGstInvoiceNumber({ prefix: 'EFH/26-27/', sequenceNumber: 1 }).validLength, true);
    assert.equal(formatGstInvoiceNumber({ prefix: 'ELAVIN/2026-27/', sequenceNumber: 1044 }).validLength, false);
  });

  it('separates B2B and B2C HSN summaries and builds Table 13 Documents Issued accurately', () => {
    const hsn = buildHsnSummaryBySegment([
      {
        customerGstCategory: 'B2B', hsnCode: '6211', description: 'Silk Kurta', uqc: 'PCS',
        quantity: 2, gstRatePercent: 12, taxableValue: 2000, cgstAmount: 120, sgstAmount: 120,
        igstAmount: 0, cessAmount: 0, totalValue: 2240, placeOfSupply: 'Maharashtra', placeOfSupplyStateCode: '27',
      },
      {
        customerGstCategory: 'B2C', hsnCode: '6211', description: 'Silk Kurta', uqc: 'PCS',
        quantity: 1, gstRatePercent: 12, taxableValue: 1000, cgstAmount: 0, sgstAmount: 0,
        igstAmount: 120, cessAmount: 0, totalValue: 1120, placeOfSupply: 'Tamil Nadu', placeOfSupplyStateCode: '33',
      },
    ]);
    assert.equal(hsn.length, 2);
    assert.equal(hsn[0].segment, 'B2B');
    assert.equal(hsn[1].segment, 'B2C');

    const b2cStates = buildB2cStateWiseSummary([
      {
        customerGstCategory: 'B2C', hsnCode: '6211', description: 'Silk Kurta', uqc: 'PCS',
        quantity: 1, gstRatePercent: 12, taxableValue: 1000, cgstAmount: 0, sgstAmount: 0,
        igstAmount: 120, cessAmount: 0, totalValue: 1120, placeOfSupply: 'Tamil Nadu', placeOfSupplyStateCode: '33',
      },
    ]);
    assert.equal(b2cStates.length, 1);
    assert.equal(b2cStates[0].placeOfSupplyStateCode, '33');

    const docs = buildDocumentsIssuedSummary([
      { invoiceNumber: 'EFH/26/0001', sequenceNumber: 1, status: 'ISSUED' },
      { invoiceNumber: 'EFH/26/0002', sequenceNumber: 2, status: 'CANCELLED' },
      { invoiceNumber: 'EFH/26/0003', sequenceNumber: 3, status: 'ISSUED' },
    ]);
    assert.equal(docs[0].totalIssued, 3);
    assert.equal(docs[0].cancelled, 1);
    assert.equal(docs[0].netIssued, 2);
  });
});

describe('Monthly GST GSTR-1 Supporting Exports', () => {
  it('defines all 6 GSTR-1 supporting Excel worksheets and UTF-8 BOM CSV builder', () => {
    const src = read('src/features/admin/utils/gst-export-builders.ts');
    for (const sheetName of [
      'Sales Register',
      'Invoice Summary',
      'HSN Summary',
      'B2C State-wise Summary',
      'Credit Debit Notes',
      'Documents Issued',
    ]) {
      assert.ok(src.includes(`addWorksheet('${sheetName}')`), `Missing worksheet: ${sheetName}`);
    }
    assert.match(src, /buildHsnSummaryBySegment/);
    assert.match(src, /buildB2cStateWiseSummary/);
    assert.match(src, /buildDocumentsIssuedSummary/);
    assert.match(src, /\\uFEFF/);
    assert.match(src, /r\.customerGstin \|\| 'N\/A'/);
  });

  it('migration enforces invoice immutability, credit_notes separation, and supplier_invoices ITC', () => {
    const sql = read('supabase/migrations/20261224000002_gst_ready_invoicing_and_exports.sql');
    assert.match(sql, /trg_invoices_protect_issued_snapshot/);
    assert.match(sql, /CREATE TABLE IF NOT EXISTS public\.credit_notes/);
    assert.match(sql, /products_hsn_code_format_chk/);
    assert.match(sql, /orders_sales_channel_chk/);
    assert.match(sql, /supplier_invoices_gstr2b_status_chk/);
    assert.match(sql, /ALTER TABLE public\.invoices[\s\S]*irn TEXT/);
  });

  it('invoice-service removes silent 6204 HSN placeholder and enforces Composition restriction', () => {
    const svc = read('src/features/invoices/services/invoice-service.ts');
    assert.doesNotMatch(svc, /: '6204'/);
    assert.match(svc, /MISSING_HSN/);
    assert.match(svc, /COMPOSITION/);
    assert.match(svc, /validateGstin/);
  });
});
