'use client';

import { useState } from 'react';
import Link from 'next/link';
import { X } from 'lucide-react';
import { useBusinessSettings } from '@/features/store-settings';
import {
  DEFAULT_PROMO_BAR_BG,
  DEFAULT_PROMO_BAR_TEXT,
  isExternalPromoUrl,
  isValidHexColor,
  sanitizePromoBarUrl,
} from '@/lib/storefront/promo-bar';

export function AnnouncementBar() {
  const {
    promoBarEnabled,
    promoBarMessage,
    promoBarCtaLabel,
    promoBarCtaUrl,
    promoBarBgColor,
    promoBarTextColor,
  } = useBusinessSettings();

  const message = promoBarMessage.trim();
  const safeUrl = sanitizePromoBarUrl(promoBarCtaUrl);
  const ctaLabel = safeUrl ? promoBarCtaLabel.trim() : '';
  const bgColor = isValidHexColor(promoBarBgColor) ? promoBarBgColor : DEFAULT_PROMO_BAR_BG;
  const textColor = isValidHexColor(promoBarTextColor) ? promoBarTextColor : DEFAULT_PROMO_BAR_TEXT;

  const signature = `${message}|${ctaLabel}|${safeUrl}|${bgColor}|${textColor}`;
  const [dismissedSignature, setDismissedSignature] = useState<string | null>(null);

  if (!promoBarEnabled || !message || dismissedSignature === signature) {
    return null;
  }

  const isExternal = safeUrl ? isExternalPromoUrl(safeUrl) : false;

  return (
    <div
      role="region"
      aria-label="Store promotion announcement"
      style={{ backgroundColor: bgColor, color: textColor }}
      className="relative overflow-hidden px-2 py-1.5 text-center text-[11px] leading-5 transition-all duration-300 sm:px-3 sm:py-2 sm:text-xs sm:tracking-[0.04em]"
    >
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-x-2.5 gap-y-0.5 px-7 sm:px-8">
        <p className="font-normal text-center break-words">
          {message}
        </p>
        {safeUrl && ctaLabel && (
          isExternal ? (
            <a
              href={safeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium underline underline-offset-4 whitespace-nowrap hover:opacity-80 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-current rounded-xs"
            >
              {ctaLabel}
            </a>
          ) : (
            <Link
              href={safeUrl}
              className="font-medium underline underline-offset-4 whitespace-nowrap hover:opacity-80 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-current rounded-xs"
            >
              {ctaLabel}
            </Link>
          )
        )}
      </div>
      <button
        type="button"
        onClick={() => setDismissedSignature(signature)}
        style={{ color: textColor }}
        className="absolute right-2 top-1/2 -translate-y-1/2 p-1 opacity-70 transition hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-current rounded-xs"
        aria-label="Dismiss announcement"
      >
        <X className="h-3 w-3 stroke-[1.5]" />
      </button>
    </div>
  );
}
