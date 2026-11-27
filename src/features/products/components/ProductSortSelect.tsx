'use client';

import React from 'react';
import type { ProductSortOption } from '../types';

interface ProductSortSelectProps {
  value: ProductSortOption;
  onChange: (value: ProductSortOption) => void;
  className?: string;
}

export function ProductSortSelect({
  value,
  onChange,
  className = '',
}: ProductSortSelectProps) {
  return (
    <div className={`relative inline-flex items-center justify-between sm:justify-end gap-2 w-full sm:w-auto ${className}`}>
      <label
        htmlFor="catalog-sort"
        className="text-[11px] font-medium tracking-[0.14em] uppercase text-[#706E6B] shrink-0"
      >
        Sort By
      </label>
      <div className="relative shrink-0 max-w-[calc(100%-70px)] sm:max-w-none">
        <select
          id="catalog-sort"
          value={value}
          onChange={(e) => onChange(e.target.value as ProductSortOption)}
          className="appearance-none border border-[#E8E5DF] bg-[#FFFFFF] py-1.5 pl-3 pr-8 text-xs font-normal text-[#141413] hover:border-[#141413] focus:border-[#141413] focus:outline-hidden transition-colors cursor-pointer w-full max-w-[195px] min-[360px]:max-w-[225px] sm:max-w-none truncate"
        >
          <option value="recommended">Curated / Recommended</option>
          <option value="newest">Newest Arrivals</option>
          <option value="price_asc">Price: Low to High</option>
          <option value="price_desc">Price: High to Low</option>
        </select>
        <span
          className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[#706E6B]"
          aria-hidden="true"
        >
          <svg
            className="h-3.5 w-3.5 fill-none stroke-current"
            viewBox="0 0 24 24"
            strokeWidth="1.5"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M19.5 8.25l-7.5 7.5-7.5-7.5"
            />
          </svg>
        </span>
      </div>
    </div>
  );
}
