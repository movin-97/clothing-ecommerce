// ==============================================================================
// ELAVIN FASHION HUB — Canonical Tax Invoice Service & PDF Download Client
// ==============================================================================

import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import {
  determineCustomerGstCategory,
  validateGstStatePair,
  validateGstin,
  validateHsnCode,
} from '@/lib/gst/gst-engine';

const GST_STATE_CODES: Record<string, string> = {
  'jammu and kashmir': '01',
  'himachal pradesh': '02',
  punjab: '03',
  chandigarh: '04',
  uttarakhand: '05',
  haryana: '06',
  delhi: '07',
  rajasthan: '08',
  'uttar pradesh': '09',
  bihar: '10',
  sikkim: '11',
  'arunachal pradesh': '12',
  nagaland: '13',
  manipur: '14',
  mizoram: '15',
  tripura: '16',
  meghalaya: '17',
  assam: '18',
  'west bengal': '19',
  jharkhand: '20',
  odisha: '21',
  chhattisgarh: '22',
  'madhya pradesh': '23',
  gujarat: '24',
  'dadra and nagar haveli and daman and diu': '26',
  maharashtra: '27',
  'andhra pradesh': '37',
  karnataka: '29',
  goa: '30',
  lakshadweep: '31',
  kerala: '32',
  'tamil nadu': '33',
  puducherry: '34',
  'andaman and nicobar islands': '35',
  telangana: '36',
  ladakh: '38',
};

function getGstStateCode(stateName: string): string | undefined {
  return GST_STATE_CODES[stateName.trim().toLowerCase()];
}
import type {
  CanonicalTaxInvoiceSnapshot,
  InvoiceLineItem,
  InvoicePartyAddress,
  InvoiceRecord,
  InvoiceSellerDetails,
  SellerSettingsValidation,
} from '../types';

function getClient() {
  const client = getSupabaseBrowserClient();
  if (!client) {
    throw new Error('Supabase client is unavailable in this environment.');
  }
  return client;
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function rupeesToPaise(value: number): number {
  return Math.round((value + Number.EPSILON) * 100);
}

function extractIncludedTax(grossPaise: number, rate: number): { taxablePaise: number; taxPaise: number } {
  const rateBasisPoints = Math.round(rate * 10_000);
  const denominator = BigInt(10_000 + rateBasisPoints);
  const gross = BigInt(grossPaise);
  const taxablePaise = Number((gross * 10_000n * 2n + denominator) / (denominator * 2n));
  return { taxablePaise, taxPaise: grossPaise - taxablePaise };
}

export function getIndianFinancialYear(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = date.getMonth() + 1; // 1-12
  const startYear = month >= 4 ? year : year - 1;
  const endYearShort = String((startYear + 1) % 100).padStart(2, '0');
  return `${startYear}-${endYearShort}`;
}

export function buildCanonicalInvoiceFilename(invoiceNumber: string): string {
  const sanitized = invoiceNumber.replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '');
  return `ELAVIN-INV-${sanitized || 'TAX-INVOICE'}.pdf`;
}

export function formatInvoiceDateIN(dateInput: string | Date): string {
  const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (Number.isNaN(d.getTime())) return String(dateInput);
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatInvoiceDateTimeIN(dateInput: string | Date): string {
  const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (Number.isNaN(d.getTime())) return String(dateInput);
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export function convertNumberToWordsINR(amount: number): string {
  const integerPart = Math.floor(Math.max(0, amount));
  const paisePart = Math.round((Math.max(0, amount) - integerPart) * 100);
  if (integerPart === 0 && paisePart === 0) return 'Zero Rupees Only';

  const ones = [
    '',
    'One',
    'Two',
    'Three',
    'Four',
    'Five',
    'Six',
    'Seven',
    'Eight',
    'Nine',
    'Ten',
    'Eleven',
    'Twelve',
    'Thirteen',
    'Fourteen',
    'Fifteen',
    'Sixteen',
    'Seventeen',
    'Eighteen',
    'Nineteen',
  ];
  const tens = [
    '',
    '',
    'Twenty',
    'Thirty',
    'Forty',
    'Fifty',
    'Sixty',
    'Seventy',
    'Eighty',
    'Ninety',
  ];

  function twoDigits(num: number): string {
    if (num < 20) return ones[num] ?? '';
    return (tens[Math.floor(num / 10)] ?? '') + (num % 10 !== 0 ? ` ${ones[num % 10] ?? ''}` : '');
  }

  function threeDigits(num: number): string {
    if (num < 100) return twoDigits(num);
    return `${ones[Math.floor(num / 100)] ?? ''} Hundred${num % 100 !== 0 ? ` and ${twoDigits(num % 100)}` : ''}`;
  }

  let words = '';
  const crore = Math.floor(integerPart / 10000000);
  let remainder = integerPart % 10000000;
  const lakh = Math.floor(remainder / 100000);
  remainder %= 100000;
  const thousand = Math.floor(remainder / 1000);
  remainder %= 1000;

  if (crore > 0) words += `${threeDigits(crore)} Crore `;
  if (lakh > 0) words += `${threeDigits(lakh)} Lakh `;
  if (thousand > 0) words += `${threeDigits(thousand)} Thousand `;
  if (remainder > 0) words += threeDigits(remainder);

  const rupeeStr = `${words.trim() || 'Zero'} Rupees`;
  if (paisePart > 0) {
    return `${rupeeStr} and ${twoDigits(paisePart)} Paise Only`;
  }
  return `${rupeeStr} Only`;
}

export function validateSellerSettingsForInvoice(
  taxVal: Record<string, unknown>,
  genVal: Record<string, unknown>
): SellerSettingsValidation {
  const missing: string[] = [];
  if (typeof taxVal.legalBusinessName !== 'string' || !taxVal.legalBusinessName.trim()) {
    missing.push('Legal Business Name (Settings -> GST & Tax)');
  }
  const gstinRaw = typeof taxVal.gstin === 'string' ? taxVal.gstin.trim() : '';
  const stateCodeRaw = typeof taxVal.stateCode === 'string' ? taxVal.stateCode.trim() : '';
  const stateNameRaw = typeof taxVal.registeredState === 'string' ? taxVal.registeredState.trim() : '';
  const addressRaw =
    typeof taxVal.invoiceBusinessAddress === 'string' && taxVal.invoiceBusinessAddress.trim()
      ? taxVal.invoiceBusinessAddress.trim()
      : typeof genVal.address === 'string'
        ? genVal.address.trim()
        : '';

  if (!gstinRaw) {
    missing.push('Seller GSTIN (Settings -> GST & Tax)');
  } else {
    const gstinCheck = validateGstin(gstinRaw, stateCodeRaw || undefined);
    if (!gstinCheck.valid) {
      missing.push(gstinCheck.error || 'Invalid Seller GSTIN (Settings -> GST & Tax)');
    }
  }
  if (!addressRaw) {
    missing.push('Registered Business Address (Settings -> General or GST & Tax)');
  }
  if (!stateNameRaw) {
    missing.push('Registered State (Settings -> GST & Tax)');
  }
  if (!stateCodeRaw) {
    missing.push('State Code (Settings -> GST & Tax)');
  } else if (stateNameRaw) {
    const stateCheck = validateGstStatePair(stateNameRaw, stateCodeRaw);
    if (!stateCheck.valid) {
      missing.push(stateCheck.error || 'State/Code mismatch (Settings -> GST & Tax)');
    }
  }
  if (String(taxVal.registrationType || '').toUpperCase() === 'COMPOSITION') {
    missing.push(
      'Composition Scheme taxpayers cannot issue a regular GST Tax Invoice or collect GST separately (Settings -> GST & Tax).'
    );
  }

  return {
    valid: missing.length === 0,
    missingFields: missing,
  };
}

function parseAddressObject(
  raw: unknown,
  fallbackStateCode: string
): InvoicePartyAddress {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const state = String(obj.state || '').trim() || 'Maharashtra';
  const resolvedStateCode =
    String(obj.stateCode || obj.state_code || '').trim() ||
    getGstStateCode(state) ||
    fallbackStateCode ||
    '—';

  const gstinRaw = typeof obj.gstin === 'string' ? obj.gstin.trim() : '';

  return {
    name: String(obj.fullName || obj.name || 'Customer').trim(),
    phone: String(obj.phone || '').trim(),
    addressLine1: String(obj.addressLine1 || obj.address_line1 || '').trim(),
    addressLine2:
      typeof obj.addressLine2 === 'string' && obj.addressLine2.trim()
        ? obj.addressLine2.trim()
        : typeof obj.address_line2 === 'string' && obj.address_line2.trim()
          ? obj.address_line2.trim()
          : undefined,
    city: String(obj.city || '').trim(),
    state,
    pincode: String(obj.pincode || '').trim(),
    country: String(obj.country || 'India').trim() || 'India',
    stateCode: resolvedStateCode,
    ...(gstinRaw ? { gstin: gstinRaw } : {}),
  };
}

export function isOrderEligibleForInvoice(orderRow: Record<string, unknown>): {
  eligible: boolean;
  reason?: string;
} {
  const orderStatus = String(orderRow.order_status || '').toUpperCase();
  const paymentStatus = String(orderRow.payment_status || '').toUpperCase();
  const isCod =
    String(orderRow.razorpay_order_id || '').toUpperCase().startsWith('COD_') ||
    String(orderRow.payment_method || '').toUpperCase() === 'COD';

  if (orderStatus === 'CANCELLED') {
    return { eligible: false, reason: 'Cancelled orders are not eligible for tax invoice issuance.' };
  }
  if (paymentStatus === 'FAILED' || paymentStatus === 'CANCELLED') {
    return { eligible: false, reason: 'Orders with failed or cancelled payments cannot be invoiced.' };
  }
  if (!isCod && paymentStatus !== 'PAID') {
    return {
      eligible: false,
      reason: 'Awaiting confirmed payment capture before issuing a statutory tax invoice.',
    };
  }
  return { eligible: true };
}

export function buildCanonicalTaxInvoiceSnapshot(
  orderRow: Record<string, unknown>,
  taxVal: Record<string, unknown>,
  genVal: Record<string, unknown>,
  meta: {
    invoiceNumber: string;
    invoiceDateIso: string;
    financialYear: string;
  }
): CanonicalTaxInvoiceSnapshot {
  const sellerState = String(taxVal.registeredState || 'Maharashtra').trim();
  const sellerStateCode =
    String(taxVal.stateCode || getGstStateCode(sellerState) || '27').trim();

  const seller: InvoiceSellerDetails = {
    legalName: String(taxVal.legalBusinessName || '').trim(),
    tradeName: String(
      (typeof taxVal.invoiceDisplayName === 'string' && taxVal.invoiceDisplayName.trim()) ||
      genVal.storeName ||
      genVal.businessName ||
      'Elavin Fashion Hub'
    ).trim(),
    logoUrl: typeof genVal.logoUrl === 'string' && genVal.logoUrl.trim() ? genVal.logoUrl.trim() : undefined,
    address: String(
      (typeof taxVal.invoiceBusinessAddress === 'string' && taxVal.invoiceBusinessAddress.trim()) ||
      genVal.address ||
      ''
    ).trim(),
    city: typeof genVal.city === 'string' && genVal.city.trim() ? genVal.city.trim() : undefined,
    state: sellerState,
    stateCode: sellerStateCode,
    pincode: typeof genVal.pincode === 'string' && genVal.pincode.trim() ? genVal.pincode.trim() : undefined,
    gstin: String(taxVal.gstin || '').trim(),
    registrationType:
      String(taxVal.registrationType || '').toUpperCase() === 'COMPOSITION'
        ? 'COMPOSITION'
        : 'REGULAR',
    email: String(genVal.supportEmail || genVal.contactEmail || '').trim(),
    phone: String(genVal.supportPhone || genVal.contactPhone || '').trim(),
    authorizedSignatoryName:
      typeof taxVal.authorizedSignatoryName === 'string' && taxVal.authorizedSignatoryName.trim()
        ? taxVal.authorizedSignatoryName.trim()
        : undefined,
    signatureImageUrl:
      typeof taxVal.signatureImageUrl === 'string' && taxVal.signatureImageUrl.trim()
        ? taxVal.signatureImageUrl.trim()
        : undefined,
  };

  const shippingAddress = parseAddressObject(orderRow.delivery_address, sellerStateCode);
  const billingAddress = orderRow.billing_address
    ? parseAddressObject(orderRow.billing_address, sellerStateCode)
    : { ...shippingAddress };

  const isIntraState =
    shippingAddress.state.trim().toLowerCase() === sellerState.trim().toLowerCase() ||
    (shippingAddress.stateCode !== '—' && shippingAddress.stateCode === sellerStateCode);

  const rawItems = Array.isArray(orderRow.items)
    ? (orderRow.items as Record<string, unknown>[])
    : [];
  if (rawItems.length === 0) {
    throw new Error('Order contains no line items to invoice.');
  }

  const orderLevelTaxRateRaw = Number(orderRow.tax_rate);
  const orderLevelTaxRate =
    Number.isFinite(orderLevelTaxRateRaw) && orderLevelTaxRateRaw >= 0
      ? orderLevelTaxRateRaw > 1
        ? orderLevelTaxRateRaw / 100
        : orderLevelTaxRateRaw
      : null;

  // Gross selling price subtotal from order snapshot (GST-inclusive)
  const grossLines = rawItems.map((it) => {
    const qty = Math.max(1, Number(it.quantity ?? 1));
    const unitPrice = Number(it.price ?? 0);
    const lineTotal =
      Number(it.lineTotal ?? it.line_total ?? 0) > 0
        ? Number(it.lineTotal ?? it.line_total)
        : round2(unitPrice * qty);
    return { it, qty, unitPrice, lineTotal };
  });

  const grossMerchandiseSelling = round2(
    grossLines.reduce((sum, l) => sum + l.lineTotal, 0)
  );
  const couponDiscount = round2(Math.max(0, Number(orderRow.discount_amount ?? 0)));
  const shippingCharge = round2(Math.max(0, Number(orderRow.shipping_fee ?? 0)));
  const estimatedTotal = round2(Math.max(0, Number(orderRow.estimated_total ?? 0)));

  // Apportion coupon discount proportionally so sum(item.totalAmount) + shippingCharge === estimatedTotal
  const targetMerchandiseTotal = round2(Math.max(0, estimatedTotal - shippingCharge));
  const effectiveOrderDiscount = round2(
    Math.max(0, grossMerchandiseSelling - targetMerchandiseTotal)
  );

  let allocatedDiscountSoFar = 0;
  let productDiscountsTotal = 0;
  let taxableSubtotal = 0;
  let cgstTotal = 0;
  let sgstTotal = 0;
  let igstTotal = 0;

  const items: InvoiceLineItem[] = grossLines.map((entry, idx) => {
    const { it, qty, unitPrice, lineTotal } = entry;
    const rawItemRate = it.gstRate !== undefined && it.gstRate !== null ? Number(it.gstRate) : null;
    let rate =
      rawItemRate !== null && Number.isFinite(rawItemRate) && rawItemRate >= 0
        ? rawItemRate > 1
          ? rawItemRate / 100
          : rawItemRate
        : orderLevelTaxRate;

    if (rate === null || !Number.isFinite(rate)) {
      throw new Error(
        `Historical GST rate snapshot is missing for item "${String(it.name || it.sku || idx + 1)}".`
      );
    }

    const originalUnitPrice = Number(it.originalPrice ?? it.original_price ?? unitPrice);
    const mrpDiscount =
      Number.isFinite(originalUnitPrice) && originalUnitPrice > unitPrice
        ? round2((originalUnitPrice - unitPrice) * qty)
        : 0;
    productDiscountsTotal = round2(productDiscountsTotal + mrpDiscount);

    const persistedCouponDiscountPaise = Number(it.couponDiscountPaise);
    let apportionedCoupon = Number.isSafeInteger(persistedCouponDiscountPaise)
      ? persistedCouponDiscountPaise / 100
      : 0;
    const hasPersistedCouponAllocation = Number.isSafeInteger(persistedCouponDiscountPaise);
    if (!hasPersistedCouponAllocation && effectiveOrderDiscount > 0 && grossMerchandiseSelling > 0) {
      if (idx === grossLines.length - 1) {
        apportionedCoupon = round2(effectiveOrderDiscount - allocatedDiscountSoFar);
      } else {
        apportionedCoupon = round2((lineTotal / grossMerchandiseSelling) * effectiveOrderDiscount);
        allocatedDiscountSoFar = round2(allocatedDiscountSoFar + apportionedCoupon);
      }
    }

    const finalLineTotalPaise = rupeesToPaise(Math.max(0, lineTotal - apportionedCoupon));
    const finalLineTotal = finalLineTotalPaise / 100;
    const includedTax = extractIncludedTax(finalLineTotalPaise, rate);
    const taxableValue = includedTax.taxablePaise / 100;
    const lineTaxAmount = includedTax.taxPaise / 100;

    taxableSubtotal = round2(taxableSubtotal + taxableValue);

    let cgstRate: number | undefined;
    let cgstAmount: number | undefined;
    let sgstRate: number | undefined;
    let sgstAmount: number | undefined;
    let igstRate: number | undefined;
    let igstAmount: number | undefined;

    if (isIntraState) {
      cgstRate = round2((rate / 2) * 100) / 100;
      sgstRate = round2((rate / 2) * 100) / 100;
      cgstAmount = round2(lineTaxAmount / 2);
      sgstAmount = round2(lineTaxAmount - cgstAmount);
      cgstTotal = round2(cgstTotal + cgstAmount);
      sgstTotal = round2(sgstTotal + sgstAmount);
    } else {
      igstRate = rate;
      igstAmount = lineTaxAmount;
      igstTotal = round2(igstTotal + igstAmount);
    }

    const rawHsn =
      typeof it.hsnCode === 'string' && it.hsnCode.trim()
        ? it.hsnCode.trim()
        : typeof it.hsn_code === 'string' && it.hsn_code.trim()
          ? it.hsn_code.trim()
          : '';
    const hsnValid = rawHsn ? validateHsnCode(rawHsn).valid : false;
    const hsnSnapshot = hsnValid ? rawHsn : rawHsn || 'MISSING_HSN';
    const uqcSnapshot =
      typeof it.uqc === 'string' && it.uqc.trim() ? it.uqc.trim().toUpperCase() : 'PCS';
    const itemDesc =
      typeof it.gstDescription === 'string' && it.gstDescription.trim()
        ? it.gstDescription.trim()
        : String(it.name || 'Garment').trim();

    return {
      serialNo: idx + 1,
      description: itemDesc,
      hsnCode: hsnSnapshot,
      hsnMissing: !hsnValid,
      uqc: uqcSnapshot,
      sku: String(it.sku || '—').trim(),
      size: String(it.selectedSize || it.size || 'Free').trim(),
      color: String(it.selectedColor || it.color || 'Standard').trim(),
      quantity: qty,
      unitPrice: round2(unitPrice),
      discount: round2(mrpDiscount + apportionedCoupon),
      taxableValue,
      gstRate: rate,
      cgstRate,
      cgstAmount,
      sgstRate,
      sgstAmount,
      igstRate,
      igstAmount,
      taxAmount: lineTaxAmount,
      totalAmount: finalLineTotal,
    };
  });

  const totalTax = round2(cgstTotal + sgstTotal + igstTotal);
  const paymentStatus = String(orderRow.payment_status || 'PENDING').toUpperCase();
  const razorpayOrderId = String(orderRow.razorpay_order_id || '');
  const razorpayPaymentId =
    typeof orderRow.razorpay_payment_id === 'string' && orderRow.razorpay_payment_id.trim()
      ? orderRow.razorpay_payment_id.trim()
      : undefined;

  const isCod =
    razorpayOrderId.toUpperCase().startsWith('COD_') ||
    String(orderRow.payment_method || '').toUpperCase() === 'COD';

  const isPaid = paymentStatus === 'PAID';
  const amountPaid = isPaid ? estimatedTotal : 0;
  const outstandingAmount = round2(Math.max(0, estimatedTotal - amountPaid));
  const refundedAmount = round2(Math.max(0, Number(orderRow.refund_amount ?? 0)));

  const orderId = String(orderRow.id);
  const orderNumber = `ORD-${orderId.slice(0, 8).toUpperCase()}`;
  const createdAt = String(orderRow.created_at || new Date().toISOString());
  const updatedAt = String(orderRow.updated_at || createdAt);

  return {
    documentTitle: 'TAX INVOICE',
    copyLabel: 'Original for Recipient',
    invoiceNumber: meta.invoiceNumber,
    invoiceDate: formatInvoiceDateIN(meta.invoiceDateIso),
    invoiceDateIso: meta.invoiceDateIso,
    financialYear: meta.financialYear,
    orderId,
    orderNumber,
    orderDate: formatInvoiceDateIN(createdAt),
    placeOfSupply: shippingAddress.state,
    placeOfSupplyStateCode: shippingAddress.stateCode,
    customerGstCategory: determineCustomerGstCategory(
      (typeof orderRow.customer_gstin === 'string' && orderRow.customer_gstin.trim()) ||
      billingAddress.gstin
    ),
    salesChannel:
      typeof orderRow.sales_channel === 'string' && orderRow.sales_channel.trim()
        ? orderRow.sales_channel.trim().toUpperCase()
        : 'DIRECT',
    reverseCharge: 'No',
    isIntraState,
    seller,
    billingAddress,
    shippingAddress,
    items,
    summary: {
      productSubtotal: round2(grossMerchandiseSelling + productDiscountsTotal),
      totalQuantity: items.reduce((s, it) => s + it.quantity, 0),
      productDiscounts: productDiscountsTotal,
      couponDiscount,
      couponCode:
        typeof orderRow.coupon_code === 'string' && orderRow.coupon_code.trim()
          ? orderRow.coupon_code.trim()
          : undefined,
      shippingCharge,
      taxableSubtotal,
      cgstTotal,
      sgstTotal,
      igstTotal,
      totalTax,
      finalInvoiceTotal: estimatedTotal,
      amountPaid,
      outstandingAmount,
      ...(refundedAmount > 0 ? { refundedAmount } : {}),
    },
    grandTotalInWords: convertNumberToWordsINR(estimatedTotal),
    paymentDetails: {
      paymentGateway: isCod ? 'Cash on Delivery' : 'Razorpay',
      paymentStatus,
      paymentMode: isCod ? 'Cash on Delivery (COD)' : 'Online Payment (Prepaid)',
      transactionReference: isCod
        ? razorpayPaymentId || 'Cash on Delivery — Payable upon Delivery'
        : razorpayPaymentId || razorpayOrderId || 'Pending Confirmation',
      paymentDateTime: isPaid ? formatInvoiceDateTimeIN(updatedAt) : undefined,
      paidAmount: amountPaid,
    },
  };
}

function mapInvoiceRow(row: Record<string, unknown>): InvoiceRecord {
  return {
    id: String(row.id),
    orderId: String(row.order_id),
    customerId: row.customer_id ? String(row.customer_id) : null,
    invoiceNumber: String(row.invoice_number),
    financialYear: String(row.financial_year),
    sequenceNumber: Number(row.sequence_number),
    invoiceDate: String(row.invoice_date),
    status: String(row.status) as InvoiceRecord['status'],
    snapshot: row.snapshot as CanonicalTaxInvoiceSnapshot,
    pdfStoragePath: row.pdf_storage_path ? String(row.pdf_storage_path) : null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export async function fetchIssuedInvoiceByOrderId(
  orderId: string
): Promise<InvoiceRecord | null> {
  if (!orderId) return null;
  const supabase = getClient();
  const { data, error } = await supabase
    .from('invoices')
    .select('*')
    .eq('order_id', orderId)
    .eq('status', 'ISSUED')
    .maybeSingle();

  if (error || !data) return null;
  return mapInvoiceRow(data as Record<string, unknown>);
}

export async function fetchIssuedInvoicesForOrderIds(
  orderIds: string[]
): Promise<Record<string, InvoiceRecord>> {
  if (orderIds.length === 0) return {};
  const supabase = getClient();
  const { data, error } = await supabase
    .from('invoices')
    .select('*')
    .in('order_id', orderIds)
    .eq('status', 'ISSUED');

  if (error || !Array.isArray(data)) return {};
  const result: Record<string, InvoiceRecord> = {};
  for (const row of data) {
    const rec = mapInvoiceRow(row as Record<string, unknown>);
    result[rec.orderId] = rec;
  }
  return result;
}

async function loadStoreInvoiceSettings(supabase: ReturnType<typeof getClient>): Promise<{
  taxVal: Record<string, unknown>;
  genVal: Record<string, unknown>;
}> {
  const { data } = await supabase
    .from('store_settings')
    .select('key, value')
    .in('key', ['tax', 'general']);

  let taxVal: Record<string, unknown> = {};
  let genVal: Record<string, unknown> = {};

  if (Array.isArray(data)) {
    for (const row of data) {
      if (row?.key === 'tax' && row.value && typeof row.value === 'object') {
        taxVal = row.value as Record<string, unknown>;
      } else if (row?.key === 'general' && row.value && typeof row.value === 'object') {
        genVal = row.value as Record<string, unknown>;
      }
    }
  }
  return { taxVal, genVal };
}

export async function fetchAdminInvoiceWorkspace(orderId: string): Promise<{
  issuedInvoice: InvoiceRecord | null;
  previewSnapshot: CanonicalTaxInvoiceSnapshot;
  validation: SellerSettingsValidation;
  eligibility: { eligible: boolean; reason?: string };
} | null> {
  const supabase = getClient();

  const [{ data: orderRow, error: orderErr }, existingInvoice, settings] = await Promise.all([
    supabase.from('orders').select('*').eq('id', orderId).maybeSingle(),
    fetchIssuedInvoiceByOrderId(orderId),
    loadStoreInvoiceSettings(supabase),
  ]);

  if (orderErr || !orderRow) return null;

  const validation = validateSellerSettingsForInvoice(settings.taxVal, settings.genVal);
  const eligibility = isOrderEligibleForInvoice(orderRow as Record<string, unknown>);

  if (existingInvoice) {
    return {
      issuedInvoice: existingInvoice,
      previewSnapshot: existingInvoice.snapshot,
      validation,
      eligibility,
    };
  }

  const fy = getIndianFinancialYear(new Date(String(orderRow.created_at || Date.now())));
  const prefix =
    typeof settings.taxVal.invoicePrefix === 'string' && settings.taxVal.invoicePrefix.trim()
      ? settings.taxVal.invoicePrefix.trim()
      : `ELAVIN/${fy}/`;
  const previewSnapshot = buildCanonicalTaxInvoiceSnapshot(
    orderRow as Record<string, unknown>,
    settings.taxVal,
    settings.genVal,
    {
      invoiceNumber: `${prefix}DRAFT`,
      invoiceDateIso: new Date().toISOString(),
      financialYear: fy,
    }
  );

  return {
    issuedInvoice: null,
    previewSnapshot,
    validation,
    eligibility,
  };
}

export async function issueOrderInvoiceAdmin(orderId: string): Promise<InvoiceRecord> {
  const supabase = getClient();

  const existing = await fetchIssuedInvoiceByOrderId(orderId);
  if (existing) {
    return existing;
  }

  const [{ data: orderRow, error: orderErr }, settings] = await Promise.all([
    supabase.from('orders').select('*').eq('id', orderId).single(),
    loadStoreInvoiceSettings(supabase),
  ]);

  if (orderErr || !orderRow) {
    throw new Error('Order could not be found for invoice issuance.');
  }

  const eligibility = isOrderEligibleForInvoice(orderRow as Record<string, unknown>);
  if (!eligibility.eligible) {
    throw new Error(eligibility.reason || 'Order is not eligible for invoice issuance.');
  }

  const validation = validateSellerSettingsForInvoice(settings.taxVal, settings.genVal);
  if (!validation.valid) {
    throw new Error(
      `Missing required Business/Tax settings: ${validation.missingFields.join(', ')}.`
    );
  }

  const now = new Date();
  const fy = getIndianFinancialYear(now);
  const startFrom = Math.max(1, Number(settings.taxVal.nextInvoiceNumber ?? 1));

  const { data: seqData, error: seqErr } = await supabase.rpc('next_invoice_sequence', {
    p_financial_year: fy,
    p_start_from: startFrom,
  });

  if (seqErr || !seqData) {
    throw new Error(
      `Failed to allocate financial-year invoice sequence: ${seqErr?.message || 'Unknown error'}`
    );
  }

  const sequenceNumber = Number(seqData);
  const prefix =
    typeof settings.taxVal.invoicePrefix === 'string' && settings.taxVal.invoicePrefix.trim()
      ? settings.taxVal.invoicePrefix.trim()
      : `ELAVIN/${fy}/`;
  const invoiceNumber = `${prefix}${String(sequenceNumber).padStart(6, '0')}`;
  const invoiceDateIso = now.toISOString();

  const snapshot = buildCanonicalTaxInvoiceSnapshot(
    orderRow as Record<string, unknown>,
    settings.taxVal,
    settings.genVal,
    {
      invoiceNumber,
      invoiceDateIso,
      financialYear: fy,
    }
  );

  const { data: userRes } = await supabase.auth.getUser();

  const { data: inserted, error: insertErr } = await supabase
    .from('invoices')
    .insert({
      order_id: orderId,
      customer_id: orderRow.customer_id ?? null,
      invoice_number: invoiceNumber,
      financial_year: fy,
      sequence_number: sequenceNumber,
      invoice_date: invoiceDateIso,
      status: 'ISSUED',
      snapshot,
      issued_by: userRes?.user?.id ?? null,
    })
    .select('*')
    .single();

  if (insertErr) {
    // Handle concurrent race if another staff issued it simultaneously
    const raceExisting = await fetchIssuedInvoiceByOrderId(orderId);
    if (raceExisting) return raceExisting;
    throw new Error(`Failed to persist tax invoice: ${insertErr.message}`);
  }

  // Keep Settings preview nextInvoiceNumber aligned best-effort
  try {
    await supabase
      .from('store_settings')
      .update({
        value: { ...settings.taxVal, nextInvoiceNumber: sequenceNumber + 1 },
        updated_at: new Date().toISOString(),
      })
      .eq('key', 'tax');
  } catch {
    // Non-fatal
  }

  return mapInvoiceRow(inserted as Record<string, unknown>);
}

export async function downloadInvoicePdfDirect(
  orderId: string,
  invoiceNumberHint?: string
): Promise<string> {
  const supabase = getClient();
  const { data: sessionData, error: sessionErr } = await supabase.auth.getSession();
  const accessToken = sessionData?.session?.access_token;

  if (sessionErr || !accessToken) {
    throw new Error('Please sign in to download your tax invoice.');
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error('Supabase configuration is missing.');
  }

  const endpoint = `${supabaseUrl}/functions/v1/download-invoice-pdf?orderId=${encodeURIComponent(orderId)}`;
  const res = await fetch(endpoint, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      apikey: supabaseAnonKey,
    },
  });

  if (!res.ok) {
    let errMsg = `Unable to download invoice PDF (HTTP ${res.status}).`;
    try {
      const body = (await res.json()) as { error?: string };
      if (body?.error) errMsg = body.error;
    } catch {
      // Ignore JSON parse fallback
    }
    throw new Error(errMsg);
  }

  const blob = await res.blob();
  const disposition = res.headers.get('Content-Disposition') || '';
  const filenameMatch = disposition.match(/filename="?([^";\n]+)"?/i);
  const filename =
    filenameMatch?.[1] ||
    buildCanonicalInvoiceFilename(invoiceNumberHint || orderId.slice(0, 8).toUpperCase());

  const objectUrl = URL.createObjectURL(blob);
  try {
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = filename;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  } finally {
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
  }

  return filename;
}
