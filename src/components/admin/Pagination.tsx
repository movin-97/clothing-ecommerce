'use client';

import React, { useEffect } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { derivePaginationState } from './pagination-state';

interface PaginationProps {
  currentPage: number;
  /** @deprecated Total pages are derived from totalCount and pageSize. */
  totalPages?: number;
  totalCount: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (size: number) => void;
  pageSizeOptions?: number[];
  className?: string;
}

export function Pagination({
  currentPage,
  totalCount,
  pageSize,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [10, 25, 50, 100],
  className = '',
}: PaginationProps) {
  const pagination = derivePaginationState(currentPage, totalCount, pageSize);
  const availablePageSizes = pageSizeOptions.includes(pagination.pageSize)
    ? pageSizeOptions
    : [...pageSizeOptions, pagination.pageSize];
  const safeTotalCount = Number.isFinite(totalCount) ? Math.max(0, Math.floor(totalCount)) : 0;
  const startItem = safeTotalCount === 0 ? 0 : (pagination.page - 1) * pagination.pageSize + 1;
  const endItem = Math.min(pagination.page * pagination.pageSize, safeTotalCount);
  const visiblePages = [...new Set([
    1,
    pagination.page - 1,
    pagination.page,
    pagination.page + 1,
    pagination.totalPages,
  ])].filter((page) => page >= 1 && page <= pagination.totalPages).sort((a, b) => a - b);

  useEffect(() => {
    if (currentPage !== pagination.page) onPageChange(pagination.page);
  }, [currentPage, pagination.page, onPageChange]);

  return (
    <div
      className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-[#E8E5DF] text-xs text-[#706E6B] ${className}`}
    >
      <div className="flex items-center gap-2">
        <span>
          Showing <span className="font-sans font-medium tabular-nums text-[#141413]">{startItem}</span>–
          <span className="font-sans font-medium tabular-nums text-[#141413]">{endItem}</span> of{' '}
          <span className="font-sans font-medium tabular-nums text-[#141413]">{totalCount}</span> entries
        </span>

        {onPageSizeChange && (
          <div className="flex items-center gap-1.5 ml-3 pl-3 border-l border-[#E8E5DF]">
            <span className="text-[11px] text-[#9E8975]">Per page:</span>
            <select
              aria-label="Items per page"
              value={pagination.pageSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              className="text-xs border border-[#E8E5DF] bg-white px-2 py-0.5 text-[#141413] focus:border-[#141413] focus:outline-none"
            >
              {availablePageSizes.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => onPageChange(pagination.page - 1)}
          disabled={!pagination.canGoPrevious}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-[#E8E5DF] bg-white text-xs font-medium text-[#141413] hover:bg-[#F4F1EA] disabled:opacity-40 disabled:hover:bg-white transition-colors"
          aria-label="Previous page"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Previous</span>
        </button>

        <div className="flex items-center gap-1" aria-label="Page number navigation">
          {visiblePages.map((pageNumber, index) => (
            <React.Fragment key={pageNumber}>
              {index > 0 && pageNumber - visiblePages[index - 1]! > 1 && (
                <span aria-hidden="true" className="px-1 text-[#9E8975]">…</span>
              )}
              <button
                type="button"
                onClick={() => onPageChange(pageNumber)}
                aria-label={`Page ${pageNumber}`}
                aria-current={pagination.page === pageNumber ? 'page' : undefined}
                className={`min-w-8 px-2 py-1 font-sans tabular-nums text-xs font-medium transition-colors ${pagination.page === pageNumber ? 'bg-[#141413] text-white' : 'text-[#141413] hover:bg-[#F4F1EA]'}`}
              >
                {pageNumber}
              </button>
            </React.Fragment>
          ))}
          <span className="px-2 py-1 font-sans tabular-nums text-xs font-medium text-[#141413]">
            Page {pagination.page} of {pagination.displayTotalPages}
          </span>
        </div>

        <button
          type="button"
          onClick={() => onPageChange(pagination.page + 1)}
          disabled={!pagination.canGoNext}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-[#E8E5DF] bg-white text-xs font-medium text-[#141413] hover:bg-[#F4F1EA] disabled:opacity-40 disabled:hover:bg-white transition-colors"
          aria-label="Next page"
        >
          <span className="hidden sm:inline">Next</span>
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
