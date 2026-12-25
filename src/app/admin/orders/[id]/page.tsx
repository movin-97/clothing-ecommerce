'use client';

// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Admin Order Dossier & Fulfillment Detail (/admin/orders/[id])
// Dedicated full-page route conforming to modal restriction policy.
// ==============================================================================

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  Truck,
  FileText,
  CreditCard,
  Building2,
  Calendar,
  CheckCircle2,
  AlertTriangle,
  Clock,
  MapPin,
  Phone,
  ShieldCheck,
  ExternalLink,
  Ban,
  Package,
  Copy,
  Check,
} from 'lucide-react';
import {
  AdminPageHeader,
  StatusBadge,
  ConfirmationDialog,
  InlineAlert,
  ErrorState,
} from '@/components/admin';
import { useStaffAuth } from '@/features/admin/context/StaffAuthContext';
import {
  fetchAdminOrderById,
  updateAdminOrderStatus,
  cancelAdminOrderWithReason,
  ALLOWED_STATUS_TRANSITIONS,
  type AdminOrderDetail,
} from '@/features/admin/services/admin-order-service';
import { Button, Modal, Textarea, toast } from '@/components/shared';
import { executeRazorpayRefund } from '@/features/admin/services/admin-finance-service';
import { AdminOrderRequestsTab } from '@/features/admin/components/AdminOrderRequestsTab';
import { AdminOrderPaymentsTab } from '@/features/admin/components/AdminOrderPaymentsTab';

export default function AdminOrderDetailPage() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { hasPermission, isSuperAdmin } = useStaffAuth();

  const orderId = params.id as string;
  const canUpdate = isSuperAdmin || hasPermission('ORDER_UPDATE_STATUS');
  const canDispatch = isSuperAdmin || hasPermission('ORDER_DISPATCH');
  const canCancel = isSuperAdmin || hasPermission('ORDER_CANCEL');
  const canRefund = isSuperAdmin || hasPermission('PAYMENT_REFUND_EXECUTE');
  const canManageExchanges = isSuperAdmin || hasPermission('EXCHANGE_MANAGE');

  const initialTabParam = searchParams.get('tab');
  const [activeTab, setActiveTab] = useState<'order' | 'requests' | 'payments'>(
    initialTabParam === 'requests' || initialTabParam === 'payments' ? initialTabParam : 'order'
  );

  const [order, setOrder] = useState<AdminOrderDetail | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Status Action state
  const [targetStatus, setTargetStatus] = useState<string | null>(null);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState<boolean>(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // Cancel Dialog state
  const [showCancelDialog, setShowCancelDialog] = useState<boolean>(false);
  const [cancelReason, setCancelReason] = useState<string>('');
  const [cancelReasonError, setCancelReasonError] = useState<string | null>(null);
  const [isInitiatingRefund, setIsInitiatingRefund] = useState<boolean>(false);

  // Order Reference Copy state
  const [copiedRef, setCopiedRef] = useState<boolean>(false);
  const [copyRefError, setCopyRefError] = useState<string | null>(null);

  const handleCopyOrderReference = async (referenceId: string) => {
    setCopyRefError(null);
    if (!referenceId) {
      setCopyRefError('Order reference ID is unavailable.');
      return;
    }
    try {
      if (!navigator.clipboard || typeof navigator.clipboard.writeText !== 'function') {
        throw new Error('Clipboard API unavailable');
      }
      await navigator.clipboard.writeText(referenceId);
      setCopiedRef(true);
      toast.success('Order reference copied', {
        description: `Copied ${referenceId} to clipboard.`,
      });
      window.setTimeout(() => setCopiedRef(false), 2500);
    } catch {
      setCopiedRef(false);
      setCopyRefError('Unable to copy automatically. Please select and copy the reference ID manually.');
      toast.error('Copy Failed', {
        description: 'Clipboard access was denied. Please copy the Order Reference manually.',
      });
    }
  };

  const loadOrderDetail = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchAdminOrderById(orderId);
      if (!data) {
        setError('Order dossier was not found in database records.');
      } else {
        setOrder(data);
      }
    } catch (err: unknown) {
      console.error('[AdminOrderDetail] Fetch failed:', err);
      setError('Failed to retrieve order records from Supabase.');
    } finally {
      setIsLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    let isMounted = true;
    fetchAdminOrderById(orderId)
      .then((data) => {
        if (!isMounted) return;
        if (!data) {
          setError('Order dossier was not found.');
        } else {
          setOrder(data);
        }
        setIsLoading(false);
      })
      .catch((err) => {
        if (!isMounted) return;
        console.error('[AdminOrderDetail] Initial fetch error:', err);
        setError('Failed to load order dossier.');
        setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [orderId]);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-8 bg-[#E8E5DF]/50 animate-pulse w-1/3" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="h-48 bg-white border border-[#E8E5DF] animate-pulse" />
          <div className="h-48 bg-white border border-[#E8E5DF] animate-pulse" />
          <div className="h-48 bg-white border border-[#E8E5DF] animate-pulse" />
        </div>
      </div>
    );
  }

  if (error || !order) {
    return (
      <ErrorState
        title="Order Dossier Not Found"
        message={error || 'The requested order does not exist or has been removed.'}
        onRetry={() => router.push('/admin/orders')}
      />
    );
  }

  const allowedTransitions = ALLOWED_STATUS_TRANSITIONS[order.orderStatus] || [];
  const isShippable =
    order.orderStatus === 'ORDER_PLACED' ||
    order.orderStatus === 'CONFIRMED' ||
    order.orderStatus === 'PROCESSING' ||
    order.orderStatus === 'ALLOCATED' ||
    order.orderStatus === 'PACKED';
  const isCancellable = allowedTransitions.includes('CANCELLED');

  const handleStatusTransition = async (newStatus: string, note?: string) => {
    setIsUpdatingStatus(true);
    setActionError(null);

    try {
      await updateAdminOrderStatus(order.id, {
        newStatus,
        note,
      });

      toast.success('Order Status Updated', {
        description: `Order ${order.orderNumber} transitioned to ${newStatus.replace(/_/g, ' ')}.`,
      });

      await loadOrderDetail();
    } catch (err: unknown) {
      console.error('[AdminOrderDetail] Transition error:', err);
      setActionError(err instanceof Error ? err.message : 'Failed to update order status.');
    } finally {
      setIsUpdatingStatus(false);
      setTargetStatus(null);
      setShowCancelDialog(false);
    }
  };

  const handleConfirmCancel = async () => {
    const clean = cancelReason.trim();
    if (clean.length < 5) {
      setCancelReasonError('Please provide a clear cancellation reason (at least 5 characters).');
      return;
    }

    setCancelReasonError(null);
    setIsUpdatingStatus(true);
    setActionError(null);

    try {
      const res = await cancelAdminOrderWithReason(order.id, clean);
      toast.success('Order Cancelled', {
        description: res.refundQueued
          ? `Order ${order.orderNumber} cancelled, stock restored, and refund queued for separate processing.`
          : `Order ${order.orderNumber} cancelled and stock restored.`,
      });
      setCancelReason('');
      setShowCancelDialog(false);
      await loadOrderDetail();
    } catch (err: unknown) {
      console.error('[AdminOrderDetail] Cancel error:', err);
      const msg = err instanceof Error ? err.message : 'Failed to cancel order.';
      setActionError(msg);
      setCancelReasonError(msg);
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const handleInitiateOrderRefund = async () => {
    if (!order || order.paymentStatus !== 'PAID') return;
    setIsInitiatingRefund(true);
    setActionError(null);
    try {
      const amountToRefund =
        order.refundAmount > 0 ? order.refundAmount : order.estimatedTotal;
      const res = await executeRazorpayRefund(
        order.id,
        amountToRefund,
        `Refund following administrative order cancellation: ${order.cancellationReason || ''}`.trim()
      );

      if (res.success) {
        toast.success(
          res.refundStatus === 'COMPLETED' ? 'Refund Confirmed' : 'Refund Initiated',
          { description: res.message }
        );
      } else {
        setActionError(res.message);
        toast.error('Refund Failed', { description: res.message });
      }
      await loadOrderDetail();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to initiate Razorpay refund.';
      setActionError(msg);
      toast.error('Refund Error', { description: msg });
    } finally {
      setIsInitiatingRefund(false);
    }
  };

  let statusBadgeClass = 'bg-zinc-100 text-zinc-600 border-zinc-200';
  if (order.orderStatus === 'DELIVERED') {
    statusBadgeClass = 'bg-emerald-50 text-emerald-800 border-emerald-200';
  } else if (order.orderStatus === 'SHIPPED' || order.orderStatus === 'OUT_FOR_DELIVERY') {
    statusBadgeClass = 'bg-blue-50 text-blue-800 border-blue-200';
  } else if (
    order.orderStatus === 'ORDER_PLACED' ||
    order.orderStatus === 'CONFIRMED' ||
    order.orderStatus === 'PROCESSING' ||
    order.orderStatus === 'ALLOCATED' ||
    order.orderStatus === 'PACKED'
  ) {
    statusBadgeClass = 'bg-amber-50 text-amber-800 border-amber-200';
  } else if (
    order.orderStatus === 'CANCELLED' ||
    order.orderStatus === 'DELIVERY_FAILED' ||
    order.orderStatus === 'RTO_INITIATED' ||
    order.orderStatus === 'RTO_DELIVERED'
  ) {
    statusBadgeClass = 'bg-red-50 text-red-700 border-red-200';
  }

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <AdminPageHeader
        title={order.orderNumber}
        subtitle={`Placed on ${new Date(order.createdAt).toLocaleDateString('en-IN', {
          day: '2-digit',
          month: 'long',
          year: 'numeric',
        })} • Customer: ${order.deliveryAddress.name}`}
        breadcrumbs={[
          { label: 'Sales Operations', href: '/admin/orders' },
          { label: 'Orders', href: '/admin/orders' },
          { label: order.orderNumber },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <Link
              href="/admin/orders"
              className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#E8E5DF] bg-white text-xs text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Orders Ledger</span>
            </Link>

            <Link
              href={`/admin/orders/${order.id}/invoice`}
              className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#E8E5DF] bg-white text-xs uppercase tracking-wider font-medium text-[#141413] hover:bg-[#F4F1EA] transition-colors"
            >
              <FileText className="h-3.5 w-3.5" />
              <span>Tax Invoice (A4)</span>
            </Link>

            {['PACKED', 'SHIPPED'].includes(order.orderStatus) ? (
              <Link
                href={`/admin/orders/${order.id}/label`}
                className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#E8E5DF] bg-white text-xs uppercase tracking-wider font-medium text-[#141413] hover:bg-[#F4F1EA] transition-colors"
              >
                <Package className="h-3.5 w-3.5" />
                <span>Shipping Label</span>
              </Link>
            ) : (
              <button
                type="button"
                disabled
                title="Shipping label is available only when the order is Packed or Shipped."
                className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#E8E5DF] bg-[#F4F1EA] text-xs uppercase tracking-wider font-medium text-[#9A9690] cursor-not-allowed opacity-70"
              >
                <Package className="h-3.5 w-3.5" />
                <span>Shipping Label</span>
              </button>
            )}

            {canDispatch && isShippable && (
              <Link
                href={`/admin/orders/${order.id}/ship`}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#141413] text-white text-xs uppercase tracking-wider font-medium hover:bg-[#9E8975] transition-colors"
              >
                <Truck className="h-3.5 w-3.5" />
                <span>Record Courier Dispatch</span>
              </Link>
            )}

            {canCancel && isCancellable && (
              <button
                type="button"
                onClick={() => setShowCancelDialog(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 border border-red-200 bg-red-50 text-red-700 text-xs uppercase tracking-wider font-medium hover:bg-red-100 transition-colors"
              >
                <Ban className="h-3.5 w-3.5" />
                <span>Cancel</span>
              </button>
            )}
          </div>
        }
      />

      {/* Canonical Customer-Facing Order Reference Copy Card */}
      <section
        aria-label="Customer order reference"
        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white border border-[#E8E5DF] px-4 py-3.5"
      >
        <div className="space-y-0.5 min-w-0">
          <p className="text-[10px] uppercase tracking-[0.16em] font-semibold text-[#706E6B]">
            Order Reference
          </p>
          <p
            data-testid="admin-order-reference-id"
            className="font-mono text-base sm:text-lg font-semibold text-[#141413] tracking-wide break-all select-all"
          >
            {order.orderNumber}
          </p>
          {copyRefError && (
            <p role="alert" className="text-[11px] text-[#991B1B] mt-1">
              {copyRefError}
            </p>
          )}
          {copiedRef && !copyRefError && (
            <p role="status" className="text-[11px] text-emerald-700 mt-1">
              Order reference copied
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={() => handleCopyOrderReference(order.orderNumber)}
          aria-label={`Copy Order Reference ID ${order.orderNumber}`}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] border border-[#141413] bg-[#FBFBF9] text-[#141413] text-xs uppercase tracking-wider font-medium hover:bg-[#141413] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] focus-visible:ring-offset-2 transition-colors cursor-pointer shrink-0"
        >
          {copiedRef ? (
            <>
              <Check className="h-3.5 w-3.5" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" />
              <span>Copy Reference ID</span>
            </>
          )}
        </button>
      </section>

      {['SHIPPED', 'OUT_FOR_DELIVERY', 'DELIVERED', 'RTO_INITIATED', 'RTO_DELIVERED'].includes(order.orderStatus) && (
        <div className="px-4 py-2.5 bg-[#F4F1EA] border border-[#E8E5DF] text-xs text-[#141413]">
          <strong>Policy Enforcement:</strong> This order has already been dispatched/delivered and cannot be cancelled through Order Management. Ordinary returns are disabled; only Defect Returns (with verified WhatsApp unboxing video) and Size Exchanges are permitted for delivered items.
        </div>
      )}

      {/* 3-Tab Consolidated Order Management Navigation */}
      <div
        role="tablist"
        aria-label="Order management sections"
        className="flex flex-wrap items-center gap-2 border-b border-[#E8E5DF]"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'order'}
          onClick={() => setActiveTab('order')}
          className={`px-4 py-2.5 text-xs font-medium uppercase tracking-wider border-b-2 transition-colors cursor-pointer ${activeTab === 'order'
            ? 'border-[#141413] text-[#141413]'
            : 'border-transparent text-[#706E6B] hover:text-[#141413]'
            }`}
        >
          Order
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'requests'}
          onClick={() => setActiveTab('requests')}
          className={`px-4 py-2.5 text-xs font-medium uppercase tracking-wider border-b-2 transition-colors cursor-pointer flex items-center gap-2 ${activeTab === 'requests'
            ? 'border-[#141413] text-[#141413]'
            : 'border-transparent text-[#706E6B] hover:text-[#141413]'
            }`}
        >
          <span>Requests</span>
          {(order.orderRequests?.length ?? 0) > 0 && (
            <span className="px-1.5 py-0.5 text-[10px] bg-[#F4F1EA] text-[#141413] border border-[#E8E5DF]">
              {order.orderRequests.length}
            </span>
          )}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'payments'}
          onClick={() => setActiveTab('payments')}
          className={`px-4 py-2.5 text-xs font-medium uppercase tracking-wider border-b-2 transition-colors cursor-pointer flex items-center gap-2 ${activeTab === 'payments'
            ? 'border-[#141413] text-[#141413]'
            : 'border-transparent text-[#706E6B] hover:text-[#141413]'
            }`}
        >
          <span>Payments &amp; Refunds</span>
          {(order.refundTransactions?.length ?? 0) > 0 && (
            <span className="px-1.5 py-0.5 text-[10px] bg-[#F4F1EA] text-[#141413] border border-[#E8E5DF]">
              {order.refundTransactions.length}
            </span>
          )}
        </button>
      </div>

      {activeTab === 'requests' && (
        <AdminOrderRequestsTab
          order={order}
          canManageOrders={canUpdate || canCancel}
          canManageExchanges={canManageExchanges}
          canRefund={canRefund}
          onRefresh={loadOrderDetail}
        />
      )}

      {activeTab === 'payments' && (
        <AdminOrderPaymentsTab
          order={order}
          canRefund={canRefund}
          onRefresh={loadOrderDetail}
        />
      )}

      {activeTab === 'order' && (
        <>

          {actionError && (
            <InlineAlert variant="error" title="Fulfillment Error">
              {actionError}
            </InlineAlert>
          )}

          {/* Cancellation & Separate Refund Banner */}
          {order.orderStatus === 'CANCELLED' && (
            <div className="bg-[#FEF2F2] border border-[#FECACA] p-5 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#991B1B]">
                    <Ban className="h-4 w-4" />
                    <span>Order Cancelled Prior to Dispatch</span>
                  </div>
                  {order.cancellationReason && (
                    <p className="text-xs text-[#141413]">
                      <strong>Reason:</strong> {order.cancellationReason}
                    </p>
                  )}
                  {order.cancelledAt && (
                    <p className="text-[11px] text-[#706E6B]">
                      Cancelled on {new Date(order.cancelledAt).toLocaleString('en-IN')}
                      {order.refundNotes ? ` • ${order.refundNotes}` : ''}
                    </p>
                  )}
                  {order.razorpayRefundId && (
                    <p className="text-[11px] font-mono text-[#141413]">
                      Razorpay Refund ID: {order.razorpayRefundId}
                    </p>
                  )}
                </div>

                {order.paymentStatus === 'PAID' && (
                  <div className="flex flex-col sm:items-end gap-2 shrink-0">
                    <span className="inline-flex items-center px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider border border-[#FECACA] bg-white text-[#991B1B]">
                      Refund Status: {order.refundStatus}
                      {order.refundAmount > 0 ? ` (₹${order.refundAmount.toLocaleString('en-IN')})` : ''}
                    </span>
                    {canRefund && order.refundStatus !== 'COMPLETED' && (
                      <Button
                        type="button"
                        size="sm"
                        variant="primary"
                        onClick={handleInitiateOrderRefund}
                        disabled={isInitiatingRefund}
                      >
                        {isInitiatingRefund
                          ? 'Contacting Razorpay...'
                          : order.refundStatus === 'FAILED'
                            ? 'Retry Razorpay Refund'
                            : 'Initiate Razorpay Refund'}
                      </Button>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Status Transition Toolbar */}
          {canUpdate && allowedTransitions.filter((s) => s !== 'CANCELLED').length > 0 && (
            <div className="bg-[#F4F1EA] border border-[#E8E5DF] p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-semibold uppercase tracking-wider text-[10px] text-[#706E6B]">
                  Quick Pipeline Progression:
                </span>
                <span className="text-[#141413]">
                  Current status is <strong>{order.orderStatus.replace(/_/g, ' ')}</strong>
                </span>
              </div>

              <div className="flex items-center gap-2">
                {allowedTransitions
                  .filter((s) => s !== 'CANCELLED')
                  .map((target) => (
                    <button
                      key={target}
                      type="button"
                      onClick={() => handleStatusTransition(target)}
                      disabled={isUpdatingStatus}
                      className="px-3 py-1.5 bg-white border border-[#E8E5DF] text-xs uppercase tracking-wider font-medium text-[#141413] hover:border-[#141413] disabled:opacity-50 transition-colors"
                    >
                      Mark as {target.replace(/_/g, ' ')}
                    </button>
                  ))}
              </div>
            </div>
          )}

          {/* Dossier Information Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Customer & Delivery */}
            <div className="bg-white border border-[#E8E5DF] p-6 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-[#E8E5DF]">
                <span className="text-xs uppercase tracking-wider font-semibold text-[#706E6B]">
                  Client & Destination
                </span>
                <MapPin className="h-4 w-4 text-[#9E8975]" />
              </div>

              <div className="space-y-2 text-xs">
                <div>
                  <p className="font-semibold text-sm text-[#141413]">
                    {order.deliveryAddress.name}
                  </p>
                  <div className="flex items-center gap-1.5 text-[#706E6B] mt-1">
                    <Phone className="h-3 w-3 text-[#9E8975]" />
                    <span className="font-mono">{order.deliveryAddress.phone || 'No phone'}</span>
                  </div>
                </div>

                <div className="pt-2 border-t border-[#E8E5DF] text-[#141413] leading-relaxed">
                  <p>{order.deliveryAddress.addressLine1}</p>
                  {order.deliveryAddress.addressLine2 && (
                    <p>{order.deliveryAddress.addressLine2}</p>
                  )}
                  {order.deliveryAddress.landmark && (
                    <p className="text-[#706E6B]">Landmark: {order.deliveryAddress.landmark}</p>
                  )}
                  <p className="font-medium mt-1">
                    {order.deliveryAddress.city}, {order.deliveryAddress.state} —{' '}
                    <span className="font-mono">{order.deliveryAddress.pincode}</span>
                  </p>
                </div>
              </div>
            </div>

            {/* Courier & Dispatch Tracking */}
            <div className="bg-white border border-[#E8E5DF] p-6 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-[#E8E5DF]">
                <span className="text-xs uppercase tracking-wider font-semibold text-[#706E6B]">
                  Courier Logistics
                </span>
                <Truck className="h-4 w-4 text-[#9E8975]" />
              </div>

              <div className="space-y-2.5 text-xs">
                <div>
                  <span className="text-[#706E6B] text-[10px] uppercase tracking-wider block">
                    Assigned Courier
                  </span>
                  <p className="font-semibold text-sm text-[#141413] mt-0.5">
                    {order.courierName || 'Pending Courier Handover'}
                  </p>
                </div>

                {order.trackingNumber ? (
                  <div className="pt-2 border-t border-[#E8E5DF]">
                    <span className="text-[#706E6B] text-[10px] uppercase tracking-wider block">
                      AWB Tracking Number
                    </span>
                    <div className="flex items-center justify-between mt-0.5">
                      <span className="font-mono font-bold text-sm text-[#141413]">
                        {order.trackingNumber}
                      </span>
                      {order.trackingUrl && (
                        <a
                          href={order.trackingUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] text-[#9E8975] hover:underline"
                        >
                          <span>Track</span>
                          <ExternalLink className="h-2.5 w-2.5" />
                        </a>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="pt-2 border-t border-[#E8E5DF] text-[#706E6B]">
                    <p>No AWB tracking logged yet.</p>
                    {canDispatch && isShippable && (
                      <Link
                        href={`/admin/orders/${order.id}/ship`}
                        className="inline-flex items-center gap-1 text-xs text-[#141413] hover:text-[#9E8975] font-medium mt-1"
                      >
                        <span>Record Courier Dispatch &rarr;</span>
                      </Link>
                    )}
                  </div>
                )}

                {order.dispatchedAt && (
                  <div className="text-[10px] text-[#706E6B]">
                    Dispatched:{' '}
                    {new Date(order.dispatchedAt).toLocaleDateString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Payment & Financial State */}
            <div className="bg-white border border-[#E8E5DF] p-6 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-[#E8E5DF]">
                <span className="text-xs uppercase tracking-wider font-semibold text-[#706E6B]">
                  Payment Coordinates
                </span>
                <span
                  className={`inline-flex items-center px-2 py-0.5 text-[10px] font-medium tracking-wider uppercase border ${order.paymentStatus === 'PAID'
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-zinc-100 text-zinc-600 border-zinc-200'
                    }`}
                >
                  {order.paymentStatus}
                </span>
              </div>

              <div className="space-y-2 text-xs">
                <div>
                  <span className="text-[#706E6B] text-[10px] uppercase tracking-wider block">
                    Razorpay Order ID
                  </span>
                  <p className="font-mono text-[11px] text-[#141413] truncate mt-0.5">
                    {order.razorpayOrderId}
                  </p>
                </div>

                {order.razorpayPaymentId && (
                  <div>
                    <span className="text-[#706E6B] text-[10px] uppercase tracking-wider block">
                      Razorpay Payment ID
                    </span>
                    <p className="font-mono text-[11px] text-emerald-800 font-semibold truncate mt-0.5">
                      {order.razorpayPaymentId}
                    </p>
                  </div>
                )}

                <div className="pt-2 border-t border-[#E8E5DF] flex justify-between items-baseline">
                  <span className="font-semibold text-xs text-[#141413]">Total Amount:</span>
                  <span className="font-mono text-base font-bold text-[#141413]">
                    ₹{order.estimatedTotal.toLocaleString('en-IN')}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Ordered Garment Items Table */}
          <div className="bg-white border border-[#E8E5DF]">
            <div className="p-4 border-b border-[#E8E5DF] flex items-center justify-between">
              <h3 className="text-xs uppercase tracking-wider font-semibold text-[#141413]">
                Ordered Garment Lines ({order.items.length})
              </h3>
              <span className="text-xs text-[#706E6B]">
                All prices in Indian Rupees (INR)
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#E8E5DF] bg-[#F4F1EA]/50 text-[#706E6B] uppercase tracking-wider text-[10px]">
                    <th className="py-2.5 px-4 font-semibold w-12">Preview</th>
                    <th className="py-2.5 px-4 font-semibold">Garment / Description</th>
                    <th className="py-2.5 px-4 font-semibold">SKU</th>
                    <th className="py-2.5 px-4 font-semibold text-center">Size</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Unit Price</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Qty</th>
                    <th className="py-2.5 px-4 font-semibold text-right">GST Rate</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Line Total (INR)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8E5DF]">
                  {order.items.map((it, idx) => (
                    <tr key={idx} className="hover:bg-[#F4F1EA]/30 transition-colors">
                      <td className="py-3 px-4">
                        <div className="relative h-12 w-9 border border-[#E8E5DF] bg-[#F4F1EA] shrink-0">
                          <Image
                            src={it.image}
                            alt={it.name}
                            fill
                            sizes="36px"
                            className="object-cover"
                          />
                        </div>
                      </td>
                      <td className="py-3 px-4 font-medium text-[#141413]">
                        {it.name}
                        {it.selectedColor && (
                          <span className="text-[11px] text-[#706E6B] block mt-0.5">
                            Color: {it.selectedColor}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono text-[#706E6B]">{it.sku}</td>
                      <td className="py-3 px-4 text-center">
                        <span className="inline-block px-2 py-0.5 text-[10px] bg-[#F4F1EA] text-[#141413] border border-[#E8E5DF] font-mono">
                          {it.selectedSize}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono text-right text-[#141413]">
                        ₹{it.price.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-4 font-mono text-right text-[#141413]">
                        {it.quantity}
                      </td>
                      <td className="py-3 px-4 font-mono text-right text-[#706E6B]">
                        {Math.round(it.gstRate * 100)}%
                      </td>
                      <td className="py-3 px-4 font-mono font-semibold text-right text-[#141413]">
                        ₹{it.lineTotal.toLocaleString('en-IN')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Financial Valuation & Order Timeline */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Order Status History Timeline */}
            <div className="md:col-span-2 bg-white border border-[#E8E5DF] p-6 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-[#E8E5DF]">
                <h3 className="text-xs uppercase tracking-wider font-semibold text-[#141413]">
                  Chronological Fulfillment History ({order.statusHistory.length})
                </h3>
                <Clock className="h-4 w-4 text-[#9E8975]" />
              </div>

              {order.statusHistory.length === 0 ? (
                <p className="text-xs text-[#706E6B] py-4">
                  No status transitions recorded yet.
                </p>
              ) : (
                <div className="relative pl-6 space-y-6 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-[#E8E5DF]">
                  {order.statusHistory.map((h, idx) => (
                    <div key={h.id || idx} className="relative space-y-1">
                      <div className="absolute -left-[27px] top-1.5 h-3 w-3 rounded-full bg-[#141413] border-2 border-white ring-1 ring-[#E8E5DF]" />
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[#141413]">{h.title}</span>
                        <span className="text-[10px] text-[#706E6B]">
                          {new Date(h.createdAt).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}{' '}
                          •{' '}
                          {new Date(h.createdAt).toLocaleTimeString('en-IN', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                      {h.description && (
                        <p className="text-xs text-[#706E6B]">{h.description}</p>
                      )}
                      {h.location && (
                        <p className="text-[10px] text-[#9E8975]">Location: {h.location}</p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Valuation Summary Card */}
            <div className="bg-[#F4F1EA] border border-[#E8E5DF] p-6 space-y-4">
              <h3 className="text-xs uppercase tracking-wider font-semibold text-[#141413] pb-3 border-b border-[#E8E5DF]">
                Statutory Financial Summary
              </h3>

              <div className="space-y-2.5 text-xs">
                <div className="flex justify-between text-[#706E6B]">
                  <span>Taxable Value (Excl. GST):</span>
                  <span className="font-mono text-[#141413]">
                    ₹{order.subtotal.toLocaleString('en-IN')}
                  </span>
                </div>

                <div className="flex justify-between text-[#706E6B]">
                  <span>Included Statutory GST:</span>
                  <span className="font-mono text-[#141413]">
                    ₹{order.taxAmount.toLocaleString('en-IN')}
                  </span>
                </div>

                {order.discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-800">
                    <span>
                      Coupon Discount{order.couponCode ? ` (${order.couponCode})` : ''}:
                    </span>
                    <span className="font-mono font-medium">
                      -₹{order.discountAmount.toLocaleString('en-IN')}
                    </span>
                  </div>
                )}

                <div className="flex justify-between text-[#706E6B]">
                  <span>Luxury Packaging & Shipping:</span>
                  <span className="font-mono text-emerald-800 font-medium">
                    {order.shippingFee === 0 ? 'COMPLIMENTARY' : `₹${order.shippingFee}`}
                  </span>
                </div>

                <div className="pt-3 border-t border-[#E8E5DF] flex justify-between items-baseline">
                  <span className="font-semibold text-xs uppercase tracking-wider text-[#141413]">
                    Grand Total (Incl. GST):
                  </span>
                  <span className="font-mono text-lg font-bold text-[#141413]">
                    ₹{order.estimatedTotal.toLocaleString('en-IN')}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Cancellation Modal with Mandatory Reason */}
      <Modal
        isOpen={showCancelDialog}
        onClose={() => {
          if (!isUpdatingStatus) {
            setShowCancelDialog(false);
            setCancelReasonError(null);
          }
        }}
        title={`Cancel Order ${order.orderNumber}`}
        description="Provide a mandatory reason for cancelling this order prior to dispatch. Inventory will be restored automatically, the customer will be notified, and any collected Razorpay payment will be queued for separate refund processing."
        size="md"
        preventClose={isUpdatingStatus}
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setShowCancelDialog(false);
                setCancelReasonError(null);
              }}
              disabled={isUpdatingStatus}
            >
              Keep Order
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={handleConfirmCancel}
              disabled={isUpdatingStatus}
            >
              {isUpdatingStatus ? 'Cancelling Order...' : 'Confirm Cancellation'}
            </Button>
          </div>
        }
      >
        <div className="space-y-3">
          <label
            htmlFor="admin-cancel-reason"
            className="block text-xs font-semibold uppercase tracking-wider text-[#141413]"
          >
            Cancellation Reason *
          </label>
          <Textarea
            id="admin-cancel-reason"
            rows={4}
            value={cancelReason}
            onChange={(e) => {
              setCancelReason(e.target.value);
              if (cancelReasonError) setCancelReasonError(null);
            }}
            placeholder="e.g. Stock damaged during quality inspection before dispatch, customer requested cancellation via support, etc."
            disabled={isUpdatingStatus}
          />
          {cancelReasonError && (
            <p className="text-xs text-[#991B1B] font-medium">{cancelReasonError}</p>
          )}
        </div>
      </Modal>
    </div>
  );
}
