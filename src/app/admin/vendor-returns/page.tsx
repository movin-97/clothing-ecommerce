'use client';

// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Admin Vendor Returns Ledger (/admin/vendor-returns)
// Dedicated full-page route conforming to modal restriction policy (ROU-01).
// ==============================================================================

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Plus,
  Eye,
  PackageX,
  Building,
  RefreshCw,
} from 'lucide-react';
import {
  AdminPageHeader,
  DataTable,
  DataTableToolbar,
  StatusBadge,
  ErrorState,
  type Column,
} from '@/components/admin';
import { useStaffAuth } from '@/features/admin/context/StaffAuthContext';
import {
  fetchAdminVendorReturns,
  fetchAdminVendors,
  type AdminVendorReturn,
  type AdminVendorItem,
} from '@/features/admin/services/admin-procurement-service';

export default function AdminVendorReturnsPage() {
  const router = useRouter();
  const { hasPermission, isSuperAdmin } = useStaffAuth();

  const canCreate = isSuperAdmin || hasPermission('PROCUREMENT_CREATE');

  const [returns, setReturns] = useState<AdminVendorReturn[]>([]);
  const [vendors, setVendors] = useState<AdminVendorItem[]>([]);
  const [search, setSearch] = useState<string>('');
  const [selectedVendorId, setSelectedVendorId] = useState<string>('ALL');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [page, setPage] = useState<number>(1);
  const [totalCount, setTotalCount] = useState<number>(0);
  const pageSize = 25;

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    Promise.all([
      fetchAdminVendorReturns({
        vendorId: selectedVendorId,
        status: selectedStatus,
        page,
        pageSize,
      }),
      fetchAdminVendors(),
    ])
      .then(([retRes, vList]) => {
        if (!isMounted) return;
        setReturns(retRes.returns);
        setTotalCount(retRes.totalCount);
        setVendors(vList);
        setIsLoading(false);
      })
      .catch((err: unknown) => {
        if (!isMounted) return;
        console.error('[AdminVendorReturns] Load failed:', err);
        setError('Unable to retrieve vendor returns from Supabase.');
        setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [selectedVendorId, selectedStatus, page]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      const [retRes, vList] = await Promise.all([
        fetchAdminVendorReturns({
          vendorId: selectedVendorId,
          status: selectedStatus,
          page,
          pageSize,
        }),
        fetchAdminVendors(),
      ]);
      setReturns(retRes.returns);
      setTotalCount(retRes.totalCount);
      setVendors(vList);
    } catch (err: unknown) {
      console.error('[AdminVendorReturns] Refresh failed:', err);
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleRetry = () => {
    setIsLoading(true);
    setError(null);
    Promise.all([
      fetchAdminVendorReturns({
        vendorId: selectedVendorId,
        status: selectedStatus,
        page,
        pageSize,
      }),
      fetchAdminVendors(),
    ])
      .then(([retRes, vList]) => {
        setReturns(retRes.returns);
        setTotalCount(retRes.totalCount);
        setVendors(vList);
        setIsLoading(false);
      })
      .catch((err: unknown) => {
        console.error('[AdminVendorReturns] Retry failed:', err);
        setError('Unable to retrieve vendor returns from Supabase.');
        setIsLoading(false);
      });
  };

  const handleResetFilters = () => {
    setSearch('');
    setSelectedVendorId('ALL');
    setSelectedStatus('ALL');
    setPage(1);
  };

  const hasActiveFilters = Boolean(search || selectedStatus !== 'ALL' || selectedVendorId !== 'ALL');

  const filteredReturns = search.trim()
    ? returns.filter((r) =>
        r.returnNumber.toLowerCase().includes(search.toLowerCase().trim()) ||
        r.sku.toLowerCase().includes(search.toLowerCase().trim()) ||
        r.vendorName.toLowerCase().includes(search.toLowerCase().trim())
      )
    : returns;

  const columns: Column<AdminVendorReturn>[] = [
    {
      header: 'Return #',
      accessorKey: 'returnNumber',
      cell: (ret) => (
        <Link
          href={`/admin/vendor-returns/${ret.id}`}
          className="font-medium text-[#141413] hover:underline"
        >
          {ret.returnNumber}
        </Link>
      ),
    },
    {
      header: 'Vendor',
      accessorKey: 'vendorName',
      cell: (ret) => (
        <div className="flex items-center gap-2">
          <Building className="w-3.5 h-3.5 text-[#9E8975]" />
          <span className="text-sm font-medium text-[#141413]">{ret.vendorName}</span>
        </div>
      ),
    },
    {
      header: 'SKU',
      accessorKey: 'sku',
      cell: (ret) => <span className="font-mono text-xs font-semibold">{ret.sku}</span>,
    },
    {
      header: 'Quantity',
      accessorKey: 'quantity',
      cell: (ret) => (
        <span className="text-sm font-bold text-red-700">
          -{ret.quantity} units
        </span>
      ),
    },
    {
      header: 'Reason',
      accessorKey: 'reason',
      cell: (ret) => <span className="text-xs text-[#141413] max-w-xs truncate">{ret.reason}</span>,
    },
    {
      header: 'Return Date',
      accessorKey: 'returnDate',
      cell: (ret) => <span className="text-xs text-[#706E6B]">{ret.returnDate}</span>,
    },
    {
      header: 'Status',
      accessorKey: 'status',
      cell: (ret) => <StatusBadge status={ret.status} type="return" />,
    },
    {
      header: 'Actions',
      cell: (ret) => (
        <div className="flex items-center gap-2 justify-end">
          <Link
            href={`/admin/vendor-returns/${ret.id}`}
            className="p-1.5 text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] rounded transition-colors"
            title="View Details"
          >
            <Eye className="w-4 h-4" />
          </Link>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Vendor Returns"
        subtitle="Track defective garment dispatches, credit notes, and supplier debit adjustments."
        breadcrumbs={[
          { label: 'Admin', href: '/admin' },
          { label: 'Procurement', href: '/admin/procurement/vendors' },
          { label: 'Vendor Returns', href: '/admin/vendor-returns' },
        ]}
        actions={
          <div className="flex items-center gap-3">
            <button
              onClick={handleRefresh}
              disabled={isRefreshing || isLoading}
              className="p-2 border border-[#E8E5DF] rounded text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] transition-colors"
              title="Refresh"
            >
              <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            </button>
            {canCreate && (
              <Link
                href="/admin/vendor-returns/new"
                className="inline-flex items-center gap-2 px-4 py-2 bg-[#141413] text-white text-sm font-medium rounded hover:bg-[#2A2927] transition-colors"
              >
                <Plus className="w-4 h-4" />
                Initiate Return
              </Link>
            )}
          </div>
        }
      />

      {error ? (
        <ErrorState
          title="Failed to Load Vendor Returns"
          message={error}
          onRetry={handleRetry}
        />
      ) : (
        <div className="bg-white border border-[#E8E5DF] rounded-lg shadow-sm">
          <DataTableToolbar
            searchPlaceholder="Search by return #, SKU, or vendor..."
            searchQuery={search}
            onSearchChange={setSearch}
            filters={
              <div className="flex items-center gap-2">
                <select
                  value={selectedStatus}
                  onChange={(e) => setSelectedStatus(e.target.value)}
                  className="text-xs border border-[#E8E5DF] bg-white px-3 py-2 text-[#141413] focus:border-[#141413] focus:outline-none"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="PENDING">Pending</option>
                  <option value="DISPATCHED">Dispatched</option>
                  <option value="ACCEPTED">Accepted</option>
                  <option value="REJECTED">Rejected</option>
                </select>

                <select
                  value={selectedVendorId}
                  onChange={(e) => setSelectedVendorId(e.target.value)}
                  className="text-xs border border-[#E8E5DF] bg-white px-3 py-2 text-[#141413] focus:border-[#141413] focus:outline-none max-w-[200px]"
                >
                  <option value="ALL">All Vendors</option>
                  {vendors.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name}
                    </option>
                  ))}
                </select>
              </div>
            }
            hasActiveFilters={hasActiveFilters}
            onClearFilters={handleResetFilters}
          />

          <DataTable<AdminVendorReturn>
            columns={columns}
            data={filteredReturns}
            rowKey={(ret) => ret.id}
            isLoading={isLoading}
            emptyTitle="No vendor returns recorded"
            emptyDescription="There are no vendor returns matching current filters."
          />
        </div>
      )}
    </div>
  );
}
