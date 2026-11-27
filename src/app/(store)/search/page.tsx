'use client';

import React, { useState, useEffect, useTransition, useMemo, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Search, X, ArrowRight, SlidersHorizontal } from 'lucide-react';
import { Breadcrumb, Button } from '@/components/shared';
import {
  getCatalogProducts,
  filterAndSortProducts,
  ProductGrid,
  ProductSortSelect,
  ProductFilterDrawer,
  ProductGridSkeleton,
  type CatalogProduct,
  type ProductFilterState,
} from '@/features/products';

const POPULAR_SEARCHES = [
  'Printed Straight Kurti',
  'Chikankari Kurti',
  'Pure Cotton',
  'Cotton / Modal',
  'Kurta + Palazzo Set',
  'Embroidered 3-Piece',
  'Sharara Kurta Set',
];

interface SearchContentProps {
  initialQuery: string;
}

function SearchContent({ initialQuery }: SearchContentProps) {
  const router = useRouter();

  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [debouncedQuery, setDebouncedQuery] = useState(initialQuery);
  const [filters, setFilters] = useState<ProductFilterState>({
    categories: [],
    varieties: [],
    fabrics: [],
    sizes: [],
    colors: [],
    priceRange: null,
    availability: 'all',
    sort: 'recommended',
    searchQuery: initialQuery,
  });
  const [isFilterDrawerOpen, setIsFilterDrawerOpen] = useState(false);

  const [baseProducts, setBaseProducts] = useState<CatalogProduct[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [, startTransition] = useTransition();

  // Debounce input to update URL cleanly
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchQuery);
      setFilters((prev) => ({ ...prev, searchQuery }));
      if (searchQuery.trim() !== initialQuery.trim()) {
        const params = new URLSearchParams();
        if (searchQuery.trim()) params.set('q', searchQuery.trim());
        router.replace(params.toString() ? `/search?${params.toString()}` : '/search');
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery, router, initialQuery]);

  // Fetch base search results from Supabase whenever debounced query changes
  useEffect(() => {
    let isCancelled = false;
    startTransition(async () => {
      setIsLoading(true);
      try {
        const result = await getCatalogProducts(
          { searchQuery: debouncedQuery },
          60
        );
        if (!isCancelled) {
          setBaseProducts(result.products);
        }
      } catch {
        if (!isCancelled) {
          setBaseProducts([]);
        }
      } finally {
        if (!isCancelled) {
          setIsLoading(false);
        }
      }
    });

    return () => {
      isCancelled = true;
    };
  }, [debouncedQuery]);

  // Apply facet filters dynamically over the live query results
  const products = useMemo(() => {
    return filterAndSortProducts(baseProducts, {
      ...filters,
      searchQuery: '',
    });
  }, [baseProducts, filters]);

  const handleFilterChange = (newFilters: Partial<ProductFilterState>) => {
    if (typeof newFilters.searchQuery === 'string' && newFilters.searchQuery !== searchQuery) {
      setSearchQuery(newFilters.searchQuery);
    }
    setFilters((prev) => ({ ...prev, ...newFilters }));
  };

  const handleResetFilters = () => {
    setFilters({
      categories: [],
      varieties: [],
      fabrics: [],
      sizes: [],
      colors: [],
      priceRange: null,
      availability: 'all',
      sort: 'recommended',
      searchQuery: debouncedQuery,
    });
  };

  const activeFilterCount =
    filters.categories.length +
    (filters.varieties?.length ?? 0) +
    (filters.fabrics?.length ?? 0) +
    filters.sizes.length +
    (filters.colors?.length ?? 0) +
    (filters.priceRange ? 1 : 0) +
    (filters.availability === 'in_stock' ? 1 : 0);

  const handleClear = () => {
    setSearchQuery('');
    setDebouncedQuery('');
    setFilters({
      categories: [],
      varieties: [],
      fabrics: [],
      sizes: [],
      colors: [],
      priceRange: null,
      availability: 'all',
      sort: 'recommended',
      searchQuery: '',
    });
    router.replace('/search');
  };

  const handleSelectSuggestion = (suggestion: string) => {
    setSearchQuery(suggestion);
    setDebouncedQuery(suggestion);
    setFilters((prev) => ({ ...prev, searchQuery: suggestion }));
    router.replace(`/search?q=${encodeURIComponent(suggestion)}`);
  };

  return (
    <div className="min-h-screen bg-[#FBFBF9] py-8 sm:py-12">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Breadcrumb */}
        <Breadcrumb
          items={[
            { label: 'Home', href: '/' },
            { label: 'Search' },
            ...(debouncedQuery ? [{ label: `"${debouncedQuery}"` }] : []),
          ]}
          className="mb-8"
        />

        {/* Search Header & Input Box */}
        <div className="mx-auto max-w-2xl text-center space-y-4 sm:space-y-6 mb-10 sm:mb-12">
          <div className="space-y-2 text-center">
            <span className="text-[10px] font-medium tracking-[0.24em] uppercase text-[#9E8975] block">
              Elavin Catalog
            </span>
            <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-normal tracking-tight text-[#141413]">
              Search the Collection
            </h1>
            <p className="text-xs sm:text-sm font-light text-[#706E6B] leading-relaxed max-w-lg mx-auto">
              Search Kurtis and Kurti Sets by name, variety, fabric, color shade, size, or SKU.
            </p>
          </div>

          {/* Search Input Bar */}
          <div className="relative flex items-center">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search kurtis, chikankari, pure cotton, sharara, Crimson Red..."
              autoFocus
              className="w-full border border-[#E8E5DF] bg-[#FFFFFF] py-3.5 pl-11 pr-10 text-sm text-[#141413] placeholder-[#706E6B] shadow-xs focus:border-[#141413] focus:outline-hidden transition-colors"
            />
            <Search className="absolute left-3.5 h-4 w-4 text-[#706E6B] pointer-events-none stroke-[1.5]" />
            {searchQuery && (
              <button
                type="button"
                onClick={handleClear}
                aria-label="Clear search input"
                className="absolute right-3.5 text-[#706E6B] hover:text-[#141413] p-1 transition-colors cursor-pointer"
              >
                <X className="h-4 w-4 stroke-[1.5]" />
              </button>
            )}
          </div>

          {/* Quick Suggestions Chips */}
          <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1">
            <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#706E6B] mr-1">
              Suggestions:
            </span>
            {POPULAR_SEARCHES.map((term) => (
              <button
                key={term}
                type="button"
                onClick={() => handleSelectSuggestion(term)}
                className="border border-[#E8E5DF] bg-[#FFFFFF] px-2.5 py-1 text-[11px] font-light text-[#141413] hover:border-[#141413] hover:text-[#9E8975] transition-colors cursor-pointer"
              >
                {term}
              </button>
            ))}
          </div>
        </div>

        {/* Results Header / Action Toolbar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 mb-8 border-b border-[#E8E5DF]">
          {/* Result Count Indicator */}
          <div className="text-xs font-light text-[#706E6B]">
            {debouncedQuery ? (
              <span>
                Found <strong className="font-medium text-[#141413]">{products.length}</strong>{' '}
                {products.length === 1 ? 'result' : 'results'} for{' '}
                <strong className="font-medium text-[#141413]">&ldquo;{debouncedQuery}&rdquo;</strong>
              </span>
            ) : (
              <span>
                Showing all <strong className="font-medium text-[#141413]">{products.length}</strong> catalog garments
              </span>
            )}
          </div>

          {/* Toolbar Actions: Filter Button + Sort Select */}
          <div className="flex items-center justify-between sm:justify-end gap-3 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => setIsFilterDrawerOpen(true)}
              aria-label="Open filter options"
              className="flex items-center justify-center gap-2 border border-[#E8E5DF] bg-[#FFFFFF] px-3.5 py-2 min-h-[40px] text-xs font-medium uppercase tracking-[0.12em] text-[#141413] hover:border-[#141413] transition-colors cursor-pointer"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 stroke-[1.5]" />
              <span>Filters</span>
              {activeFilterCount > 0 && (
                <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#141413] text-[9px] font-medium text-white ml-0.5">
                  {activeFilterCount}
                </span>
              )}
            </button>

            <ProductSortSelect
              value={filters.sort}
              onChange={(newSort) => handleFilterChange({ sort: newSort })}
            />
          </div>
        </div>

        {/* Main Search Results Area */}
        <main>
          {isLoading ? (
            <ProductGridSkeleton count={8} />
          ) : products.length === 0 ? (
            <div className="border border-[#E8E5DF] bg-[#FFFFFF] p-8 sm:p-12 text-center space-y-6 max-w-xl mx-auto shadow-xs">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#F4F1EA] text-[#706E6B]">
                <Search className="h-6 w-6 stroke-[1.25]" />
              </div>

              <div className="space-y-2">
                <h2 className="font-serif text-2xl font-normal text-[#141413]">
                  No Matching Garments Found
                </h2>
                <p className="text-xs sm:text-sm font-light text-[#706E6B] leading-relaxed">
                  We could not locate any pieces matching your current search or filters. Try clearing filters or browse our core categories below.
                </p>
              </div>

              {/* Category Quick Links */}
              <div className="pt-2 grid grid-cols-2 gap-3 text-left">
                <Link
                  href="/category/kurtis"
                  className="p-3 border border-[#E8E5DF] hover:border-[#141413] transition-colors group flex items-center justify-between"
                >
                  <span className="text-xs font-medium text-[#141413]">Kurtis</span>
                  <ArrowRight className="h-3 w-3 text-[#706E6B] group-hover:translate-x-0.5 transition-transform" />
                </Link>
                <Link
                  href="/category/kurti-sets"
                  className="p-3 border border-[#E8E5DF] hover:border-[#141413] transition-colors group flex items-center justify-between"
                >
                  <span className="text-xs font-medium text-[#141413]">Kurti Sets</span>
                  <ArrowRight className="h-3 w-3 text-[#706E6B] group-hover:translate-x-0.5 transition-transform" />
                </Link>
                <Link
                  href="/collections/new-arrivals"
                  className="p-3 border border-[#E8E5DF] hover:border-[#141413] transition-colors group flex items-center justify-between"
                >
                  <span className="text-xs font-medium text-[#141413]">New Arrivals</span>
                  <ArrowRight className="h-3 w-3 text-[#706E6B] group-hover:translate-x-0.5 transition-transform" />
                </Link>
                <Link
                  href="/collections"
                  className="p-3 border border-[#E8E5DF] hover:border-[#141413] transition-colors group flex items-center justify-between"
                >
                  <span className="text-xs font-medium text-[#141413]">Collections</span>
                  <ArrowRight className="h-3 w-3 text-[#706E6B] group-hover:translate-x-0.5 transition-transform" />
                </Link>
              </div>

              <div className="pt-2">
                <Button variant="outline" size="md" onClick={handleClear}>
                  View Complete Catalog
                </Button>
              </div>
            </div>
          ) : (
            <ProductGrid
              products={products}
              filters={filters}
              onFilterChange={handleFilterChange}
              onResetFilters={handleResetFilters}
              onOpenMobileFilters={() => setIsFilterDrawerOpen(true)}
            />
          )}
        </main>

        {/* Mobile/Slide-over Filter Drawer */}
        <ProductFilterDrawer
          isOpen={isFilterDrawerOpen}
          onClose={() => setIsFilterDrawerOpen(false)}
          filters={filters}
          onFilterChange={handleFilterChange}
          onReset={handleResetFilters}
          availableProducts={baseProducts}
          productCount={products.length}
        />
      </div>
    </div>
  );
}

function SearchContentWrapper() {
  const searchParams = useSearchParams();
  const query = searchParams.get('q') || '';
  return <SearchContent key={query} initialQuery={query} />;
}

export default function SearchPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#FBFBF9] py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
          <ProductGridSkeleton count={8} />
        </div>
      }
    >
      <SearchContentWrapper />
    </Suspense>
  );
}
