'use client';

// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Admin Supplier Invoices Ledger (/admin/supplier-invoices)
// Dedicated full-page route conforming to modal restriction policy (ROU-01).
// ==============================================================================

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Plus,
  Eye,
  FileSpreadsheet,
  Building,
  RefreshCw,
  CreditCard,
  Edit2,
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
  fetchAdminSupplierInvoices,
  fetchAdminVendors,
  type AdminSupplierInvoice,
  type AdminVendorItem,
} from '@/features/admin/services/admin-procurement-service';

export default function AdminSupplierInvoicesPage() {
  const router = useRouter();
  const { hasPermission, isSuperAdmin } = useStaffAuth();

  const canManage = isSuperAdmin || hasPermission('PROCUREMENT_CREATE');
  const canPay = isSuperAdmin || hasPermission('SUPPLIER_PAYMENT_RECORD');

  const [invoices, setInvoices] = useState<AdminSupplierInvoice[]>([]);
  const [vendors, setVendors] = useState<AdminVendorItem[]>([]);
  const [search, setSearch] = useState<string>('');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [selectedVendorId, setSelectedVendorId] = useState<string>('ALL');
  const [totalCount, setTotalCount] = useState<number>(0);
  const [page, setPage] = useState<number>(1);
  const pageSize = 25;

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    Promise.all([
      fetchAdminSupplierInvoices({
        search,
        status: selectedStatus,
        vendorId: selectedVendorId,
        page,
        pageSize,
      }),
      fetchAdminVendors(),
    ])
      .then(([invRes, vendorList]) => {
        if (!isMounted) return;
        setInvoices(invRes.invoices);
        setTotalCount(invRes.totalCount);
        setVendors(vendorList);
        setIsLoading(false);
      })
      .catch((err: unknown) => {
        if (!isMounted) return;
        console.error('[AdminSupplierInvoices] Load failed:', err);
        setError('Unable to retrieve supplier invoices from Supabase.');
        setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [search, selectedStatus, selectedVendorId, page]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      const [invRes, vendorList] = await Promise.all([
        fetchAdminSupplierInvoices({
          search,
          status: selectedStatus,
          vendorId: selectedVendorId,
          page,
          pageSize,
        }),
        fetchAdminVendors(),
      ]);
      setInvoices(invRes.invoices);
      setTotalCount(invRes.totalCount);
      setVendors(vendorList);
    } catch (err: unknown) {
      console.error('[AdminSupplierInvoices] Refresh failed:', err);
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleRetry = () => {
    setIsLoading(true);
    setError(null);
    Promise.all([
      fetchAdminSupplierInvoices({
        search,
        status: selectedStatus,
        vendorId: selectedVendorId,
        page,
        pageSize,
      }),
      fetchAdminVendors(),
    ])
      .then(([invRes, vendorList]) => {
        setInvoices(invRes.invoices);
        setTotalCount(invRes.totalCount);
        setVendors(vendorList);
        setIsLoading(false);
      })
      .catch((err: unknown) => {
        console.error('[AdminSupplierInvoices] Retry failed:', err);
        setError('Unable to retrieve supplier invoices from Supabase.');
        setIsLoading(false);
      });
  };

  const handleResetFilters = () => {
    setSearch('');
    setSelectedStatus('ALL');
    setSelectedVendorId('ALL');
    setPage(1);
  };

  const hasActiveFilters = Boolean(search || selectedStatus !== 'ALL' || selectedVendorId !== 'ALL');

  const columns: Column<AdminSupplierInvoice>[] = [
    {
      header: 'Invoice #',
      accessorKey: 'invoiceNumber',
      cell: (inv) => (
        <div className="flex flex-col">
          <Link
            href={`/admin/supplier-invoices/${inv.id}`}
            className="font-medium text-[#141413] hover:underline"
          >
            {inv.invoiceNumber}
          </Link>
          {inv.poNumber && (
            <span className="text-xs text-[#706E6B]">PO: {inv.poNumber}</span>
          )}
        </div>
      ),
    },
    {
      header: 'Vendor',
      accessorKey: 'vendorName',
      cell: (inv) => (
        <div className="flex items-center gap-2">
          <Building className="w-3.5 h-3.5 text-[#9E8975]" />
          <span className="text-sm font-medium text-[#141413]">{inv.vendorName}</span>
        </div>
      ),
    },
    {
      header: 'Invoice Date',
      accessorKey: 'invoiceDate',
      cell: (inv) => <span className="text-xs text-[#706E6B]">{inv.invoiceDate}</span>,
    },
    {
      header: 'Due Date',
      accessorKey: 'dueDate',
      cell: (inv) => <span className="text-xs text-[#706E6B]">{inv.dueDate}</span>,
    },
    {
      header: 'Total Amount',
      accessorKey: 'totalAmount',
      cell: (inv) => (
        <span className="font-medium text-[#141413]">
          ₹{inv.totalAmount.toLocaleString('en-IN')}
        </span>
      ),
    },
    {
      header: 'Paid Amount',
      accessorKey: 'paidAmount',
      cell: (inv) => (
        <span className="text-sm text-[#706E6B]">
          ₹{inv.paidAmount.toLocaleString('en-IN')}
        </span>
      ),
    },
    {
      header: 'Status',
      accessorKey: 'status',
      cell: (inv) => <StatusBadge status={inv.status} type="payment" />,
    },
    {
      header: 'Actions',
      cell: (inv) => (
        <div className="flex items-center gap-2 justify-end">
          <Link
            href={`/admin/supplier-invoices/${inv.id}`}
            className="p-1.5 text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] rounded transition-colors"
            title="View Details"
          >
            <Eye className="w-4 h-4" />
          </Link>
          {canManage && (
            <Link
              href={`/admin/supplier-invoices/${inv.id}/edit`}
              className="p-1.5 text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] rounded transition-colors"
              title="Edit Invoice"
            >
              <Edit2 className="w-4 h-4" />
            </Link>
          )}
          {canPay && inv.status !== 'PAID' && inv.status !== 'CANCELLED' && (
            <Link
              href={`/admin/supplier-payments/new?invoiceId=${inv.id}&vendorId=${inv.vendorId}&amount=${inv.totalAmount - inv.paidAmount}`}
              className="p-1.5 text-[#9E8975] hover:text-[#141413] hover:bg-[#F4F1EA] rounded transition-colors"
              title="Record Payment"
            >
              <CreditCard className="w-4 h-4" />
            </Link>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Supplier Invoices"
        subtitle="Manage and track artisan supplier billing, verification, and payment statuses."
        breadcrumbs={[
          { label: 'Admin', href: '/admin' },
          { label: 'Procurement', href: '/admin/procurement/vendors' },
          { label: 'Supplier Invoices', href: '/admin/supplier-invoices' },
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
            {canManage && (
              <Link
                href="/admin/supplier-invoices/new"
                className="inline-flex items-center gap-2 px-4 py-2 bg-[#141413] text-white text-sm font-medium rounded hover:bg-[#2A2927] transition-colors"
              >
                <Plus className="w-4 h-4" />
                Register Invoice
              </Link>
            )}
          </div>
        }
      />

      {error ? (
        <ErrorState
          title="Failed to Load Invoices"
          message={error}
          onRetry={handleRetry}
        />
      ) : (
        <div className="bg-white border border-[#E8E5DF] rounded-lg shadow-sm">
          <DataTableToolbar
            searchPlaceholder="Search by invoice number..."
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
                  <option value="UNPAID">Unpaid</option>
                  <option value="PARTIALLY_PAID">Partially Paid</option>
                  <option value="PAID">Paid</option>
                  <option value="CANCELLED">Cancelled</option>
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

          <DataTable<AdminSupplierInvoice>
            columns={columns}
            data={invoices}
            rowKey={(inv) => inv.id}
            isLoading={isLoading}
            emptyTitle="No supplier invoices found"
            emptyDescription="There are no supplier invoices matching the current criteria."
          />
        </div>
      )}
    </div>
  );
}
