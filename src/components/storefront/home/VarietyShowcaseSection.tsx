import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import type { CatalogProduct, CatalogVariety } from '@/features/products/types';

interface VarietyShowcaseSectionProps {
  eyebrow: string;
  title: string;
  subtitle: string;
  exploreHref: string;
  exploreLabel: string;
  varieties: CatalogVariety[];
  products: CatalogProduct[];
  surfaceTone?: 'ivory' | 'sand';
}

export function VarietyShowcaseSection({
  eyebrow,
  title,
  subtitle,
  exploreHref,
  exploreLabel,
  varieties,
  products,
  surfaceTone = 'ivory',
}: VarietyShowcaseSectionProps) {
  if (varieties.length === 0) return null;

  const bgClass = surfaceTone === 'sand' ? 'bg-[#F4F1EA]' : 'bg-[#FBFBF9]';
  const cardBgClass = surfaceTone === 'sand' ? 'bg-[#FBFBF9]' : 'bg-[#F4F1EA]';

  return (
    <section className={`${bgClass} py-10 sm:py-12 lg:py-14 border-b border-[#E8E5DF]`}>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-6 sm:mb-8 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div className="max-w-2xl">
            <span className="text-[10px] sm:text-[11px] font-medium tracking-[0.2em] text-[#9E8975] uppercase">
              {eyebrow}
            </span>
            <h2 className="mt-1 font-serif text-2xl sm:text-3xl lg:text-4xl font-normal tracking-tight text-[#141413]">
              {title}
            </h2>
            <p className="mt-1.5 text-xs sm:text-sm text-[#55534E] leading-relaxed">
              {subtitle}
            </p>
          </div>
          <Link
            href={exploreHref}
            className="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium tracking-[0.14em] text-[#141413] uppercase hover:text-[#9E8975] transition py-1"
          >
            <span>{exploreLabel}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5 sm:gap-4">
          {varieties.slice(0, 5).map((variety) => {
            const matchedProduct = products.find(
              (p) =>
                p.varietySlug?.toLowerCase() === variety.slug.toLowerCase() ||
                (p.tags || []).includes(variety.slug.toLowerCase())
            );
            const cardImage = matchedProduct?.images[0] || '';
            const cardHref = matchedProduct
              ? `/products/${matchedProduct.slug}`
              : `/category/${variety.categorySlug}?variety=${variety.slug}`;
            const displayPrice = matchedProduct
              ? `₹${matchedProduct.basePrice}`
              : variety.priceRangeLabel || '';

            return (
              <Link
                key={variety.id}
                href={cardHref}
                className={`group flex flex-col border border-[#E8E5DF] ${cardBgClass} transition hover:border-[#9E8975]`}
              >
                <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#E8E5DF]">
                  {cardImage ? (
                    <Image
                      src={cardImage}
                      alt={`${variety.name} — ${variety.fabric}`}
                      fill
                      sizes="(max-width: 640px) 48vw, (max-width: 1024px) 31vw, 240px"
                      className="object-cover object-top transition-transform duration-500 ease-out group-hover:scale-105"
                    />
                  ) : (
                    <div className="h-full w-full flex items-center justify-center bg-[#F4F1EA] text-[10px] uppercase tracking-widest text-[#9E8975] px-2 text-center">
                      {variety.name}
                    </div>
                  )}
                </div>
                <div className="p-3 flex flex-1 flex-col justify-between gap-1.5">
                  <div>
                    <p className="text-[10px] tracking-[0.14em] uppercase text-[#706E6B] truncate">
                      {variety.fabric}
                    </p>
                    <h3 className="mt-0.5 font-serif text-base sm:text-lg font-medium text-[#141413] leading-snug line-clamp-1 group-hover:text-[#9E8975] transition">
                      {variety.name}
                    </h3>
                  </div>
                  <div className="pt-1 flex items-center justify-between text-xs border-t border-[#E8E5DF]/70">
                    <span className="font-semibold text-[#141413] tabular-nums">
                      {displayPrice}
                    </span>
                    <span className="text-[10px] tracking-[0.12em] uppercase text-[#706E6B] group-hover:text-[#141413]">
                      View
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
