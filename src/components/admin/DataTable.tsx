'use client';

// ==============================================================================
// ELAVIN FASHION HUB — Administrative Data Table Primitive
// With Adaptive Mobile Stacked-Card View & Responsive Toggle (UI-01)
// ==============================================================================

import React, { useState } from 'react';
import { EmptyState } from './EmptyState';
import { Spinner } from '@/components/shared';

export interface Column<T> {
  header: string;
  accessorKey?: keyof T;
  cell?: (row: T, index: number) => React.ReactNode;
  className?: string;
  headerClassName?: string;
  hideOnMobile?: boolean;
}

interface DataTableProps<T> {
  columns: Column<T>[];
  data: T[];
  isLoading?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyActionLabel?: string;
  onEmptyAction?: () => void;
  rowKey: (row: T, index: number) => string;
  onRowClick?: (row: T) => void;
  className?: string;
  enableMobileCards?: boolean;
  renderMobileCard?: (row: T, index: number) => React.ReactNode;
}

export function DataTable<T>({
  columns,
  data,
  isLoading = false,
  emptyTitle = 'No records found',
  emptyDescription = 'There are no items currently matching this query or filter.',
  emptyActionLabel,
  onEmptyAction,
  rowKey,
  onRowClick,
  className = '',
  enableMobileCards = true,
  renderMobileCard,
}: DataTableProps<T>) {
  const [mobileViewMode, setMobileViewMode] = useState<'cards' | 'table'>('cards');

  if (isLoading) {
    return (
      <div className="border border-[#E8E5DF] bg-white divide-y divide-[#E8E5DF]">
        <div className="p-4 bg-[#FBFBF9] flex items-center justify-between">
          <div className="h-4 w-28 bg-[#E8E5DF] animate-pulse" />
          <div className="h-4 w-16 bg-[#E8E5DF] animate-pulse" />
        </div>
        {[...Array(5)].map((_, i) => (
          <div key={i} className="p-4 flex items-center justify-between gap-4 animate-pulse">
            <div className="h-4 w-1/4 bg-[#F4F1EA]" />
            <div className="h-4 w-1/6 bg-[#F4F1EA]" />
            <div className="h-4 w-1/6 bg-[#F4F1EA]" />
            <div className="h-4 w-1/12 bg-[#F4F1EA]" />
          </div>
        ))}
      </div>
    );
  }

  if (data.length === 0) {
    return (
      <EmptyState
        title={emptyTitle}
        description={emptyDescription}
        actionLabel={emptyActionLabel}
        onAction={onEmptyAction}
      />
    );
  }

  return (
    <div className={`border border-[#E8E5DF] bg-white overflow-hidden shadow-2xs ${className}`}>
      {/* Mobile View Toggle Bar (UI-01) */}
      {enableMobileCards && (
        <div className="md:hidden flex items-center justify-between px-3 py-2 bg-[#FBFBF9] border-b border-[#E8E5DF] text-[11px] text-[#706E6B]">
          <span>{data.length} {data.length === 1 ? 'record' : 'records'}</span>
          <div className="inline-flex rounded border border-[#E8E5DF] p-0.5 bg-white">
            <button
              type="button"
              onClick={() => setMobileViewMode('cards')}
              className={`px-2 py-0.5 rounded-xs transition-colors ${
                mobileViewMode === 'cards'
                  ? 'bg-[#141413] text-white font-medium'
                  : 'text-[#706E6B] hover:text-[#141413]'
              }`}
            >
              Cards
            </button>
            <button
              type="button"
              onClick={() => setMobileViewMode('table')}
              className={`px-2 py-0.5 rounded-xs transition-colors ${
                mobileViewMode === 'table'
                  ? 'bg-[#141413] text-white font-medium'
                  : 'text-[#706E6B] hover:text-[#141413]'
              }`}
            >
              Table
            </button>
          </div>
        </div>
      )}

      {/* Adaptive Mobile Stacked Cards (UI-01) */}
      {enableMobileCards && (
        <div className={`md:hidden divide-y divide-[#E8E5DF] ${mobileViewMode === 'cards' ? 'block' : 'hidden'}`}>
          {data.map((row, rowIdx) => {
            if (renderMobileCard) {
              return (
                <div
                  key={rowKey(row, rowIdx)}
                  onClick={() => onRowClick && onRowClick(row)}
                  className={`p-4 bg-white transition-colors ${
                    onRowClick ? 'cursor-pointer active:bg-[#F4F1EA]/60' : ''
                  }`}
                >
                  {renderMobileCard(row, rowIdx)}
                </div>
              );
            }

            return (
              <div
                key={rowKey(row, rowIdx)}
                onClick={() => onRowClick && onRowClick(row)}
                className={`p-3.5 bg-white space-y-2 transition-colors ${
                  onRowClick ? 'cursor-pointer active:bg-[#F4F1EA]/60' : ''
                }`}
              >
                {columns.map((col, colIdx) => {
                  if (col.hideOnMobile) return null;
                  if (!col.header && !col.cell && !col.accessorKey) return null;

                  const content = col.cell
                    ? col.cell(row, rowIdx)
                    : col.accessorKey
                    ? String(row[col.accessorKey] ?? '')
                    : null;

                  return (
                    <div
                      key={colIdx}
                      className="flex items-start justify-between gap-3 text-xs"
                    >
                      <span className="text-[10px] uppercase tracking-wider text-[#706E6B] font-medium shrink-0 pt-0.5">
                        {col.header}
                      </span>
                      <div className="text-right text-[#141413] break-all">{content}</div>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      )}

      {/* Standard Tabular View (Always active on desktop md+, toggleable on mobile) */}
      <div className={`overflow-x-auto ${enableMobileCards && mobileViewMode === 'cards' ? 'hidden md:block' : 'block'}`}>
        <table className="w-full text-left text-xs divide-y divide-[#E8E5DF]">
          <thead className="bg-[#FBFBF9] text-[#706E6B] font-medium uppercase tracking-wider text-[10px]">
            <tr>
              {columns.map((col, idx) => (
                <th
                  key={idx}
                  scope="col"
                  className={`px-4 py-3.5 whitespace-nowrap ${col.headerClassName || ''}`}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E8E5DF] bg-white">
            {data.map((row, rowIdx) => (
              <tr
                key={rowKey(row, rowIdx)}
                onClick={() => onRowClick && onRowClick(row)}
                className={`transition-colors ${
                  onRowClick ? 'cursor-pointer hover:bg-[#F4F1EA]/40' : 'hover:bg-[#FBFBF9]/60'
                }`}
              >
                {columns.map((col, colIdx) => (
                  <td
                    key={colIdx}
                    className={`px-4 py-3 text-[#141413] align-middle ${col.className || ''}`}
                  >
                    {col.cell
                      ? col.cell(row, rowIdx)
                      : col.accessorKey
                      ? String(row[col.accessorKey] ?? '')
                      : null}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
