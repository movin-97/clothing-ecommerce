import 'server-only';

import { getPublicSupabaseServerClient } from '@/lib/supabase/server';
import type {
  CatalogCategory,
  CatalogCollection,
  CatalogProduct,
  CatalogVariety,
  ProductCategorySlug,
} from '../types';
import { mapDbRowToCatalogProduct } from './product-service';
import { getPublicBusinessSettings } from '@/features/store-settings/server';

export interface HomepageBannerData {
  id: string;
  title: string;
  imageUrl: string;
  altText: string;
  destinationUrl: string;
}

export interface HomepageCampaignData {
  id: string;
  name: string;
  slug: string;
  subtitle: string;
  description: string;
  heroImage: string;
  provenanceTitle: string;
  provenanceDesc: string;
  ctaLabel: string;
  ctaHref: string;
  featuredProductIds: string[];
  featuredCollectionSlugs: string[];
}

export interface HomepageDataBundle {
  banner: HomepageBannerData | null;
  categories: CatalogCategory[];
  collections: CatalogCollection[];
  varieties: CatalogVariety[];
  products: CatalogProduct[];
  campaign: HomepageCampaignData | null;
}

export async function getHomepageData(): Promise<HomepageDataBundle> {
  const supabase = getPublicSupabaseServerClient();
  if (!supabase) {
    return {
      banner: null,
      categories: [],
      collections: [],
      varieties: [],
      products: [],
      campaign: null,
    };
  }

  const nowIso = new Date().toISOString();
  const today = nowIso.slice(0, 10);

  const [catRes, colRes, varRes, prodRes, banRes, campRes, businessSettings] = await Promise.all([
    supabase
      .from('categories')
      .select('id, slug, name, description, image, is_active, sort_order')
      .eq('is_active', true)
      .order('sort_order', { ascending: true }),
    supabase
      .from('collections')
      .select('*')
      .eq('is_active', true)
      .order('created_at', { ascending: true }),
    supabase
      .from('varieties')
      .select('id, slug, name, category_slug, primary_fabric, recommended_price, description, is_active, sort_order')
      .eq('is_active', true)
      .order('sort_order', { ascending: true }),
    supabase
      .from('products')
      .select('*')
      .eq('status', 'PUBLISHED')
      .eq('is_archived', false)
      .order('is_featured', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(40),
    supabase
      .from('banners')
      .select('id, title, image_url, alt_text, destination_url')
      .eq('is_active', true)
      .lte('start_date', nowIso)
      .or(`end_date.is.null,end_date.gt.${nowIso}`)
      .order('display_order', { ascending: true })
      .limit(1)
      .maybeSingle(),
    supabase
      .from('campaigns')
      .select(
        'id, name, slug, subtitle, description, hero_image, provenance_title, provenance_desc, cta_label, cta_href, featured_product_ids, featured_collection_slugs, end_date'
      )
      .eq('is_active', true)
      .order('updated_at', { ascending: false })
      .limit(3),
    getPublicBusinessSettings(),
  ]);
  const globalAdjPct = businessSettings.globalPriceAdjustmentPercent ?? 0;

  const categories: CatalogCategory[] =
    !catRes.error && Array.isArray(catRes.data)
      ? catRes.data.map((c) => ({
        id: String(c.id),
        slug: String(c.slug) as ProductCategorySlug,
        name: String(c.name),
        headline: String(c.description || ''),
        description: String(c.description || ''),
        heroImage: typeof c.image === 'string' && c.image.trim() ? c.image : '',
        isActive: Boolean(c.is_active ?? true),
        displayOrder: Number(c.sort_order ?? 0),
      }))
      : [];

  const collections: CatalogCollection[] =
    !colRes.error && Array.isArray(colRes.data)
      ? colRes.data.map((c) => ({
        id: String(c.id),
        slug: String(c.slug),
        title: String(c.title || 'Collection'),
        subtitle: String(c.subtitle || c.season || ''),
        season: String(c.accent_tag || c.season || ''),
        editorialNarrative: String(c.editorial_narrative || c.description || ''),
        bannerImage: typeof c.hero_image === 'string' && c.hero_image.trim() ? c.hero_image : '',
        isActive: Boolean(c.is_active ?? true),
        displayOrder: Number(c.sort_order ?? 0),
      }))
      : [];

  const varieties: CatalogVariety[] =
    !varRes.error && Array.isArray(varRes.data)
      ? varRes.data.map((v) => ({
        id: String(v.id),
        slug: String(v.slug),
        name: String(v.name),
        categorySlug: String(v.category_slug),
        fabric: String(v.primary_fabric || ''),
        priceRangeLabel:
          typeof v.recommended_price === 'number' ? `₹${v.recommended_price}` : undefined,
        description: typeof v.description === 'string' ? v.description : undefined,
        isActive: Boolean(v.is_active ?? true),
        displayOrder: Number(v.sort_order ?? 0),
      }))
      : [];

  const products: CatalogProduct[] =
    !prodRes.error && Array.isArray(prodRes.data)
      ? prodRes.data.map((row) =>
          mapDbRowToCatalogProduct(row as Record<string, unknown>, globalAdjPct)
        )
      : [];

  const banner: HomepageBannerData | null =
    !banRes.error && banRes.data
      ? {
        id: String(banRes.data.id),
        title: String(banRes.data.title || ''),
        imageUrl: typeof banRes.data.image_url === 'string' ? banRes.data.image_url.trim() : '',
        altText: String(banRes.data.alt_text || banRes.data.title || 'Elavin Fashion Hub'),
        destinationUrl: String(banRes.data.destination_url || '/products'),
      }
      : null;

  let campaign: HomepageCampaignData | null = null;
  if (!campRes.error && Array.isArray(campRes.data)) {
    const activeRow = campRes.data.find((row) => {
      const end = typeof row.end_date === 'string' ? row.end_date : null;
      return !end || end >= today;
    });
    if (activeRow) {
      campaign = {
        id: String(activeRow.id),
        name: String(activeRow.name || ''),
        slug: String(activeRow.slug || ''),
        subtitle: String(activeRow.subtitle || ''),
        description: String(activeRow.description || ''),
        heroImage: typeof activeRow.hero_image === 'string' ? activeRow.hero_image.trim() : '',
        provenanceTitle: String(activeRow.provenance_title || ''),
        provenanceDesc: String(activeRow.provenance_desc || ''),
        ctaLabel: String(activeRow.cta_label || 'Explore Collection'),
        ctaHref: String(activeRow.cta_href || '/collections'),
        featuredProductIds: Array.isArray(activeRow.featured_product_ids)
          ? activeRow.featured_product_ids.map(String)
          : [],
        featuredCollectionSlugs: Array.isArray(activeRow.featured_collection_slugs)
          ? activeRow.featured_collection_slugs.map(String)
          : [],
      };
    }
  }

  return {
    banner,
    categories,
    collections,
    varieties,
    products,
    campaign,
  };
}
