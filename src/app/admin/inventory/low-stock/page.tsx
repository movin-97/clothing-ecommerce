'use client';

// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Admin Low Stock Alerts (/admin/inventory/low-stock)
// Dedicated full-page route conforming to modal restriction policy.
// ==============================================================================

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Boxes,
  Plus,
  Sliders,
  ArrowRight,
  TrendingDown,
} from 'lucide-react';
import {
  AdminPageHeader,
  DataTable,
  DataTableToolbar,
  type Column,
} from '@/components/admin';
import {
  fetchAdminInventory,
  type InventoryVaultItem,
} from '@/features/admin/services/admin-inventory-service';

export default function AdminLowStockAlertsPage() {
  const [items, setItems] = useState<InventoryVaultItem[]>([]);
  const [search, setSearch] = useState<string>('');
  const [selectedStockFilter, setSelectedStockFilter] = useState<'ALL_DEPLETED' | 'LOW_STOCK' | 'OUT_OF_STOCK'>('ALL_DEPLETED');
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    let isMounted = true;
    fetchAdminInventory({
      page: 1,
      pageSize: 50,
      search,
      stockStatus: selectedStockFilter === 'ALL_DEPLETED' ? 'LOW_STOCK' : selectedStockFilter,
    })
      .then((res) => {
        if (!isMounted) return;
        setItems(res.items);
        setIsLoading(false);
      })
      .catch((err) => {
        if (!isMounted) return;
        console.error('[AdminLowStock] Load failed:', err);
        setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [search, selectedStockFilter]);

  const columns: Column<InventoryVaultItem>[] = [
    {
      header: 'SKU / Garment',
      cell: (row) => (
        <div>
          <span className="font-mono text-xs font-semibold text-[#141413] block">
            {row.sku}
          </span>
          <span className="text-[11px] text-[#706E6B]">{row.productName}</span>
        </div>
      ),
    },
    {
      header: 'Size',
      className: 'w-[80px] text-center',
      cell: (row) => (
        <span className="inline-block px-1.5 py-0.5 text-[10px] bg-[#F4F1EA] text-[#141413] border border-[#E8E5DF] font-mono">
          {row.size}
        </span>
      ),
    },
    {
      header: 'Available',
      className: 'w-[100px] text-right',
      cell: (row) => (
        <span className={`font-mono text-xs font-bold ${row.availableStock === 0 ? 'text-red-700' : 'text-amber-800'}`}>
          {row.availableStock}
        </span>
      ),
    },
    {
      header: 'Reserved',
      className: 'w-[100px] text-right',
      cell: (row) => (
        <span className="font-mono text-xs text-[#706E6B]">
          {row.reservedStock}
        </span>
      ),
    },
    {
      header: 'Alert Level',
      className: 'w-[140px]',
      cell: (row) => {
        const isDepleted = row.availableStock === 0;
        return (
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-medium tracking-wider uppercase border ${
              isDepleted
                ? 'bg-red-50 text-red-700 border-red-200'
                : 'bg-amber-50 text-amber-800 border-amber-200'
            }`}
          >
            <AlertTriangle className="h-3 w-3" />
            <span>{isDepleted ? 'DEPLETED' : 'CRITICAL LOW'}</span>
          </span>
        );
      },
    },
    {
      header: 'Procurement Actions',
      className: 'w-[220px] text-right',
      cell: (row) => (
        <div className="flex items-center justify-end gap-2">
          <Link
            href={`/admin/procurement/purchase-orders/new`}
            className="inline-flex items-center gap-1 text-[11px] text-[#141413] hover:text-[#9E8975] font-medium"
          >
            <Plus className="h-3 w-3" />
            <span>Reorder PO</span>
          </Link>

          <Link
            href={`/admin/inventory/${encodeURIComponent(row.sku)}/adjust?size=${encodeURIComponent(row.size)}`}
            className="inline-flex items-center gap-1 text-[11px] text-[#706E6B] hover:text-[#141413]"
          >
            <Sliders className="h-3 w-3" />
            <span>Adjust</span>
          </Link>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Low Stock & Depletion Alerts"
        subtitle="Critical inventory thresholds requiring immediate vendor reorders or cycle count verifications"
        breadcrumbs={[
          { label: 'Inventory', href: '/admin/inventory' },
          { label: 'Low Stock Alerts' },
        ]}
        actions={
          <Link
            href="/admin/procurement/purchase-orders/new"
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#141413] text-white text-xs uppercase tracking-wider font-medium hover:bg-[#9E8975] transition-colors"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Issue Restock PO</span>
          </Link>
        }
      />

      <DataTableToolbar
        searchQuery={search}
        onSearchChange={(v) => setSearch(v)}
        searchPlaceholder="Filter depleted SKUs..."
        filters={
          <select
            value={selectedStockFilter}
            onChange={(e) => setSelectedStockFilter(e.target.value as any)}
            className="text-xs border border-[#E8E5DF] bg-white px-3 py-2 text-[#141413] focus:border-[#141413] focus:outline-none"
          >
            <option value="ALL_DEPLETED">All Depleted & Low Stock</option>
            <option value="LOW_STOCK">Low Stock (≤ 5 units)</option>
            <option value="OUT_OF_STOCK">Out of Stock (0 units)</option>
          </select>
        }
        hasActiveFilters={search.trim() !== ''}
        onClearFilters={() => setSearch('')}
      />

      <DataTable
        columns={columns}
        data={items}
        isLoading={isLoading}
        rowKey={(r) => `${r.sku}-${r.size}`}
        emptyTitle="No low stock alerts"
        emptyDescription="All vault SKUs are adequately stocked above reserve thresholds."
      />
    </div>
  );
}
