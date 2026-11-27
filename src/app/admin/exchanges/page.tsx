'use client';

// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Admin Size Exchanges & Fit Adjustments Master Ledger (/admin/exchanges)
// Dedicated full-page route conforming to modal restriction policy.
// ==============================================================================

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  ArrowLeftRight,
  RefreshCw,
  Eye,
  CheckCircle2,
  Clock,
  XCircle,
  RotateCcw,
  ExternalLink,
  ShieldCheck,
  Shirt,
} from 'lucide-react';
import {
  AdminPageHeader,
  DataTable,
  DataTableToolbar,
  Pagination,
  ErrorState,
  StatusBadge,
  ConfirmationDialog,
  type Column,
} from '@/components/admin';
import { PermissionGuard } from '@/features/admin';
import { useStaffAuth } from '@/features/admin/context/StaffAuthContext';
import {
  fetchAdminExchanges,
  updateAdminReturnStatus,
  approveAdminExchangeWithReservation,
  type AdminReturnRequestItem,
  type AdminExchangesKPIs,
} from '@/features/admin/services/admin-return-service';
import { toast } from '@/components/shared';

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

export default function AdminExchangesPage() {
  const { hasPermission, isSuperAdmin, staffUser } = useStaffAuth();
  const canManage = isSuperAdmin || hasPermission('EXCHANGE_MANAGE');

  const [exchanges, setExchanges] = useState<AdminReturnRequestItem[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [page, setPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(20);

  const [search, setSearch] = useState<string>('');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');

  const [kpis, setKpis] = useState<AdminExchangesKPIs>({
    totalExchanges: 0,
    pendingExchanges: 0,
    approvedExchanges: 0,
    completedExchanges: 0,
    rejectedExchanges: 0,
  });

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Quick Action Dialog
  const [actionItem, setActionItem] = useState<{
    item: AdminReturnRequestItem;
    targetStatus: 'APPROVED' | 'COMPLETED' | 'REJECTED';
  } | null>(null);
  const [isSubmittingAction, setIsSubmittingAction] = useState<boolean>(false);

  const refreshExchanges = useCallback(async () => {
    setIsRefreshing(true);
    setError(null);
    try {
      const res = await fetchAdminExchanges({
        page,
        pageSize,
        search,
        status: selectedStatus,
      });
      setExchanges(res.exchanges);
      setTotalCount(res.totalCount);
      setKpis(res.kpis);
    } catch (err: unknown) {
      console.error('[AdminExchanges] Refresh error:', err);
      setError('Failed to reload size exchange records.');
    } finally {
      setIsRefreshing(false);
    }
  }, [page, pageSize, search, selectedStatus]);

  useEffect(() => {
    let isMounted = true;
    fetchAdminExchanges({
      page,
      pageSize,
      search,
      status: selectedStatus,
    })
      .then((res) => {
        if (!isMounted) return;
        setExchanges(res.exchanges);
        setTotalCount(res.totalCount);
        setKpis(res.kpis);
        setIsLoading(false);
      })
      .catch((err: unknown) => {
        if (!isMounted) return;
        console.error('[AdminExchanges] Initial load error:', err);
        setError('Failed to load size exchange requests from Supabase.');
        setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [page, pageSize, search, selectedStatus]);

  const handleExecuteQuickAction = async () => {
    if (!actionItem) return;
    setIsSubmittingAction(true);

    try {
      if (actionItem.targetStatus === 'APPROVED') {
        const firstItem = actionItem.item.items[0];
        const targetSize =
          actionItem.item.requestedExchangeSize || firstItem?.selectedSize || 'M';
        if (firstItem?.sku) {
          await approveAdminExchangeWithReservation(
            actionItem.item.id,
            firstItem.sku,
            targetSize,
            firstItem.quantity || 1
          );
        } else {
          await updateAdminReturnStatus(
            actionItem.item.id,
            {
              status: 'APPROVED',
              adminNotes: `Size exchange approved via exchanges ledger.`,
            },
            staffUser?.email
          );
        }
      } else {
        await updateAdminReturnStatus(
          actionItem.item.id,
          {
            status: actionItem.targetStatus,
            adminNotes: `Size exchange marked as ${actionItem.targetStatus} via exchanges ledger.`,
          },
          staffUser?.email
        );
      }

      toast.success('Exchange Updated', {
        description: `Exchange for order ${actionItem.item.orderNumber} is now ${actionItem.targetStatus}.`,
      });

      setActionItem(null);
      await refreshExchanges();
    } catch (err: unknown) {
      toast.error('Action Failed', {
        description: err instanceof Error ? err.message : 'Unknown database error',
      });
    } finally {
      setIsSubmittingAction(false);
    }
  };

  const columns: Column<AdminReturnRequestItem>[] = [
    {
      header: 'Exchange Ref',
      accessorKey: 'id',
      cell: (row) => (
        <div className="space-y-0.5">
          <span className="font-mono text-xs font-semibold text-[#141413] block">
            EXC-{row.id.slice(0, 8).toUpperCase()}
          </span>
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
      header: 'Current Garment',
      accessorKey: 'items',
      cell: (row) => {
        const item = row.items[0];
        return (
          <div className="space-y-0.5">
            <span className="text-xs font-medium text-[#141413] block truncate max-w-xs">
              {item ? item.name : 'Garment'}
            </span>
            <div className="text-[10px] text-[#706E6B] font-mono">
              Original Size:{' '}
              <span className="font-bold text-[#141413]">{item?.selectedSize || '—'}</span>
            </div>
          </div>
        );
      },
    },
    {
      header: 'Requested Size',
      accessorKey: 'requestedExchangeSize',
      cell: (row) => (
        <div className="space-y-1">
          <span className="font-mono text-xs font-bold text-[#141413] bg-[#ECFDF5] px-2 py-0.5 rounded-xs border border-[#A7F3D0] inline-block">
            {row.requestedExchangeSize || 'Not specified'}
          </span>
          <span className="text-[10px] text-[#706E6B] block italic line-clamp-1">
            Reason: {row.reason}
          </span>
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
            href={`/admin/orders/${row.orderId}`}
            className="p-1.5 text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] rounded-xs transition-colors"
            title="View Sales Order Dossier"
          >
            <Eye className="h-3.5 w-3.5" />
          </Link>

          {canManage && (row.status === 'PENDING' || row.status === 'UNDER_REVIEW') && (
            <button
              type="button"
              onClick={() => setActionItem({ item: row, targetStatus: 'APPROVED' })}
              className="px-2 py-1 text-xs font-medium text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-xs transition-colors"
              title="Authorize Size Exchange"
            >
              Approve
            </button>
          )}

          {canManage && (row.status === 'APPROVED' || row.status === 'PROCESSING') && (
            <button
              type="button"
              onClick={() => setActionItem({ item: row, targetStatus: 'COMPLETED' })}
              className="px-2 py-1 text-xs font-medium text-[#141413] bg-white hover:bg-[#F4F1EA] border border-[#E8E5DF] rounded-xs transition-colors"
              title="Mark Exchange Dispatched &amp; Completed"
            >
              Complete
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <PermissionGuard permission="EXCHANGE_MANAGE">
      <div className="space-y-6">
        {/* Header */}
        <AdminPageHeader
          title="Size Exchanges &amp; Fit Adjustments"
          subtitle="Manage customer size swap requests, exchange stock allocation, and dispatch tracking"
          breadcrumbs={[
            { label: 'Operations Cockpit', href: '/admin' },
            { label: 'Returns & Exchanges', href: '/admin/returns' },
            { label: 'Size Exchanges' },
          ]}
          actions={
            <div className="flex items-center gap-2">
              <Link
                href="/admin/returns"
                className="inline-flex items-center gap-2 px-3 py-1.5 border border-[#E8E5DF] text-[#141413] bg-white hover:bg-[#F4F1EA] text-xs font-medium rounded-xs transition-colors"
              >
                <RotateCcw className="h-3.5 w-3.5 text-[#9E8975]" />
                <span>Return Requests</span>
              </Link>
              <button
                type="button"
                onClick={refreshExchanges}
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

        {/* Exchange KPI Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="bg-white p-3.5 rounded-xs border border-[#E8E5DF] space-y-1">
            <div className="flex items-center justify-between text-[#706E6B]">
              <span className="text-[10px] uppercase font-bold tracking-wider">Total Exchanges</span>
              <ArrowLeftRight className="h-3.5 w-3.5 text-[#9E8975]" />
            </div>
            <div className="text-base font-bold font-sans text-[#141413]">
              {kpis.totalExchanges}
            </div>
            <div className="text-[10px] text-[#706E6B]">Total size change requests</div>
          </div>

          <div className="bg-white p-3.5 rounded-xs border border-[#E8E5DF] space-y-1">
            <div className="flex items-center justify-between text-[#706E6B]">
              <span className="text-[10px] uppercase font-bold tracking-wider">Pending Review</span>
              <Clock className="h-3.5 w-3.5 text-amber-600" />
            </div>
            <div className="text-base font-bold font-sans text-amber-700">
              {kpis.pendingExchanges}
            </div>
            <div className="text-[10px] text-[#706E6B]">Awaiting vault allocation</div>
          </div>

          <div className="bg-white p-3.5 rounded-xs border border-[#E8E5DF] space-y-1">
            <div className="flex items-center justify-between text-[#706E6B]">
              <span className="text-[10px] uppercase font-bold tracking-wider">Approved / Transit</span>
              <ShieldCheck className="h-3.5 w-3.5 text-blue-600" />
            </div>
            <div className="text-base font-bold font-sans text-blue-700">
              {kpis.approvedExchanges}
            </div>
            <div className="text-[10px] text-[#706E6B]">Stock reserved &amp; in transit</div>
          </div>

          <div className="bg-white p-3.5 rounded-xs border border-[#E8E5DF] space-y-1">
            <div className="flex items-center justify-between text-[#706E6B]">
              <span className="text-[10px] uppercase font-bold tracking-wider">Completed Swaps</span>
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
            </div>
            <div className="text-base font-bold font-sans text-emerald-700">
              {kpis.completedExchanges}
            </div>
            <div className="text-[10px] text-[#706E6B]">Delivered replacement sizes</div>
          </div>
        </div>

        {/* Filters Toolbar */}
        <DataTableToolbar
          searchPlaceholder="Search order ref, patron name, requested size, reason..."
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
                <option value="ALL">All Exchange States</option>
                <option value="PENDING">Pending Review</option>
                <option value="UNDER_REVIEW">Under Review</option>
                <option value="APPROVED">Approved (Allocated)</option>
                <option value="PROCESSING">Processing Exchange</option>
                <option value="COMPLETED">Completed Swaps</option>
                <option value="REJECTED">Declined Requests</option>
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
            title="Failed to Load Exchanges"
            message={error}
            onRetry={refreshExchanges}
          />
        )}

        {/* Data Table */}
        {!error && (
          <div className="space-y-4">
            <DataTable<AdminReturnRequestItem>
              data={exchanges}
              columns={columns}
              isLoading={isLoading}
              rowKey={(item) => item.id}
              emptyTitle="No Size Exchanges Found"
              emptyDescription="No customer size exchange requests match your search query or filter selection."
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

        {/* Confirmation Dialog */}
        {actionItem && (
          <ConfirmationDialog
            isOpen={Boolean(actionItem)}
            title={`Confirm Exchange Action: ${actionItem.targetStatus}`}
            message={`Are you sure you wish to set this size exchange request for order ${actionItem.item.orderNumber} to "${actionItem.targetStatus}"? This will update customer tracking and log an audit trail.`}
            entityName={actionItem.item.orderNumber}
            confirmLabel="Confirm Action"
            isDestructive={actionItem.targetStatus === 'REJECTED'}
            isLoading={isSubmittingAction}
            onConfirm={handleExecuteQuickAction}
            onClose={() => setActionItem(null)}
          />
        )}
      </div>
    </PermissionGuard>
  );
}
