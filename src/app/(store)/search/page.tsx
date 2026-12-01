'use client';

import React, { useState, useEffect, useTransition, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Search, X, ArrowRight, SlidersHorizontal } from 'lucide-react';
import { Breadcrumb, Button } from '@/components/shared';
import {
  getStorefrontProductPage,
  ProductGrid,
  ProductSortSelect,
  ProductFilterDrawer,
  ProductGridSkeleton,
  ProductPagination,
  type CatalogProduct,
  type ProductFilterState,
} from '@/features/products';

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
  const [totalCount, setTotalCount] = useState(0);
  const [pageCount, setPageCount] = useState(0);
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [, startTransition] = useTransition();

  // Debounce input to update URL cleanly
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchQuery);
      setFilters((prev) => ({ ...prev, searchQuery }));
      setPage(1);
      if (searchQuery.trim() !== initialQuery.trim()) {
        const params = new URLSearchParams();
        if (searchQuery.trim()) params.set('q', searchQuery.trim());
        router.replace(params.toString() ? `/search?${params.toString()}` : '/search');
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery, router, initialQuery]);

  // Filters and sorting are applied in PostgreSQL before selecting the page.
  useEffect(() => {
    let isCancelled = false;
    startTransition(async () => {
      setIsLoading(true);
      try {
        const result = await getStorefrontProductPage(filters, { page });
        if (!isCancelled) {
          setBaseProducts(result.products);
          setTotalCount(result.totalCount);
          setPageCount(result.pageCount);
          setPage(result.page);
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
  }, [filters, page]);

  const products = baseProducts;

  const handleFilterChange = (newFilters: Partial<ProductFilterState>) => {
    if (typeof newFilters.searchQuery === 'string' && newFilters.searchQuery !== searchQuery) {
      setSearchQuery(newFilters.searchQuery);
    }
    setFilters((prev) => ({ ...prev, ...newFilters }));
    setPage(1);
  };

  const handleResetFilters = () => {
    setPage(1);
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
    setPage(1);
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

  return (
    <div className="min-h-screen bg-[#FBFBF9] py-8 sm:py-10">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Breadcrumb */}
        <Breadcrumb
          items={[
            { label: 'Home', href: '/' },
            { label: 'Search' },
            ...(debouncedQuery ? [{ label: `"${debouncedQuery}"` }] : []),
          ]}
          className="mb-6"
        />

        {/* Clean Search Header & Input */}
        <div className="mx-auto max-w-2xl text-center space-y-4 mb-8">
          <h1 className="font-serif text-3xl sm:text-4xl font-normal tracking-tight text-[#141413]">
            Search the Collection
          </h1>

          {/* Search Input Bar */}
          <div className="relative flex items-center">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search Kurtis, Kurta Sets, variety, fabric, color, size, or SKU..."
              aria-label="Search products"
              className="w-full border border-[#E8E5DF] bg-[#FFFFFF] py-3 pl-10 pr-10 text-sm text-[#141413] placeholder-[#706E6B] shadow-2xs focus:border-[#141413] focus:outline-hidden transition-colors"
            />
            <Search className="absolute left-3.5 h-4 w-4 text-[#706E6B] pointer-events-none stroke-[1.5]" />
            {searchQuery && (
              <button
                type="button"
                onClick={handleClear}
                aria-label="Clear search input"
                className="absolute right-3 text-[#706E6B] hover:text-[#141413] p-1.5 transition-colors cursor-pointer"
              >
                <X className="h-4 w-4 stroke-[1.5]" />
              </button>
            )}
          </div>
        </div>

        {/* Results Header / Action Toolbar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 mb-6 border-b border-[#E8E5DF]">
          {/* Result Count Indicator */}
          <div className="text-xs font-light text-[#706E6B]">
            {debouncedQuery ? (
              <span>
                Found <strong className="font-medium text-[#141413]">{totalCount}</strong>{' '}
                {totalCount === 1 ? 'result' : 'results'} for{' '}
                <strong className="font-medium text-[#141413]">&ldquo;{debouncedQuery}&rdquo;</strong>
              </span>
            ) : (
              <span>
                Showing <strong className="font-medium text-[#141413]">{totalCount}</strong>{' '}
                {totalCount === 1 ? 'garment' : 'garments'}
              </span>
            )}
          </div>

          {/* Toolbar Actions: Single Filters Button + Sort Select */}
          <div className="flex items-center justify-between sm:justify-end gap-3 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => setIsFilterDrawerOpen(true)}
              aria-label="Open filter options"
              className="flex items-center justify-center gap-2 border border-[#E8E5DF] bg-[#FFFFFF] px-3.5 py-2 min-h-[40px] text-xs font-medium uppercase tracking-[0.12em] text-[#141413] hover:border-[#141413] transition-colors cursor-pointer shrink-0"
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
            <div className="border border-[#E8E5DF] bg-[#FFFFFF] p-6 sm:p-10 text-center space-y-5 max-w-xl mx-auto shadow-2xs">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#F4F1EA] text-[#706E6B]">
                <Search className="h-5 w-5 stroke-[1.25]" />
              </div>

              <div className="space-y-1.5">
                <h2 className="font-serif text-2xl font-normal text-[#141413]">
                  No products found
                </h2>
                <p className="text-xs sm:text-sm font-light text-[#706E6B] leading-relaxed">
                  No garments matched your current search or applied filters.
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                {searchQuery && (
                  <Button variant="outline" size="sm" onClick={handleClear}>
                    Clear Search
                  </Button>
                )}
                {activeFilterCount > 0 && (
                  <Button variant="outline" size="sm" onClick={handleResetFilters}>
                    Remove Filters
                  </Button>
                )}
                <Link href="/products">
                  <Button variant="primary" size="sm">
                    View All Products
                  </Button>
                </Link>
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
                  <span className="text-xs font-medium text-[#141413]">Kurta Sets</span>
                  <ArrowRight className="h-3 w-3 text-[#706E6B] group-hover:translate-x-0.5 transition-transform" />
                </Link>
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
          {!isLoading && products.length > 0 && <ProductPagination page={page} pageCount={pageCount} totalCount={totalCount} onPageChange={setPage} />}
        </main>

        {/* Responsive Filter Drawer (All dynamic options inside Filters) */}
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
