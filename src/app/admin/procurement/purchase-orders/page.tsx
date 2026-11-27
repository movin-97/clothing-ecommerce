'use client';

// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Admin Purchase Orders Ledger (/admin/procurement/purchase-orders)
// Dedicated full-page route conforming to modal restriction policy.
// ==============================================================================

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Plus,
  Eye,
  Receipt,
  FileText,
  Truck,
  RefreshCw,
  ExternalLink,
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
  fetchAdminPurchaseOrders,
  fetchAdminVendors,
  type AdminPurchaseOrderListItem,
  type AdminVendorItem,
} from '@/features/admin/services/admin-procurement-service';

export default function AdminPurchaseOrdersPage() {
  const router = useRouter();
  const { hasPermission, isSuperAdmin } = useStaffAuth();

  const canCreate = isSuperAdmin || hasPermission('PROCUREMENT_CREATE');
  const canReceive = isSuperAdmin || hasPermission('PROCUREMENT_RECEIVE');

  const [orders, setOrders] = useState<AdminPurchaseOrderListItem[]>([]);
  const [vendors, setVendors] = useState<AdminVendorItem[]>([]);
  const [search, setSearch] = useState<string>('');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [selectedVendorId, setSelectedVendorId] = useState<string>('ALL');

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const loadOrders = useCallback(async (isBackground = false) => {
    if (isBackground) setIsRefreshing(true);
    else setIsLoading(true);
    setError(null);

    try {
      const data = await fetchAdminPurchaseOrders({
        search,
        status: selectedStatus,
        vendorId: selectedVendorId,
      });
      setOrders(data);
    } catch (err: unknown) {
      console.error('[AdminPOs] Load failed:', err);
      setError('Unable to retrieve purchase orders from Supabase.');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [search, selectedStatus, selectedVendorId]);

  useEffect(() => {
    let isMounted = true;
    Promise.all([
      fetchAdminPurchaseOrders({
        search,
        status: selectedStatus,
        vendorId: selectedVendorId,
      }),
      fetchAdminVendors(),
    ])
      .then(([pos, vnds]) => {
        if (!isMounted) return;
        setOrders(pos);
        setVendors(vnds);
        setIsLoading(false);
      })
      .catch((err) => {
        if (!isMounted) return;
        console.error('[AdminPOs] Initial fetch error:', err);
        setError('Failed to initialize purchase order ledger.');
        setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [search, selectedStatus, selectedVendorId]);

  const handleResetFilters = () => {
    setSearch('');
    setSelectedStatus('ALL');
    setSelectedVendorId('ALL');
  };

  const hasActiveFilters = search.trim() !== '' || selectedStatus !== 'ALL' || selectedVendorId !== 'ALL';

  const columns: Column<AdminPurchaseOrderListItem>[] = [
    {
      header: 'PO Number',
      className: 'w-[180px]',
      cell: (row) => (
        <div>
          <Link
            href={`/admin/procurement/purchase-orders/${row.id}`}
            className="font-mono text-xs font-semibold text-[#141413] hover:text-[#9E8975] hover:underline"
          >
            {row.poNumber}
          </Link>
          <p className="text-[10px] text-[#706E6B] mt-0.5">
            {row.deliveryLocation}
          </p>
        </div>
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
          <p className="text-[10px] text-[#706E6B] mt-0.5">
            Terms: {row.paymentTerms}
          </p>
        </div>
      ),
    },
    {
      header: 'Order Date',
      className: 'w-[130px]',
      cell: (row) => (
        <span className="text-xs text-[#706E6B]">
          {new Date(row.orderDate).toLocaleDateString('en-IN', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
          })}
        </span>
      ),
    },
    {
      header: 'Expected Delivery',
      className: 'w-[140px]',
      cell: (row) => (
        <span className="text-xs text-[#706E6B]">
          {row.expectedDeliveryDate
            ? new Date(row.expectedDeliveryDate).toLocaleDateString('en-IN', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
              })
            : '—'}
        </span>
      ),
    },
    {
      header: 'Status',
      className: 'w-[150px]',
      cell: (row) => {
        let pillClass = 'bg-zinc-100 text-zinc-600 border-zinc-200';
        if (row.status === 'FULLY_RECEIVED') {
          pillClass = 'bg-emerald-50 text-emerald-800 border-emerald-200';
        } else if (row.status === 'PARTIALLY_RECEIVED') {
          pillClass = 'bg-amber-50 text-amber-800 border-amber-200';
        } else if (row.status === 'ORDERED') {
          pillClass = 'bg-blue-50 text-blue-800 border-blue-200';
        } else if (row.status === 'CANCELLED') {
          pillClass = 'bg-red-50 text-red-700 border-red-200';
        }

        return (
          <span
            className={`inline-flex items-center px-2 py-0.5 text-[10px] font-medium tracking-wider uppercase border ${pillClass}`}
          >
            {row.status.replace('_', ' ')}
          </span>
        );
      },
    },
    {
      header: 'Grand Total (INR)',
      className: 'w-[140px] text-right',
      cell: (row) => (
        <div className="text-right">
          <p className="font-mono text-xs font-semibold text-[#141413]">
            ₹{row.grandTotal.toLocaleString('en-IN')}
          </p>
          <p className="text-[10px] text-[#706E6B]">
            Tax: ₹{row.taxAmount.toLocaleString('en-IN')}
          </p>
        </div>
      ),
    },
    {
      header: 'Actions',
      className: 'w-[130px] text-right',
      cell: (row) => (
        <div className="flex items-center justify-end gap-1.5">
          <Link
            href={`/admin/procurement/purchase-orders/${row.id}`}
            className="p-1.5 text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] transition-colors"
            title="View Purchase Order dossier"
          >
            <Eye className="h-3.5 w-3.5" />
          </Link>

          {canReceive && (row.status === 'ORDERED' || row.status === 'PARTIALLY_RECEIVED') && (
            <Link
              href={`/admin/procurement/goods-receipts/new?poId=${row.id}`}
              className="inline-flex items-center gap-1 px-2 py-1 bg-[#141413] text-white text-[10px] uppercase tracking-wider font-medium hover:bg-[#9E8975] transition-colors"
              title="Receive & inspect goods (Create GRN)"
            >
              <Receipt className="h-3 w-3" />
              <span>GRN</span>
            </Link>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <AdminPageHeader
        title="Procurement Purchase Orders"
        subtitle="Manage textile sourcing contracts, garment lot orders, and vendor delivery schedules"
        breadcrumbs={[
          { label: 'Procurement' },
          { label: 'Purchase Orders' },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => loadOrders(true)}
              disabled={isLoading || isRefreshing}
              className="inline-flex items-center justify-center p-2 border border-[#E8E5DF] bg-white text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] transition-colors"
              title="Refresh purchase orders"
            >
              <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            </button>

            {canCreate && (
              <Link
                href="/admin/procurement/purchase-orders/new"
                className="inline-flex items-center gap-2 px-4 py-2 bg-[#141413] text-white text-xs uppercase tracking-wider font-medium hover:bg-[#9E8975] transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Issue Purchase Order</span>
              </Link>
            )}
          </div>
        }
      />

      {/* Toolbar */}
      <DataTableToolbar
        searchQuery={search}
        onSearchChange={(val) => setSearch(val)}
        searchPlaceholder="Filter by PO number (e.g. PO-2026-1042)..."
        filters={
          <div className="flex items-center gap-2">
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="text-xs border border-[#E8E5DF] bg-white px-3 py-2 text-[#141413] focus:border-[#141413] focus:outline-none"
            >
              <option value="ALL">All Statuses</option>
              <option value="ORDERED">Ordered / Active</option>
              <option value="PARTIALLY_RECEIVED">Partially Received</option>
              <option value="FULLY_RECEIVED">Fully Received</option>
              <option value="DRAFT">Draft</option>
              <option value="CANCELLED">Cancelled</option>
            </select>

            <select
              value={selectedVendorId}
              onChange={(e) => setSelectedVendorId(e.target.value)}
              className="text-xs border border-[#E8E5DF] bg-white px-3 py-2 text-[#141413] focus:border-[#141413] focus:outline-none max-w-[200px]"
            >
              <option value="ALL">All Suppliers</option>
              {vendors.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name} ({v.code})
                </option>
              ))}
            </select>
          </div>
        }
        hasActiveFilters={hasActiveFilters}
        onClearFilters={handleResetFilters}
      />

      {error ? (
        <ErrorState
          title="Purchase Orders Error"
          message={error}
          onRetry={() => loadOrders()}
        />
      ) : (
        <DataTable
          columns={columns}
          data={orders}
          isLoading={isLoading}
          rowKey={(r) => r.id}
          emptyTitle="No purchase orders found"
          emptyDescription="There are no purchase orders matching your filter criteria."
          emptyActionLabel={canCreate ? 'Issue First Purchase Order' : undefined}
          onEmptyAction={canCreate ? () => router.push('/admin/procurement/purchase-orders/new') : undefined}
        />
      )}
    </div>
  );
}
