import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import type { CatalogProduct } from '@/features/products/types';
import type { HomepageBannerData } from '@/features/products/services/homepage-server';

interface HeroSectionProps {
  banner: HomepageBannerData;
  featuredKurtisProduct?: CatalogProduct;
  featuredSetProduct?: CatalogProduct;
}

export function HeroSection({
  banner,
  featuredKurtisProduct,
  featuredSetProduct,
}: HeroSectionProps) {
  const leftCardImg =
    featuredKurtisProduct?.images[0] ||
    'https://oiagnrfirvhvvjzlnvbo.supabase.co/storage/v1/object/public/product-media/catalog/editorial/cat-kurtis.jpg';
  const leftCardAlt =
    featuredKurtisProduct?.name || 'Elavin Fashion Hub Everyday Pure Cotton Kurti';
  const leftCardHref = featuredKurtisProduct
    ? `/products/${featuredKurtisProduct.slug}`
    : '/category/kurtis';

  const rightCardImg =
    featuredSetProduct?.images[0] ||
    'https://oiagnrfirvhvvjzlnvbo.supabase.co/storage/v1/object/public/product-media/catalog/editorial/cat-kurti-sets.jpg';
  const rightCardAlt =
    featuredSetProduct?.name || 'Elavin Fashion Hub Coordinated Kurti Set';
  const rightCardHref = featuredSetProduct
    ? `/products/${featuredSetProduct.slug}`
    : '/category/kurti-sets';

  return (
    <section className="relative w-full bg-[#F4F1EA] border-b border-[#E8E5DF] text-[#141413]">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8 lg:py-12">
        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-10">
          {/* Editorial Copy & Primary Actions */}
          <div className="lg:col-span-6 space-y-5">
            <div className="inline-flex items-center gap-2 border border-[#9E8975]/50 bg-[#FBFBF9] px-3 py-1 text-[10px] sm:text-[11px] font-medium tracking-[0.18em] text-[#706E6B] uppercase">
              <span>Elavin Fashion Hub</span>
              <span className="text-[#9E8975]" aria-hidden="true">•</span>
              <span>Kurtis &amp; Kurta Sets</span>
            </div>

            <h1 className="font-serif text-3xl sm:text-5xl lg:text-[54px] font-normal tracking-tight text-[#141413] leading-[1.08]">
              {banner.title || 'Everyday Kurtis & Signature Festive Sets'}
            </h1>

            <p className="max-w-lg text-sm sm:text-base leading-relaxed text-[#55534E]">
              Minimalist women’s ethnic wear tailored across ten focused varieties in breathable Pure Cotton, Cotton Modal, Cambric, Viscose, and Georgette.
            </p>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
              <Link
                href="/category/kurtis"
                className="inline-flex items-center justify-center gap-2 bg-[#141413] px-7 py-3.5 text-xs font-medium tracking-[0.16em] text-[#FBFBF9] uppercase transition hover:bg-[#9E8975]"
              >
                <span>Shop Kurtis</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>

              <Link
                href="/category/kurti-sets"
                className="inline-flex items-center justify-center gap-2 border border-[#141413] bg-[#FBFBF9] px-7 py-3.5 text-xs font-medium tracking-[0.16em] text-[#141413] uppercase transition hover:bg-[#141413] hover:text-[#FBFBF9]"
              >
                <span>Explore Kurta Sets</span>
              </Link>
            </div>

            {/* Compact Trust & Navigation Bar */}
            <div className="pt-4 border-t border-[#E8E5DF] grid grid-cols-3 gap-3 text-left">
              <div>
                <p className="text-[11px] font-semibold tracking-[0.12em] uppercase text-[#141413]">
                  10 Varieties
                </p>
                <p className="text-[11px] text-[#706E6B]">5 Kurtis &amp; 5 Sets</p>
              </div>
              <div>
                <p className="text-[11px] font-semibold tracking-[0.12em] uppercase text-[#141413]">
                  XS to XXL
                </p>
                <p className="text-[11px] text-[#706E6B]">Natural Breathable Fabrics</p>
              </div>
              <div>
                <p className="text-[11px] font-semibold tracking-[0.12em] uppercase text-[#141413]">
                  From ₹399
                </p>
                <p className="text-[11px] text-[#706E6B]">GST Inclusive INR</p>
              </div>
            </div>
          </div>

          {/* Balanced Compact Dual-Portrait Lookbook Frame */}
          <div className="lg:col-span-6">
            <div className="grid grid-cols-2 gap-3 sm:gap-4">
              <Link
                href={leftCardHref}
                className="group relative block overflow-hidden bg-[#E8E5DF] border border-[#E8E5DF]"
              >
                <div className="relative aspect-[3/4] max-h-[410px] w-full">
                  <Image
                    src={leftCardImg}
                    alt={leftCardAlt}
                    fill
                    priority
                    sizes="(max-width: 640px) 46vw, (max-width: 1024px) 44vw, 280px"
                    className="object-cover object-top transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 p-3 sm:p-4 text-white">
                    <p className="text-[9px] sm:text-[10px] tracking-[0.16em] uppercase text-white/85">
                      {featuredKurtisProduct?.varietyName || 'Signature Kurti'}
                    </p>
                    <p className="mt-0.5 font-serif text-base sm:text-lg leading-tight line-clamp-1">
                      {featuredKurtisProduct?.fabric || 'Pure Cotton'}
                    </p>
                  </div>
                </div>
              </Link>

              <Link
                href={rightCardHref}
                className="group relative block overflow-hidden bg-[#E8E5DF] border border-[#E8E5DF] sm:translate-y-4"
              >
                <div className="relative aspect-[3/4] max-h-[410px] w-full">
                  <Image
                    src={rightCardImg}
                    alt={rightCardAlt}
                    fill
                    priority
                    sizes="(max-width: 640px) 46vw, (max-width: 1024px) 44vw, 280px"
                    className="object-cover object-top transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 p-3 sm:p-4 text-white">
                    <p className="text-[9px] sm:text-[10px] tracking-[0.16em] uppercase text-white/85">
                      {featuredSetProduct?.varietyName || 'Coordinated Set'}
                    </p>
                    <p className="mt-0.5 font-serif text-base sm:text-lg leading-tight line-clamp-1">
                      {featuredSetProduct?.fabric || 'Combed Cotton'}
                    </p>
                  </div>
                </div>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
