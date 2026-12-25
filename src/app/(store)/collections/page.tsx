import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowRight } from 'lucide-react';
import { Breadcrumb } from '@/components/shared';
import { EmptyCollectionState } from '@/components/storefront/common/EmptyCollectionState';
import { getAllCollectionsForRender } from '@/features/products/services/product-server-service';

export const dynamic = 'force-dynamic';

export default async function CollectionsOverviewPage() {
  const collections = await getAllCollectionsForRender();

  return (
    <div className="min-h-screen bg-[#FBFBF9] py-8 sm:py-12">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Breadcrumb Navigation */}
        <Breadcrumb
          items={[
            { label: 'Home', href: '/' },
            { label: 'Collections' },
          ]}
          className="mb-8"
        />

        {/* Editorial Introduction */}
        <div className="text-center space-y-3 mb-16 max-w-2xl mx-auto">
          <span className="text-[10px] font-medium tracking-[0.24em] uppercase text-[#9E8975]">
            Curated Lookbooks
          </span>
          <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-normal tracking-tight text-[#141413]">
            Seasonal Portfolios &amp; Edits
          </h1>
          <p className="text-xs sm:text-sm font-light text-[#706E6B] leading-relaxed pt-1">
            Explore curated collections as they are published from Elavin Fashion Hub.
          </p>
        </div>

        {collections.length === 0 ? (
          <EmptyCollectionState
            label="Collections"
            secondaryHref="/categories"
            secondaryLabel="Browse Categories"
          />
        ) : (
          <div className="space-y-16 lg:space-y-24">
            {collections.map((collection, index) => {
              const isReversed = index % 2 !== 0;
              return (
                <article
                  key={collection.id}
                  className={`grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-16 border-b border-[#E8E5DF] pb-16 lg:pb-24 last:border-b-0 ${
                    isReversed ? 'lg:flex-row-reverse' : ''
                  }`}
                >
                  {/* Visual Banner */}
                  <div
                    className={`lg:col-span-7 overflow-hidden border border-[#E8E5DF] bg-[#141413] ${
                      isReversed ? 'lg:order-2' : 'lg:order-1'
                    }`}
                  >
                    <Link
                      href={`/collections/${collection.slug}`}
                      className="group relative block aspect-[16/10] sm:aspect-[16/9] w-full overflow-hidden"
                    >
                      {collection.bannerImage ? (
                        <Image
                          src={collection.bannerImage}
                          alt={collection.title}
                          fill
                          sizes="(max-width: 1024px) 100vw, 58vw"
                          className="object-cover object-center transition-transform duration-700 ease-out group-hover:scale-105 opacity-90"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center bg-[#F4F1EA] text-xs uppercase tracking-widest text-[#9E8975]">
                          {collection.title}
                        </div>
                      )}
                      <div className="absolute inset-0 bg-[#141413]/20 group-hover:bg-transparent transition-colors duration-500" />
                    </Link>
                  </div>

                {/* Narrative Details */}
                <div
                  className={`lg:col-span-5 space-y-5 ${
                    isReversed ? 'lg:order-1' : 'lg:order-2'
                  }`}
                >
                  <div className="space-y-2">
                    <span className="text-[10px] font-medium tracking-[0.2em] uppercase text-[#9E8975]">
                      {collection.season}
                    </span>
                    <h2 className="font-serif text-2xl sm:text-3xl lg:text-4xl font-normal tracking-tight text-[#141413]">
                      {collection.title}
                    </h2>
                    <p className="text-xs sm:text-sm font-medium text-[#706E6B] tracking-wide uppercase pt-1">
                      {collection.subtitle}
                    </p>
                  </div>

                  <p className="text-xs sm:text-sm font-light text-[#706E6B] leading-relaxed">
                    {collection.editorialNarrative}
                  </p>

                  <div className="pt-2">
                    <Link
                      href={`/collections/${collection.slug}`}
                      className="inline-flex items-center gap-2 border-b border-[#141413] pb-1 text-xs font-medium uppercase tracking-[0.16em] text-[#141413] hover:text-[#9E8975] hover:border-[#9E8975] transition-colors group"
                    >
                      <span>Explore Lookbook</span>
                      <ArrowRight className="h-3.5 w-3.5 stroke-[1.5] transition-transform group-hover:translate-x-1" />
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
        )}
      </div>
    </div>
  );
}
