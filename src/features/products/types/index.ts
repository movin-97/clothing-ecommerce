// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM
// Product Catalog Domain Types & Value Objects (Elavin Fashion Hub)
// ==============================================================================

export type ProductCategorySlug =
  | 'kurtis'
  | 'kurti-sets'
  | 'others'
  | (string & {});

export type ProductSize = 'XS' | 'S' | 'M' | 'L' | 'XL' | 'XXL';

export type ProductStockStatus = 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK';

export type ProductPublishStatus = 'PUBLISHED' | 'DRAFT' | 'ARCHIVED';

export type ProductSortOption =
  | 'recommended'
  | 'newest'
  | 'price_asc'
  | 'price_desc';

export interface ProductDetailsSpec {
  fabric?: string;
  weave?: string;
  fit?: string;
  care?: string;
  origin?: string;
  modelWearing?: string;
  lining?: string;
}

export interface ProductColorOption {
  name: string;
  hex: string;
  sku?: string;
  sizes?: ProductSize[];
  images?: string[];
  inStock?: boolean;
}

export interface CatalogVariety {
  id: string;
  slug: string;
  name: string;
  categorySlug: string;
  fabric: string;
  priceRangeLabel?: string;
  targetCustomer?: string;
  quarterDemand?: string;
  description?: string;
  isActive: boolean;
  displayOrder: number;
}

export interface CatalogProduct {
  id: string;
  slug: string;
  sku?: string;
  name: string;
  brandId: string;
  categoryId: ProductCategorySlug;
  categoryName: string;
  varietySlug?: string;
  varietyName?: string;
  fabric?: string;
  collectionIds: string[];
  tags?: string[];
  basePrice: number;
  originalPrice?: number;
  discountBadge?: string;
  gstRate?: number;
  weightGrams?: number;
  status: ProductPublishStatus;
  isArchived: boolean;
  isFeatured: boolean;
  isTrending: boolean;
  isNew: boolean;
  images: string[];
  colorName: string;
  colorHex: string;
  colors?: ProductColorOption[];
  availableSizes: ProductSize[];
  stockStatus: ProductStockStatus;
  totalStock: number;
  rating?: number;
  reviewCount?: number;
  description: string;
  searchText?: string;
  details: ProductDetailsSpec;
  createdAt: string;
  updatedAt: string;
}

export interface CatalogCategory {
  id: string;
  slug: ProductCategorySlug;
  name: string;
  headline: string;
  description: string;
  heroImage: string;
  isActive: boolean;
  displayOrder: number;
}

export interface CatalogCollection {
  id: string;
  slug: string;
  name?: string;
  title: string;
  subtitle: string;
  editorialNarrative: string;
  bannerImage: string;
  isActive: boolean;
  season: string;
  displayOrder: number;
}

export interface ProductFilterState {
  categories: ProductCategorySlug[];
  varieties?: string[];
  fabrics?: string[];
  sizes: ProductSize[];
  colors?: string[];
  priceRange: [number, number] | null;
  availability: 'all' | 'in_stock';
  sort: ProductSortOption;
  searchQuery: string;
}

export interface CatalogQueryResult {
  products: CatalogProduct[];
  totalCount: number;
  hasMore: boolean;
  source: 'database' | 'fallback' | 'firestore';
}
