'use client';

import React, { createContext, useContext, useMemo } from 'react';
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
    () => ({
      ...DEFAULT_PUBLIC_BUSINESS_SETTINGS,
      ...initialSettings,
      storeName:
        initialSettings?.storeName?.trim() || DEFAULT_PUBLIC_BUSINESS_SETTINGS.storeName,
      supportEmail:
        initialSettings?.supportEmail?.trim() ||
        DEFAULT_PUBLIC_BUSINESS_SETTINGS.supportEmail,
      supportPhone:
        initialSettings?.supportPhone?.trim() ||
        DEFAULT_PUBLIC_BUSINESS_SETTINGS.supportPhone,
      address: initialSettings?.address?.trim() || DEFAULT_PUBLIC_BUSINESS_SETTINGS.address,
      operatingHours:
        initialSettings?.operatingHours?.trim() ||
        DEFAULT_PUBLIC_BUSINESS_SETTINGS.operatingHours,
    }),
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
