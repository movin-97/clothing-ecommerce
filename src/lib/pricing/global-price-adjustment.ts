// ==============================================================================
// ELAVIN FASHION HUB — Global Product Price Adjustment (Shared Pure Helpers)
// Non-compounding formula relative to original/base catalog price:
//   Adjusted Price = Base Price × (1 + Adjustment Percentage / 100)
// All arithmetic executes in integer paise to prevent floating-point drift.
// ==============================================================================

export const MIN_GLOBAL_PRICE_ADJUSTMENT_PERCENT = -50;
export const MAX_GLOBAL_PRICE_ADJUSTMENT_PERCENT = 200;

export interface GlobalPriceAdjustmentValidation {
  valid: boolean;
  value: number;
  error?: string;
}

/**
 * Validates a global price adjustment percentage (-50% to +200%, max 2 decimals).
 */
export function validateGlobalPriceAdjustment(raw: unknown): GlobalPriceAdjustmentValidation {
  if (raw === null || raw === undefined || raw === '') {
    return { valid: true, value: 0 };
  }
  const num = Number(raw);
  if (!Number.isFinite(num)) {
    return {
      valid: false,
      value: 0,
      error: 'Adjustment percentage must be a valid finite number.',
    };
  }
  if (num < MIN_GLOBAL_PRICE_ADJUSTMENT_PERCENT) {
    return {
      valid: false,
      value: 0,
      error: `Price decrease cannot exceed ${Math.abs(MIN_GLOBAL_PRICE_ADJUSTMENT_PERCENT)}% to prevent invalid or zero product prices.`,
    };
  }
  if (num > MAX_GLOBAL_PRICE_ADJUSTMENT_PERCENT) {
    return {
      valid: false,
      value: 0,
      error: `Price increase cannot exceed ${MAX_GLOBAL_PRICE_ADJUSTMENT_PERCENT}%.`,
    };
  }
  const rounded = Math.round(num * 100) / 100;
  return { valid: true, value: rounded === 0 ? 0 : rounded };
}

/**
 * Normalizes any persisted or untrusted adjustment percentage safely (defaults to 0).
 */
export function normalizeGlobalPriceAdjustment(raw: unknown): number {
  const res = validateGlobalPriceAdjustment(raw);
  return res.valid ? res.value : 0;
}

/**
 * Applies a non-compounding percentage adjustment to a base INR rupee price.
 * Uses integer paise rounding so ₹100 + 5% = ₹105, ₹100 - 5% = ₹95, and 0% = ₹100.
 */
export function applyGlobalPriceAdjustment(basePrice: number, adjustmentPercent: number): number {
  if (!Number.isFinite(basePrice) || basePrice <= 0) return basePrice;
  const pct = normalizeGlobalPriceAdjustment(adjustmentPercent);
  if (pct === 0) return basePrice;
  const basePaise = Math.round(basePrice * 100);
  const adjustedPaise = Math.max(100, Math.round(basePaise * (1 + pct / 100)));
  return adjustedPaise / 100;
}

/**
 * Applies the same non-compounding adjustment to both basePrice and optional originalPrice
 * so sale / compare-at discount percentages remain consistent.
 */
export function applyGlobalPriceAdjustmentToPair(
  basePrice: number,
  originalPrice: number | undefined,
  adjustmentPercent: number
): { basePrice: number; originalPrice?: number; discountBadge?: string } {
  const pct = normalizeGlobalPriceAdjustment(adjustmentPercent);
  const adjustedBase = applyGlobalPriceAdjustment(basePrice, pct);
  const adjustedOriginal =
    originalPrice && Number.isFinite(originalPrice) && originalPrice > 0
      ? applyGlobalPriceAdjustment(originalPrice, pct)
      : undefined;

  const discountBadge =
    adjustedOriginal && adjustedOriginal > adjustedBase && adjustedBase > 0
      ? `-${Math.round(((adjustedOriginal - adjustedBase) / adjustedOriginal) * 100)}%`
      : undefined;

  return {
    basePrice: adjustedBase,
    originalPrice: adjustedOriginal,
    discountBadge,
  };
}

/**
 * Formats a global adjustment percentage for display (e.g. "0%", "+5%", "-5%").
 */
export function formatGlobalAdjustmentLabel(raw: unknown): string {
  const pct = normalizeGlobalPriceAdjustment(raw);
  if (pct === 0) return '0%';
  return pct > 0 ? `+${pct}%` : `${pct}%`;
}
