'use client';

import React from 'react';
import { X, SlidersHorizontal, RefreshCw } from 'lucide-react';
import { ProductCard } from '@/components/storefront/product/ProductCard';
import { Button } from '@/components/shared';
import type {
  CatalogProduct,
  ProductFilterState,
  ProductCategorySlug,
  ProductSize,
} from '../types';

interface ProductGridProps {
  products: CatalogProduct[];
  filters?: ProductFilterState;
  onFilterChange?: (newFilters: Partial<ProductFilterState>) => void;
  onResetFilters?: () => void;
  onOpenMobileFilters?: () => void;
  hideCategoryFilter?: boolean;
}

const CATEGORY_NAMES: Record<string, string> = {
  kurtis: 'Kurtis',
  'kurta-sets': 'Kurta Sets',
  'kurti-sets': 'Kurta Sets',
  others: 'Others',
};

export function ProductGrid({
  products,
  filters,
  onFilterChange,
  onResetFilters,
  onOpenMobileFilters,
  hideCategoryFilter = false,
}: ProductGridProps) {
  const selectedColors = filters?.colors ?? [];
  const selectedVarieties = filters?.varieties ?? [];
  const selectedFabrics = filters?.fabrics ?? [];
  const hasSearch = Boolean(filters?.searchQuery?.trim());

  // Check if any filters are active
  const hasActiveFilters = Boolean(
    filters &&
      ((!hideCategoryFilter && filters.categories.length > 0) ||
        selectedVarieties.length > 0 ||
        selectedFabrics.length > 0 ||
        filters.sizes.length > 0 ||
        selectedColors.length > 0 ||
        filters.priceRange !== null ||
        filters.availability === 'in_stock' ||
        hasSearch)
  );

  const removeCategory = (cat: ProductCategorySlug) => {
    if (!filters || !onFilterChange) return;
    onFilterChange({
      categories: filters.categories.filter((c) => c !== cat),
    });
  };

  const removeVariety = (variety: string) => {
    if (!filters || !onFilterChange) return;
    onFilterChange({
      varieties: selectedVarieties.filter((v) => v !== variety),
    });
  };

  const removeFabric = (fabric: string) => {
    if (!filters || !onFilterChange) return;
    onFilterChange({
      fabrics: selectedFabrics.filter((f) => f !== fabric),
    });
  };

  const removeSize = (size: ProductSize) => {
    if (!filters || !onFilterChange) return;
    onFilterChange({
      sizes: filters.sizes.filter((s) => s !== size),
    });
  };

  const removeColor = (color: string) => {
    if (!filters || !onFilterChange) return;
    onFilterChange({
      colors: selectedColors.filter((c) => c !== color),
    });
  };

  const removePrice = () => {
    if (!onFilterChange) return;
    onFilterChange({ priceRange: null });
  };

  const removeAvailability = () => {
    if (!onFilterChange) return;
    onFilterChange({ availability: 'all' });
  };

  const removeSearch = () => {
    if (!onFilterChange) return;
    onFilterChange({ searchQuery: '' });
  };

  return (
    <div className="space-y-6">
      {/* Active Filter Chips Bar */}
      {hasActiveFilters && filters && (
        <div className="flex flex-wrap items-center gap-2 pt-1 pb-3 max-w-full">
          <span className="text-[11px] font-medium tracking-[0.14em] uppercase text-[#706E6B] mr-1 shrink-0">
            Active:
          </span>

          {/* Categories */}
          {!hideCategoryFilter &&
            filters.categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => removeCategory(cat)}
                className="inline-flex items-center gap-1.5 border border-[#E8E5DF] bg-[#FFFFFF] px-2.5 py-1 text-xs text-[#141413] hover:border-[#141413] transition-colors max-w-full cursor-pointer"
                aria-label={`Remove ${CATEGORY_NAMES[cat] || cat} filter`}
              >
                <span className="truncate">{CATEGORY_NAMES[cat] || cat}</span>
                <X className="h-3 w-3 stroke-[1.5] shrink-0" />
              </button>
            ))}

          {/* Varieties */}
          {selectedVarieties.map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => removeVariety(v)}
              className="inline-flex items-center gap-1.5 border border-[#E8E5DF] bg-[#FFFFFF] px-2.5 py-1 text-xs text-[#141413] hover:border-[#141413] transition-colors max-w-full cursor-pointer"
              aria-label={`Remove variety ${v} filter`}
            >
              <span className="truncate capitalize">{v.replace(/-/g, ' ')}</span>
              <X className="h-3 w-3 stroke-[1.5] shrink-0" />
            </button>
          ))}

          {/* Fabrics */}
          {selectedFabrics.map((fab) => (
            <button
              key={fab}
              type="button"
              onClick={() => removeFabric(fab)}
              className="inline-flex items-center gap-1.5 border border-[#E8E5DF] bg-[#FFFFFF] px-2.5 py-1 text-xs text-[#141413] hover:border-[#141413] transition-colors max-w-full cursor-pointer"
              aria-label={`Remove fabric ${fab} filter`}
            >
              <span className="truncate">Fabric: {fab}</span>
              <X className="h-3 w-3 stroke-[1.5] shrink-0" />
            </button>
          ))}

          {/* Sizes */}
          {filters.sizes.map((size) => (
            <button
              key={size}
              type="button"
              onClick={() => removeSize(size)}
              className="inline-flex items-center gap-1.5 border border-[#E8E5DF] bg-[#FFFFFF] px-2.5 py-1 text-xs text-[#141413] hover:border-[#141413] transition-colors max-w-full cursor-pointer"
              aria-label={`Remove size ${size} filter`}
            >
              <span className="truncate">Size: {size}</span>
              <X className="h-3 w-3 stroke-[1.5] shrink-0" />
            </button>
          ))}

          {/* Colors */}
          {selectedColors.map((color) => (
            <button
              key={color}
              type="button"
              onClick={() => removeColor(color)}
              className="inline-flex items-center gap-1.5 border border-[#E8E5DF] bg-[#FFFFFF] px-2.5 py-1 text-xs text-[#141413] hover:border-[#141413] transition-colors max-w-full cursor-pointer"
              aria-label={`Remove color ${color} filter`}
            >
              <span className="truncate">Color: {color}</span>
              <X className="h-3 w-3 stroke-[1.5] shrink-0" />
            </button>
          ))}

          {/* Search Query */}
          {hasSearch && (
            <button
              type="button"
              onClick={removeSearch}
              className="inline-flex items-center gap-1.5 border border-[#E8E5DF] bg-[#FFFFFF] px-2.5 py-1 text-xs text-[#141413] hover:border-[#141413] transition-colors max-w-full cursor-pointer"
              aria-label="Clear search query"
            >
              <span className="truncate">Search: &ldquo;{filters.searchQuery.trim()}&rdquo;</span>
              <X className="h-3 w-3 stroke-[1.5] shrink-0" />
            </button>
          )}

          {/* Price Range */}
          {filters.priceRange && (
            <button
              type="button"
              onClick={removePrice}
              className="inline-flex items-center gap-1.5 border border-[#E8E5DF] bg-[#FFFFFF] px-2.5 py-1 text-xs text-[#141413] hover:border-[#141413] transition-colors max-w-full cursor-pointer"
              aria-label="Remove price filter"
            >
              <span className="truncate">
                ₹{filters.priceRange[0].toLocaleString('en-IN')} – ₹
                {filters.priceRange[1] >= 999999
                  ? '15,000+'
                  : filters.priceRange[1].toLocaleString('en-IN')}
              </span>
              <X className="h-3 w-3 stroke-[1.5] shrink-0" />
            </button>
          )}

          {/* In Stock */}
          {filters.availability === 'in_stock' && (
            <button
              type="button"
              onClick={removeAvailability}
              className="inline-flex items-center gap-1.5 border border-[#E8E5DF] bg-[#FFFFFF] px-2.5 py-1 text-xs text-[#141413] hover:border-[#141413] transition-colors max-w-full cursor-pointer"
              aria-label="Remove in stock filter"
            >
              <span className="truncate">In Stock Only</span>
              <X className="h-3 w-3 stroke-[1.5] shrink-0" />
            </button>
          )}

          {/* Clear All Link */}
          {onResetFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="text-xs text-[#706E6B] hover:text-[#141413] underline pl-1 py-1 cursor-pointer shrink-0 whitespace-nowrap"
            >
              Clear All
            </button>
          )}
        </div>
      )}

      {/* Empty State */}
      {products.length === 0 ? (
        <div className="py-16 text-center space-y-4 border border-[#E8E5DF] bg-[#FFFFFF] p-8">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#F4F1EA] text-[#706E6B]">
            <SlidersHorizontal className="h-5 w-5 stroke-[1.5]" />
          </div>
          <div className="space-y-1.5">
            <h3 className="font-serif text-xl sm:text-2xl font-normal text-[#141413]">
              No Curations Found
            </h3>
            <p className="text-xs sm:text-sm font-light text-[#706E6B] max-w-md mx-auto leading-relaxed">
              We could not find any garments matching your exact filter selections. Try clearing your filters or exploring our complete collection.
            </p>
          </div>
          <div className="pt-2 flex flex-wrap justify-center gap-3">
            {onResetFilters && (
              <Button
                variant="primary"
                size="md"
                onClick={onResetFilters}
                leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
              >
                Reset All Filters
              </Button>
            )}
            {onOpenMobileFilters && (
              <Button
                variant="outline"
                size="md"
                onClick={onOpenMobileFilters}
                className="lg:hidden"
              >
                Modify Selections
              </Button>
            )}
          </div>
        </div>
      ) : (
        /* Product Grid */
        <div className="grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-6 sm:gap-y-10 md:grid-cols-3 lg:grid-cols-4">
          {products.map((product, idx) => (
            <ProductCard
              key={product.id}
              product={product}
              priority={idx < 4}
            />
          ))}
        </div>
      )}
    </div>
  );
}
