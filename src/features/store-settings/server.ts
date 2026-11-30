import 'server-only';

import { createClient } from '@supabase/supabase-js';
import { getSupabaseAdminClient } from '@/lib/supabase/admin';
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

/**
 * Fetches dynamic store business, shipping, and tax settings for Server Components
 * (headers, footers, metadata, invoices, emails, checkout) without relying on request cookies.
 */
export async function getPublicBusinessSettings(): Promise<PublicBusinessSettings> {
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

    return {
      storeName: asString(general.storeName, DEFAULT_PUBLIC_BUSINESS_SETTINGS.storeName),
      tagline: asString(general.tagline, DEFAULT_PUBLIC_BUSINESS_SETTINGS.tagline),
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
    };
  } catch {
    return DEFAULT_PUBLIC_BUSINESS_SETTINGS;
  }
}
