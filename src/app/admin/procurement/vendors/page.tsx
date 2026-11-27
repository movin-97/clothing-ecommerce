'use client';

// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Admin Vendor Registry Index (/admin/procurement/vendors)
// Dedicated full-page route conforming to modal restriction policy.
// ==============================================================================

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Plus,
  Eye,
  Edit2,
  Trash2,
  Truck,
  Phone,
  Mail,
  RefreshCw,
  FileText,
} from 'lucide-react';
import {
  AdminPageHeader,
  DataTable,
  DataTableToolbar,
  StatusBadge,
  ConfirmationDialog,
  ErrorState,
  type Column,
} from '@/components/admin';
import { useStaffAuth } from '@/features/admin/context/StaffAuthContext';
import {
  fetchAdminVendors,
  deleteAdminVendor,
  type AdminVendorItem,
} from '@/features/admin/services/admin-procurement-service';
import { useToast } from '@/components/shared';

export default function AdminVendorsPage() {
  const router = useRouter();
  const { toast } = useToast();
  const { hasPermission, isSuperAdmin } = useStaffAuth();

  const canManage = isSuperAdmin || hasPermission('PROCUREMENT_CREATE');

  const [vendors, setVendors] = useState<AdminVendorItem[]>([]);
  const [search, setSearch] = useState<string>('');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const [targetVendor, setTargetVendor] = useState<AdminVendorItem | null>(null);
  const [isActionPending, setIsActionPending] = useState<boolean>(false);

  const loadVendors = useCallback(async (isBackground = false) => {
    if (isBackground) setIsRefreshing(true);
    else setIsLoading(true);
    setError(null);

    try {
      const data = await fetchAdminVendors({
        search,
        status: selectedStatus,
      });
      setVendors(data);
    } catch (err: unknown) {
      console.error('[AdminVendors] Load failed:', err);
      setError('Unable to load vendors from Supabase.');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [search, selectedStatus]);

  useEffect(() => {
    let isMounted = true;
    fetchAdminVendors({ search, status: selectedStatus })
      .then((data) => {
        if (!isMounted) return;
        setVendors(data);
        setIsLoading(false);
      })
      .catch((err) => {
        if (!isMounted) return;
        console.error('[AdminVendors] Initial load failed:', err);
        setError('Unable to load vendors.');
        setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [search, selectedStatus]);

  const handleDeactivate = async () => {
    if (!targetVendor) return;
    setIsActionPending(true);
    try {
      await deleteAdminVendor(targetVendor.id, false);
      toast.success(`Vendor "${targetVendor.name}" deactivated.`);
      setTargetVendor(null);
      loadVendors(true);
    } catch (err: unknown) {
      console.error('[AdminVendors] Deactivate error:', err);
      const msg = err instanceof Error ? err.message : 'Action failed';
      toast.error(msg);
    } finally {
      setIsActionPending(false);
    }
  };

  const handleResetFilters = () => {
    setSearch('');
    setSelectedStatus('ALL');
    setIsLoading(true);
  };

  const hasActiveFilters = search.trim() !== '' || selectedStatus !== 'ALL';

  const columns: Column<AdminVendorItem>[] = [
    {
      header: 'Vendor & Identifier',
      className: 'min-w-[260px]',
      cell: (row) => (
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 shrink-0 bg-[#F4F1EA] border border-[#E8E5DF] flex items-center justify-center text-[#9E8975]">
            <Truck className="h-4 w-4" />
          </div>
          <div>
            <Link
              href={`/admin/procurement/vendors/${row.id}`}
              className="text-xs font-medium text-[#141413] hover:text-[#9E8975] transition-colors"
            >
              {row.name}
            </Link>
            <div className="flex items-center gap-2 mt-0.5">
              <span className="font-mono text-[10px] text-[#706E6B] bg-[#F4F1EA] px-1.5 py-0.2 border border-[#E8E5DF]">
                {row.code}
              </span>
              {row.gstin && (
                <span className="text-[10px] font-mono text-[#706E6B]">
                  GSTIN: {row.gstin}
                </span>
              )}
            </div>
          </div>
        </div>
      ),
    },
    {
      header: 'Primary Contact',
      className: 'min-w-[180px]',
      cell: (row) => (
        <div className="flex flex-col text-xs text-[#141413]">
          <span className="font-medium">{row.contactPerson || 'Direct Concierge'}</span>
          <div className="flex items-center gap-3 text-[10px] text-[#706E6B] mt-0.5">
            {row.phone && (
              <span className="inline-flex items-center gap-0.5">
                <Phone className="h-2.5 w-2.5" /> {row.phone}
              </span>
            )}
            {row.email && (
              <span className="inline-flex items-center gap-0.5">
                <Mail className="h-2.5 w-2.5" /> {row.email}
              </span>
            )}
          </div>
        </div>
      ),
    },
    {
      header: 'Payment Terms',
      className: 'w-[140px]',
      cell: (row) => (
        <span className="text-xs font-sans text-[#141413] bg-[#FBFBF9] px-2 py-0.5 border border-[#E8E5DF]">
          {row.paymentTerms}
        </span>
      ),
    },
    {
      header: 'Location',
      className: 'w-[140px]',
      cell: (row) => (
        <span className="text-xs text-[#706E6B]">
          {row.state ? `${row.state}, India` : 'India'}
        </span>
      ),
    },
    {
      header: 'Status',
      className: 'w-[120px]',
      cell: (row) => (
        <StatusBadge
          status={row.status}
          type="general"
        />
      ),
    },
    {
      header: 'Actions',
      className: 'w-[140px] text-right',
      cell: (row) => (
        <div className="flex items-center justify-end gap-1">
          <Link
            href={`/admin/procurement/vendors/${row.id}`}
            className="p-1.5 text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] transition-colors"
            title="View vendor profile & orders"
          >
            <Eye className="h-3.5 w-3.5" />
          </Link>

          {canManage && (
            <Link
              href={`/admin/procurement/vendors/${row.id}/edit`}
              className="p-1.5 text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] transition-colors"
              title="Edit vendor details"
            >
              <Edit2 className="h-3.5 w-3.5" />
            </Link>
          )}

          {canManage && row.status === 'ACTIVE' && (
            <button
              type="button"
              onClick={() => setTargetVendor(row)}
              className="p-1.5 text-[#706E6B] hover:text-red-700 hover:bg-red-50 transition-colors"
              title="Deactivate vendor"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <AdminPageHeader
        title="Artisan Textile & Garment Suppliers"
        subtitle="Master vendor directory, fabric sourcing contracts, and procurement settlement terms"
        breadcrumbs={[
          { label: 'Procurement' },
          { label: 'Vendors' },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => loadVendors(true)}
              disabled={isLoading || isRefreshing}
              className="inline-flex items-center justify-center p-2 border border-[#E8E5DF] bg-white text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] transition-colors"
              title="Refresh suppliers"
            >
              <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            </button>

            {canManage && (
              <Link
                href="/admin/procurement/vendors/new"
                className="inline-flex items-center gap-2 px-4 py-2 bg-[#141413] text-white text-xs uppercase tracking-wider font-medium hover:bg-[#9E8975] transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Onboard Supplier</span>
              </Link>
            )}
          </div>
        }
      />

      {/* Toolbar */}
      <DataTableToolbar
        searchQuery={search}
        onSearchChange={(val) => setSearch(val)}
        searchPlaceholder="Filter vendors by name, code, contact or GSTIN..."
        filters={
          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="text-xs border border-[#E8E5DF] bg-white px-3 py-2 text-[#141413] focus:border-[#141413] focus:outline-none"
          >
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">Active Suppliers</option>
            <option value="INACTIVE">Inactive Suppliers</option>
          </select>
        }
        hasActiveFilters={hasActiveFilters}
        onClearFilters={handleResetFilters}
      />

      {error ? (
        <ErrorState
          title="Vendor Directory Error"
          message={error}
          onRetry={() => loadVendors()}
        />
      ) : (
        <DataTable
          columns={columns}
          data={vendors}
          isLoading={isLoading}
          rowKey={(r) => r.id}
          emptyTitle="No vendors registered"
          emptyDescription="There are no suppliers matching your filter criteria."
          emptyActionLabel={canManage ? 'Onboard First Supplier' : undefined}
          onEmptyAction={canManage ? () => router.push('/admin/procurement/vendors/new') : undefined}
        />
      )}

      {/* Confirmation Dialog */}
      <ConfirmationDialog
        isOpen={Boolean(targetVendor)}
        title="Deactivate Supplier"
        message={`Are you sure you want to deactivate "${targetVendor?.name}"? New purchase orders cannot be issued to inactive vendors.`}
        confirmLabel="Deactivate Supplier"
        isDestructive={true}
        isLoading={isActionPending}
        onConfirm={handleDeactivate}
        onClose={() => {
          if (!isActionPending) setTargetVendor(null);
        }}
      />
    </div>
  );
}
