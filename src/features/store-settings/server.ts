import 'server-only';

import { cache } from 'react';
import { createClient } from '@supabase/supabase-js';
import { getSupabaseAdminClient } from '@/lib/supabase/admin';
import { getPublicServerClient } from '@/lib/supabase/public-server';
import type { IndiaStateShippingRate } from '@/lib/shipping/india-shipping';
import { normalizeGlobalPriceAdjustment } from '@/lib/pricing/global-price-adjustment';
import { normalizePromoBarSettings } from '@/lib/storefront/promo-bar';
import {
  DEFAULT_PUBLIC_BUSINESS_SETTINGS,
  type PublicBusinessSettings,
} from './types';

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
}

function asString(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : fallback;
}

/**
 * Preserves an explicitly saved empty string ("") instead of substituting a fallback.
 * Falls back ONLY when the key is missing/null/non-string (never initialized).
 */
function asPreservedString(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  return value.trim();
}

function asNumber(value: unknown, fallback: number): number {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

function createCookieFreeClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false } });
}

/** Fetches configured public State/UT rates without relying on browser hydration or stale local defaults. */
export async function getPublicShippingStateRates(): Promise<IndiaStateShippingRate[]> {
  const supabase = getPublicServerClient();
  if (!supabase) return [];

  const { data, error } = await supabase
    .from('shipping_state_rates')
    .select('state_code, state_name, is_ut, base_weight_grams, rate_per_slab, is_enabled, updated_at')
    .order('is_ut', { ascending: true })
    .order('state_name', { ascending: true })
    .limit(50);

  if (error) {
    console.error('[StoreSettings] Public shipping-rate query failed.', { code: error.code });
    return [];
  }

  return (data ?? []).map((row) => ({
    stateCode: String(row.state_code),
    stateName: String(row.state_name),
    isUt: Boolean(row.is_ut),
    baseWeightGrams: Number(row.base_weight_grams ?? 500),
    ratePerSlab: Number(row.rate_per_slab ?? 0),
    isEnabled: Boolean(row.is_enabled),
    updatedAt: typeof row.updated_at === 'string' ? row.updated_at : undefined,
  }));
}

export interface PublicShippingPolicySettings {
  freeShippingThreshold: number;
  maxShippingCap: number;
  weightSlabGrams: number;
}

/** Reads the public shipping policy values without substituting local defaults. */
export async function getPublicShippingPolicySettings(): Promise<PublicShippingPolicySettings | null> {
  const supabase = getPublicServerClient();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from('store_settings')
    .select('value')
    .eq('key', 'shipping')
    .maybeSingle();

  if (error || !data) {
    if (error) console.error('[StoreSettings] Public shipping settings query failed.', { code: error.code });
    return null;
  }

  const value = asRecord(data.value);
  const threshold = Number(value.freeShippingThreshold);
  const cap = Number(value.maxShippingCap);
  const slab = Number(value.weightSlabGrams);
  if (![threshold, cap, slab].every((number) => Number.isFinite(number) && number >= 0) || slab === 0) {
    return null;
  }

  return { freeShippingThreshold: threshold, maxShippingCap: cap, weightSlabGrams: slab };
}

/**
 * Fetches dynamic store business, shipping, and tax settings for Server Components
 * (headers, footers, metadata, invoices, emails, checkout) without relying on request cookies.
 */
export const getPublicBusinessSettings = cache(async function getPublicBusinessSettings(): Promise<PublicBusinessSettings> {
  try {
    const supabase = getSupabaseAdminClient() ?? createCookieFreeClient();
    if (!supabase) return DEFAULT_PUBLIC_BUSINESS_SETTINGS;

    const { data, error } = await supabase
      .from('store_settings')
      .select('key, value')
      .in('key', ['general', 'shipping', 'tax']);

    if (error || !data) {
      return DEFAULT_PUBLIC_BUSINESS_SETTINGS;
    }

    const byKey = new Map<string, Record<string, unknown>>();
    for (const row of data) {
      byKey.set(String(row.key), asRecord(row.value));
    }

    const general = byKey.get('general') ?? {};
    const shipping = byKey.get('shipping') ?? {};
    const tax = byKey.get('tax') ?? {};
    const promo = normalizePromoBarSettings(general);

    return {
      storeName: asPreservedString(
        general.storeName,
        DEFAULT_PUBLIC_BUSINESS_SETTINGS.storeName
      ),
      tagline: asPreservedString(
        general.tagline,
        DEFAULT_PUBLIC_BUSINESS_SETTINGS.tagline
      ),
      logoUrl: typeof general.logoUrl === 'string' ? general.logoUrl.trim() : '',
      supportEmail: asString(
        general.supportEmail,
        DEFAULT_PUBLIC_BUSINESS_SETTINGS.supportEmail
      ),
      supportPhone: asString(
        general.supportPhone,
        DEFAULT_PUBLIC_BUSINESS_SETTINGS.supportPhone
      ),
      whatsappSupportNumber:
        typeof general.whatsappSupportNumber === 'string'
          ? general.whatsappSupportNumber.trim()
          : '',
      address: asString(general.address, DEFAULT_PUBLIC_BUSINESS_SETTINGS.address),
      operatingHours: asString(
        general.operatingHours,
        DEFAULT_PUBLIC_BUSINESS_SETTINGS.operatingHours
      ),
      currency: 'INR',
      timezone: asString(general.timezone, DEFAULT_PUBLIC_BUSINESS_SETTINGS.timezone),
      maintenanceMode: Boolean(general.maintenanceMode ?? false),
      dpoName: asString(general.dpoName, DEFAULT_PUBLIC_BUSINESS_SETTINGS.dpoName),
      dpoEmail: asString(general.dpoEmail, DEFAULT_PUBLIC_BUSINESS_SETTINGS.dpoEmail),
      freeShippingThreshold: asNumber(
        shipping.freeShippingThreshold,
        DEFAULT_PUBLIC_BUSINESS_SETTINGS.freeShippingThreshold
      ),
      maxShippingCap: asNumber(
        shipping.maxShippingCap,
        DEFAULT_PUBLIC_BUSINESS_SETTINGS.maxShippingCap
      ),
      weightSlabGrams: Math.max(
        1,
        asNumber(shipping.weightSlabGrams, DEFAULT_PUBLIC_BUSINESS_SETTINGS.weightSlabGrams)
      ),
      returnWindowDays: asNumber(
        shipping.returnWindowDays,
        DEFAULT_PUBLIC_BUSINESS_SETTINGS.returnWindowDays
      ),
      defaultGstRate: asNumber(
        tax.defaultGstRate,
        DEFAULT_PUBLIC_BUSINESS_SETTINGS.defaultGstRate
      ),
      pricesIncludeTax:
        typeof tax.pricesIncludeTax === 'boolean' ? tax.pricesIncludeTax : true,
      globalPriceAdjustmentPercent: normalizeGlobalPriceAdjustment(
        general.globalPriceAdjustmentPercent
      ),
      promoBarEnabled: promo.enabled,
      promoBarMessage: promo.message,
      promoBarCtaLabel: promo.ctaLabel,
      promoBarCtaUrl: promo.ctaUrl,
      promoBarBgColor: promo.bgColor,
      promoBarTextColor: promo.textColor,
    };
  } catch {
    return DEFAULT_PUBLIC_BUSINESS_SETTINGS;
  }
});
