'use client';

import React, { useRef, useState, useEffect, useCallback } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { ProductCard } from '@/components/storefront/product/ProductCard';
import { useRelatedPublicProducts } from '../hooks/use-storefront-product-page';
import type { CatalogProduct } from '../types';

interface RelatedProductsProps {
  products: CatalogProduct[];
  productId: string;
  categoryId: string;
  title?: string;
  subtitle?: string;
}

export function RelatedProducts({
  products,
  productId,
  categoryId,
  title = 'Curated Companions',
  subtitle = 'Pieces selected to harmonize with your wardrobe',
}: RelatedProductsProps) {
  const relatedQuery = useRelatedPublicProducts(productId, categoryId, products, 8);
  const visibleProducts = relatedQuery.data ?? products;
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateScrollButtons = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const { scrollLeft, scrollWidth, clientWidth } = el;
    setCanScrollLeft(scrollLeft > 10);
    setCanScrollRight(scrollLeft + clientWidth < scrollWidth - 10);
  }, []);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    updateScrollButtons();
    el.addEventListener('scroll', updateScrollButtons, { passive: true });
    window.addEventListener('resize', updateScrollButtons);
    return () => {
      el.removeEventListener('scroll', updateScrollButtons);
      window.removeEventListener('resize', updateScrollButtons);
    };
  }, [updateScrollButtons, visibleProducts]);

  const scroll = (direction: 'left' | 'right') => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const scrollAmount = el.clientWidth * 0.75;
    el.scrollBy({
      left: direction === 'left' ? -scrollAmount : scrollAmount,
      behavior: 'smooth',
    });
  };

  if (!visibleProducts || visibleProducts.length === 0) return null;

  return (
    <section
      role="region"
      aria-roledescription="carousel"
      aria-label="Related Products Carousel"
      className="pt-16 pb-12 border-t border-[#E8E5DF]"
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 sm:mb-10 gap-4">
        <div className="space-y-1.5 text-center sm:text-left">
          <span className="text-[10px] font-medium tracking-[0.24em] uppercase text-[#9E8975]">
            Editorial Selection
          </span>
          <h2 className="font-serif text-2xl sm:text-3xl font-normal text-[#141413]">
            {title}
          </h2>
          <p className="text-xs sm:text-sm font-light text-[#706E6B] max-w-lg leading-relaxed">
            {subtitle}
          </p>
        </div>

        {/* Carousel Navigation Buttons */}
        <div className="flex items-center justify-center sm:justify-end gap-2 shrink-0">
          <button
            type="button"
            onClick={() => scroll('left')}
            disabled={!canScrollLeft}
            aria-label="Previous related products"
            className="flex h-9 w-9 items-center justify-center border border-[#E8E5DF] bg-[#FFFFFF] text-[#141413] hover:border-[#141413] hover:bg-[#F4F1EA] disabled:opacity-30 disabled:cursor-not-allowed transition-all cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4 stroke-[1.5]" />
          </button>
          <button
            type="button"
            onClick={() => scroll('right')}
            disabled={!canScrollRight}
            aria-label="Next related products"
            className="flex h-9 w-9 items-center justify-center border border-[#E8E5DF] bg-[#FFFFFF] text-[#141413] hover:border-[#141413] hover:bg-[#F4F1EA] disabled:opacity-30 disabled:cursor-not-allowed transition-all cursor-pointer"
          >
            <ChevronRight className="h-4 w-4 stroke-[1.5]" />
          </button>
        </div>
      </div>

      {/* Horizontal Smooth Carousel with Snap */}
      <div
        ref={scrollContainerRef}
        className="flex gap-4 sm:gap-6 overflow-x-auto snap-x snap-mandatory scroll-smooth pb-4 scrollbar-none"
        style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
      >
        {visibleProducts.map((p) => (
          <div
            key={p.id}
            className="w-[200px] sm:w-[240px] md:w-[270px] lg:w-[290px] shrink-0 snap-start"
          >
            <ProductCard product={p} />
          </div>
        ))}
      </div>
    </section>
  );
}
