'use client';

import React, { useState, useEffect, useTransition } from 'react';
import { SlidersHorizontal, Search } from 'lucide-react';
import { Breadcrumb } from '@/components/shared';
import {
  getCatalogProducts,
  ProductGrid,
  ProductFilterSidebar,
  ProductFilterDrawer,
  ProductSortSelect,
  ProductGridSkeleton,
  type CatalogCategory,
  type CatalogProduct,
  type CatalogVariety,
  type ProductFilterState,
} from '@/features/products';

interface CategoryClientViewProps {
  category: CatalogCategory;
  varieties?: CatalogVariety[];
  allCategoryProducts: CatalogProduct[];
  initialProducts: CatalogProduct[];
  initialVariety?: string;
}

export function CategoryClientView({
  category,
  varieties = [],
  allCategoryProducts,
  initialProducts,
  initialVariety = '',
}: CategoryClientViewProps) {
  const [products, setProducts] = useState<CatalogProduct[]>(initialProducts);
  const [isLoading, setIsLoading] = useState(false);
  const [isFilterDrawerOpen, setIsFilterDrawerOpen] = useState(false);
  const [, startTransition] = useTransition();

  const [filters, setFilters] = useState<ProductFilterState>({
    categories: [category.slug],
    varieties: initialVariety ? [initialVariety] : [],
    fabrics: [],
    sizes: [],
    colors: [],
    priceRange: null,
    availability: 'all',
    sort: 'recommended',
    searchQuery: '',
  });

  const [hasInteracted, setHasInteracted] = useState(false);

  const loadProducts = React.useCallback(async () => {
    setIsLoading(true);
    try {
      const result = await getCatalogProducts(
        { ...filters, categories: [category.slug] },
        60
      );
      setProducts(result.products);
    } catch {
      setProducts([]);
    } finally {
      setIsLoading(false);
    }
  }, [filters, category.slug]);

  useEffect(() => {
    if (!hasInteracted) return;
    startTransition(() => {
      loadProducts();
    });
  }, [hasInteracted, loadProducts]);

  const handleFilterChange = (newFilters: Partial<ProductFilterState>) => {
    setHasInteracted(true);
    setFilters((prev) => ({ ...prev, ...newFilters }));
  };

  const handleResetFilters = () => {
    setHasInteracted(true);
    setFilters({
      categories: [category.slug],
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

  const selectedVarieties = filters.varieties ?? [];
  const selectedFabrics = filters.fabrics ?? [];

  const activeFilterCount =
    selectedVarieties.length +
    selectedFabrics.length +
    filters.sizes.length +
    (filters.colors?.length ?? 0) +
    (filters.priceRange ? 1 : 0) +
    (filters.availability === 'in_stock' ? 1 : 0) +
    (filters.searchQuery.trim() ? 1 : 0);

  return (
    <div className="min-h-screen bg-[#FBFBF9] py-8 sm:py-10">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <Breadcrumb
          items={[
            { label: 'Home', href: '/' },
            { label: 'Categories', href: '/categories' },
            { label: category.name },
          ]}
          className="mb-5"
        />

        {/* Compact Editorial Header */}
        <div className="mb-6 border-b border-[#E8E5DF] pb-5 space-y-2">
          <span className="text-[11px] font-medium tracking-[0.2em] uppercase text-[#9E8975]">
            {category.headline || 'Curated Selection'}
          </span>
          <h1 className="font-serif text-3xl sm:text-4xl font-normal tracking-tight text-[#141413]">
            {category.name}
          </h1>
          {category.description && (
            <p className="text-xs sm:text-sm text-[#55534E] leading-relaxed max-w-2xl">
              {category.description}
            </p>
          )}

          {/* Quick Variety Switcher Pills */}
          {varieties.length > 0 && (
            <div className="pt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleFilterChange({ varieties: [] })}
                className={`px-3 py-1.5 text-xs border transition-colors cursor-pointer ${
                  selectedVarieties.length === 0
                    ? 'border-[#141413] bg-[#141413] text-white'
                    : 'border-[#E8E5DF] bg-white text-[#141413] hover:border-[#141413]'
                }`}
              >
                All {category.name}
              </button>
              {varieties.map((v) => {
                const isActive =
                  selectedVarieties.length === 1 && selectedVarieties[0] === v.slug;
                return (
                  <button
                    key={v.slug}
                    type="button"
                    onClick={() =>
                      handleFilterChange({
                        varieties: isActive ? [] : [v.slug],
                      })
                    }
                    className={`px-3 py-1.5 text-xs border transition-colors cursor-pointer ${
                      isActive
                        ? 'border-[#141413] bg-[#141413] text-white'
                        : 'border-[#E8E5DF] bg-white text-[#55534E] hover:border-[#141413] hover:text-[#141413]'
                    }`}
                  >
                    {v.name}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Action Controls Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4 pb-4 mb-2 border-b border-[#E8E5DF]">
          <div className="flex items-center justify-between sm:justify-start gap-3 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => setIsFilterDrawerOpen(true)}
              className="lg:hidden flex items-center gap-2 border border-[#E8E5DF] bg-[#FFFFFF] px-3.5 py-2 min-h-[40px] text-xs font-medium uppercase tracking-[0.12em] text-[#141413] hover:border-[#141413] transition-colors shrink-0 cursor-pointer"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 stroke-[1.5]" />
              <span>Filters</span>
              {activeFilterCount > 0 && (
                <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#141413] text-[9px] font-medium text-white ml-0.5">
                  {activeFilterCount}
                </span>
              )}
            </button>

            <span className="text-xs text-[#55534E] shrink-0">
              Showing <strong className="font-semibold text-[#141413]">{products.length}</strong>{' '}
              {products.length === 1 ? 'piece' : 'pieces'}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between sm:justify-end gap-3 w-full sm:w-auto pt-2 sm:pt-0 border-t border-[#E8E5DF]/60 sm:border-t-0">
            <div className="relative flex-1 sm:flex-none sm:w-52">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#706E6B]" />
              <input
                type="search"
                value={filters.searchQuery}
                onChange={(e) => handleFilterChange({ searchQuery: e.target.value })}
                placeholder={`Search ${category.name.toLowerCase()}...`}
                className="w-full h-9 pl-8 pr-3 border border-[#E8E5DF] bg-white text-xs text-[#141413] placeholder-[#706E6B] focus:border-[#141413] focus:outline-hidden"
              />
            </div>

            <ProductSortSelect
              value={filters.sort}
              onChange={(sort) => handleFilterChange({ sort })}
            />
          </div>
        </div>

        {/* Main Layout: Sidebar + Grid */}
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-4 lg:gap-10 pt-6">
          <div className="hidden lg:block lg:col-span-1">
            <div className="sticky top-28 bg-[#FFFFFF] border border-[#E8E5DF] p-6 shadow-2xs">
              <ProductFilterSidebar
                filters={filters}
                onFilterChange={handleFilterChange}
                onReset={handleResetFilters}
                availableProducts={allCategoryProducts}
                hideCategoryFilter={true}
              />
            </div>
          </div>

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
                hideCategoryFilter={true}
              />
            )}
          </main>
        </div>
      </div>

      <ProductFilterDrawer
        isOpen={isFilterDrawerOpen}
        onClose={() => setIsFilterDrawerOpen(false)}
        filters={filters}
        onFilterChange={handleFilterChange}
        onReset={handleResetFilters}
        availableProducts={allCategoryProducts}
        hideCategoryFilter={true}
        productCount={products.length}
      />
    </div>
  );
}
