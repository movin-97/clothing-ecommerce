'use client';

// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Admin Inventory Vault Master Stock Overview (/admin/inventory)
// Dedicated full-page route conforming to modal restriction policy.
// ==============================================================================

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import {
  Boxes,
  Sliders,
  History,
  AlertTriangle,
  RefreshCw,
  Package,
  TrendingDown,
  ExternalLink,
  ShieldAlert,
} from 'lucide-react';
import {
  AdminPageHeader,
  DataTable,
  DataTableToolbar,
  SearchInput,
  Pagination,
  StatusBadge,
  ErrorState,
  type Column,
} from '@/components/admin';
import { useStaffAuth } from '@/features/admin/context/StaffAuthContext';
import {
  fetchAdminInventory,
  type InventoryVaultItem,
  type InventoryVaultSummary,
} from '@/features/admin/services/admin-inventory-service';
import { useRealtimeSync } from '@/hooks/useRealtimeSync';

export default function AdminInventoryPage() {
  const router = useRouter();
  const { hasPermission, isSuperAdmin } = useStaffAuth();

  const canAdjust = isSuperAdmin || hasPermission('INVENTORY_ADJUST');

  const [items, setItems] = useState<InventoryVaultItem[]>([]);
  const [summary, setSummary] = useState<InventoryVaultSummary>({
    totalSkus: 0,
    totalVaultUnits: 0,
    totalVaultValuation: 0,
    lowStockItemsCount: 0,
    outOfStockItemsCount: 0,
  });

  const [totalCount, setTotalCount] = useState<number>(0);
  const [page, setPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(20);
  const [search, setSearch] = useState<string>('');
  const [selectedStockStatus, setSelectedStockStatus] = useState<string>('ALL');

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const loadInventory = useCallback(
    async (targetPage = page, isBackground = false) => {
      if (isBackground) setIsRefreshing(true);
      else setIsLoading(true);
      setError(null);

      try {
        const result = await fetchAdminInventory({
          page: targetPage,
          pageSize,
          search,
          stockStatus: selectedStockStatus,
        });

        setItems(result.items);
        setSummary(result.summary);
        setTotalCount(result.totalCount);
        setPage(result.page);
      } catch (err: unknown) {
        console.error('[AdminInventory] Load failed:', err);
        setError('Unable to load inventory balances from Supabase.');
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [page, pageSize, search, selectedStockStatus]
  );

  useEffect(() => {
    let isMounted = true;
    fetchAdminInventory({
      page,
      pageSize,
      search,
      stockStatus: selectedStockStatus,
    })
      .then((result) => {
        if (!isMounted) return;
        setItems(result.items);
        setSummary(result.summary);
        setTotalCount(result.totalCount);
        setPage(result.page);
        setIsLoading(false);
      })
      .catch((err) => {
        if (!isMounted) return;
        console.error('[AdminInventory] Initial load failed:', err);
        setError('Unable to load inventory balances.');
        setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [page, pageSize, search, selectedStockStatus]);

  // Real-time synchronization: listen for stock decrements and inventory changes
  useRealtimeSync({
    table: 'inventory',
    onChange: () => {
      loadInventory(page, true);
    },
    channelSuffix: 'admin-inventory-list',
  });

  const handleResetFilters = () => {
    setSearch('');
    setSelectedStockStatus('ALL');
    setPage(1);
    setIsLoading(true);
  };

  const hasActiveFilters = search.trim() !== '' || selectedStockStatus !== 'ALL';

  const columns: Column<InventoryVaultItem>[] = [
    {
      header: 'Garment & Master SKU',
      className: 'min-w-[260px]',
      cell: (row) => (
        <div className="flex items-center gap-3">
          <div className="relative h-12 w-9 shrink-0 bg-[#F4F1EA] border border-[#E8E5DF] overflow-hidden">
            {row.primaryImage ? (
              <Image
                src={row.primaryImage}
                alt={row.productName}
                fill
                sizes="36px"
                className="object-cover"
                unoptimized={row.primaryImage.includes('images.unsplash.com')}
              />
            ) : (
              <div className="h-full w-full flex items-center justify-center text-[#9E8975]">
                <Package className="h-4 w-4" />
              </div>
            )}
          </div>
          <div>
            <Link
              href={`/admin/products/${row.productId}`}
              className="text-xs font-medium text-[#141413] hover:text-[#9E8975] transition-colors line-clamp-1"
            >
              {row.productName}
            </Link>
            <div className="flex items-center gap-2 mt-0.5">
              <span className="font-mono text-[10px] text-[#706E6B] bg-[#F4F1EA] px-1.5 py-0.2 border border-[#E8E5DF]">
                {row.sku}
              </span>
              <span className="text-[10px] font-semibold text-[#141413] bg-[#FBFBF9] px-1.5 py-0.2 border border-[#E8E5DF]">
                Size {row.size}
              </span>
            </div>
          </div>
        </div>
      ),
    },
    {
      header: 'Available Stock',
      className: 'w-[140px]',
      cell: (row) => (
        <div className="flex flex-col">
          <span className="font-sans font-semibold text-xs text-[#141413]">
            {row.availableStock} units
          </span>
          <span className="text-[10px] text-[#706E6B]">
            Threshold: {row.safetyStock} min
          </span>
        </div>
      ),
    },
    {
      header: 'Reserved (10m TTL)',
      className: 'w-[140px]',
      cell: (row) => (
        <span className="font-sans text-xs text-[#706E6B]">
          {row.reservedStock} units
        </span>
      ),
    },
    {
      header: 'Vault Valuation (INR)',
      className: 'w-[160px]',
      cell: (row) => (
        <div className="flex flex-col">
          <span className="font-sans font-medium text-xs text-[#141413]">
            ₹{row.stockValue.toLocaleString('en-IN')}
          </span>
          <span className="text-[10px] text-[#706E6B]">
            @ ₹{row.basePrice.toLocaleString('en-IN')} / unit
          </span>
        </div>
      ),
    },
    {
      header: 'Vault Status',
      className: 'w-[130px]',
      cell: (row) => (
        <StatusBadge
          status={row.stockStatus}
          type="stock"
        />
      ),
    },
    {
      header: 'Actions',
      className: 'w-[160px] text-right',
      cell: (row) => (
        <div className="flex items-center justify-end gap-2">
          {canAdjust && (
            <Link
              href={`/admin/inventory/${encodeURIComponent(row.sku)}/adjust?size=${row.size}`}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs border border-[#E8E5DF] bg-white text-[#141413] hover:bg-[#F4F1EA] transition-colors"
            >
              <Sliders className="h-3 w-3" />
              <span>Adjust</span>
            </Link>
          )}

          <Link
            href={`/admin/inventory/movements?sku=${encodeURIComponent(row.sku)}`}
            className="p-1.5 text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] transition-colors"
            title="View stock movement history"
          >
            <History className="h-3.5 w-3.5" />
          </Link>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <AdminPageHeader
        title="Inventory Vault & Stock Balances"
        subtitle="Physical warehouse stock levels, available vs reserved locks, and commercial asset valuation"
        breadcrumbs={[
          { label: 'Inventory' },
          { label: 'Stock Vault' },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => loadInventory(page, true)}
              disabled={isLoading || isRefreshing}
              className="inline-flex items-center justify-center p-2 border border-[#E8E5DF] bg-white text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] transition-colors"
              title="Refresh inventory"
            >
              <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            </button>

            <Link
              href="/admin/inventory/movements"
              className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#E8E5DF] bg-white text-xs text-[#141413] hover:bg-[#F4F1EA] transition-colors"
            >
              <History className="h-3.5 w-3.5" />
              <span>Audit Ledger</span>
            </Link>
          </div>
        }
      />

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="border border-[#E8E5DF] bg-white p-5 space-y-1">
          <span className="text-[10px] uppercase font-semibold text-[#706E6B] tracking-wider">
            Total Vault Stock
          </span>
          <p className="font-sans font-bold text-xl text-[#141413]">
            {summary.totalVaultUnits.toLocaleString('en-IN')} units
          </p>
          <span className="text-[10px] text-[#706E6B] block">
            Across {summary.totalSkus} size variations
          </span>
        </div>

        <div className="border border-[#E8E5DF] bg-white p-5 space-y-1">
          <span className="text-[10px] uppercase font-semibold text-[#706E6B] tracking-wider">
            Vault Valuation (Retail)
          </span>
          <p className="font-sans font-bold text-xl text-[#141413]">
            ₹{summary.totalVaultValuation.toLocaleString('en-IN')}
          </p>
          <span className="text-[10px] text-[#706E6B] block">
            Commercial inventory valuation
          </span>
        </div>

        <div className="border border-[#E8E5DF] bg-white p-5 space-y-1">
          <span className="text-[10px] uppercase font-semibold text-[#706E6B] tracking-wider">
            Low Stock Alerts
          </span>
          <div className="flex items-center gap-2">
            <p className="font-sans font-bold text-xl text-amber-700">
              {summary.lowStockItemsCount}
            </p>
            {summary.lowStockItemsCount > 0 && (
              <span className="text-[10px] font-medium bg-amber-50 text-amber-800 px-1.5 py-0.5 border border-amber-200">
                Action Required
              </span>
            )}
          </div>
          <span className="text-[10px] text-[#706E6B] block">
            Units below safety threshold
          </span>
        </div>

        <div className="border border-[#E8E5DF] bg-white p-5 space-y-1">
          <span className="text-[10px] uppercase font-semibold text-[#706E6B] tracking-wider">
            Stockout Depletions
          </span>
          <div className="flex items-center gap-2">
            <p className="font-sans font-bold text-xl text-red-700">
              {summary.outOfStockItemsCount}
            </p>
            {summary.outOfStockItemsCount > 0 && (
              <span className="text-[10px] font-medium bg-red-50 text-red-800 px-1.5 py-0.5 border border-red-200">
                Depleted
              </span>
            )}
          </div>
          <span className="text-[10px] text-[#706E6B] block">
            SKUs completely sold out
          </span>
        </div>
      </div>

      {/* Toolbar */}
      <DataTableToolbar
        searchQuery={search}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        searchPlaceholder="Search by product name, SKU, size, category, quantity, or stock status..."
        filters={
          <select
            value={selectedStockStatus}
            onChange={(e) => {
              setSelectedStockStatus(e.target.value);
              setPage(1);
            }}
            className="text-xs border border-[#E8E5DF] bg-white px-3 py-2 text-[#141413] focus:border-[#141413] focus:outline-none"
          >
            <option value="ALL">All Stock Levels</option>
            <option value="IN_STOCK">In Stock</option>
            <option value="LOW_STOCK">Low Stock Alert</option>
            <option value="OUT_OF_STOCK">Out of Stock</option>
          </select>
        }
        hasActiveFilters={hasActiveFilters}
        onClearFilters={handleResetFilters}
      />

      {error ? (
        <ErrorState
          title="Inventory Load Error"
          message={error}
          onRetry={() => loadInventory(page)}
        />
      ) : (
        <div className="space-y-4">
          <DataTable
            columns={columns}
            data={items}
            isLoading={isLoading}
            rowKey={(r) => `${r.sku}-${r.size}`}
            emptyTitle="No inventory items found"
            emptyDescription="There are no items matching your search filter."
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
