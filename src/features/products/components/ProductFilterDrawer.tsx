'use client';

import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { Button } from '@/components/shared';
import { ProductFilterSidebar } from './ProductFilterSidebar';
import type { CatalogProduct, ProductFilterState } from '../types';

interface ProductFilterDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  filters: ProductFilterState;
  onFilterChange: (newFilters: Partial<ProductFilterState>) => void;
  onReset: () => void;
  availableProducts?: CatalogProduct[];
  hideCategoryFilter?: boolean;
  hideVarietyFilter?: boolean;
  productCount: number;
}

export function ProductFilterDrawer({
  isOpen,
  onClose,
  filters,
  onFilterChange,
  onReset,
  availableProducts,
  hideCategoryFilter = false,
  hideVarietyFilter = false,
  productCount,
}: ProductFilterDrawerProps) {
  // Prevent background scrolling when drawer is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  // Handle ESC key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Filter catalog products"
      className="fixed inset-0 z-50 flex justify-end"
    >
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="fixed inset-0 bg-[#141413]/50 backdrop-blur-xs transition-opacity animate-in fade-in duration-200"
        aria-hidden="true"
      />

      {/* Slide-over panel */}
      <div className="relative z-10 flex h-full w-full max-w-xs flex-col bg-[#FBFBF9] shadow-2xl animate-in slide-in-from-right duration-300">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E8E5DF] px-5 py-4">
          <span className="font-serif text-lg font-normal text-[#141413]">
            Filter & Refine
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close filter drawer"
            className="flex h-8 w-8 items-center justify-center text-[#706E6B] hover:text-[#141413] transition-colors"
          >
            <X className="h-5 w-5 stroke-[1.5]" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-5 py-6">
          <ProductFilterSidebar
            filters={filters}
            onFilterChange={onFilterChange}
            onReset={onReset}
            availableProducts={availableProducts}
            hideCategoryFilter={hideCategoryFilter}
            hideVarietyFilter={hideVarietyFilter}
          />
        </div>

        {/* Footer with Apply Button */}
        <div className="border-t border-[#E8E5DF] bg-[#FFFFFF] p-4">
          <Button variant="primary" fullWidth size="lg" onClick={onClose}>
            View {productCount} {productCount === 1 ? 'Product' : 'Products'}
          </Button>
        </div>
      </div>
    </div>
  );
}
