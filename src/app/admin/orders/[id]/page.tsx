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
  ChevronDown,
} from 'lucide-react';
import {
  StatusBadge,
  ConfirmationDialog,
  InlineAlert,
  ErrorState,
} from '@/components/admin';
import { useStaffAuth } from '@/features/admin/context/StaffAuthContext';
import {
  fetchAdminOrderById,
  updateAdminOrderStatus,
  updateAdminCourierDetails,
  cancelAdminOrderWithReason,
  ALLOWED_STATUS_TRANSITIONS,
  type AdminOrderDetail,
} from '@/features/admin/services/admin-order-service';
import { Button, Modal, Textarea, toast } from '@/components/shared';
import { executeRazorpayRefund } from '@/features/admin/services/admin-finance-service';
import { AdminOrderRequestsTab } from '@/features/admin/components/AdminOrderRequestsTab';
import { AdminOrderPaymentsTab } from '@/features/admin/components/AdminOrderPaymentsTab';
import { CourierDispatchModal } from '@/features/admin/components/CourierDispatchModal';
import {
  prepareWhatsAppShippingNotification,
  buildWhatsAppClickToChatUrl,
} from '@/features/admin/utils/whatsapp-shipping';

function WhatsAppIcon({ className = 'h-3.5 w-3.5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38a9.87 9.87 0 0 0 4.74 1.21h.01c5.46 0 9.91-4.45 9.91-9.91C21.96 6.45 17.5 2 12.04 2Zm5.79 14.01c-.24.68-1.42 1.3-1.96 1.38-.5.07-1.13.1-1.82-.11-.42-.13-.96-.31-1.65-.61-2.9-1.25-4.79-4.18-4.94-4.37-.14-.19-1.18-1.57-1.18-2.99s.75-2.12 1.01-2.41c.26-.29.58-.36.77-.36.19 0 .39 0 .56.01.18.01.42-.07.66.5.24.58.82 2 .89 2.15.07.14.12.31.02.5-.1.19-.14.31-.29.48-.14.17-.3.38-.43.51-.14.14-.29.3-.12.59.17.29.74 1.22 1.59 1.98 1.09.97 2.01 1.27 2.3 1.42.29.14.46.12.63-.07.17-.19.72-.84.91-1.13.19-.29.39-.24.65-.14.26.1 1.68.79 1.97.94.29.14.48.22.55.34.07.12.07.7-.17 1.38Z" />
    </svg>
  );
}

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
  const canSendWhatsApp =
    isSuperAdmin || hasPermission('ORDER_VIEW') || hasPermission('ORDER_DISPATCH');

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

  // WhatsApp Click-to-Chat preview dialog state (strictly read-only)
  const [showWhatsAppModal, setShowWhatsAppModal] = useState<boolean>(false);
  const [draftWhatsAppMessage, setDraftWhatsAppMessage] = useState<string>('');

  // In-page Courier Dispatch modal state
  const [showDispatchModal, setShowDispatchModal] = useState<boolean>(false);

  // More Actions overflow menu state
  const [showMoreActions, setShowMoreActions] = useState<boolean>(false);
  const moreActionsRef = React.useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!showMoreActions) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        moreActionsRef.current &&
        !moreActionsRef.current.contains(event.target as Node)
      ) {
        setShowMoreActions(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setShowMoreActions(false);
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [showMoreActions]);

  // Post-shipment Courier Edit state
  const [isEditingCourier, setIsEditingCourier] = useState<boolean>(false);
  const [editCourierName, setEditCourierName] = useState<string>('');
  const [editTrackingNumber, setEditTrackingNumber] = useState<string>('');
  const [editTrackingUrl, setEditTrackingUrl] = useState<string>('');
  const [isSavingCourier, setIsSavingCourier] = useState<boolean>(false);

  const handleOpenCourierEdit = () => {
    if (!order) return;
    setEditCourierName(order.courierName || '');
    setEditTrackingNumber(order.trackingNumber || '');
    setEditTrackingUrl(order.trackingUrl || '');
    setIsEditingCourier(true);
  };

  const handleSaveCourierEdit = async () => {
    if (!order) return;
    setIsSavingCourier(true);
    try {
      await updateAdminCourierDetails(order.id, {
        courierName: editCourierName,
        trackingNumber: editTrackingNumber,
        trackingUrl: editTrackingUrl || undefined,
      });
      toast.success('Courier details updated', {
        description: 'Order status and issued invoice remain unchanged.',
      });
      setIsEditingCourier(false);
      await loadOrderDetail();
    } catch (err) {
      toast.error('Update Failed', {
        description: err instanceof Error ? err.message : 'Unable to update courier details.',
      });
    } finally {
      setIsSavingCourier(false);
    }
  };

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
  const isShippable = order.orderStatus === 'PACKED';
  const isCancellable = allowedTransitions.includes('CANCELLED');

  const whatsAppNotification = prepareWhatsAppShippingNotification({
    orderNumber: order.orderNumber,
    orderStatus: order.orderStatus,
    customerName: order.deliveryAddress.name,
    customerPhone: order.deliveryAddress.phone,
    courierName: order.courierName,
    trackingNumber: order.trackingNumber,
    trackingUrl: order.trackingUrl,
    items: order.items.map((it) => ({
      name: it.name,
      quantity: it.quantity,
      selectedSize: it.selectedSize,
      selectedColor: it.selectedColor,
    })),
  });

  const handleOpenWhatsAppPreview = () => {
    if (!whatsAppNotification.eligible) {
      toast.error('WhatsApp Unavailable', {
        description: whatsAppNotification.reason,
      });
      return;
    }
    setDraftWhatsAppMessage(whatsAppNotification.message);
    setShowWhatsAppModal(true);
  };

  const handleLaunchWhatsApp = () => {
    if (!whatsAppNotification.eligible) return;
    const messageToSend = draftWhatsAppMessage.trim() || whatsAppNotification.message;
    const targetUrl = buildWhatsAppClickToChatUrl(whatsAppNotification.phone, messageToSend);
    if (typeof window !== 'undefined') {
      window.open(targetUrl, '_blank', 'noopener,noreferrer');
    }
    setShowWhatsAppModal(false);
    toast.info('WhatsApp Opened', {
      description:
        'Please review the prefilled shipping notification in WhatsApp and send it manually.',
    });
  };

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
      // Re-fetch authoritative state so UI never stays stale after a conflict/failure
      await loadOrderDetail();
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
    <div className="space-y-5 pb-12">
      {/* Redesigned Clean Enterprise Header */}
      <header className="space-y-4 border-b border-[#E8E5DF] pb-5">
        {/* Top Row: Breadcrumb + Back link */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-[#706E6B]">
            <Link href="/admin/orders" className="hover:text-[#141413] transition-colors">
              Sales Operations
            </Link>
            <span aria-hidden="true">/</span>
            <Link href="/admin/orders" className="hover:text-[#141413] transition-colors">
              Orders
            </Link>
            <span aria-hidden="true">/</span>
            <span className="text-[#141413] font-medium font-mono">{order.orderNumber}</span>
          </nav>

          <Link
            href="/admin/orders"
            className="inline-flex items-center gap-1 text-[11px] font-medium text-[#706E6B] hover:text-[#141413] transition-colors"
          >
            <ArrowLeft className="h-3 w-3" />
            <span>Back to Orders</span>
          </Link>
        </div>

        {/* Main Row: Title + Metadata (Left) | Prioritized Actions (Right) */}
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="inline-flex items-center gap-1.5">
                <h1
                  data-testid="admin-order-reference-id"
                  className="font-serif text-2xl sm:text-3xl font-normal tracking-tight text-[#141413] whitespace-nowrap select-all"
                >
                  {order.orderNumber}
                </h1>
                <button
                  type="button"
                  onClick={() => handleCopyOrderReference(order.orderNumber)}
                  title={copiedRef ? 'Copied!' : `Copy Order ID ${order.orderNumber}`}
                  aria-label={`Copy Order Reference ID ${order.orderNumber}`}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-xs text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] transition-colors cursor-pointer shrink-0"
                >
                  {copiedRef ? (
                    <Check className="h-4 w-4 text-emerald-700" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                </button>
                {copiedRef && !copyRefError && (
                  <span role="status" className="text-[11px] font-medium text-emerald-700">
                    Copied
                  </span>
                )}
                {copyRefError && (
                  <span role="alert" className="text-[11px] text-[#991B1B]">
                    {copyRefError}
                  </span>
                )}
              </div>
              <span
                className={`inline-flex items-center px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider border rounded-xs ${statusBadgeClass}`}
              >
                {order.orderStatus.replace(/_/g, ' ')}
              </span>
              <span
                className={`inline-flex items-center px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider border rounded-xs ${order.paymentStatus === 'PAID'
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : 'bg-zinc-100 text-zinc-700 border-zinc-200'
                  }`}
              >
                Payment: {order.paymentStatus}
              </span>
            </div>

            <p className="text-xs sm:text-[13px] text-[#706E6B]">
              Placed on{' '}
              {new Date(order.createdAt).toLocaleDateString('en-IN', {
                day: '2-digit',
                month: 'long',
                year: 'numeric',
              })}{' '}
              <span className="mx-1.5 text-[#D5D1C8]" aria-hidden="true">|</span>
              Customer:{' '}
              <span className="text-[#141413] font-medium">{order.deliveryAddress.name}</span>
            </p>
          </div>

          {/* Action Row: Primary Action + More Actions Menu + Destructive Cancel */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {/* Primary Workflow Action */}
            {canDispatch && isShippable ? (
              <button
                type="button"
                disabled={isUpdatingStatus}
                onClick={() => setShowDispatchModal(true)}
                className="inline-flex h-9 items-center justify-center gap-1.5 px-4 bg-[#141413] text-white text-xs font-medium rounded-xs hover:bg-[#2E2E2C] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Truck className="h-3.5 w-3.5" />
                <span>Record Courier Dispatch</span>
              </button>
            ) : canUpdate && allowedTransitions.some((s) => s !== 'CANCELLED' && s !== 'DELIVERY_FAILED') ? (
              (() => {
                const nextStatus = allowedTransitions.find(
                  (s) => s !== 'CANCELLED' && s !== 'DELIVERY_FAILED'
                );
                if (!nextStatus) return null;
                return (
                  <button
                    type="button"
                    disabled={isUpdatingStatus}
                    onClick={() => setTargetStatus(nextStatus)}
                    className="inline-flex h-9 items-center justify-center gap-1.5 px-4 bg-[#141413] text-white text-xs font-medium rounded-xs hover:bg-[#2E2E2C] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>
                      {isUpdatingStatus
                        ? 'Updating...'
                        : `Mark as ${nextStatus.replace(/_/g, ' ')}`}
                    </span>
                  </button>
                );
              })()
            ) : null}

            {/* Secondary Actions Overflow Menu */}
            <div ref={moreActionsRef} className="relative">
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={showMoreActions}
                onClick={() => setShowMoreActions((prev) => !prev)}
                className="inline-flex h-9 items-center justify-center gap-1.5 px-3.5 border border-[#D8D4CC] bg-white text-xs font-medium text-[#141413] rounded-xs hover:bg-[#F4F1EA] transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>More Actions</span>
                <ChevronDown className="h-3.5 w-3.5 text-[#706E6B]" />
              </button>

              {showMoreActions && (
                <div
                  role="menu"
                  aria-label="Order secondary actions"
                  className="absolute right-0 mt-1.5 w-60 bg-white border border-[#E8E5DF] rounded-xs shadow-lg py-1 z-40"
                >
                  <Link
                    role="menuitem"
                    href={`/admin/orders/${order.id}/invoice`}
                    onClick={() => setShowMoreActions(false)}
                    className="flex items-center gap-2.5 px-3.5 py-2 text-xs text-[#141413] hover:bg-[#F4F1EA] transition-colors"
                  >
                    <FileText className="h-3.5 w-3.5 text-[#706E6B]" />
                    <span>Tax Invoice (A4)</span>
                  </Link>

                  {[
                    'CONFIRMED',
                    'PROCESSING',
                    'PACKED',
                    'SHIPPED',
                    'OUT_FOR_DELIVERY',
                    'DELIVERED',
                  ].includes(order.orderStatus) ? (
                    <Link
                      role="menuitem"
                      href={`/admin/orders/${order.id}/label`}
                      onClick={() => setShowMoreActions(false)}
                      className="flex items-center gap-2.5 px-3.5 py-2 text-xs text-[#141413] hover:bg-[#F4F1EA] transition-colors"
                    >
                      <Package className="h-3.5 w-3.5 text-[#706E6B]" />
                      <span>Shipping Label</span>
                    </Link>
                  ) : (
                    <button
                      type="button"
                      role="menuitem"
                      disabled
                      title="Shipping label is available once an order is Confirmed (and unavailable for Cancelled orders)."
                      className="w-full flex items-start gap-2.5 px-3.5 py-2 text-left text-xs text-[#9A9690] cursor-not-allowed"
                    >
                      <Package className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                      <span>
                        <span className="block">Shipping Label</span>
                        <span className="block text-[10px]">
                          Unavailable for {order.orderStatus.replace(/_/g, ' ')}
                        </span>
                      </span>
                    </button>
                  )}

                  {canSendWhatsApp && (
                    <button
                      type="button"
                      role="menuitem"
                      disabled={!whatsAppNotification.eligible}
                      onClick={() => {
                        setShowMoreActions(false);
                        handleOpenWhatsAppPreview();
                      }}
                      title={
                        whatsAppNotification.eligible
                          ? 'Open prefilled WhatsApp shipping notification for manual review and send'
                          : whatsAppNotification.reason
                      }
                      className="w-full flex items-start gap-2.5 px-3.5 py-2 text-left text-xs transition-colors enabled:text-emerald-800 enabled:hover:bg-emerald-50 enabled:cursor-pointer disabled:text-[#9A9690] disabled:cursor-not-allowed"
                    >
                      <WhatsAppIcon className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                      <span>
                        <span className="block font-medium">WhatsApp Customer</span>
                        {!whatsAppNotification.eligible && (
                          <span className="block text-[10px] leading-snug mt-0.5">
                            {whatsAppNotification.reason}
                          </span>
                        )}
                      </span>
                    </button>
                  )}

                  {canUpdate &&
                    ['SHIPPED', 'OUT_FOR_DELIVERY'].includes(order.orderStatus) &&
                    allowedTransitions.includes('DELIVERY_FAILED') && (
                      <>
                        <div className="my-1 border-t border-[#E8E5DF]" />
                        <div className="px-3.5 pt-1.5 pb-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#9A9690]">
                          Order Exception
                        </div>
                        <button
                          type="button"
                          role="menuitem"
                          disabled={isUpdatingStatus}
                          onClick={() => {
                            setShowMoreActions(false);
                            handleStatusTransition('DELIVERY_FAILED');
                          }}
                          className="w-full flex items-center gap-2.5 px-3.5 py-2 text-left text-xs text-red-700 hover:bg-red-50 disabled:opacity-50 transition-colors cursor-pointer"
                        >
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                          <span>Mark as Delivery Failed</span>
                        </button>
                      </>
                    )}

                  <div className="my-1 border-t border-[#E8E5DF]" />

                  <Link
                    role="menuitem"
                    href="/admin/orders"
                    onClick={() => setShowMoreActions(false)}
                    className="flex items-center gap-2.5 px-3.5 py-2 text-xs text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] transition-colors"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>Orders Ledger</span>
                  </Link>
                </div>
              )}
            </div>

            {/* Distinct Destructive Cancellation Action */}
            {canCancel && isCancellable && (
              <button
                type="button"
                onClick={() => setShowCancelDialog(true)}
                className="inline-flex h-9 items-center justify-center gap-1.5 px-3.5 border border-red-200 bg-white text-red-700 text-xs font-medium rounded-xs hover:bg-red-50 hover:border-red-300 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Ban className="h-3.5 w-3.5" />
                <span>Cancel</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {['SHIPPED', 'OUT_FOR_DELIVERY', 'DELIVERED', 'RTO_INITIATED', 'RTO_DELIVERED'].includes(order.orderStatus) && (
        <div className="px-4 py-2.5 bg-[#F4F1EA] border border-[#E8E5DF] text-[0.45rem] text-[#141413]v">
          <strong>Policy Enforcement:</strong> This order has already been dispatched/delivered and cannot be cancelled through Order Management. Ordinary returns are disabled; only Defect Returns (with verified WhatsApp unboxing video) and Size Exchanges are permitted for delivered items.
        </div>
      )}

      {/* Informational Fulfillment Pipeline (No Duplicate Action Buttons) */}
      <div className="bg-[#FBFBF9] border border-[#E8E5DF] rounded-xs p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold uppercase tracking-wider text-[10px] text-[#706E6B]">
            Fulfillment Pipeline
          </span>
          <span className="text-[#141413]">
            Current status: <strong>{order.orderStatus.replace(/_/g, ' ')}</strong>
          </span>
        </div>

        {(() => {
          const pipelineStages = [
            'CONFIRMED',
            'PROCESSING',
            'PACKED',
            'SHIPPED',
            'OUT_FOR_DELIVERY',
            'DELIVERED',
          ] as const;
          const currentIdx = pipelineStages.indexOf(
            order.orderStatus as (typeof pipelineStages)[number]
          );
          const isException =
            order.orderStatus === 'CANCELLED' ||
            order.orderStatus === 'DELIVERY_FAILED' ||
            order.orderStatus === 'RTO_INITIATED' ||
            order.orderStatus === 'RTO_DELIVERED';

          if (isException) {
            return (
              <p className="text-xs text-red-700 font-medium">
                Order is currently in exception status:{' '}
                <span className="font-mono">{order.orderStatus.replace(/_/g, ' ')}</span>
              </p>
            );
          }

          return (
            <ol
              aria-label="Order fulfillment stages"
              className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2"
            >
              {pipelineStages.map((stage, idx) => {
                const isAllDelivered = order.orderStatus === 'DELIVERED';
                const completed = currentIdx > idx || (isAllDelivered && currentIdx === idx);
                const current = !isAllDelivered && currentIdx === idx;
                return (
                  <li
                    key={stage}
                    aria-current={current ? 'step' : undefined}
                    className={`px-2.5 py-2 border rounded-xs text-[10px] font-medium uppercase tracking-wider flex items-center gap-1.5 ${current
                      ? 'border-[#141413] bg-[#141413] text-white'
                      : completed
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                        : 'border-[#E8E5DF] bg-white text-[#9A9690]'
                      }`}
                  >
                    {completed ? (
                      <Check className="h-3 w-3 shrink-0" />
                    ) : current ? (
                      <Clock className="h-3 w-3 shrink-0" />
                    ) : (
                      <span className="h-1.5 w-1.5 rounded-full bg-[#D8D4CC] shrink-0" />
                    )}
                    <span className="truncate">{stage.replace(/_/g, ' ')}</span>
                  </li>
                );
              })}
            </ol>
          );
        })()}
      </div>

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
                  Courier / Shipping Details
                </span>
                <div className="flex items-center gap-2">
                  {canDispatch && ['SHIPPED', 'OUT_FOR_DELIVERY'].includes(order.orderStatus) && !isEditingCourier && (
                    <button
                      type="button"
                      onClick={handleOpenCourierEdit}
                      className="text-[10px] font-medium uppercase tracking-wider text-[#141413] underline hover:text-[#9E8975] cursor-pointer"
                    >
                      Edit
                    </button>
                  )}
                  <Truck className="h-4 w-4 text-[#9E8975]" />
                </div>
              </div>

              {isEditingCourier ? (
                <div className="space-y-2.5 text-xs">
                  <div>
                    <label className="block text-[10px] uppercase tracking-wider text-[#706E6B] mb-1">
                      Courier / Delivery Partner
                    </label>
                    <input
                      type="text"
                      value={editCourierName}
                      onChange={(e) => setEditCourierName(e.target.value)}
                      className="w-full h-9 px-2.5 border border-[#E8E5DF] bg-[#FBFBF9] text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase tracking-wider text-[#706E6B] mb-1">
                      AWB / Tracking ID
                    </label>
                    <input
                      type="text"
                      value={editTrackingNumber}
                      onChange={(e) => setEditTrackingNumber(e.target.value.toUpperCase())}
                      className="w-full h-9 px-2.5 border border-[#E8E5DF] bg-[#FBFBF9] text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase tracking-wider text-[#706E6B] mb-1">
                      Tracking URL
                    </label>
                    <input
                      type="url"
                      value={editTrackingUrl}
                      onChange={(e) => setEditTrackingUrl(e.target.value)}
                      placeholder="https://..."
                      className="w-full h-9 px-2.5 border border-[#E8E5DF] bg-[#FBFBF9] text-xs"
                    />
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <Button
                      type="button"
                      size="sm"
                      variant="primary"
                      onClick={handleSaveCourierEdit}
                      disabled={isSavingCourier}
                    >
                      {isSavingCourier ? 'Saving...' : 'Save'}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setIsEditingCourier(false)}
                      disabled={isSavingCourier}
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : (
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
              )}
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

      {/* Status Progression Confirmation Dialog (wires primary header button to Supabase update) */}
      <ConfirmationDialog
        isOpen={Boolean(targetStatus)}
        onClose={() => {
          if (!isUpdatingStatus) setTargetStatus(null);
        }}
        onConfirm={() => {
          if (targetStatus) {
            void handleStatusTransition(targetStatus);
          }
        }}
        title={
          targetStatus
            ? `Confirm Status Update: ${targetStatus.replace(/_/g, ' ')}`
            : 'Confirm Status Update'
        }
        message={
          targetStatus
            ? `Transition order ${order.orderNumber} from ${order.orderStatus.replace(/_/g, ' ')} to ${targetStatus.replace(/_/g, ' ')}? This change will be persisted immediately to the database.`
            : ''
        }
        isDestructive={false}
        confirmLabel={
          targetStatus
            ? `Mark as ${targetStatus.replace(/_/g, ' ')}`
            : 'Confirm'
        }
        isLoading={isUpdatingStatus}
      />

      {/* In-Page Courier Dispatch Modal (PACKED -> SHIPPED + Auto GST Invoice) */}
      {showDispatchModal && (
        <CourierDispatchModal
          key={`${order.id}-${order.orderStatus}`}
          isOpen={showDispatchModal}
          order={order}
          onClose={() => setShowDispatchModal(false)}
          onDispatched={loadOrderDetail}
        />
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

      {/* WhatsApp Click-to-Chat Preview Modal (Read-Only, Manual Send) */}
      <Modal
        isOpen={showWhatsAppModal && whatsAppNotification.eligible}
        onClose={() => setShowWhatsAppModal(false)}
        title="WhatsApp Shipping Notification"
        description="Review or edit the prefilled shipping notification below. Clicking Open WhatsApp launches WhatsApp Web or the mobile app so you can send it manually."
        size="lg"
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowWhatsAppModal(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleLaunchWhatsApp}
              className="bg-emerald-600 text-white hover:bg-emerald-700 inline-flex items-center gap-1.5"
            >
              <WhatsAppIcon className="h-3.5 w-3.5" />
              <span>Open WhatsApp</span>
            </Button>
          </div>
        }
      >
        {whatsAppNotification.eligible && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#FBFBF9] border border-[#E8E5DF] p-3">
              <div>
                <span className="text-[10px] uppercase tracking-wider text-[#706E6B] block">
                  Customer Mobile
                </span>
                <span className="font-mono font-semibold text-[#141413]">
                  +{whatsAppNotification.phone}
                </span>
              </div>
              <div>
                <span className="text-[10px] uppercase tracking-wider text-[#706E6B] block">
                  Order Number
                </span>
                <span className="font-mono font-semibold text-[#141413]">
                  {whatsAppNotification.orderNumber}
                </span>
              </div>
              <div>
                <span className="text-[10px] uppercase tracking-wider text-[#706E6B] block">
                  Courier &amp; AWB
                </span>
                <span className="font-medium text-[#141413]">
                  {whatsAppNotification.courierName} •{' '}
                  <span className="font-mono">{whatsAppNotification.trackingNumber}</span>
                </span>
              </div>
              <div className="min-w-0">
                <span className="text-[10px] uppercase tracking-wider text-[#706E6B] block">
                  Tracking Link
                </span>
                <a
                  href={whatsAppNotification.trackingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#5A1E2B] underline break-all"
                >
                  {whatsAppNotification.trackingUrl}
                </a>
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="whatsapp-shipping-message"
                className="block text-[10px] font-semibold uppercase tracking-wider text-[#141413]"
              >
                Prefilled Message (Editable)
              </label>
              <Textarea
                id="whatsapp-shipping-message"
                rows={12}
                value={draftWhatsAppMessage}
                onChange={(e) => setDraftWhatsAppMessage(e.target.value)}
                className="font-sans text-xs leading-relaxed"
              />
              <p className="text-[11px] text-[#706E6B]">
                No message is sent automatically and no order, payment, or invoice data is modified.
              </p>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
