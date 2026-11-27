'use client';

import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, ArrowUpRight, Sparkles } from 'lucide-react';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { ProductCard } from '@/components/storefront/product/ProductCard';
import type { CatalogProduct } from '@/features/products/types';

interface LiveCampaign {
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

interface LiveFeaturedCollection {
  id: string;
  title: string;
  slug: string;
  subtitle: string;
  heroImage: string;
}

const DEFAULT_CAMPAIGN_IMAGE =
  'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?q=85&w=1400&auto=format&fit=crop';

export function EditorialSection() {
  const [campaigns, setCampaigns] = useState<LiveCampaign[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [featuredProducts, setFeaturedProducts] = useState<CatalogProduct[]>([]);
  const [featuredCollections, setFeaturedCollections] = useState<LiveFeaturedCollection[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    async function loadCampaigns() {
      try {
        const supabase = getSupabaseBrowserClient();
        if (!supabase) {
          if (isMounted) setIsLoading(false);
          return;
        }

        const today = new Date().toISOString().slice(0, 10);
        const { data, error } = await supabase
          .from('campaigns')
          .select(
            'id, name, slug, subtitle, description, hero_image, provenance_title, provenance_desc, cta_label, cta_href, featured_product_ids, featured_collection_slugs, start_date, end_date'
          )
          .eq('is_active', true)
          .order('updated_at', { ascending: false });

        if (!isMounted || error || !data) {
          if (isMounted) setIsLoading(false);
          return;
        }

        const active = data
          .filter((row: Record<string, unknown>) => {
            const end = typeof row.end_date === 'string' ? row.end_date : null;
            return !end || end >= today;
          })
          .map((row: Record<string, unknown>): LiveCampaign => ({
            id: String(row.id),
            name: String(row.name || 'Seasonal Campaign'),
            slug: String(row.slug || 'autumn-campaign'),
            subtitle:
              typeof row.subtitle === 'string' && row.subtitle.trim()
                ? row.subtitle
                : 'Seasonal Capsule',
            description:
              typeof row.description === 'string' && row.description.trim()
                ? row.description
                : 'Curated seasonal styles selected from our latest silhouettes.',
            heroImage:
              typeof row.hero_image === 'string' && row.hero_image.trim()
                ? row.hero_image
                : DEFAULT_CAMPAIGN_IMAGE,
            provenanceTitle:
              typeof row.provenance_title === 'string' ? row.provenance_title : '',
            provenanceDesc:
              typeof row.provenance_desc === 'string' ? row.provenance_desc : '',
            ctaLabel:
              typeof row.cta_label === 'string' && row.cta_label.trim()
                ? row.cta_label
                : 'Explore Campaign',
            ctaHref:
              typeof row.cta_href === 'string' && row.cta_href.trim()
                ? row.cta_href
                : '/collections',
            featuredProductIds: Array.isArray(row.featured_product_ids)
              ? row.featured_product_ids.map(String)
              : [],
            featuredCollectionSlugs: Array.isArray(row.featured_collection_slugs)
              ? row.featured_collection_slugs.map(String)
              : [],
          }));

        setCampaigns(active);
        if (active.length > 0) {
          setActiveId(active[0].id);
        }
      } catch {
        // Keep clean empty fallback state
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }
    loadCampaigns();
    return () => {
      isMounted = false;
    };
  }, []);

  const currentCampaign =
    campaigns.find((c) => c.id === activeId) ?? campaigns[0] ?? null;

  useEffect(() => {
    let isMounted = true;
    async function loadFeaturedEntities() {
      if (!currentCampaign) {
        setFeaturedProducts([]);
        setFeaturedCollections([]);
        return;
      }

      const supabase = getSupabaseBrowserClient();
      if (!supabase) return;

      if (currentCampaign.featuredProductIds.length > 0) {
        const { data: prodRows } = await supabase
          .from('products')
          .select('*')
          .in('id', currentCampaign.featuredProductIds)
          .eq('status', 'PUBLISHED')
          .eq('is_archived', false);

        if (isMounted && prodRows) {
          setFeaturedProducts(
            prodRows.map((row: Record<string, unknown>) => ({
              id: String(row.id),
              slug: String(row.slug || row.id),
              name: String(row.name || 'Elavin Garment'),
              brandId: String(row.brand_id || 'elavin-fashion-hub'),
              categoryId: String(row.category_slug || 'others'),
              categoryName: String(row.category_name || row.category_slug || 'Fashion'),
              collectionIds: Array.isArray(row.collection_slugs)
                ? row.collection_slugs.map(String)
                : row.collection_slug
                ? [String(row.collection_slug)]
                : [],
              tags: Array.isArray(row.tags) ? row.tags.map(String) : [],
              basePrice: Number(row.base_price) || 0,
              originalPrice: row.original_price ? Number(row.original_price) : undefined,
              status: 'PUBLISHED',
              isArchived: false,
              isFeatured: Boolean(row.is_featured),
              isTrending: Boolean(row.is_trending),
              isNew: Boolean(row.is_new),
              images: [
                typeof row.primary_image === 'string' ? row.primary_image : '',
                ...(Array.isArray(row.gallery_images) ? row.gallery_images.map(String) : []),
              ].filter(Boolean),
              colorName: String(row.color_name || 'Classic'),
              colorHex: String(row.color_hex || '#141413'),
              availableSizes: Array.isArray(row.sizes)
                ? (row.sizes as CatalogProduct['availableSizes'])
                : ['XS', 'S', 'M', 'L', 'XL'],
              stockStatus: (row.stock_status as CatalogProduct['stockStatus']) || 'IN_STOCK',
              totalStock: Number(row.total_stock ?? 10),
              rating: typeof row.rating === 'number' ? row.rating : 0,
              reviewCount: typeof row.review_count === 'number' ? row.review_count : 0,
              description: String(row.description || ''),
              details: {},
              createdAt: String(row.created_at || ''),
              updatedAt: String(row.updated_at || ''),
            }))
          );
        }
      } else {
        setFeaturedProducts([]);
      }

      if (currentCampaign.featuredCollectionSlugs.length > 0) {
        const { data: collRows } = await supabase
          .from('collections')
          .select('id, title, slug, subtitle, hero_image')
          .in('slug', currentCampaign.featuredCollectionSlugs)
          .eq('is_active', true);

        if (isMounted && collRows) {
          setFeaturedCollections(
            collRows.map((c: Record<string, unknown>) => ({
              id: String(c.id),
              title: String(c.title || 'Collection'),
              slug: String(c.slug),
              subtitle: String(c.subtitle || 'Curated Edit'),
              heroImage:
                typeof c.hero_image === 'string' && c.hero_image.trim()
                  ? c.hero_image
                  : DEFAULT_CAMPAIGN_IMAGE,
            }))
          );
        }
      } else {
        setFeaturedCollections([]);
      }
    }
    loadFeaturedEntities();
    return () => {
      isMounted = false;
    };
  }, [currentCampaign]);

  if (isLoading) {
    return (
      <section className="bg-[#F4F1EA] py-12 sm:py-16 border-b border-[#E8E5DF]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="h-64 animate-pulse bg-[#E8E5DF]/60" />
        </div>
      </section>
    );
  }

  if (!currentCampaign) {
    return (
      <section className="bg-[#F4F1EA] py-12 sm:py-16 border-b border-[#E8E5DF]">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 text-center space-y-4">
          <span className="text-[11px] font-medium tracking-[0.2em] uppercase text-[#9E8975]">
            Seasonal Highlights
          </span>
          <h2 className="font-serif text-2xl sm:text-3xl text-[#141413]">
            Curated Seasonal Edits
          </h2>
          <p className="text-xs sm:text-sm text-[#55534E] max-w-xl mx-auto">
            Explore Kurtis and coordinated Kurti Sets tailored in pure cotton, cotton modal, cambric, viscose, and lightweight georgette.
          </p>
          <div className="pt-2">
            <Link
              href="/collections"
              className="inline-flex items-center gap-2 border border-[#141413] px-7 py-3 text-xs font-medium tracking-[0.16em] uppercase text-[#141413] hover:bg-[#141413] hover:text-white transition"
            >
              <span>Explore Collections</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="bg-[#F4F1EA] py-12 sm:py-16 lg:py-20 border-b border-[#E8E5DF] overflow-hidden">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-10">
        {campaigns.length > 1 && (
          <div className="flex items-center justify-center gap-2 overflow-x-auto no-scrollbar pb-1">
            {campaigns.map((camp) => {
              const isSelected = camp.id === currentCampaign.id;
              return (
                <button
                  key={camp.id}
                  type="button"
                  onClick={() => setActiveId(camp.id)}
                  className={`px-4 py-2 text-xs uppercase tracking-wider font-medium border transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-[#141413] bg-[#141413] text-[#FBFBF9]'
                      : 'border-[#E8E5DF] bg-white text-[#55534E] hover:text-[#141413] hover:border-[#141413]'
                  }`}
                >
                  {camp.name}
                </button>
              );
            })}
          </div>
        )}

        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-14">
          <div className="relative lg:col-span-5">
            <div className="relative aspect-[4/3] max-h-[360px] w-full overflow-hidden shadow-xs bg-[#E8E5DF] border border-[#E8E5DF]">
              <Image
                key={currentCampaign.heroImage}
                src={currentCampaign.heroImage}
                alt={currentCampaign.name}
                fill
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="object-cover object-center transition-transform duration-700 ease-out hover:scale-102"
              />
            </div>

            {currentCampaign.provenanceTitle && (
              <div className="mt-4 sm:mt-0 sm:absolute sm:bottom-4 sm:right-4 w-full sm:w-64 bg-[#FBFBF9] p-4 shadow-sm border border-[#E8E5DF]">
                <span className="text-[10px] tracking-[0.18em] uppercase text-[#9E8975] font-semibold flex items-center gap-1">
                  <Sparkles className="h-3 w-3" />
                  Craft Note
                </span>
                <p className="mt-0.5 font-serif text-sm font-medium text-[#141413]">
                  {currentCampaign.provenanceTitle}
                </p>
                {currentCampaign.provenanceDesc && (
                  <p className="text-xs text-[#55534E] mt-1 leading-relaxed">
                    {currentCampaign.provenanceDesc}
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-col justify-center space-y-4 sm:space-y-5 lg:col-span-7">
            <span className="text-xs font-medium tracking-[0.2em] text-[#9E8975] uppercase">
              {currentCampaign.subtitle}
            </span>

            <h2 className="font-serif text-2xl sm:text-4xl font-normal leading-tight text-[#141413]">
              {currentCampaign.name}
            </h2>

            <p className="text-xs sm:text-sm leading-relaxed text-[#55534E]">
              {currentCampaign.description}
            </p>

            <div className="pt-2">
              <Link
                href={currentCampaign.ctaHref}
                className="group inline-flex items-center gap-2 border border-[#141413] bg-[#141413] text-white px-6 py-3 text-xs font-medium tracking-[0.16em] uppercase hover:bg-[#2E2C29] transition"
              >
                <span>{currentCampaign.ctaLabel}</span>
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
              </Link>
            </div>
          </div>
        </div>

        {/* Admin-Selected Featured Campaign Products (Max 2 Columns) */}
        {featuredProducts.length > 0 && (
          <div className="space-y-4 pt-4 border-t border-[#E8E5DF]">
            <h3 className="font-serif text-xl sm:text-2xl text-[#141413] text-center">
              Featured in This Campaign
            </h3>
            <div className="grid grid-cols-2 gap-4 sm:gap-7 max-w-3xl mx-auto">
              {featuredProducts.slice(0, 4).map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          </div>
        )}

        {/* Admin-Selected Featured Campaign Collections (Max 2 Columns) */}
        {featuredCollections.length > 0 && (
          <div className="space-y-4 pt-4 border-t border-[#E8E5DF]">
            <h3 className="font-serif text-xl sm:text-2xl text-[#141413] text-center">
              Featured Collections
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 sm:gap-8 max-w-4xl mx-auto">
              {featuredCollections.slice(0, 4).map((coll) => (
                <Link
                  key={coll.id}
                  href={`/collections/${coll.slug}`}
                  className="group relative flex items-end overflow-hidden aspect-[4/3] bg-white border border-[#E8E5DF]"
                >
                  <Image
                    src={coll.heroImage}
                    alt={coll.title}
                    fill
                    sizes="(max-width: 640px) 100vw, 50vw"
                    className="object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
                  <div className="relative z-10 p-5 w-full flex items-end justify-between text-white">
                    <div>
                      <p className="text-[10px] uppercase tracking-[0.18em] text-white/80">
                        {coll.subtitle}
                      </p>
                      <h4 className="font-serif text-xl text-white mt-0.5">{coll.title}</h4>
                    </div>
                    <ArrowUpRight className="h-4 w-4 text-white" />
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
