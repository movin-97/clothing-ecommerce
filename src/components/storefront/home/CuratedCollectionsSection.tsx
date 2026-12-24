import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import type { CatalogCollection } from '@/features/products/types';
import type { HomepageCampaignData } from '@/features/products/services/homepage-server';

interface CuratedCollectionsSectionProps {
  collections: CatalogCollection[];
  campaign: HomepageCampaignData | null;
}

export function CuratedCollectionsSection({
  collections,
  campaign,
}: CuratedCollectionsSectionProps) {
  if (collections.length === 0 && !campaign) return null;

  return (
    <section className="bg-[#F4F1EA] py-10 sm:py-12 lg:py-14 border-b border-[#E8E5DF]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <span className="text-[10px] sm:text-[11px] font-medium tracking-[0.2em] text-[#9E8975] uppercase">
              Curated Edits
            </span>
            <h2 className="mt-1 font-serif text-2xl sm:text-3xl lg:text-4xl font-normal tracking-tight text-[#141413]">
              Curated Collections
            </h2>
          </div>
          <Link
            href="/collections"
            className="inline-flex items-center gap-1.5 text-xs font-medium tracking-[0.14em] text-[#141413] uppercase hover:text-[#9E8975] transition py-1"
          >
            <span>Explore All Collections</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {/* Active Seasonal Campaign Strip + Collection Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-stretch">
          {campaign && (
            <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-12 overflow-hidden bg-[#141413] text-[#FBFBF9] border border-[#141413]">
              <div className="sm:col-span-6 relative aspect-[4/3] sm:aspect-auto sm:min-h-[240px] overflow-hidden bg-[#262624]">
                {campaign.heroImage ? (
                  <Image
                    src={campaign.heroImage}
                    alt={campaign.name}
                    fill
                    sizes="(max-width: 640px) 100vw, 320px"
                    className="object-cover object-top"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-[10px] uppercase tracking-widest text-[#9E8975]">
                    {campaign.name}
                  </div>
                )}
              </div>
              <div className="sm:col-span-6 p-5 sm:p-6 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <span className="text-[10px] tracking-[0.18em] uppercase text-[#9E8975] font-medium">
                    {campaign.subtitle || 'Featured Edit'}
                  </span>
                  <h3 className="font-serif text-xl sm:text-2xl font-normal text-[#FBFBF9] leading-snug">
                    {campaign.name}
                  </h3>
                  <p className="text-xs leading-relaxed text-[#FBFBF9]/75 line-clamp-3">
                    {campaign.description}
                  </p>
                </div>
                <Link
                  href={campaign.ctaHref}
                  className="inline-flex items-center gap-2 self-start bg-[#FBFBF9] px-5 py-2.5 text-[11px] font-medium tracking-[0.14em] uppercase text-[#141413] hover:bg-[#9E8975] hover:text-white transition"
                >
                  <span>{campaign.ctaLabel}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          )}

          <div
            className={`${
              campaign ? 'lg:col-span-6' : 'lg:col-span-12'
            } grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5`}
          >
            {collections.slice(0, 2).map((col) => (
              <Link
                key={col.id}
                href={`/collections/${col.slug}`}
                className="group relative flex flex-col justify-between overflow-hidden bg-[#FBFBF9] border border-[#E8E5DF] hover:border-[#9E8975] transition"
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#E8E5DF]">
                  {col.bannerImage ? (
                    <Image
                      src={col.bannerImage}
                      alt={col.title || 'Collection'}
                      fill
                      sizes="(max-width: 640px) 100vw, 320px"
                      className={`object-cover transition-transform duration-500 ease-out group-hover:scale-105 ${
                        col.slug === 'kurti-sets' ? 'object-[center_32%]' : 'object-top'
                      }`}
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-[#F4F1EA] text-[10px] uppercase tracking-widest text-[#9E8975]">
                      {col.title}
                    </div>
                  )}
                </div>
                <div className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[10px] tracking-[0.14em] uppercase text-[#9E8975] truncate">
                      {col.season || 'Capsule'}
                    </p>
                    <h3 className="font-serif text-lg sm:text-xl text-[#141413] truncate">
                      {col.title}
                    </h3>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-[#706E6B] group-hover:text-[#141413] group-hover:translate-x-0.5 transition" />
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
