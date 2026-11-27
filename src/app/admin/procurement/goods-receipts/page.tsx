'use client';

// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Admin Goods Receipts Ledger (/admin/procurement/goods-receipts)
// Dedicated full-page route conforming to modal restriction policy.
// ==============================================================================

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Plus,
  Eye,
  Receipt,
  Truck,
  RefreshCw,
  ExternalLink,
  CheckCircle2,
} from 'lucide-react';
import {
  AdminPageHeader,
  DataTable,
  DataTableToolbar,
  ErrorState,
  type Column,
} from '@/components/admin';
import { useStaffAuth } from '@/features/admin/context/StaffAuthContext';
import {
  fetchAdminGoodsReceipts,
  type AdminGoodsReceiptListItem,
} from '@/features/admin/services/admin-procurement-service';

export default function AdminGoodsReceiptsPage() {
  const router = useRouter();
  const { hasPermission, isSuperAdmin } = useStaffAuth();

  const canReceive = isSuperAdmin || hasPermission('PROCUREMENT_RECEIVE');

  const [receipts, setReceipts] = useState<AdminGoodsReceiptListItem[]>([]);
  const [search, setSearch] = useState<string>('');

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const loadReceipts = useCallback(async (isBackground = false) => {
    if (isBackground) setIsRefreshing(true);
    else setIsLoading(true);
    setError(null);

    try {
      const data = await fetchAdminGoodsReceipts({ search });
      setReceipts(data);
    } catch (err: unknown) {
      console.error('[AdminGRNs] Load failed:', err);
      setError('Unable to load goods receipts from Supabase.');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [search]);

  useEffect(() => {
    let isMounted = true;
    fetchAdminGoodsReceipts({ search })
      .then((data) => {
        if (!isMounted) return;
        setReceipts(data);
        setIsLoading(false);
      })
      .catch((err) => {
        if (!isMounted) return;
        console.error('[AdminGRNs] Initial load error:', err);
        setError('Failed to initialize goods receipt ledger.');
        setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [search]);

  const handleResetFilters = () => {
    setSearch('');
  };

  const hasActiveFilters = search.trim() !== '';

  const columns: Column<AdminGoodsReceiptListItem>[] = [
    {
      header: 'GRN Number',
      className: 'w-[180px]',
      cell: (row) => (
        <div>
          <Link
            href={`/admin/procurement/goods-receipts/${row.id}`}
            className="font-mono text-xs font-semibold text-[#141413] hover:text-[#9E8975] hover:underline"
          >
            {row.grnNumber}
          </Link>
          <p className="text-[10px] text-[#706E6B] mt-0.5">
            Logged: {new Date(row.createdAt).toLocaleDateString('en-IN', {
              day: '2-digit',
              month: 'short',
            })}
          </p>
        </div>
      ),
    },
    {
      header: 'Purchase Order',
      className: 'w-[160px]',
      cell: (row) => (
        <Link
          href={`/admin/procurement/purchase-orders/${row.poId}`}
          className="font-mono text-xs text-[#9E8975] hover:underline flex items-center gap-1"
        >
          <span>{row.poNumber}</span>
          <ExternalLink className="h-2.5 w-2.5" />
        </Link>
      ),
    },
    {
      header: 'Artisan Supplier',
      cell: (row) => (
        <div>
          <Link
            href={`/admin/procurement/vendors/${row.vendorId}`}
            className="text-xs font-medium text-[#141413] hover:text-[#9E8975]"
          >
            {row.vendorName}
          </Link>
        </div>
      ),
    },
    {
      header: 'Intake Date',
      className: 'w-[140px]',
      cell: (row) => (
        <span className="text-xs text-[#706E6B]">
          {new Date(row.receivedDate).toLocaleDateString('en-IN', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
          })}
        </span>
      ),
    },
    {
      header: 'Inspection Summary',
      cell: (row) => (
        <p className="text-xs text-[#706E6B] truncate max-w-[280px]">
          {row.inspectionNotes || 'Standard fabric quality and count inspection passed.'}
        </p>
      ),
    },
    {
      header: 'Actions',
      className: 'w-[110px] text-right',
      cell: (row) => (
        <div className="flex items-center justify-end gap-1">
          <Link
            href={`/admin/procurement/goods-receipts/${row.id}`}
            className="p-1.5 text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] transition-colors"
            title="View inspection record"
          >
            <Eye className="h-3.5 w-3.5" />
          </Link>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <AdminPageHeader
        title="Goods Receipt Notes (GRN)"
        subtitle="Vault intake quality inspection records, fabric roll verification, and atomic inventory restock receipts"
        breadcrumbs={[
          { label: 'Procurement' },
          { label: 'Goods Receipts (GRN)' },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => loadReceipts(true)}
              disabled={isLoading || isRefreshing}
              className="inline-flex items-center justify-center p-2 border border-[#E8E5DF] bg-white text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] transition-colors"
              title="Refresh receipts"
            >
              <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            </button>

            {canReceive && (
              <Link
                href="/admin/procurement/goods-receipts/new"
                className="inline-flex items-center gap-2 px-4 py-2 bg-[#141413] text-white text-xs uppercase tracking-wider font-medium hover:bg-[#9E8975] transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>New Inspection (GRN)</span>
              </Link>
            )}
          </div>
        }
      />

      {/* Toolbar */}
      <DataTableToolbar
        searchQuery={search}
        onSearchChange={(val) => setSearch(val)}
        searchPlaceholder="Filter by GRN number (e.g. GRN-2026-1042)..."
        hasActiveFilters={hasActiveFilters}
        onClearFilters={handleResetFilters}
      />

      {error ? (
        <ErrorState
          title="Goods Receipts Error"
          message={error}
          onRetry={() => loadReceipts()}
        />
      ) : (
        <DataTable
          columns={columns}
          data={receipts}
          isLoading={isLoading}
          rowKey={(r) => r.id}
          emptyTitle="No goods receipts registered"
          emptyDescription="There are no goods receipts matching your filter criteria."
          emptyActionLabel={canReceive ? 'Record First Goods Receipt' : undefined}
          onEmptyAction={canReceive ? () => router.push('/admin/procurement/goods-receipts/new') : undefined}
        />
      )}
    </div>
  );
}
