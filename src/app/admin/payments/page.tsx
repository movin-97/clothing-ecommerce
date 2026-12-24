'use client';

// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Admin Financial Cockpit & Payments Ledger (/admin/payments)
// Dedicated full-page route conforming to modal restriction policy.
// ==============================================================================

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  CreditCard,
  DollarSign,
  Receipt,
  CheckCircle2,
  Clock,
  XCircle,
  Eye,
  FileText,
  RefreshCw,
  Copy,
  Check,
  ShieldCheck,
  ExternalLink,
} from 'lucide-react';
import {
  AdminPageHeader,
  AdminDateRangeFilter,
  DataTable,
  DataTableToolbar,
  Pagination,
  ErrorState,
  StatusBadge,
  ConfirmationDialog,
  type Column,
} from '@/components/admin';
import { PermissionGuard } from '@/features/admin';
import { AdminExportMenu, type ExportFormat } from '@/features/admin/components/AdminExportMenu';
import { useStaffAuth } from '@/features/admin/context/StaffAuthContext';
import { useBusinessSettings } from '@/features/store-settings';
import {
  fetchAdminPayments,
  reconcilePaymentWithGateway,
  retryFailedRazorpayRefund,
  type AdminPaymentListItem,
  type AdminFinancialKPIs,
} from '@/features/admin/services/admin-finance-service';
import {
  fetchCompletePaymentsExportBundle,
  recordExportAuditLog,
} from '@/features/admin/services/admin-export-service';
import {
  buildPaymentsCsvString,
  buildPaymentsExcelBuffer,
  buildPaymentsPdfBytes,
  createExportBlob,
  triggerBrowserDownload,
} from '@/features/admin/utils/export-serializers';
import {
  buildSafeExportFilename,
  computeOrderDateBounds,
  validateCustomDateRange,
  type AdminDatePreset,
} from '@/features/admin/utils/order-date-range';
import { Button, toast } from '@/components/shared';
import { useRealtimeSync } from '@/hooks/useRealtimeSync';

const formatINR = (amt: number) => {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amt);
};

const formatDateTime = (dateStr: string) => {
  if (!dateStr) return '—';
  try {
    const d = new Date(dateStr);
    return d.toLocaleString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    return dateStr;
  }
};

export default function AdminPaymentsPage() {
  const { hasPermission, isSuperAdmin } = useStaffAuth();
  const { storeName } = useBusinessSettings();
  const canRefund = isSuperAdmin || hasPermission('PAYMENT_REFUND_EXECUTE');
  const canExport = isSuperAdmin || hasPermission('REPORT_EXPORT');

  const [payments, setPayments] = useState<AdminPaymentListItem[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [page, setPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(20);

  const [search, setSearch] = useState<string>('');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [datePreset, setDatePreset] = useState<AdminDatePreset>('ALL');
  const [customStartDate, setCustomStartDate] = useState<string>('');
  const [customEndDate, setCustomEndDate] = useState<string>('');

  const isCustomIncompleteOrInvalid =
    datePreset === 'CUSTOM' &&
    (!customStartDate ||
      !customEndDate ||
      !validateCustomDateRange(customStartDate, customEndDate).valid);

  const [kpis, setKpis] = useState<AdminFinancialKPIs>({
    grossSettled: 0,
    netCaptured: 0,
    gstCollected: 0,
    totalRefundedVolume: 0,
    successfulCount: 0,
    pendingCount: 0,
    failedCount: 0,
    failedRefundCount: 0,
    totalTransactions: 0,
  });

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [reconcilingId, setReconcilingId] = useState<string | null>(null);
  const [retryTarget, setRetryTarget] = useState<AdminPaymentListItem | null>(null);
  const [isRetryingRefund, setIsRetryingRefund] = useState<boolean>(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refreshPayments = useCallback(async () => {
    setIsRefreshing(true);
    setError(null);
    try {
      const result = await fetchAdminPayments({
        page,
        pageSize,
        search,
        status: selectedStatus,
        datePreset: isCustomIncompleteOrInvalid ? 'ALL' : datePreset,
        startDate: customStartDate,
        endDate: customEndDate,
      });
      setPayments(result.payments);
      setTotalCount(result.totalCount);
      setKpis(result.kpis);
    } catch (err: unknown) {
      console.error('[AdminPayments] Refresh error:', err);
      toast.error('Refresh Failed', { description: 'Could not reload live payment records.' });
    } finally {
      setIsRefreshing(false);
    }
  }, [page, pageSize, search, selectedStatus, datePreset, customStartDate, customEndDate, isCustomIncompleteOrInvalid]);

  useEffect(() => {
    if (isCustomIncompleteOrInvalid) return;
    let isMounted = true;
    fetchAdminPayments({
      page,
      pageSize,
      search,
      status: selectedStatus,
      datePreset,
      startDate: customStartDate,
      endDate: customEndDate,
    })
      .then((result) => {
        if (!isMounted) return;
        setPayments(result.payments);
        setTotalCount(result.totalCount);
        setKpis(result.kpis);
        setIsLoading(false);
      })
      .catch((err: unknown) => {
        if (!isMounted) return;
        console.error('[AdminPayments] Load error:', err);
        setError('Failed to retrieve payments ledger from Supabase.');
        setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [page, pageSize, search, selectedStatus, datePreset, customStartDate, customEndDate, isCustomIncompleteOrInvalid]);

  const activeDateBounds = computeOrderDateBounds(datePreset, {
    startDate: customStartDate,
    endDate: customEndDate,
  });
  const activeFilterSummary: string[] = [];
  if (selectedStatus !== 'ALL') activeFilterSummary.push(`Status: ${selectedStatus}`);
  if (search.trim()) activeFilterSummary.push(`Search: ${search.trim()}`);

  const handleExportPayments = async (format: ExportFormat) => {
    try {
      const effectivePreset: AdminDatePreset = isCustomIncompleteOrInvalid ? 'ALL' : datePreset;
      const bundle = await fetchCompletePaymentsExportBundle({
        datePreset: effectivePreset,
        startDate: customStartDate,
        endDate: customEndDate,
        search,
        status: selectedStatus,
        storeName,
      });
      const bounds = computeOrderDateBounds(effectivePreset, {
        startDate: customStartDate,
        endDate: customEndDate,
      });
      const filename = buildSafeExportFilename('Payments', bounds, format);

      if (format === 'csv') {
        const csv = buildPaymentsCsvString(bundle);
        triggerBrowserDownload(createExportBlob('csv', csv), filename);
      } else if (format === 'xlsx') {
        const buffer = await buildPaymentsExcelBuffer(bundle);
        triggerBrowserDownload(createExportBlob('xlsx', buffer), filename);
      } else {
        const pdfBytes = await buildPaymentsPdfBytes(bundle);
        triggerBrowserDownload(createExportBlob('pdf', pdfBytes), filename);
      }

      await recordExportAuditLog({
        resource: 'payments',
        format,
        dateRangeLabel: bundle.metadata.dateRangeLabel,
        filterCategories: bundle.metadata.appliedFilters,
        recordCount: bundle.payments.length,
        status: 'COMPLETED',
      });
      toast.success(`Exported ${bundle.payments.length} payment records as ${format.toUpperCase()}.`);
    } catch (err) {
      await recordExportAuditLog({
        resource: 'payments',
        format,
        dateRangeLabel: activeDateBounds ? activeDateBounds.label : 'All Dates',
        filterCategories: activeFilterSummary,
        recordCount: totalCount,
        status: 'FAILED',
      }).catch(() => {});
      toast.error(err instanceof Error ? err.message : 'Failed to export payments.');
    }
  };

  // Real-time synchronization: listen for payment events and order status changes
  useRealtimeSync({
    table: 'orders',
    onChange: () => {
      refreshPayments();
    },
    channelSuffix: 'admin-payments-list',
  });

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    toast.success('Copied to clipboard', { description: text });
    setTimeout(() => {
      setCopiedId(null);
    }, 2000);
  };

  const handleReconcile = async (orderId: string, orderNumber: string) => {
    setReconcilingId(orderId);
    try {
      const res = await reconcilePaymentWithGateway(orderId);
      if (res.success) {
        toast.success('Gateway Reconciled', {
          description: `Order ${orderNumber} is marked ${res.paymentStatus}.`,
        });
        await refreshPayments();
      } else {
        toast.error('Reconciliation Alert', { description: res.message });
      }
    } catch (recErr: unknown) {
      toast.error('Reconciliation Failed', {
        description: recErr instanceof Error ? recErr.message : 'Unknown gateway error',
      });
    } finally {
      setReconcilingId(null);
    }
  };

  const columns: Column<AdminPaymentListItem>[] = [
    {
      header: 'Order Reference',
      accessorKey: 'orderNumber',
      cell: (row) => (
        <div className="space-y-0.5">
          <Link
            href={`/admin/orders/${row.orderId}`}
            className="font-mono text-xs font-semibold text-[#141413] hover:text-[#9E8975] transition-colors flex items-center gap-1 group"
          >
            <span>{row.orderNumber}</span>
            <ExternalLink className="h-3 w-3 opacity-0 group-hover:opacity-100 transition-opacity" />
          </Link>
          <span className="text-[10px] text-[#706E6B] block">
            {formatDateTime(row.createdAt)}
          </span>
        </div>
      ),
    },
    {
      header: 'Patron Client',
      accessorKey: 'customerName',
      cell: (row) => (
        <div className="space-y-0.5">
          <div className="text-xs font-medium text-[#141413]">{row.customerName}</div>
          <div className="text-[10px] text-[#706E6B] font-mono">
            {row.customerPhone || row.customerEmail || 'Guest / Direct'}
          </div>
        </div>
      ),
    },
    {
      header: 'Gateway / Razorpay Reference',
      accessorKey: 'razorpayPaymentId',
      cell: (row) => (
        <div className="space-y-1">
          {row.razorpayPaymentId ? (
            <div className="flex items-center gap-1.5">
              <span className="font-mono text-[11px] text-[#141413] bg-[#F4F1EA] px-1.5 py-0.5 rounded-xs border border-[#E8E5DF]">
                {row.razorpayPaymentId}
              </span>
              <button
                type="button"
                onClick={() => handleCopy(row.razorpayPaymentId!, row.id)}
                className="text-[#9E8975] hover:text-[#141413] p-1 transition-colors"
                title="Copy Razorpay Payment ID"
              >
                {copiedId === row.id ? (
                  <Check className="h-3 w-3 text-emerald-600" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
              </button>
            </div>
          ) : (
            <span className="text-[11px] text-[#9E8975] italic">Pending Gateway Capture</span>
          )}
          <span className="text-[10px] text-[#706E6B] block">
            {row.paymentMethod}
          </span>
        </div>
      ),
    },
    {
      header: 'Payment Status',
      accessorKey: 'paymentStatus',
      cell: (row) => <StatusBadge status={row.settlementStatus} type="payment" size="sm" />,
    },
    {
      header: 'Gross Volume',
      accessorKey: 'amount',
      cell: (row) => (
        <div className="text-right space-y-0.5">
          <div className="font-sans text-xs font-bold text-[#141413]">
            {formatINR(row.amount)}
          </div>
          <div className="text-[10px] text-[#706E6B]">
            Net: {formatINR(row.subtotal)}
          </div>
        </div>
      ),
    },
    {
      header: 'GST Component',
      accessorKey: 'taxAmount',
      cell: (row) => (
        <div className="text-right">
          <span className="font-sans text-xs text-[#706E6B] font-medium">
            {formatINR(row.taxAmount)}
          </span>
        </div>
      ),
    },
    {
      header: 'Refund Status',
      accessorKey: 'refundStatus',
      cell: (row) => (
        <div className="space-y-0.5">
          {row.refundStatus && row.refundStatus !== 'NONE' ? (
            <>
              <StatusBadge status={row.refundStatus} size="sm" />
              <div className="text-[10px] text-[#706E6B]">
                Refunded: {row.refundAmount > 0 ? formatINR(row.refundAmount) : '—'}
                {row.razorpayRefundId ? ` · ${row.razorpayRefundId}` : ''}
              </div>
              {row.processingRefundAmount > 0 && (
                <div className="text-[10px] text-amber-700">
                  Processing: {formatINR(row.processingRefundAmount)}
                </div>
              )}
              {row.paymentStatus === 'PAID' && row.refundAmount > 0 && row.remainingCapturedAmount > 0 && (
                <div className="text-[10px] text-[#706E6B]">
                  Remaining captured: {formatINR(row.remainingCapturedAmount)}
                </div>
              )}
              {row.refundError && row.refundStatus === 'FAILED' && (
                <div className="text-[10px] text-[#B91C1C] max-w-[180px] truncate" title={row.refundError}>
                  {row.refundError}
                </div>
              )}
            </>
          ) : (
            <span className="text-[11px] text-[#9E8975]">Not Requested</span>
          )}
        </div>
      ),
    },
    {
      header: 'Settlement Actions',
      className: 'text-right',
      cell: (row) => (
        <div className="flex items-center justify-end gap-1.5">
          {canRefund && row.refundStatus === 'FAILED' && row.failedRefundId && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setRetryTarget(row)}
              leftIcon={<RefreshCw className="h-3 w-3" />}
            >
              Retry Refund
            </Button>
          )}
          <Link
            href={`/admin/orders/${row.orderId}?tab=payments`}
            className="p-1.5 text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] rounded-xs transition-colors"
            title="View Order Payments & Refunds"
          >
            <Eye className="h-3.5 w-3.5" />
          </Link>

          <Link
            href={`/admin/orders/${row.orderId}/invoice`}
            className="p-1.5 text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] rounded-xs transition-colors"
            title="View Rule 46 Statutory GST Tax Invoice"
          >
            <FileText className="h-3.5 w-3.5" />
          </Link>

          {row.paymentStatus !== 'PAID' && (
            <button
              type="button"
              disabled={reconcilingId === row.orderId}
              onClick={() => handleReconcile(row.orderId, row.orderNumber)}
              className="p-1.5 text-[#9E8975] hover:text-[#141413] hover:bg-[#F4F1EA] rounded-xs transition-colors disabled:opacity-50"
              title="Sync Live with Razorpay Gateway"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${reconcilingId === row.orderId ? 'animate-spin text-[#9E8975]' : ''
                  }`}
              />
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <PermissionGuard permission="PAYMENT_VIEW">
      <div className="space-y-6">
        {/* Header */}
        <AdminPageHeader
          title="Payments & Settlements"
          subtitle="Authoritative Razorpay gateway transaction ledger, gross settlements, and GST compliance"
          breadcrumbs={[
            { label: 'Operations Cockpit', href: '/admin' },
            { label: 'Finance & Payments', href: '/admin/payments' },
            { label: 'Payments Ledger' },
          ]}
          actions={
            <div className="flex items-center gap-2">
              {canExport && (
                <AdminExportMenu
                  datasetLabel="Payments"
                  recordCount={totalCount}
                  dateRangeLabel={activeDateBounds ? activeDateBounds.label : 'All Dates'}
                  dateBasisLabel="Payment Date"
                  activeFilterSummary={activeFilterSummary}
                  disabled={isLoading}
                  onExport={handleExportPayments}
                />
              )}
              <button
                type="button"
                onClick={refreshPayments}
                disabled={isRefreshing || isLoading}
                className="inline-flex items-center gap-2 px-3 py-1.5 border border-[#E8E5DF] text-[#141413] bg-white hover:bg-[#F4F1EA] text-xs font-medium rounded-xs transition-colors disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 text-[#9E8975] ${isRefreshing ? 'animate-spin' : ''
                    }`}
                />
                <span>Refresh</span>
              </button>
            </div>
          }
        />

        {/* Financial KPI Cards */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-7 gap-3">
          <div className="bg-white p-3.5 rounded-xs border border-[#E8E5DF] space-y-1">
            <div className="flex items-center justify-between text-[#706E6B]">
              <span className="text-[10px] uppercase font-bold tracking-wider">Gross Settled</span>
              <CreditCard className="h-3.5 w-3.5 text-emerald-600" />
            </div>
            <div className="text-base font-bold font-sans text-[#141413]">
              {formatINR(kpis.grossSettled)}
            </div>
            <div className="text-[10px] text-[#706E6B]">
              {kpis.successfulCount} captured payments
            </div>
          </div>

          <div className="bg-white p-3.5 rounded-xs border border-[#E8E5DF] space-y-1">
            <div className="flex items-center justify-between text-[#706E6B]">
              <span className="text-[10px] uppercase font-bold tracking-wider">Net Sales</span>
              <DollarSign className="h-3.5 w-3.5 text-[#9E8975]" />
            </div>
            <div className="text-base font-bold font-sans text-[#141413]">
              {formatINR(kpis.netCaptured)}
            </div>
            <div className="text-[10px] text-[#706E6B]">Taxable gross value</div>
          </div>

          <div className="bg-white p-3.5 rounded-xs border border-[#E8E5DF] space-y-1">
            <div className="flex items-center justify-between text-[#706E6B]">
              <span className="text-[10px] uppercase font-bold tracking-wider">GST Collected</span>
              <Receipt className="h-3.5 w-3.5 text-[#9E8975]" />
            </div>
            <div className="text-base font-bold font-sans text-[#141413]">
              {formatINR(kpis.gstCollected)}
            </div>
            <div className="text-[10px] text-[#706E6B]">Statutory 5% &amp; 12% GST</div>
          </div>

          <div className="bg-white p-3.5 rounded-xs border border-[#E8E5DF] space-y-1">
            <div className="flex items-center justify-between text-[#706E6B]">
              <span className="text-[10px] uppercase font-bold tracking-wider">Refunds</span>
              <RefreshCw className="h-3.5 w-3.5 text-[#9E8975]" />
            </div>
            <div className="text-base font-bold font-sans text-[#141413]">
              {formatINR(kpis.totalRefundedVolume)}
            </div>
            <div className="text-[10px] text-[#B91C1C]">
              {kpis.failedRefundCount} failed refund{kpis.failedRefundCount === 1 ? '' : 's'}
            </div>
          </div>

          <div className="bg-white p-3.5 rounded-xs border border-[#E8E5DF] space-y-1">
            <div className="flex items-center justify-between text-[#706E6B]">
              <span className="text-[10px] uppercase font-bold tracking-wider">Successful</span>
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
            </div>
            <div className="text-base font-bold font-sans text-emerald-700">
              {kpis.successfulCount}
            </div>
            <div className="text-[10px] text-[#706E6B]">100% verified gateway capture</div>
          </div>

          <div className="bg-white p-3.5 rounded-xs border border-[#E8E5DF] space-y-1">
            <div className="flex items-center justify-between text-[#706E6B]">
              <span className="text-[10px] uppercase font-bold tracking-wider">Pending Auth</span>
              <Clock className="h-3.5 w-3.5 text-amber-600" />
            </div>
            <div className="text-base font-bold font-sans text-amber-700">
              {kpis.pendingCount}
            </div>
            <div className="text-[10px] text-[#706E6B]">Awaiting webhook/reconciliation</div>
          </div>

          <div className="bg-white p-3.5 rounded-xs border border-[#E8E5DF] space-y-1">
            <div className="flex items-center justify-between text-[#706E6B]">
              <span className="text-[10px] uppercase font-bold tracking-wider">Failed / Cancelled</span>
              <XCircle className="h-3.5 w-3.5 text-rose-600" />
            </div>
            <div className="text-base font-bold font-sans text-rose-700">
              {kpis.failedCount}
            </div>
            <div className="text-[10px] text-[#706E6B]">Uncaptured checkout drops</div>
          </div>
        </div>

        {/* Filters Toolbar */}
        <DataTableToolbar
          searchPlaceholder="Search order ref, Razorpay payment ID, patron name, phone..."
          searchQuery={search}
          onSearchChange={(val) => {
            setSearch(val);
            setPage(1);
          }}
          filters={
            <div className="flex flex-wrap items-center gap-2">
              <AdminDateRangeFilter
                preset={datePreset}
                startDate={customStartDate}
                endDate={customEndDate}
                dateBasisLabel="Payment Date"
                isLoading={isLoading}
                onChange={({ preset, startDate, endDate }) => {
                  setDatePreset(preset);
                  setCustomStartDate(startDate);
                  setCustomEndDate(endDate);
                  setPage(1);
                }}
              />
              <select
                value={selectedStatus}
                onChange={(e) => {
                  setSelectedStatus(e.target.value);
                  setPage(1);
                }}
                className="text-xs border border-[#E8E5DF] bg-white px-3 py-2 text-[#141413] focus:border-[#141413] focus:outline-none"
              >
                <option value="ALL">All Payment States</option>
                <option value="PAID_CAPTURED">Paid / Captured</option>
                <option value="REFUNDED">Refunded</option>
                <option value="PARTIALLY_REFUNDED">Partially Refunded</option>
                <option value="REFUND_PROCESSING">Refund Processing</option>
                <option value="PENDING">Pending Auth / Capture</option>
                <option value="FAILED">Failed Payments</option>
                <option value="CANCELLED">Cancelled Sessions</option>
                <option value="VERIFICATION_PENDING">Verification Pending</option>
              </select>
            </div>
          }
          hasActiveFilters={selectedStatus !== 'ALL' || search !== '' || datePreset !== 'ALL'}
          onClearFilters={() => {
            setSearch('');
            setSelectedStatus('ALL');
            setDatePreset('ALL');
            setCustomStartDate('');
            setCustomEndDate('');
            setPage(1);
          }}
        />

        {/* Error State */}
        {error && (
          <ErrorState
            title="Failed to Load Payments"
            message={error}
            onRetry={refreshPayments}
          />
        )}

        {/* Data Table */}
        {!error && (
          <div className="space-y-4">
            <DataTable<AdminPaymentListItem>
              data={payments}
              columns={columns}
              isLoading={isLoading}
              rowKey={(item) => item.id}
              emptyTitle="No Payment Transactions Found"
              emptyDescription="No gateway settlements match your search query or filter selection."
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

        {/* Statutory Regulatory Notice */}
        <div className="p-4 bg-[#F4F1EA] rounded-xs border border-[#E8E5DF] flex items-start gap-3 text-xs text-[#706E6B]">
          <ShieldCheck className="h-4 w-4 text-[#9E8975] shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <span className="font-semibold text-[#141413] block">
              Razorpay Settlement &amp; GST Compliance Ledger
            </span>
            <span>
              All transactions are cryptographically verified using server-side HMAC-SHA256 signatures.
              GST amounts are calculated strictly according to Indian Fashion GST thresholds (5% for ≤ ₹1,000; 12% for &gt; ₹1,000)
              and mirrored onto Rule 46 compliant statutory tax invoices.
            </span>
          </div>
        </div>

        <ConfirmationDialog
          isOpen={Boolean(retryTarget)}
          title="Confirm Retry Failed Refund"
          message={`Retry Razorpay refund of ${retryTarget?.failedRefundAmount ? formatINR(retryTarget.failedRefundAmount) : ''} for order ${retryTarget?.orderNumber || ''}? Failure reason: ${retryTarget?.refundError || 'Gateway error'}.`}
          confirmLabel="Retry Refund Now"
          isDestructive
          isLoading={isRetryingRefund}
          onConfirm={async () => {
            if (!retryTarget?.failedRefundId) return;
            setIsRetryingRefund(true);
            try {
              const res = await retryFailedRazorpayRefund({
                orderId: retryTarget.orderId,
                refundTransactionId: retryTarget.failedRefundId,
                amount: retryTarget.failedRefundAmount ?? undefined,
                notes: `Retry from Payments Ledger for ${retryTarget.orderNumber}`,
              });
              toast.success(res.message);
              setRetryTarget(null);
              await refreshPayments();
            } catch (err: unknown) {
              toast.error(err instanceof Error ? err.message : 'Refund retry failed.');
            } finally {
              setIsRetryingRefund(false);
            }
          }}
          onClose={() => setRetryTarget(null)}
        />
      </div>
    </PermissionGuard>
  );
}
