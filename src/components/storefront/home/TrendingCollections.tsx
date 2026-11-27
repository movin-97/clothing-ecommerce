'use client';

import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { FALLBACK_COLLECTIONS } from '@/features/products/services/product-service';

interface DisplayCollection {
  id: string;
  title: string;
  tagline: string;
  image: string;
  href: string;
}

const DEFAULT_TRENDING: DisplayCollection[] = FALLBACK_COLLECTIONS.slice(0, 2).map((coll) => ({
  id: coll.id,
  title: coll.title || coll.name || 'Elavin Collection',
  tagline: coll.subtitle || coll.season || 'Collection',
  image: coll.bannerImage,
  href: `/collections/${coll.slug}`,
}));

export function TrendingCollections() {
  const [collections, setCollections] = useState<DisplayCollection[]>(DEFAULT_TRENDING);

  useEffect(() => {
    let isMounted = true;
    async function fetchLiveCollections() {
      try {
        const supabase = getSupabaseBrowserClient();
        if (supabase) {
          const { data, error } = await supabase
            .from('collections')
            .select('id, title, subtitle, hero_image, slug, is_active, created_at')
            .eq('is_active', true)
            .order('created_at', { ascending: true })
            .limit(4);

          if (isMounted && !error && data && data.length > 0) {
            setCollections(
              data.map((row: Record<string, unknown>) => ({
                id: String(row.id),
                title: String(row.title || 'Elavin Collection'),
                tagline: String(row.subtitle || 'Curated Capsule'),
                image:
                  typeof row.hero_image === 'string' && row.hero_image.trim()
                    ? row.hero_image
                    : DEFAULT_TRENDING[0].image,
                href: `/collections/${String(row.slug || row.id)}`,
              }))
            );
          }
        }
      } catch {
        // Retain fallback when offline
      }
    }
    fetchLiveCollections();
    return () => {
      isMounted = false;
    };
  }, []);

  return (
    <section className="bg-[#FBFBF9] py-10 sm:py-12 lg:py-14 border-b border-[#E8E5DF]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="mb-7 flex flex-col justify-between gap-3 sm:flex-row sm:items-end max-w-4xl mx-auto">
          <div>
            <span className="text-[11px] font-medium tracking-[0.2em] text-[#706E6B] uppercase">
              Curated Capsules
            </span>
            <h2 className="mt-1 font-serif text-2xl sm:text-3xl lg:text-4xl font-normal tracking-tight text-[#141413]">
              Featured Collections
            </h2>
          </div>
          <Link
            href="/collections"
            className="group inline-flex items-center gap-1.5 text-xs font-medium tracking-[0.14em] text-[#141413] uppercase hover:text-[#9E8975] transition"
          >
            <span>Explore All</span>
            <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </Link>
        </div>

        {/* Balanced Compact 2-Column Showcase */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 sm:gap-7 max-w-4xl mx-auto">
          {collections.slice(0, 4).map((collection) => (
            <Link
              key={collection.id}
              href={collection.href}
              className="group flex flex-col overflow-hidden"
            >
              <div className="relative aspect-[4/3] max-h-[340px] w-full overflow-hidden bg-[#F4F1EA] border border-[#E8E5DF]">
                <Image
                  src={collection.image}
                  alt={collection.title}
                  fill
                  sizes="(max-width: 640px) 100vw, 440px"
                  className="object-cover object-top transition-transform duration-700 ease-out group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                <div className="absolute bottom-4 left-4 right-4 text-white">
                  <p className="text-[11px] tracking-[0.14em] uppercase text-white/85">
                    {collection.tagline}
                  </p>
                  <h3 className="mt-0.5 font-serif text-xl sm:text-2xl font-normal tracking-wide text-white">
                    {collection.title}
                  </h3>
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between border-b border-[#E8E5DF] pb-2">
                <span className="text-xs font-medium tracking-[0.14em] text-[#141413] uppercase group-hover:text-[#9E8975] transition">
                  Explore Collection
                </span>
                <ArrowUpRight className="h-3.5 w-3.5 text-[#706E6B] transition-transform group-hover:text-[#141413] group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
