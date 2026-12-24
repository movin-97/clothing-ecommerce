// ==============================================================================
// ELAVIN FASHION HUB — Pure Order / Invoice GST Reconciliation Engine
// Fixes:
//   1. Non-zero Total Tax with zero CGST/SGST/IGST components
//   2. Discount mismatches (e.g. MRP markdown mixed into order coupon discount)
//   3. Undiscounted item taxable/tax vs discounted order taxable/tax
//   4. Missing HSN detection (never silently invents '6204' or '29')
//   5. Shipped-without-invoice & address-state conflict reconciliation flags
//   6. Consistent decimal GST rate normalization (0.12 -> displays as 12%)
// ==============================================================================

import {
  GST_STATES,
  calculateInclusiveGstLinePaise,
  determineCustomerGstCategory,
  determinePlaceOfSupply,
  validateHsnCode,
} from '../../../lib/gst/gst-engine.ts';

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function toPaise(rupees: number): number {
  return Math.round((Number.isFinite(rupees) ? rupees : 0) * 100);
}

/**
 * Normalizes GST rate stored as either percent (e.g. 12) or decimal (e.g. 0.12)
 * into a canonical decimal rate (0.12).
 */
export function normalizeGstRateDecimal(raw: unknown): number {
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0) return 0;
  return n > 1 ? round2(n) / 100 : n;
}

/**
 * Detects if the free-text delivery address mentions a DIFFERENT Indian state
 * than the structured shipping_state column (e.g. shipping_state='Tamil Nadu'
 * while address text contains 'Kerala'). Does NOT guess which one is right.
 */
export function detectAddressStateConflict(
  shippingState: string,
  addressText: string
): { hasConflict: boolean; conflictingState?: string } {
  const cleanShip = shippingState.trim().toLowerCase();
  const cleanText = addressText.trim().toLowerCase();
  if (!cleanShip || !cleanText) return { hasConflict: false };

  for (const s of GST_STATES) {
    const sLower = s.name.toLowerCase();
    if (sLower === cleanShip) continue;
    // Match whole word/phrase to avoid partial false positives (e.g. "Goa" in "goal")
    const re = new RegExp(`\\b${sLower.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
    if (re.test(cleanText)) {
      return { hasConflict: true, conflictingState: s.name };
    }
  }
  return { hasConflict: false };
}

export interface ProductGstMeta {
  hsnCode?: string | null;
  uqc?: string | null;
  gstDescription?: string | null;
  cessRate?: number | null;
  gstRate?: number | null;
}

export interface ReconciledGstLine {
  lineNo: number;
  productId: string;
  productName: string;
  sku: string;
  color: string;
  size: string;
  hsnCode: string;
  hsnMissing: boolean;
  uqc: string;
  quantity: number;
  unitPrice: number;
  grossItemValue: number;
  discountAmount: number; // Strictly allocated order-level coupon discount (never MRP double-counted)
  taxableValue: number;
  gstRateDecimal: number; // e.g. 0.12 for 12%
  cgstRateDecimal: number;
  cgstAmount: number;
  sgstRateDecimal: number;
  sgstAmount: number;
  igstRateDecimal: number;
  igstAmount: number;
  cessRateDecimal: number;
  cessAmount: number;
  taxAmount: number;
  lineTotal: number;
}

export interface ReconciledOrderGstResult {
  customerGstCategory: 'B2B' | 'B2C';
  placeOfSupply: string;
  placeOfSupplyStateCode: string;
  isIntraState: boolean;
  subtotal: number;
  discountAmount: number;
  shippingFee: number;
  taxableValue: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  cessAmount: number;
  taxAmount: number;
  estimatedTotal: number;
  reconciliationFlags: string[];
  lines: ReconciledGstLine[];
}

export function reconcileOrderGstLines(params: {
  orderDiscountAmount: number;
  shippingFee: number;
  estimatedTotal: number;
  orderTaxRateRaw: unknown;
  orderStatus: string;
  dispatchedAt?: string | null;
  hasIssuedInvoice: boolean;
  customerGstin?: string | null;
  supplierStateCode: string;
  shippingState: string;
  shippingStateCode?: string | null;
  shippingAddressText: string;
  rawItems: ReadonlyArray<Record<string, unknown>>;
  productMetaById?: Map<string, ProductGstMeta>;
}): ReconciledOrderGstResult {
  const flags = new Set<string>();
  const shippingFee = round2(Math.max(0, params.shippingFee));
  const estimatedTotal = round2(Math.max(0, params.estimatedTotal));
  const orderDiscountPaise = toPaise(Math.max(0, params.orderDiscountAmount));

  const pos = determinePlaceOfSupply({
    supplierStateCode: params.supplierStateCode,
    deliveryState: params.shippingState,
    deliveryStateCode: params.shippingStateCode,
  });

  const conflict = detectAddressStateConflict(params.shippingState, params.shippingAddressText);
  if (conflict.hasConflict) {
    flags.add(`ADDRESS_STATE_CONFLICT(${params.shippingState} vs ${conflict.conflictingState})`);
  }

  const isShipped =
    params.orderStatus.toUpperCase() === 'SHIPPED' ||
    params.orderStatus.toUpperCase() === 'DELIVERED' ||
    Boolean(params.dispatchedAt);
  if (isShipped && !params.hasIssuedInvoice) {
    flags.add('MISSING_INVOICE_ON_SHIPPED');
  }

  const customerGstCategory = determineCustomerGstCategory(params.customerGstin);
  const orderRateDecimal = normalizeGstRateDecimal(params.orderTaxRateRaw);

  // Build gross selling-price lines in integer paise
  const grossLines = params.rawItems.map((it, idx) => {
    const qty = Math.max(1, Number(it.quantity ?? 1));
    const unitPrice = round2(Math.max(0, Number(it.unitPrice ?? it.price ?? 0)));
    const grossLinePaise = toPaise(unitPrice * qty);
    const explicitTotal = Number(it.totalAmount ?? 0);
    const hasExplicitLineTotal = Number.isFinite(explicitTotal) && explicitTotal > 0;
    const explicitLineTotalPaise = hasExplicitLineTotal ? toPaise(explicitTotal) : grossLinePaise;
    return { it, idx, qty, unitPrice, grossLinePaise, hasExplicitLineTotal, explicitLineTotalPaise };
  });

  const totalGrossPaise = grossLines.reduce((s, l) => s + l.grossLinePaise, 0);

  // Determine exact per-line order-coupon discount in integer paise so sum === orderDiscountPaise
  const hasConsistentExplicitTotals =
    grossLines.length > 0 &&
    grossLines.every((l) => l.hasExplicitLineTotal) &&
    Math.abs(
      grossLines.reduce((s, l) => s + (l.grossLinePaise - l.explicitLineTotalPaise), 0) -
        orderDiscountPaise
    ) <= 2;

  let allocatedDiscountPaise = 0;
  const allocatedDiscounts: number[] = grossLines.map((l, i) => {
    if (hasConsistentExplicitTotals) {
      return Math.max(0, l.grossLinePaise - l.explicitLineTotalPaise);
    }
    const persistedPaise = Number(l.it.couponDiscountPaise);
    if (Number.isSafeInteger(persistedPaise) && persistedPaise >= 0) {
      return persistedPaise;
    }
    if (orderDiscountPaise <= 0 || totalGrossPaise <= 0) return 0;
    if (i === grossLines.length - 1) {
      return Math.max(0, orderDiscountPaise - allocatedDiscountPaise);
    }
    const share = Math.round((l.grossLinePaise / totalGrossPaise) * orderDiscountPaise);
    allocatedDiscountPaise += share;
    return share;
  });

  // Safety: if persisted couponDiscountPaise was only partially present and sum drifts, reallocate proportionally
  const discountSumPaise = allocatedDiscounts.reduce((s, d) => s + d, 0);
  if (orderDiscountPaise > 0 && Math.abs(discountSumPaise - orderDiscountPaise) > 2 && totalGrossPaise > 0) {
    let running = 0;
    for (let i = 0; i < grossLines.length; i += 1) {
      if (i === grossLines.length - 1) {
        allocatedDiscounts[i] = Math.max(0, orderDiscountPaise - running);
      } else {
        const share = Math.round((grossLines[i].grossLinePaise / totalGrossPaise) * orderDiscountPaise);
        allocatedDiscounts[i] = share;
        running += share;
      }
    }
  }

  let sumTaxablePaise = 0;
  let sumCgstPaise = 0;
  let sumSgstPaise = 0;
  let sumIgstPaise = 0;
  let sumCessPaise = 0;
  let sumTaxPaise = 0;
  let sumDiscountPaise = 0;

  const lines: ReconciledGstLine[] = grossLines.map((l, i) => {
    const { it, idx, qty, unitPrice, grossLinePaise } = l;
    const productId = String(it.productId || it.product_id || '');
    const productMeta = productId ? params.productMetaById?.get(productId) : undefined;

    const rawHsn = String(it.hsnCode || it.hsn_code || productMeta?.hsnCode || '').trim();
    const hsnValid = rawHsn ? validateHsnCode(rawHsn).valid : false;
    if (!hsnValid) {
      flags.add('MISSING_HSN');
    }

    const uqc = String(it.uqc || productMeta?.uqc || 'PCS').trim().toUpperCase();
    const rawRate =
      it.gstRate !== undefined && it.gstRate !== null
        ? it.gstRate
        : productMeta?.gstRate !== undefined && productMeta?.gstRate !== null
          ? productMeta.gstRate
          : orderRateDecimal;
    const gstRateDecimal = normalizeGstRateDecimal(rawRate);
    const cessRateDecimal = normalizeGstRateDecimal(it.cessRate ?? productMeta?.cessRate ?? 0);

    const discPaise = allocatedDiscounts[i] ?? 0;
    const finalLinePaise = Math.max(0, grossLinePaise - discPaise);

    const breakdown = calculateInclusiveGstLinePaise({
      finalLinePaise,
      gstRatePercent: gstRateDecimal * 100,
      cessRatePercent: cessRateDecimal * 100,
      isIntraState: pos.isIntraState,
    });

    sumDiscountPaise += discPaise;
    sumTaxablePaise += breakdown.taxablePaise;
    sumCgstPaise += breakdown.cgstPaise;
    sumSgstPaise += breakdown.sgstPaise;
    sumIgstPaise += breakdown.igstPaise;
    sumCessPaise += breakdown.cessPaise;
    sumTaxPaise += breakdown.totalTaxPaise;

    return {
      lineNo: Number(it.serialNo ?? idx + 1),
      productId,
      productName: String(productMeta?.gstDescription || it.description || it.name || it.productName || 'Garment'),
      sku: String(it.sku || ''),
      color: String(it.color || it.selectedColor || ''),
      size: String(it.size || it.selectedSize || ''),
      hsnCode: hsnValid ? rawHsn : rawHsn || 'MISSING_HSN',
      hsnMissing: !hsnValid,
      uqc,
      quantity: qty,
      unitPrice,
      grossItemValue: grossLinePaise / 100,
      discountAmount: discPaise / 100,
      taxableValue: breakdown.taxablePaise / 100,
      gstRateDecimal,
      cgstRateDecimal: pos.isIntraState ? gstRateDecimal / 2 : 0,
      cgstAmount: breakdown.cgstPaise / 100,
      sgstRateDecimal: pos.isIntraState ? gstRateDecimal / 2 : 0,
      sgstAmount: breakdown.sgstPaise / 100,
      igstRateDecimal: pos.isIntraState ? 0 : gstRateDecimal,
      igstAmount: breakdown.igstPaise / 100,
      cessRateDecimal,
      cessAmount: breakdown.cessPaise / 100,
      taxAmount: breakdown.totalTaxPaise / 100,
      lineTotal: finalLinePaise / 100,
    };
  });

  return {
    customerGstCategory,
    placeOfSupply: pos.stateName,
    placeOfSupplyStateCode: pos.stateCode,
    isIntraState: pos.isIntraState,
    subtotal: totalGrossPaise / 100,
    discountAmount: sumDiscountPaise / 100,
    shippingFee,
    taxableValue: sumTaxablePaise / 100,
    cgstAmount: sumCgstPaise / 100,
    sgstAmount: sumSgstPaise / 100,
    igstAmount: sumIgstPaise / 100,
    cessAmount: sumCessPaise / 100,
    taxAmount: sumTaxPaise / 100,
    estimatedTotal: estimatedTotal > 0 ? estimatedTotal : (sumTaxablePaise + sumTaxPaise) / 100 + shippingFee,
    reconciliationFlags: Array.from(flags),
    lines,
  };
}
