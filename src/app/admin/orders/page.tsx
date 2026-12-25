'use client';

// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Admin Sales Operations Cockpit & Order Ledger (/admin/orders)
// Dedicated full-page route conforming to modal restriction policy.
// ==============================================================================

import React, { useState, useEffect, useCallback, useRef } from 'react';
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
  AdminDateRangeFilter,
  DataTable,
  DataTableToolbar,
  Pagination,
  ErrorState,
  type Column,
} from '@/components/admin';
import { AdminExportMenu, type ExportFormat } from '@/features/admin/components/AdminExportMenu';
import { useStaffAuth } from '@/features/admin/context/StaffAuthContext';
import { useBusinessSettings } from '@/features/store-settings';
import {
  fetchAdminOrders,
  fetchAdminOrderDateSummaries,
  ADMIN_ORDER_STATUS_FILTERS,
  ADMIN_LEGACY_ORDER_STATUS_FILTERS,
  type AdminOrderListItem,
  type AdminOrderDateSummary,
  type AdminOrderCustomerTypeFilter,
} from '@/features/admin/services/admin-order-service';
import {
  fetchCompleteOrdersExportBundle,
  recordExportAuditLog,
} from '@/features/admin/services/admin-export-service';
import {
  buildOrdersCsvString,
  buildOrdersExcelBuffer,
  buildOrdersPdfBytes,
  createExportBlob,
  triggerBrowserDownload,
} from '@/features/admin/utils/export-serializers';
import {
  buildSafeExportFilename,
  computeOrderDateBounds,
  validateCustomDateRange,
  type OrderDatePreset,
  type OrderDateSummaryKey,
} from '@/features/admin/utils/order-date-range';
import { toast } from '@/components/shared';
import { useRealtimeSync } from '@/hooks/useRealtimeSync';

const DATE_SUMMARY_CARDS: Array<{ key: OrderDateSummaryKey; title: string }> = [
  { key: 'TODAY', title: 'Today' },
  { key: 'YESTERDAY', title: 'Yesterday' },
  { key: 'THIS_WEEK', title: 'This Week' },
  { key: 'THIS_MONTH', title: 'This Month' },
];

export default function AdminOrdersPage() {
  const router = useRouter();
  const { hasPermission, isSuperAdmin } = useStaffAuth();
  const { storeName } = useBusinessSettings();

  const canDispatch = isSuperAdmin || hasPermission('ORDER_DISPATCH');
  const canExport = isSuperAdmin || hasPermission('REPORT_EXPORT');

  const [orders, setOrders] = useState<AdminOrderListItem[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [page, setPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(20);

  const [search, setSearch] = useState<string>('');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [selectedPaymentStatus, setSelectedPaymentStatus] = useState<string>('ALL');
  const [selectedCustomerType, setSelectedCustomerType] =
    useState<AdminOrderCustomerTypeFilter>('ALL');
  const [datePreset, setDatePreset] = useState<OrderDatePreset>('ALL');
  const [customStartDate, setCustomStartDate] = useState<string>('');
  const [customEndDate, setCustomEndDate] = useState<string>('');
  const [dateSummaries, setDateSummaries] = useState<
    Record<OrderDateSummaryKey, AdminOrderDateSummary> | null
  >(null);

  const customDateValidation =
    datePreset === 'CUSTOM' && (customStartDate || customEndDate)
      ? validateCustomDateRange(customStartDate, customEndDate)
      : { valid: true };
  const isCustomDateIncompleteOrInvalid =
    datePreset === 'CUSTOM' &&
    (!customStartDate || !customEndDate || !customDateValidation.valid);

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
  const [statusCounts, setStatusCounts] = useState<Record<string, number>>({});
  const requestIdRef = useRef<number>(0);

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const loadOrders = useCallback(
    async (targetPage = page, isBackground = false) => {
      const reqId = ++requestIdRef.current;
      if (isBackground) setIsRefreshing(true);
      else setIsLoading(true);
      setError(null);

      try {
        const effectivePreset: OrderDatePreset = isCustomDateIncompleteOrInvalid
          ? 'ALL'
          : datePreset;

        const [result, summaries] = await Promise.all([
          fetchAdminOrders({
            page: targetPage,
            pageSize,
            search,
            status: selectedStatus,
            paymentStatus: selectedPaymentStatus,
            customerType: selectedCustomerType,
            datePreset: effectivePreset,
            startDate: customStartDate,
            endDate: customEndDate,
          }),
          fetchAdminOrderDateSummaries().catch(() => null),
        ]);

        if (reqId !== requestIdRef.current) return;
        setOrders(result.orders);
        setTotalCount(result.totalCount);
        setKpis(result.kpis);
        setStatusCounts(result.statusCounts);
        if (summaries) setDateSummaries(summaries);
      } catch (err: unknown) {
        if (reqId !== requestIdRef.current) return;
        console.error('[AdminOrders] Load error:', err);
        setError('Failed to retrieve sales orders from Supabase.');
      } finally {
        if (reqId === requestIdRef.current) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    },
    [
      page,
      pageSize,
      search,
      selectedStatus,
      selectedPaymentStatus,
      selectedCustomerType,
      datePreset,
      customStartDate,
      customEndDate,
      isCustomDateIncompleteOrInvalid,
    ]
  );

  useEffect(() => {
    if (isCustomDateIncompleteOrInvalid) return;
    const reqId = ++requestIdRef.current;
    let isMounted = true;
    Promise.all([
      fetchAdminOrders({
        page,
        pageSize,
        search,
        status: selectedStatus,
        paymentStatus: selectedPaymentStatus,
        customerType: selectedCustomerType,
        datePreset,
        startDate: customStartDate,
        endDate: customEndDate,
      }),
      fetchAdminOrderDateSummaries().catch(() => null),
    ])
      .then(([res, summaries]) => {
        if (!isMounted || reqId !== requestIdRef.current) return;
        setOrders(res.orders);
        setTotalCount(res.totalCount);
        setKpis(res.kpis);
        setStatusCounts(res.statusCounts);
        if (summaries) setDateSummaries(summaries);
        setIsLoading(false);
      })
      .catch((err) => {
        if (!isMounted || reqId !== requestIdRef.current) return;
        console.error('[AdminOrders] Initial load error:', err);
        setError('Failed to initialize orders ledger.');
        setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [
    page,
    pageSize,
    search,
    selectedStatus,
    selectedPaymentStatus,
    selectedCustomerType,
    datePreset,
    customStartDate,
    customEndDate,
    isCustomDateIncompleteOrInvalid,
  ]);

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
    setSelectedCustomerType('ALL');
    setDatePreset('ALL');
    setCustomStartDate('');
    setCustomEndDate('');
    setPage(1);
  };

  const hasActiveFilters =
    search.trim() !== '' ||
    selectedStatus !== 'ALL' ||
    selectedPaymentStatus !== 'ALL' ||
    selectedCustomerType !== 'ALL' ||
    datePreset !== 'ALL';

  const activeDateBounds = computeOrderDateBounds(datePreset, {
    startDate: customStartDate,
    endDate: customEndDate,
  });
  const activeFilterSummary: string[] = [];
  if (selectedCustomerType !== 'ALL') activeFilterSummary.push(`Customer: ${selectedCustomerType}`);
  if (selectedStatus !== 'ALL') activeFilterSummary.push(`Order: ${selectedStatus}`);
  if (selectedPaymentStatus !== 'ALL') activeFilterSummary.push(`Payment: ${selectedPaymentStatus}`);
  if (search.trim()) activeFilterSummary.push(`Search: ${search.trim()}`);

  const handleExportOrders = async (format: ExportFormat) => {
    try {
      const effectivePreset: OrderDatePreset = isCustomDateIncompleteOrInvalid ? 'ALL' : datePreset;
      const bundle = await fetchCompleteOrdersExportBundle({
        datePreset: effectivePreset,
        startDate: customStartDate,
        endDate: customEndDate,
        search,
        status: selectedStatus,
        paymentStatus: selectedPaymentStatus,
        customerType: selectedCustomerType,
        storeName,
      });
      const bounds = computeOrderDateBounds(effectivePreset, {
        startDate: customStartDate,
        endDate: customEndDate,
      });
      const filename = buildSafeExportFilename('Orders', bounds, format);

      if (format === 'csv') {
        const csv = buildOrdersCsvString(bundle);
        triggerBrowserDownload(createExportBlob('csv', csv), filename);
      } else if (format === 'xlsx') {
        const buffer = await buildOrdersExcelBuffer(bundle);
        triggerBrowserDownload(createExportBlob('xlsx', buffer), filename);
      } else {
        const pdfBytes = await buildOrdersPdfBytes(bundle);
        triggerBrowserDownload(createExportBlob('pdf', pdfBytes), filename);
      }

      await recordExportAuditLog({
        resource: 'orders',
        format,
        dateRangeLabel: bundle.metadata.dateRangeLabel,
        filterCategories: bundle.metadata.appliedFilters,
        recordCount: bundle.orders.length,
        status: 'COMPLETED',
      });
      toast.success(`Exported ${bundle.orders.length} orders as ${format.toUpperCase()}.`);
    } catch (err) {
      await recordExportAuditLog({
        resource: 'orders',
        format,
        dateRangeLabel: activeDateBounds ? activeDateBounds.label : 'All Dates',
        filterCategories: activeFilterSummary,
        recordCount: totalCount,
        status: 'FAILED',
      }).catch(() => {});
      toast.error(err instanceof Error ? err.message : 'Failed to export orders.');
    }
  };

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
          <div className="flex items-center gap-1.5 flex-wrap">
            <p className="text-xs font-medium text-[#141413]">{row.customerName}</p>
            <span
              className={`inline-flex items-center px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider border ${
                row.claimedFromGuestAt
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : row.isGuestOrder
                    ? 'border-[#E8E5DF] bg-[#F4F1EA] text-[#9E8975]'
                    : 'border-slate-200 bg-slate-50 text-slate-600'
              }`}
            >
              {row.claimedFromGuestAt ? 'Claimed' : row.isGuestOrder ? 'Guest' : 'Registered'}
            </span>
          </div>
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
          <div className="flex items-center gap-2">
            {canExport && (
              <AdminExportMenu
                datasetLabel="Orders"
                recordCount={totalCount}
                dateRangeLabel={activeDateBounds ? activeDateBounds.label : 'All Dates'}
                dateBasisLabel="Order Date"
                activeFilterSummary={activeFilterSummary}
                disabled={isLoading}
                onExport={handleExportOrders}
              />
            )}
            <button
              type="button"
              onClick={() => loadOrders(page, true)}
              disabled={isLoading || isRefreshing}
              className="inline-flex items-center justify-center p-2 border border-[#E8E5DF] bg-white text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] transition-colors"
              title="Refresh orders ledger"
            >
              <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            </button>
          </div>
        }
      />

      {/* Date-Wise Summary Cards (Asia/Kolkata, click to filter by created_at) */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[10px] uppercase tracking-[0.16em] font-semibold text-[#706E6B]">
            Orders Received Summary (IST · Asia/Kolkata)
          </span>
          {datePreset !== 'ALL' && (
            <button
              type="button"
              onClick={() => {
                setDatePreset('ALL');
                setCustomStartDate('');
                setCustomEndDate('');
                setPage(1);
              }}
              className="text-[11px] text-[#9E8975] hover:text-[#141413] underline cursor-pointer"
            >
              Show All Dates
            </button>
          )}
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {DATE_SUMMARY_CARDS.map(({ key, title }) => {
            const summary = dateSummaries?.[key];
            const isActive = datePreset === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setDatePreset(isActive ? 'ALL' : key);
                  setPage(1);
                }}
                aria-pressed={isActive}
                className={`text-left p-4 border transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#141413] border-[#141413] text-white'
                    : 'bg-white border-[#E8E5DF] text-[#141413] hover:border-[#9E8975]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-[10px] uppercase tracking-wider font-semibold ${
                      isActive ? 'text-[#E8E5DF]' : 'text-[#706E6B]'
                    }`}
                  >
                    {title}
                  </span>
                  <span
                    className={`text-[10px] ${
                      isActive ? 'text-[#D6D1C7]' : 'text-[#9E8975]'
                    }`}
                  >
                    {summary?.label || '—'}
                  </span>
                </div>
                <p className="font-mono text-xl font-bold mt-2">
                  {summary ? summary.orderCount : '—'}
                </p>
                <p
                  className={`text-[10px] mt-1 ${
                    isActive ? 'text-[#E8E5DF]' : 'text-[#706E6B]'
                  }`}
                >
                  Paid: ₹{summary ? summary.collectedValue.toLocaleString('en-IN') : '0'} (
                  {summary ? summary.paidOrderCount : 0} orders)
                </p>
              </button>
            );
          })}
        </div>
      </div>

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
        searchPlaceholder="Search by ORD-..., customer, email, phone, city, tracking, or status..."
        filters={
          <div className="flex flex-wrap items-center gap-2">
            <AdminDateRangeFilter
              preset={datePreset}
              startDate={customStartDate}
              endDate={customEndDate}
              dateBasisLabel="Order Date"
              isLoading={isLoading}
              onChange={({ preset, startDate, endDate }) => {
                setDatePreset(preset);
                setCustomStartDate(startDate);
                setCustomEndDate(endDate);
                setPage(1);
              }}
            />

            <select
              aria-label="Customer type filter"
              value={selectedCustomerType}
              onChange={(e) => {
                setSelectedCustomerType(e.target.value as AdminOrderCustomerTypeFilter);
                setPage(1);
              }}
              className="text-xs border border-[#E8E5DF] bg-white px-3 py-2 text-[#141413] focus:border-[#141413] focus:outline-none"
            >
              <option value="ALL">All Customers</option>
              <option value="GUEST">Guest</option>
              <option value="REGISTERED">Registered</option>
              <option value="CLAIMED">Claimed from Guest</option>
            </select>

            <select
              aria-label="Order status filter"
              value={selectedStatus}
              onChange={(e) => {
                setSelectedStatus(e.target.value);
                setPage(1);
              }}
              className="text-xs border border-[#E8E5DF] bg-white px-3 py-2 text-[#141413] focus:border-[#141413] focus:outline-none"
            >
              {ADMIN_ORDER_STATUS_FILTERS.map((opt) => {
                const cnt = statusCounts[opt.value];
                const label = typeof cnt === 'number' ? `${opt.label} (${cnt})` : opt.label;
                return (
                  <option key={opt.value} value={opt.value}>
                    {label}
                  </option>
                );
              })}
              {ADMIN_LEGACY_ORDER_STATUS_FILTERS.some(
                (opt) => (statusCounts[opt.value] || 0) > 0 || selectedStatus === opt.value
              ) && (
                <optgroup label="Legacy / Other">
                  {ADMIN_LEGACY_ORDER_STATUS_FILTERS.filter(
                    (opt) => (statusCounts[opt.value] || 0) > 0 || selectedStatus === opt.value
                  ).map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label} ({statusCounts[opt.value] || 0})
                    </option>
                  ))}
                </optgroup>
              )}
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

      {datePreset === 'CUSTOM' && !customDateValidation.valid && (
        <p className="text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] px-3 py-2">
          {customDateValidation.error}
        </p>
      )}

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
            emptyTitle={
              selectedStatus !== 'ALL'
                ? `No orders in "${
                    [...ADMIN_ORDER_STATUS_FILTERS, ...ADMIN_LEGACY_ORDER_STATUS_FILTERS].find(
                      (o) => o.value === selectedStatus
                    )?.label || selectedStatus.replace(/_/g, ' ')
                  }"`
                : 'No customer orders found'
            }
            emptyDescription={
              hasActiveFilters
                ? 'No active orders match your current filter combination.'
                : 'There are no active orders in the ledger yet.'
            }
          />
          {!isLoading && orders.length === 0 && hasActiveFilters && (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={handleResetFilters}
                className="px-4 py-2 border border-[#141413] bg-white text-xs font-medium text-[#141413] hover:bg-[#141413] hover:text-white transition-colors cursor-pointer"
              >
                Show All Orders
              </button>
            </div>
          )}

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
