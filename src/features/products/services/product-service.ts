// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM
// Product Catalog Service & Supabase Repository (Elavin Fashion Hub)
// ==============================================================================

import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import type {
  CatalogProduct,
  CatalogCategory,
  CatalogCollection,
  CatalogVariety,
  ProductCategorySlug,
  ProductColorOption,
  ProductFilterState,
  ProductPublishStatus,
  ProductSize,
  ProductStockStatus,
  CatalogQueryResult,
  ProductDetailsSpec,
} from '../types';
import { getPageWindow, STOREFRONT_PAGE_SIZE } from '../utils/pagination';
import {
  applyGlobalPriceAdjustmentToPair,
  normalizeGlobalPriceAdjustment,
} from '@/lib/pricing/global-price-adjustment';
import {
  matchesNewArrivals,
  matchesStorefrontCategories,
  matchesStorefrontCollection,
} from '../utils/storefront-filtering';

// Lightweight cached reader for globalPriceAdjustmentPercent from public store_settings.
const GLOBAL_PRICE_CACHE_TTL_MS = 15_000;
let cachedGlobalPricePct = 0;
let cachedGlobalPriceExpiresAt = 0;

export function invalidateGlobalPriceAdjustmentCache(): void {
  cachedGlobalPriceExpiresAt = 0;
}

export async function getActiveGlobalPriceAdjustmentPercent(): Promise<number> {
  const isBrowser = typeof window !== 'undefined';
  if (isBrowser && Date.now() < cachedGlobalPriceExpiresAt) {
    return cachedGlobalPricePct;
  }
  const supabase = getSupabaseBrowserClient();
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('store_settings')
        .select('value')
        .eq('key', 'general')
        .maybeSingle();
      if (!error && data?.value && typeof data.value === 'object') {
        const val = data.value as Record<string, unknown>;
        const pct = normalizeGlobalPriceAdjustment(val.globalPriceAdjustmentPercent);
        if (isBrowser) {
          cachedGlobalPricePct = pct;
          cachedGlobalPriceExpiresAt = Date.now() + GLOBAL_PRICE_CACHE_TTL_MS;
        }
        return pct;
      }
    } catch {
      // Keep last known value if transient error occurs
    }
    return cachedGlobalPricePct;
  }

  // Server-side fallback (SSR / RSC / unstable_cache) where browser client is null
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !anonKey) return 0;
  try {
    const res = await fetch(
      `${supabaseUrl}/rest/v1/store_settings?select=value&key=eq.general`,
      {
        headers: {
          apikey: anonKey,
          Authorization: `Bearer ${anonKey}`,
        },
        cache: 'no-store',
      }
    );
    if (!res.ok) return 0;
    const rows = (await res.json()) as Array<{ value?: Record<string, unknown> }>;
    const val = rows?.[0]?.value;
    if (val && typeof val === 'object') {
      return normalizeGlobalPriceAdjustment(val.globalPriceAdjustmentPercent);
    }
  } catch {
    // Non-fatal; default to 0
  }
  return 0;
}

const STORAGE_BASE =
  'https://oiagnrfirvhvvjzlnvbo.supabase.co/storage/v1/object/public/product-media/catalog';

export const FALLBACK_CATEGORIES: CatalogCategory[] = [
  {
    id: 'cat-kurtis',
    slug: 'kurtis',
    name: 'Kurtis',
    headline: '5 Essential Everyday & Craft Silhouettes',
    description:
      'Printed Straight, Chikankari, A-Line, Short, and Anarkali Kurtis in breathable cotton and cotton modal weaves.',
    heroImage: `${STORAGE_BASE}/editorial/cat-kurtis.jpg`,
    isActive: true,
    displayOrder: 1,
  },
  {
    id: 'cat-kurti-sets',
    slug: 'kurti-sets',
    name: 'Kurta Sets',
    headline: '5 Coordinated Kurta Ensembles',
    description:
      'Coordinated Straight Kurta + Pant, Palazzo, Anarkali, Embroidered 3-Piece, and Sharara Kurta Sets.',
    heroImage: `${STORAGE_BASE}/editorial/cat-kurti-sets.jpg`,
    isActive: true,
    displayOrder: 2,
  },
];

export const FALLBACK_COLLECTIONS: CatalogCollection[] = [
  {
    id: 'coll-kurtis',
    slug: 'kurtis',
    name: 'Kurtis',
    title: 'Kurtis',
    subtitle: '5 Essential Everyday & Craft Silhouettes',
    editorialNarrative:
      'Standalone kurtis curated across Printed Straight, Lucknowi Chikankari, A-Line Cambric, Short Cotton, and Anarkali cuts.',
    bannerImage: `${STORAGE_BASE}/editorial/cat-kurtis.jpg`,
    isActive: true,
    season: 'All-Season Wardrobe',
    displayOrder: 1,
  },
  {
    id: 'coll-kurti-sets',
    slug: 'kurti-sets',
    name: 'Kurta Sets',
    title: 'Kurta Sets',
    subtitle: '5 Coordinated Kurta Ensembles',
    editorialNarrative:
      'Matching kurta sets spanning Straight Kurta + Pant, Kurta + Palazzo, Anarkali, Embroidered 3-Piece, and Festive Sharara sets.',
    bannerImage: `${STORAGE_BASE}/editorial/cat-kurti-sets.jpg`,
    isActive: true,
    season: 'All-Season & Festive',
    displayOrder: 2,
  },
];

export const FALLBACK_PRODUCTS: CatalogProduct[] = [
  {
    id: 'fallback-printed-straight-kurti',
    slug: 'printed-straight-kurti',
    sku: 'KR-STR-01',
    name: 'Printed Straight Kurti',
    brandId: 'elavin-fashion-hub',
    categoryId: 'kurtis',
    categoryName: 'Kurtis',
    varietySlug: 'printed-straight-kurti',
    varietyName: 'Printed Straight Kurti',
    fabric: 'Pure Cotton',
    collectionIds: ['kurtis'],
    tags: ['kurtis', 'printed-straight-kurti', 'new-arrivals'],
    basePrice: 599,
    originalPrice: 799,
    gstRate: 5,
    weightGrams: 350,
    status: 'PUBLISHED',
    isArchived: false,
    isFeatured: true,
    isTrending: true,
    isNew: true,
    images: [
      `${STORAGE_BASE}/kurtis/printed-straight-kurti/indigo-blue/view-1.jpg`,
      `${STORAGE_BASE}/kurtis/printed-straight-kurti/indigo-blue/view-2.jpg`,
      `${STORAGE_BASE}/kurtis/printed-straight-kurti/indigo-blue/view-3.jpg`,
      `${STORAGE_BASE}/kurtis/printed-straight-kurti/indigo-blue/view-4.jpg`,
      `${STORAGE_BASE}/kurtis/printed-straight-kurti/indigo-blue/view-5.jpg`,
    ],
    colorName: 'Indigo Blue',
    colorHex: '#243B6B',
    colors: [
      {
        name: 'Indigo Blue',
        hex: '#243B6B',
        sku: 'ELV-KRT-PSK-IND',
        sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL'],
        images: [
          `${STORAGE_BASE}/kurtis/printed-straight-kurti/indigo-blue/view-1.jpg`,
          `${STORAGE_BASE}/kurtis/printed-straight-kurti/indigo-blue/view-2.jpg`,
          `${STORAGE_BASE}/kurtis/printed-straight-kurti/indigo-blue/view-3.jpg`,
          `${STORAGE_BASE}/kurtis/printed-straight-kurti/indigo-blue/view-4.jpg`,
          `${STORAGE_BASE}/kurtis/printed-straight-kurti/indigo-blue/view-5.jpg`,
        ],
        inStock: true,
      },
    ],
    availableSizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL'],
    stockStatus: 'IN_STOCK',
    totalStock: 25,
    rating: 0,
    reviewCount: 0,
    description:
      'Breathable Pure Cotton printed straight kurti tailored for everyday comfort across office, college, and daily wear.',
    details: {
      fabric: 'Pure Cotton',
      care: 'Gentle machine wash cold',
      origin: 'Handcrafted in India (Sample Demo Catalog)',
    },
    createdAt: '2026-11-27T00:00:00.000Z',
    updatedAt: '2026-11-27T00:00:00.000Z',
  },
  {
    id: 'fallback-straight-kurta-pant-set',
    slug: 'straight-kurta-pant-set',
    sku: 'KS-STP-01',
    name: 'Straight Kurta + Pant Set',
    brandId: 'elavin-fashion-hub',
    categoryId: 'kurti-sets',
    categoryName: 'Kurti Sets',
    varietySlug: 'straight-kurta-pant-set',
    varietyName: 'Straight Kurta + Pant Set',
    fabric: 'Pure Cotton',
    collectionIds: ['kurti-sets'],
    tags: ['kurti-sets', 'straight-kurta-pant-set', 'new-arrivals'],
    basePrice: 1199,
    originalPrice: 1499,
    gstRate: 12,
    weightGrams: 550,
    status: 'PUBLISHED',
    isArchived: false,
    isFeatured: true,
    isTrending: true,
    isNew: true,
    images: [
      `${STORAGE_BASE}/kurti-sets/straight-kurta-pant-set/midnight-navy/view-1.jpg`,
      `${STORAGE_BASE}/kurti-sets/straight-kurta-pant-set/midnight-navy/view-2.jpg`,
      `${STORAGE_BASE}/kurti-sets/straight-kurta-pant-set/midnight-navy/view-3.jpg`,
      `${STORAGE_BASE}/kurti-sets/straight-kurta-pant-set/midnight-navy/view-4.jpg`,
      `${STORAGE_BASE}/kurti-sets/straight-kurta-pant-set/midnight-navy/view-5.jpg`,
    ],
    colorName: 'Midnight Navy',
    colorHex: '#1E2C4A',
    colors: [
      {
        name: 'Midnight Navy',
        hex: '#1E2C4A',
        sku: 'ELV-SET-SKP-NVY',
        sizes: ['S', 'M', 'L', 'XL', 'XXL'],
        images: [
          `${STORAGE_BASE}/kurti-sets/straight-kurta-pant-set/midnight-navy/view-1.jpg`,
          `${STORAGE_BASE}/kurti-sets/straight-kurta-pant-set/midnight-navy/view-2.jpg`,
          `${STORAGE_BASE}/kurti-sets/straight-kurta-pant-set/midnight-navy/view-3.jpg`,
          `${STORAGE_BASE}/kurti-sets/straight-kurta-pant-set/midnight-navy/view-4.jpg`,
          `${STORAGE_BASE}/kurti-sets/straight-kurta-pant-set/midnight-navy/view-5.jpg`,
        ],
        inStock: true,
      },
    ],
    availableSizes: ['S', 'M', 'L', 'XL', 'XXL'],
    stockStatus: 'IN_STOCK',
    totalStock: 25,
    rating: 0,
    reviewCount: 0,
    description:
      'Pure Cotton straight kurta paired with matching tapered trousers, tailored for smart everyday and workwear dressing.',
    details: {
      fabric: 'Pure Cotton',
      care: 'Gentle machine wash cold',
      origin: 'Handcrafted in India (Sample Demo Catalog)',
    },
    createdAt: '2026-11-27T00:00:00.000Z',
    updatedAt: '2026-11-27T00:00:00.000Z',
  },
];

// ------------------------------------------------------------------------------
// Product Repository Helpers
// ------------------------------------------------------------------------------

function withTimeout<T>(promise: Promise<T> | PromiseLike<T>, ms = 2500): Promise<T> {
  return Promise.race([
    Promise.resolve(promise),
    new Promise<T>((_, reject) =>
      setTimeout(
        () => reject(new Error(`Database operation timed out after ${ms}ms`)),
        ms
      )
    ),
  ]);
}

function normalizeCategoryAlias(slug: string): string {
  return slug.toLowerCase().trim();
}

const VALID_SIZES = new Set<ProductSize>(['XS', 'S', 'M', 'L', 'XL', 'XXL']);

function parseSizesArray(raw: unknown, fallback: ProductSize[] = ['XS', 'S', 'M', 'L', 'XL']): ProductSize[] {
  if (!Array.isArray(raw)) return fallback;
  const parsed = raw
    .map((s) => String(s).trim().toUpperCase())
    .filter((s): s is ProductSize => VALID_SIZES.has(s as ProductSize));
  return parsed.length > 0 ? parsed : fallback;
}

/**
 * Filter and sort an array of products based on multi-attribute filters
 */
export function filterAndSortProducts(
  products: CatalogProduct[],
  filters: Partial<ProductFilterState>
): CatalogProduct[] {
  let list = [...products];

  // Category filter
  if (filters.categories && filters.categories.length > 0) {
    list = list.filter((product) => matchesStorefrontCategories(product, filters.categories ?? []));
  }

  // Variety filter
  if (filters.varieties && filters.varieties.length > 0) {
    const requestedVar = filters.varieties.map((v) => v.toLowerCase().trim());
    list = list.filter((p) => {
      const vSlug = (p.varietySlug || '').toLowerCase();
      const vName = (p.varietyName || '').toLowerCase();
      return requestedVar.some(
        (req) => vSlug === req || vName === req || p.slug.toLowerCase() === req
      );
    });
  }

  // Fabric filter
  if (filters.fabrics && filters.fabrics.length > 0) {
    const requestedFab = filters.fabrics.map((f) => f.toLowerCase().trim());
    list = list.filter((p) => {
      const fab = (p.fabric || p.details.fabric || '').toLowerCase();
      return requestedFab.some((req) => fab === req || fab.includes(req));
    });
  }

  // Size filter (supports product-level or per-color sizes)
  if (filters.sizes && filters.sizes.length > 0) {
    list = list.filter((p) => {
      const hasTopLevel = p.availableSizes.some((s) => filters.sizes!.includes(s));
      const hasVariantLevel = (p.colors || []).some((c) =>
        (c.sizes || []).some((s) => filters.sizes!.includes(s))
      );
      return hasTopLevel || hasVariantLevel;
    });
  }

  // Color filter (checks primary color + all color variant names)
  if (filters.colors && filters.colors.length > 0) {
    const wantedColors = filters.colors.map((c) => c.toLowerCase().trim());
    list = list.filter((p) => {
      const primary = p.colorName.toLowerCase();
      const optionNames = (p.colors || []).map((c) => c.name.toLowerCase());
      return wantedColors.some(
        (wc) =>
          primary === wc ||
          primary.includes(wc) ||
          optionNames.some((n) => n === wc || n.includes(wc))
      );
    });
  }

  // Price range
  if (filters.priceRange) {
    const [min, max] = filters.priceRange;
    list = list.filter((p) => p.basePrice >= min && p.basePrice <= max);
  }

  // Availability
  if (filters.availability === 'in_stock') {
    list = list.filter((p) => p.stockStatus !== 'OUT_OF_STOCK' && p.totalStock > 0);
  }

  // Multi-token Search query (Name, SKU, Category, Variety, Fabric, Color, Size, Tags)
  if (filters.searchQuery && filters.searchQuery.trim()) {
    const tokens = filters.searchQuery
      .toLowerCase()
      .trim()
      .split(/\s+/)
      .filter(Boolean);

    list = list.filter((p) => {
      const haystack = [
        p.name,
        p.sku || '',
        p.categoryName,
        p.categoryId,
        p.varietyName || '',
        p.varietySlug || '',
        p.fabric || '',
        p.details.fabric || '',
        p.description,
        p.searchText || '',
        p.colorName,
        ...(p.colors || []).flatMap((c) => [c.name, c.sku || '']),
        ...p.availableSizes,
        ...(p.tags || []),
      ]
        .join(' ')
        .toLowerCase();

      return tokens.every((tok) => haystack.includes(tok));
    });
  }

  // Sorting
  if (filters.sort) {
    switch (filters.sort) {
      case 'newest':
        list.sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
        break;
      case 'price_asc':
        list.sort((a, b) => a.basePrice - b.basePrice);
        break;
      case 'price_desc':
        list.sort((a, b) => b.basePrice - a.basePrice);
        break;
      case 'recommended':
      default:
        list.sort((a, b) => {
          if (a.isFeatured !== b.isFeatured) return a.isFeatured ? -1 : 1;
          if (a.isTrending !== b.isTrending) return a.isTrending ? -1 : 1;
          return (
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          );
        });
        break;
    }
  }

  return list;
}

/**
 * Transform a Supabase `products` row into a strongly typed CatalogProduct
 */
export function mapDbRowToCatalogProduct(
  row: Record<string, unknown>,
  globalAdjustmentPercent = cachedGlobalPricePct
): CatalogProduct {
  const colorsList: ProductColorOption[] = [];
  if (Array.isArray(row.colors) && row.colors.length > 0) {
    for (const c of row.colors) {
      if (typeof c === 'object' && c !== null) {
        const obj = c as Record<string, unknown>;
        if (typeof obj.name === 'string' && obj.name.trim()) {
          const colImages = Array.isArray(obj.images)
            ? obj.images
              .filter((u): u is string => typeof u === 'string' && u.trim().length > 0)
            : undefined;
          colorsList.push({
            name: obj.name.trim(),
            hex: typeof obj.hex === 'string' && obj.hex.trim() ? obj.hex.trim() : '#141413',
            sku: typeof obj.sku === 'string' && obj.sku.trim() ? obj.sku.trim() : undefined,
            sizes: Array.isArray(obj.sizes) ? parseSizesArray(obj.sizes) : undefined,
            images: colImages && colImages.length > 0 ? colImages : undefined,
            inStock: typeof obj.inStock === 'boolean' ? obj.inStock : undefined,
          });
        }
      } else if (typeof c === 'string' && c.trim()) {
        colorsList.push({ name: c.trim(), hex: '#141413' });
      }
    }
  } else if (typeof row.color_name === 'string' && row.color_name.trim()) {
    colorsList.push({
      name: row.color_name.trim(),
      hex: typeof row.color_hex === 'string' ? row.color_hex : '#141413',
    });
  }

  const firstColor = colorsList[0];
  const colorName = firstColor?.name || 'Classic';
  const colorHex = firstColor?.hex || '#141413';

  const rowImages = [
    row.primary_image,
    ...(Array.isArray(row.gallery_images) ? row.gallery_images : []),
  ].filter((img): img is string => typeof img === 'string' && img.trim().length > 0);

  const images =
    rowImages.length > 0
      ? rowImages
      : firstColor?.images && firstColor.images.length > 0
        ? firstColor.images
        : [`${STORAGE_BASE}/editorial/cat-kurtis.jpg`];

  const sizes = parseSizesArray(
    Array.isArray(row.sizes) && row.sizes.length > 0 ? row.sizes : row.available_sizes
  );

  let gstRate = 12;
  const rawDetails = row.details;
  const detailsObj: ProductDetailsSpec = {
    fabric:
      (typeof row.fabric === 'string' && row.fabric.trim()) ||
      (typeof row.fabric_details === 'string' && row.fabric_details.trim()) ||
      undefined,
    care: typeof row.wash_care === 'string' ? row.wash_care : undefined,
    origin: typeof row.origin === 'string' ? row.origin : 'Handcrafted in India',
  };

  if (Array.isArray(rawDetails)) {
    for (const d of rawDetails) {
      if (typeof d === 'string') {
        const gstMatch = d.match(/gst_rate:(\d+)/i) || d.match(/GST:\s*(\d+)%/i);
        if (gstMatch) {
          gstRate = parseInt(gstMatch[1], 10);
        }
        if (d.toLowerCase().startsWith('fabric:')) {
          detailsObj.fabric = d.replace(/^fabric:\s*/i, '').trim();
        } else if (d.toLowerCase().startsWith('care:')) {
          detailsObj.care = d.replace(/^care:\s*/i, '').trim();
        } else if (d.toLowerCase().startsWith('fit:')) {
          detailsObj.fit = d.replace(/^fit:\s*/i, '').trim();
        }
      }
    }
  } else if (typeof rawDetails === 'object' && rawDetails !== null) {
    Object.assign(detailsObj, rawDetails as ProductDetailsSpec);
    const maybeGst = (rawDetails as Record<string, unknown>).gstRate;
    if (typeof maybeGst === 'number') {
      gstRate = maybeGst;
    }
  }

  const categorySlug = String(
    row.category_slug ||
    (typeof row.category_id === 'string' ? row.category_id.replace(/^cat-/, '') : '') ||
    'others'
  );

  const categoryNameFormatted =
    typeof row.category_name === 'string' && row.category_name.trim()
      ? row.category_name.trim()
      : categorySlug === 'kurti-sets'
        ? 'Kurti Sets'
        : categorySlug === 'kurtis'
          ? 'Kurtis'
          : categorySlug.replace(/-/g, ' ').replace(/\b\w/g, (l: string) => l.toUpperCase());

  const tags: string[] = Array.isArray(row.tags)
    ? row.tags.map((t: unknown) => String(t).toLowerCase().trim()).filter(Boolean)
    : [];

  const mergedCollections = new Set<string>();
  if (typeof row.collection_slug === 'string' && row.collection_slug.trim()) {
    mergedCollections.add(row.collection_slug.trim());
  }
  if (Array.isArray(row.collection_slugs)) {
    for (const s of row.collection_slugs) {
      if (typeof s === 'string' && s.trim()) mergedCollections.add(s.trim());
    }
  }
  if (Array.isArray(row.collection_ids)) {
    for (const s of row.collection_ids) {
      if (typeof s === 'string' && s.trim()) mergedCollections.add(s.trim());
    }
  }
  const collectionIds = Array.from(mergedCollections);

  const fabric =
    (typeof row.fabric === 'string' && row.fabric.trim()) ||
    detailsObj.fabric ||
    undefined;

  const rawBasePrice = Number(row.base_price) || 0;
  const rawOriginalPrice = row.original_price ? Number(row.original_price) : undefined;
  const adjustedPricing = applyGlobalPriceAdjustmentToPair(
    rawBasePrice,
    rawOriginalPrice,
    globalAdjustmentPercent
  );
  const basePrice = adjustedPricing.basePrice;
  const computedDefaultGst = basePrice > 1000 ? 12 : 5;

  const originalPriceNum = adjustedPricing.originalPrice;
  const computedDiscountBadge =
    typeof row.discount_badge === 'string' && row.discount_badge.trim()
      ? row.discount_badge.trim()
      : adjustedPricing.discountBadge;

  return {
    id: String(row.id),
    slug: String(row.slug || row.id),
    sku: typeof row.sku === 'string' && row.sku.trim() ? row.sku.trim() : firstColor?.sku,
    name: String(row.name || 'Elavin Garment'),
    brandId: String(row.brand_id || 'elavin-fashion-hub'),
    categoryId: categorySlug,
    categoryName: categoryNameFormatted,
    varietySlug: typeof row.variety_slug === 'string' && row.variety_slug.trim() ? row.variety_slug.trim() : undefined,
    varietyName: typeof row.variety_name === 'string' && row.variety_name.trim() ? row.variety_name.trim() : undefined,
    fabric,
    collectionIds,
    tags,
    basePrice,
    originalPrice: originalPriceNum,
    discountBadge: computedDiscountBadge,
    status: (typeof row.status === 'string' ? row.status : 'PUBLISHED') as ProductPublishStatus,
    isArchived: Boolean(row.is_archived),
    isFeatured: Boolean(row.is_featured),
    isTrending: Boolean(row.is_trending),
    isNew:
      Boolean(row.is_new) ||
      tags.includes('new-arrivals') ||
      collectionIds.includes('new-arrivals'),
    images,
    colorName,
    colorHex,
    colors: colorsList,
    availableSizes: sizes,
    stockStatus: (typeof row.stock_status === 'string' ? row.stock_status : 'IN_STOCK') as ProductStockStatus,
    totalStock: typeof row.total_stock === 'number' ? row.total_stock : Number(row.total_stock ?? 10),
    rating: typeof row.rating === 'number' ? Number(row.rating) : 0,
    reviewCount: typeof row.review_count === 'number' ? Number(row.review_count) : 0,
    description: typeof row.description === 'string' ? row.description : '',
    searchText: typeof row.search_text === 'string' ? row.search_text : undefined,
    details: detailsObj,
    gstRate:
      row.gst_rate !== undefined && row.gst_rate !== null
        ? Number(row.gst_rate)
        : gstRate || computedDefaultGst,
    weightGrams:
      row.weight_grams !== undefined && row.weight_grams !== null
        ? Number(row.weight_grams)
        : 450,
    createdAt: typeof row.created_at === 'string' ? row.created_at : new Date().toISOString(),
    updatedAt: typeof row.updated_at === 'string' ? row.updated_at : new Date().toISOString(),
  };
}

/**
 * Fetch published products from Supabase PostgreSQL (pushing category, variety,
 * fabric, and trigram search down to indexed queries when provided).
 */
export async function getCatalogProducts(
  filters: Partial<ProductFilterState> = {},
  pageLimit: number = 60
): Promise<CatalogQueryResult> {
  const supabase = getSupabaseBrowserClient();

  if (supabase) {
    try {
      let query = supabase
        .from('products')
        .select('*')
        .eq('status', 'PUBLISHED')
        .eq('is_archived', false);

      if (filters.categories && filters.categories.length === 1) {
        query = query.eq('category_slug', normalizeCategoryAlias(filters.categories[0]));
      }
      if (filters.varieties && filters.varieties.length === 1) {
        query = query.eq('variety_slug', filters.varieties[0].toLowerCase().trim());
      }
      if (filters.searchQuery && filters.searchQuery.trim()) {
        const firstToken = filters.searchQuery.trim().split(/\s+/)[0];
        if (firstToken) {
          query = query.ilike('search_text', `%${firstToken.toLowerCase()}%`);
        }
      }

      query = query.order('created_at', { ascending: false }).limit(Math.max(pageLimit, 60));

      const [queryRes, globalAdjPct] = await Promise.all([
        withTimeout(query),
        getActiveGlobalPriceAdjustmentPercent(),
      ]);
      const { data, error } = queryRes;

      if (!error && Array.isArray(data)) {
        const liveProducts: CatalogProduct[] = data.map((row) =>
          mapDbRowToCatalogProduct(row as Record<string, unknown>, globalAdjPct)
        );
        const filtered = filterAndSortProducts(liveProducts, filters).slice(0, pageLimit);
        return {
          products: filtered,
          totalCount: filtered.length,
          hasMore: liveProducts.length > pageLimit,
          source: 'database',
        };
      }
    } catch {
      // Fall through only if DB unreachable
    }
  }

  const filtered = filterAndSortProducts(FALLBACK_PRODUCTS, filters);
  return {
    products: filtered.slice(0, pageLimit),
    totalCount: filtered.length,
    hasMore: filtered.length > pageLimit,
    source: 'fallback',
  };
}

export interface StorefrontProductPageOptions {
  page: number;
  pageSize?: number;
  collectionSlug?: string;
  newArrivals?: boolean;
}

const STOREFRONT_FALLBACK_BATCH_SIZE = 1000;

async function loadPublishedProductsForStorefrontFallback(): Promise<CatalogProduct[]> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) return [];

  const products: CatalogProduct[] = [];
  for (let offset = 0; ; offset += STOREFRONT_FALLBACK_BATCH_SIZE) {
    const { data, error } = await withTimeout(
      supabase
        .from('products')
        .select('*')
        .eq('status', 'PUBLISHED')
        .eq('is_archived', false)
        .order('created_at', { ascending: false })
        .order('id', { ascending: true })
        .range(offset, offset + STOREFRONT_FALLBACK_BATCH_SIZE - 1)
    );

    if (error) {
      console.warn('[ProductCatalog] Published product fallback query failed.', {
        code: error.code,
      });
      return [];
    }

    const rows = Array.isArray(data) ? data : [];
    const globalAdjPct = await getActiveGlobalPriceAdjustmentPercent();
    products.push(
      ...rows.map((row) => mapDbRowToCatalogProduct(row as Record<string, unknown>, globalAdjPct))
    );
    if (rows.length < STOREFRONT_FALLBACK_BATCH_SIZE) break;
  }

  return products;
}

/** Loads a server-filtered, server-sorted storefront page using the catalog RPC. */
export async function getStorefrontProductPage(
  filters: Partial<ProductFilterState>,
  options: StorefrontProductPageOptions
): Promise<CatalogQueryResult & { page: number; pageCount: number }> {
  const pageSize = Math.min(Math.max(options.pageSize ?? STOREFRONT_PAGE_SIZE, 1), STOREFRONT_PAGE_SIZE);
  const requestedPage = Math.max(1, Math.floor(options.page || 1));
  const supabase = getSupabaseBrowserClient();
  const requiresVirtualOthersFilter = (filters.categories ?? []).some(
    (category) => normalizeCategoryAlias(category) === 'others'
  );

  if (supabase && !requiresVirtualOthersFilter) {
    try {
      const { data, error } = await withTimeout(supabase.rpc('get_storefront_product_page', {
        p_filters: filters,
        p_page: requestedPage,
        p_page_size: pageSize,
        p_collection_slug: options.collectionSlug ?? null,
        p_new_arrivals: options.newArrivals ?? false,
      }));
      if (!error && Array.isArray(data)) {
        const row = data[0] as { products?: unknown; total_count?: unknown } | undefined;
        const totalCount = Math.max(0, Number(row?.total_count) || 0);
        const { page, pageCount } = getPageWindow(requestedPage, totalCount, pageSize);
        const rawProducts = Array.isArray(row?.products) ? row.products : [];
        // If a caller requested an out-of-range page, rerun at the last valid page.
        if (page !== requestedPage && pageCount > 0) {
          return getStorefrontProductPage(filters, { ...options, page, pageSize });
        }
        const globalAdjPct = await getActiveGlobalPriceAdjustmentPercent();
        return {
          products: rawProducts.map((product) =>
            mapDbRowToCatalogProduct(product as Record<string, unknown>, globalAdjPct)
          ),
          totalCount,
          hasMore: page < pageCount,
          source: 'database',
          page,
          pageCount,
        };
      }
    } catch {
      // The direct published-products query below keeps listings tied to live catalog data.
    }
  }

  const liveProducts = await loadPublishedProductsForStorefrontFallback();
  const matching = filterAndSortProducts(liveProducts, filters).filter((product) =>
    matchesStorefrontCollection(product, options.collectionSlug)
    && (!options.newArrivals || matchesNewArrivals(product))
  );
  const totalCount = matching.length;
  const { page, pageCount, offset } = getPageWindow(requestedPage, totalCount, pageSize);
  return {
    products: matching.slice(offset, offset + pageSize),
    totalCount,
    hasMore: page < pageCount,
    source: 'database',
    page,
    pageCount,
  };
}

/**
 * Fetch a single product by slug or id
 */
export async function getProductBySlugOrId(
  identifier: string
): Promise<{ product: CatalogProduct | null; source: 'database' | 'fallback' | 'firestore' }> {
  const supabase = getSupabaseBrowserClient();

  if (supabase) {
    try {
      const isUUID =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
          identifier
        );
      let query = supabase
        .from('products')
        .select('*')
        .eq('status', 'PUBLISHED')
        .eq('is_archived', false);

      query = isUUID ? query.eq('id', identifier) : query.eq('slug', identifier);

      const [detailRes, globalAdjPct] = await Promise.all([
        withTimeout(query.maybeSingle()),
        getActiveGlobalPriceAdjustmentPercent(),
      ]);
      const { data, error } = detailRes;

      if (!error && data) {
        return {
          product: mapDbRowToCatalogProduct(data as Record<string, unknown>, globalAdjPct),
          source: 'database',
        };
      }
    } catch {
      // Fall through to fallback
    }
  }

  const found = FALLBACK_PRODUCTS.find(
    (p) => p.id === identifier || p.slug === identifier
  );
  return {
    product: found || null,
    source: 'fallback',
  };
}

export interface ProductVariantStockRow {
  sku: string;
  size: string;
  color_name: string;
  color_hex: string;
  available_stock: number;
}

/**
 * Query per-color and per-size variant stock safely via SECURITY DEFINER RPC
 */
export async function getProductVariantStock(
  productId: string
): Promise<ProductVariantStockRow[]> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) return [];

  try {
    const { data, error } = await supabase.rpc('get_product_variant_stock', {
      p_product_id: productId,
    });
    if (error || !Array.isArray(data)) return [];
    return data as ProductVariantStockRow[];
  } catch {
    return [];
  }
}

/**
 * Fetch New Arrivals
 */
export async function getNewArrivalsProducts(
  filters: Partial<ProductFilterState> = {}
): Promise<CatalogQueryResult> {
  const result = await getCatalogProducts(filters, 60);
  const newArrivals = result.products.filter(
    (p) =>
      p.isNew ||
      (p.tags || []).includes('new-arrivals') ||
      p.collectionIds.includes('new-arrivals')
  );
  return {
    ...result,
    products: newArrivals,
    totalCount: newArrivals.length,
  };
}

/**
 * Fetch products belonging to a category
 */
export async function getProductsByCategorySlug(
  categorySlug: ProductCategorySlug,
  filters: Partial<ProductFilterState> = {}
): Promise<CatalogQueryResult> {
  return getCatalogProducts({ ...filters, categories: [categorySlug] }, 60);
}

/**
 * Fetch products belonging to a collection
 */
export async function getProductsByCollectionSlug(
  collectionSlug: string,
  filters: Partial<ProductFilterState> = {}
): Promise<CatalogQueryResult> {
  const result = await getCatalogProducts(filters, 60);
  const target = collectionSlug.toLowerCase().trim();
  const filtered = result.products.filter(
    (p) =>
      p.collectionIds.some((c) => c.toLowerCase() === target) ||
      (p.tags || []).includes(target) ||
      p.categoryId.toLowerCase() === target
  );
  return {
    ...result,
    products: filtered,
    totalCount: filtered.length,
  };
}

/**
 * Get related products from the same category/varieties first, padded from active catalog
 */
export async function getRelatedProducts(
  productId: string,
  categoryId: ProductCategorySlug,
  limitCount: number = 4
): Promise<CatalogProduct[]> {
  const targetCount = Math.max(4, limitCount);
  const result = await getCatalogProducts({}, 30);
  const candidates = result.products.filter((p) => p.id !== productId);
  const primaryAlias = normalizeCategoryAlias(categoryId);

  const sameCategory = candidates.filter(
    (p) =>
      normalizeCategoryAlias(p.categoryId) === primaryAlias ||
      (p.tags || []).includes(primaryAlias)
  );

  const pickedIds = new Set(sameCategory.map((p) => p.id));
  const padded = [
    ...sameCategory,
    ...candidates.filter((p) => !pickedIds.has(p.id)),
  ];

  return padded.slice(0, targetCount);
}

/**
 * Get category metadata by slug
 */
export async function getCategoryBySlug(slug: string): Promise<CatalogCategory | null> {
  const supabase = getSupabaseBrowserClient();
  const cleanSlug = normalizeCategoryAlias(slug);

  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('categories')
        .select('*')
        .eq('slug', cleanSlug)
        .eq('is_active', true)
        .maybeSingle();

      if (!error && data) {
        return {
          id: String(data.id),
          slug: String(data.slug) as ProductCategorySlug,
          name: String(data.name),
          headline: String(data.description || 'Elavin Fashion Hub Curated Silhouettes'),
          description: String(data.description || ''),
          heroImage:
            typeof data.image === 'string' && data.image.trim()
              ? data.image
              : `${STORAGE_BASE}/editorial/cat-kurtis.jpg`,
          isActive: data.is_active ?? true,
          displayOrder: Number(data.sort_order ?? 0),
        };
      }
    } catch {
      // Fall through
    }
  }

  return FALLBACK_CATEGORIES.find((c) => c.slug === cleanSlug) || null;
}

/**
 * Get collection metadata by slug
 */
export async function getCollectionBySlug(slug: string): Promise<CatalogCollection | null> {
  const supabase = getSupabaseBrowserClient();
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('collections')
        .select('*')
        .eq('slug', slug)
        .maybeSingle();

      if (!error && data) {
        return {
          id: String(data.id),
          slug: String(data.slug),
          title: String(data.title),
          subtitle: String(data.subtitle || data.season || 'Collection'),
          season: String(data.accent_tag || data.season || 'All-Season'),
          editorialNarrative: String(data.editorial_narrative || data.description || ''),
          bannerImage:
            typeof data.hero_image === 'string' && data.hero_image.trim()
              ? data.hero_image
              : `${STORAGE_BASE}/editorial/cat-kurtis.jpg`,
          isActive: data.is_active ?? true,
          displayOrder: Number(data.sort_order ?? 0),
        };
      }
    } catch {
      // Fall through
    }
  }
  return FALLBACK_COLLECTIONS.find((c) => c.slug === slug) || null;
}

/**
 * Get all active categories
 */
export async function getAllCategories(): Promise<CatalogCategory[]> {
  const supabase = getSupabaseBrowserClient();
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('categories')
        .select('*')
        .eq('is_active', true)
        .order('sort_order', { ascending: true });

      if (!error && data && data.length > 0) {
        return data.map((c) => ({
          id: String(c.id),
          slug: String(c.slug) as ProductCategorySlug,
          name: String(c.name),
          headline: String(c.description || 'Elavin Fashion Hub Signature'),
          description: String(c.description || ''),
          heroImage:
            typeof c.image === 'string' && c.image.trim()
              ? c.image
              : `${STORAGE_BASE}/editorial/cat-kurtis.jpg`,
          isActive: c.is_active ?? true,
          displayOrder: Number(c.sort_order ?? 0),
        }));
      }
    } catch {
      // Fall through
    }
  }
  return FALLBACK_CATEGORIES.filter((c) => c.isActive);
}

/**
 * Get all active collections
 */
export async function getAllCollections(): Promise<CatalogCollection[]> {
  const supabase = getSupabaseBrowserClient();
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('collections')
        .select('*')
        .eq('is_active', true)
        .order('created_at', { ascending: true });

      if (!error && data && data.length > 0) {
        return data.map((c) => ({
          id: String(c.id),
          slug: String(c.slug),
          title: String(c.title),
          subtitle: String(c.subtitle || c.season || 'Collection'),
          season: String(c.accent_tag || c.season || 'Signature Edit'),
          editorialNarrative: String(c.editorial_narrative || c.description || ''),
          bannerImage:
            typeof c.hero_image === 'string' && c.hero_image.trim()
              ? c.hero_image
              : `${STORAGE_BASE}/editorial/cat-kurtis.jpg`,
          isActive: c.is_active ?? true,
          displayOrder: 0,
        }));
      }
    } catch {
      // Fall through
    }
  }
  return FALLBACK_COLLECTIONS.filter((c) => c.isActive);
}

/**
 * Fetch active product varieties (optionally filtered by category slug)
 */
export async function getAllVarieties(): Promise<CatalogVariety[]> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) return [];

  try {
    const { data, error } = await supabase
      .from('varieties')
      .select('*')
      .eq('is_active', true)
      .order('sort_order', { ascending: true });

    if (error || !Array.isArray(data)) return [];
    return data.map((v) => ({
      id: String(v.id),
      slug: String(v.slug),
      name: String(v.name),
      categorySlug: String(v.category_slug),
      fabric: String(v.primary_fabric || ''),
      priceRangeLabel: typeof v.recommended_price === 'number' ? `₹${v.recommended_price}` : undefined,
      description: typeof v.description === 'string' ? v.description : undefined,
      isActive: Boolean(v.is_active ?? true),
      displayOrder: Number(v.sort_order ?? 0),
    }));
  } catch {
    return [];
  }
}

export async function getVarietiesByCategorySlug(
  categorySlug: string
): Promise<CatalogVariety[]> {
  const varieties = await getAllVarieties();
  const clean = normalizeCategoryAlias(categorySlug);
  return varieties.filter((v) => v.categorySlug.toLowerCase() === clean);
}
