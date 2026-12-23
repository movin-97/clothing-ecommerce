// ==============================================================================
// ELAVIN FASHION HUB — Edge Function Shared Global Product Price Adjustment
// Mirrors src/lib/pricing/global-price-adjustment.ts (non-compounding, paise-safe).
// ==============================================================================

export const MIN_GLOBAL_PRICE_ADJUSTMENT_PERCENT = -50;
export const MAX_GLOBAL_PRICE_ADJUSTMENT_PERCENT = 200;

export function normalizeGlobalPriceAdjustment(raw: unknown): number {
  if (raw === null || raw === undefined || raw === '') return 0;
  const num = Number(raw);
  if (!Number.isFinite(num)) return 0;
  if (num < MIN_GLOBAL_PRICE_ADJUSTMENT_PERCENT || num > MAX_GLOBAL_PRICE_ADJUSTMENT_PERCENT) {
    return 0;
  }
  const rounded = Math.round(num * 100) / 100;
  return rounded === 0 ? 0 : rounded;
}

export function applyGlobalPriceAdjustment(basePrice: number, adjustmentPercent: number): number {
  if (!Number.isFinite(basePrice) || basePrice <= 0) return basePrice;
  const pct = normalizeGlobalPriceAdjustment(adjustmentPercent);
  if (pct === 0) return basePrice;
  const basePaise = Math.round(basePrice * 100);
  const adjustedPaise = Math.max(100, Math.round(basePaise * (1 + pct / 100)));
  return adjustedPaise / 100;
}
