'use client';

import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { FALLBACK_CATEGORIES } from '@/features/products/services/product-service';

interface DisplayCategory {
  id: string;
  title: string;
  subtitle: string;
  image: string;
  href: string;
}

const DEFAULT_FEATURED: DisplayCategory[] = FALLBACK_CATEGORIES.slice(0, 2).map((cat) => ({
  id: cat.id,
  title: cat.name,
  subtitle: cat.headline,
  image: cat.heroImage,
  href: `/category/${cat.slug}`,
}));

export function CategorySection() {
  const [categories, setCategories] = useState<DisplayCategory[]>(DEFAULT_FEATURED);

  useEffect(() => {
    let isMounted = true;
    async function fetchLiveCategories() {
      try {
        const supabase = getSupabaseBrowserClient();
        if (supabase) {
          const { data, error } = await supabase
            .from('categories')
            .select('id, name, slug, description, image, is_active')
            .eq('is_active', true)
            .order('sort_order', { ascending: true })
            .limit(4);

          if (isMounted && !error && data && data.length > 0) {
            setCategories(
              data.map((row: Record<string, unknown>) => {
                const slug = String(row.slug || row.id || '');
                return {
                  id: String(row.id),
                  title: String(row.name || 'Category'),
                  subtitle: String(row.description || 'Curated Silhouettes'),
                  image:
                    typeof row.image === 'string' && row.image.trim()
                      ? row.image
                      : DEFAULT_FEATURED[0].image,
                  href: `/category/${slug}`,
                };
              })
            );
          }
        }
      } catch {
        // Retain fallback categories when offline
      }
    }
    fetchLiveCategories();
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
              Wardrobe Foundations
            </span>
            <h2 className="mt-1 font-serif text-2xl sm:text-3xl lg:text-4xl font-normal tracking-tight text-[#141413]">
              Shop by Category
            </h2>
          </div>
          <Link
            href="/categories"
            className="group inline-flex items-center gap-1.5 text-xs font-medium tracking-[0.14em] text-[#141413] uppercase hover:text-[#9E8975] transition"
          >
            <span>Explore All</span>
            <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </Link>
        </div>

        {/* Balanced Compact 2-Column Category Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 sm:gap-7 max-w-4xl mx-auto">
          {categories.slice(0, 4).map((cat) => (
            <Link
              key={cat.id}
              href={cat.href}
              className="group relative flex flex-col overflow-hidden bg-[#F4F1EA] border border-[#E8E5DF]"
            >
              <div className="relative aspect-[4/3] max-h-[340px] w-full overflow-hidden">
                <Image
                  src={cat.image}
                  alt={cat.title}
                  fill
                  sizes="(max-width: 640px) 100vw, 440px"
                  className="object-cover object-top transition-transform duration-700 ease-out group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
              </div>

              <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5 text-white flex items-end justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[11px] tracking-[0.14em] uppercase text-white/85 line-clamp-1">
                    {cat.subtitle}
                  </p>
                  <h3 className="mt-0.5 font-serif text-xl sm:text-2xl font-normal tracking-wide text-white leading-tight">
                    {cat.title}
                  </h3>
                </div>

                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/20 backdrop-blur-xs text-white transition-transform duration-300 group-hover:scale-110">
                  <ArrowUpRight className="h-4 w-4" />
                </div>
              </div>
            </Link>
          ))}
        </div>

        <div className="mt-7 sm:mt-9 text-center">
          <Link
            href="/products"
            className="inline-flex items-center gap-2 border border-[#141413] bg-transparent px-7 py-2.5 text-xs font-medium tracking-[0.16em] text-[#141413] uppercase transition hover:bg-[#141413] hover:text-[#FBFBF9]"
          >
            <span>Explore All Pieces</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </section>
  );
}
