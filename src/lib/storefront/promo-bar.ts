// ==============================================================================
// ELAVIN FASHION HUB — Storefront Promotion / Announcement Bar Helpers
// Safe URL validation, HEX color validation, and strict empty-by-default normalization.
// ==============================================================================

export const DEFAULT_PROMO_BAR_BG = '#141413';
export const DEFAULT_PROMO_BAR_TEXT = '#FBFBF9';
export const PROMO_BAR_MESSAGE_MAX_LENGTH = 240;
export const PROMO_BAR_CTA_LABEL_MAX_LENGTH = 40;

const HEX_COLOR_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

export function isValidHexColor(value: unknown): value is string {
  return typeof value === 'string' && HEX_COLOR_RE.test(value.trim());
}

/**
 * Validates a promo bar action URL.
 * Allows:
 *  - Relative internal paths starting with `/` (rejecting protocol-relative `//`)
 *  - Absolute `https://` or `http://` URLs
 * Rejects `javascript:`, `data:`, `vbscript:`, `//`, control chars, or malformed URLs.
 */
export function sanitizePromoBarUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/[\u0000-\u001F\u007F]/.test(trimmed)) return '';

  // Allow safe internal relative paths only
  if (trimmed.startsWith('/')) {
    if (trimmed.startsWith('//') || trimmed.includes('\\')) return '';
    return trimmed;
  }

  // Allow explicit http/https URLs only
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export function isExternalPromoUrl(url: string): boolean {
  return url.startsWith('https://') || url.startsWith('http://');
}

export interface NormalizedPromoBar {
  enabled: boolean;
  message: string;
  ctaLabel: string;
  ctaUrl: string;
  bgColor: string;
  textColor: string;
}

export function normalizePromoBarSettings(input: {
  promoBarEnabled?: unknown;
  promoBarMessage?: unknown;
  promoBarCtaLabel?: unknown;
  promoBarCtaUrl?: unknown;
  promoBarBgColor?: unknown;
  promoBarTextColor?: unknown;
}): NormalizedPromoBar {
  const message =
    typeof input.promoBarMessage === 'string'
      ? input.promoBarMessage.trim().slice(0, PROMO_BAR_MESSAGE_MAX_LENGTH)
      : '';
  const ctaLabel =
    typeof input.promoBarCtaLabel === 'string'
      ? input.promoBarCtaLabel.trim().slice(0, PROMO_BAR_CTA_LABEL_MAX_LENGTH)
      : '';
  const ctaUrl = sanitizePromoBarUrl(input.promoBarCtaUrl);
  const bgColor = isValidHexColor(input.promoBarBgColor)
    ? input.promoBarBgColor.trim()
    : DEFAULT_PROMO_BAR_BG;
  const textColor = isValidHexColor(input.promoBarTextColor)
    ? input.promoBarTextColor.trim()
    : DEFAULT_PROMO_BAR_TEXT;

  return {
    enabled: input.promoBarEnabled === true,
    message,
    ctaLabel: ctaUrl ? ctaLabel : '',
    ctaUrl,
    bgColor,
    textColor,
  };
}
