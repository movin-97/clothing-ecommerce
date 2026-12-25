'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import {
  ArrowLeft,
  RefreshCw,
  AlertCircle,
  Package,
  MapPin,
  CreditCard,
  Truck,
  XCircle,
  Scissors,
  CheckCircle2,
  Clock,
  Download,
  MessageCircle,
  ExternalLink,
  ShieldAlert,
} from 'lucide-react';
import { useAuth } from '@/features/authentication';
import { useBusinessSettings } from '@/features/store-settings/BusinessSettingsContext';
import { buildDefectReturnWhatsappUrl, isValidWhatsappNumber } from '@/lib/utils/whatsapp';
import {
  fetchIssuedInvoiceByOrderId,
  downloadInvoicePdfDirect,
  type InvoiceRecord,
} from '@/features/invoices';
import {
  fetchCustomerOrderById,
  fetchOrderStatusHistory,
  fetchCustomerOrderRequests,
  fetchCustomerOrderNotifications,
  fetchCustomerOrderRefunds,
  reconcileOrderLivePayment,
  subscribeToOrderRealtime,
  OrderTimeline,
  RefundTracker,
  OrderStatusBadge,
  CancellationModal,
  ReturnModal,
  ExchangeModal,
  type CustomerOrder,
  type OrderItemDetail,
  type OrderStatusHistoryItem,
  type CustomerOrderRequest,
  type CustomerNotification,
  type CustomerRefundTransaction,
  getReturnExchangeEligibility,
} from '@/features/orders';
import { Button, Spinner, Breadcrumb, toast } from '@/components/shared';

function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatDate(dateStr: string): string {
  try {
    const d = new Date(dateStr);
    return new Intl.DateTimeFormat('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(d);
  } catch {
    return dateStr;
  }
}

export default function OrderDetailsPage() {
  const router = useRouter();
  const params = useParams<{ orderId: string }>();
  const orderId = params?.orderId;
  const { user, isLoading: isAuthLoading } = useAuth();
  const { whatsappSupportNumber } = useBusinessSettings();

  const [order, setOrder] = useState<CustomerOrder | null>(null);
  const [statusHistory, setStatusHistory] = useState<OrderStatusHistoryItem[]>([]);
  const [orderRequests, setOrderRequests] = useState<CustomerOrderRequest[]>([]);
  const [notifications, setNotifications] = useState<CustomerNotification[]>([]);
  const [refundTransactions, setRefundTransactions] = useState<CustomerRefundTransaction[]>([]);
  const [activeTab, setActiveTab] = useState<'details' | 'requests'>('details');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [isDownloadingInvoice, setIsDownloadingInvoice] = useState<boolean>(false);
  const [issuedInvoice, setIssuedInvoice] = useState<InvoiceRecord | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [eligibilityClock, setEligibilityClock] = useState(0);

  // Modals state
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
  const [isExchangeModalOpen, setIsExchangeModalOpen] = useState(false);
  const [isDefectReturnModalOpen, setIsDefectReturnModalOpen] = useState(false);
  const [defectReturnInitialItem, setDefectReturnInitialItem] = useState<OrderItemDetail | null>(null);
  const isOrderLockedAfterReturn = Boolean(
    order &&
      (order.orderStatus === 'RETURNED' ||
        (order.items.length > 0 &&
          order.items.every((item) =>
            orderRequests.some((request) => {
              if (request.requestType !== 'RETURN' || request.status !== 'COMPLETED') return false;
              const includesItem = request.items.some(
                (reqItem) =>
                  reqItem.sku === item.sku &&
                  (reqItem.selectedSize || '') === (item.selectedSize || '')
              );
              if (!includesItem) return false;
              if (request.refundAmount <= 0) return true;
              const settledForRequest = refundTransactions
                .filter(
                  (refund) =>
                    refund.orderRequestId === request.id && refund.status === 'SUCCESSFUL'
                )
                .reduce((sum, refund) => sum + refund.amount, 0);
              return settledForRequest >= request.refundAmount - 0.01;
            })
          )))
  );

  const returnEligibility = order && eligibilityClock > 0
    ? getReturnExchangeEligibility(order.orderStatus, order.deliveredAt, eligibilityClock)
    : { eligible: false, expired: false, deadline: null };

  useEffect(() => {
    const timeout = window.setTimeout(() => setEligibilityClock(Date.now()), 0);
    const interval = window.setInterval(() => setEligibilityClock(Date.now()), 30_000);
    return () => {
      window.clearTimeout(timeout);
      window.clearInterval(interval);
    };
  }, []);

  const syncData = useCallback(async () => {
    if (!orderId || !user) return;
    setIsRefreshing(true);
    try {
      const [orderData, historyData, requestsData, notifData, refundsData] = await Promise.all([
        fetchCustomerOrderById(orderId, user.uid),
        fetchOrderStatusHistory(orderId),
        fetchCustomerOrderRequests(orderId, user.uid),
        fetchCustomerOrderNotifications(orderId, user.uid),
        fetchCustomerOrderRefunds(orderId),
      ]);

      if (orderData) {
        setOrder(orderData);
        setStatusHistory(historyData);
        setOrderRequests(requestsData);
        setNotifications(notifData);
        setRefundTransactions(refundsData);
      }
    } catch {
      // Non-fatal on background sync
    } finally {
      setIsRefreshing(false);
    }
  }, [orderId, user]);

  // Live Gateway Reconciliation handler (User clicks "Sync Live")
  const handleSyncLive = async () => {
    if (!orderId || !user) return;
    setIsRefreshing(true);
    try {
      const syncResult = await reconcileOrderLivePayment(orderId);
      const [orderData, historyData, requestsData, notifData] = await Promise.all([
        fetchCustomerOrderById(orderId, user.uid),
        fetchOrderStatusHistory(orderId),
        fetchCustomerOrderRequests(orderId, user.uid),
        fetchCustomerOrderNotifications(orderId, user.uid),
      ]);

      if (orderData) {
        setOrder(orderData);
        setStatusHistory(historyData);
        setOrderRequests(requestsData);
        setNotifications(notifData);

        if (syncResult.paymentStatus === 'PAID') {
          toast.success('Payment Captured', {
            description: 'Your payment was confirmed and the order is marked paid.',
          });
        } else if (syncResult.paymentStatus === 'AUTHORIZED') {
          toast.info('Payment Authorized', {
            description: 'Payment is authorized in Razorpay and pending capture.',
          });
        } else {
          toast.success('Status Synchronized', {
            description: 'Order status refreshed from payment gateway and order records.',
          });
        }
      }
    } catch {
      toast.error('Sync Incomplete', {
        description: 'Unable to reconcile with gateway. Displaying latest stored records.',
      });
    } finally {
      setIsRefreshing(false);
    }
  };

  // Initial load effect
  useEffect(() => {
    let isMounted = true;
    if (isAuthLoading) return;
    if (!user || !orderId) {
      queueMicrotask(() => {
        if (isMounted) setIsLoading(false);
      });
      return;
    }

    const currentUserId = user.uid;

    async function init() {
      try {
        const [orderData, historyData, requestsData, notifData, invoiceData, refundsData] = await Promise.all([
          fetchCustomerOrderById(orderId, currentUserId),
          fetchOrderStatusHistory(orderId),
          fetchCustomerOrderRequests(orderId, currentUserId),
          fetchCustomerOrderNotifications(orderId, currentUserId),
          fetchIssuedInvoiceByOrderId(orderId).catch(() => null),
          fetchCustomerOrderRefunds(orderId),
        ]);

        if (isMounted) {
          if (!orderData) {
            setError('Order not found or access restricted.');
          } else {
            setOrder(orderData);
            setStatusHistory(historyData);
            setOrderRequests(requestsData);
            setNotifications(notifData);
            setIssuedInvoice(invoiceData);
            setRefundTransactions(refundsData);
          }
        }
      } catch (err) {
        if (isMounted) {
          console.warn('[OrderDetailsPage] Failed to load order:', err);
          setError('Unable to load order details. Please check your connection.');
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    init();

    return () => {
      isMounted = false;
    };
  }, [isAuthLoading, user, orderId]);

  // Supabase Realtime subscription
  useEffect(() => {
    if (!orderId) return;

    const cleanup = subscribeToOrderRealtime(orderId, () => {
      syncData();
    });

    return () => {
      cleanup();
    };
  }, [orderId, syncData]);

  // Business Rules for Actions
  const hasPendingCancellation = Boolean(
    orderRequests.some(
      (r) => r.requestType === 'CANCELLATION' && ['PENDING', 'UNDER_REVIEW'].includes(r.status)
    ) || order?.cancellationReason
  );

  const isDispatchedOrLater = Boolean(
    order &&
    [
      'SHIPPED',
      'OUT_FOR_DELIVERY',
      'DELIVERED',
      'DELIVERY_FAILED',
      'RTO_INITIATED',
      'RTO_DELIVERED',
    ].includes(order.orderStatus)
  );

  const isCancellable = Boolean(
    order &&
    !isDispatchedOrLater &&
    order.orderStatus !== 'CANCELLED' &&
    ['ORDER_PLACED', 'CONFIRMED', 'ALLOCATED', 'PACKED', 'PROCESSING'].includes(
      order.orderStatus
    ) &&
    !hasPendingCancellation
  );

  if (isLoading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <div className="text-center space-y-3">
          <Spinner size="lg" />
          <p className="text-xs text-[#706E6B] font-light">Loading order details...</p>
        </div>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="border border-[#E8E5DF] bg-[#FBFBF9] p-8 text-center space-y-4">
        <AlertCircle className="h-8 w-8 text-[#B91C1C] mx-auto" />
        <h2 className="font-serif text-xl text-[#141413]">Order Access Notice</h2>
        <p className="text-xs text-[#706E6B] max-w-md mx-auto">{error || 'Order could not be located.'}</p>
        <div className="flex items-center justify-center gap-3 pt-2">
          <Link href="/account/orders">
            <Button variant="outline" size="sm" leftIcon={<ArrowLeft className="h-3.5 w-3.5" />}>
              Back to Orders
            </Button>
          </Link>
          <Button variant="primary" size="sm" onClick={() => syncData()}>
            Retry
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Top Breadcrumb & Actions Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#E8E5DF] pb-5">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <Link
              href="/account/orders"
              className="inline-flex items-center gap-1 text-xs text-[#9E8975] hover:text-[#141413] transition"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to Orders</span>
            </Link>
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl text-[#141413]">
            Order #{order.id.slice(0, 8).toUpperCase()}
          </h1>
          <p className="text-xs text-[#706E6B] mt-1 font-light">
            Placed on {formatDate(order.createdAt)}
          </p>
          <p className="text-xs text-[#706E6B] mt-1 font-light">
            Ref: <code className="font-mono">{order.id}</code>
          </p>
        </div>

        <div id="return-exchange" className="flex flex-wrap items-center gap-2 self-start sm:self-auto w-full sm:w-auto">
          {issuedInvoice && (
            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={isDownloadingInvoice}
              onClick={async () => {
                setIsDownloadingInvoice(true);
                try {
                  const filename = await downloadInvoicePdfDirect(
                    order.id,
                    issuedInvoice.invoiceNumber
                  );
                  toast.success('Invoice Downloaded', {
                    description: `Saved ${filename}`,
                  });
                } catch (err) {
                  toast.error('Invoice Download Failed', {
                    description:
                      err instanceof Error ? err.message : 'Unable to download invoice PDF.',
                  });
                } finally {
                  setIsDownloadingInvoice(false);
                }
              }}
              leftIcon={
                isDownloadingInvoice ? (
                  <Spinner size="sm" className="text-white" />
                ) : (
                  <Download className="h-4 w-4" />
                )
              }
              className="min-h-[44px] px-4 w-full sm:w-auto justify-center"
            >
              {isDownloadingInvoice ? 'Downloading PDF...' : 'Download Invoice PDF'}
            </Button>
          )}

          <button
            type="button"
            onClick={handleSyncLive}
            disabled={isRefreshing}
            className="inline-flex items-center justify-center gap-1.5 px-3 min-h-[44px] sm:min-h-[36px] text-xs text-[#706E6B] border border-[#E8E5DF] bg-white hover:text-[#141413] hover:border-[#141413] transition"
            title="Refresh order status from payment gateway and database"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>{isRefreshing ? 'Syncing...' : 'Sync Live'}</span>
          </button>

          {/* Action: Cancellation */}
          {hasPendingCancellation ? (
            <span className="inline-flex items-center px-3 py-1.5 text-xs font-medium text-[#B45309] border border-[#FDE68A] bg-[#FFFBEB]">
              Cancellation Requested
            </span>
          ) : isCancellable ? (
            <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setIsCancelModalOpen(true)}
                  className="text-[#991B1B] border-[#FECACA]"
                >
                  Request Cancellation
                </Button>
          ) : null}

          {/* Action: Size Exchange & Defect Return (Delivered Orders) */}
          {returnEligibility.eligible && !isOrderLockedAfterReturn && (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsExchangeModalOpen(true)}
                leftIcon={<Scissors className="h-3.5 w-3.5" />}
              >
                Size Exchange
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setDefectReturnInitialItem(null);
                  setIsDefectReturnModalOpen(true);
                }}
                leftIcon={<ShieldAlert className="h-3.5 w-3.5" />}
                className="!border-[#141413]/30 !bg-white !text-[#141413] hover:!bg-[#F4F1EA] hover:!text-[#141413] hover:!border-[#141413] active:!bg-[#E8E5DF] focus-visible:!ring-2 focus-visible:!ring-[#141413] disabled:!opacity-50 transition-colors duration-200"
              >
                Return
              </Button>
            </>
          )}
          {returnEligibility.expired && !isOrderLockedAfterReturn && (
            <span role="status" className="w-full text-xs text-[#706E6B] sm:w-auto">Return and Exchange period has expired.</span>
          )}
        </div>
      </div>

      {/* Customer Order Tabs */}
      {isOrderLockedAfterReturn && (
        <div className="border border-[#E8E5DF] bg-[#F9F8F6] px-4 py-3 text-xs text-[#4A4946]" role="status">
          This order is read-only because a return and its refund have been completed. You can still view the order, payment, and return history.
        </div>
      )}

      <div
        role="tablist"
        aria-label="Order views"
        className="flex items-center gap-2 border-b border-[#E8E5DF]"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'details'}
          onClick={() => setActiveTab('details')}
          className={`px-4 py-2.5 text-xs font-medium uppercase tracking-wider border-b-2 transition-colors cursor-pointer ${activeTab === 'details'
            ? 'border-[#141413] text-[#141413]'
            : 'border-transparent text-[#706E6B] hover:text-[#141413]'
            }`}
        >
          Order Details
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
          <span>Returns &amp; Exchanges</span>
          {orderRequests.length > 0 && (
            <span className="px-1.5 py-0.5 text-[10px] bg-[#F4F1EA] text-[#141413] border border-[#E8E5DF]">
              {orderRequests.length}
            </span>
          )}
        </button>
      </div>

      {activeTab === 'details' && (
        <>
          {/* Post-Dispatch Non-Cancellable & Size-Exchange-Only Notice */}
          {['SHIPPED', 'OUT_FOR_DELIVERY'].includes(order.orderStatus) && (
            <div className="border border-[#E8E5DF] bg-[#F4F1EA]/70 px-4 py-3 text-xs text-[#141413]">
              <strong>Notice:</strong> This order has already been dispatched and cannot be cancelled.
            </div>
          )}

          {/* Status Badges Header Card */}
          <div className="border border-[#E8E5DF] bg-[#FBFBF9] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-xs font-medium text-[#706E6B]">Fulfillment:</span>
              <OrderStatusBadge status={order.orderStatus} type="order" />
              <span className="text-xs font-medium text-[#706E6B]">Payment:</span>
              <OrderStatusBadge status={order.paymentStatus} type="payment" />
              {order.refundStatus !== 'NONE' && (
                <>
                  <span className="text-xs font-medium text-[#706E6B]">Refund:</span>
                  <OrderStatusBadge status={order.refundStatus} type="refund" />
                </>
              )}
            </div>

            <div className="text-xs text-[#706E6B]">
              Total: <span className="font-sans text-sm font-semibold tabular-nums text-[#141413]">{formatINR(order.estimatedTotal)}</span>
            </div>
          </div>

          {/* Prominent Cancellation Notice & Stored Notifications */}
          {order.orderStatus === 'CANCELLED' && (
            <div className="border border-[#FECACA] bg-[#FEF2F2] p-5 space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#B91C1C]">
                <XCircle className="h-4 w-4" />
                <span>Order Cancelled Notice</span>
              </div>
              {order.cancellationReason && (
                <p className="text-xs text-[#141413]">
                  <strong>Cancellation Reason:</strong> {order.cancellationReason}
                </p>
              )}
              {order.refundStatus !== 'NONE' && (
                <p className="text-xs text-[#7F1D1D]">
                  <strong>Refund Status:</strong> {order.refundStatus.replace(/_/g, ' ')}
                  {order.refundAmount > 0 ? ` — ${formatINR(order.refundAmount)}` : ''}
                  {order.razorpayRefundId ? ` (Ref: ${order.razorpayRefundId})` : ''}
                </p>
              )}
            </div>
          )}

          {notifications.length > 0 && (
            <div className="border border-[#E8E5DF] bg-[#FBFBF9] p-4 space-y-2">
              <p className="text-[10px] uppercase tracking-[0.18em] text-[#9E8975] font-semibold">
                Account Notifications
              </p>
              <div className="space-y-2">
                {notifications.slice(0, 3).map((notif) => (
                  <div key={notif.id} className="text-xs bg-white border border-[#E8E5DF] p-3 flex items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-[#141413]">{notif.title}</p>
                      <p className="text-[#706E6B] mt-0.5">{notif.message}</p>
                    </div>
                    <span className="text-[10px] text-[#9E8975] shrink-0">
                      {formatDate(notif.createdAt)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Live Tracking & Timeline Section */}
          <OrderTimeline order={order} statusHistory={statusHistory} />

          {/* Refund Tracking Section (if refund active) */}
          {order.refundStatus !== 'NONE' && (
            <RefundTracker
              status={order.refundStatus}
              amount={order.refundAmount}
              notes={order.refundNotes}
            />
          )}

          {/* Customer Requests History (cancellations, returns, exchanges) */}
          {orderRequests.length > 0 && (
            <div className="border border-[#E8E5DF] bg-white p-5 sm:p-6 space-y-4">
              <div className="border-b border-[#E8E5DF] pb-3">
                <span className="text-[10px] uppercase tracking-[0.18em] text-[#9E8975] font-medium">
                  Client Service Ledger
                </span>
                <h3 className="font-serif text-lg text-[#141413]">
                  Active Requests & Claims ({orderRequests.length})
                </h3>
              </div>

              <div className="divide-y divide-[#E8E5DF]">
                {orderRequests.map((req) => (
                  <div key={req.id} className="py-3.5 first:pt-0 last:pb-0 space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-medium text-[#141413] uppercase tracking-wider">
                          {req.requestType} Request
                        </span>
                        <OrderStatusBadge status={req.status} type="request" />
                      </div>
                      <span className="text-[10px] text-[#9E8975] font-mono">
                        {formatDate(req.createdAt)}
                      </span>
                    </div>

                    <div className="text-xs text-[#706E6B] space-y-1">
                      <p>
                        <strong className="text-[#141413] font-medium">Reason: </strong>
                        {req.reason}
                      </p>
                      {req.requestedExchangeSize && (
                        <p>
                          <strong className="text-[#141413] font-medium">Requested Size: </strong>
                          Size {req.requestedExchangeSize}
                        </p>
                      )}
                      {req.customerNotes && (
                        <p>
                          <strong className="text-[#141413] font-medium">Notes: </strong>
                          {req.customerNotes}
                        </p>
                      )}
                      {req.adminNotes && (
                        <div className="p-2.5 bg-[#F4F1EA] border border-[#E8E5DF] mt-1 text-[#141413]">
                          <span className="font-medium">Elavin Review: </span>
                          {req.adminNotes}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Ordered Garments Table */}
          <div className="border border-[#E8E5DF] bg-white overflow-hidden">
            <div className="border-b border-[#E8E5DF] bg-[#FBFBF9] px-5 py-4 flex items-center justify-between">
              <h2 className="text-xs font-medium tracking-[0.18em] uppercase text-[#141413] flex items-center gap-2">
                <Package className="h-4 w-4 text-[#9E8975]" />
                <span>Garments in Shipment ({order.items.length})</span>
              </h2>
              <span className="text-xs text-[#262626]">
                <b>{order.items.reduce((s, i) => s + i.quantity, 0)}</b> Units
              </span>
            </div>

            <div className="divide-y divide-[#E8E5DF]">
              {order.items.map((item, idx) => (
                <div
                  key={`${item.sku}-${idx}`}
                  className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-4 flex-1 min-w-0">
                    <div className="relative h-24 w-20 shrink-0 bg-[#F4F1EA] overflow-hidden border border-[#E8E5DF]">
                      <Image
                        src={item.image}
                        alt={item.name}
                        fill
                        className="object-contain object-center p-0.5"
                        sizes="80px"
                      />
                    </div>
                    <div className="space-y-1 flex-1 min-w-0">
                      <h3 className="text-sm font-medium text-[#141413] leading-snug">
                        {item.name}
                      </h3>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#706E6B]">
                        <span>Size: <strong className="text-[#141413] font-medium">{item.selectedSize}</strong></span>
                        <span>·</span>
                        <span>Color: <strong className="text-[#141413] font-medium">{item.selectedColor}</strong></span>
                        <span>·</span>
                        <span>Qty: <strong className="text-[#141413] font-medium">{item.quantity}</strong></span>
                      </div>
                      <p className="text-[11px] font-mono text-[#9E8975] pt-0.5">
                        SKU: {item.sku}
                      </p>
                    </div>
                  </div>

                  <div className="text-left sm:text-right shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-[#E8E5DF]">
                    <p className="text-sm font-sans font-semibold tabular-nums text-[#141413]">
                      {formatINR(item.lineTotal)}
                    </p>
                    <p className="text-xs font-sans tabular-nums text-[#9E8975]">
                      {formatINR(item.price)} each
                    </p>
                    {item.gstAmount ? (
                      <p className="text-[10px] text-[#9E8975] mt-0.5">
                        GST ({Math.round((item.gstRate || 0.12) * 100)}%): <span className="font-sans tabular-nums">{formatINR(item.gstAmount)}</span>
                      </p>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Two Column Grid: Address & Price Breakdown */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Delivery Address */}
            <div className="border border-[#E8E5DF] bg-white p-5 sm:p-6 space-y-3">
              <div className="flex items-center gap-2 border-b border-[#E8E5DF] pb-3 text-xs font-semibold uppercase tracking-wider text-[#141413]">
                <MapPin className="h-4 w-4 text-[#9E8975]" />
                <span>Delivery Destination</span>
              </div>

              <div className="text-xs text-[#706E6B] space-y-1.5 pt-1">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-sm text-[#141413]">
                    {order.deliveryAddress.name || 'Valued Client'}
                  </span>
                  {order.deliveryAddress.addressType && (
                    <span className="px-1.5 py-0.5 text-[10px] uppercase tracking-wider border border-[#E8E5DF] text-[#9E8975]">
                      {order.deliveryAddress.addressType}
                    </span>
                  )}
                </div>
                <p className="leading-relaxed text-[#141413]">
                  {order.deliveryAddress.addressLine1}
                  {order.deliveryAddress.addressLine2 ? `, ${order.deliveryAddress.addressLine2}` : ''}
                </p>
                {order.deliveryAddress.landmark && (
                  <p className="text-[11px] text-[#9E8975]">
                    Landmark: {order.deliveryAddress.landmark}
                  </p>
                )}
                <p>
                  {[order.deliveryAddress.city, order.deliveryAddress.state].filter(Boolean).join(', ')}
                  {order.deliveryAddress.pincode ? ` — ${order.deliveryAddress.pincode}` : ''}
                </p>
                <p className="pt-1">
                  <strong className="text-[#141413] font-medium">Contact: </strong>
                  {order.deliveryAddress.phone || 'On file'}
                </p>
              </div>
            </div>

            {/* Price Breakdown */}
            <div className="border border-[#E8E5DF] bg-white p-5 sm:p-6 space-y-3">
              <div className="flex items-center gap-2 border-b border-[#E8E5DF] pb-3 text-xs font-semibold uppercase tracking-wider text-[#141413]">
                <CreditCard className="h-4 w-4 text-[#9E8975]" />
                <span>Price & Invoice Summary</span>
              </div>

              <div className="space-y-2 text-xs pt-1">
                <div className="flex justify-between">
                  <span className="text-[#706E6B]">Original Product Subtotal (Incl. GST)</span>
                  <span className="font-sans font-medium tabular-nums text-[#141413]">
                    {formatINR(order.items.reduce((sum, item) => sum + item.lineTotal, 0))}
                  </span>
                </div>
                <div className="flex justify-between text-[#9E8975]">
                  <span>Included GST (informational; not added again)</span>
                  <span className="font-sans tabular-nums">{formatINR(order.taxAmount)}</span>
                </div>
                {order.discountAmount && order.discountAmount > 0 ? (
                  <div className="flex justify-between text-[#047857]">
                    <span>Coupon Discount{order.couponCode ? ` (${order.couponCode})` : ''}</span>
                    <span className="font-sans tabular-nums">-{formatINR(order.discountAmount)}</span>
                  </div>
                ) : null}
                <div className="flex justify-between">
                  <span className="text-[#706E6B]">Shipping &amp; Packaging</span>
                  <span className="text-[#047857] font-medium uppercase tracking-wider text-[11px]">
                    {order.shippingFee === 0 ? 'Complimentary' : formatINR(order.shippingFee)}
                  </span>
                </div>

                <div className="border-t border-[#E8E5DF] pt-3 flex justify-between items-center text-sm">
                  <span className="font-medium text-[#141413]">Total Paid (Incl. GST)</span>
                  <span className="font-sans text-xl font-bold tabular-nums text-[#141413]">
                    {formatINR(order.estimatedTotal)}
                  </span>
                </div>

                {order.razorpayPaymentId && (
                  <div className="pt-2 text-[11px] text-[#706E6B] border-t border-[#E8E5DF]/70">
                    <span>Payment Reference: </span>
                    <code className="font-mono text-[#141413]">{order.razorpayPaymentId}</code>
                  </div>
                )}
              </div>
            </div>
          </div>
        </>
      )}

      {/* Action Modals */}
      {isCancelModalOpen && (
        <CancellationModal
          orderId={order.id}
          isOpen={isCancelModalOpen}
          onClose={() => setIsCancelModalOpen(false)}
          onSuccess={() => syncData()}
        />
      )}

      {isExchangeModalOpen && (
        <ExchangeModal
          order={order}
          isOpen={isExchangeModalOpen}
          onClose={() => setIsExchangeModalOpen(false)}
          onSuccess={() => syncData()}
        />
      )}

      {isDefectReturnModalOpen && (
        <ReturnModal
          order={order}
          initialItem={defectReturnInitialItem}
          isOpen={isDefectReturnModalOpen}
          onClose={() => setIsDefectReturnModalOpen(false)}
          onSuccess={() => {
            syncData();
            setActiveTab('requests');
          }}
        />
      )}

      {/* Returns & Exchanges Tab Panel */}
      {activeTab === 'requests' && (
        <div className="space-y-6">
          {/* Policy & Eligibility Banner — hidden completely when all items are returned & refunded */}
          {!isOrderLockedAfterReturn && (
            <div className="border border-[#E8E5DF] bg-[#FBFBF9] p-5 space-y-3">
              <h2 className="font-serif text-lg text-[#141413]">
                Post-Purchase Eligibility &amp; Policy
              </h2>
              <p className="text-xs text-[#52504D] leading-relaxed">
                Defect-related returns are accepted only for products received in defective or damaged
                condition. A complete unboxing video is mandatory for verification. After submitting
                your return request, please send the complete unboxing video to our official WhatsApp
                support number. Our team will verify the evidence and, if approved, process the refund.
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                {isCancellable && !hasPendingCancellation && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setIsCancelModalOpen(true)}
                    className="text-[#991B1B] border-[#FECACA]"
                  >
                    Request Cancellation
                  </Button>
                )}
                {order.orderStatus === 'DELIVERED' && returnEligibility.eligible && (
                  <>
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => {
                        setDefectReturnInitialItem(null);
                        setIsDefectReturnModalOpen(true);
                      }}
                      leftIcon={<ShieldAlert className="h-3.5 w-3.5" />}
                    >
                      Return
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setIsExchangeModalOpen(true)}
                      leftIcon={<Scissors className="h-3.5 w-3.5" />}
                    >
                      Size Exchange
                    </Button>
                  </>
                )}
              </div>
            </div>
          )}

          {/* Existing & Historical Requests */}
          <div className="border border-[#E8E5DF] bg-white p-5 sm:p-6 space-y-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#141413] border-b border-[#E8E5DF] pb-3">
              Your Requests ({orderRequests.length})
            </h3>
            {orderRequests.length === 0 ? (
              <p className="text-xs text-[#706E6B] py-4">
                No cancellation, defect return, or size exchange requests have been submitted for
                this order.
              </p>
            ) : (
              <div className="space-y-4">
                {orderRequests.map((req) => {
                  const orderRef = `ORD-${order.id.slice(0, 8).toUpperCase()}`;
                  const itemName = req.items[0]?.name || 'Order Item';
                  const whatsappUrl =
                    req.requestType === 'RETURN'
                      ? buildDefectReturnWhatsappUrl({
                        whatsappNumber: whatsappSupportNumber,
                        orderNumber: orderRef,
                        requestNumber: req.requestNumber,
                        productName: itemName,
                      })
                      : null;

                  return (
                    <div
                      key={req.id}
                      className="border border-[#E8E5DF] bg-[#FBFBF9] p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-semibold text-[#141413]">
                            {req.requestNumber}
                          </span>
                          <span className="px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider border border-[#E8E5DF] bg-white text-[#9E8975]">
                            {req.requestType === 'RETURN'
                              ? 'Defect Return'
                              : req.requestType === 'EXCHANGE'
                                ? 'Size Exchange'
                                : 'Cancellation'}
                          </span>
                        </div>
                        <span className="px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider border border-[#E8E5DF] bg-white text-[#141413]">
                          {req.status.replace(/_/g, ' ')}
                        </span>
                      </div>

                      <div className="text-xs text-[#52504D] space-y-1">
                        <p>
                          <strong className="text-[#141413]">Item:</strong> {itemName}
                          {req.requestedExchangeSize
                            ? ` → Requested Size: ${req.requestedExchangeSize}`
                            : ''}
                        </p>
                        <p>
                          <strong className="text-[#141413]">Reason:</strong> {req.reason}
                        </p>
                        <p className="text-[11px] text-[#706E6B]">
                          Submitted on {formatDate(req.createdAt)}
                        </p>
                      </div>

                      {req.requestType === 'RETURN' && (
                        <div className="border border-[#E8E5DF] bg-white p-3 space-y-2 text-xs">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[#706E6B]">Unboxing Video Proof:</span>
                            <span className="font-medium text-[#141413]">
                              {req.videoVerificationStatus || 'PENDING'}
                            </span>
                          </div>
                          {['AWAITING_VIDEO', 'SUBMITTED', 'PENDING'].includes(req.status) && (
                            <>
                              <p className="text-[11px] text-[#706E6B] leading-relaxed">
                                Send your complete unboxing video via WhatsApp quoting{' '}
                                <strong className="font-mono text-[#141413]">{orderRef}</strong> and{' '}
                                <strong className="font-mono text-[#141413]">
                                  {req.requestNumber}
                                </strong>
                                .
                              </p>
                              {whatsappUrl && isValidWhatsappNumber(whatsappSupportNumber) ? (
                                <a
                                  href={whatsappUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-2 bg-[#141413] px-3.5 py-2 text-[11px] font-medium uppercase tracking-wider text-white hover:bg-[#2a2a28]"
                                >
                                  <MessageCircle className="h-3.5 w-3.5" />
                                  <span>Send Video on WhatsApp</span>
                                  <ExternalLink className="h-3 w-3" />
                                </a>
                              ) : (
                                <p className="text-[11px] text-[#92400E]">
                                  WhatsApp support contact is not configured yet. Please reach out
                                  via <Link href="/contact" className="underline">Contact Support</Link>.
                                </p>
                              )}
                            </>
                          )}
                        </div>
                      )}

                      {req.replacementTrackingNumber && (
                        <p className="text-xs text-[#047857]">
                          <strong>Replacement Dispatched:</strong>{' '}
                          {req.replacementCourier || 'Courier'} —{' '}
                          <span className="font-mono">{req.replacementTrackingNumber}</span>
                        </p>
                      )}

                      {(req.adminVideoNotes || req.adminNotes) && (
                        <div className="border-t border-[#E8E5DF] pt-2 text-xs text-[#52504D]">
                          <strong className="text-[#141413]">Team Update:</strong>{' '}
                          {req.adminVideoNotes || req.adminNotes}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Refund Progress Section */}
          {refundTransactions.length > 0 && (
            <div className="border border-[#E8E5DF] bg-white p-5 sm:p-6 space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#141413] border-b border-[#E8E5DF] pb-3">
                Refund Progress
              </h3>
              <div className="space-y-3">
                {refundTransactions.map((rf) => (
                  <div
                    key={rf.id}
                    className="flex flex-wrap items-center justify-between gap-2 border border-[#E8E5DF] bg-[#FBFBF9] p-3 text-xs"
                  >
                    <div>
                      <p className="font-medium text-[#141413]">
                        {formatINR(rf.amount)} — {rf.status}
                      </p>
                      {rf.razorpayRefundId && (
                        <p className="text-[11px] font-mono text-[#706E6B]">
                          Ref: {rf.razorpayRefundId}
                        </p>
                      )}
                      <p className="text-[11px] font-mono text-[#706E6B]">
                        Amount will be credited to customer&apos;s bank account within 5-7 working days after the refund has processed
                      </p>
                      {rf.failureReason && (
                        <p className="text-[11px] text-[#DC2626] mt-0.5">{rf.failureReason}</p>
                      )}
                    </div>
                    <span className="text-[11px] text-[#706E6B]">
                      Initiated {formatDate(rf.initiatedAt)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
