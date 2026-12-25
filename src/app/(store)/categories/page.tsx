import React from 'react';
import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { Breadcrumb } from '@/components/shared';
import { getAllCategoriesForRender } from '@/features/products/services/product-server-service';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Wardrobe Categories | Elavin Fashion Hub',
  description:
    'Explore categories from Elavin Fashion Hub.',
};

export default async function CategoriesDirectoryPage() {
  const liveCategories = await getAllCategoriesForRender();

  const categories = liveCategories.map((c) => ({
    id: c.id,
    slug: c.slug,
    name: c.name,
    headline: c.headline || '',
    description: c.description || '',
    image: c.heroImage,
    href: `/category/${c.slug}`,
  }));

  return (
    <div className="min-h-screen bg-[#FBFBF9] py-8 sm:py-12">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <Breadcrumb
          items={[
            { label: 'Home', href: '/' },
            { label: 'Curated Categories' },
          ]}
          className="mb-8"
        />

        <header className="mb-12 border-b border-[#E8E5DF] pb-8 text-center max-w-2xl mx-auto space-y-3">
          <span className="text-[10px] font-medium tracking-[0.22em] uppercase text-[#9E8975]">
            Wardrobe Foundations
          </span>
          <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-normal tracking-tight text-[#141413]">
            Shop by Category
          </h1>
          <p className="text-xs sm:text-sm text-[#706E6B] font-light leading-relaxed">
            Explore categories curated by Elavin Fashion Hub.
          </p>
        </header>

        {categories.length === 0 ? (
          <div className="mx-auto max-w-xl border border-[#E8E5DF] bg-white p-10 text-center space-y-4">
            <h2 className="font-serif text-2xl font-normal text-[#141413]">
              No categories available yet
            </h2>
            <p className="text-xs sm:text-sm text-[#706E6B]">
              New categories will appear here as soon as they are published from the store catalog.
            </p>
            <Link
              href="/products"
              className="inline-flex items-center gap-2 bg-[#141413] px-6 py-3 text-xs font-medium uppercase tracking-[0.16em] text-[#FBFBF9] hover:bg-[#5A1E2B] transition"
            >
              <span>Browse Products</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-10 max-w-4xl mx-auto mb-16">
            {categories.map((cat) => (
              <Link
                key={cat.id}
                href={cat.href}
                className="group flex flex-col border border-[#E8E5DF] bg-white overflow-hidden transition-shadow hover:shadow-md"
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#F4F1EA]">
                  {cat.image ? (
                    <Image
                      src={cat.image}
                      alt={cat.name}
                      fill
                      sizes="(max-width: 768px) 100vw, 440px"
                      className="object-cover object-center transition-transform duration-700 ease-out group-hover:scale-105"
                    />
                  ) : (
                    <div className="h-full w-full flex items-center justify-center bg-[#F4F1EA] text-xs uppercase tracking-widest text-[#9E8975]">
                      {cat.name}
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-transparent opacity-85 group-hover:opacity-65 transition-opacity" />
                  <div className="absolute bottom-4 left-4 right-4 text-white">
                    {cat.headline && (
                      <span className="text-[10px] uppercase font-mono tracking-widest text-[#E8E5DF] block line-clamp-1">
                        {cat.headline}
                      </span>
                    )}
                    <h2 className="font-serif text-2xl text-white font-normal mt-0.5">
                      {cat.name}
                    </h2>
                  </div>
                </div>

                <div className="p-5 flex flex-col justify-between flex-1 space-y-4">
                  {cat.description && (
                    <p className="text-xs sm:text-sm text-[#706E6B] font-light leading-relaxed">
                      {cat.description}
                    </p>
                  )}

                  <div className="flex items-center justify-between pt-2 border-t border-[#E8E5DF]/60 text-xs font-medium uppercase tracking-wider text-[#141413] group-hover:text-[#9E8975] transition-colors">
                    <span>Explore {cat.name}</span>
                    <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
