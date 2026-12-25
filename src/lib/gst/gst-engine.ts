// ==============================================================================
// ELAVIN FASHION HUB — Authoritative Indian GST Calculation & Validation Engine
// Pure, framework-agnostic, integer-paise arithmetic.
// Shared across Admin Settings, Product Management, Invoices, and GST Exports.
// ==============================================================================

export interface GstStateEntry {
  code: string;
  name: string;
  isUt: boolean;
}

export const GST_STATES: readonly GstStateEntry[] = [
  { code: '01', name: 'Jammu and Kashmir', isUt: true },
  { code: '02', name: 'Himachal Pradesh', isUt: false },
  { code: '03', name: 'Punjab', isUt: false },
  { code: '04', name: 'Chandigarh', isUt: true },
  { code: '05', name: 'Uttarakhand', isUt: false },
  { code: '06', name: 'Haryana', isUt: false },
  { code: '07', name: 'Delhi', isUt: true },
  { code: '08', name: 'Rajasthan', isUt: false },
  { code: '09', name: 'Uttar Pradesh', isUt: false },
  { code: '10', name: 'Bihar', isUt: false },
  { code: '11', name: 'Sikkim', isUt: false },
  { code: '12', name: 'Arunachal Pradesh', isUt: false },
  { code: '13', name: 'Nagaland', isUt: false },
  { code: '14', name: 'Manipur', isUt: false },
  { code: '15', name: 'Mizoram', isUt: false },
  { code: '16', name: 'Tripura', isUt: false },
  { code: '17', name: 'Meghalaya', isUt: false },
  { code: '18', name: 'Assam', isUt: false },
  { code: '19', name: 'West Bengal', isUt: false },
  { code: '20', name: 'Jharkhand', isUt: false },
  { code: '21', name: 'Odisha', isUt: false },
  { code: '22', name: 'Chhattisgarh', isUt: false },
  { code: '23', name: 'Madhya Pradesh', isUt: false },
  { code: '24', name: 'Gujarat', isUt: false },
  { code: '26', name: 'Dadra and Nagar Haveli and Daman and Diu', isUt: true },
  { code: '27', name: 'Maharashtra', isUt: false },
  { code: '29', name: 'Karnataka', isUt: false },
  { code: '30', name: 'Goa', isUt: false },
  { code: '31', name: 'Lakshadweep', isUt: true },
  { code: '32', name: 'Kerala', isUt: false },
  { code: '33', name: 'Tamil Nadu', isUt: false },
  { code: '34', name: 'Puducherry', isUt: true },
  { code: '35', name: 'Andaman and Nicobar Islands', isUt: true },
  { code: '36', name: 'Telangana', isUt: false },
  { code: '37', name: 'Andhra Pradesh', isUt: false },
  { code: '38', name: 'Ladakh', isUt: true },
  { code: '97', name: 'Other Territory', isUt: true },
] as const;

const STATE_BY_CODE = new Map<string, GstStateEntry>(GST_STATES.map((s) => [s.code, s]));
const STATE_BY_NAME = new Map<string, GstStateEntry>(
  GST_STATES.map((s) => [s.name.toLowerCase(), s])
);

export const GST_UQC_OPTIONS = ['PCS', 'NOS', 'SET', 'PRS', 'MTR', 'BOX', 'OTH'] as const;
export type GstUqc = (typeof GST_UQC_OPTIONS)[number];

export const GST_REGISTRATION_TYPES = ['REGULAR', 'COMPOSITION'] as const;
export type GstRegistrationType = (typeof GST_REGISTRATION_TYPES)[number];

export const SALES_CHANNELS = ['INSTAGRAM', 'FACEBOOK', 'WHATSAPP', 'DIRECT'] as const;
export type SalesChannel = (typeof SALES_CHANNELS)[number];

export const GST_RATE_SLABS = [0, 0.25, 3, 5, 12, 18, 28] as const;

export const GSTIN_FORMAT_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
export const HSN_FORMAT_RE = /^(?:[0-9]{4}|[0-9]{6}|[0-9]{8})$/;

export function getGstStateByCode(code: string | undefined | null): GstStateEntry | undefined {
  if (!code) return undefined;
  return STATE_BY_CODE.get(code.trim().padStart(2, '0'));
}

export function getGstStateByName(name: string | undefined | null): GstStateEntry | undefined {
  if (!name) return undefined;
  return STATE_BY_NAME.get(name.trim().toLowerCase());
}

export interface NormalizedGstState {
  code: string;
  name: string;
  valid: boolean;
  wasNormalized: boolean;
}

/**
 * Resolves a GST state pair to its authoritative official GST state entry when
 * the state code is valid. Keeps `validateGstStatePair` strict for API/save checks.
 */
export function normalizeGstState(
  stateName: string | undefined | null,
  stateCode: string | undefined | null
): NormalizedGstState {
  const rawCode = (stateCode ?? '').trim();
  const rawName = (stateName ?? '').trim();
  const paddedCode = rawCode ? rawCode.padStart(2, '0') : '';
  const entryByCode = paddedCode ? STATE_BY_CODE.get(paddedCode) : undefined;

  if (entryByCode) {
    return {
      code: entryByCode.code,
      name: entryByCode.name,
      valid: true,
      wasNormalized: rawName !== entryByCode.name || rawCode !== entryByCode.code,
    };
  }

  return {
    code: paddedCode,
    name: rawName,
    valid: false,
    wasNormalized: false,
  };
}

export interface ValidationResult {
  valid: boolean;
  error?: string;
}

/**
 * Validates a 15-character Indian GSTIN and verifies its leading 2-digit state code
 * matches the expected registration state code when provided.
 */
export function validateGstin(
  rawGstin: string | undefined | null,
  expectedStateCode?: string | undefined | null
): ValidationResult {
  const gstin = (rawGstin ?? '').trim().toUpperCase();
  if (!gstin) {
    return { valid: false, error: 'GSTIN is required.' };
  }
  if (gstin.length !== 15) {
    return {
      valid: false,
      error: `GSTIN must be exactly 15 characters (found ${gstin.length}).`,
    };
  }
  if (!GSTIN_FORMAT_RE.test(gstin)) {
    return {
      valid: false,
      error: 'GSTIN format is invalid. Expected format: 27AADCE1234F1Z5.',
    };
  }
  const codePrefix = gstin.slice(0, 2);
  if (!STATE_BY_CODE.has(codePrefix)) {
    return {
      valid: false,
      error: `GSTIN state code "${codePrefix}" is not a valid Indian GST state/UT code.`,
    };
  }
  if (expectedStateCode && expectedStateCode.trim()) {
    const normalizedExpected = expectedStateCode.trim().padStart(2, '0');
    if (codePrefix !== normalizedExpected) {
      return {
        valid: false,
        error: `GSTIN state code (${codePrefix}) does not match selected state code (${normalizedExpected}).`,
      };
    }
  }
  return { valid: true };
}

/**
 * Validates that a state name matches its official GST state code.
 */
export function validateGstStatePair(
  stateName: string | undefined | null,
  stateCode: string | undefined | null
): ValidationResult {
  const code = (stateCode ?? '').trim().padStart(2, '0');
  const entryByCode = STATE_BY_CODE.get(code);
  if (!entryByCode) {
    return { valid: false, error: `Invalid GST state code "${stateCode ?? ''}".` };
  }
  const cleanName = (stateName ?? '').trim();
  if (!cleanName) {
    return { valid: false, error: 'Registered state name is required.' };
  }
  if (cleanName.toLowerCase() !== entryByCode.name.toLowerCase()) {
    return {
      valid: false,
      error: `State name "${cleanName}" does not match state code ${code} (${entryByCode.name}).`,
    };
  }
  return { valid: true };
}

/**
 * Validates HSN code (must be 4, 6, or 8 digits; rejects placeholders like "29").
 */
export function validateHsnCode(hsn: string | undefined | null): ValidationResult {
  const clean = (hsn ?? '').trim();
  if (!clean) {
    return { valid: false, error: 'HSN code is required (4, 6, or 8 numeric digits).' };
  }
  if (!HSN_FORMAT_RE.test(clean)) {
    return {
      valid: false,
      error: `Invalid HSN code "${clean}". Must be exactly 4, 6, or 8 numeric digits.`,
    };
  }
  return { valid: true };
}

/**
 * Classifies customer strictly by GST registration status (NOT login/guest status).
 */
export function determineCustomerGstCategory(
  customerGstin: string | undefined | null
): 'B2B' | 'B2C' {
  const gstin = (customerGstin ?? '').trim().toUpperCase();
  return gstin.length === 15 && GSTIN_FORMAT_RE.test(gstin) ? 'B2B' : 'B2C';
}

export interface PlaceOfSupplyResult {
  stateName: string;
  stateCode: string;
  isIntraState: boolean;
}

/**
 * Determines legally applicable Place of Supply for normal movement of goods
 * based on delivery state (never IP address or browser locale).
 */
export function determinePlaceOfSupply(params: {
  supplierStateCode: string;
  deliveryState?: string | null;
  deliveryStateCode?: string | null;
}): PlaceOfSupplyResult {
  const supplierCode = (params.supplierStateCode || '').trim().padStart(2, '0');
  const rawDeliveryCode = (params.deliveryStateCode ?? '').trim();
  const byCode = rawDeliveryCode ? getGstStateByCode(rawDeliveryCode) : undefined;
  const byName = getGstStateByName(params.deliveryState);
  const resolved = byCode ?? byName;

  const stateCode = resolved?.code ?? (rawDeliveryCode || '—');
  const stateName = resolved?.name ?? (params.deliveryState?.trim() || 'Unknown');
  const isIntraState = Boolean(resolved && supplierCode && resolved.code === supplierCode);

  return { stateName, stateCode, isIntraState };
}

export interface GstLineBreakdownPaise {
  taxablePaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  cessPaise: number;
  totalTaxPaise: number;
  finalLinePaise: number;
}

/**
 * Integer-paise GST extraction from a GST-inclusive line amount (no float drift).
 */
export function calculateInclusiveGstLinePaise(params: {
  finalLinePaise: number;
  gstRatePercent: number;
  cessRatePercent?: number;
  isIntraState: boolean;
}): GstLineBreakdownPaise {
  const line = Math.max(0, Math.round(params.finalLinePaise));
  const gstBp = Math.max(0, Math.round(params.gstRatePercent * 100)); // 12% -> 1200 bp
  const cessBp = Math.max(0, Math.round((params.cessRatePercent ?? 0) * 100));
  const totalBp = gstBp + cessBp;

  if (totalBp === 0 || line === 0) {
    return {
      taxablePaise: line,
      cgstPaise: 0,
      sgstPaise: 0,
      igstPaise: 0,
      cessPaise: 0,
      totalTaxPaise: 0,
      finalLinePaise: line,
    };
  }

  const denom = BigInt(10_000 + totalBp);
  const taxablePaise = Number((BigInt(line) * 10_000n * 2n + denom) / (denom * 2n));
  const totalTaxPaise = line - taxablePaise;

  const cessPaise =
    cessBp > 0 ? Math.round((totalTaxPaise * cessBp) / totalBp) : 0;
  const gstPaise = totalTaxPaise - cessPaise;

  if (params.isIntraState) {
    const cgstPaise = Math.floor(gstPaise / 2);
    const sgstPaise = gstPaise - cgstPaise;
    return {
      taxablePaise,
      cgstPaise,
      sgstPaise,
      igstPaise: 0,
      cessPaise,
      totalTaxPaise,
      finalLinePaise: line,
    };
  }

  return {
    taxablePaise,
    cgstPaise: 0,
    sgstPaise: 0,
    igstPaise: gstPaise,
    cessPaise,
    totalTaxPaise,
    finalLinePaise: line,
  };
}

/**
 * Formats a GST Rule 46 compliant consecutive invoice number (max 16 chars enforced).
 */
export function formatGstInvoiceNumber(params: {
  prefix: string;
  sequenceNumber: number;
  padLength?: number;
}): { invoiceNumber: string; validLength: boolean } {
  const pad = Math.max(1, params.padLength ?? 6);
  const invoiceNumber = `${params.prefix}${String(Math.max(1, Math.floor(params.sequenceNumber))).padStart(pad, '0')}`;
  return {
    invoiceNumber,
    validLength: invoiceNumber.length <= 16,
  };
}

// ------------------------------------------------------------------------------
// GSTR-1 Supporting Summary Aggregators (B2B/B2C HSN, B2C State-wise, Table 13)
// ------------------------------------------------------------------------------

export interface GstSalesLineInput {
  customerGstCategory: 'B2B' | 'B2C';
  hsnCode: string;
  description: string;
  uqc: string;
  quantity: number;
  gstRatePercent: number;
  taxableValue: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  cessAmount: number;
  totalValue: number;
  placeOfSupply: string;
  placeOfSupplyStateCode: string;
}

export interface Gstr1HsnSummaryRow {
  segment: 'B2B' | 'B2C';
  hsnCode: string;
  description: string;
  uqc: string;
  totalQuantity: number;
  gstRatePercent: number;
  totalValue: number;
  taxableValue: number;
  igstAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  cessAmount: number;
}

export interface Gstr1B2cStateSummaryRow {
  placeOfSupply: string;
  placeOfSupplyStateCode: string;
  gstRatePercent: number;
  taxableValue: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  cessAmount: number;
  totalValue: number;
}

export interface Gstr1DocumentsIssuedRow {
  documentType: string;
  seriesPrefix: string;
  serialFrom: string;
  serialTo: string;
  totalIssued: number;
  cancelled: number;
  netIssued: number;
}

function r2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/**
 * Produces separate B2B and B2C HSN summaries (mandatory GSTR-1 Table 12 format).
 */
export function buildHsnSummaryBySegment(
  lines: readonly GstSalesLineInput[]
): Gstr1HsnSummaryRow[] {
  const map = new Map<string, Gstr1HsnSummaryRow>();
  for (const line of lines) {
    const hsn = (line.hsnCode || 'MISSING_HSN').trim();
    const uqc = (line.uqc || 'PCS').trim().toUpperCase();
    const key = `${line.customerGstCategory}|${hsn}|${uqc}|${line.gstRatePercent}`;
    const existing = map.get(key);
    if (existing) {
      existing.totalQuantity += line.quantity;
      existing.totalValue = r2(existing.totalValue + line.totalValue);
      existing.taxableValue = r2(existing.taxableValue + line.taxableValue);
      existing.igstAmount = r2(existing.igstAmount + line.igstAmount);
      existing.cgstAmount = r2(existing.cgstAmount + line.cgstAmount);
      existing.sgstAmount = r2(existing.sgstAmount + line.sgstAmount);
      existing.cessAmount = r2(existing.cessAmount + line.cessAmount);
    } else {
      map.set(key, {
        segment: line.customerGstCategory,
        hsnCode: hsn,
        description: line.description || '',
        uqc,
        totalQuantity: line.quantity,
        gstRatePercent: line.gstRatePercent,
        totalValue: r2(line.totalValue),
        taxableValue: r2(line.taxableValue),
        igstAmount: r2(line.igstAmount),
        cgstAmount: r2(line.cgstAmount),
        sgstAmount: r2(line.sgstAmount),
        cessAmount: r2(line.cessAmount),
      });
    }
  }
  return Array.from(map.values()).sort((a, b) =>
    a.segment !== b.segment
      ? a.segment.localeCompare(b.segment)
      : a.hsnCode.localeCompare(b.hsnCode) || a.gstRatePercent - b.gstRatePercent
  );
}

/**
 * Produces B2C State-wise & Rate-wise Place of Supply summary (GSTR-1 Table 7).
 */
export function buildB2cStateWiseSummary(
  lines: readonly GstSalesLineInput[]
): Gstr1B2cStateSummaryRow[] {
  const map = new Map<string, Gstr1B2cStateSummaryRow>();
  for (const line of lines) {
    if (line.customerGstCategory !== 'B2C') continue;
    const code = line.placeOfSupplyStateCode || '—';
    const key = `${code}|${line.gstRatePercent}`;
    const existing = map.get(key);
    if (existing) {
      existing.taxableValue = r2(existing.taxableValue + line.taxableValue);
      existing.cgstAmount = r2(existing.cgstAmount + line.cgstAmount);
      existing.sgstAmount = r2(existing.sgstAmount + line.sgstAmount);
      existing.igstAmount = r2(existing.igstAmount + line.igstAmount);
      existing.cessAmount = r2(existing.cessAmount + line.cessAmount);
      existing.totalValue = r2(existing.totalValue + line.totalValue);
    } else {
      map.set(key, {
        placeOfSupply: line.placeOfSupply || 'Unknown',
        placeOfSupplyStateCode: code,
        gstRatePercent: line.gstRatePercent,
        taxableValue: r2(line.taxableValue),
        cgstAmount: r2(line.cgstAmount),
        sgstAmount: r2(line.sgstAmount),
        igstAmount: r2(line.igstAmount),
        cessAmount: r2(line.cessAmount),
        totalValue: r2(line.totalValue),
      });
    }
  }
  return Array.from(map.values()).sort(
    (a, b) =>
      a.placeOfSupplyStateCode.localeCompare(b.placeOfSupplyStateCode) ||
      a.gstRatePercent - b.gstRatePercent
  );
}

/**
 * Produces GSTR-1 Table 13 Documents Issued summary.
 */
export function buildDocumentsIssuedSummary(
  invoices: ReadonlyArray<{ invoiceNumber: string; sequenceNumber: number; status: string }>,
  documentType = 'Invoices for outward supply'
): Gstr1DocumentsIssuedRow[] {
  if (invoices.length === 0) return [];
  const sorted = [...invoices].sort((a, b) => a.sequenceNumber - b.sequenceNumber);
  const cancelled = sorted.filter((i) => i.status === 'CANCELLED').length;
  return [
    {
      documentType,
      seriesPrefix: sorted[0].invoiceNumber.replace(/[0-9]+$/, ''),
      serialFrom: sorted[0].invoiceNumber,
      serialTo: sorted[sorted.length - 1].invoiceNumber,
      totalIssued: sorted.length,
      cancelled,
      netIssued: sorted.length - cancelled,
    },
  ];
}
