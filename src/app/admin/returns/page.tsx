'use client';

// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Admin Returns & QC Inspection Master Ledger (/admin/returns)
// Dedicated full-page route conforming to modal restriction policy.
// ==============================================================================

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  RotateCcw,
  RefreshCw,
  Eye,
  CheckCircle2,
  Clock,
  XCircle,
  AlertCircle,
  Truck,
  ArrowLeftRight,
  ExternalLink,
  ShieldCheck,
} from 'lucide-react';
import {
  AdminPageHeader,
  DataTable,
  DataTableToolbar,
  Pagination,
  ErrorState,
  StatusBadge,
  type Column,
} from '@/components/admin';
import { PermissionGuard } from '@/features/admin';
import { useStaffAuth } from '@/features/admin/context/StaffAuthContext';
import {
  fetchAdminReturns,
  type AdminReturnRequestItem,
  type AdminReturnsKPIs,
} from '@/features/admin/services/admin-return-service';

const formatINR = (amt: number) => {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amt);
};

const formatDateTime = (dateStr?: string) => {
  if (!dateStr) return '—';
  try {
    const d = new Date(dateStr);
    return d.toLocaleString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    return dateStr;
  }
};

export default function AdminReturnsPage() {
  const { hasPermission, isSuperAdmin } = useStaffAuth();
  const canManageExchanges = isSuperAdmin || hasPermission('EXCHANGE_MANAGE');

  const [returns, setReturns] = useState<AdminReturnRequestItem[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [page, setPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(20);

  const [search, setSearch] = useState<string>('');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');

  const [kpis, setKpis] = useState<AdminReturnsKPIs>({
    totalReturns: 0,
    pendingReview: 0,
    underReview: 0,
    approvedProcessing: 0,
    completedRefunded: 0,
    rejected: 0,
  });

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const refreshReturns = useCallback(async () => {
    setIsRefreshing(true);
    setError(null);
    try {
      const res = await fetchAdminReturns({
        page,
        pageSize,
        search,
        status: selectedStatus,
        requestType: 'RETURN',
      });
      setReturns(res.returns);
      setTotalCount(res.totalCount);
      setKpis(res.kpis);
    } catch (err: unknown) {
      console.error('[AdminReturns] Refresh error:', err);
      setError('Failed to reload return requests.');
    } finally {
      setIsRefreshing(false);
    }
  }, [page, pageSize, search, selectedStatus]);

  useEffect(() => {
    let isMounted = true;
    fetchAdminReturns({
      page,
      pageSize,
      search,
      status: selectedStatus,
      requestType: 'RETURN',
    })
      .then((res) => {
        if (!isMounted) return;
        setReturns(res.returns);
        setTotalCount(res.totalCount);
        setKpis(res.kpis);
        setIsLoading(false);
      })
      .catch((err: unknown) => {
        if (!isMounted) return;
        console.error('[AdminReturns] Initial load error:', err);
        setError('Failed to load return requests from Supabase.');
        setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [page, pageSize, search, selectedStatus]);

  const columns: Column<AdminReturnRequestItem>[] = [
    {
      header: 'Return Reference',
      accessorKey: 'id',
      cell: (row) => (
        <div className="space-y-0.5">
          <Link
            href={`/admin/returns/${row.id}`}
            className="font-mono text-xs font-semibold text-[#141413] hover:text-[#9E8975] transition-colors flex items-center gap-1 group"
          >
            <span>RET-{row.id.slice(0, 8).toUpperCase()}</span>
            <ExternalLink className="h-3 w-3 opacity-0 group-hover:opacity-100 transition-opacity" />
          </Link>
          <span className="text-[10px] text-[#706E6B] block">
            {formatDateTime(row.createdAt)}
          </span>
        </div>
      ),
    },
    {
      header: 'Order Reference',
      accessorKey: 'orderNumber',
      cell: (row) => (
        <Link
          href={`/admin/orders/${row.orderId}`}
          className="font-mono text-xs text-[#9E8975] hover:text-[#141413] flex items-center gap-1 transition-colors"
        >
          <span>{row.orderNumber}</span>
          <ExternalLink className="h-2.5 w-2.5" />
        </Link>
      ),
    },
    {
      header: 'Patron Client',
      accessorKey: 'customerName',
      cell: (row) => (
        <div className="space-y-0.5">
          <div className="text-xs font-medium text-[#141413]">{row.customerName}</div>
          <div className="text-[10px] text-[#706E6B] font-mono">
            {row.customerPhone || row.customerEmail || 'Guest'}
          </div>
        </div>
      ),
    },
    {
      header: 'Returned Garments',
      accessorKey: 'items',
      cell: (row) => (
        <div className="space-y-0.5 max-w-xs">
          <span className="text-xs font-semibold text-[#141413] block">
            {row.items.length} {row.items.length === 1 ? 'item' : 'items'}
          </span>
          {row.items.length > 0 && (
            <span className="text-[10px] text-[#706E6B] block truncate">
              {row.items[0].name} ({row.items[0].selectedSize})
              {row.items.length > 1 ? ` +${row.items.length - 1} more` : ''}
            </span>
          )}
        </div>
      ),
    },
    {
      header: 'Stated Reason',
      accessorKey: 'reason',
      cell: (row) => (
        <div className="max-w-[200px]">
          <span className="text-xs text-[#141413] line-clamp-1 italic">
            &quot;{row.reason}&quot;
          </span>
          {row.photos.length > 0 && (
            <span className="text-[10px] text-emerald-700 font-semibold block mt-0.5">
              {row.photos.length} proof photos attached
            </span>
          )}
        </div>
      ),
    },
    {
      header: 'Claim Value',
      accessorKey: 'refundAmount',
      cell: (row) => (
        <div className="text-right space-y-0.5">
          <div className="font-sans text-xs font-bold text-[#141413]">
            {formatINR(row.refundAmount > 0 ? row.refundAmount : row.orderTotal)}
          </div>
          <div className="text-[10px] text-[#706E6B]">
            Order: {formatINR(row.orderTotal)}
          </div>
        </div>
      ),
    },
    {
      header: 'Status',
      accessorKey: 'status',
      cell: (row) => <StatusBadge status={row.status} size="sm" />,
    },
    {
      header: 'Actions',
      className: 'text-right',
      cell: (row) => (
        <div className="flex items-center justify-end gap-1.5">
          <Link
            href={`/admin/returns/${row.id}`}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-[#141413] bg-white hover:bg-[#F4F1EA] border border-[#E8E5DF] rounded-xs transition-colors"
          >
            <Eye className="h-3.5 w-3.5 text-[#9E8975]" />
            <span>Inspect &middot; QC</span>
          </Link>
        </div>
      ),
    },
  ];

  return (
    <PermissionGuard permission="RETURN_VIEW">
      <div className="space-y-6">
        {/* Header */}
        <AdminPageHeader
          title="Customer Returns & QC Inspection"
          subtitle="Manage luxury return requests, quality control inspections, and refund settlements"
          breadcrumbs={[
            { label: 'Operations Cockpit', href: '/admin' },
            { label: 'Returns & Exchanges', href: '/admin/returns' },
            { label: 'Return Requests' },
          ]}
          actions={
            <div className="flex items-center gap-2">
              {canManageExchanges && (
                <Link
                  href="/admin/exchanges"
                  className="inline-flex items-center gap-2 px-3 py-1.5 border border-[#E8E5DF] text-[#141413] bg-white hover:bg-[#F4F1EA] text-xs font-medium rounded-xs transition-colors"
                >
                  <ArrowLeftRight className="h-3.5 w-3.5 text-[#9E8975]" />
                  <span>Size Exchanges</span>
                </Link>
              )}
              <button
                type="button"
                onClick={refreshReturns}
                disabled={isRefreshing || isLoading}
                className="inline-flex items-center gap-2 px-3 py-1.5 border border-[#E8E5DF] text-[#141413] bg-white hover:bg-[#F4F1EA] text-xs font-medium rounded-xs transition-colors disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 text-[#9E8975] ${
                    isRefreshing ? 'animate-spin' : ''
                  }`}
                />
                <span>Refresh</span>
              </button>
            </div>
          }
        />

        {/* Returns KPI Cards */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="bg-white p-3.5 rounded-xs border border-[#E8E5DF] space-y-1">
            <div className="flex items-center justify-between text-[#706E6B]">
              <span className="text-[10px] uppercase font-bold tracking-wider">Total Returns</span>
              <RotateCcw className="h-3.5 w-3.5 text-[#9E8975]" />
            </div>
            <div className="text-base font-bold font-sans text-[#141413]">
              {kpis.totalReturns}
            </div>
            <div className="text-[10px] text-[#706E6B]">All-time claims filed</div>
          </div>

          <div className="bg-white p-3.5 rounded-xs border border-[#E8E5DF] space-y-1">
            <div className="flex items-center justify-between text-[#706E6B]">
              <span className="text-[10px] uppercase font-bold tracking-wider">Pending Review</span>
              <Clock className="h-3.5 w-3.5 text-amber-600" />
            </div>
            <div className="text-base font-bold font-sans text-amber-700">
              {kpis.pendingReview}
            </div>
            <div className="text-[10px] text-[#706E6B]">Awaiting initial review</div>
          </div>

          <div className="bg-white p-3.5 rounded-xs border border-[#E8E5DF] space-y-1">
            <div className="flex items-center justify-between text-[#706E6B]">
              <span className="text-[10px] uppercase font-bold tracking-wider">Under QC</span>
              <ShieldCheck className="h-3.5 w-3.5 text-blue-600" />
            </div>
            <div className="text-base font-bold font-sans text-blue-700">
              {kpis.underReview}
            </div>
            <div className="text-[10px] text-[#706E6B]">In-vault inspection</div>
          </div>

          <div className="bg-white p-3.5 rounded-xs border border-[#E8E5DF] space-y-1">
            <div className="flex items-center justify-between text-[#706E6B]">
              <span className="text-[10px] uppercase font-bold tracking-wider">Pickup / Transit</span>
              <Truck className="h-3.5 w-3.5 text-purple-600" />
            </div>
            <div className="text-base font-bold font-sans text-purple-700">
              {kpis.approvedProcessing}
            </div>
            <div className="text-[10px] text-[#706E6B]">Courier return transit</div>
          </div>

          <div className="bg-white p-3.5 rounded-xs border border-[#E8E5DF] space-y-1">
            <div className="flex items-center justify-between text-[#706E6B]">
              <span className="text-[10px] uppercase font-bold tracking-wider">Completed</span>
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
            </div>
            <div className="text-base font-bold font-sans text-emerald-700">
              {kpis.completedRefunded}
            </div>
            <div className="text-[10px] text-[#706E6B]">Refunded to patron</div>
          </div>

          <div className="bg-white p-3.5 rounded-xs border border-[#E8E5DF] space-y-1">
            <div className="flex items-center justify-between text-[#706E6B]">
              <span className="text-[10px] uppercase font-bold tracking-wider">Declined</span>
              <XCircle className="h-3.5 w-3.5 text-[#706E6B]" />
            </div>
            <div className="text-base font-bold font-sans text-[#706E6B]">
              {kpis.rejected}
            </div>
            <div className="text-[10px] text-[#706E6B]">Non-compliant / damaged</div>
          </div>
        </div>

        {/* Filters Toolbar */}
        <DataTableToolbar
          searchPlaceholder="Search return ref, order number, patron name, phone..."
          searchQuery={search}
          onSearchChange={(val) => {
            setSearch(val);
            setPage(1);
          }}
          filters={
            <div className="flex items-center gap-2">
              <select
                value={selectedStatus}
                onChange={(e) => {
                  setSelectedStatus(e.target.value);
                  setPage(1);
                }}
                className="text-xs border border-[#E8E5DF] bg-white px-3 py-2 text-[#141413] focus:border-[#141413] focus:outline-none"
              >
                <option value="ALL">All Return States</option>
                <option value="PENDING">Pending Review</option>
                <option value="UNDER_REVIEW">Under QC Review</option>
                <option value="APPROVED">Approved (Pickup Arranged)</option>
                <option value="RECEIVED">Received at Warehouse</option>
                <option value="INSPECTED">QC Inspected</option>
                <option value="PROCESSING">Processing Payout</option>
                <option value="REFUND_PENDING">Refund Pending Settlement</option>
                <option value="REFUND_FAILED">Refund Failed (Action Needed)</option>
                <option value="COMPLETED">Completed &amp; Refunded</option>
                <option value="REJECTED">Declined / Ineligible</option>
              </select>
            </div>
          }
          hasActiveFilters={selectedStatus !== 'ALL' || search !== ''}
          onClearFilters={() => {
            setSearch('');
            setSelectedStatus('ALL');
            setPage(1);
          }}
        />

        {/* Error State */}
        {error && (
          <ErrorState
            title="Failed to Load Returns"
            message={error}
            onRetry={refreshReturns}
          />
        )}

        {/* Data Table */}
        {!error && (
          <div className="space-y-4">
            <DataTable<AdminReturnRequestItem>
              data={returns}
              columns={columns}
              isLoading={isLoading}
              rowKey={(item) => item.id}
              emptyTitle="No Return Requests Found"
              emptyDescription="No customer return requests match your search query or filter selection."
            />

            <Pagination
              currentPage={page}
              pageSize={pageSize}
              totalPages={Math.ceil(totalCount / pageSize) || 1}
              totalCount={totalCount}
              onPageChange={(p) => setPage(p)}
              onPageSizeChange={(sz) => {
                setPageSize(sz);
                setPage(1);
              }}
            />
          </div>
        )}
      </div>
    </PermissionGuard>
  );
}
