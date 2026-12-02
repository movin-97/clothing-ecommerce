import type { CatalogProduct, ProductCategorySlug } from '../types';

const PRIMARY_CATEGORY_SLUGS = new Set(['kurtis', 'kurti-sets']);

function normalized(value: string): string {
  return value.trim().toLowerCase();
}

export function matchesStorefrontCategories(
  product: Pick<CatalogProduct, 'categoryId' | 'tags'>,
  categories: ProductCategorySlug[]
): boolean {
  if (categories.length === 0) return true;

  const category = normalized(product.categoryId);
  const tags = (product.tags ?? []).map(normalized);
  const isOther = !PRIMARY_CATEGORY_SLUGS.has(category)
    && !tags.some((tag) => PRIMARY_CATEGORY_SLUGS.has(tag));

  return categories.some((requestedCategory) => {
    const requested = normalized(requestedCategory);
    if (requested === 'others') return isOther;
    return category === requested || tags.includes(requested);
  });
}

export function matchesStorefrontCollection(
  product: Pick<CatalogProduct, 'collectionIds' | 'tags' | 'categoryId'>,
  collectionSlug?: string
): boolean {
  const requested = collectionSlug?.trim().toLowerCase();
  if (!requested) return true;

  return product.collectionIds.some((value) => normalized(value) === requested)
    || (product.tags ?? []).some((value) => normalized(value) === requested)
    || normalized(product.categoryId) === requested;
}

export function matchesNewArrivals(
  product: Pick<CatalogProduct, 'isNew' | 'tags' | 'collectionIds'>
): boolean {
  return product.isNew
    || (product.tags ?? []).some((value) => normalized(value) === 'new-arrivals')
    || product.collectionIds.some((value) => normalized(value) === 'new-arrivals');
}
