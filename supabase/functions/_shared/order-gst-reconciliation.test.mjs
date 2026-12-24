import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  detectAddressStateConflict,
  normalizeGstRateDecimal,
  reconcileOrderGstLines,
} from '../../../src/features/admin/utils/order-gst-reconciliation.ts';

describe('Order GST Reconciliation Engine (Real Workbook Cases)', () => {
  it('ORD-7BCA6A33: separates order-level coupon discount (₹959) from MRP markdown (₹3,359)', () => {
    const res = reconcileOrderGstLines({
      orderDiscountAmount: 959,
      shippingFee: 0,
      estimatedTotal: 5436,
      orderTaxRateRaw: 0.12,
      orderStatus: 'CONFIRMED',
      hasIssuedInvoice: true,
      supplierStateCode: '27', // Maharashtra
      shippingState: 'Tamil Nadu', // Inter-state -> IGST
      shippingAddressText: 'Chennai, Tamil Nadu',
      rawItems: [
        {
          serialNo: 1,
          productId: 'p1',
          name: 'Kurta Set 1',
          sku: 'SKU-1',
          hsnCode: '6204',
          quantity: 4,
          unitPrice: 1299,
          discount: 2779.2, // Includes MRP markdown in invoice snapshot
          totalAmount: 4416.8,
          gstRate: 0.12,
        },
        {
          serialNo: 2,
          productId: 'p2',
          name: 'Kurta Set 2',
          sku: 'SKU-2',
          hsnCode: '6204',
          quantity: 1,
          unitPrice: 1199,
          discount: 579.8, // Includes MRP markdown in invoice snapshot
          totalAmount: 1019.2,
          gstRate: 0.12,
        },
      ],
    });

    // Item discounts MUST reconcile to ₹959.00 (NOT ₹3,359.00!)
    assert.equal(res.lines[0].discountAmount, 779.2);
    assert.equal(res.lines[1].discountAmount, 179.8);
    assert.equal(res.discountAmount, 959);

    // Inter-state -> IGST populated, CGST & SGST zero, sum matches Total Tax
    assert.equal(res.isIntraState, false);
    assert.equal(res.cgstAmount, 0);
    assert.equal(res.sgstAmount, 0);
    assert.ok(res.igstAmount > 0);
    assert.equal(res.igstAmount, res.taxAmount);
    assert.equal(Math.round((res.taxableValue + res.taxAmount) * 100), 543600);
  });

  it('ORD-D20B3FF7: allocates ₹67 order discount to items so taxable & tax reconcile exactly', () => {
    const res = reconcileOrderGstLines({
      orderDiscountAmount: 67,
      shippingFee: 0,
      estimatedTotal: 378,
      orderTaxRateRaw: 12, // Percent form normalized to 0.12
      orderStatus: 'CANCELLED',
      hasIssuedInvoice: false,
      supplierStateCode: '27',
      shippingState: 'Maharashtra', // Intra-state -> CGST + SGST
      shippingAddressText: 'Mumbai, Maharashtra',
      rawItems: [
        {
          productId: 'p3',
          name: 'Cotton Kurti',
          sku: 'SKU-3',
          quantity: 1,
          price: 445,
          gstRate: 12,
        },
      ],
    });

    assert.equal(res.discountAmount, 67);
    assert.equal(res.lines[0].discountAmount, 67);
    assert.equal(res.lines[0].lineTotal, 378);
    // Taxable = 378 / 1.12 = 337.50, Tax = 40.50 (exact match!)
    assert.equal(res.taxableValue, 337.5);
    assert.equal(res.lines[0].taxableValue, 337.5);
    assert.equal(res.taxAmount, 40.5);
    assert.equal(res.lines[0].taxAmount, 40.5);
    assert.equal(res.cgstAmount, 20.25);
    assert.equal(res.sgstAmount, 20.25);
    assert.equal(res.igstAmount, 0);
    assert.equal(res.lines[0].gstRateDecimal, 0.12);
    assert.equal(res.lines[0].hsnCode, 'MISSING_HSN');
    assert.ok(res.reconciliationFlags.includes('MISSING_HSN'));
  });

  it('ORD-EC9957AE: flags missing invoice on shipped order AND address-state conflict without guessing', () => {
    const res = reconcileOrderGstLines({
      orderDiscountAmount: 0,
      shippingFee: 0,
      estimatedTotal: 890,
      orderTaxRateRaw: 0.12,
      orderStatus: 'SHIPPED',
      dispatchedAt: '2026-12-15T10:00:00.000Z',
      hasIssuedInvoice: false,
      supplierStateCode: '27',
      shippingState: 'Tamil Nadu',
      shippingAddressText: '12 Main Road, Kochi, Kerala 636806',
      rawItems: [
        {
          productId: 'p4',
          name: 'Kurti',
          sku: 'SKU-4',
          quantity: 1,
          price: 890,
          gstRate: 0.12,
        },
      ],
    });

    assert.ok(res.reconciliationFlags.includes('MISSING_INVOICE_ON_SHIPPED'));
    assert.ok(
      res.reconciliationFlags.some((f) => f.startsWith('ADDRESS_STATE_CONFLICT(Tamil Nadu vs Kerala)'))
    );
    assert.ok(res.reconciliationFlags.includes('MISSING_HSN'));
    // Must NEVER have non-zero Total Tax with all-zero components
    assert.ok(res.taxAmount > 0);
    assert.equal(
      Math.round((res.cgstAmount + res.sgstAmount + res.igstAmount + res.cessAmount) * 100),
      Math.round(res.taxAmount * 100)
    );
  });

  it('normalizes GST rate cleanly (0.12 and 12 both become 0.12) and avoids false-positive state matches', () => {
    assert.equal(normalizeGstRateDecimal(12), 0.12);
    assert.equal(normalizeGstRateDecimal(0.12), 0.12);
    assert.equal(normalizeGstRateDecimal(5), 0.05);
    assert.equal(detectAddressStateConflict('Maharashtra', 'Goal Street, Mumbai').hasConflict, false);
    assert.equal(detectAddressStateConflict('Tamil Nadu', 'Kochi, Kerala').hasConflict, true);
  });
});
