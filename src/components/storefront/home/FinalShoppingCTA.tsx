import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

export function FinalShoppingCTA() {
  return (
    <section className="bg-[#141413] text-[#FBFBF9] py-12 sm:py-16">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 text-center space-y-5">
        <span className="inline-block text-[10px] sm:text-[11px] font-medium tracking-[0.22em] text-[#9E8975] uppercase">
          Curated Women’s Wardrobe
        </span>
        <h2 className="font-serif text-2xl sm:text-4xl lg:text-[42px] font-normal tracking-tight text-[#FBFBF9] leading-tight">
          Discover Your Signature Silhouette
        </h2>
        <p className="mx-auto max-w-xl text-xs sm:text-sm leading-relaxed text-[#FBFBF9]/75">
          Shop everyday Printed Straight and Chikankari Kurtis or complete 3-piece festive Kurti Sets — delivered across India with verified quality assurance.
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <Link
            href="/products"
            className="inline-flex w-full sm:w-auto items-center justify-center gap-2 bg-[#FBFBF9] px-7 py-3.5 text-xs font-medium tracking-[0.16em] text-[#141413] uppercase transition hover:bg-[#9E8975] hover:text-white"
          >
            <span>Shop All Products</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
          <Link
            href="/collections/new-arrivals"
            className="inline-flex w-full sm:w-auto items-center justify-center gap-2 border border-[#FBFBF9]/45 px-7 py-3.5 text-xs font-medium tracking-[0.16em] text-[#FBFBF9] uppercase transition hover:border-[#FBFBF9] hover:bg-[#FBFBF9]/10"
          >
            <span>View New Arrivals</span>
          </Link>
        </div>

        <p className="pt-2 text-[10px] tracking-[0.12em] text-[#FBFBF9]/50 uppercase">
          Catalog preview features sample studio imagery across all 10 varieties
        </p>
      </div>
    </section>
  );
}
