// ==============================================================================
// ELAVIN FASHION HUB — Dynamic Admin-Managed Size Guide Service
// ==============================================================================

import { getSupabaseBrowserClient } from '@/lib/supabase/client';

export interface SizeGuideColumn {
  key: string;
  label: string;
}

export interface SizeGuideRow {
  size: string;
  inches: Record<string, string>;
  cm: Record<string, string>;
}

export interface SizeGuideRecord {
  id: string;
  slug: string;
  title: string;
  description: string;
  categorySlug: string | null;
  varietySlug: string | null;
  productId: string | null;
  columns: SizeGuideColumn[];
  rows: SizeGuideRow[];
  defaultUnit: 'inches' | 'cm';
  isPublished: boolean;
  updatedAt: string;
}

export interface UpsertSizeGuidePayload {
  id?: string;
  slug: string;
  title: string;
  description: string;
  categorySlug?: string | null;
  varietySlug?: string | null;
  productId?: string | null;
  columns: SizeGuideColumn[];
  rows: SizeGuideRow[];
  defaultUnit: 'inches' | 'cm';
  isPublished: boolean;
}

export const DEFAULT_SIZE_GUIDES: SizeGuideRecord[] = [
  {
    id: 'default-kurtis-guide',
    slug: 'kurtis-standard-guide',
    title: 'Kurtis Measurement Guide',
    description:
      'Garment-ready measurements for Elavin Fashion Hub Kurtis (Printed Straight, Chikankari, A-Line, Short, and Anarkali Kurtis).',
    categorySlug: 'kurtis',
    varietySlug: null,
    productId: null,
    columns: [
      { key: 'bust', label: 'Bust' },
      { key: 'waist', label: 'Waist' },
      { key: 'hip', label: 'Hip' },
      { key: 'shoulder', label: 'Shoulder' },
      { key: 'length', label: 'Length' },
    ],
    rows: [
      { size: 'XS', inches: { bust: '34', waist: '28', hip: '37', shoulder: '14', length: '42' }, cm: { bust: '86.5', waist: '71', hip: '94', shoulder: '35.5', length: '106.5' } },
      { size: 'S', inches: { bust: '36', waist: '30', hip: '39', shoulder: '14.5', length: '43' }, cm: { bust: '91.5', waist: '76', hip: '99', shoulder: '37', length: '109' } },
      { size: 'M', inches: { bust: '38', waist: '32', hip: '41', shoulder: '15', length: '44' }, cm: { bust: '96.5', waist: '81.5', hip: '104', shoulder: '38', length: '112' } },
      { size: 'L', inches: { bust: '40', waist: '34', hip: '43', shoulder: '15.5', length: '44.5' }, cm: { bust: '101.5', waist: '86.5', hip: '109', shoulder: '39.5', length: '113' } },
      { size: 'XL', inches: { bust: '42', waist: '36', hip: '45', shoulder: '16', length: '45' }, cm: { bust: '106.5', waist: '91.5', hip: '114.5', shoulder: '40.5', length: '114.5' } },
      { size: 'XXL', inches: { bust: '44', waist: '38', hip: '47', shoulder: '16.5', length: '45.5' }, cm: { bust: '112', waist: '96.5', hip: '119.5', shoulder: '42', length: '115.5' } },
    ],
    defaultUnit: 'inches',
    isPublished: true,
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'default-kurti-sets-guide',
    slug: 'kurti-sets-standard-guide',
    title: 'Kurti Sets Measurement Guide',
    description:
      'Coordinated kurta and bottom measurements for Straight Kurta + Pant, Palazzo, Anarkali, 3-Piece, and Sharara Sets.',
    categorySlug: 'kurti-sets',
    varietySlug: null,
    productId: null,
    columns: [
      { key: 'bust', label: 'Bust' },
      { key: 'waist', label: 'Waist' },
      { key: 'hip', label: 'Hip' },
      { key: 'kurta_length', label: 'Kurta Length' },
      { key: 'bottom_length', label: 'Bottom Length' },
    ],
    rows: [
      { size: 'XS', inches: { bust: '34', waist: '28', hip: '37', kurta_length: '43', bottom_length: '38' }, cm: { bust: '86.5', waist: '71', hip: '94', kurta_length: '109', bottom_length: '96.5' } },
      { size: 'S', inches: { bust: '36', waist: '30', hip: '39', kurta_length: '44', bottom_length: '38.5' }, cm: { bust: '91.5', waist: '76', hip: '99', kurta_length: '112', bottom_length: '98' } },
      { size: 'M', inches: { bust: '38', waist: '32', hip: '41', kurta_length: '44.5', bottom_length: '39' }, cm: { bust: '96.5', waist: '81.5', hip: '104', kurta_length: '113', bottom_length: '99' } },
      { size: 'L', inches: { bust: '40', waist: '34', hip: '43', kurta_length: '45', bottom_length: '39.5' }, cm: { bust: '101.5', waist: '86.5', hip: '109', kurta_length: '114.5', bottom_length: '100.5' } },
      { size: 'XL', inches: { bust: '42', waist: '36', hip: '45', kurta_length: '45.5', bottom_length: '40' }, cm: { bust: '106.5', waist: '91.5', hip: '114.5', kurta_length: '115.5', bottom_length: '101.5' } },
      { size: 'XXL', inches: { bust: '44', waist: '38', hip: '47', kurta_length: '46', bottom_length: '40.5' }, cm: { bust: '112', waist: '96.5', hip: '119.5', kurta_length: '117', bottom_length: '103' } },
    ],
    defaultUnit: 'inches',
    isPublished: true,
    updatedAt: new Date().toISOString(),
  },
];

function mapSizeGuideRow(row: Record<string, unknown>): SizeGuideRecord {
  return {
    id: String(row.id),
    slug: String(row.slug),
    title: String(row.title),
    description: typeof row.description === 'string' ? row.description : '',
    categorySlug: typeof row.category_slug === 'string' ? row.category_slug : null,
    varietySlug: typeof row.variety_slug === 'string' ? row.variety_slug : null,
    productId: typeof row.product_id === 'string' ? row.product_id : null,
    columns: Array.isArray(row.columns) ? (row.columns as SizeGuideColumn[]) : [],
    rows: Array.isArray(row.rows) ? (row.rows as SizeGuideRow[]) : [],
    defaultUnit: row.default_unit === 'cm' ? 'cm' : 'inches',
    isPublished: Boolean(row.is_published),
    updatedAt: typeof row.updated_at === 'string' ? row.updated_at : new Date().toISOString(),
  };
}

export async function fetchPublishedSizeGuides(): Promise<SizeGuideRecord[]> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) return DEFAULT_SIZE_GUIDES;

  const { data, error } = await supabase
    .from('size_guides')
    .select('*')
    .eq('is_published', true)
    .order('title', { ascending: true });

  if (error || !data || data.length === 0) {
    return DEFAULT_SIZE_GUIDES;
  }

  return data.map((row) => mapSizeGuideRow(row as Record<string, unknown>));
}

export async function fetchPublishedSizeGuideForProduct(params: {
  productId?: string | null;
  varietySlug?: string | null;
  categorySlug?: string | null;
}): Promise<{ guide: SizeGuideRecord | null; source: 'database' | 'fallback' }> {
  const guides = await fetchPublishedSizeGuides();

  const catNormalized = (params.categorySlug || '').toLowerCase().trim();
  const varNormalized = (params.varietySlug || '').toLowerCase().trim();
  const prodNormalized = (params.productId || '').trim();

  // Priority: productId -> varietySlug -> categorySlug
  const matched =
    (prodNormalized && guides.find((g) => g.productId === prodNormalized)) ||
    (varNormalized && guides.find((g) => (g.varietySlug || '').toLowerCase() === varNormalized)) ||
    (catNormalized && guides.find((g) => (g.categorySlug || '').toLowerCase() === catNormalized)) ||
    null;

  if (!matched) {
    return { guide: null, source: 'fallback' };
  }

  const isFallback = matched.id.startsWith('default-');
  return { guide: matched, source: isFallback ? 'fallback' : 'database' };
}

export async function fetchAllSizeGuidesAdmin(): Promise<{
  guides: SizeGuideRecord[];
  migrationPending: boolean;
}> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) return { guides: DEFAULT_SIZE_GUIDES, migrationPending: true };

  const { data, error } = await supabase
    .from('size_guides')
    .select('*')
    .order('updated_at', { ascending: false });

  if (error) {
    if (error.code === 'PGRST205' || error.code === '42P01') {
      return { guides: DEFAULT_SIZE_GUIDES, migrationPending: true };
    }
    throw new Error(error.message || 'Failed to load size guides');
  }

  return {
    guides: (data || []).map((row) => mapSizeGuideRow(row as Record<string, unknown>)),
    migrationPending: false,
  };
}

export async function upsertSizeGuideAdmin(payload: UpsertSizeGuidePayload): Promise<SizeGuideRecord> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) throw new Error('Supabase client unavailable');

  const record = {
    ...(payload.id && !payload.id.startsWith('default-') ? { id: payload.id } : {}),
    slug: payload.slug.trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-'),
    title: payload.title.trim(),
    description: payload.description.trim(),
    category_slug: payload.categorySlug?.trim() || null,
    variety_slug: payload.varietySlug?.trim() || null,
    product_id: payload.productId?.trim() || null,
    columns: payload.columns,
    rows: payload.rows,
    default_unit: payload.defaultUnit,
    is_published: payload.isPublished,
    updated_at: new Date().toISOString(),
  };

  const { data, error } = await supabase
    .from('size_guides')
    .upsert(record, { onConflict: 'slug' })
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(error?.message || 'Unable to save size guide');
  }

  return mapSizeGuideRow(data as Record<string, unknown>);
}

export async function deleteSizeGuideAdmin(id: string): Promise<void> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) throw new Error('Supabase client unavailable');

  const { error } = await supabase.from('size_guides').delete().eq('id', id);
  if (error) {
    throw new Error(error.message || 'Unable to delete size guide');
  }
}

// ==============================================================================
// PRODUCT-LEVEL SIZE GUIDES (Strict 1:1 product_id association, Zero Fallback)
// ==============================================================================

export interface ProductSizeGuideColumn {
  key: string;
  label: string;
}

export interface ProductSizeGuideRow {
  id: string;
  values: Record<string, string>;
}

export interface ProductSizeGuideInput {
  columns: ProductSizeGuideColumn[];
  rows: ProductSizeGuideRow[];
}

export interface ProductSizeGuide {
  id: string;
  productId: string | null;
  categorySlug: string | null;
  title: string;
  columns: ProductSizeGuideColumn[];
  rows: ProductSizeGuideRow[];
  isPublished: boolean;
  updatedAt: string;
}

export interface ResolvedProductSizeGuide {
  guide: ProductSizeGuide;
  source: 'product' | 'category';
}

const CM_PER_INCH = 2.54;

/**
 * Converts a numeric or range measurement string from Inches to Centimeters (1 in = 2.54 cm).
 * Preserves non-numeric labels (e.g., "XS", "M", "XXL") unchanged.
 */
export function convertInchesToCmValue(rawValue: string): string {
  const trimmed = (rawValue || '').trim();
  if (!trimmed) return '';

  // Range format like "34 - 35" or "34-35"
  const rangeMatch = trimmed.match(/^(\d+(?:\.\d+)?)\s*[-–]\s*(\d+(?:\.\d+)?)$/);
  if (rangeMatch) {
    const a = Math.round(parseFloat(rangeMatch[1]) * CM_PER_INCH * 10) / 10;
    const b = Math.round(parseFloat(rangeMatch[2]) * CM_PER_INCH * 10) / 10;
    return `${a} - ${b}`;
  }

  // Single numeric value (e.g., "36", "14.5")
  if (/^\d+(?:\.\d+)?$/.test(trimmed)) {
    const cm = Math.round(parseFloat(trimmed) * CM_PER_INCH * 10) / 10;
    return String(cm);
  }

  // Non-numeric text (e.g., "XS", "Free Size")
  return trimmed;
}

function normalizeProductColumns(raw: unknown): ProductSizeGuideColumn[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (c): c is { key: string; label: string } =>
        typeof c === 'object' &&
        c !== null &&
        typeof (c as Record<string, unknown>).key === 'string' &&
        typeof (c as Record<string, unknown>).label === 'string' &&
        ((c as Record<string, unknown>).label as string).trim().length > 0
    )
    .map((c) => ({ key: c.key.trim(), label: c.label.trim() }));
}

function normalizeProductRows(
  raw: unknown,
  columns: ProductSizeGuideColumn[]
): ProductSizeGuideRow[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((r, idx) => {
    const obj = (typeof r === 'object' && r !== null ? r : {}) as Record<string, unknown>;
    if (typeof obj.values === 'object' && obj.values !== null) {
      const rawVals = obj.values as Record<string, unknown>;
      const cleanVals: Record<string, string> = {};
      for (const col of columns) {
        cleanVals[col.key] = rawVals[col.key] != null ? String(rawVals[col.key]) : '';
      }
      return {
        id: typeof obj.id === 'string' && obj.id ? obj.id : `row-${idx + 1}`,
        values: cleanVals,
      };
    }

    // Legacy compatibility if row had { size, inches }
    const inches =
      typeof obj.inches === 'object' && obj.inches !== null
        ? (obj.inches as Record<string, unknown>)
        : {};
    const cleanVals: Record<string, string> = {};
    for (const col of columns) {
      if (col.key === 'size' && obj.size != null) {
        cleanVals[col.key] = String(obj.size);
      } else {
        cleanVals[col.key] = inches[col.key] != null ? String(inches[col.key]) : '';
      }
    }
    return {
      id: `row-${idx + 1}`,
      values: cleanVals,
    };
  });
}

function mapProductSizeGuide(row: Record<string, unknown>): ProductSizeGuide {
  const columns = normalizeProductColumns(row.columns);
  const rows = normalizeProductRows(row.rows, columns);
  return {
    id: String(row.id),
    productId: typeof row.product_id === 'string' ? row.product_id : null,
    categorySlug: typeof row.category_slug === 'string' ? row.category_slug : null,
    title: typeof row.title === 'string' ? row.title : 'Size Guide',
    columns,
    rows,
    isPublished: Boolean(row.is_published),
    updatedAt: typeof row.updated_at === 'string' ? row.updated_at : new Date().toISOString(),
  };
}

/**
 * Resolves the authoritative published Size Guide for a product with strict priority:
 * 1. Product-specific published Size Guide (product_id = productId)
 * 2. Category-level common published Size Guide (category_slug = categorySlug AND product_id IS NULL)
 * 3. null (no unrelated fallback)
 */
export async function resolveProductSizeGuide(params: {
  productId: string;
  categorySlug?: string | null;
}): Promise<ResolvedProductSizeGuide | null> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) return null;

  // 1. Product-specific override
  if (params.productId && params.productId.trim()) {
    const { data: prodData, error: prodErr } = await supabase
      .from('size_guides')
      .select('id, product_id, category_slug, title, columns, rows, is_published, updated_at')
      .eq('product_id', params.productId.trim())
      .eq('is_published', true)
      .maybeSingle();

    if (!prodErr && prodData) {
      const mapped = mapProductSizeGuide(prodData as Record<string, unknown>);
      if (mapped.columns.length > 0 && mapped.rows.length > 0) {
        return { guide: mapped, source: 'product' };
      }
    }
  }

  // 2. Common category-level Size Guide
  const catSlug = (params.categorySlug || '').trim().toLowerCase();
  if (catSlug) {
    const { data: catData, error: catErr } = await supabase
      .from('size_guides')
      .select('id, product_id, category_slug, title, columns, rows, is_published, updated_at')
      .eq('category_slug', catSlug)
      .is('product_id', null)
      .eq('is_published', true)
      .maybeSingle();

    if (!catErr && catData) {
      const mapped = mapProductSizeGuide(catData as Record<string, unknown>);
      if (mapped.columns.length > 0 && mapped.rows.length > 0) {
        return { guide: mapped, source: 'category' };
      }
    }
  }

  return null;
}

/**
 * Admin: Fetches the common category-level Size Guide template ('kurtis' or 'kurti-sets').
 */
export async function fetchCategorySizeGuideTemplate(
  categorySlug: string
): Promise<ProductSizeGuideInput | null> {
  const catSlug = (categorySlug || '').trim().toLowerCase();
  if (!catSlug) return null;
  const supabase = getSupabaseBrowserClient();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from('size_guides')
    .select('id, product_id, category_slug, title, columns, rows, is_published, updated_at')
    .eq('category_slug', catSlug)
    .is('product_id', null)
    .maybeSingle();

  if (error || !data) return null;
  const mapped = mapProductSizeGuide(data as Record<string, unknown>);
  if (mapped.columns.length === 0) return null;
  return { columns: mapped.columns, rows: mapped.rows };
}

/**
 * Fetches ONLY the published Size Guide assigned directly to `productId`.
 * Returns `null` when no product-specific Size Guide exists (never falls back to category/generic).
 */
export async function fetchProductSizeGuide(
  productId: string
): Promise<ProductSizeGuide | null> {
  if (!productId || !productId.trim()) return null;
  const supabase = getSupabaseBrowserClient();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from('size_guides')
    .select('id, product_id, title, columns, rows, is_published, updated_at')
    .eq('product_id', productId.trim())
    .eq('is_published', true)
    .maybeSingle();

  if (error || !data) return null;
  const mapped = mapProductSizeGuide(data as Record<string, unknown>);
  if (mapped.columns.length === 0 || mapped.rows.length === 0) return null;
  return mapped;
}

/**
 * Admin: Fetches the product-specific Size Guide for editing (published or draft).
 */
export async function fetchProductSizeGuideAdmin(
  productId: string
): Promise<ProductSizeGuide | null> {
  if (!productId || !productId.trim()) return null;
  const supabase = getSupabaseBrowserClient();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from('size_guides')
    .select('id, product_id, title, columns, rows, is_published, updated_at')
    .eq('product_id', productId.trim())
    .maybeSingle();

  if (error || !data) return null;
  return mapProductSizeGuide(data as Record<string, unknown>);
}

/**
 * Admin: Validates and upserts the product-specific Size Guide (1:1 per product_id).
 */
export async function saveProductSizeGuideAdmin(
  productId: string,
  productName: string,
  input: ProductSizeGuideInput
): Promise<ProductSizeGuide> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) throw new Error('Supabase client unavailable');

  const cleanCols = input.columns
    .map((c, idx) => ({
      key: c.key.trim() || `col_${idx + 1}`,
      label: c.label.trim(),
    }))
    .filter((c) => c.label.length > 0);

  if (cleanCols.length === 0) {
    throw new Error('Size Guide must include at least one measurement column.');
  }

  const cleanRows: ProductSizeGuideRow[] = input.rows.map((r, idx) => {
    const cleanValues: Record<string, string> = {};
    for (const col of cleanCols) {
      cleanValues[col.key] = (r.values[col.key] ?? '').trim();
    }
    return {
      id: r.id || `row-${idx + 1}`,
      values: cleanValues,
    };
  });

  if (cleanRows.length === 0) {
    throw new Error('Size Guide must include at least one measurement row.');
  }

  const { data: existing } = await supabase
    .from('size_guides')
    .select('id')
    .eq('product_id', productId)
    .maybeSingle();

  const payload = {
    slug: `product-${productId}`,
    title: `${productName.trim() || 'Product'} Size Guide`,
    description: '',
    product_id: productId,
    category_slug: null,
    variety_slug: null,
    columns: cleanCols,
    rows: cleanRows,
    default_unit: 'inches',
    is_published: true,
    updated_at: new Date().toISOString(),
  };

  const query = existing?.id
    ? supabase.from('size_guides').update(payload).eq('id', existing.id)
    : supabase.from('size_guides').insert(payload);

  const { data, error } = await query
    .select('id, product_id, title, columns, rows, is_published, updated_at')
    .single();

  if (error || !data) {
    throw new Error(error?.message || 'Unable to save product Size Guide');
  }

  return mapProductSizeGuide(data as Record<string, unknown>);
}

/**
 * Admin: Removes a product's Size Guide without touching the product itself.
 */
export async function removeProductSizeGuideAdmin(productId: string): Promise<void> {
  if (!productId) return;
  const supabase = getSupabaseBrowserClient();
  if (!supabase) throw new Error('Supabase client unavailable');

  const { error } = await supabase
    .from('size_guides')
    .delete()
    .eq('product_id', productId);

  if (error) {
    throw new Error(error.message || 'Unable to remove product Size Guide');
  }
}
