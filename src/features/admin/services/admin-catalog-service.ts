// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Admin Catalog Service: Product, Inventory & Storage Operations
// ==============================================================================

import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { writeAuditLog } from './admin-audit-helper';
import {
  buildPostgrestOrClause,
  isUuid,
  normalizePagination,
  tokenizeSearchTerms,
} from '../utils/admin-table-search';

function getClient() {
  const client = getSupabaseBrowserClient();
  if (!client) {
    throw new Error('Supabase browser client is unavailable. Check environment variables.');
  }
  return client;
}

interface DbProductRow {
  id: string;
  slug: string;
  sku: string;
  name: string;
  tagline: string | null;
  description: string;
  details: string[];
  fabric_details: string | null;
  fabric?: string | null;
  wash_care: string | null;
  origin: string | null;
  category_slug: string | null;
  variety_slug?: string | null;
  variety_name?: string | null;
  collection_slug: string | null;
  collection_slugs?: string[] | null;
  tags?: string[] | null;
  is_new?: boolean | null;
  weight_grams?: number | string | null;
  gst_rate?: number | string | null;
  hsn_code?: string | null;
  gst_description?: string | null;
  uqc?: string | null;
  cess_rate?: number | string | null;
  base_price: number | string;
  original_price: number | string | null;
  primary_image: string | null;
  gallery_images: string[];
  stock_status: 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK' | 'PRE_ORDER';
  total_stock: number;
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  is_featured: boolean;
  is_trending: boolean;
  is_archived: boolean;
  sizes: string[];
  colors: Array<{ name: string; hex: string; sku?: string; sizes?: string[]; images?: string[]; inStock?: boolean }>;
  created_at: string;
  updated_at: string;
}

interface DbInventoryRow {
  sku: string;
  size: string;
  available_stock: number;
  reserved_stock: number;
  safety_stock: number;
}

interface DbCategoryRow {
  id: string;
  slug: string;
  name: string;
  gst_rate: number | string;
  is_active: boolean;
  item_count: number;
}

interface DbCollectionRow {
  id: string;
  slug: string;
  title: string;
  is_active: boolean;
}

export interface AdminProductListItem {
  id: string;
  slug: string;
  sku: string;
  name: string;
  categorySlug: string | null;
  varietySlug?: string | null;
  varietyName?: string | null;
  fabric?: string | null;
  collectionSlug: string | null;
  collectionSlugs?: string[];
  tags?: string[];
  isNew?: boolean;
  basePrice: number;
  originalPrice: number | null;
  primaryImage: string;
  stockStatus: 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK' | 'PRE_ORDER';
  totalStock: number;
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  isFeatured: boolean;
  isTrending: boolean;
  isArchived: boolean;
  sizes: string[];
  colors: Array<{ name: string; hex: string; sku?: string; sizes?: string[]; images?: string[]; inStock?: boolean }>;
  createdAt: string;
  updatedAt: string;
}

export interface InventoryItemBreakdown {
  sku: string;
  size: string;
  availableStock: number;
  reservedStock: number;
  safetyStock: number;
}

export interface AdminProductDetail extends AdminProductListItem {
  tagline: string | null;
  description: string;
  details: string[];
  fabricDetails: string | null;
  washCare: string | null;
  origin: string | null;
  galleryImages: string[];
  gstRate: number;
  hsnCode?: string;
  gstDescription?: string;
  uqc?: string;
  cessRate?: number;
  weightGrams?: number;
  customCategory?: string;
  inventoryBreakdown: InventoryItemBreakdown[];
}

export interface AdminProductFormData {
  name: string;
  slug: string;
  sku: string;
  tagline?: string;
  description: string;
  details: string[];
  fabric?: string;
  fabricDetails?: string;
  washCare?: string;
  origin?: string;
  categorySlug: string;
  varietySlug?: string;
  varietyName?: string;
  customCategory?: string;
  collectionSlug?: string;
  collectionSlugs?: string[];
  tags?: string[];
  isNew?: boolean;
  weightGrams?: number;
  basePrice: number;
  originalPrice?: number | null;
  gstRate?: number;
  hsnCode?: string;
  gstDescription?: string;
  uqc?: string;
  cessRate?: number;
  primaryImage: string;
  galleryImages: string[];
  colors: Array<{ name: string; hex: string; sku?: string; sizes?: string[]; images?: string[]; inStock?: boolean }>;
  sizes: string[];
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  isFeatured: boolean;
  isTrending: boolean;
  variants: Array<{
    size: string;
    availableStock: number;
    safetyStock: number;
  }>;
}

export interface AdminVarietyItem {
  id: string;
  slug: string;
  categorySlug: string;
  name: string;
  primaryFabric: string;
  recommendedPrice: number;
  description: string | null;
  isActive: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdminVarietyFormData {
  slug: string;
  categorySlug: string;
  name: string;
  primaryFabric: string;
  recommendedPrice: number;
  description?: string;
  isActive: boolean;
  sortOrder?: number;
}

export interface ProductQueryFilters {
  search?: string;
  category?: string;
  status?: string;
  stockStatus?: string;
  page?: number;
  pageSize?: number;
}

export interface ProductQueryResult {
  products: AdminProductListItem[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface CategoryOption {
  id: string;
  slug: string;
  name: string;
  gstRate: number;
  isActive: boolean;
  itemCount: number;
}

export interface CollectionOption {
  id: string;
  slug: string;
  title: string;
  isActive: boolean;
}

// ------------------------------------------------------------------------------
// Product Queries
// ------------------------------------------------------------------------------

/**
 * Fetch paginated products for the admin data table with search and filtering
 */
export async function fetchAdminProducts(filters: ProductQueryFilters = {}): Promise<ProductQueryResult> {
  const supabase = getClient();
  const page = Math.max(1, filters.page || 1);
  const pageSize = Math.min(100, Math.max(1, filters.pageSize || 15));
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = supabase
    .from('products')
    .select(
      `
      id,
      slug,
      sku,
      name,
      category_slug,
      collection_slug,
      base_price,
      original_price,
      primary_image,
      stock_status,
      total_stock,
      status,
      is_featured,
      is_trending,
      is_archived,
      sizes,
      colors,
      created_at,
      updated_at
      `,
      { count: 'exact' }
    );

  if (filters.search && filters.search.trim() !== '') {
    const tokens = tokenizeSearchTerms(filters.search);
    const textFields = [
      'name',
      'sku',
      'slug',
      'description',
      'category_slug',
      'collection_slug',
      'status',
      'stock_status',
    ];
    for (const token of tokens) {
      if (isUuid(token)) {
        query = query.or(`id.eq.${token},${buildPostgrestOrClause(textFields, token)}`);
      } else if (/^\d+(\.\d+)?$/.test(token)) {
        query = query.or(
          `base_price.eq.${token},total_stock.eq.${Math.floor(Number(token))},${buildPostgrestOrClause(textFields, token)}`
        );
      } else {
        const clause = buildPostgrestOrClause(textFields, token);
        if (clause) query = query.or(clause);
      }
    }
  }

  if (filters.category && filters.category !== 'ALL') {
    query = query.eq('category_slug', filters.category);
  }

  if (filters.status && filters.status !== 'ALL') {
    query = query.eq('status', filters.status);
  }

  if (filters.stockStatus && filters.stockStatus !== 'ALL') {
    query = query.eq('stock_status', filters.stockStatus);
  }

  query = query
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .range(from, to);

  const { data, count, error } = await query;

  if (error) {
    console.error('[AdminCatalogService] fetchAdminProducts error:', error);
    throw new Error(`Failed to fetch products: ${error.message}`);
  }

  const rawProducts = (data || []) as unknown as DbProductRow[];
  const pagination = normalizePagination(page, pageSize, count || 0, 100);
  const totalCount = pagination.totalCount;
  const totalPages = pagination.totalPages;

  const products: AdminProductListItem[] = rawProducts.map((p) => ({
    id: p.id,
    slug: p.slug,
    sku: p.sku,
    name: p.name,
    categorySlug: p.category_slug,
    collectionSlug: p.collection_slug,
    basePrice: Number(p.base_price) || 0,
    originalPrice: p.original_price != null ? Number(p.original_price) : null,
    primaryImage: p.primary_image || '',
    stockStatus: p.stock_status,
    totalStock: Number(p.total_stock) || 0,
    status: p.status,
    isFeatured: Boolean(p.is_featured),
    isTrending: Boolean(p.is_trending),
    isArchived: Boolean(p.is_archived),
    sizes: Array.isArray(p.sizes) ? p.sizes : [],
    colors: Array.isArray(p.colors) ? p.colors : [],
    createdAt: p.created_at,
    updatedAt: p.updated_at,
  }));

  return {
    products,
    totalCount,
    page,
    pageSize,
    totalPages,
  };
}

/**
 * Fetch a single product by UUID or slug with complete inventory breakdown
 */
export async function fetchAdminProductById(idOrSlug: string): Promise<AdminProductDetail | null> {
  const supabase = getClient();
  const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idOrSlug);

  let query = supabase.from('products').select('*');
  if (isUUID) {
    query = query.eq('id', idOrSlug);
  } else {
    query = query.eq('slug', idOrSlug);
  }

  const { data: rawProduct, error: productError } = await query.maybeSingle();

  if (productError) {
    console.error('[AdminCatalogService] fetchAdminProductById error:', productError);
    throw new Error(`Failed to load product: ${productError.message}`);
  }

  if (!rawProduct) return null;

  const product = rawProduct as unknown as DbProductRow;

  // Fetch associated size inventory
  const { data: rawInventory, error: inventoryError } = await supabase
    .from('inventory')
    .select('sku, size, available_stock, reserved_stock, safety_stock')
    .eq('product_id', product.id);

  if (inventoryError) {
    console.warn('[AdminCatalogService] inventory fetch warning:', inventoryError);
  }

  const inventoryData = (rawInventory || []) as unknown as DbInventoryRow[];

  const inventoryBreakdown: InventoryItemBreakdown[] = inventoryData.map((inv) => ({
    sku: inv.sku,
    size: inv.size,
    availableStock: Number(inv.available_stock) || 0,
    reservedStock: Number(inv.reserved_stock) || 0,
    safetyStock: Number(inv.safety_stock) || 0,
  }));

  const detailsArray = Array.isArray(product.details) ? product.details : [];
  let parsedGstRate = 12;
  let parsedCustomCategory: string | undefined = undefined;
  for (const d of detailsArray) {
    if (typeof d === 'string') {
      const gstMatch = d.match(/gst_rate:(\d+)/i) || d.match(/GST:\s*(\d+)%/i);
      if (gstMatch) {
        parsedGstRate = parseInt(gstMatch[1], 10);
      }
      if (d.startsWith('category_custom:')) {
        parsedCustomCategory = d.replace(/^category_custom:\s*/i, '').trim();
      }
    }
  }

  return {
    id: product.id,
    slug: product.slug,
    sku: product.sku,
    name: product.name,
    tagline: product.tagline || null,
    description: product.description || '',
    details: detailsArray.filter((d: string) => !d.startsWith('gst_rate:') && !d.startsWith('category_custom:')),
    fabricDetails: product.fabric_details || null,
    fabric: product.fabric || product.fabric_details || null,
    washCare: product.wash_care || null,
    origin: product.origin || 'Handcrafted in India',
    categorySlug: product.category_slug,
    varietySlug: product.variety_slug || null,
    varietyName: product.variety_name || null,
    customCategory: parsedCustomCategory,
    collectionSlug: product.collection_slug,
    collectionSlugs: Array.isArray(product.collection_slugs)
      ? product.collection_slugs
      : product.collection_slug
        ? [product.collection_slug]
        : [],
    tags: Array.isArray(product.tags) ? product.tags : [],
    isNew: Boolean(product.is_new),
    weightGrams: Number(product.weight_grams ?? 500),
    basePrice: Number(product.base_price) || 0,
    originalPrice: product.original_price != null ? Number(product.original_price) : null,
    gstRate: product.gst_rate != null ? Number(product.gst_rate) : parsedGstRate,
    hsnCode: typeof product.hsn_code === 'string' ? product.hsn_code.trim() : '',
    gstDescription: typeof product.gst_description === 'string' ? product.gst_description.trim() : '',
    uqc: typeof product.uqc === 'string' && product.uqc.trim() ? product.uqc.trim().toUpperCase() : 'PCS',
    cessRate: product.cess_rate != null ? Number(product.cess_rate) : 0,
    primaryImage: product.primary_image || '',
    galleryImages: Array.isArray(product.gallery_images) ? product.gallery_images : [],
    stockStatus: product.stock_status,
    totalStock: Number(product.total_stock) || 0,
    status: product.status,
    isFeatured: Boolean(product.is_featured),
    isTrending: Boolean(product.is_trending),
    isArchived: Boolean(product.is_archived),
    sizes: Array.isArray(product.sizes) ? product.sizes : [],
    colors: Array.isArray(product.colors) ? product.colors : [],
    createdAt: product.created_at,
    updatedAt: product.updated_at,
    inventoryBreakdown,
  };
}

// ------------------------------------------------------------------------------
// Product Mutations
// ------------------------------------------------------------------------------

/**
 * Create a new luxury garment product and allocate size inventory records
 */
export async function createAdminProduct(formData: AdminProductFormData): Promise<{ id: string; slug: string }> {
  const supabase = getClient();

  const totalStock = formData.variants.reduce((sum, v) => sum + (Number(v.availableStock) || 0), 0);
  const stockStatus =
    totalStock <= 0 ? 'OUT_OF_STOCK' : totalStock < 10 ? 'LOW_STOCK' : 'IN_STOCK';

  if (formData.categorySlug === 'others') {
    await ensureOthersCategoryExists(supabase);
  }

  const detailsList = (formData.details || []).filter(
    (d) => d.trim().length > 0 && !d.startsWith('gst_rate:') && !d.startsWith('category_custom:')
  );
  if (typeof formData.gstRate === 'number' && !isNaN(formData.gstRate)) {
    detailsList.push(`gst_rate:${formData.gstRate}`);
  }
  if (formData.categorySlug === 'others' && formData.customCategory?.trim()) {
    detailsList.push(`category_custom:${formData.customCategory.trim()}`);
  }

  const normalizedCollectionSlugs = Array.from(
    new Set(
      [
        ...(formData.collectionSlugs || []),
        ...(formData.collectionSlug ? [formData.collectionSlug] : []),
      ]
        .map((s) => s.trim())
        .filter(Boolean)
    )
  );
  const normalizedTags = Array.from(
    new Set((formData.tags || []).map((t) => t.toLowerCase().trim()).filter(Boolean))
  );

  const productPayload = {
    name: formData.name.trim(),
    slug: formData.slug.trim().toLowerCase(),
    sku: formData.sku.trim().toUpperCase(),
    tagline: formData.tagline?.trim() || null,
    description: formData.description.trim(),
    details: detailsList,
    fabric: formData.fabric?.trim() || formData.fabricDetails?.trim() || null,
    fabric_details: formData.fabricDetails?.trim() || formData.fabric?.trim() || null,
    wash_care: formData.washCare?.trim() || null,
    origin: formData.origin?.trim() || 'Handcrafted in India',
    category_slug: formData.categorySlug || null,
    variety_slug: formData.varietySlug?.trim() || null,
    variety_name: formData.varietyName?.trim() || null,
    collection_slug: normalizedCollectionSlugs[0] || formData.collectionSlug || null,
    collection_slugs: normalizedCollectionSlugs,
    tags: normalizedTags,
    is_new: Boolean(formData.isNew) || normalizedTags.includes('new-arrivals'),
    gst_rate: typeof formData.gstRate === 'number' && !isNaN(formData.gstRate) ? formData.gstRate : 12,
    hsn_code: formData.hsnCode?.trim() ? formData.hsnCode.trim() : null,
    gst_description: formData.gstDescription?.trim() ? formData.gstDescription.trim() : null,
    uqc: formData.uqc?.trim() ? formData.uqc.trim().toUpperCase() : 'PCS',
    cess_rate: typeof formData.cessRate === 'number' && !isNaN(formData.cessRate) ? Math.max(0, Math.min(100, formData.cessRate)) : 0,
    weight_grams: Math.max(50, Number(formData.weightGrams) || 500),
    base_price: Number(formData.basePrice),
    original_price: formData.originalPrice != null && Number(formData.originalPrice) > 0 ? Number(formData.originalPrice) : null,
    primary_image: formData.primaryImage.trim(),
    gallery_images: formData.galleryImages.filter((img) => img.trim().length > 0),
    colors: formData.colors,
    sizes: formData.sizes,
    stock_status: stockStatus,
    total_stock: totalStock,
    status: formData.status,
    is_featured: formData.isFeatured,
    is_trending: formData.isTrending,
    is_archived: formData.status === 'ARCHIVED',
  };

  const { data: newProduct, error: insertError } = await supabase
    .from('products')
    .insert([productPayload])
    .select('id, slug, sku')
    .single();

  if (insertError) {
    console.error('[AdminCatalogService] createAdminProduct error:', insertError);
    throw new Error(`Failed to create product: ${insertError.message}`);
  }

  // Insert inventory records for each size variant
  if (formData.variants && formData.variants.length > 0) {
    const inventoryRows = formData.variants.map((v) => ({
      sku: newProduct.sku,
      product_id: newProduct.id,
      size: v.size,
      available_stock: Number(v.availableStock) || 0,
      reserved_stock: 0,
      safety_stock: Number(v.safetyStock) || 0,
    }));

    const { error: invError } = await supabase.from('inventory').upsert(inventoryRows, {
      onConflict: 'sku,size',
    });

    if (invError) {
      console.warn('[AdminCatalogService] inventory allocation warning:', invError);
    }
  }

  // Audit log
  await writeAuditLog(
    supabase,
    'PRODUCT_CREATE',
    'PRODUCT',
    newProduct.id,
    { name: formData.name, sku: formData.sku, totalStock }
  );

  return { id: newProduct.id, slug: newProduct.slug };
}

/**
 * Update an existing product and synchronize its inventory breakdown
 */
export async function updateAdminProduct(
  id: string,
  formData: AdminProductFormData
): Promise<{ id: string; slug: string }> {
  const supabase = getClient();

  const totalStock = formData.variants.reduce((sum, v) => sum + (Number(v.availableStock) || 0), 0);
  const stockStatus =
    totalStock <= 0 ? 'OUT_OF_STOCK' : totalStock < 10 ? 'LOW_STOCK' : 'IN_STOCK';

  if (formData.categorySlug === 'others') {
    await ensureOthersCategoryExists(supabase);
  }

  const detailsList = (formData.details || []).filter(
    (d) => d.trim().length > 0 && !d.startsWith('gst_rate:') && !d.startsWith('category_custom:')
  );
  if (typeof formData.gstRate === 'number' && !isNaN(formData.gstRate)) {
    detailsList.push(`gst_rate:${formData.gstRate}`);
  }
  if (formData.categorySlug === 'others' && formData.customCategory?.trim()) {
    detailsList.push(`category_custom:${formData.customCategory.trim()}`);
  }

  const normalizedCollectionSlugs = Array.from(
    new Set(
      [
        ...(formData.collectionSlugs || []),
        ...(formData.collectionSlug ? [formData.collectionSlug] : []),
      ]
        .map((s) => s.trim())
        .filter(Boolean)
    )
  );
  const normalizedTags = Array.from(
    new Set((formData.tags || []).map((t) => t.toLowerCase().trim()).filter(Boolean))
  );

  const updatePayload = {
    name: formData.name.trim(),
    slug: formData.slug.trim().toLowerCase(),
    sku: formData.sku.trim().toUpperCase(),
    tagline: formData.tagline?.trim() || null,
    description: formData.description.trim(),
    details: detailsList,
    fabric: formData.fabric?.trim() || formData.fabricDetails?.trim() || null,
    fabric_details: formData.fabricDetails?.trim() || formData.fabric?.trim() || null,
    wash_care: formData.washCare?.trim() || null,
    origin: formData.origin?.trim() || 'Handcrafted in India',
    category_slug: formData.categorySlug || null,
    variety_slug: formData.varietySlug?.trim() || null,
    variety_name: formData.varietyName?.trim() || null,
    collection_slug: normalizedCollectionSlugs[0] || formData.collectionSlug || null,
    collection_slugs: normalizedCollectionSlugs,
    tags: normalizedTags,
    is_new: Boolean(formData.isNew) || normalizedTags.includes('new-arrivals'),
    gst_rate: typeof formData.gstRate === 'number' && !isNaN(formData.gstRate) ? formData.gstRate : 12,
    hsn_code: formData.hsnCode?.trim() ? formData.hsnCode.trim() : null,
    gst_description: formData.gstDescription?.trim() ? formData.gstDescription.trim() : null,
    uqc: formData.uqc?.trim() ? formData.uqc.trim().toUpperCase() : 'PCS',
    cess_rate: typeof formData.cessRate === 'number' && !isNaN(formData.cessRate) ? Math.max(0, Math.min(100, formData.cessRate)) : 0,
    weight_grams: Math.max(50, Number(formData.weightGrams) || 500),
    base_price: Number(formData.basePrice),
    original_price: formData.originalPrice != null && Number(formData.originalPrice) > 0 ? Number(formData.originalPrice) : null,
    primary_image: formData.primaryImage.trim(),
    gallery_images: formData.galleryImages.filter((img) => img.trim().length > 0),
    colors: formData.colors,
    sizes: formData.sizes,
    stock_status: stockStatus,
    total_stock: totalStock,
    status: formData.status,
    is_featured: formData.isFeatured,
    is_trending: formData.isTrending,
    is_archived: formData.status === 'ARCHIVED',
    updated_at: new Date().toISOString(),
  };

  const { error: updateError } = await supabase
    .from('products')
    .update(updatePayload)
    .eq('id', id);

  if (updateError) {
    console.error('[AdminCatalogService] updateAdminProduct error:', updateError);
    throw new Error(`Failed to update product: ${updateError.message}`);
  }

  // Synchronize size variant inventory
  if (formData.variants && formData.variants.length > 0) {
    const inventoryRows = formData.variants.map((v) => ({
      sku: formData.sku.trim().toUpperCase(),
      product_id: id,
      size: v.size,
      available_stock: Number(v.availableStock) || 0,
      safety_stock: Number(v.safetyStock) || 0,
    }));

    const { error: invError } = await supabase.from('inventory').upsert(inventoryRows, {
      onConflict: 'sku,size',
    });

    if (invError) {
      console.warn('[AdminCatalogService] inventory sync warning:', invError);
    }
  }

  // Audit log
  await writeAuditLog(
    supabase,
    'PRODUCT_UPDATE',
    'PRODUCT',
    id,
    { name: formData.name, sku: formData.sku, totalStock }
  );

  return { id, slug: formData.slug };
}

/**
 * Archive or hard-delete a product
 */
export async function deleteAdminProduct(id: string, hardDelete = false): Promise<void> {
  const supabase = getClient();

  if (hardDelete) {
    const { error } = await supabase.from('products').delete().eq('id', id);
    if (error) {
      console.error('[AdminCatalogService] deleteAdminProduct hard delete error:', error);
      throw new Error(`Failed to permanently delete product: ${error.message}`);
    }
  } else {
    const { error } = await supabase
      .from('products')
      .update({
        status: 'ARCHIVED',
        is_archived: true,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id);

    if (error) {
      console.error('[AdminCatalogService] deleteAdminProduct soft archive error:', error);
      throw new Error(`Failed to archive product: ${error.message}`);
    }
  }

  // Audit log
  await writeAuditLog(
    supabase,
    hardDelete ? 'PRODUCT_DELETE_HARD' : 'PRODUCT_ARCHIVE',
    'PRODUCT',
    id,
    { hardDelete }
  );
}

// ------------------------------------------------------------------------------
// Media Storage Upload
// ------------------------------------------------------------------------------

/**
 * Upload an image file directly to the Supabase product-media Storage bucket
 */
export async function uploadProductMedia(file: File): Promise<string> {
  const supabase = getClient();

  const allowedMimeTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];
  if (!allowedMimeTypes.includes(file.type)) {
    throw new Error('Invalid image format. Allowed formats: JPEG, PNG, WebP, AVIF');
  }

  const maxSize = 10 * 1024 * 1024; // 10MB limit
  if (file.size > maxSize) {
    throw new Error('File size exceeds the 10MB limit.');
  }

  const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
  const fileName = `products/${Date.now()}_${crypto.randomUUID().slice(0, 8)}.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from('product-media')
    .upload(fileName, file, {
      cacheControl: '31536000',
      upsert: false,
    });

  if (uploadError) {
    console.error('[AdminCatalogService] uploadProductMedia error:', uploadError);
    throw new Error(`Storage upload failed: ${uploadError.message}`);
  }

  const { data: urlData } = supabase.storage
    .from('product-media')
    .getPublicUrl(fileName);

  if (!urlData?.publicUrl) {
    throw new Error('Failed to resolve public image URL.');
  }

  return urlData.publicUrl;
}

export async function fetchAdminVarieties(filters: {
  search?: string;
  categorySlug?: string;
} = {}): Promise<AdminVarietyItem[]> {
  const supabase = getClient();
  let query = supabase
    .from('varieties')
    .select('*')
    .order('sort_order', { ascending: true });

  if (filters.categorySlug && filters.categorySlug !== 'ALL') {
    query = query.eq('category_slug', filters.categorySlug);
  }
  if (filters.search && filters.search.trim()) {
    const term = filters.search.trim();
    query = query.or(`name.ilike.%${term}%,primary_fabric.ilike.%${term}%,slug.ilike.%${term}%`);
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(`Failed to fetch varieties: ${error.message}`);
  }

  return (data || []).map((row) => ({
    id: String(row.id),
    slug: String(row.slug),
    categorySlug: String(row.category_slug),
    name: String(row.name),
    primaryFabric: String(row.primary_fabric || ''),
    recommendedPrice: Number(row.recommended_price ?? 0),
    description: typeof row.description === 'string' ? row.description : null,
    isActive: Boolean(row.is_active ?? true),
    sortOrder: Number(row.sort_order ?? 0),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  }));
}

export async function fetchVarietiesForSelect(): Promise<AdminVarietyItem[]> {
  const varieties = await fetchAdminVarieties();
  return varieties.filter((v) => v.isActive);
}

export async function createAdminVariety(
  formData: AdminVarietyFormData
): Promise<{ id: string; slug: string }> {
  const supabase = getClient();
  const payload = {
    slug: formData.slug.trim().toLowerCase(),
    category_slug: formData.categorySlug.trim().toLowerCase(),
    name: formData.name.trim(),
    primary_fabric: formData.primaryFabric.trim(),
    recommended_price: Number(formData.recommendedPrice) || 0,
    description: formData.description?.trim() || null,
    is_active: formData.isActive,
    sort_order: Number(formData.sortOrder ?? 10),
  };

  const { data, error } = await supabase
    .from('varieties')
    .insert([payload])
    .select('id, slug')
    .single();

  if (error || !data) {
    throw new Error(`Failed to create variety: ${error?.message || 'Unknown error'}`);
  }
  return { id: String(data.id), slug: String(data.slug) };
}

export async function updateAdminVariety(
  id: string,
  formData: Partial<AdminVarietyFormData>
): Promise<void> {
  const supabase = getClient();
  const payload: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };
  if (formData.name !== undefined) payload.name = formData.name.trim();
  if (formData.categorySlug !== undefined) payload.category_slug = formData.categorySlug.trim().toLowerCase();
  if (formData.primaryFabric !== undefined) payload.primary_fabric = formData.primaryFabric.trim();
  if (formData.recommendedPrice !== undefined) payload.recommended_price = Number(formData.recommendedPrice) || 0;
  if (formData.description !== undefined) payload.description = formData.description?.trim() || null;
  if (formData.isActive !== undefined) payload.is_active = formData.isActive;
  if (formData.sortOrder !== undefined) payload.sort_order = Number(formData.sortOrder) || 0;

  const { error } = await supabase.from('varieties').update(payload).eq('id', id);
  if (error) {
    throw new Error(`Failed to update variety: ${error.message}`);
  }
}

export async function deleteAdminVariety(id: string): Promise<void> {
  const supabase = getClient();
  const { error } = await supabase
    .from('varieties')
    .update({ is_active: false, updated_at: new Date().toISOString() })
    .eq('id', id);
  if (error) {
    throw new Error(`Failed to deactivate variety: ${error.message}`);
  }
}

// ------------------------------------------------------------------------------
// Lookup Options for Select Dropdowns
// ------------------------------------------------------------------------------

/**
 * Guarantees that the 'others' category exists in Supabase PostgreSQL to uphold foreign key integrity
 */
export async function ensureOthersCategoryExists(client?: any): Promise<void> {
  const supabase = client || getClient();
  try {
    const { data: existing } = await supabase
      .from('categories')
      .select('id, slug')
      .eq('slug', 'others')
      .maybeSingle();

    if (!existing) {
      await supabase.from('categories').insert([
        {
          name: 'Others',
          slug: 'others',
          description: 'Speciality, artisanal, and miscellaneous garment classifications',
          is_active: true,
          sort_order: 99,
        },
      ]);
    }
  } catch (err) {
    console.warn('[AdminCatalogService] ensureOthersCategoryExists note:', err);
  }
}

export async function fetchCategoriesForSelect(): Promise<CategoryOption[]> {
  const supabase = getClient();

  const { data, error } = await supabase
    .from('categories')
    .select('id, slug, name, is_active, item_count')
    .order('sort_order', { ascending: true });

  if (error) {
    console.error('[AdminCatalogService] fetchCategoriesForSelect error:', error);
    return [
      {
        id: 'others',
        slug: 'others',
        name: 'Others',
        gstRate: 12,
        isActive: true,
        itemCount: 0,
      },
    ];
  }

  const raw = (data || []) as unknown as DbCategoryRow[];
  const list: CategoryOption[] = raw.map((cat) => ({
    id: cat.id,
    slug: cat.slug,
    name: cat.name,
    gstRate: 12,
    isActive: Boolean(cat.is_active),
    itemCount: Number(cat.item_count) || 0,
  }));

  // Ensure "Others" option is always available for catalog categorization
  if (!list.some((c) => c.slug === 'others')) {
    list.push({
      id: 'others',
      slug: 'others',
      name: 'Others',
      gstRate: 12,
      isActive: true,
      itemCount: 0,
    });
  }

  return list;
}

export async function fetchCollectionsForSelect(): Promise<CollectionOption[]> {
  const supabase = getClient();

  const { data, error } = await supabase
    .from('collections')
    .select('id, slug, title, is_active')
    .order('created_at', { ascending: false });

  if (error) {
    console.error('[AdminCatalogService] fetchCollectionsForSelect error:', error);
    return [];
  }

  const raw = (data || []) as unknown as DbCollectionRow[];
  return raw.map((col) => ({
    id: col.id,
    slug: col.slug,
    title: col.title,
    isActive: Boolean(col.is_active),
  }));
}

// ------------------------------------------------------------------------------
// Category CRUD Services
// ------------------------------------------------------------------------------

export interface AdminCategoryItem {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  image: string | null;
  itemCount: number;
  isActive: boolean;
  sortOrder: number;
  gstRate: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdminCategoryDetail extends AdminCategoryItem {
  products: Array<{
    id: string;
    slug: string;
    sku: string;
    name: string;
    basePrice: number;
    primaryImage: string;
    stockStatus: string;
    status: string;
    totalStock: number;
  }>;
}

export interface AdminCategoryFormData {
  name: string;
  slug: string;
  description?: string;
  image?: string;
  gstRate?: number;
  isActive: boolean;
  sortOrder: number;
}

export async function fetchAdminCategories(filters: { search?: string; status?: string } = {}): Promise<AdminCategoryItem[]> {
  const supabase = getClient();
  let query = supabase.from('categories').select('*').order('sort_order', { ascending: true });

  if (filters.search && filters.search.trim() !== '') {
    const term = filters.search.trim();
    query = query.or(`name.ilike.%${term}%,slug.ilike.%${term}%`);
  }

  if (filters.status && filters.status !== 'ALL') {
    query = query.eq('is_active', filters.status === 'ACTIVE');
  }

  const { data, error } = await query;
  if (error) {
    console.error('[AdminCatalogService] fetchAdminCategories error:', error);
    throw new Error(`Failed to load categories: ${error.message}`);
  }

  const raw = (data || []) as unknown as Array<{
    id: string;
    slug: string;
    name: string;
    description: string | null;
    image: string | null;
    item_count: number;
    is_active: boolean;
    sort_order: number;
    gst_rate: number | string;
    created_at: string;
    updated_at: string;
  }>;

  return raw.map((c) => ({
    id: c.id,
    slug: c.slug,
    name: c.name,
    description: c.description,
    image: c.image,
    itemCount: Number(c.item_count) || 0,
    isActive: Boolean(c.is_active),
    sortOrder: Number(c.sort_order) || 0,
    gstRate: Number(c.gst_rate) || 12,
    createdAt: c.created_at,
    updatedAt: c.updated_at,
  }));
}

export async function fetchAdminCategoryById(idOrSlug: string): Promise<AdminCategoryDetail | null> {
  const supabase = getClient();
  const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idOrSlug);

  let query = supabase.from('categories').select('*');
  if (isUUID) {
    query = query.eq('id', idOrSlug);
  } else {
    query = query.eq('slug', idOrSlug);
  }

  const { data: cat, error } = await query.maybeSingle();
  if (error) {
    console.error('[AdminCatalogService] fetchAdminCategoryById error:', error);
    throw new Error(`Failed to load category: ${error.message}`);
  }
  if (!cat) return null;

  // Load products assigned to this category
  const { data: rawProds } = await supabase
    .from('products')
    .select('id, slug, sku, name, base_price, primary_image, stock_status, status, total_stock')
    .eq('category_slug', cat.slug)
    .order('created_at', { ascending: false });

  interface RawProdItem {
    id: string;
    slug: string;
    sku: string;
    name: string;
    base_price: number | string;
    primary_image: string | null;
    stock_status: string;
    status: string;
    total_stock: number;
  }

  const productsList = ((rawProds || []) as unknown as RawProdItem[]).map((p) => ({
    id: p.id,
    slug: p.slug,
    sku: p.sku,
    name: p.name,
    basePrice: Number(p.base_price) || 0,
    primaryImage: p.primary_image || '',
    stockStatus: p.stock_status,
    status: p.status,
    totalStock: Number(p.total_stock) || 0,
  }));

  return {
    id: cat.id,
    slug: cat.slug,
    name: cat.name,
    description: cat.description || null,
    image: cat.image || null,
    itemCount: productsList.length,
    isActive: Boolean(cat.is_active),
    sortOrder: Number(cat.sort_order) || 0,
    gstRate: Number(cat.gst_rate) || 12,
    createdAt: cat.created_at,
    updatedAt: cat.updated_at,
    products: productsList,
  };
}

export async function createAdminCategory(formData: AdminCategoryFormData): Promise<{ id: string; slug: string }> {
  const supabase = getClient();

  const payload = {
    name: formData.name.trim(),
    slug: formData.slug.trim().toLowerCase(),
    description: formData.description?.trim() || null,
    image: formData.image?.trim() || null,
    is_active: formData.isActive,
    sort_order: Number(formData.sortOrder) || 0,
  };

  const { data, error } = await supabase
    .from('categories')
    .insert([payload])
    .select('id, slug')
    .single();

  if (error) {
    console.error('[AdminCatalogService] createAdminCategory error:', error);
    throw new Error(`Failed to create category: ${error.message}`);
  }

  // Audit log
  await writeAuditLog(
    supabase,
    'CATEGORY_CREATE',
    'CATEGORY',
    data.id,
    { name: formData.name, slug: formData.slug }
  );

  return { id: data.id, slug: data.slug };
}

export async function updateAdminCategory(id: string, formData: AdminCategoryFormData): Promise<{ id: string; slug: string }> {
  const supabase = getClient();

  const payload = {
    name: formData.name.trim(),
    slug: formData.slug.trim().toLowerCase(),
    description: formData.description?.trim() || null,
    image: formData.image?.trim() || null,
    is_active: formData.isActive,
    sort_order: Number(formData.sortOrder) || 0,
    updated_at: new Date().toISOString(),
  };

  const { error } = await supabase.from('categories').update(payload).eq('id', id);
  if (error) {
    console.error('[AdminCatalogService] updateAdminCategory error:', error);
    throw new Error(`Failed to update category: ${error.message}`);
  }

  return { id, slug: formData.slug };
}

export async function deleteAdminCategory(id: string, hardDelete = false): Promise<void> {
  const supabase = getClient();

  if (hardDelete) {
    const { error } = await supabase.from('categories').delete().eq('id', id);
    if (error) {
      console.error('[AdminCatalogService] deleteAdminCategory hard delete error:', error);
      throw new Error(`Failed to delete category: ${error.message}`);
    }
  } else {
    const { error } = await supabase
      .from('categories')
      .update({ is_active: false, updated_at: new Date().toISOString() })
      .eq('id', id);
    if (error) {
      console.error('[AdminCatalogService] deleteAdminCategory deactivate error:', error);
      throw new Error(`Failed to deactivate category: ${error.message}`);
    }
  }
}

// ------------------------------------------------------------------------------
// Collection CRUD Services
// ------------------------------------------------------------------------------

export interface AdminCollectionItem {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  description: string | null;
  heroImage: string | null;
  accentTag: string | null;
  isActive: boolean;
  productCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdminCollectionDetail extends AdminCollectionItem {
  products: Array<{
    id: string;
    slug: string;
    sku: string;
    name: string;
    basePrice: number;
    primaryImage: string;
    stockStatus: string;
    status: string;
    totalStock: number;
  }>;
}

export interface AdminCollectionFormData {
  title: string;
  slug: string;
  subtitle?: string;
  description?: string;
  heroImage?: string;
  accentTag?: string;
  isActive: boolean;
}

export async function fetchAdminCollections(filters: { search?: string; status?: string } = {}): Promise<AdminCollectionItem[]> {
  const supabase = getClient();
  let query = supabase.from('collections').select('*').order('created_at', { ascending: false });

  if (filters.search && filters.search.trim() !== '') {
    const term = filters.search.trim().replace(/,/g, ' ');
    query = query.or(
      `title.ilike.%${term}%,slug.ilike.%${term}%,subtitle.ilike.%${term}%,description.ilike.%${term}%,accent_tag.ilike.%${term}%`
    );
  }

  if (filters.status && filters.status !== 'ALL') {
    query = query.eq('is_active', filters.status === 'ACTIVE');
  }

  const [{ data, error }, { data: prodRefs }] = await Promise.all([
    query,
    supabase.from('products').select('id, collection_slug, collection_slugs').eq('is_archived', false),
  ]);

  if (error) {
    console.error('[AdminCatalogService] fetchAdminCollections error:', error);
    throw new Error(`Failed to load collections: ${error.message}`);
  }

  const counts = new Map<string, number>();
  for (const prod of prodRefs || []) {
    const slugs = new Set<string>();
    if (typeof prod.collection_slug === 'string' && prod.collection_slug.trim()) {
      slugs.add(prod.collection_slug.trim());
    }
    if (Array.isArray(prod.collection_slugs)) {
      for (const s of prod.collection_slugs) {
        if (typeof s === 'string' && s.trim()) slugs.add(s.trim());
      }
    }
    for (const s of slugs) {
      counts.set(s, (counts.get(s) ?? 0) + 1);
    }
  }

  const raw = (data || []) as unknown as Array<{
    id: string;
    slug: string;
    title: string;
    subtitle: string | null;
    description: string | null;
    hero_image: string | null;
    accent_tag: string | null;
    is_active: boolean;
    created_at: string;
    updated_at: string;
  }>;

  return raw.map((c) => ({
    id: c.id,
    slug: c.slug,
    title: c.title,
    subtitle: c.subtitle,
    description: c.description,
    heroImage: c.hero_image,
    accentTag: c.accent_tag,
    isActive: Boolean(c.is_active),
    productCount: counts.get(c.slug) ?? 0,
    createdAt: c.created_at,
    updatedAt: c.updated_at,
  }));
}

export async function fetchAdminCollectionById(idOrSlug: string): Promise<AdminCollectionDetail | null> {
  const supabase = getClient();
  const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idOrSlug);

  let query = supabase.from('collections').select('*');
  if (isUUID) {
    query = query.eq('id', idOrSlug);
  } else {
    query = query.eq('slug', idOrSlug);
  }

  const { data: col, error } = await query.maybeSingle();
  if (error) {
    console.error('[AdminCatalogService] fetchAdminCollectionById error:', error);
    throw new Error(`Failed to load collection: ${error.message}`);
  }
  if (!col) return null;

  // Load products assigned to this collection
  const { data: rawProds } = await supabase
    .from('products')
    .select('id, slug, sku, name, base_price, primary_image, stock_status, status, total_stock')
    .eq('collection_slug', col.slug)
    .order('created_at', { ascending: false });

  interface RawColProdItem {
    id: string;
    slug: string;
    sku: string;
    name: string;
    base_price: number | string;
    primary_image: string | null;
    stock_status: string;
    status: string;
    total_stock: number;
  }

  const productsList = ((rawProds || []) as unknown as RawColProdItem[]).map((p) => ({
    id: p.id,
    slug: p.slug,
    sku: p.sku,
    name: p.name,
    basePrice: Number(p.base_price) || 0,
    primaryImage: p.primary_image || '',
    stockStatus: p.stock_status,
    status: p.status,
    totalStock: Number(p.total_stock) || 0,
  }));

  return {
    id: col.id,
    slug: col.slug,
    title: col.title,
    subtitle: col.subtitle || null,
    description: col.description || null,
    heroImage: col.hero_image || null,
    accentTag: col.accent_tag || null,
    isActive: Boolean(col.is_active),
    productCount: productsList.length,
    createdAt: col.created_at,
    updatedAt: col.updated_at,
    products: productsList,
  };
}

export async function createAdminCollection(formData: AdminCollectionFormData): Promise<{ id: string; slug: string }> {
  const supabase = getClient();

  const payload = {
    title: formData.title.trim(),
    slug: formData.slug.trim().toLowerCase(),
    subtitle: formData.subtitle?.trim() || null,
    description: formData.description?.trim() || null,
    hero_image: formData.heroImage?.trim() || null,
    accent_tag: formData.accentTag?.trim() || null,
    is_active: formData.isActive,
  };

  const { data, error } = await supabase
    .from('collections')
    .insert([payload])
    .select('id, slug')
    .single();

  if (error) {
    console.error('[AdminCatalogService] createAdminCollection error:', error);
    throw new Error(`Failed to create collection: ${error.message}`);
  }

  return { id: data.id, slug: data.slug };
}

export async function updateAdminCollection(id: string, formData: AdminCollectionFormData): Promise<{ id: string; slug: string }> {
  const supabase = getClient();

  const payload = {
    title: formData.title.trim(),
    slug: formData.slug.trim().toLowerCase(),
    subtitle: formData.subtitle?.trim() || null,
    description: formData.description?.trim() || null,
    hero_image: formData.heroImage?.trim() || null,
    accent_tag: formData.accentTag?.trim() || null,
    is_active: formData.isActive,
    updated_at: new Date().toISOString(),
  };

  const { error } = await supabase.from('collections').update(payload).eq('id', id);
  if (error) {
    console.error('[AdminCatalogService] updateAdminCollection error:', error);
    throw new Error(`Failed to update collection: ${error.message}`);
  }

  return { id, slug: formData.slug };
}

export async function deleteAdminCollection(id: string, hardDelete = false): Promise<void> {
  const supabase = getClient();

  if (hardDelete) {
    const { error } = await supabase.from('collections').delete().eq('id', id);
    if (error) {
      console.error('[AdminCatalogService] deleteAdminCollection error:', error);
      throw new Error(`Failed to delete collection: ${error.message}`);
    }
  } else {
    const { error } = await supabase
      .from('collections')
      .update({ is_active: false, updated_at: new Date().toISOString() })
      .eq('id', id);
    if (error) {
      console.error('[AdminCatalogService] deleteAdminCollection deactivate error:', error);
      throw new Error(`Failed to deactivate collection: ${error.message}`);
    }
  }
}

export async function uploadBrandAsset(file: File): Promise<string> {
  const supabase = getClient();

  const allowedMimeTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/svg+xml'];
  if (!allowedMimeTypes.includes(file.type)) {
    throw new Error('Invalid image format. Allowed formats: JPEG, PNG, WebP, AVIF, SVG');
  }

  const maxSize = 10 * 1024 * 1024; // 10MB limit
  if (file.size > maxSize) {
    throw new Error('File size exceeds the 10MB limit.');
  }

  const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
  const fileName = `banners/${Date.now()}_${crypto.randomUUID().slice(0, 8)}.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from('brand-assets')
    .upload(fileName, file, {
      cacheControl: '31536000',
      upsert: false,
    });

  if (uploadError) {
    console.error('[AdminCatalogService] uploadBrandAsset error:', uploadError);
    throw new Error(`Storage upload failed: ${uploadError.message}`);
  }

  const { data: urlData } = supabase.storage
    .from('brand-assets')
    .getPublicUrl(fileName);

  if (!urlData?.publicUrl) {
    throw new Error('Failed to resolve public image URL.');
  }

  return urlData.publicUrl;
}
