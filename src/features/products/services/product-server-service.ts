import 'server-only';

import { cache } from 'react';
import {
  FALLBACK_PRODUCTS,
  getCategoryBySlug,
  getCollectionBySlug,
  getAllCategories,
  getAllCollections,
  getRelatedProducts,
  getStorefrontProductPage,
  getVarietiesByCategorySlug,
  mapDbRowToCatalogProduct,
  type StorefrontProductPageOptions,
} from './product-service';
import type { CatalogProduct, ProductFilterState } from '../types';
import { getPublicBusinessSettings } from '@/features/store-settings/server';

interface ProductReadResult {
  product: CatalogProduct | null;
  source: 'database' | 'fallback';
}

function findFallbackProduct(identifier: string): ProductReadResult {
  return {
    product: FALLBACK_PRODUCTS.find(
      (product) => product.id === identifier || product.slug === identifier
    ) ?? null,
    source: 'fallback',
  };
}

/**
 * Always fetches live authoritative product data (no-store) so Admin price,
 * stock, and variant updates appear immediately in normal browser sessions.
 */
async function fetchProductForRender(identifier: string): Promise<ProductReadResult> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !anonKey) return findFallbackProduct(identifier);

  const isUUID =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      identifier
    );
  const url = new URL('/rest/v1/products', supabaseUrl);
  url.searchParams.set('select', '*');
  url.searchParams.set('status', 'eq.PUBLISHED');
  url.searchParams.set('is_archived', 'eq.false');
  url.searchParams.set(isUUID ? 'id' : 'slug', `eq.${identifier}`);

  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  try {
    const response = await Promise.race([
      fetch(url, {
        method: 'GET',
        headers: {
          apikey: anonKey,
          Authorization: `Bearer ${anonKey}`,
          Accept: 'application/vnd.pgrst.object+json',
        },
        cache: 'no-store',
      }),
      new Promise<never>((_, reject) => {
        timeoutId = setTimeout(
          () => reject(new Error('Product data request timed out')),
          2500
        );
      }),
    ]);

    if (!response.ok) return findFallbackProduct(identifier);

    const row: unknown = await response.json();
    if (!row || typeof row !== 'object' || Array.isArray(row)) {
      return findFallbackProduct(identifier);
    }

    const businessSettings = await getPublicBusinessSettings();
    const globalAdjPct = businessSettings.globalPriceAdjustmentPercent ?? 0;

    return {
      product: mapDbRowToCatalogProduct(row as Record<string, unknown>, globalAdjPct),
      source: 'database',
    };
  } catch {
    return findFallbackProduct(identifier);
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
}

/** Per-request deduplication only (no cross-request stale Data Cache). */
export const getProductBySlugOrIdForRender = cache(fetchProductForRender);
export const getCategoryBySlugForRender = cache(
  async (slug: string) => getCategoryBySlug(slug)
);
export const getCollectionBySlugForRender = cache(
  async (slug: string) => getCollectionBySlug(slug)
);
export const getStorefrontProductPageForRender = cache(
  async (filters: Partial<ProductFilterState>, options: StorefrontProductPageOptions) =>
    getStorefrontProductPage(filters, options)
);
export const getAllCategoriesForRender = cache(
  async () => getAllCategories()
);
export const getAllCollectionsForRender = cache(
  async () => getAllCollections()
);
export const getVarietiesByCategoryForRender = cache(
  async (categorySlug: string) => getVarietiesByCategorySlug(categorySlug)
);
export const getRelatedProductsForRender = cache(
  async (productId: string, categoryId: string, limit: number) =>
    getRelatedProducts(productId, categoryId, limit)
);
