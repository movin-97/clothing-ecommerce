'use client';

import React, { createContext, useContext, useMemo } from 'react';
import { normalizeGlobalPriceAdjustment } from '@/lib/pricing/global-price-adjustment';
import { normalizePromoBarSettings } from '@/lib/storefront/promo-bar';
import {
  DEFAULT_PUBLIC_BUSINESS_SETTINGS,
  type PublicBusinessSettings,
} from './types';

const BusinessSettingsContext = createContext<PublicBusinessSettings>(
  DEFAULT_PUBLIC_BUSINESS_SETTINGS
);

interface BusinessSettingsProviderProps {
  initialSettings?: Partial<PublicBusinessSettings>;
  children: React.ReactNode;
}

export function BusinessSettingsProvider({
  initialSettings,
  children,
}: BusinessSettingsProviderProps) {
  const value = useMemo<PublicBusinessSettings>(
    () => {
      const promo = normalizePromoBarSettings(initialSettings ?? {});
      return {
      ...DEFAULT_PUBLIC_BUSINESS_SETTINGS,
      ...initialSettings,
      // Preserve explicitly cleared empty strings ("") — only fall back when undefined/null
      storeName:
        typeof initialSettings?.storeName === 'string'
          ? initialSettings.storeName.trim()
          : DEFAULT_PUBLIC_BUSINESS_SETTINGS.storeName,
      tagline:
        typeof initialSettings?.tagline === 'string'
          ? initialSettings.tagline.trim()
          : DEFAULT_PUBLIC_BUSINESS_SETTINGS.tagline,
      logoUrl:
        typeof initialSettings?.logoUrl === 'string'
          ? initialSettings.logoUrl.trim()
          : '',
      supportEmail:
        typeof initialSettings?.supportEmail === 'string'
          ? initialSettings.supportEmail.trim()
          : DEFAULT_PUBLIC_BUSINESS_SETTINGS.supportEmail,
      supportPhone:
        typeof initialSettings?.supportPhone === 'string'
          ? initialSettings.supportPhone.trim()
          : DEFAULT_PUBLIC_BUSINESS_SETTINGS.supportPhone,
      address:
        typeof initialSettings?.address === 'string'
          ? initialSettings.address.trim()
          : DEFAULT_PUBLIC_BUSINESS_SETTINGS.address,
      operatingHours:
        typeof initialSettings?.operatingHours === 'string'
          ? initialSettings.operatingHours.trim()
          : DEFAULT_PUBLIC_BUSINESS_SETTINGS.operatingHours,
      globalPriceAdjustmentPercent: normalizeGlobalPriceAdjustment(
        initialSettings?.globalPriceAdjustmentPercent
      ),
      promoBarEnabled: promo.enabled,
      promoBarMessage: promo.message,
      promoBarCtaLabel: promo.ctaLabel,
      promoBarCtaUrl: promo.ctaUrl,
      promoBarBgColor: promo.bgColor,
      promoBarTextColor: promo.textColor,
    };
    },
    [initialSettings]
  );

  return (
    <BusinessSettingsContext.Provider value={value}>
      {children}
    </BusinessSettingsContext.Provider>
  );
}

export function useBusinessSettings(): PublicBusinessSettings {
  return useContext(BusinessSettingsContext);
}
