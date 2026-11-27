'use client';

import React from 'react';
import { SearchInput } from './SearchInput';
import { X, Filter } from 'lucide-react';
import { Button } from '@/components/shared';

interface DataTableToolbarProps {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  searchPlaceholder?: string;
  filters?: React.ReactNode;
  actions?: React.ReactNode;
  hasActiveFilters?: boolean;
  onClearFilters?: () => void;
  className?: string;
}

export function DataTableToolbar({
  searchQuery,
  onSearchChange,
  searchPlaceholder = 'Filter records...',
  filters,
  actions,
  hasActiveFilters = false,
  onClearFilters,
  className = '',
}: DataTableToolbarProps) {
  return (
    <div
      className={`flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-3.5 bg-[#FBFBF9] border border-[#E8E5DF] ${className}`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-1 flex-wrap">
        <div className="w-full sm:w-80 md:w-88 shrink-0">
          <SearchInput
            value={searchQuery}
            onChange={onSearchChange}
            placeholder={searchPlaceholder}
          />
        </div>

        {filters && (
          <div className="flex items-center gap-2 flex-wrap">
            {filters}
          </div>
        )}

        {hasActiveFilters && onClearFilters && (
          <button
            type="button"
            onClick={onClearFilters}
            className="inline-flex items-center gap-1.5 text-xs text-[#9E8975] hover:text-[#141413] transition font-medium px-2.5 py-1.5 border border-dashed border-[#E8E5DF] hover:border-[#141413] bg-white rounded-xs"
          >
            <X className="h-3 w-3" />
            <span>Reset filters</span>
          </button>
        )}
      </div>

      {actions && (
        <div className="flex items-center gap-2 shrink-0 pt-2 lg:pt-0 border-t lg:border-t-0 border-[#E8E5DF]">
          {actions}
        </div>
      )}
    </div>
  );
}
