'use client';

import { hashKey, useQuery } from '@tanstack/react-query';
import {
  getProductBySlugOrId,
  getRelatedProducts,
  getStorefrontProductPage,
  type StorefrontProductPageOptions,
} from '../services/product-service';
import type { ProductFilterState } from '../types';
import type { CatalogQueryResult } from '../types';
import { storefrontProductPageQueryKey, storefrontQueryKeys } from './storefront-query-keys';

export { storefrontProductPageQueryKey, storefrontQueryKeys } from './storefront-query-keys';

export type StorefrontProductPage = CatalogQueryResult & {
  page: number;
  pageCount: number;
};

export function useStorefrontProductPage(
  filters: Partial<ProductFilterState>,
  options: StorefrontProductPageOptions,
  initialData?: StorefrontProductPage,
  initialDataKey?: readonly unknown[]
) {
  const queryKey = storefrontProductPageQueryKey(filters, options);
  const canSeedQuery = Boolean(
    initialData && initialDataKey && hashKey(queryKey) === hashKey(initialDataKey)
  );

  return useQuery({
    queryKey,
    queryFn: () => getStorefrontProductPage(filters, options),
    ...(canSeedQuery && initialData ? { initialData } : {}),
  });
}

export function usePublicProduct(
  initialProduct: CatalogQueryResult['products'][number],
  initialSource: 'database' | 'fallback' | 'firestore'
) {
  return useQuery({
    queryKey: storefrontQueryKeys.product(initialProduct.id),
    queryFn: async () => {
      const result = await getProductBySlugOrId(initialProduct.slug);
      if (!result.product || (initialSource === 'database' && result.source !== 'database')) {
        throw new Error('Published product could not be refreshed.');
      }
      return result;
    },
    initialData: { product: initialProduct, source: initialSource },
  });
}

export function useRelatedPublicProducts(
  productId: string,
  categoryId: string,
  initialProducts: CatalogQueryResult['products'],
  limit = 8
) {
  return useQuery({
    queryKey: storefrontQueryKeys.relatedProducts(productId, categoryId, limit),
    queryFn: () => getRelatedProducts(productId, categoryId, limit),
    initialData: initialProducts,
  });
}
