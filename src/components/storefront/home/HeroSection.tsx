import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import type { HomepageBannerData } from '@/features/products/services/homepage-server';

interface HeroSectionProps {
  banner: HomepageBannerData | null;
}

/**
 * Premium Editorial Campaign Hero — Elavin Fashion Hub
 * - Driven exclusively by Admin-managed `banners` in Supabase.
 * - Zero hardcoded products, prices, counts, size ranges, or fabric claims.
 * - When no active banner is configured, renders a refined brand-consistent
 *   editorial hero with warm ivory/cream surfaces and deep burgundy accents.
 */
export function HeroSection({ banner }: HeroSectionProps) {
  const hasBannerImage = Boolean(banner?.imageUrl && banner.imageUrl.trim().length > 0);
  const headline = banner?.title?.trim() || 'Elavin Fashion Hub';
  const primaryHref = banner?.destinationUrl?.trim() || '/products';

  return (
    <section className="relative w-full overflow-hidden bg-[#F6F2EB] border-b border-[#E5DDD2] text-[#141413]">
      {/* Subtle architectural accent rule */}
      <div
        className="pointer-events-none absolute inset-y-0 left-0 w-1 bg-[#5A1E2B]"
        aria-hidden="true"
      />

      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8 lg:py-20">
        {hasBannerImage && banner ? (
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
            {/* Editorial Copy */}
            <div className="lg:col-span-5 space-y-6 order-2 lg:order-1">
              <div className="inline-flex items-center gap-2.5 border-b border-[#5A1E2B]/40 pb-1.5 text-[10px] sm:text-[11px] font-medium tracking-[0.24em] text-[#5A1E2B] uppercase">
                <span>Elavin Fashion Hub</span>
              </div>

              <h1 className="font-serif text-3xl sm:text-5xl lg:text-[52px] font-normal tracking-tight text-[#141413] leading-[1.08]">
                {headline}
              </h1>

              <p className="max-w-md text-sm sm:text-[15px] leading-relaxed text-[#55534E] font-light">
                Timeless Indian women&apos;s fashion presented with refined tailoring, balanced proportions, and quiet luxury.
              </p>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2">
                <Link
                  href={primaryHref}
                  className="inline-flex items-center justify-center gap-2.5 bg-[#5A1E2B] px-8 py-3.5 text-xs font-medium tracking-[0.18em] text-[#FBFBF9] uppercase transition hover:bg-[#141413] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5A1E2B] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F6F2EB]"
                >
                  <span>Explore Collection</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>

                <Link
                  href="/categories"
                  className="inline-flex items-center justify-center gap-2 border border-[#141413]/70 bg-transparent px-7 py-3.5 text-xs font-medium tracking-[0.18em] text-[#141413] uppercase transition hover:border-[#141413] hover:bg-[#141413] hover:text-[#FBFBF9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F6F2EB]"
                >
                  <span>Browse Categories</span>
                </Link>
              </div>
            </div>

            {/* Asymmetric Campaign Photography Frame */}
            <div className="lg:col-span-7 order-1 lg:order-2">
              <Link
                href={primaryHref}
                className="group relative block w-full overflow-hidden border border-[#E5DDD2] bg-[#ECE6DC]"
                aria-label={banner.altText || headline}
              >
                <div className="relative aspect-[4/3] sm:aspect-[16/11] lg:aspect-[5/4] max-h-[540px] w-full">
                  <Image
                    src={banner.imageUrl}
                    alt={banner.altText || headline}
                    fill
                    priority
                    sizes="(max-width: 1024px) 100vw, 58vw"
                    className="object-contain object-center transition-transform duration-700 ease-out group-hover:scale-[1.02]"
                  />
                </div>
              </Link>
            </div>
          </div>
        ) : (
          /* Graceful brand-consistent empty hero when no Admin banner is active */
          <div className="mx-auto max-w-3xl text-center space-y-6 py-4 sm:py-8">
            <div className="inline-flex items-center gap-3 text-[10px] sm:text-[11px] font-medium tracking-[0.26em] text-[#5A1E2B] uppercase">
              <span className="h-px w-8 bg-[#5A1E2B]/50" aria-hidden="true" />
              <span>Women&apos;s Fashion House</span>
              <span className="h-px w-8 bg-[#5A1E2B]/50" aria-hidden="true" />
            </div>

            <h1 className="font-serif text-4xl sm:text-5xl lg:text-[60px] font-normal tracking-tight text-[#141413] leading-[1.06]">
              {headline}
            </h1>

            <p className="mx-auto max-w-xl text-sm sm:text-base leading-relaxed text-[#55534E] font-light">
              Curated women&apos;s ethnic wear and contemporary silhouettes, thoughtfully presented as each new release arrives in our store.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <Link
                href="/products"
                className="inline-flex w-full sm:w-auto items-center justify-center gap-2.5 bg-[#5A1E2B] px-8 py-3.5 text-xs font-medium tracking-[0.18em] text-[#FBFBF9] uppercase transition hover:bg-[#141413] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5A1E2B] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F6F2EB]"
              >
                <span>Browse Catalog</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>

              <Link
                href="/collections"
                className="inline-flex w-full sm:w-auto items-center justify-center gap-2 border border-[#141413]/70 px-7 py-3.5 text-xs font-medium tracking-[0.18em] text-[#141413] uppercase transition hover:border-[#141413] hover:bg-[#141413] hover:text-[#FBFBF9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F6F2EB]"
              >
                <span>View Collections</span>
              </Link>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
