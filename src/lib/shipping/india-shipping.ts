// ==============================================================================
// ELAVIN FASHION HUB — Indian Pincode Resolution & State-Wise Shipping Engine
// Covers all 36 Indian States & Union Territories + 500g slab / ₹1,500 threshold
// ==============================================================================

export interface IndiaStateShippingRate {
  stateCode: string;
  stateName: string;
  isUt: boolean;
  baseWeightGrams: number;
  ratePerSlab: number;
  isEnabled: boolean;
  updatedAt?: string;
}

export interface ShippingQuoteResult {
  valid: boolean;
  isServiceable: boolean;
  pincode: string;
  stateCode: string | null;
  stateName: string | null;
  isUT: boolean;
  baseRatePer500g: number;
  maxShippingCap: number;
  freeShippingThreshold: number;
  qualifiesForFreeShipping: boolean;
  uncappedFee: number;
  shippingFee: number;
  error: string | null;
}

export const FREE_SHIPPING_THRESHOLD_INR = 1500;
export const DEFAULT_MAX_SHIPPING_CAP_INR = 250;
export const DEFAULT_WEIGHT_SLAB_GRAMS = 500;

/**
 * Authoritative 36 Indian States & Union Territories default catalog.
 * Synced with `public.shipping_state_rates` in PostgreSQL.
 */
export const INDIA_STATES_AND_UTS: IndiaStateShippingRate[] = [
  { stateCode: 'AP', stateName: 'Andhra Pradesh', isUt: false, baseWeightGrams: 500, ratePerSlab: 85, isEnabled: true },
  { stateCode: 'AR', stateName: 'Arunachal Pradesh', isUt: false, baseWeightGrams: 500, ratePerSlab: 120, isEnabled: true },
  { stateCode: 'AS', stateName: 'Assam', isUt: false, baseWeightGrams: 500, ratePerSlab: 110, isEnabled: true },
  { stateCode: 'BR', stateName: 'Bihar', isUt: false, baseWeightGrams: 500, ratePerSlab: 95, isEnabled: true },
  { stateCode: 'CG', stateName: 'Chhattisgarh', isUt: false, baseWeightGrams: 500, ratePerSlab: 90, isEnabled: true },
  { stateCode: 'GA', stateName: 'Goa', isUt: false, baseWeightGrams: 500, ratePerSlab: 80, isEnabled: true },
  { stateCode: 'GJ', stateName: 'Gujarat', isUt: false, baseWeightGrams: 500, ratePerSlab: 80, isEnabled: true },
  { stateCode: 'HR', stateName: 'Haryana', isUt: false, baseWeightGrams: 500, ratePerSlab: 85, isEnabled: true },
  { stateCode: 'HP', stateName: 'Himachal Pradesh', isUt: false, baseWeightGrams: 500, ratePerSlab: 100, isEnabled: true },
  { stateCode: 'JH', stateName: 'Jharkhand', isUt: false, baseWeightGrams: 500, ratePerSlab: 95, isEnabled: true },
  { stateCode: 'KA', stateName: 'Karnataka', isUt: false, baseWeightGrams: 500, ratePerSlab: 85, isEnabled: true },
  { stateCode: 'KL', stateName: 'Kerala', isUt: false, baseWeightGrams: 500, ratePerSlab: 90, isEnabled: true },
  { stateCode: 'MP', stateName: 'Madhya Pradesh', isUt: false, baseWeightGrams: 500, ratePerSlab: 85, isEnabled: true },
  { stateCode: 'MH', stateName: 'Maharashtra', isUt: false, baseWeightGrams: 500, ratePerSlab: 80, isEnabled: true },
  { stateCode: 'MN', stateName: 'Manipur', isUt: false, baseWeightGrams: 500, ratePerSlab: 120, isEnabled: true },
  { stateCode: 'ML', stateName: 'Meghalaya', isUt: false, baseWeightGrams: 500, ratePerSlab: 120, isEnabled: true },
  { stateCode: 'MZ', stateName: 'Mizoram', isUt: false, baseWeightGrams: 500, ratePerSlab: 120, isEnabled: true },
  { stateCode: 'NL', stateName: 'Nagaland', isUt: false, baseWeightGrams: 500, ratePerSlab: 120, isEnabled: true },
  { stateCode: 'OD', stateName: 'Odisha', isUt: false, baseWeightGrams: 500, ratePerSlab: 95, isEnabled: true },
  { stateCode: 'PB', stateName: 'Punjab', isUt: false, baseWeightGrams: 500, ratePerSlab: 90, isEnabled: true },
  { stateCode: 'RJ', stateName: 'Rajasthan', isUt: false, baseWeightGrams: 500, ratePerSlab: 85, isEnabled: true },
  { stateCode: 'SK', stateName: 'Sikkim', isUt: false, baseWeightGrams: 500, ratePerSlab: 120, isEnabled: true },
  { stateCode: 'TN', stateName: 'Tamil Nadu', isUt: false, baseWeightGrams: 500, ratePerSlab: 85, isEnabled: true },
  { stateCode: 'TS', stateName: 'Telangana', isUt: false, baseWeightGrams: 500, ratePerSlab: 85, isEnabled: true },
  { stateCode: 'TR', stateName: 'Tripura', isUt: false, baseWeightGrams: 500, ratePerSlab: 120, isEnabled: true },
  { stateCode: 'UP', stateName: 'Uttar Pradesh', isUt: false, baseWeightGrams: 500, ratePerSlab: 90, isEnabled: true },
  { stateCode: 'UK', stateName: 'Uttarakhand', isUt: false, baseWeightGrams: 500, ratePerSlab: 95, isEnabled: true },
  { stateCode: 'WB', stateName: 'West Bengal', isUt: false, baseWeightGrams: 500, ratePerSlab: 95, isEnabled: true },
  // 8 Union Territories
  { stateCode: 'AN', stateName: 'Andaman and Nicobar Islands', isUt: true, baseWeightGrams: 500, ratePerSlab: 150, isEnabled: true },
  { stateCode: 'CH', stateName: 'Chandigarh', isUt: true, baseWeightGrams: 500, ratePerSlab: 85, isEnabled: true },
  { stateCode: 'DN', stateName: 'Dadra and Nagar Haveli and Daman and Diu', isUt: true, baseWeightGrams: 500, ratePerSlab: 85, isEnabled: true },
  { stateCode: 'DL', stateName: 'Delhi', isUt: true, baseWeightGrams: 500, ratePerSlab: 85, isEnabled: true },
  { stateCode: 'JK', stateName: 'Jammu and Kashmir', isUt: true, baseWeightGrams: 500, ratePerSlab: 125, isEnabled: true },
  { stateCode: 'LA', stateName: 'Ladakh', isUt: true, baseWeightGrams: 500, ratePerSlab: 140, isEnabled: true },
  { stateCode: 'LD', stateName: 'Lakshadweep', isUt: true, baseWeightGrams: 500, ratePerSlab: 150, isEnabled: true },
  { stateCode: 'PY', stateName: 'Puducherry', isUt: true, baseWeightGrams: 500, ratePerSlab: 90, isEnabled: true },
];

export const INDIA_STATE_NAMES: string[] = INDIA_STATES_AND_UTS.map((s) => s.stateName).sort((a, b) =>
  a.localeCompare(b)
);

export function isValidIndianPincode(pincode: string): boolean {
  return /^[1-9][0-9]{5}$/.test(pincode.trim());
}

/**
 * Mirrors PostgreSQL `resolve_pincode_state` for instant optimistic UI estimation.
 */
export function resolvePincodeToStateCode(pincode: string): string | null {
  const clean = pincode.trim();
  if (!isValidIndianPincode(clean)) return null;

  const p2 = Number(clean.slice(0, 2));
  const p3 = Number(clean.slice(0, 3));

  if (p2 === 11) return 'DL';
  if (p2 >= 12 && p2 <= 13) return 'HR';
  if (p2 === 16) return 'CH';
  if (p2 >= 14 && p2 <= 15) return 'PB';
  if (p2 === 17) return 'HP';
  if (p3 === 194) return 'LA';
  if (p2 >= 18 && p2 <= 19) return 'JK';
  if (p2 >= 20 && p2 <= 28) return p3 >= 244 && p3 <= 263 ? 'UK' : 'UP';
  if (p2 >= 30 && p2 <= 34) return 'RJ';
  if (p3 === 396) return 'DN';
  if (p2 >= 36 && p2 <= 39) return 'GJ';
  if (p2 === 40 && clean.startsWith('403')) return 'GA';
  if (p2 >= 40 && p2 <= 44) return 'MH';
  if (p2 >= 45 && p2 <= 48) return 'MP';
  if (p2 === 49) return 'CG';
  if (p2 === 50) return 'TS';
  if (p2 >= 51 && p2 <= 53) return 'AP';
  if (p2 >= 56 && p2 <= 59) return 'KA';
  if (p3 === 605) return 'PY';
  if (p2 >= 60 && p2 <= 66) return 'TN';
  if (p2 >= 67 && p2 <= 69) return clean.startsWith('682') ? 'LD' : 'KL';
  if (p3 === 737) return 'SK';
  if (p3 === 744) return 'AN';
  if (p2 >= 70 && p2 <= 74) return 'WB';
  if (p2 >= 75 && p2 <= 77) return 'OD';
  if (p2 === 78) return 'AS';
  if (p3 >= 790 && p3 <= 792) return 'AR';
  if (p3 >= 793 && p3 <= 794) return 'ML';
  if (p3 === 795) return 'MN';
  if (p3 === 796) return 'MZ';
  if (p3 >= 797 && p3 <= 798) return 'NL';
  if (p3 === 799) return 'TR';
  if (p2 >= 80 && p2 <= 85) return p2 === 81 && p3 >= 814 ? 'JH' : p2 >= 82 && p2 <= 83 ? 'JH' : 'BR';

  return null;
}

/**
 * Pure shipping fee calculation matching PostgreSQL `calculate_shipping_quote`.
 */
export function calculateShippingEstimate(params: {
  pincode: string;
  merchandiseSubtotalAfterDiscount: number;
  weightGrams?: number;
  stateRates?: IndiaStateShippingRate[];
  freeShippingThreshold?: number;
  maxShippingCap?: number;
}): ShippingQuoteResult {
  const clean = params.pincode.trim();
  const threshold = params.freeShippingThreshold ?? FREE_SHIPPING_THRESHOLD_INR;
  const maxCap = params.maxShippingCap ?? DEFAULT_MAX_SHIPPING_CAP_INR;
  const weight = Math.max(1, params.weightGrams ?? DEFAULT_WEIGHT_SLAB_GRAMS);

  if (!isValidIndianPincode(clean)) {
    return {
      valid: false,
      isServiceable: false,
      pincode: clean,
      stateCode: null,
      stateName: null,
      isUT: false,
      baseRatePer500g: 0,
      maxShippingCap: maxCap,
      freeShippingThreshold: threshold,
      qualifiesForFreeShipping: false,
      uncappedFee: 0,
      shippingFee: 0,
      error: 'Please enter a valid 6-digit Indian PIN code.',
    };
  }

  const stateCode = resolvePincodeToStateCode(clean);
  const catalog = params.stateRates?.length ? params.stateRates : INDIA_STATES_AND_UTS;
  const rate = stateCode ? catalog.find((r) => r.stateCode === stateCode) : undefined;

  if (!rate) {
    return {
      valid: true,
      isServiceable: false,
      pincode: clean,
      stateCode: null,
      stateName: null,
      isUT: false,
      baseRatePer500g: 0,
      maxShippingCap: maxCap,
      freeShippingThreshold: threshold,
      qualifiesForFreeShipping: false,
      uncappedFee: 0,
      shippingFee: 0,
      error: 'PIN code does not map to a serviceable Indian State or Union Territory.',
    };
  }

  if (!rate.isEnabled) {
    return {
      valid: true,
      isServiceable: false,
      pincode: clean,
      stateCode: rate.stateCode,
      stateName: rate.stateName,
      isUT: rate.isUt,
      baseRatePer500g: rate.ratePerSlab,
      maxShippingCap: maxCap,
      freeShippingThreshold: threshold,
      qualifiesForFreeShipping: false,
      uncappedFee: 0,
      shippingFee: 0,
      error: `Shipping is currently disabled for ${rate.stateName}.`,
    };
  }

  const slabSize = Math.max(1, rate.baseWeightGrams || 500);
  const slabs = Math.max(1, Math.ceil(weight / slabSize));
  const uncappedFee = slabs * rate.ratePerSlab;
  const cappedFee = Math.min(uncappedFee, maxCap);
  const qualifiesForFreeShipping = params.merchandiseSubtotalAfterDiscount >= threshold;
  const shippingFee = qualifiesForFreeShipping ? 0 : cappedFee;

  return {
    valid: true,
    isServiceable: true,
    pincode: clean,
    stateCode: rate.stateCode,
    stateName: rate.stateName,
    isUT: rate.isUt,
    baseRatePer500g: rate.ratePerSlab,
    maxShippingCap: maxCap,
    freeShippingThreshold: threshold,
    qualifiesForFreeShipping,
    uncappedFee,
    shippingFee,
    error: null,
  };
}

/**
 * Extracts back-calculated GST breakdown from a GST-inclusive line price.
 * Never adds tax on top of stored inclusive product price.
 */
export function extractGstBreakdown(inclusiveAmount: number, gstRate: number) {
  const safeRate = gstRate > 1 ? gstRate / 100 : Math.max(0, gstRate);
  const taxableValue = Number((inclusiveAmount / (1 + safeRate)).toFixed(2));
  const gstAmount = Number((inclusiveAmount - taxableValue).toFixed(2));
  return { taxableValue, gstAmount, gstRateDecimal: safeRate };
}
