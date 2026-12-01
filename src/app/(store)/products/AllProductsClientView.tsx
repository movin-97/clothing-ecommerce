'use client';

import React, { useState, useEffect, useTransition } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { Breadcrumb } from '@/components/shared';
import {
  getStorefrontProductPage,
  ProductGrid,
  ProductFilterSidebar,
  ProductFilterDrawer,
  ProductSortSelect,
  ProductGridSkeleton,
  ProductPagination,
  type CatalogProduct,
  type ProductFilterState,
} from '@/features/products';

interface AllProductsClientViewProps {
  initialProducts: CatalogProduct[];
  initialTotalCount: number;
  initialPageCount: number;
}

export function AllProductsClientView({
  initialProducts,
  initialTotalCount,
  initialPageCount,
}: AllProductsClientViewProps) {
  const [products, setProducts] = useState<CatalogProduct[]>(initialProducts);
  const [isLoading, setIsLoading] = useState(false);
  const [isFilterDrawerOpen, setIsFilterDrawerOpen] = useState(false);
  const [hasInteracted, setHasInteracted] = useState(false);
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(initialTotalCount);
  const [pageCount, setPageCount] = useState(initialPageCount);
  const [, startTransition] = useTransition();

  const [filters, setFilters] = useState<ProductFilterState>({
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

  useEffect(() => {
    if (!hasInteracted) return;

    startTransition(async () => {
      setIsLoading(true);
      try {
        const result = await getStorefrontProductPage(filters, { page });
        setProducts(result.products);
        setTotalCount(result.totalCount);
        setPageCount(result.pageCount);
        setPage(result.page);
      } catch {
        setProducts([]);
      } finally {
        setIsLoading(false);
      }
    });
  }, [filters, hasInteracted, page]);

  const handleFilterChange = (newFilters: Partial<ProductFilterState>) => {
    setHasInteracted(true);
    setPage(1);
    setFilters((prev) => ({ ...prev, ...newFilters }));
  };

  const handleResetFilters = () => {
    setHasInteracted(true);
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
      searchQuery: '',
    });
  };

  const activeFilterCount =
    filters.categories.length +
    (filters.varieties?.length ?? 0) +
    (filters.fabrics?.length ?? 0) +
    filters.sizes.length +
    (filters.colors?.length ?? 0) +
    (filters.priceRange ? 1 : 0) +
    (filters.availability === 'in_stock' ? 1 : 0) +
    (filters.searchQuery.trim() ? 1 : 0);

  return (
    <div className="min-h-screen bg-[#FBFBF9] py-8 sm:py-12">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Breadcrumb Navigation */}
        <Breadcrumb
          items={[
            { label: 'Home', href: '/' },
            { label: 'Catalog', href: '/products' },
            { label: 'All Curations' },
          ]}
          className="mb-6"
        />

        {/* Editorial Page Header */}
        <div className="border-b border-[#E8E5DF] pb-8 mb-8 space-y-3">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-1.5 max-w-2xl">
              <span className="text-[10px] font-medium tracking-[0.24em] uppercase text-[#9E8975]">
                Complete Portfolio
              </span>
              <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-normal tracking-tight text-[#141413]">
                All Curations
              </h1>
              <p className="text-xs sm:text-sm font-light text-[#706E6B] leading-relaxed pt-1">
                Explore all Kurtis and Kurti Sets from Elavin Fashion Hub, filtered cleanly by variety, fabric, shade, size, and price tier.
              </p>
            </div>

            {/* Product Count Indicator */}
            <div className="text-xs font-light text-[#706E6B] shrink-0">
              Showing <span className="font-medium text-[#141413]">{totalCount}</span> {totalCount === 1 ? 'garment' : 'garments'}
            </div>
          </div>
        </div>

        {/* Action Controls Bar (Mobile Filter Button & Desktop Sort) */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4 pb-4 sm:pb-6 mb-2 border-b border-[#E8E5DF]">
          {/* Mobile Filter Trigger + Result Count / Helper */}
          <div className="flex items-center justify-between sm:justify-start gap-3 sm:gap-4 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => setIsFilterDrawerOpen(true)}
              className="lg:hidden flex items-center gap-2 border border-[#E8E5DF] bg-[#FFFFFF] px-3.5 py-2 min-h-[38px] text-xs font-medium uppercase tracking-[0.12em] text-[#141413] hover:border-[#141413] transition-colors shrink-0 cursor-pointer"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 stroke-[1.5]" />
              <span>Filters</span>
              {activeFilterCount > 0 && (
                <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#141413] text-[9px] font-medium text-white ml-0.5">
                  {activeFilterCount}
                </span>
              )}
            </button>

            {/* Mobile Count Indicator */}
            <span className="lg:hidden text-xs font-light text-[#706E6B] shrink-0 text-right">
              <strong className="font-medium text-[#141413]">{totalCount}</strong> {totalCount === 1 ? 'garment' : 'garments'}
            </span>

            {/* Desktop Filter Summary Helper */}
            <div className="hidden lg:block text-xs text-[#706E6B] font-light">
              Refine your selection by silhouette, size, or price tier.
            </div>
          </div>

          {/* Sort Selector */}
          <div className="flex items-center justify-between sm:justify-end w-full sm:w-auto pt-2 sm:pt-0 border-t border-[#E8E5DF]/60 sm:border-t-0">
            <ProductSortSelect
              value={filters.sort}
              onChange={(sort) => handleFilterChange({ sort })}
            />
          </div>
        </div>

        {/* Main Content Layout: Sidebar + Product Grid */}
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-4 lg:gap-12">
          {/* Desktop Left Sidebar */}
          <div className="hidden lg:block lg:col-span-1">
            <div className="sticky top-28 bg-[#FFFFFF] border border-[#E8E5DF] p-6 shadow-2xs">
              <ProductFilterSidebar
                filters={filters}
                onFilterChange={handleFilterChange}
                onReset={handleResetFilters}
                availableProducts={initialProducts}
              />
            </div>
          </div>

          {/* Main Product Grid Column */}
          <main className="lg:col-span-3">
            {isLoading ? (
              <ProductGridSkeleton count={8} />
            ) : (
            <ProductGrid
                products={products}
                filters={filters}
                onFilterChange={handleFilterChange}
                onResetFilters={handleResetFilters}
                onOpenMobileFilters={() => setIsFilterDrawerOpen(true)}
              />
            )}
            {!isLoading && <ProductPagination page={page} pageCount={pageCount} totalCount={totalCount} onPageChange={(nextPage) => { setHasInteracted(true); setPage(nextPage); }} />}
          </main>
        </div>
      </div>

      {/* Mobile Slide-Over Filter Drawer */}
      <ProductFilterDrawer
        isOpen={isFilterDrawerOpen}
        onClose={() => setIsFilterDrawerOpen(false)}
        filters={filters}
        onFilterChange={handleFilterChange}
        onReset={handleResetFilters}
        availableProducts={initialProducts}
        productCount={products.length}
      />
    </div>
  );
}
