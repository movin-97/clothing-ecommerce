'use client';

import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface PaginationProps {
  currentPage: number;
  totalPages: number;
  totalCount: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (size: number) => void;
  pageSizeOptions?: number[];
  className?: string;
}

export function Pagination({
  currentPage,
  totalPages,
  totalCount,
  pageSize,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [10, 25, 50, 100],
  className = '',
}: PaginationProps) {
  const startItem = totalCount === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const endItem = Math.min(currentPage * pageSize, totalCount);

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
              value={pageSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              className="text-xs border border-[#E8E5DF] bg-white px-2 py-0.5 text-[#141413] focus:border-[#141413] focus:outline-none"
            >
              {pageSizeOptions.map((opt) => (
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
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage <= 1}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-[#E8E5DF] bg-white text-xs font-medium text-[#141413] hover:bg-[#F4F1EA] disabled:opacity-40 disabled:hover:bg-white transition-colors"
          aria-label="Previous page"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Previous</span>
        </button>

        <span className="px-3 py-1 font-sans tabular-nums text-xs font-medium text-[#141413]">
          Page {currentPage} of {Math.max(1, totalPages)}
        </span>

        <button
          type="button"
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage >= totalPages}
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
