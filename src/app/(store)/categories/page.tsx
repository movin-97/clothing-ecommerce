import React from 'react';
import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { Breadcrumb } from '@/components/shared';
import { FALLBACK_CATEGORIES } from '@/features/products';
import { getAllCategoriesForRender } from '@/features/products/services/product-server-service';

export const metadata: Metadata = {
  title: 'Wardrobe Categories | Elavin Fashion Hub',
  description:
    'Explore Kurtis and Kurti Sets from Elavin Fashion Hub across Pure Cotton, Cotton Modal, Cambric, Viscose, and Georgette weaves.',
};

export default async function CategoriesDirectoryPage() {
  const liveCategories = await getAllCategoriesForRender();
  const sourceCategories =
    liveCategories.length > 0 ? liveCategories : FALLBACK_CATEGORIES;

  const categories = sourceCategories.map((c) => ({
    id: c.id,
    slug: c.slug,
    name: c.name,
    headline: c.headline || 'Elavin Collection',
    description:
      c.description ||
      'Contemporary silhouettes crafted for effortless everyday and festive wear.',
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
            Explore our signature Kurtis and coordinated Kurti Sets designed for comfortable everyday tailoring and understated festive elegance.
          </p>
        </header>

        {/* Compact 2-Column Category Directory */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-10 max-w-4xl mx-auto mb-16">
          {categories.map((cat) => (
            <Link
              key={cat.id}
              href={cat.href}
              className="group flex flex-col border border-[#E8E5DF] bg-white overflow-hidden transition-shadow hover:shadow-md"
            >
              <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#F4F1EA]">
                <Image
                  src={cat.image}
                  alt={cat.name}
                  fill
                  sizes="(max-width: 768px) 100vw, 440px"
                  className="object-cover object-center transition-transform duration-700 ease-out group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-transparent opacity-85 group-hover:opacity-65 transition-opacity" />
                <div className="absolute bottom-4 left-4 right-4 text-white">
                  <span className="text-[10px] uppercase font-mono tracking-widest text-[#E8E5DF] block line-clamp-1">
                    {cat.headline}
                  </span>
                  <h2 className="font-serif text-2xl text-white font-normal mt-0.5">
                    {cat.name}
                  </h2>
                </div>
              </div>

              <div className="p-5 flex flex-col justify-between flex-1 space-y-4">
                <p className="text-xs sm:text-sm text-[#706E6B] font-light leading-relaxed">
                  {cat.description}
                </p>

                <div className="flex items-center justify-between pt-2 border-t border-[#E8E5DF]/60 text-xs font-medium uppercase tracking-wider text-[#141413] group-hover:text-[#9E8975] transition-colors">
                  <span>Explore {cat.name}</span>
                  <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
