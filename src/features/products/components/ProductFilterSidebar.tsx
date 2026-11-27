'use client';

import React, { useMemo } from 'react';
import { Search } from 'lucide-react';
import { normalizeApprovedFabric } from '../constants/approved-catalog';
import type {
  CatalogProduct,
  ProductCategorySlug,
  ProductSize,
  ProductFilterState,
} from '../types';

interface ProductFilterSidebarProps {
  filters: ProductFilterState;
  onFilterChange: (newFilters: Partial<ProductFilterState>) => void;
  onReset: () => void;
  availableProducts?: CatalogProduct[];
  hideCategoryFilter?: boolean;
  hideVarietyFilter?: boolean;
  className?: string;
}

const DEFAULT_CATEGORY_OPTIONS: { id: ProductCategorySlug; label: string }[] = [
  { id: 'kurtis', label: 'Kurtis' },
  { id: 'kurti-sets', label: 'Kurta Sets' },
];

const CANONICAL_SIZES: ProductSize[] = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];

const PRICE_PRESETS: { label: string; range: [number, number] | null }[] = [
  { label: 'All Prices', range: null },
  { label: 'Under ₹600', range: [0, 599] },
  { label: '₹600 – ₹1,199', range: [600, 1199] },
  { label: '₹1,200 – ₹1,799', range: [1200, 1799] },
  { label: '₹1,800 & Above', range: [1800, 999999] },
];

export function ProductFilterSidebar({
  filters,
  onFilterChange,
  onReset,
  availableProducts,
  hideCategoryFilter = false,
  hideVarietyFilter = false,
  className = '',
}: ProductFilterSidebarProps) {
  const selectedColors = filters.colors ?? [];
  const selectedVarieties = filters.varieties ?? [];
  const selectedFabrics = filters.fabrics ?? [];

  // Derive ONLY facets that actually exist inside the current product set
  const facets = useMemo(() => {
    const source = availableProducts ?? [];
    if (source.length === 0) {
      return {
        categories: DEFAULT_CATEGORY_OPTIONS,
        varieties: [] as { slug: string; name: string }[],
        fabrics: [] as string[],
        colors: [] as { name: string; hex: string }[],
        sizes: CANONICAL_SIZES,
      };
    }

    const catMap = new Map<string, string>();
    const varMap = new Map<string, string>();
    const fabricSet = new Set<string>();
    const colorMap = new Map<string, string>();
    const sizeSet = new Set<ProductSize>();

    for (const p of source) {
      if (p.categoryId) {
        catMap.set(p.categoryId, p.categoryName || p.categoryId);
      }
      if (p.varietySlug && p.varietyName) {
        varMap.set(p.varietySlug, p.varietyName);
      }
      const rawFab = (p.fabric || p.details.fabric || '').trim();
      const approvedFab = normalizeApprovedFabric(rawFab);
      if (approvedFab) {
        fabricSet.add(approvedFab);
      }
      if (p.colors && p.colors.length > 0) {
        for (const c of p.colors) {
          if (c.name && !colorMap.has(c.name)) {
            colorMap.set(c.name, c.hex || '#141413');
          }
          for (const sz of c.sizes ?? []) {
            sizeSet.add(sz);
          }
        }
      } else if (p.colorName && !colorMap.has(p.colorName)) {
        colorMap.set(p.colorName, p.colorHex || '#141413');
      }
      for (const sz of p.availableSizes) {
        sizeSet.add(sz);
      }
    }

    const categories = Array.from(catMap.entries()).map(([id, label]) => ({
      id: id as ProductCategorySlug,
      label,
    }));
    const varieties = Array.from(varMap.entries()).map(([slug, name]) => ({
      slug,
      name,
    }));
    const fabrics = Array.from(fabricSet.values()).sort((a, b) => a.localeCompare(b));
    const colors = Array.from(colorMap.entries()).map(([name, hex]) => ({
      name,
      hex,
    }));
    const sizes = CANONICAL_SIZES.filter((s) => sizeSet.has(s));

    return {
      categories: categories.length > 0 ? categories : DEFAULT_CATEGORY_OPTIONS,
      varieties,
      fabrics,
      colors,
      sizes: sizes.length > 0 ? sizes : CANONICAL_SIZES,
    };
  }, [availableProducts]);

  const activeCount =
    (hideCategoryFilter ? 0 : filters.categories.length) +
    (hideVarietyFilter ? 0 : selectedVarieties.length) +
    selectedFabrics.length +
    filters.sizes.length +
    selectedColors.length +
    (filters.priceRange ? 1 : 0) +
    (filters.availability === 'in_stock' ? 1 : 0) +
    (filters.searchQuery.trim() ? 1 : 0);

  const toggleCategory = (cat: ProductCategorySlug) => {
    const exists = filters.categories.includes(cat);
    const updated = exists
      ? filters.categories.filter((c) => c !== cat)
      : [...filters.categories, cat];
    onFilterChange({ categories: updated });
  };

  const toggleVariety = (varietySlug: string) => {
    const exists = selectedVarieties.includes(varietySlug);
    const updated = exists
      ? selectedVarieties.filter((v) => v !== varietySlug)
      : [...selectedVarieties, varietySlug];
    onFilterChange({ varieties: updated });
  };

  const toggleFabric = (fabric: string) => {
    const exists = selectedFabrics.includes(fabric);
    const updated = exists
      ? selectedFabrics.filter((f) => f !== fabric)
      : [...selectedFabrics, fabric];
    onFilterChange({ fabrics: updated });
  };

  const toggleSize = (size: ProductSize) => {
    const exists = filters.sizes.includes(size);
    const updated = exists
      ? filters.sizes.filter((s) => s !== size)
      : [...filters.sizes, size];
    onFilterChange({ sizes: updated });
  };

  const toggleColor = (colorName: string) => {
    const exists = selectedColors.includes(colorName);
    const updated = exists
      ? selectedColors.filter((c) => c !== colorName)
      : [...selectedColors, colorName];
    onFilterChange({ colors: updated });
  };

  const setPrice = (range: [number, number] | null) => {
    onFilterChange({ priceRange: range });
  };

  const toggleInStock = (checked: boolean) => {
    onFilterChange({ availability: checked ? 'in_stock' : 'all' });
  };

  return (
    <aside aria-label="Catalog filters" className={`space-y-6 ${className}`}>
      {/* Header with Active Count & Clear */}
      <div className="flex items-center justify-between pb-3 border-b border-[#E8E5DF]">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold tracking-[0.14em] uppercase text-[#141413]">
            Filters
          </span>
          {activeCount > 0 && (
            <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#141413] text-[9px] font-semibold text-white">
              {activeCount}
            </span>
          )}
        </div>
        {activeCount > 0 && (
          <button
            type="button"
            onClick={onReset}
            className="text-xs font-medium text-[#55534E] hover:text-[#141413] underline transition-colors cursor-pointer"
          >
            Clear All
          </button>
        )}
      </div>

      {/* Inline Search */}
      <div className="space-y-2">
        <label
          htmlFor="sidebar-catalog-search"
          className="text-[11px] font-semibold tracking-[0.14em] uppercase text-[#55534E] block"
        >
          Search Pieces
        </label>
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#706E6B]" />
          <input
            id="sidebar-catalog-search"
            type="search"
            value={filters.searchQuery}
            onChange={(e) => onFilterChange({ searchQuery: e.target.value })}
            placeholder="Kurti, fabric, shade, SKU..."
            className="w-full h-9 pl-8 pr-3 border border-[#E8E5DF] bg-[#FBFBF9] text-xs text-[#141413] placeholder-[#706E6B] focus:border-[#141413] focus:outline-hidden"
          />
        </div>
      </div>

      {/* Category Section */}
      {!hideCategoryFilter && facets.categories.length > 0 && (
        <fieldset className="space-y-3">
          <legend className="text-[11px] font-semibold tracking-[0.14em] uppercase text-[#55534E]">
            Category
          </legend>
          <div className="space-y-2 pt-1">
            {facets.categories.map((cat) => {
              const checked = filters.categories.includes(cat.id);
              return (
                <label
                  key={cat.id}
                  className="flex items-center gap-2.5 text-xs text-[#141413] hover:text-[#9E8975] cursor-pointer select-none transition-colors"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleCategory(cat.id)}
                    className="h-3.5 w-3.5 rounded-none border-[#E8E5DF] text-[#141413] focus:ring-0 focus:ring-offset-0 cursor-pointer accent-[#141413]"
                  />
                  <span>{cat.label}</span>
                </label>
              );
            })}
          </div>
        </fieldset>
      )}

      {/* Variety Section (derived from current products) */}
      {!hideVarietyFilter && facets.varieties.length > 0 && (
        <fieldset className="space-y-3">
          <legend className="text-[11px] font-semibold tracking-[0.14em] uppercase text-[#55534E]">
            Variety
          </legend>
          <div className="space-y-2 pt-1">
            {facets.varieties.map((v) => {
              const checked = selectedVarieties.includes(v.slug);
              return (
                <label
                  key={v.slug}
                  className="flex items-center gap-2.5 text-xs text-[#141413] hover:text-[#9E8975] cursor-pointer select-none transition-colors"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleVariety(v.slug)}
                    className="h-3.5 w-3.5 rounded-none border-[#E8E5DF] text-[#141413] focus:ring-0 focus:ring-offset-0 cursor-pointer accent-[#141413]"
                  />
                  <span className="truncate">{v.name}</span>
                </label>
              );
            })}
          </div>
        </fieldset>
      )}

      {/* Fabric Section (derived from current products) */}
      {facets.fabrics.length > 0 && (
        <fieldset className="space-y-3">
          <legend className="text-[11px] font-semibold tracking-[0.14em] uppercase text-[#55534E]">
            Fabric
          </legend>
          <div className="space-y-2 pt-1">
            {facets.fabrics.map((fab) => {
              const checked = selectedFabrics.includes(fab);
              return (
                <label
                  key={fab}
                  className="flex items-center gap-2.5 text-xs text-[#141413] hover:text-[#9E8975] cursor-pointer select-none transition-colors"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleFabric(fab)}
                    className="h-3.5 w-3.5 rounded-none border-[#E8E5DF] text-[#141413] focus:ring-0 focus:ring-offset-0 cursor-pointer accent-[#141413]"
                  />
                  <span className="truncate">{fab}</span>
                </label>
              );
            })}
          </div>
        </fieldset>
      )}

      {/* Color Section (derived exclusively from current products) */}
      {facets.colors.length > 0 && (
        <fieldset className="space-y-3">
          <legend className="text-[11px] font-semibold tracking-[0.14em] uppercase text-[#55534E]">
            Color
          </legend>
          <div className="grid grid-cols-2 gap-2 pt-1 max-h-56 overflow-y-auto pr-0.5">
            {facets.colors.map((color) => {
              const isSelected = selectedColors.includes(color.name);
              return (
                <button
                  key={color.name}
                  type="button"
                  onClick={() => toggleColor(color.name)}
                  aria-pressed={isSelected}
                  className={`flex items-center gap-2 px-2 py-1.5 text-xs border transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-[#141413] bg-[#F4F1EA] font-medium text-[#141413]'
                      : 'border-[#E8E5DF] bg-white text-[#55534E] hover:border-[#141413] hover:text-[#141413]'
                  }`}
                >
                  <span
                    className="h-3 w-3 rounded-full border border-black/15 shrink-0"
                    style={{ backgroundColor: color.hex }}
                  />
                  <span className="truncate">{color.name}</span>
                </button>
              );
            })}
          </div>
        </fieldset>
      )}

      {/* Size Section */}
      <fieldset className="space-y-3">
        <legend className="text-[11px] font-semibold tracking-[0.14em] uppercase text-[#55534E]">
          Size
        </legend>
        <div className="flex flex-wrap gap-1.5 pt-1">
          {facets.sizes.map((size) => {
            const isSelected = filters.sizes.includes(size);
            return (
              <button
                key={size}
                type="button"
                onClick={() => toggleSize(size)}
                aria-pressed={isSelected}
                className={`min-w-[36px] min-h-[32px] px-2.5 py-1 text-xs font-medium uppercase border transition-all duration-150 cursor-pointer ${
                  isSelected
                    ? 'border-[#141413] bg-[#141413] text-white shadow-xs'
                    : 'border-[#E8E5DF] bg-[#FFFFFF] text-[#141413] hover:border-[#141413]'
                }`}
              >
                {size}
              </button>
            );
          })}
        </div>
      </fieldset>

      {/* Price Range Section */}
      <fieldset className="space-y-3">
        <legend className="text-[11px] font-semibold tracking-[0.14em] uppercase text-[#55534E]">
          Price (INR)
        </legend>
        <div className="space-y-2 pt-1">
          {PRICE_PRESETS.map((preset, idx) => {
            const isSelected =
              (!preset.range && !filters.priceRange) ||
              (preset.range &&
                filters.priceRange &&
                preset.range[0] === filters.priceRange[0] &&
                preset.range[1] === filters.priceRange[1]);

            return (
              <label
                key={idx}
                className="flex items-center gap-2.5 text-xs text-[#141413] hover:text-[#9E8975] cursor-pointer select-none transition-colors"
              >
                <input
                  type="radio"
                  name="price-preset"
                  checked={Boolean(isSelected)}
                  onChange={() => setPrice(preset.range)}
                  className="h-3.5 w-3.5 border-[#E8E5DF] text-[#141413] focus:ring-0 focus:ring-offset-0 cursor-pointer accent-[#141413]"
                />
                <span>{preset.label}</span>
              </label>
            );
          })}
        </div>
      </fieldset>

      {/* Availability Section */}
      <fieldset className="space-y-3 pt-2 border-t border-[#E8E5DF]">
        <legend className="text-[11px] font-semibold tracking-[0.14em] uppercase text-[#55534E]">
          Availability
        </legend>
        <label className="flex items-center gap-2.5 text-xs text-[#141413] hover:text-[#9E8975] cursor-pointer select-none transition-colors pt-1">
          <input
            type="checkbox"
            checked={filters.availability === 'in_stock'}
            onChange={(e) => toggleInStock(e.target.checked)}
            className="h-3.5 w-3.5 rounded-none border-[#E8E5DF] text-[#141413] focus:ring-0 focus:ring-offset-0 cursor-pointer accent-[#141413]"
          />
          <span>In Stock Only</span>
        </label>
      </fieldset>
    </aside>
  );
}
