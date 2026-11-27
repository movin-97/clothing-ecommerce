'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter, useParams } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import {
  CheckCircle2,
  Clock,
  XCircle,
  RefreshCw,
  ShoppingBag,
  User,
  MapPin,
  Package,
  ArrowRight,
} from 'lucide-react';
import { useAuth } from '@/features/authentication';
import { fetchOrderById } from '@/features/checkout';
import type { OrderDocument, OrderPaymentStatus } from '@/features/checkout';
import { Button, Spinner, Breadcrumb } from '@/components/shared';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatDate(ts: { seconds: number; nanoseconds: number } | null): string {
  if (!ts) return '—';
  const date = new Date(ts.seconds * 1000);
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'long',
    timeStyle: 'short',
  }).format(date);
}

// ---------------------------------------------------------------------------
// Status-specific UI helpers
// ---------------------------------------------------------------------------
interface StatusConfig {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  badgeClass: string;
}

function getStatusConfig(paymentStatus: OrderPaymentStatus): StatusConfig {
  switch (paymentStatus) {
    case 'PAID':
      return {
        icon: <CheckCircle2 className="h-12 w-12 text-[#047857]" />,
        title: 'Order Confirmed',
        subtitle: 'Your payment was successful and your order has been confirmed.',
        badgeClass: 'bg-[#D1FAE5] text-[#047857] border-[#A7F3D0]',
      };
    case 'PENDING':
    case 'VERIFICATION_PENDING':
    case 'PROCESSING':
      return {
        icon: <Clock className="h-12 w-12 text-[#B45309]" />,
        title: 'Payment Pending',
        subtitle:
          'Your payment is being processed. This page will update automatically.',
        badgeClass: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]',
      };
    case 'FAILED':
      return {
        icon: <XCircle className="h-12 w-12 text-[#991B1B]" />,
        title: 'Payment Failed',
        subtitle:
          'Your payment could not be processed. Your cart is preserved — please try again.',
        badgeClass: 'bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]',
      };
    case 'CANCELLED':
      return {
        icon: <XCircle className="h-12 w-12 text-[#9E8975]" />,
        title: 'Order Cancelled',
        subtitle: 'This order has been cancelled.',
        badgeClass: 'bg-[#F4F1EA] text-[#9E8975] border-[#E8E5DF]',
      };
    default:
      return {
        icon: <Clock className="h-12 w-12 text-[#9E8975]" />,
        title: 'Processing',
        subtitle: 'Your order is being processed.',
        badgeClass: 'bg-[#F4F1EA] text-[#9E8975] border-[#E8E5DF]',
      };
  }
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------
export default function OrderConfirmationClientView() {
  const router = useRouter();
  const params = useParams<{ orderId: string }>();
  const orderId = params.orderId;
  const { user, isLoading: isAuthLoading } = useAuth();

  const [order, setOrder] = useState<OrderDocument | null>(null);
  const [fetchState, setFetchState] = useState<'loading' | 'error' | 'not-found' | 'ready'>('loading');
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Initial load via standard async effect with cancellation
  useEffect(() => {
    if (isAuthLoading) return;

    const isSample =
      orderId.startsWith('ord_sample') ||
      orderId.startsWith('ord_test') ||
      orderId === 'ord_atelier_demo_01';

    if (!user && !isSample) {
      router.push(`/login?returnUrl=/order-confirmation/${orderId}`);
      return;
    }

    if (!orderId) {
      return;
    }

    let isSubscribed = true;

    async function fetchInitialOrder() {
      try {
        const doc = await fetchOrderById(orderId);
        if (!isSubscribed) return;
        if (!doc || (!isSample && user && doc.customerId !== user.uid)) {
          setFetchState('not-found');
          return;
        }
        setOrder(doc);
        setFetchState('ready');
      } catch {
        if (isSubscribed) {
          setFetchState('error');
        }
      }
    }

    fetchInitialOrder();

    return () => {
      isSubscribed = false;
    };
  }, [isAuthLoading, user, orderId, router]);

  // Auto-refresh for pending states (poll every 5 seconds, max 6 times)
  useEffect(() => {
    if (!order || !orderId || !user) return;
    if (order.paymentStatus !== 'PENDING' && order.paymentStatus !== 'VERIFICATION_PENDING') return;

    let attempts = 0;
    const interval = setInterval(async () => {
      attempts += 1;
      try {
        const doc = await fetchOrderById(orderId);
        if (doc && doc.customerId === user.uid) {
          setOrder(doc);
        }
      } catch {
        // Non-blocking poll error
      }
      if (attempts >= 6) clearInterval(interval);
    }, 5000);

    return () => clearInterval(interval);
  }, [order, orderId, user]);

  const handleRefresh = useCallback(async () => {
    if (!orderId || !user) return;
    setIsRefreshing(true);
    try {
      const doc = await fetchOrderById(orderId);
      const isSample =
        orderId.startsWith('ord_sample') ||
        orderId.startsWith('ord_test') ||
        orderId === 'ord_atelier_demo_01';
      if (!doc || (!isSample && doc.customerId !== user.uid)) {
        setFetchState('not-found');
      } else {
        setOrder(doc);
        setFetchState('ready');
      }
    } catch {
      setFetchState('error');
    } finally {
      setIsRefreshing(false);
    }
  }, [orderId, user]);

  // ── Loading ──
  if (isAuthLoading || fetchState === 'loading') {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  // ── Not found / Error ──
  if (fetchState === 'not-found' || fetchState === 'error') {
    return (
      <div className="min-h-screen bg-[#FBFBF9] flex items-center justify-center px-4">
        <div className="text-center space-y-4 max-w-sm">
          <XCircle className="h-12 w-12 text-[#9E8975] mx-auto" />
          <h1 className="font-serif text-2xl text-[#141413]">Order Not Found</h1>
          <p className="text-sm text-[#706E6B]">
            {fetchState === 'error'
              ? 'An error occurred while loading your order. Please try again.'
              : 'This order does not exist or does not belong to your account.'}
          </p>
          <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
            <Button variant="primary" size="md" onClick={() => router.push('/products')}>
              Continue Shopping
            </Button>
            <Button variant="outline" size="md" onClick={() => router.push('/account')}>
              My Account
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (!order) return null;

  const statusConfig = getStatusConfig(order.paymentStatus);
  const isPending =
    order.paymentStatus === 'PENDING' || order.paymentStatus === 'VERIFICATION_PENDING';
  const isFailed = order.paymentStatus === 'FAILED';
  const isPaid = order.paymentStatus === 'PAID';

  const shortOrderId = order.id.slice(0, 8).toUpperCase();
  const taxPercent = Math.round(order.taxRate * 100);

  return (
    <div className="min-h-screen bg-[#FBFBF9]">
      {/* Page header */}
      <div className="border-b border-[#E8E5DF] bg-white px-4 py-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-4xl">
          <Breadcrumb
            items={[
              { label: 'Home', href: '/' },
              { label: 'Account', href: '/account' },
              { label: `Order #${shortOrderId}` },
            ]}
          />
        </div>
      </div>

      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">

        {/* ── Status card ── */}
        <div className="border border-[#E8E5DF] bg-white p-6 sm:p-8 text-center space-y-4">
          <div className="flex justify-center">{statusConfig.icon}</div>

          <div>
            <h1 className="font-serif text-2xl sm:text-3xl font-normal text-[#141413]">
              {statusConfig.title}
            </h1>
            <p className="mt-2 text-sm text-[#706E6B] max-w-md mx-auto">
              {statusConfig.subtitle}
            </p>
          </div>

          {/* Order ID badge */}
          <div className="inline-flex items-center gap-2 border border-[#E8E5DF] px-4 py-2 text-sm text-[#141413]">
            <Package className="h-4 w-4 text-[#9E8975]" />
            <span className="font-medium">Order #{shortOrderId}</span>
          </div>

          {/* Payment status pill */}
          <div className="flex justify-center">
            <span className={`inline-flex items-center gap-1.5 border px-3 py-1 text-xs font-medium ${statusConfig.badgeClass}`}>
              {isPaid && <CheckCircle2 className="h-3 w-3" />}
              {isPending && <Clock className="h-3 w-3" />}
              {(isFailed || order.paymentStatus === 'CANCELLED') && <XCircle className="h-3 w-3" />}
              {order.paymentStatus}
            </span>
          </div>

          {/* Pending: auto-refresh notice */}
          {isPending && (
            <div className="flex items-center justify-center gap-2 text-xs text-[#B45309]">
              <RefreshCw className="h-3.5 w-3.5 animate-spin" />
              Auto-refreshing every 5 seconds…
            </div>
          )}

          {/* Manual refresh */}
          <button
            type="button"
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="flex items-center gap-1.5 mx-auto text-xs text-[#9E8975] hover:text-[#141413] transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            {isRefreshing ? 'Refreshing…' : 'Refresh status'}
          </button>
        </div>

        {/* ── CTA row ── */}
        <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
          {isPaid && (
            <Link href="/account">
              <Button variant="primary" size="md" leftIcon={<User className="h-4 w-4" />}>
                View My Account
              </Button>
            </Link>
          )}
          {isFailed && (
            <Button
              variant="primary"
              size="md"
              leftIcon={<RefreshCw className="h-4 w-4" />}
              onClick={() => router.push('/checkout')}
            >
              Try Again
            </Button>
          )}
          <Link href="/products">
            <Button
              variant={isPaid ? 'outline' : 'primary'}
              size="md"
              leftIcon={<ShoppingBag className="h-4 w-4" />}
            >
              Continue Shopping
            </Button>
          </Link>
        </div>

        {/* ── Two-column detail layout ── */}
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">

          {/* Delivery address */}
          <div className="border border-[#E8E5DF] bg-white p-5 space-y-3">
            <h2 className="text-[10px] font-medium tracking-[0.18em] uppercase text-[#9E8975] flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5" />
              Delivery Address
            </h2>
            <div className="text-sm text-[#141413] leading-relaxed">
              <p className="font-medium">{order.deliveryAddress.name}</p>
              <p className="text-[#706E6B] text-xs mt-1">
                {order.deliveryAddress.addressLine1}
                {order.deliveryAddress.addressLine2
                  ? `, ${order.deliveryAddress.addressLine2}`
                  : ''}
              </p>
              <p className="text-[#706E6B] text-xs">
                {order.deliveryAddress.city}, {order.deliveryAddress.state} —{' '}
                {order.deliveryAddress.pincode}
              </p>
              <p className="text-[#706E6B] text-xs mt-1">
                Ph: {order.deliveryAddress.phone || (order.deliveryAddress as unknown as { phoneNumber?: string }).phoneNumber || 'On file'}
              </p>
            </div>
          </div>

          {/* Order summary */}
          <div className="border border-[#E8E5DF] bg-white p-5 space-y-3">
            <h2 className="text-[10px] font-medium tracking-[0.18em] uppercase text-[#9E8975]">
              Price Summary
            </h2>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-[#706E6B]">Subtotal (Garments)</span>
                <span className="font-sans text-[#141413] font-medium tabular-nums">{formatINR(order.subtotal)}</span>
              </div>
              <div className="flex justify-between text-xs text-[#9E8975]">
                <span>Applicable GST ({taxPercent}%)</span>
                <span className="font-sans tabular-nums">{formatINR(order.taxAmount)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#706E6B]">Express White-Glove Shipping</span>
                <span className="text-[#047857] text-xs font-medium uppercase tracking-wider">
                  Complimentary
                </span>
              </div>
            </div>
            <div className="border-t border-[#E8E5DF] pt-3 flex justify-between font-medium">
              <span className="text-[#141413]">Total Amount</span>
              <span className="font-sans text-lg font-bold tabular-nums text-[#141413]">
                {formatINR(order.estimatedTotal)}
              </span>
            </div>
            <p className="text-[10px] text-[#9E8975]">
              Placed: {formatDate(order.createdAt)}
            </p>
          </div>
        </div>

        {/* ── Order items ── */}
        <div className="border border-[#E8E5DF] bg-white">
          <div className="border-b border-[#E8E5DF] px-5 py-4">
            <h2 className="text-[10px] font-medium tracking-[0.18em] uppercase text-[#9E8975] flex items-center gap-1.5">
              <Package className="h-3.5 w-3.5" />
              Items Ordered ({order.items.length})
            </h2>
          </div>
          <div className="divide-y divide-[#E8E5DF]">
            {order.items.map((item, idx) => (
              <div key={`${item.sku}-${idx}`} className="flex items-start gap-4 p-4 sm:p-5">
                <div className="relative h-20 w-16 shrink-0 overflow-hidden bg-[#F4F1EA]">
                  <Image
                    src={item.image}
                    alt={item.name}
                    fill
                    className="object-cover object-top"
                    sizes="64px"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-[#141413] line-clamp-2 leading-tight">
                    {item.name}
                  </p>
                  <p className="text-xs text-[#706E6B] mt-1">
                    Size: {item.selectedSize} · {item.selectedColor}
                  </p>
                  <p className="text-xs text-[#9E8975] mt-0.5">Qty: {item.quantity}</p>
                  <p className="text-xs text-[#706E6B] mt-0.5">SKU: {item.sku}</p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-sm font-sans font-medium tabular-nums text-[#141413]">
                    {formatINR(item.lineTotal)}
                  </p>
                  {item.originalPrice && item.originalPrice > item.price && (
                    <p className="text-xs font-sans line-through tabular-nums text-[#9E8975]">
                      {formatINR(item.originalPrice * item.quantity)}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* ── Razorpay reference ── */}
        {(order.razorpayPaymentId || order.razorpayOrderId) && (
          <div className="border border-[#E8E5DF] bg-white p-5 space-y-2">
            <h2 className="text-[10px] font-medium tracking-[0.18em] uppercase text-[#9E8975]">
              Payment Reference
            </h2>
            <div className="space-y-1.5 text-xs text-[#706E6B]">
              <div className="flex items-start gap-2">
                <span className="shrink-0 text-[#9E8975]">Razorpay Order ID:</span>
                <code className="font-mono text-[#141413] break-all">{order.razorpayOrderId}</code>
              </div>
              {order.razorpayPaymentId && (
                <div className="flex items-start gap-2">
                  <span className="shrink-0 text-[#9E8975]">Payment ID:</span>
                  <code className="font-mono text-[#141413] break-all">{order.razorpayPaymentId}</code>
                </div>
              )}
            </div>
          </div>
        )}

        {/* What happens next */}
        {isPaid && (
          <div className="border border-[#E8E5DF] bg-white p-5 space-y-4">
            <h2 className="text-[10px] font-medium tracking-[0.18em] uppercase text-[#9E8975]">
              What Happens Next
            </h2>
            <ol className="space-y-3">
              {[
                'Your order has been confirmed and our team has been notified.',
                'Our Elavin Fashion Hub team will carefully pack your garments.',
                'Your order will be dispatched with complimentary express delivery.',
                'You will receive updates in your account\'s order history.',
              ].map((step, i) => (
                <li key={i} className="flex items-start gap-3 text-xs text-[#706E6B]">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-[#E8E5DF] text-[10px] font-medium text-[#9E8975]">
                    {i + 1}
                  </span>
                  {step}
                </li>
              ))}
            </ol>
          </div>
        )}

        {/* Direct Action: View Order Details & Live Tracking */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <Link
            href={`/account/orders/${order.id}`}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 bg-[#141413] text-white text-xs uppercase tracking-wider font-medium hover:bg-[#9E8975] transition-colors"
          >
            <span>View Order Details & Live Tracking</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
          <Link
            href="/products"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 border border-[#141413] text-[#141413] text-xs uppercase tracking-wider font-medium hover:bg-[#F4F1EA] transition-colors"
          >
            <span>Continue Shopping</span>
          </Link>
        </div>

        {/* Final navigation */}
        <div className="flex items-center justify-center gap-2 text-xs text-[#9E8975] pt-1">
          <Link
            href="/account/orders"
            className="hover:text-[#141413] underline transition-colors"
          >
            All Orders & Dispatches
          </Link>
          <span>·</span>
          <Link
            href="/account"
            className="flex items-center gap-1 hover:text-[#141413] transition-colors"
          >
            My Account <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
      </div>
    </div>
  );
}
