'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { ProductCard } from '@/components/storefront/product/ProductCard';
import {
  getCatalogProducts,
  FALLBACK_PRODUCTS,
  type CatalogProduct,
} from '@/features/products';

const FILTER_TABS = [
  'All Pieces',
  'New Arrivals',
  'Kurtis',
  'Kurti Sets',
  'Collections',
] as const;

export function NewArrivalsSection() {
  const [activeTab, setActiveTab] = useState<string>('All Pieces');
  const [products, setProducts] = useState<CatalogProduct[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    async function loadProducts() {
      try {
        const result = await getCatalogProducts({ sort: 'newest' }, 24);
        if (isMounted) {
          setProducts(result.source === 'database' ? result.products : FALLBACK_PRODUCTS);
        }
      } catch {
        if (isMounted) {
          setProducts(FALLBACK_PRODUCTS);
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }
    loadProducts();
    return () => {
      isMounted = false;
    };
  }, []);

  const filteredProducts = products.filter((product) => {
    const tags = (product.tags || []).map((t) => t.toLowerCase());
    const catId = product.categoryId.toLowerCase();

    if (activeTab === 'All Pieces') return true;
    if (activeTab === 'New Arrivals') {
      return (
        product.isNew ||
        tags.includes('new-arrivals') ||
        product.collectionIds.includes('new-arrivals')
      );
    }
    if (activeTab === 'Kurtis') {
      return catId === 'kurtis' || tags.includes('kurtis');
    }
    if (activeTab === 'Kurti Sets') {
      return catId === 'kurti-sets' || tags.includes('kurti-sets');
    }
    if (activeTab === 'Collections') {
      return product.collectionIds.length > 0;
    }
    return true;
  });

  const exploreHref =
    activeTab === 'Kurtis'
      ? '/category/kurtis'
      : activeTab === 'Kurti Sets'
      ? '/category/kurti-sets'
      : activeTab === 'Collections'
      ? '/collections'
      : activeTab === 'New Arrivals'
      ? '/collections/new-arrivals'
      : '/products';

  return (
    <section className="bg-[#FBFBF9] py-10 sm:py-12 lg:py-14 border-b border-[#E8E5DF]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="flex flex-col items-center text-center">
          <span className="text-[11px] font-medium tracking-[0.2em] text-[#706E6B] uppercase">
            Seasonal Selection
          </span>
          <h2 className="mt-1 font-serif text-2xl sm:text-4xl font-normal tracking-tight text-[#141413]">
            New Arrivals &amp; Signature Pieces
          </h2>
          <p className="mt-2 max-w-xl text-xs sm:text-sm text-[#55534E] leading-relaxed px-2">
            Explore Kurtis and coordinated Kurti Sets crafted in pure cotton, cotton modal, cambric, viscose, and lightweight georgette.
          </p>

          {/* Filter Tabs */}
          <div className="mt-5 w-full max-w-2xl overflow-x-auto no-scrollbar pb-1 border-b border-[#E8E5DF]">
            <div className="flex items-center sm:justify-center gap-2 min-w-max px-2">
              {FILTER_TABS.map((tab) => {
                const isActive = activeTab === tab;
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setActiveTab(tab)}
                    className={`px-3.5 py-2 text-xs tracking-[0.12em] uppercase transition duration-150 cursor-pointer ${
                      isActive
                        ? 'border-b-2 border-[#141413] font-semibold text-[#141413]'
                        : 'border-b-2 border-transparent text-[#706E6B] hover:text-[#141413]'
                    }`}
                  >
                    {tab}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Balanced Compact 2-Column Showcase Grid */}
        {isLoading ? (
          <div className="mt-7 grid grid-cols-2 gap-4 sm:gap-7 max-w-3xl mx-auto">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="animate-pulse space-y-2.5">
                <div className="aspect-[3/4] bg-[#E8E5DF]/50 w-full" />
                <div className="h-3 bg-[#E8E5DF]/60 w-3/4" />
                <div className="h-3 bg-[#E8E5DF]/40 w-1/2" />
              </div>
            ))}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="mt-7 max-w-2xl mx-auto border border-[#E8E5DF] bg-white p-8 text-center space-y-2">
            <h3 className="font-serif text-xl text-[#141413]">
              No pieces currently in {activeTab}
            </h3>
            <p className="text-xs text-[#55534E]">
              Check back soon or explore our complete collection.
            </p>
          </div>
        ) : (
          <div className="mt-7 grid grid-cols-2 gap-4 sm:gap-7 max-w-3xl mx-auto">
            {filteredProducts.slice(0, 4).map((product, idx) => (
              <ProductCard key={product.id} product={product} priority={idx < 2} />
            ))}
          </div>
        )}

        {/* Explore All CTA */}
        <div className="mt-7 sm:mt-9 text-center">
          <Link
            href={exploreHref}
            className="inline-flex items-center gap-2 border border-[#141413] bg-transparent px-7 py-2.5 text-xs font-medium tracking-[0.16em] text-[#141413] uppercase transition hover:bg-[#141413] hover:text-[#FBFBF9]"
          >
            <span>Explore All</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </section>
  );
}
