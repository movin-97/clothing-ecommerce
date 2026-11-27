'use client';

// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Admin Sales Operations Cockpit & Order Ledger (/admin/orders)
// Dedicated full-page route conforming to modal restriction policy.
// ==============================================================================

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import {
  ShoppingCart,
  Eye,
  Truck,
  FileText,
  RefreshCw,
  Clock,
  CheckCircle2,
  Package,
  TrendingUp,
  MapPin,
  Phone,
} from 'lucide-react';
import {
  AdminPageHeader,
  DataTable,
  DataTableToolbar,
  Pagination,
  ErrorState,
  type Column,
} from '@/components/admin';
import { useStaffAuth } from '@/features/admin/context/StaffAuthContext';
import {
  fetchAdminOrders,
  type AdminOrderListItem,
} from '@/features/admin/services/admin-order-service';
import { useRealtimeSync } from '@/hooks/useRealtimeSync';

export default function AdminOrdersPage() {
  const router = useRouter();
  const { hasPermission, isSuperAdmin } = useStaffAuth();

  const canDispatch = isSuperAdmin || hasPermission('ORDER_DISPATCH');

  const [orders, setOrders] = useState<AdminOrderListItem[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [page, setPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(20);

  const [search, setSearch] = useState<string>('');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [selectedPaymentStatus, setSelectedPaymentStatus] = useState<string>('ALL');

  const [kpis, setKpis] = useState<{
    totalOrders: number;
    awaitingDispatch: number;
    inTransit: number;
    delivered: number;
  }>({
    totalOrders: 0,
    awaitingDispatch: 0,
    inTransit: 0,
    delivered: 0,
  });

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const loadOrders = useCallback(
    async (targetPage = page, isBackground = false) => {
      if (isBackground) setIsRefreshing(true);
      else setIsLoading(true);
      setError(null);

      try {
        const result = await fetchAdminOrders({
          page: targetPage,
          pageSize,
          search,
          status: selectedStatus,
          paymentStatus: selectedPaymentStatus,
        });

        setOrders(result.orders);
        setTotalCount(result.totalCount);
        setKpis(result.kpis);
      } catch (err: unknown) {
        console.error('[AdminOrders] Load error:', err);
        setError('Failed to retrieve sales orders from Supabase.');
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [page, pageSize, search, selectedStatus, selectedPaymentStatus]
  );

  useEffect(() => {
    let isMounted = true;
    fetchAdminOrders({
      page,
      pageSize,
      search,
      status: selectedStatus,
      paymentStatus: selectedPaymentStatus,
    })
      .then((res) => {
        if (!isMounted) return;
        setOrders(res.orders);
        setTotalCount(res.totalCount);
        setKpis(res.kpis);
        setIsLoading(false);
      })
      .catch((err) => {
        if (!isMounted) return;
        console.error('[AdminOrders] Initial load error:', err);
        setError('Failed to initialize orders ledger.');
        setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [page, pageSize, search, selectedStatus, selectedPaymentStatus]);

  // Real-time synchronization: listen for new orders and status updates
  useRealtimeSync({
    table: 'orders',
    onChange: () => {
      loadOrders(page, true);
    },
    channelSuffix: 'admin-orders-list',
  });

  const handleResetFilters = () => {
    setSearch('');
    setSelectedStatus('ALL');
    setSelectedPaymentStatus('ALL');
    setPage(1);
  };

  const hasActiveFilters =
    search.trim() !== '' || selectedStatus !== 'ALL' || selectedPaymentStatus !== 'ALL';

  const columns: Column<AdminOrderListItem>[] = [
    {
      header: 'Order Details',
      className: 'w-[190px]',
      cell: (row) => (
        <div>
          <Link
            href={`/admin/orders/${row.id}`}
            className="font-mono text-xs font-semibold text-[#141413] hover:text-[#9E8975] hover:underline"
          >
            {row.orderNumber}
          </Link>
          <p className="text-[10px] text-[#706E6B] mt-0.5">
            {new Date(row.createdAt).toLocaleDateString('en-IN', {
              day: '2-digit',
              month: 'short',
              year: 'numeric',
            })}{' '}
            •{' '}
            {new Date(row.createdAt).toLocaleTimeString('en-IN', {
              hour: '2-digit',
              minute: '2-digit',
            })}
          </p>
        </div>
      ),
    },
    {
      header: 'Client & Destination',
      className: 'w-[200px]',
      cell: (row) => (
        <div>
          <p className="text-xs font-medium text-[#141413]">{row.customerName}</p>
          <div className="flex items-center gap-1 text-[10px] text-[#706E6B] mt-0.5">
            <MapPin className="h-2.5 w-2.5 text-[#9E8975]" />
            <span>
              {row.customerCity}, {row.customerState}
            </span>
          </div>
          {row.customerPhone && (
            <p className="text-[10px] text-[#706E6B] font-mono mt-0.5">
              {row.customerPhone}
            </p>
          )}
        </div>
      ),
    },
    {
      header: 'Garment Items',
      cell: (row) => (
        <div className="flex items-center gap-2">
          <div className="flex -space-x-1.5 overflow-hidden">
            {row.garmentThumbnails.map((thumb, idx) => (
              <div
                key={idx}
                className="relative h-7 w-6 border border-white bg-[#F4F1EA] shrink-0"
              >
                <Image
                  src={thumb}
                  alt="Garment"
                  fill
                  sizes="24px"
                  className="object-cover"
                />
              </div>
            ))}
          </div>
          <div className="text-xs">
            <p className="text-[#141413] font-medium">
              {row.itemsCount} {row.itemsCount === 1 ? 'garment' : 'garments'}
            </p>
            <p className="text-[10px] text-[#706E6B] truncate max-w-[200px]">
              {row.garmentPreviewNames.join(', ')}
            </p>
          </div>
        </div>
      ),
    },
    {
      header: 'Fulfillment Status',
      className: 'w-[150px]',
      cell: (row) => {
        let pillClass = 'bg-zinc-100 text-zinc-600 border-zinc-200';
        if (row.orderStatus === 'DELIVERED') {
          pillClass = 'bg-emerald-50 text-emerald-800 border-emerald-200';
        } else if (row.orderStatus === 'SHIPPED' || row.orderStatus === 'OUT_FOR_DELIVERY') {
          pillClass = 'bg-blue-50 text-blue-800 border-blue-200';
        } else if (
          row.orderStatus === 'ORDER_PLACED' ||
          row.orderStatus === 'CONFIRMED' ||
          row.orderStatus === 'PROCESSING' ||
          row.orderStatus === 'ALLOCATED' ||
          row.orderStatus === 'PACKED'
        ) {
          pillClass = 'bg-amber-50 text-amber-800 border-amber-200';
        } else if (
          row.orderStatus === 'CANCELLED' ||
          row.orderStatus === 'DELIVERY_FAILED' ||
          row.orderStatus === 'RTO_INITIATED' ||
          row.orderStatus === 'RTO_DELIVERED'
        ) {
          pillClass = 'bg-red-50 text-red-700 border-red-200';
        }

        return (
          <div>
            <span
              className={`inline-flex items-center px-2 py-0.5 text-[10px] font-medium tracking-wider uppercase border ${pillClass}`}
            >
              {row.orderStatus.replace(/_/g, ' ')}
            </span>
            {row.trackingNumber && (
              <p className="text-[10px] font-mono text-[#706E6B] mt-0.5 truncate max-w-[130px]">
                AWB: {row.trackingNumber}
              </p>
            )}
          </div>
        );
      },
    },
    {
      header: 'Payment',
      className: 'w-[120px]',
      cell: (row) => {
        const isPaid = row.paymentStatus === 'PAID';
        return (
          <span
            className={`inline-flex items-center px-2 py-0.5 text-[10px] font-medium tracking-wider uppercase border ${
              isPaid
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : 'bg-zinc-100 text-zinc-600 border-zinc-200'
            }`}
          >
            {row.paymentStatus}
          </span>
        );
      },
    },
    {
      header: 'Payable (INR)',
      className: 'w-[130px] text-right',
      cell: (row) => (
        <div className="text-right">
          <p className="font-mono text-xs font-semibold text-[#141413]">
            ₹{row.estimatedTotal.toLocaleString('en-IN')}
          </p>
          <p className="text-[10px] text-[#706E6B]">
            Tax: ₹{row.taxAmount.toLocaleString('en-IN')}
          </p>
        </div>
      ),
    },
    {
      header: 'Actions',
      className: 'w-[140px] text-right',
      cell: (row) => {
        const isShippable =
          row.orderStatus === 'ORDER_PLACED' ||
          row.orderStatus === 'CONFIRMED' ||
          row.orderStatus === 'PROCESSING' ||
          row.orderStatus === 'ALLOCATED' ||
          row.orderStatus === 'PACKED';

        return (
          <div className="flex items-center justify-end gap-1.5">
            <Link
              href={`/admin/orders/${row.id}`}
              className="p-1.5 text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] transition-colors"
              title="View full order dossier"
            >
              <Eye className="h-3.5 w-3.5" />
            </Link>

            <Link
              href={`/admin/orders/${row.id}/invoice`}
              className="p-1.5 text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] transition-colors"
              title="Print Tax Invoice"
            >
              <FileText className="h-3.5 w-3.5" />
            </Link>

            {canDispatch && isShippable && (
              <Link
                href={`/admin/orders/${row.id}/ship`}
                className="inline-flex items-center gap-1 px-2 py-1 bg-[#141413] text-white text-[10px] uppercase tracking-wider font-medium hover:bg-[#9E8975] transition-colors"
                title="Record manual courier dispatch"
              >
                <Truck className="h-3 w-3" />
                <span>Ship</span>
              </Link>
            )}
          </div>
        );
      },
    },
  ];

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  return (
    <div className="space-y-6">
      {/* Header */}
      <AdminPageHeader
        title="Sales Operations & Fulfillment"
        subtitle="Customer order management, luxury garment fulfillment pipeline, manual courier dispatch, and statutory GST invoicing"
        breadcrumbs={[
          { label: 'Sales Operations' },
          { label: 'All Orders' },
        ]}
        actions={
          <button
            type="button"
            onClick={() => loadOrders(page, true)}
            disabled={isLoading || isRefreshing}
            className="inline-flex items-center justify-center p-2 border border-[#E8E5DF] bg-white text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] transition-colors"
            title="Refresh orders ledger"
          >
            <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
          </button>
        }
      />

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E8E5DF] p-4">
          <div className="flex items-center justify-between text-[#706E6B]">
            <span className="text-[10px] uppercase tracking-wider font-semibold">
              Total Orders
            </span>
            <ShoppingCart className="h-4 w-4 text-[#9E8975]" />
          </div>
          <p className="font-mono text-xl font-bold text-[#141413] mt-2">
            {kpis.totalOrders}
          </p>
        </div>

        <div className="bg-white border border-[#E8E5DF] p-4">
          <div className="flex items-center justify-between text-[#706E6B]">
            <span className="text-[10px] uppercase tracking-wider font-semibold text-amber-800">
              Awaiting Dispatch
            </span>
            <Clock className="h-4 w-4 text-amber-700" />
          </div>
          <p className="font-mono text-xl font-bold text-amber-800 mt-2">
            {kpis.awaitingDispatch}
          </p>
        </div>

        <div className="bg-white border border-[#E8E5DF] p-4">
          <div className="flex items-center justify-between text-[#706E6B]">
            <span className="text-[10px] uppercase tracking-wider font-semibold text-blue-800">
              In Transit
            </span>
            <Truck className="h-4 w-4 text-blue-700" />
          </div>
          <p className="font-mono text-xl font-bold text-blue-800 mt-2">
            {kpis.inTransit}
          </p>
        </div>

        <div className="bg-white border border-[#E8E5DF] p-4">
          <div className="flex items-center justify-between text-[#706E6B]">
            <span className="text-[10px] uppercase tracking-wider font-semibold text-emerald-800">
              Delivered
            </span>
            <CheckCircle2 className="h-4 w-4 text-emerald-700" />
          </div>
          <p className="font-mono text-xl font-bold text-emerald-800 mt-2">
            {kpis.delivered}
          </p>
        </div>
      </div>

      {/* Toolbar */}
      <DataTableToolbar
        searchQuery={search}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        searchPlaceholder="Filter by AWB tracking number, Razorpay order, or courier..."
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
              <option value="ALL">All Order States</option>
              <option value="PENDING_PAYMENT">Pending Payment</option>
              <option value="ORDER_PLACED">Order Placed</option>
              <option value="CONFIRMED">Payment Confirmed</option>
              <option value="PROCESSING">Processing</option>
              <option value="ALLOCATED">Allocated</option>
              <option value="PACKED">Packed</option>
              <option value="SHIPPED">Shipped</option>
              <option value="OUT_FOR_DELIVERY">Out for Delivery</option>
              <option value="DELIVERED">Delivered</option>
              <option value="DELIVERY_FAILED">Delivery Failed</option>
              <option value="RTO_INITIATED">RTO Initiated</option>
              <option value="RTO_DELIVERED">RTO Delivered</option>
              <option value="CANCELLED">Cancelled</option>
            </select>

            <select
              value={selectedPaymentStatus}
              onChange={(e) => {
                setSelectedPaymentStatus(e.target.value);
                setPage(1);
              }}
              className="text-xs border border-[#E8E5DF] bg-white px-3 py-2 text-[#141413] focus:border-[#141413] focus:outline-none"
            >
              <option value="ALL">All Payment States</option>
              <option value="PAID">PAID (Prepaid)</option>
              <option value="PENDING">PENDING</option>
              <option value="FAILED">FAILED</option>
            </select>
          </div>
        }
        hasActiveFilters={hasActiveFilters}
        onClearFilters={handleResetFilters}
      />

      {/* Data Table */}
      {error ? (
        <ErrorState
          title="Sales Orders Ledger Error"
          message={error}
          onRetry={() => loadOrders(page)}
        />
      ) : (
        <div className="space-y-4">
          <DataTable
            columns={columns}
            data={orders}
            isLoading={isLoading}
            rowKey={(r) => r.id}
            emptyTitle="No customer orders found"
            emptyDescription="There are no orders matching your current filter criteria."
          />

          <Pagination
            currentPage={page}
            totalPages={totalPages}
            pageSize={pageSize}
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
  );
}
