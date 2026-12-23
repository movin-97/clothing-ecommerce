import 'server-only';

import { cache } from 'react';
import { unstable_cache } from 'next/cache';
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
 * Uses a public anon GET. Next memoizes the identical metadata/page request
 * during one render and keeps successful responses for at most 60 seconds.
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
        next: {
          revalidate: 60,
          tags: ['storefront-products', `storefront-product:${identifier}`],
        },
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

/** Per-render deduplication for public product data used by metadata and the page. */
export const getProductBySlugOrIdForRender = cache(fetchProductForRender);

/** Per-render deduplication for public category metadata. */
const fetchCategoryForRender = unstable_cache(
  async (slug: string) => getCategoryBySlug(slug),
  ['storefront-category'],
  { revalidate: 60, tags: ['storefront-categories'] }
);
export const getCategoryBySlugForRender = cache(fetchCategoryForRender);

/** Per-render deduplication for public collection metadata. */
const fetchCollectionForRender = unstable_cache(
  async (slug: string) => getCollectionBySlug(slug),
  ['storefront-collection'],
  { revalidate: 60, tags: ['storefront-collections'] }
);
export const getCollectionBySlugForRender = cache(fetchCollectionForRender);

export const getStorefrontProductPageForRender = unstable_cache(
  async (filters: Partial<ProductFilterState>, options: StorefrontProductPageOptions) =>
    getStorefrontProductPage(filters, options),
  ['storefront-product-page'],
  { revalidate: 60, tags: ['storefront-products'] }
);

export const getAllCategoriesForRender = unstable_cache(
  async () => getAllCategories(),
  ['storefront-categories'],
  { revalidate: 60, tags: ['storefront-categories'] }
);

export const getAllCollectionsForRender = unstable_cache(
  async () => getAllCollections(),
  ['storefront-collections'],
  { revalidate: 60, tags: ['storefront-collections'] }
);

export const getVarietiesByCategoryForRender = unstable_cache(
  async (categorySlug: string) => getVarietiesByCategorySlug(categorySlug),
  ['storefront-category-varieties'],
  { revalidate: 60, tags: ['storefront-categories'] }
);

export const getRelatedProductsForRender = unstable_cache(
  async (productId: string, categoryId: string, limit: number) =>
    getRelatedProducts(productId, categoryId, limit),
  ['storefront-related-products'],
  { revalidate: 60, tags: ['storefront-products'] }
);
