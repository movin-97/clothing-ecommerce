'use client';

// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Admin Stock Movements Ledger (/admin/inventory/movements)
// Dedicated full-page route conforming to modal restriction policy.
// ==============================================================================

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  History,
  ArrowLeft,
  RefreshCw,
  Boxes,
} from 'lucide-react';
import {
  AdminPageHeader,
  DataTable,
  DataTableToolbar,
  Pagination,
  ErrorState,
  type Column,
} from '@/components/admin';
import { useStaffAuth } from '@/features/admin/context/StaffAuthContext';
import {
  fetchStockMovements,
  type StockMovementItem,
} from '@/features/admin/services/admin-inventory-service';

export default function AdminStockMovementsPage() {
  const searchParams = useSearchParams();
  const initialSku = searchParams.get('sku') || '';

  const [movements, setMovements] = useState<StockMovementItem[]>([]);
  const [skuSearch, setSkuSearch] = useState<string>(initialSku);
  const [selectedType, setSelectedType] = useState<string>('ALL');

  const [totalCount, setTotalCount] = useState<number>(0);
  const [page, setPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(25);

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const loadMovements = useCallback(
    async (targetPage = page, isBackground = false) => {
      if (isBackground) setIsRefreshing(true);
      else setIsLoading(true);
      setError(null);

      try {
        const result = await fetchStockMovements({
          page: targetPage,
          pageSize,
          sku: skuSearch,
          movementType: selectedType,
        });

        setMovements(result.movements);
        setTotalCount(result.totalCount);
        setPage(result.page);
      } catch (err: unknown) {
        console.error('[AdminStockMovements] Load failed:', err);
        setError('Unable to load stock movements ledger from Supabase.');
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [page, pageSize, skuSearch, selectedType]
  );

  useEffect(() => {
    let isMounted = true;
    fetchStockMovements({
      page,
      pageSize,
      sku: skuSearch,
      movementType: selectedType,
    })
      .then((result) => {
        if (!isMounted) return;
        setMovements(result.movements);
        setTotalCount(result.totalCount);
        setPage(result.page);
        setIsLoading(false);
      })
      .catch((err) => {
        if (!isMounted) return;
        console.error('[AdminStockMovements] Initial load failed:', err);
        setError('Unable to load stock movements.');
        setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [page, pageSize, skuSearch, selectedType]);

  const handleResetFilters = () => {
    setSkuSearch('');
    setSelectedType('ALL');
    setPage(1);
    setIsLoading(true);
  };

  const hasActiveFilters = skuSearch.trim() !== '' || selectedType !== 'ALL';

  const columns: Column<StockMovementItem>[] = [
    {
      header: 'Recorded Timestamp',
      className: 'w-[160px]',
      cell: (row) => (
        <span className="text-xs text-[#706E6B] font-sans">
          {new Date(row.createdAt).toLocaleString('en-IN', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          })}
        </span>
      ),
    },
    {
      header: 'Master SKU',
      className: 'w-[140px]',
      cell: (row) => (
        <span className="font-mono text-xs text-[#141413] bg-[#F4F1EA] px-2 py-0.5 border border-[#E8E5DF]">
          {row.sku}
        </span>
      ),
    },
    {
      header: 'Movement Event',
      className: 'w-[160px]',
      cell: (row) => {
        const isPositive = row.quantityChange > 0;
        return (
          <span
            className={`font-mono text-[10px] px-2 py-0.5 border font-medium ${
              row.movementType === 'PURCHASE_RECEIPT'
                ? 'bg-blue-50 text-blue-800 border-blue-200'
                : row.movementType === 'SALE_DEDUCTION'
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : row.movementType === 'DAMAGE'
                ? 'bg-red-50 text-red-800 border-red-200'
                : 'bg-[#FBFBF9] text-[#141413] border-[#E8E5DF]'
            }`}
          >
            {row.movementType}
          </span>
        );
      },
    },
    {
      header: 'Previous Stock',
      className: 'w-[110px] text-right',
      cell: (row) => (
        <span className="font-sans text-xs text-[#706E6B]">
          {row.previousStock}
        </span>
      ),
    },
    {
      header: 'Quantity Delta',
      className: 'w-[120px] text-right',
      cell: (row) => {
        const isPositive = row.quantityChange > 0;
        return (
          <span
            className={`font-sans font-bold text-xs ${
              isPositive ? 'text-emerald-700' : 'text-red-700'
            }`}
          >
            {isPositive ? `+${row.quantityChange}` : row.quantityChange}
          </span>
        );
      },
    },
    {
      header: 'New Vault Balance',
      className: 'w-[130px] text-right',
      cell: (row) => (
        <span className="font-sans font-bold text-xs text-[#141413]">
          {row.newStock} units
        </span>
      ),
    },
    {
      header: 'Audit Reason & Notes',
      className: 'min-w-[220px]',
      cell: (row) => (
        <div className="flex flex-col">
          <span className="text-xs text-[#141413] font-medium truncate max-w-xs" title={row.reason}>
            {row.reason || 'Routine movement'}
          </span>
          {row.referenceId && (
            <span className="text-[10px] font-mono text-[#706E6B]">
              Ref: {row.referenceId}
            </span>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <AdminPageHeader
        title="Stock Movement Ledger"
        subtitle="Immutable audit log of physical inventory transactions, receipts, deductions, and cycle count adjustments"
        breadcrumbs={[
          { label: 'Inventory', href: '/admin/inventory' },
          { label: 'Stock Movements' },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <Link
              href="/admin/inventory"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs border border-[#E8E5DF] text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] transition-colors"
            >
              <Boxes className="h-3.5 w-3.5" />
              <span>Inventory Vault</span>
            </Link>

            <button
              type="button"
              onClick={() => loadMovements(page, true)}
              disabled={isLoading || isRefreshing}
              className="inline-flex items-center justify-center p-2 border border-[#E8E5DF] bg-white text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] transition-colors"
              title="Refresh ledger"
            >
              <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            </button>
          </div>
        }
      />

      {/* Toolbar */}
      <DataTableToolbar
        searchQuery={skuSearch}
        onSearchChange={(val) => {
          setSkuSearch(val);
          setPage(1);
        }}
        searchPlaceholder="Filter by SKU barcode..."
        filters={
          <select
            value={selectedType}
            onChange={(e) => {
              setSelectedType(e.target.value);
              setPage(1);
            }}
            className="text-xs border border-[#E8E5DF] bg-white px-3 py-2 text-[#141413] focus:border-[#141413] focus:outline-none"
          >
            <option value="ALL">All Event Types</option>
            <option value="PURCHASE_RECEIPT">Purchase Receipt (GRN)</option>
            <option value="SALE_DEDUCTION">Customer Order Deduction</option>
            <option value="CYCLE_COUNT">Cycle Count Adjustment</option>
            <option value="DAMAGE">Damaged / Defect Discard</option>
            <option value="RETURN_RESTOCK">Customer Return Restock</option>
            <option value="MANUAL_ADJUSTMENT">Manual Correction</option>
          </select>
        }
        hasActiveFilters={hasActiveFilters}
        onClearFilters={handleResetFilters}
      />

      {error ? (
        <ErrorState
          title="Ledger Load Error"
          message={error}
          onRetry={() => loadMovements(page)}
        />
      ) : (
        <div className="space-y-4">
          <DataTable
            columns={columns}
            data={movements}
            isLoading={isLoading}
            rowKey={(r) => r.id}
            emptyTitle="No stock movements recorded"
            emptyDescription="There are no inventory movement transactions matching your filter criteria."
          />

          {totalCount > 0 && (
            <Pagination
              currentPage={page}
              totalPages={Math.max(1, Math.ceil(totalCount / pageSize))}
              totalCount={totalCount}
              pageSize={pageSize}
              onPageChange={(p) => {
                setPage(p);
                setIsLoading(true);
              }}
              onPageSizeChange={(s) => {
                setPageSize(s);
                setPage(1);
                setIsLoading(true);
              }}
            />
          )}
        </div>
      )}
    </div>
  );
}
