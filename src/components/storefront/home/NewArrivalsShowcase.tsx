'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { ProductCard } from '@/components/storefront/product/ProductCard';
import type { CatalogProduct } from '@/features/products/types';

interface NewArrivalsShowcaseProps {
  products: CatalogProduct[];
}

const TABS = [
  { id: 'all', label: 'All New' },
  { id: 'kurtis', label: 'Kurtis' },
  { id: 'kurti-sets', label: 'Kurta Sets' },
  { id: 'under-999', label: 'Under ₹1,000' },
] as const;

type TabId = (typeof TABS)[number]['id'];

export function NewArrivalsShowcase({ products }: NewArrivalsShowcaseProps) {
  const [activeTab, setActiveTab] = useState<TabId>('all');

  if (products.length === 0) return null;

  const newPool = products.filter((p) => p.isNew || (p.tags || []).includes('new-arrivals'));
  const basePool = newPool.length >= 4 ? newPool : products;

  const filtered = basePool.filter((p) => {
    if (activeTab === 'kurtis') return p.categoryId.toLowerCase() === 'kurtis';
    if (activeTab === 'kurti-sets') return p.categoryId.toLowerCase() === 'kurti-sets';
    if (activeTab === 'under-999') return p.basePrice < 1000;
    return true;
  });

  const displayProducts = (filtered.length > 0 ? filtered : basePool).slice(0, 4);

  return (
    <section className="bg-[#FBFBF9] py-10 sm:py-12 lg:py-14 border-b border-[#E8E5DF]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-6 sm:mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <span className="text-[10px] sm:text-[11px] font-medium tracking-[0.2em] text-[#9E8975] uppercase">
              Latest Releases
            </span>
            <h2 className="mt-1 font-serif text-2xl sm:text-3xl lg:text-4xl font-normal tracking-tight text-[#141413]">
              New Arrivals
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3.5 py-2 text-[11px] font-medium tracking-[0.12em] uppercase border transition cursor-pointer ${
                    active
                      ? 'border-[#141413] bg-[#141413] text-[#FBFBF9]'
                      : 'border-[#E8E5DF] bg-[#F4F1EA] text-[#55534E] hover:border-[#9E8975] hover:text-[#141413]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5 sm:gap-5 lg:gap-6">
          {displayProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>

        <div className="mt-7 flex justify-center sm:justify-end">
          <Link
            href="/collections/new-arrivals"
            className="inline-flex items-center gap-2 border border-[#141413] px-6 py-3 text-xs font-medium tracking-[0.16em] text-[#141413] uppercase transition hover:bg-[#141413] hover:text-[#FBFBF9]"
          >
            <span>Explore All New Arrivals</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </section>
  );
}
