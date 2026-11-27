'use client';

// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Admin Storefront Merchandising Banners Master Ledger (/admin/marketing/banners)
// Dedicated full-page route conforming to modal restriction policy.
// ==============================================================================

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  Image as ImageIcon,
  Plus,
  RefreshCw,
  Power,
  Trash2,
  ExternalLink,
  Layers,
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
  fetchAdminBanners,
  updateAdminBannerStatus,
  deleteAdminBanner,
  type AdminBannersKPIs,
} from '@/features/admin/services/admin-marketing-service';
import type { Banner } from '@/types';
import { toast } from '@/components/shared';

export default function AdminBannersPage() {
  const { hasPermission, isSuperAdmin, staffUser } = useStaffAuth();
  const canManage = isSuperAdmin || hasPermission('MARKETING_MANAGE') || hasPermission('CMS_EDIT');

  const [banners, setBanners] = useState<Banner[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [page, setPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(20);

  const [search, setSearch] = useState<string>('');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');

  const [kpis, setKpis] = useState<AdminBannersKPIs>({
    totalBanners: 0,
    activeBanners: 0,
    inactiveBanners: 0,
  });

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const [bannerToDelete, setBannerToDelete] = useState<Banner | null>(null);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);

  const refreshBanners = useCallback(async () => {
    setIsRefreshing(true);
    setError(null);
    try {
      const res = await fetchAdminBanners({
        page,
        pageSize,
        search,
        status: selectedStatus,
      });
      setBanners(res.banners);
      setTotalCount(res.totalCount);
      setKpis(res.kpis);
    } catch (err: unknown) {
      console.error('[AdminBanners] Refresh error:', err);
      toast.error('Failed to reload banner records.');
    } finally {
      setIsRefreshing(false);
    }
  }, [page, pageSize, search, selectedStatus]);

  useEffect(() => {
    let isMounted = true;
    fetchAdminBanners({
      page,
      pageSize,
      search,
      status: selectedStatus,
    })
      .then((res) => {
        if (!isMounted) return;
        setBanners(res.banners);
        setTotalCount(res.totalCount);
        setKpis(res.kpis);
        setIsLoading(false);
      })
      .catch((err: unknown) => {
        if (!isMounted) return;
        console.error('[AdminBanners] Initial load error:', err);
        setError('Failed to load storefront merchandising banners from Supabase.');
        setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [page, pageSize, search, selectedStatus]);

  const handleToggleStatus = async (banner: Banner) => {
    const newStatus = !banner.isActive;
    try {
      await updateAdminBannerStatus(banner.id, newStatus, staffUser?.email);
      toast.success(newStatus ? 'Banner Activated' : 'Banner Deactivated', {
        description: `Banner "${banner.title}" is now ${newStatus ? 'live on storefront' : 'hidden'}.`,
      });
      await refreshBanners();
    } catch (err: unknown) {
      toast.error('Status Update Failed', {
        description: err instanceof Error ? err.message : 'Unknown database error',
      });
    }
  };

  const handleConfirmDelete = async () => {
    if (!bannerToDelete) return;
    setIsDeleting(true);
    try {
      await deleteAdminBanner(bannerToDelete.id, staffUser?.email);
      toast.success('Banner Deleted', {
        description: `Banner "${bannerToDelete.title}" was permanently removed.`,
      });
      setBannerToDelete(null);
      await refreshBanners();
    } catch (err: unknown) {
      toast.error('Deletion Failed', {
        description: err instanceof Error ? err.message : 'Unknown database error',
      });
    } finally {
      setIsDeleting(false);
    }
  };

  const columns: Column<Banner>[] = [
    {
      header: 'Visual Banner',
      accessorKey: 'imageUrl',
      cell: (row) => (
        <div className="flex items-center gap-3">
          <div className="h-12 w-20 relative bg-[#F4F1EA] rounded-xs overflow-hidden border border-[#E8E5DF] shrink-0">
            {row.imageUrl && (row.imageUrl.startsWith('/') || row.imageUrl.startsWith('http://') || row.imageUrl.startsWith('https://')) ? (
              <Image
                src={row.imageUrl}
                alt={row.altText || row.title}
                fill
                unoptimized
                className="object-cover"
                sizes="80px"
              />
            ) : (
              <div className="h-full w-full flex items-center justify-center text-[#9E8975]">
                <ImageIcon className="h-4 w-4" />
              </div>
            )}
          </div>
          <div className="space-y-0.5 max-w-xs">
            <span className="font-serif text-xs font-semibold text-[#141413] block">
              {row.title}
            </span>
            {row.altText && (
              <span className="text-[10px] text-[#706E6B] block line-clamp-1 italic">
                Alt: {row.altText}
              </span>
            )}
          </div>
        </div>
      ),
    },
    {
      header: 'Destination Link',
      accessorKey: 'destinationUrl',
      cell: (row) => (
        <Link
          href={row.destinationUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="font-mono text-xs text-[#9E8975] hover:text-[#141413] flex items-center gap-1 group"
        >
          <span>{row.destinationUrl}</span>
          <ExternalLink className="h-3 w-3 opacity-0 group-hover:opacity-100 transition-opacity" />
        </Link>
      ),
    },
    {
      header: 'Display Priority',
      accessorKey: 'displayOrder',
      cell: (row) => (
        <div className="font-mono text-xs font-bold text-[#141413]">
          #{row.displayOrder}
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
              title={row.isActive ? 'Hide from Storefront' : 'Publish to Storefront'}
            >
              <Power className="h-3.5 w-3.5" />
            </button>
          )}

          {canManage && (
            <button
              type="button"
              onClick={() => setBannerToDelete(row)}
              className="p-1.5 text-[#706E6B] hover:text-rose-600 hover:bg-rose-50 rounded-xs transition-colors"
              title="Delete Banner"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <PermissionGuard permission="MARKETING_MANAGE">
      <div className="space-y-6">
        {/* Header */}
        <AdminPageHeader
          title="Storefront Merchandising Banners"
          subtitle="Manage hero carousels, campaign banners, and promotional storefront links"
          breadcrumbs={[
            { label: 'Operations Cockpit', href: '/admin' },
            { label: 'Marketing & Promos', href: '/admin/marketing' },
            { label: 'Storefront Banners' },
          ]}
          actions={
            <div className="flex items-center gap-2">
              <Link
                href="/admin/marketing/banners/new"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#141413] text-white hover:bg-[#262624] text-xs font-medium rounded-xs transition-colors"
              >
                <Plus className="h-3.5 w-3.5 text-[#9E8975]" />
                <span>New Banner</span>
              </Link>
              <button
                type="button"
                onClick={refreshBanners}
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

        {/* Banner KPI Cards */}
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          <div className="bg-white p-3.5 rounded-xs border border-[#E8E5DF] space-y-1">
            <div className="flex items-center justify-between text-[#706E6B]">
              <span className="text-[10px] uppercase font-bold tracking-wider">Total Banners</span>
              <ImageIcon className="h-3.5 w-3.5 text-[#9E8975]" />
            </div>
            <div className="text-base font-bold font-sans text-[#141413]">
              {kpis.totalBanners}
            </div>
            <div className="text-[10px] text-[#706E6B]">All registered creative assets</div>
          </div>

          <div className="bg-white p-3.5 rounded-xs border border-[#E8E5DF] space-y-1">
            <div className="flex items-center justify-between text-[#706E6B]">
              <span className="text-[10px] uppercase font-bold tracking-wider">Active on Storefront</span>
              <Layers className="h-3.5 w-3.5 text-emerald-600" />
            </div>
            <div className="text-base font-bold font-sans text-emerald-700">
              {kpis.activeBanners}
            </div>
            <div className="text-[10px] text-[#706E6B]">Displayed on live homepage</div>
          </div>

          <div className="bg-white p-3.5 rounded-xs border border-[#E8E5DF] space-y-1">
            <div className="flex items-center justify-between text-[#706E6B]">
              <span className="text-[10px] uppercase font-bold tracking-wider">Inactive / Staged</span>
              <ImageIcon className="h-3.5 w-3.5 text-[#706E6B]" />
            </div>
            <div className="text-base font-bold font-sans text-[#706E6B]">
              {kpis.inactiveBanners}
            </div>
            <div className="text-[10px] text-[#706E6B]">Drafts and hidden banners</div>
          </div>
        </div>

        {/* Filters Toolbar */}
        <DataTableToolbar
          searchPlaceholder="Search banner title, link, alt text..."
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
                <option value="ALL">All Banners</option>
                <option value="ACTIVE">Active (Published)</option>
                <option value="INACTIVE">Inactive (Hidden)</option>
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
            title="Failed to Load Banners"
            message={error}
            onRetry={refreshBanners}
          />
        )}

        {/* Data Table */}
        {!error && (
          <div className="space-y-4">
            <DataTable<Banner>
              data={banners}
              columns={columns}
              isLoading={isLoading}
              rowKey={(item) => item.id}
              emptyTitle="No Storefront Banners Found"
              emptyDescription="No merchandising banners match your query or filter selection."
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
        {bannerToDelete && (
          <ConfirmationDialog
            isOpen={Boolean(bannerToDelete)}
            title={`Delete Banner "${bannerToDelete.title}"`}
            message={`Are you sure you wish to permanently delete the banner "${bannerToDelete.title}"? It will immediately disappear from the storefront carousel.`}
            entityName={bannerToDelete.title}
            confirmLabel="Delete Banner"
            isDestructive={true}
            isLoading={isDeleting}
            onConfirm={handleConfirmDelete}
            onClose={() => setBannerToDelete(null)}
          />
        )}
      </div>
    </PermissionGuard>
  );
}
