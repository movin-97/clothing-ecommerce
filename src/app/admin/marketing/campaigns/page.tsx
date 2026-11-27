'use client';

// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Admin Sales & Curated Campaigns Master Ledger (/admin/marketing/campaigns)
// Dedicated full-page route conforming to modal restriction policy.
// ==============================================================================

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  Megaphone,
  Plus,
  RefreshCw,
  Power,
  Trash2,
  Calendar,
  Sparkles,
  ExternalLink,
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
  fetchAdminCampaigns,
  updateAdminCampaignStatus,
  deleteAdminCampaign,
  type AdminCampaignsKPIs,
} from '@/features/admin/services/admin-marketing-service';
import type { Campaign } from '@/types';
import { toast } from '@/components/shared';

const formatDate = (dateStr?: string) => {
  if (!dateStr) return '—';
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

export default function AdminCampaignsPage() {
  const { hasPermission, isSuperAdmin, staffUser } = useStaffAuth();
  const canManage = isSuperAdmin || hasPermission('MARKETING_MANAGE');

  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [page, setPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(20);

  const [search, setSearch] = useState<string>('');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');

  const [kpis, setKpis] = useState<AdminCampaignsKPIs>({
    totalCampaigns: 0,
    activeCampaigns: 0,
    upcomingCampaigns: 0,
    endedCampaigns: 0,
  });

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const [campaignToDelete, setCampaignToDelete] = useState<Campaign | null>(null);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);

  const refreshCampaigns = useCallback(async () => {
    setIsRefreshing(true);
    setError(null);
    try {
      const res = await fetchAdminCampaigns({
        page,
        pageSize,
        search,
        status: selectedStatus,
      });
      setCampaigns(res.campaigns);
      setTotalCount(res.totalCount);
      setKpis(res.kpis);
    } catch (err: unknown) {
      console.error('[AdminCampaigns] Refresh error:', err);
      toast.error('Failed to reload campaign records.');
    } finally {
      setIsRefreshing(false);
    }
  }, [page, pageSize, search, selectedStatus]);

  useEffect(() => {
    let isMounted = true;
    fetchAdminCampaigns({
      page,
      pageSize,
      search,
      status: selectedStatus,
    })
      .then((res) => {
        if (!isMounted) return;
        setCampaigns(res.campaigns);
        setTotalCount(res.totalCount);
        setKpis(res.kpis);
        setIsLoading(false);
      })
      .catch((err: unknown) => {
        if (!isMounted) return;
        console.error('[AdminCampaigns] Initial load error:', err);
        setError('Failed to load campaigns from Supabase.');
        setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [page, pageSize, search, selectedStatus]);

  const handleToggleStatus = async (camp: Campaign) => {
    const newStatus = !camp.isActive;
    try {
      await updateAdminCampaignStatus(camp.id, newStatus, staffUser?.email);
      toast.success(newStatus ? 'Campaign Activated' : 'Campaign Deactivated', {
        description: `Campaign "${camp.name}" is now ${newStatus ? 'active' : 'inactive'}.`,
      });
      await refreshCampaigns();
    } catch (err: unknown) {
      toast.error('Status Update Failed', {
        description: err instanceof Error ? err.message : 'Unknown database error',
      });
    }
  };

  const handleConfirmDelete = async () => {
    if (!campaignToDelete) return;
    setIsDeleting(true);
    try {
      await deleteAdminCampaign(campaignToDelete.id, staffUser?.email);
      toast.success('Campaign Deleted', {
        description: `Campaign "${campaignToDelete.name}" was permanently removed.`,
      });
      setCampaignToDelete(null);
      await refreshCampaigns();
    } catch (err: unknown) {
      toast.error('Deletion Failed', {
        description: err instanceof Error ? err.message : 'Unknown database error',
      });
    } finally {
      setIsDeleting(false);
    }
  };

  const columns: Column<Campaign>[] = [
    {
      header: 'Campaign Name',
      accessorKey: 'name',
      cell: (row) => (
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="font-serif text-xs font-semibold text-[#141413]">
              {row.name}
            </span>
            <span className="font-mono text-[10px] text-[#706E6B] bg-[#F4F1EA] px-1.5 py-0.2 rounded-xs border border-[#E8E5DF]">
              /{row.slug}
            </span>
          </div>
          {row.description && (
            <p className="text-[11px] text-[#706E6B] max-w-sm line-clamp-1">
              {row.description}
            </p>
          )}
        </div>
      ),
    },
    {
      header: 'Storefront Route',
      accessorKey: 'slug',
      cell: (row) => (
        <Link
          href={`/collections/${row.slug}`}
          target="_blank"
          rel="noopener noreferrer"
          className="font-mono text-xs text-[#9E8975] hover:text-[#141413] flex items-center gap-1 group"
        >
          <span>/collections/{row.slug}</span>
          <ExternalLink className="h-3 w-3 opacity-0 group-hover:opacity-100 transition-opacity" />
        </Link>
      ),
    },
    {
      header: 'Campaign Schedule',
      accessorKey: 'startDate',
      cell: (row) => (
        <div className="space-y-0.5 text-xs text-[#141413]">
          <div>Starts: {formatDate(row.startDate)}</div>
          <div className="text-[10px] text-[#706E6B]">
            Ends: {row.endDate ? formatDate(row.endDate) : 'Ongoing'}
          </div>
        </div>
      ),
    },
    {
      header: 'Status',
      accessorKey: 'isActive',
      cell: (row) => {
        const today = new Date().toISOString().slice(0, 10);
        let status = row.isActive ? 'ACTIVE' : 'INACTIVE';
        if (row.isActive && row.startDate > today) status = 'UPCOMING';
        else if (row.isActive && row.endDate && row.endDate < today) status = 'ENDED';

        return <StatusBadge status={status} size="sm" />;
      },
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
              title={row.isActive ? 'Deactivate Campaign' : 'Activate Campaign'}
            >
              <Power className="h-3.5 w-3.5" />
            </button>
          )}

          {canManage && (
            <button
              type="button"
              onClick={() => setCampaignToDelete(row)}
              className="p-1.5 text-[#706E6B] hover:text-rose-600 hover:bg-rose-50 rounded-xs transition-colors"
              title="Delete Campaign"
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
          title="Sales & Curated Campaigns"
          subtitle="Manage seasonal releases, editorial capsule drops, and promotional marketing events"
          breadcrumbs={[
            { label: 'Operations Cockpit', href: '/admin' },
            { label: 'Marketing & Promos', href: '/admin/marketing' },
            { label: 'Campaigns' },
          ]}
          actions={
            <div className="flex items-center gap-2">
              <Link
                href="/admin/marketing/campaigns/new"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#141413] text-white hover:bg-[#262624] text-xs font-medium rounded-xs transition-colors"
              >
                <Plus className="h-3.5 w-3.5 text-[#9E8975]" />
                <span>New Campaign</span>
              </Link>
              <button
                type="button"
                onClick={refreshCampaigns}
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

        {/* Campaign KPI Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="bg-white p-3.5 rounded-xs border border-[#E8E5DF] space-y-1">
            <div className="flex items-center justify-between text-[#706E6B]">
              <span className="text-[10px] uppercase font-bold tracking-wider">Total Campaigns</span>
              <Megaphone className="h-3.5 w-3.5 text-[#9E8975]" />
            </div>
            <div className="text-base font-bold font-sans text-[#141413]">
              {kpis.totalCampaigns}
            </div>
            <div className="text-[10px] text-[#706E6B]">All registered drops</div>
          </div>

          <div className="bg-white p-3.5 rounded-xs border border-[#E8E5DF] space-y-1">
            <div className="flex items-center justify-between text-[#706E6B]">
              <span className="text-[10px] uppercase font-bold tracking-wider">Active Campaigns</span>
              <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
            </div>
            <div className="text-base font-bold font-sans text-emerald-700">
              {kpis.activeCampaigns}
            </div>
            <div className="text-[10px] text-[#706E6B]">Live on storefront</div>
          </div>

          <div className="bg-white p-3.5 rounded-xs border border-[#E8E5DF] space-y-1">
            <div className="flex items-center justify-between text-[#706E6B]">
              <span className="text-[10px] uppercase font-bold tracking-wider">Upcoming Drops</span>
              <Calendar className="h-3.5 w-3.5 text-amber-600" />
            </div>
            <div className="text-base font-bold font-sans text-amber-700">
              {kpis.upcomingCampaigns}
            </div>
            <div className="text-[10px] text-[#706E6B]">Scheduled future launches</div>
          </div>

          <div className="bg-white p-3.5 rounded-xs border border-[#E8E5DF] space-y-1">
            <div className="flex items-center justify-between text-[#706E6B]">
              <span className="text-[10px] uppercase font-bold tracking-wider">Ended / Concluded</span>
              <Calendar className="h-3.5 w-3.5 text-[#706E6B]" />
            </div>
            <div className="text-base font-bold font-sans text-[#706E6B]">
              {kpis.endedCampaigns}
            </div>
            <div className="text-[10px] text-[#706E6B]">Past promotional periods</div>
          </div>
        </div>

        {/* Filters Toolbar */}
        <DataTableToolbar
          searchPlaceholder="Search campaign name, slug, description..."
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
                <option value="ALL">All Campaigns</option>
                <option value="ACTIVE">Active (Live Now)</option>
                <option value="UPCOMING">Upcoming Drops</option>
                <option value="ENDED">Concluded / Ended</option>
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
            title="Failed to Load Campaigns"
            message={error}
            onRetry={refreshCampaigns}
          />
        )}

        {/* Data Table */}
        {!error && (
          <div className="space-y-4">
            <DataTable<Campaign>
              data={campaigns}
              columns={columns}
              isLoading={isLoading}
              rowKey={(item) => item.id}
              emptyTitle="No Campaigns Found"
              emptyDescription="No promotional campaigns match your query or filter selection."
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
        {campaignToDelete && (
          <ConfirmationDialog
            isOpen={Boolean(campaignToDelete)}
            title={`Delete Campaign "${campaignToDelete.name}"`}
            message={`Are you sure you wish to permanently delete the campaign "${campaignToDelete.name}"? This action cannot be reversed.`}
            entityName={campaignToDelete.name}
            confirmLabel="Delete Campaign"
            isDestructive={true}
            isLoading={isDeleting}
            onConfirm={handleConfirmDelete}
            onClose={() => setCampaignToDelete(null)}
          />
        )}
      </div>
    </PermissionGuard>
  );
}
