'use client';

// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Admin Coupons & Vouchers Master Ledger (/admin/marketing/coupons)
// Dedicated full-page route conforming to modal restriction policy.
// ==============================================================================

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  Gift,
  Plus,
  RefreshCw,
  Copy,
  Check,
  Power,
  Trash2,
  Sparkles,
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
  fetchAdminCoupons,
  updateAdminCouponStatus,
  deleteAdminCoupon,
  type AdminCouponsKPIs,
} from '@/features/admin/services/admin-marketing-service';
import type { Coupon } from '@/types';
import { toast } from '@/components/shared';

const formatDate = (dateStr?: string) => {
  if (!dateStr) return 'No Expiry';
  try {
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return dateStr;
  }
};

const formatINR = (amt: number) => {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amt);
};

export default function AdminCouponsPage() {
  const { hasPermission, isSuperAdmin, staffUser } = useStaffAuth();
  const canManage = isSuperAdmin || hasPermission('COUPON_UPDATE') || hasPermission('MARKETING_MANAGE');
  const canDelete = isSuperAdmin || hasPermission('COUPON_DELETE');

  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [page, setPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(20);

  const [search, setSearch] = useState<string>('');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');

  const [kpis, setKpis] = useState<AdminCouponsKPIs>({
    totalCoupons: 0,
    activeCoupons: 0,
    totalRedemptions: 0,
    percentageCount: 0,
    fixedCount: 0,
  });

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [couponToDelete, setCouponToDelete] = useState<Coupon | null>(null);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);

  const refreshCoupons = useCallback(async () => {
    setIsRefreshing(true);
    setError(null);
    try {
      const res = await fetchAdminCoupons({
        page,
        pageSize,
        search,
        status: selectedStatus,
      });
      setCoupons(res.coupons);
      setTotalCount(res.totalCount);
      setKpis(res.kpis);
    } catch (err: unknown) {
      console.error('[AdminCoupons] Refresh error:', err);
      toast.error('Failed to reload coupon records.');
    } finally {
      setIsRefreshing(false);
    }
  }, [page, pageSize, search, selectedStatus]);

  useEffect(() => {
    let isMounted = true;
    fetchAdminCoupons({
      page,
      pageSize,
      search,
      status: selectedStatus,
    })
      .then((res) => {
        if (!isMounted) return;
        setCoupons(res.coupons);
        setTotalCount(res.totalCount);
        setKpis(res.kpis);
        setIsLoading(false);
      })
      .catch((err: unknown) => {
        if (!isMounted) return;
        console.error('[AdminCoupons] Initial load error:', err);
        setError('Failed to load promotional vouchers from Supabase.');
        setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [page, pageSize, search, selectedStatus]);

  const handleCopy = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    toast.success('Copied to clipboard', { description: code });
    setTimeout(() => {
      setCopiedCode(null);
    }, 2000);
  };

  const handleToggleStatus = async (coupon: Coupon) => {
    const newStatus = !coupon.isActive;
    try {
      await updateAdminCouponStatus(coupon.id, newStatus, staffUser?.email);
      toast.success(newStatus ? 'Coupon Activated' : 'Coupon Deactivated', {
        description: `Code ${coupon.code} is now ${newStatus ? 'active' : 'inactive'}.`,
      });
      await refreshCoupons();
    } catch (err: unknown) {
      toast.error('Status Update Failed', {
        description: err instanceof Error ? err.message : 'Unknown database error',
      });
    }
  };

  const handleConfirmDelete = async () => {
    if (!couponToDelete) return;
    setIsDeleting(true);
    try {
      await deleteAdminCoupon(couponToDelete.id, staffUser?.email);
      toast.success('Coupon Deleted', {
        description: `Coupon ${couponToDelete.code} was successfully removed.`,
      });
      setCouponToDelete(null);
      await refreshCoupons();
    } catch (err: unknown) {
      toast.error('Deletion Failed', {
        description: err instanceof Error ? err.message : 'Unknown database error',
      });
    } finally {
      setIsDeleting(false);
    }
  };

  const columns: Column<Coupon>[] = [
    {
      header: 'Coupon Code',
      accessorKey: 'code',
      cell: (row) => (
        <div className="space-y-1">
          <div className="flex items-center gap-1.5">
            <span className="font-mono text-xs font-bold text-[#141413] bg-[#F4F1EA] px-2 py-0.5 rounded-xs border border-[#E8E5DF]">
              {row.code}
            </span>
            <button
              type="button"
              onClick={() => handleCopy(row.code)}
              className="text-[#9E8975] hover:text-[#141413] p-1 transition-colors"
              title="Copy Coupon Code"
            >
              {copiedCode === row.code ? (
                <Check className="h-3 w-3 text-emerald-600" />
              ) : (
                <Copy className="h-3 w-3" />
              )}
            </button>
          </div>
          {row.description && (
            <p className="text-[11px] text-[#706E6B] max-w-xs line-clamp-1">
              {row.description}
            </p>
          )}
        </div>
      ),
    },
    {
      header: 'Discount Value',
      accessorKey: 'discountValue',
      cell: (row) => (
        <div className="space-y-0.5">
          <span className="font-sans text-xs font-bold text-[#141413] block">
            {row.discountType === 'PERCENTAGE'
              ? `${row.discountValue}% OFF`
              : `${formatINR(row.discountValue)} OFF`}
          </span>
          <span className="text-[10px] text-[#706E6B] block">
            {row.minOrderValue > 0
              ? `Min Order: ${formatINR(row.minOrderValue)}`
              : 'No minimum order'}
            {row.maxDiscount ? ` &middot; Cap: ${formatINR(row.maxDiscount)}` : ''}
          </span>
        </div>
      ),
    },
    {
      header: 'Redemptions',
      accessorKey: 'usedCount',
      cell: (row) => (
        <div className="space-y-0.5">
          <div className="font-sans text-xs font-semibold text-[#141413]">
            {row.usedCount} used
          </div>
          <span className="text-[10px] text-[#706E6B] block">
            {row.usageLimit ? `Limit: ${row.usageLimit} total` : 'Unlimited uses'}
          </span>
        </div>
      ),
    },
    {
      header: 'Validity Period',
      accessorKey: 'validUntil',
      cell: (row) => (
        <div className="space-y-0.5 text-xs text-[#141413]">
          <div>From: {formatDate(row.validFrom)}</div>
          <div className="text-[10px] text-[#706E6B]">
            Until: {formatDate(row.validUntil)}
          </div>
        </div>
      ),
    },
    {
      header: 'Status',
      accessorKey: 'isActive',
      cell: (row) => (
        <StatusBadge status={row.isActive ? 'ACTIVE' : 'INACTIVE'} size="sm" />
      ),
    },
    {
      header: 'Actions',
      className: 'text-right',
      cell: (row) => (
        <div className="flex items-center justify-end gap-1.5">
          {canManage && (
            <button
              type="button"
              onClick={() => handleToggleStatus(row)}
              className={`p-1.5 rounded-xs transition-colors ${
                row.isActive
                  ? 'text-emerald-700 hover:bg-emerald-50'
                  : 'text-[#706E6B] hover:bg-[#F4F1EA]'
              }`}
              title={row.isActive ? 'Deactivate Coupon' : 'Activate Coupon'}
            >
              <Power className="h-3.5 w-3.5" />
            </button>
          )}

          {canDelete && (
            <button
              type="button"
              onClick={() => setCouponToDelete(row)}
              className="p-1.5 text-[#706E6B] hover:text-rose-600 hover:bg-rose-50 rounded-xs transition-colors"
              title="Delete Coupon"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <PermissionGuard permission="COUPON_VIEW">
      <div className="space-y-6">
        {/* Header */}
        <AdminPageHeader
          title="Coupons & Promotional Vouchers"
          subtitle="Manage customer discount vouchers, redemption limits, and promotional incentives"
          breadcrumbs={[
            { label: 'Operations Cockpit', href: '/admin' },
            { label: 'Marketing & Promos', href: '/admin/marketing' },
            { label: 'Coupons & Vouchers' },
          ]}
          actions={
            <div className="flex items-center gap-2">
              <Link
                href="/admin/marketing/coupons/new"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#141413] text-white hover:bg-[#262624] text-xs font-medium rounded-xs transition-colors"
              >
                <Plus className="h-3.5 w-3.5 text-[#9E8975]" />
                <span>New Coupon</span>
              </Link>
              <button
                type="button"
                onClick={refreshCoupons}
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

        {/* Coupon KPI Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="bg-white p-3.5 rounded-xs border border-[#E8E5DF] space-y-1">
            <div className="flex items-center justify-between text-[#706E6B]">
              <span className="text-[10px] uppercase font-bold tracking-wider">Total Vouchers</span>
              <Gift className="h-3.5 w-3.5 text-[#9E8975]" />
            </div>
            <div className="text-base font-bold font-sans text-[#141413]">
              {kpis.totalCoupons}
            </div>
            <div className="text-[10px] text-[#706E6B]">
              {kpis.percentageCount} percentage &middot; {kpis.fixedCount} fixed
            </div>
          </div>

          <div className="bg-white p-3.5 rounded-xs border border-[#E8E5DF] space-y-1">
            <div className="flex items-center justify-between text-[#706E6B]">
              <span className="text-[10px] uppercase font-bold tracking-wider">Active Codes</span>
              <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
            </div>
            <div className="text-base font-bold font-sans text-emerald-700">
              {kpis.activeCoupons}
            </div>
            <div className="text-[10px] text-[#706E6B]">Available for checkout</div>
          </div>

          <div className="bg-white p-3.5 rounded-xs border border-[#E8E5DF] space-y-1">
            <div className="flex items-center justify-between text-[#706E6B]">
              <span className="text-[10px] uppercase font-bold tracking-wider">Total Redemptions</span>
              <Gift className="h-3.5 w-3.5 text-[#9E8975]" />
            </div>
            <div className="text-base font-bold font-sans text-[#141413]">
              {kpis.totalRedemptions}
            </div>
            <div className="text-[10px] text-[#706E6B]">Customer orders applied</div>
          </div>

          <div className="bg-white p-3.5 rounded-xs border border-[#E8E5DF] space-y-1">
            <div className="flex items-center justify-between text-[#706E6B]">
              <span className="text-[10px] uppercase font-bold tracking-wider">Percentage Promos</span>
              <Sparkles className="h-3.5 w-3.5 text-[#9E8975]" />
            </div>
            <div className="text-base font-bold font-sans text-[#141413]">
              {kpis.percentageCount}
            </div>
            <div className="text-[10px] text-[#706E6B]">Percentage-based discounts</div>
          </div>
        </div>

        {/* Filters Toolbar */}
        <DataTableToolbar
          searchPlaceholder="Search coupon code, description..."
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
                <option value="ALL">All Coupons</option>
                <option value="ACTIVE">Active Only</option>
                <option value="INACTIVE">Inactive Only</option>
                <option value="PERCENTAGE">Percentage Disocunts</option>
                <option value="FIXED_AMOUNT">Fixed Amount Discounts</option>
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
            title="Failed to Load Coupons"
            message={error}
            onRetry={refreshCoupons}
          />
        )}

        {/* Data Table */}
        {!error && (
          <div className="space-y-4">
            <DataTable<Coupon>
              data={coupons}
              columns={columns}
              isLoading={isLoading}
              rowKey={(item) => item.id}
              emptyTitle="No Coupons Found"
              emptyDescription="No promotional discount vouchers match your query or filter selection."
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

        {/* Delete Confirmation Dialog */}
        {couponToDelete && (
          <ConfirmationDialog
            isOpen={Boolean(couponToDelete)}
            title={`Delete Coupon ${couponToDelete.code}`}
            message={`Are you sure you wish to permanently delete the coupon "${couponToDelete.code}"? Customers will no longer be able to apply this discount at checkout.`}
            entityName={couponToDelete.code}
            confirmLabel="Delete Coupon"
            isDestructive={true}
            isLoading={isDeleting}
            onConfirm={handleConfirmDelete}
            onClose={() => setCouponToDelete(null)}
          />
        )}
      </div>
    </PermissionGuard>
  );
}
