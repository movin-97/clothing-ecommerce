'use client';

// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Admin Customer Refunds & Reversals Ledger (/admin/refunds)
// Dedicated full-page route conforming to modal restriction policy.
// ==============================================================================

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  DollarSign,
  Clock,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Eye,
  RotateCcw,
  CreditCard,
  ShieldAlert,
  Save,
  X,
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
  fetchAdminRefunds,
  updateAdminRefundStatus,
  executeRazorpayRefund,
  type AdminRefundListItem,
  type AdminRefundKPIs,
  type AdminRefundStatus,
} from '@/features/admin/services/admin-finance-service';
import { toast, Button, Input, Textarea, Select } from '@/components/shared';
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

export default function AdminRefundsPage() {
  const { hasPermission, isSuperAdmin, staffUser } = useStaffAuth();
  const canExecuteRefund = isSuperAdmin || hasPermission('PAYMENT_REFUND_EXECUTE');

  const [refunds, setRefunds] = useState<AdminRefundListItem[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [page, setPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(20);

  const [search, setSearch] = useState<string>('');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');

  const [kpis, setKpis] = useState<AdminRefundKPIs>({
    totalRefundedVolume: 0,
    pendingReviewCount: 0,
    approvedProcessingCount: 0,
    completedCount: 0,
    rejectedCount: 0,
    totalRefundClaims: 0,
  });

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Active Review Inspection Panel State
  const [selectedRefund, setSelectedRefund] = useState<AdminRefundListItem | null>(null);
  const [reviewStatus, setReviewStatus] = useState<AdminRefundStatus>('UNDER_REVIEW');
  const [reviewAmount, setReviewAmount] = useState<string>('');
  const [reviewNotes, setReviewNotes] = useState<string>('');

  // Confirmation Dialog
  const [showConfirmDialog, setShowConfirmDialog] = useState<boolean>(false);
  const [isSubmittingUpdate, setIsSubmittingUpdate] = useState<boolean>(false);

  const refreshRefunds = useCallback(async () => {
    setIsRefreshing(true);
    setError(null);
    try {
      const result = await fetchAdminRefunds({
        page,
        pageSize,
        search,
        status: selectedStatus,
      });
      setRefunds(result.refunds);
      setTotalCount(result.totalCount);
      setKpis(result.kpis);
    } catch (err: unknown) {
      console.error('[AdminRefunds] Refresh error:', err);
      toast.error('Refresh Failed', { description: 'Could not reload live refund claims.' });
    } finally {
      setIsRefreshing(false);
    }
  }, [page, pageSize, search, selectedStatus]);

  useEffect(() => {
    let isMounted = true;
    fetchAdminRefunds({
      page,
      pageSize,
      search,
      status: selectedStatus,
    })
      .then((result) => {
        if (!isMounted) return;
        setRefunds(result.refunds);
        setTotalCount(result.totalCount);
        setKpis(result.kpis);
        setIsLoading(false);
      })
      .catch((err: unknown) => {
        if (!isMounted) return;
        console.error('[AdminRefunds] Load error:', err);
        setError('Failed to retrieve refund claims ledger from Supabase.');
        setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [page, pageSize, search, selectedStatus]);

  // Real-time synchronization: listen for order refund updates
  useRealtimeSync({
    table: 'orders',
    onChange: () => {
      refreshRefunds();
    },
    channelSuffix: 'admin-refunds-list',
  });

  const handleOpenReview = (item: AdminRefundListItem) => {
    setSelectedRefund(item);
    setReviewStatus(item.refundStatus === 'REQUESTED' ? 'UNDER_REVIEW' : item.refundStatus);
    setReviewAmount(String(item.refundAmount > 0 ? item.refundAmount : item.orderTotal));
    setReviewNotes(item.refundNotes || '');
  };

  const handleCloseReview = () => {
    setSelectedRefund(null);
    setReviewAmount('');
    setReviewNotes('');
  };

  const handleInitiateConfirm = () => {
    if (!selectedRefund) return;
    const numAmt = Number(reviewAmount);
    if (isNaN(numAmt) || numAmt < 0) {
      toast.error('Invalid Amount', { description: 'Please enter a valid refund amount.' });
      return;
    }
    if (numAmt > selectedRefund.orderTotal) {
      toast.error('Exceeds Order Total', {
        description: `Refund amount cannot exceed order total of ${formatINR(selectedRefund.orderTotal)}.`,
      });
      return;
    }
    setShowConfirmDialog(true);
  };

  const handleExecuteStatusUpdate = async () => {
    if (!selectedRefund) return;
    setIsSubmittingUpdate(true);

    try {
      const numAmt = Number(reviewAmount);

      if (reviewStatus === 'COMPLETED') {
        // Execute server-side Razorpay Gateway refund via Edge Function (WKF-02)
        const refundRes = await executeRazorpayRefund(
          selectedRefund.orderId,
          numAmt,
          reviewNotes.trim() || undefined
        );

        toast.success('Gateway Refund Executed', {
          description: `Order ${selectedRefund.orderNumber}: ${refundRes.message} (Ref: ${refundRes.refundId})`,
        });
      } else {
        await updateAdminRefundStatus(selectedRefund.orderId, {
          refundStatus: reviewStatus,
          refundAmount: numAmt,
          refundNotes: reviewNotes.trim() || undefined,
          adminStaffEmail: staffUser?.email,
        });

        toast.success('Refund Status Updated', {
          description: `Order ${selectedRefund.orderNumber} marked as ${reviewStatus} (₹${numAmt}).`,
        });
      }

      setShowConfirmDialog(false);
      handleCloseReview();
      await refreshRefunds();
    } catch (err: unknown) {
      console.error('[AdminRefunds] Update error:', err);
      toast.error('Update Failed', {
        description: err instanceof Error ? err.message : 'Unknown database error',
      });
    } finally {
      setIsSubmittingUpdate(false);
    }
  };

  const columns: Column<AdminRefundListItem>[] = [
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
      header: 'Order Value & Refund Amount',
      accessorKey: 'refundAmount',
      cell: (row) => (
        <div className="space-y-0.5">
          <div className="font-sans text-xs font-bold text-[#141413]">
            {formatINR(row.refundAmount > 0 ? row.refundAmount : row.orderTotal)}
          </div>
          <div className="text-[10px] text-[#706E6B]">
            Total: {formatINR(row.orderTotal)}
          </div>
        </div>
      ),
    },
    {
      header: 'Refund Status',
      accessorKey: 'refundStatus',
      cell: (row) => <StatusBadge status={row.refundStatus} size="sm" />,
    },
    {
      header: 'Claim Context',
      accessorKey: 'requestType',
      cell: (row) => (
        <div className="space-y-1 max-w-[200px]">
          <span className="inline-block px-1.5 py-0.5 text-[9px] font-bold tracking-wider uppercase bg-[#F4F1EA] text-[#141413] rounded-xs border border-[#E8E5DF]">
            {row.requestType}
          </span>
          {(row.cancellationReason || row.refundNotes) && (
            <p className="text-[11px] text-[#706E6B] line-clamp-1 italic">
              &quot;{row.cancellationReason || row.refundNotes}&quot;
            </p>
          )}
        </div>
      ),
    },
    {
      header: 'Gateway Reference',
      accessorKey: 'razorpayPaymentId',
      cell: (row) => (
        <div className="space-y-0.5">
          {row.razorpayPaymentId ? (
            <span className="font-mono text-[11px] text-[#141413] bg-[#F4F1EA] px-1.5 py-0.5 rounded-xs border border-[#E8E5DF] inline-block">
              {row.razorpayPaymentId}
            </span>
          ) : (
            <span className="text-[11px] text-[#9E8975] italic">Direct Gateway</span>
          )}
        </div>
      ),
    },
    {
      header: 'Audit Actions',
      className: 'text-right',
      cell: (row) => (
        <div className="flex items-center justify-end gap-1.5">
          <Link
            href={`/admin/orders/${row.orderId}`}
            className="p-1.5 text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] rounded-xs transition-colors"
            title="View Sales Order Dossier"
          >
            <Eye className="h-3.5 w-3.5" />
          </Link>

          {canExecuteRefund && (
            <button
              type="button"
              onClick={() => handleOpenReview(row)}
              className="px-2.5 py-1 text-xs font-medium text-[#141413] bg-white hover:bg-[#F4F1EA] border border-[#E8E5DF] rounded-xs transition-colors"
            >
              Review Claim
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
          title="Customer Refunds & Reversals"
          subtitle="Customer return requests, order cancellation reimbursements, and payment reversals ledger"
          breadcrumbs={[
            { label: 'Operations Cockpit', href: '/admin' },
            { label: 'Finance & Payments', href: '/admin/payments' },
            { label: 'Customer Refunds' },
          ]}
          actions={
            <div className="flex items-center gap-2">
              <Link
                href="/admin/payments"
                className="inline-flex items-center gap-2 px-3 py-1.5 border border-[#E8E5DF] text-[#141413] bg-white hover:bg-[#F4F1EA] text-xs font-medium rounded-xs transition-colors"
              >
                <CreditCard className="h-3.5 w-3.5 text-[#9E8975]" />
                <span>Payments Ledger</span>
              </Link>
              <button
                type="button"
                onClick={refreshRefunds}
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

        {/* Refund KPI Cards */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="bg-white p-3.5 rounded-xs border border-[#E8E5DF] space-y-1">
            <div className="flex items-center justify-between text-[#706E6B]">
              <span className="text-[10px] uppercase font-bold tracking-wider">Refunded Volume</span>
              <DollarSign className="h-3.5 w-3.5 text-rose-600" />
            </div>
            <div className="text-base font-bold font-sans text-rose-700">
              {formatINR(kpis.totalRefundedVolume)}
            </div>
            <div className="text-[10px] text-[#706E6B]">Settled &amp; completed</div>
          </div>

          <div className="bg-white p-3.5 rounded-xs border border-[#E8E5DF] space-y-1">
            <div className="flex items-center justify-between text-[#706E6B]">
              <span className="text-[10px] uppercase font-bold tracking-wider">Pending Review</span>
              <Clock className="h-3.5 w-3.5 text-amber-600" />
            </div>
            <div className="text-base font-bold font-sans text-amber-700">
              {kpis.pendingReviewCount}
            </div>
            <div className="text-[10px] text-[#706E6B]">Requested by patrons</div>
          </div>

          <div className="bg-white p-3.5 rounded-xs border border-[#E8E5DF] space-y-1">
            <div className="flex items-center justify-between text-[#706E6B]">
              <span className="text-[10px] uppercase font-bold tracking-wider">Processing</span>
              <RefreshCw className="h-3.5 w-3.5 text-blue-600" />
            </div>
            <div className="text-base font-bold font-sans text-blue-700">
              {kpis.approvedProcessingCount}
            </div>
            <div className="text-[10px] text-[#706E6B]">Approved &amp; gateway queued</div>
          </div>

          <div className="bg-white p-3.5 rounded-xs border border-[#E8E5DF] space-y-1">
            <div className="flex items-center justify-between text-[#706E6B]">
              <span className="text-[10px] uppercase font-bold tracking-wider">Completed</span>
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
            </div>
            <div className="text-base font-bold font-sans text-emerald-700">
              {kpis.completedCount}
            </div>
            <div className="text-[10px] text-[#706E6B]">100% credited to patron</div>
          </div>

          <div className="bg-white p-3.5 rounded-xs border border-[#E8E5DF] space-y-1">
            <div className="flex items-center justify-between text-[#706E6B]">
              <span className="text-[10px] uppercase font-bold tracking-wider">Rejected</span>
              <XCircle className="h-3.5 w-3.5 text-[#706E6B]" />
            </div>
            <div className="text-base font-bold font-sans text-[#706E6B]">
              {kpis.rejectedCount}
            </div>
            <div className="text-[10px] text-[#706E6B]">Declined QC / non-eligible</div>
          </div>

          <div className="bg-white p-3.5 rounded-xs border border-[#E8E5DF] space-y-1">
            <div className="flex items-center justify-between text-[#706E6B]">
              <span className="text-[10px] uppercase font-bold tracking-wider">Total Claims</span>
              <RotateCcw className="h-3.5 w-3.5 text-[#9E8975]" />
            </div>
            <div className="text-base font-bold font-sans text-[#141413]">
              {kpis.totalRefundClaims}
            </div>
            <div className="text-[10px] text-[#706E6B]">All-time claims filed</div>
          </div>
        </div>

        {/* Selected Refund Review Inspection Panel */}
        {selectedRefund && (
          <div className="p-5 bg-white border-2 border-[#141413] rounded-xs space-y-4 shadow-sm animate-in fade-in duration-200">
            <div className="flex items-center justify-between border-b border-[#E8E5DF] pb-3">
              <div className="flex items-center gap-3">
                <div className="h-8 w-8 bg-[#141413] text-white flex items-center justify-center rounded-xs">
                  <DollarSign className="h-4 w-4 text-[#9E8975]" />
                </div>
                <div>
                  <h3 className="font-serif text-sm font-semibold text-[#141413]">
                    Review Refund Claim &middot; {selectedRefund.orderNumber}
                  </h3>
                  <span className="text-xs text-[#706E6B]">
                    Patron: {selectedRefund.customerName} ({selectedRefund.customerPhone || selectedRefund.customerEmail || 'Guest'}) &middot; Total: {formatINR(selectedRefund.orderTotal)}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleCloseReview}
                className="text-[#706E6B] hover:text-[#141413] p-1 transition-colors"
                title="Close review panel"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Context details */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-3 bg-[#F4F1EA] rounded-xs text-xs">
              <div>
                <span className="text-[10px] font-bold text-[#706E6B] uppercase block">Claim Type</span>
                <span className="font-semibold text-[#141413]">{selectedRefund.requestType}</span>
              </div>
              <div>
                <span className="text-[10px] font-bold text-[#706E6B] uppercase block">Gateway Payment ID</span>
                <span className="font-mono text-[#141413]">{selectedRefund.razorpayPaymentId || 'Prepaid Verified'}</span>
              </div>
              <div>
                <span className="text-[10px] font-bold text-[#706E6B] uppercase block">Reason Stated</span>
                <span className="text-[#141413] italic">{selectedRefund.cancellationReason || 'Direct patron refund request'}</span>
              </div>
            </div>

            {/* Form Controls */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
              <div>
                <label className="block text-xs font-bold text-[#141413] uppercase tracking-wider mb-1.5">
                  Update Refund Status
                </label>
                <Select
                  value={reviewStatus}
                  onChange={(e) => setReviewStatus(e.target.value as AdminRefundStatus)}
                >
                  <option value="UNDER_REVIEW">Under Staff Review</option>
                  <option value="APPROVED">Approved (Pending Payout)</option>
                  <option value="PROCESSING">Processing Gateway Reversal</option>
                  <option value="COMPLETED">Completed &amp; Settled</option>
                  <option value="REJECTED">Rejected / Ineligible</option>
                </Select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#141413] uppercase tracking-wider mb-1.5">
                  Refund Amount (₹ INR)
                </label>
                <Input
                  type="number"
                  value={reviewAmount}
                  onChange={(e) => setReviewAmount(e.target.value)}
                  placeholder={String(selectedRefund.orderTotal)}
                  min={0}
                  max={selectedRefund.orderTotal}
                />
                <span className="text-[10px] text-[#706E6B] mt-1 block">
                  Max allowable: {formatINR(selectedRefund.orderTotal)}
                </span>
              </div>

              <div className="md:col-span-1">
                <label className="block text-xs font-bold text-[#141413] uppercase tracking-wider mb-1.5">
                  Staff Audit Notes
                </label>
                <Textarea
                  rows={2}
                  value={reviewNotes}
                  onChange={(e) => setReviewNotes(e.target.value)}
                  placeholder="Reason for decision, gateway reversal reference, or patron communication notes..."
                />
              </div>
            </div>

            {/* Actions */}
            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#E8E5DF]">
              <Button
                variant="outline"
                size="sm"
                onClick={handleCloseReview}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={handleInitiateConfirm}
                className="gap-2"
              >
                <Save className="h-3.5 w-3.5" />
                <span>Save Refund Record</span>
              </Button>
            </div>
          </div>
        )}

        {/* Filters Toolbar */}
        <DataTableToolbar
          searchPlaceholder="Search order ref, patron name, Razorpay payment ID, notes..."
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
                <option value="ALL">All Refund Claims</option>
                <option value="REQUESTED">Requested by Patron</option>
                <option value="UNDER_REVIEW">Under Review</option>
                <option value="APPROVED">Approved (Pending Payout)</option>
                <option value="PROCESSING">Processing Reversal</option>
                <option value="COMPLETED">Completed &amp; Settled</option>
                <option value="REJECTED">Rejected / Declined</option>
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
            title="Failed to Load Refunds"
            message={error}
            onRetry={refreshRefunds}
          />
        )}

        {/* Data Table */}
        {!error && (
          <div className="space-y-4">
            <DataTable<AdminRefundListItem>
              data={refunds}
              columns={columns}
              isLoading={isLoading}
              rowKey={(item) => item.id}
              emptyTitle="No Refund Claims Found"
              emptyDescription="No customer return or cancellation refund records match your search or filter criteria."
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

        {/* Statutory Policy Notice */}
        <div className="p-4 bg-[#F4F1EA] rounded-xs border border-[#E8E5DF] flex items-start gap-3 text-xs text-[#706E6B]">
          <ShieldAlert className="h-4 w-4 text-[#9E8975] shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <span className="font-semibold text-[#141413] block">
              Luxury Patron Protection &amp; Reversal Compliance
            </span>
            <span>
              All customer refunds require explicit role authorization (`PAYMENT_REFUND_EXECUTE`).
              Upon approval and completion, status transitions are cryptographically audited with the staff member&apos;s identity
              in `public.audit_logs` and synchronized with customer order tracking timelines.
            </span>
          </div>
        </div>

        {/* Confirmation Dialog */}
        {selectedRefund && (
          <ConfirmationDialog
            isOpen={showConfirmDialog}
            title={`Confirm Refund Record for ${selectedRefund.orderNumber}`}
            message={`Are you sure you wish to set refund status to '${reviewStatus}' for ₹${reviewAmount || selectedRefund.orderTotal}? This action will record an immutable entry in the administrative security audit log.`}
            entityName={selectedRefund.orderNumber}
            confirmLabel="Confirm &amp; Update"
            isDestructive={reviewStatus === 'REJECTED'}
            isLoading={isSubmittingUpdate}
            onConfirm={handleExecuteStatusUpdate}
            onClose={() => setShowConfirmDialog(false)}
          />
        )}
      </div>
    </PermissionGuard>
  );
}
