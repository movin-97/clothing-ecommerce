import type { StorefrontProductPageOptions } from '../services/product-service';
import type { ProductFilterState } from '../types';

export const storefrontQueryKeys = {
  all: ['storefront'] as const,
  product: (productId: string) => ['storefront', 'product', productId] as const,
  relatedProducts: (productId: string, categoryId: string, limit: number) =>
    ['storefront', 'related-products', productId, categoryId, limit] as const,
  sizeGuide: (productId: string, categorySlug?: string | null) =>
    ['storefront', 'size-guide', productId, categorySlug ?? null] as const,
};

function normalizeFilters(filters: Partial<ProductFilterState>): Partial<ProductFilterState> {
  return {
    ...filters,
    categories: filters.categories ? [...filters.categories].sort() : undefined,
    varieties: filters.varieties ? [...filters.varieties].sort() : undefined,
    fabrics: filters.fabrics ? [...filters.fabrics].sort() : undefined,
    sizes: filters.sizes ? [...filters.sizes].sort() : undefined,
    colors: filters.colors ? [...filters.colors].sort() : undefined,
    searchQuery: filters.searchQuery ?? '',
  };
}

export function storefrontProductPageQueryKey(
  filters: Partial<ProductFilterState>,
  options: StorefrontProductPageOptions
) {
  return [
    'storefront',
    'products',
    'page',
    normalizeFilters(filters),
    {
      page: Math.max(1, Math.floor(options.page || 1)),
      pageSize: options.pageSize,
      collectionSlug: options.collectionSlug ?? null,
      newArrivals: options.newArrivals ?? false,
    },
  ] as const;
}
