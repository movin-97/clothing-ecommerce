'use client';

import React, { useState, useEffect, useTransition } from 'react';
import Image from 'next/image';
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
  type CatalogCollection,
  type CatalogProduct,
  type ProductFilterState,
} from '@/features/products';

interface CollectionClientViewProps {
  collection: CatalogCollection;
  initialProducts: CatalogProduct[];
  initialTotalCount: number;
  initialPageCount: number;
}

export function CollectionClientView({
  collection,
  initialProducts,
  initialTotalCount,
  initialPageCount,
}: CollectionClientViewProps) {
  const [products, setProducts] = useState<CatalogProduct[]>(initialProducts);
  const [isLoading, setIsLoading] = useState(false);
  const [isFilterDrawerOpen, setIsFilterDrawerOpen] = useState(false);
  const [, startTransition] = useTransition();
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(initialTotalCount);
  const [pageCount, setPageCount] = useState(initialPageCount);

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

  const loadProducts = React.useCallback(async () => {
    setIsLoading(true);
    try {
      const result = await getStorefrontProductPage(filters, { page, collectionSlug: collection.slug });
      setProducts(result.products);
      setTotalCount(result.totalCount);
      setPageCount(result.pageCount);
      setPage(result.page);
    } catch {
      setProducts([]);
    } finally {
      setIsLoading(false);
    }
  }, [filters, collection.slug, page]);

  const [hasInteracted, setHasInteracted] = useState(false);

  useEffect(() => {
    if (!hasInteracted) return;
    startTransition(() => {
      loadProducts();
    });
  }, [hasInteracted, loadProducts]);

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
            { label: 'Collections', href: '/collections' },
            { label: collection.title },
          ]}
          className="mb-6"
        />

        {/* Collection Section Header (Immediate Product Visibility) */}
        <div className="mb-8 space-y-2">
          <span className="text-[10px] font-medium tracking-[0.24em] uppercase text-[#9E8975]">
            {collection.season} Lookbook
          </span>
          <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-normal tracking-tight text-[#141413]">
            {collection.title}
          </h1>
          <p className="text-xs sm:text-sm font-light text-[#706E6B] leading-relaxed max-w-2xl pt-1">
            {collection.editorialNarrative}
          </p>
        </div>

        {/* Filter Controls Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4 pb-4 sm:pb-6 mb-2 border-b border-[#E8E5DF]">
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

            <span className="text-xs font-light text-[#706E6B] shrink-0 text-right sm:text-left">
              <strong className="font-medium text-[#141413]">{totalCount}</strong> {totalCount === 1 ? 'Look' : 'Looks'} in this Edit
            </span>
          </div>

          <div className="flex items-center justify-between sm:justify-end w-full sm:w-auto pt-2 sm:pt-0 border-t border-[#E8E5DF]/60 sm:border-t-0">
            <ProductSortSelect
              value={filters.sort}
              onChange={(sort) => handleFilterChange({ sort })}
            />
          </div>
        </div>

        {/* Main Layout: Sidebar + Grid */}
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-4 lg:gap-12 pt-6">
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

          {/* Product Grid Column */}
          <main className="lg:col-span-3">
            {isLoading ? (
              <ProductGridSkeleton count={6} />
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

      {/* Mobile Drawer */}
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
