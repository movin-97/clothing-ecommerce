'use client';

// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Admin Supplier Payments Ledger (/admin/supplier-payments)
// Dedicated full-page route conforming to modal restriction policy (ROU-01).
// ==============================================================================

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Plus,
  Eye,
  Building,
  RefreshCw,
  FileSpreadsheet,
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
  fetchAdminSupplierPayments,
  fetchAdminVendors,
  type AdminSupplierPayment,
  type AdminVendorItem,
} from '@/features/admin/services/admin-procurement-service';

export default function AdminSupplierPaymentsPage() {
  const router = useRouter();
  const { hasPermission, isSuperAdmin } = useStaffAuth();

  const canRecord = isSuperAdmin || hasPermission('SUPPLIER_PAYMENT_RECORD');

  const [payments, setPayments] = useState<AdminSupplierPayment[]>([]);
  const [vendors, setVendors] = useState<AdminVendorItem[]>([]);
  const [search, setSearch] = useState<string>('');
  const [selectedVendorId, setSelectedVendorId] = useState<string>('ALL');
  const [page, setPage] = useState<number>(1);
  const [totalCount, setTotalCount] = useState<number>(0);
  const pageSize = 25;

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    Promise.all([
      fetchAdminSupplierPayments({
        vendorId: selectedVendorId,
        page,
        pageSize,
      }),
      fetchAdminVendors(),
    ])
      .then(([payRes, vList]) => {
        if (!isMounted) return;
        setPayments(payRes.payments);
        setTotalCount(payRes.totalCount);
        setVendors(vList);
        setIsLoading(false);
      })
      .catch((err: unknown) => {
        if (!isMounted) return;
        console.error('[AdminSupplierPayments] Load failed:', err);
        setError('Unable to retrieve supplier payments from Supabase.');
        setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [selectedVendorId, page]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      const [payRes, vList] = await Promise.all([
        fetchAdminSupplierPayments({
          vendorId: selectedVendorId,
          page,
          pageSize,
        }),
        fetchAdminVendors(),
      ]);
      setPayments(payRes.payments);
      setTotalCount(payRes.totalCount);
      setVendors(vList);
    } catch (err: unknown) {
      console.error('[AdminSupplierPayments] Refresh failed:', err);
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleRetry = () => {
    setIsLoading(true);
    setError(null);
    Promise.all([
      fetchAdminSupplierPayments({
        vendorId: selectedVendorId,
        page,
        pageSize,
      }),
      fetchAdminVendors(),
    ])
      .then(([payRes, vList]) => {
        setPayments(payRes.payments);
        setTotalCount(payRes.totalCount);
        setVendors(vList);
        setIsLoading(false);
      })
      .catch((err: unknown) => {
        console.error('[AdminSupplierPayments] Retry failed:', err);
        setError('Unable to retrieve supplier payments from Supabase.');
        setIsLoading(false);
      });
  };

  const handleResetFilters = () => {
    setSearch('');
    setSelectedVendorId('ALL');
    setPage(1);
  };

  const hasActiveFilters = Boolean(search || selectedVendorId !== 'ALL');

  const filteredPayments = search.trim()
    ? payments.filter((p) =>
        p.paymentReference.toLowerCase().includes(search.toLowerCase().trim()) ||
        p.vendorName.toLowerCase().includes(search.toLowerCase().trim()) ||
        (p.transactionReference && p.transactionReference.toLowerCase().includes(search.toLowerCase().trim()))
      )
    : payments;

  const columns: Column<AdminSupplierPayment>[] = [
    {
      header: 'Reference #',
      accessorKey: 'paymentReference',
      cell: (pay) => (
        <Link
          href={`/admin/supplier-payments/${pay.id}`}
          className="font-medium text-[#141413] hover:underline"
        >
          {pay.paymentReference}
        </Link>
      ),
    },
    {
      header: 'Vendor',
      accessorKey: 'vendorName',
      cell: (pay) => (
        <div className="flex items-center gap-2">
          <Building className="w-3.5 h-3.5 text-[#9E8975]" />
          <span className="text-sm font-medium text-[#141413]">{pay.vendorName}</span>
        </div>
      ),
    },
    {
      header: 'Linked Invoice',
      accessorKey: 'invoiceNumber',
      cell: (pay) => (
        pay.invoiceId && pay.invoiceNumber ? (
          <Link
            href={`/admin/supplier-invoices/${pay.invoiceId}`}
            className="text-xs text-[#9E8975] hover:underline flex items-center gap-1"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            {pay.invoiceNumber}
          </Link>
        ) : (
          <span className="text-xs text-[#706E6B]">Advance / Unlinked</span>
        )
      ),
    },
    {
      header: 'Payment Date',
      accessorKey: 'paymentDate',
      cell: (pay) => <span className="text-xs text-[#706E6B]">{pay.paymentDate}</span>,
    },
    {
      header: 'Method',
      accessorKey: 'paymentMethod',
      cell: (pay) => (
        <span className="inline-block px-2 py-0.5 text-xs font-semibold bg-[#F4F1EA] text-[#141413] rounded">
          {pay.paymentMethod}
        </span>
      ),
    },
    {
      header: 'Amount Paid',
      accessorKey: 'amount',
      cell: (pay) => (
        <span className="font-semibold text-emerald-800">
          ₹{pay.amount.toLocaleString('en-IN')}
        </span>
      ),
    },
    {
      header: 'Transaction Ref',
      accessorKey: 'transactionReference',
      cell: (pay) => (
        <span className="text-xs font-mono text-[#706E6B]">
          {pay.transactionReference || '—'}
        </span>
      ),
    },
    {
      header: 'Actions',
      cell: (pay) => (
        <div className="flex items-center gap-2 justify-end">
          <Link
            href={`/admin/supplier-payments/${pay.id}`}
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
        title="Supplier Payments"
        subtitle="Immutable ledger of artisan disbursements, bank transfers, and advance settlements."
        breadcrumbs={[
          { label: 'Admin', href: '/admin' },
          { label: 'Procurement', href: '/admin/procurement/vendors' },
          { label: 'Supplier Payments', href: '/admin/supplier-payments' },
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
            {canRecord && (
              <Link
                href="/admin/supplier-payments/new"
                className="inline-flex items-center gap-2 px-4 py-2 bg-[#141413] text-white text-sm font-medium rounded hover:bg-[#2A2927] transition-colors"
              >
                <Plus className="w-4 h-4" />
                Record Payment
              </Link>
            )}
          </div>
        }
      />

      {error ? (
        <ErrorState
          title="Failed to Load Payments"
          message={error}
          onRetry={handleRetry}
        />
      ) : (
        <div className="bg-white border border-[#E8E5DF] rounded-lg shadow-sm">
          <DataTableToolbar
            searchPlaceholder="Filter by reference, vendor, or UTR..."
            searchQuery={search}
            onSearchChange={setSearch}
            filters={
              <div className="flex items-center gap-2">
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

          <DataTable<AdminSupplierPayment>
            columns={columns}
            data={filteredPayments}
            rowKey={(pay) => pay.id}
            isLoading={isLoading}
            emptyTitle="No supplier payments recorded"
            emptyDescription="There are no supplier payments matching current filters."
          />
        </div>
      )}
    </div>
  );
}
