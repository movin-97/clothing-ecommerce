'use client';

// ==============================================================================
// ELAVIN FASHION HUB — Brand-Based Global Loading Animation
// Uses the live configured brand logo (never hardcoded) and the official
// Brand Kit palette (Deep Burgundy #5B0B2D + Champagne Gold #D8B46F).
// When no logo is configured, displays ONLY the minimal hairline indicator —
// never a fake logo or generated monogram.
// ==============================================================================

import React, { useEffect, useState } from 'react';
import { useBusinessSettings } from '@/features/store-settings';

interface BrandedLoaderProps {
  /** Optional message announced to screen readers */
  label?: string;
  /** Delay before becoming visible to prevent flashing on very fast loads */
  delayMs?: number;
  /** Full viewport centered overlay vs inline container */
  fullScreen?: boolean;
  className?: string;
}

export function BrandedLoader({
  label = 'Loading',
  delayMs = 0,
  fullScreen = true,
  className = '',
}: BrandedLoaderProps) {
  const { logoUrl, storeName } = useBusinessSettings();
  const [failedLogoUrl, setFailedLogoUrl] = useState<string | null>(null);
  const [visible, setVisible] = useState(delayMs <= 0);

  useEffect(() => {
    if (delayMs <= 0) return;
    const timer = window.setTimeout(() => setVisible(true), delayMs);
    return () => window.clearTimeout(timer);
  }, [delayMs]);

  if (!visible) return null;

  const cleanLogo = logoUrl.trim();
  const showLogo = Boolean(cleanLogo) && failedLogoUrl !== cleanLogo;
  const cleanName = storeName.trim();

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={label}
      className={`flex flex-col items-center justify-center bg-[#FBFBF9] ${
        fullScreen ? 'min-h-screen w-full px-6 py-16' : 'min-h-[40vh] w-full px-4 py-12'
      } ${className}`}
    >
      <div className="flex flex-col items-center gap-5">
        {showLogo && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={cleanLogo}
            src={cleanLogo}
            alt={cleanName ? `${cleanName} logo` : 'Brand logo'}
            onError={() => setFailedLogoUrl(cleanLogo)}
            className="efh-loader-logo h-20 sm:h-24 w-auto max-w-[260px] object-contain object-center select-none"
          />
        )}

        {/* Restrained Burgundy & Champagne Gold Hairline Progress Sweep */}
        <div
          aria-hidden="true"
          className="relative h-[2px] w-40 sm:w-48 overflow-hidden bg-[#E8E5DF]"
        >
          <div
            className="efh-loader-bar absolute inset-y-0 left-0 w-2/5"
            style={{
              background:
                'linear-gradient(90deg, var(--efh-burgundy, #5B0B2D) 0%, var(--efh-champagne, #D8B46F) 100%)',
            }}
          />
        </div>

        <span className="sr-only">{label}</span>
      </div>
    </div>
  );
}
