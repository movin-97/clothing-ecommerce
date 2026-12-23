'use client';

import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { navigateWithProgress } from '@/lib/navigation-progress';
import Image from 'next/image';
import {
  MapPin,
  Plus,
  ChevronRight,
  ShoppingBag,
  Shield,
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
  Tag,
  X,
} from 'lucide-react';
import { useAuth } from '@/features/authentication';
import { useCart } from '@/features/cart/context/CartContext';
import { useBusinessSettings } from '@/features/store-settings';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import {
  calculateShippingEstimate,
  type ShippingQuoteResult,
} from '@/lib/shipping/india-shipping';
import {
  computeClientOrderTotals,
  createRazorpayOrder,
  verifyRazorpayPayment,
} from '@/features/checkout';
import {
  GuestAddressForm,
  type GuestAddressPayload,
} from '@/features/checkout/components/GuestAddressForm';
import type {
  CheckoutFlowState,
  CreateOrderFunctionResult,
  OrderTotals,
} from '@/features/checkout/types';
import type { AddressObject as AddressObjectGlobal } from '@/types';
import { Button, Spinner, toast, Breadcrumb, Badge } from '@/components/shared';

// ---------------------------------------------------------------------------
// Razorpay browser SDK type declaration
// ---------------------------------------------------------------------------
declare global {
  interface Window {
    Razorpay: new (options: RazorpayOptions) => RazorpayInstance;
  }
}

interface RazorpayOptions {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description?: string;
  order_id?: string;
  prefill?: {
    name?: string;
    email?: string;
    contact?: string;
  };
  theme?: { color?: string };
  handler: (response: RazorpayResponse) => void;
  modal?: {
    ondismiss?: () => void;
  };
}

interface RazorpayResponse {
  razorpay_payment_id: string;
  razorpay_order_id?: string;
  razorpay_signature?: string;
}

interface RazorpayInstance {
  open: () => void;
  on: (event: string, handler: (response?: any) => void) => void;
}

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

function generateSessionId(): string {
  return `cs_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`;
}

// ---------------------------------------------------------------------------
// Sub-component: Address selection step
// ---------------------------------------------------------------------------
interface AddressSelectionProps {
  addresses: AddressObjectGlobal[];
  selectedAddress: AddressObjectGlobal | null;
  onSelect: (address: AddressObjectGlobal) => void;
  onAddNew: () => void;
}

function AddressSelection({
  addresses,
  selectedAddress,
  onSelect,
  onAddNew,
}: AddressSelectionProps) {
  if (addresses.length === 0) {
    return (
      <div className="border border-[#E8E5DF] bg-[#FBFBF9] p-6 text-center space-y-4">
        <MapPin className="h-8 w-8 text-[#9E8975] mx-auto" />
        <div>
          <p className="font-serif text-lg text-[#141413]">No Saved Addresses</p>
          <p className="text-xs text-[#706E6B] mt-1">
            Add a delivery address to continue.
          </p>
        </div>
        <Button variant="primary" size="md" leftIcon={<Plus className="h-3.5 w-3.5" />} onClick={onAddNew}>
          Add Delivery Address
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {addresses.map((address) => {
        const isSelected = selectedAddress?.id === address.id;
        return (
          <button
            key={address.id}
            type="button"
            onClick={() => onSelect(address)}
            className={`w-full text-left border p-4 transition-all duration-150 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] ${isSelected
              ? 'border-[#141413] bg-white ring-1 ring-[#141413]/10'
              : 'border-[#E8E5DF] bg-white hover:border-[#141413]/40'
              }`}
          >
            <div className="flex items-start gap-3">
              {/* Radio indicator */}
              <div
                className={`mt-0.5 h-4 w-4 shrink-0 rounded-full border-2 flex items-center justify-center ${isSelected ? 'border-[#141413]' : 'border-[#9E8975]'
                  }`}
              >
                {isSelected && (
                  <div className="h-2 w-2 rounded-full bg-[#141413]" />
                )}
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-medium text-sm text-[#141413]">{address.name}</span>
                  <span className="text-[10px] uppercase tracking-wider text-[#9E8975] border border-[#E8E5DF] px-1.5 py-0.5">
                    {address.addressType}
                  </span>
                  {address.isDefault && (
                    <span className="text-[10px] uppercase tracking-wider text-[#047857] flex items-center gap-1">
                      <CheckCircle2 className="h-3 w-3" /> Default
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#706E6B] mt-1 leading-relaxed">
                  {address.addressLine1}
                  {address.addressLine2 ? `, ${address.addressLine2}` : ''},{' '}
                  {address.city}, {address.state} — {address.pincode}
                </p>
                <p className="text-xs text-[#706E6B] mt-0.5">Ph: {address.phone}</p>
              </div>
            </div>
          </button>
        );
      })}

      <button
        type="button"
        onClick={onAddNew}
        className="w-full border border-dashed border-[#E8E5DF] p-4 flex items-center gap-2 text-sm text-[#9E8975] hover:border-[#141413] hover:text-[#141413] transition-colors"
      >
        <Plus className="h-4 w-4" />
        Add a new address
      </button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Sub-component: Order Review
// ---------------------------------------------------------------------------
function OrderReview() {
  const { items } = useCart();

  return (
    <div className="space-y-3">
      {items.map((item) => (
        <div
          key={item.id}
          className="flex items-start gap-3 border border-[#E8E5DF] bg-white p-3"
        >
          <div className="relative h-20 w-16 shrink-0 overflow-hidden bg-[#F4F1EA]">
            <Image
              src={item.image}
              alt={item.name}
              fill
              className="object-contain object-center p-0.5"
              sizes="64px"
            />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-[#141413] line-clamp-2 leading-tight">
              {item.name}
            </p>
            <p className="text-xs text-[#706E6B] mt-1">
              Size: <span className="border border-[#E8E5DF] bg-[#F4F1EA] px-1.5 py-0.5 text-[10px] font-medium tracking-widest uppercase text-[#141413]">
                {item.selectedSize}
              </span>
            </p>
            <p className="text-xs text-[#706E6B] mt-1">
              Color:  <Badge variant="outline" size="sm">{item.selectedColor && (
                <span className="flex items-center gap-1 text-[11px]">
                  <span
                    className="h-2 w-2 rounded-full border border-black/10"
                    style={{ backgroundColor: item.colorHex || '#141413' }}
                  />
                  <span className="truncate">{item.selectedColor}</span>
                </span>
              )}</Badge>
            </p>
            <p className="text-xs text-[#9E8975] mt-0.5">Qty: <span className="border border-[#E8E5DF] bg-[#F4F1EA] px-1.5 py-0.5 text-[10px] font-medium tracking-widest uppercase text-[#141413]">
              {item.quantity}
            </span></p>
          </div>
          <div className="text-right shrink-0">
            <p className="text-sm font-sans font-medium tabular-nums text-[#141413]">
              {formatINR(item.price * item.quantity)}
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
  );
}

// ---------------------------------------------------------------------------
// Sub-component: Price Summary (GST-Inclusive + Coupon + State-Wise Shipping)
// ---------------------------------------------------------------------------
interface PriceSummaryProps {
  subtotal: number;
  discountAmount: number;
  couponCode: string | null;
  shippingFee: number;
  shippingQuote: ShippingQuoteResult | null;
  freeShippingThreshold: number;
  taxAmount: number;
  estimatedTotal: number;
  onApplyCoupon: (code: string) => Promise<{ success: boolean; message: string }>;
  onRemoveCoupon: () => void;
}

function PriceSummary({
  subtotal,
  discountAmount,
  couponCode,
  shippingFee,
  shippingQuote,
  freeShippingThreshold,
  taxAmount,
  estimatedTotal,
  onApplyCoupon,
  onRemoveCoupon,
}: PriceSummaryProps) {
  const [couponInput, setCouponInput] = useState('');
  const [isApplying, setIsApplying] = useState(false);

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponInput.trim()) return;
    setIsApplying(true);
    await onApplyCoupon(couponInput);
    setCouponInput('');
    setIsApplying(false);
  };

  const qualifiesFree =
    Math.max(0, subtotal - discountAmount) >= (freeShippingThreshold || 1500);

  return (
    <div className="border border-[#E8E5DF] bg-white p-5 space-y-4">
      <h3 className="text-[11px] font-semibold tracking-[0.16em] uppercase text-[#9E8975]">
        Price Summary
      </h3>

      {/* Coupon Field right inside Checkout */}
      <div className="border border-[#E8E5DF] bg-[#FBFBF9] p-3">
        {couponCode ? (
          <div className="flex items-center justify-between text-xs">
            <div className="flex items-center gap-1.5">
              <Tag className="w-3.5 h-3.5 text-[#9E8975]" />
              <span className="font-mono font-bold text-[#141413]">{couponCode}</span>
              <span className="text-emerald-700 font-medium">
                (-{formatINR(discountAmount)})
              </span>
            </div>
            <button
              type="button"
              onClick={onRemoveCoupon}
              className="text-[#706E6B] hover:text-[#141413] p-1 cursor-pointer"
              title="Remove coupon"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <form onSubmit={handleApply} className="flex gap-2">
            <input
              type="text"
              placeholder="Have a coupon code?"
              value={couponInput}
              onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
              className="flex-1 min-w-0 px-2.5 py-1.5 text-xs font-mono uppercase bg-white border border-[#E8E5DF] focus:outline-none focus:border-[#141413]"
            />
            <button
              type="submit"
              disabled={isApplying || !couponInput.trim()}
              className="px-3 py-1.5 bg-[#141413] text-white text-xs font-medium hover:bg-[#2A2927] disabled:opacity-40 cursor-pointer"
            >
              {isApplying ? '...' : 'Apply'}
            </button>
          </form>
        )}
      </div>

      <div className="space-y-2 text-sm">
        <div className="flex items-center justify-between">
          <span className="text-[#55534E]">Subtotal (Incl. GST)</span>
          <span className="font-sans text-[#141413] font-medium tabular-nums">
            {formatINR(subtotal)}
          </span>
        </div>

        {discountAmount > 0 && (
          <div className="flex items-center justify-between text-xs text-emerald-800">
            <span>Coupon Discount ({couponCode})</span>
            <span className="font-sans font-semibold tabular-nums">
              -{formatINR(discountAmount)}
            </span>
          </div>
        )}

        <div className="flex items-center justify-between text-xs">
          <span className="text-[#55534E]">
            Shipping{shippingQuote?.stateName ? ` (${shippingQuote.stateName})` : ''}
          </span>
          {shippingQuote && !shippingQuote.valid ? (
            <span className="text-rose-700 font-medium">Invalid PIN Code</span>
          ) : shippingQuote && !shippingQuote.isServiceable ? (
            <span className="text-rose-700 font-medium">Unserviceable</span>
          ) : qualifiesFree ? (
            <span className="text-[#047857] font-semibold tracking-wider uppercase">
              FREE
            </span>
          ) : shippingQuote ? (
            <span className="font-sans font-medium tabular-nums text-[#141413]">
              {formatINR(shippingFee)}
            </span>
          ) : (
            <span className="text-[#706E6B]">Select address</span>
          )}
        </div>

        <div className="flex items-center justify-between text-xs text-[#706E6B]">
          <span>Included Taxes (GST)</span>
          <span className="font-sans tabular-nums">
            {formatINR(taxAmount)} included
          </span>
        </div>
      </div>

      <div className="border-t border-[#E8E5DF] pt-3 flex items-center justify-between">
        <span className="text-sm font-semibold text-[#141413]">Total Payable</span>
        <span className="font-sans text-xl font-bold tabular-nums text-[#141413]">
          {formatINR(estimatedTotal)}
        </span>
      </div>

      <p className="text-[11px] text-[#706E6B]">
        All prices are inclusive of GST. Free shipping applies on orders of{' '}
        {formatINR(freeShippingThreshold || 1500)} or more after discounts.
      </p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main: CheckoutClientView
// ---------------------------------------------------------------------------
export default function CheckoutClientView() {
  const router = useRouter();
  const { user, customerProfile, isLoading: isAuthLoading, isAnonymous } = useAuth();
  const {
    items,
    appliedCoupon,
    applyCoupon,
    removeCoupon,
    clearPurchasedItems,
    isLoading: isCartLoading,
    isSyncing: isCartSyncing,
  } = useCart();
  const { storeName, freeShippingThreshold, maxShippingCap, returnWindowDays } =
    useBusinessSettings();

  const addresses = useMemo(
    () => customerProfile?.addresses ?? [],
    [customerProfile?.addresses]
  );
  const defaultAddress = useMemo(
    () => addresses.find((a) => a.isDefault) ?? addresses[0] ?? null,
    [addresses]
  );

  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null);
  const [guestAddress, setGuestAddress] = useState<GuestAddressPayload | null>(null);
  const [isStartingGuest, setIsStartingGuest] = useState(false);
  const [guestAuthError, setGuestAuthError] = useState<string | null>(null);
  const [flowState, setFlowState] = useState<CheckoutFlowState>('ready');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [shippingQuote, setShippingQuote] = useState<ShippingQuoteResult | null>(null);
  const [authoritativePricing, setAuthoritativePricing] = useState<{
    key: string;
    totals: OrderTotals;
  } | null>(null);

  // Mutable ref to eliminate stale closure bugs during Razorpay callbacks
  const flowStateRef = useRef<CheckoutFlowState>(flowState);
  useEffect(() => {
    flowStateRef.current = flowState;
  }, [flowState]);

  const selectedAddress = useMemo(() => {
    if (isAnonymous) {
      return guestAddress;
    }
    if (selectedAddressId) {
      return addresses.find((a) => a.id === selectedAddressId) ?? defaultAddress;
    }
    return defaultAddress;
  }, [isAnonymous, guestAddress, addresses, selectedAddressId, defaultAddress]);

  const checkoutSessionIdRef = useRef<string>(
    typeof window !== 'undefined'
      ? sessionStorage.getItem('elavin_active_checkout_session_key') || generateSessionId()
      : generateSessionId()
  );
  const activeCheckoutUuidRef = useRef<string | null>(null);
  const activeRzpOrderIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (typeof window !== 'undefined' && checkoutSessionIdRef.current) {
      sessionStorage.setItem('elavin_active_checkout_session_key', checkoutSessionIdRef.current);
    }
  }, []);

  const rawMerchandiseSubtotal = useMemo(
    () => items.reduce((acc, i) => acc + i.price * i.quantity, 0),
    [items]
  );
  const discountAmount = appliedCoupon?.discountAmount ?? 0;
  const postDiscountSubtotal = Math.max(0, rawMerchandiseSubtotal - discountAmount);
  const pricingKey = JSON.stringify({
    items: items.map((item) => [String(item.productId), item.selectedSize, item.quantity, item.price]),
    coupon: [appliedCoupon?.code ?? null, discountAmount],
    pincode: selectedAddress?.pincode ?? null,
  });
  const totalQty = useMemo(
    () => items.reduce((acc, i) => acc + i.quantity, 0),
    [items]
  );

  // Fetch authoritative state-wise shipping fee for selected delivery pincode
  useEffect(() => {
    let isMounted = true;
    const pin = selectedAddress?.pincode?.trim() || '';
    if (!pin) {
      queueMicrotask(() => {
        if (isMounted) setShippingQuote(null);
      });
      return () => {
        isMounted = false;
      };
    }

    const weightGrams = Math.max(500, totalQty * 500);
    const supabase = getSupabaseBrowserClient();
    if (supabase) {
      supabase
        .rpc('calculate_shipping_quote', {
          p_pincode: pin,
          p_merchandise_subtotal: postDiscountSubtotal,
          p_weight_grams: weightGrams,
        })
        .then(({ data, error }) => {
          if (!isMounted) return;
          if (!error && data && typeof data === 'object') {
            setShippingQuote(data as ShippingQuoteResult);
          } else {
            setShippingQuote(
              calculateShippingEstimate({
                pincode: pin,
                merchandiseSubtotalAfterDiscount: postDiscountSubtotal,
                weightGrams,
                freeShippingThreshold,
                maxShippingCap,
              })
            );
          }
        });
    } else {
      queueMicrotask(() => {
        if (!isMounted) return;
        setShippingQuote(
          calculateShippingEstimate({
            pincode: pin,
            merchandiseSubtotalAfterDiscount: postDiscountSubtotal,
            weightGrams,
            freeShippingThreshold,
            maxShippingCap,
          })
        );
      });
    }

    return () => {
      isMounted = false;
    };
  }, [
    selectedAddress?.pincode,
    postDiscountSubtotal,
    totalQty,
    freeShippingThreshold,
    maxShippingCap,
  ]);

  const activeShippingFee =
    shippingQuote && shippingQuote.valid && shippingQuote.isServiceable
      ? shippingQuote.shippingFee
      : 0;

  const estimatedTotals = useMemo(
    () =>
      computeClientOrderTotals(items, {
        discountAmount,
        shippingFee: activeShippingFee,
      }),
    [items, discountAmount, activeShippingFee]
  );
  const totals = authoritativePricing?.key === pricingKey
    ? authoritativePricing.totals
    : estimatedTotals;

  // Guest-first checkout: unauthenticated shoppers choose Guest or Sign In below.
  // Empty cart redirect for authenticated customer with empty bag returned to bag.
  useEffect(() => {
    if (!isAuthLoading && !isCartLoading && !isCartSyncing && user && items.length === 0 && flowStateRef.current !== 'verified') {
      navigateWithProgress(() => router.push('/bag'));
    }
  }, [items.length, isAuthLoading, isCartLoading, isCartSyncing, user, router]);

  const handleContinueAsGuest = useCallback(async () => {
    if (isStartingGuest) return;
    setGuestAuthError(null);
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setGuestAuthError('Checkout service is temporarily unavailable. Please try again.');
      return;
    }
    setIsStartingGuest(true);
    try {
      // Reuse an existing anonymous session if one is already active
      const { data: existingSessionData } = await supabase.auth.getSession();
      const existingUser = existingSessionData?.session?.user;
      if (existingUser && existingUser.is_anonymous === true) {
        return;
      }

      const { data, error } = await supabase.auth.signInAnonymously();
      if (error || !data?.user || !data?.session || data.user.is_anonymous !== true) {
        setGuestAuthError(
          'Unable to start guest checkout right now. Please try again or sign in to your account.'
        );
      }
    } catch {
      setGuestAuthError('Unable to start guest checkout right now. Please try again.');
    } finally {
      setIsStartingGuest(false);
    }
  }, [isStartingGuest]);

  const handleAddressSelect = useCallback((address: AddressObjectGlobal) => {
    setSelectedAddressId(address.id);
  }, []);

  const handleAddNewAddress = useCallback(() => {
    navigateWithProgress(() => router.push('/account/addresses/new?returnUrl=/checkout'));
  }, [router]);

  // ---------------------------------------------------------------------------
  // Load Razorpay checkout script
  // ---------------------------------------------------------------------------
  const loadRazorpayScript = useCallback((): Promise<boolean> => {
    return new Promise((resolve) => {
      if (typeof window.Razorpay !== 'undefined') {
        resolve(true);
        return;
      }
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.async = true;
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  }, []);

  // ---------------------------------------------------------------------------
  // Place Order flow
  // ---------------------------------------------------------------------------
  const handlePlaceOrder = useCallback(async () => {
    if (!user || !selectedAddress || items.length === 0) return;

    setErrorMessage(null);
    setFlowState('initiating-order');
    flowStateRef.current = 'initiating-order';

    // 1. Load Razorpay script
    const isLoaded = await loadRazorpayScript();
    if (!isLoaded) {
      const msg = 'Payment gateway failed to load. Please check your internet connection and try again.';
      setErrorMessage(msg);
      setFlowState('failed');
      flowStateRef.current = 'failed';
      return;
    }

    // Reuse the stable Checkout Session key across retries (never reset on retry!)
    if (typeof window !== 'undefined') {
      sessionStorage.setItem('elavin_active_checkout_session_key', checkoutSessionIdRef.current);
    }

    // 2. Create/Reuse Checkout Session & Razorpay Gateway Order (NO Sales Order created yet!)
    let orderData: CreateOrderFunctionResult;
    try {
      orderData = await createRazorpayOrder({
        checkoutSessionId: checkoutSessionIdRef.current,
        deliveryAddress: selectedAddress,
        couponCode: appliedCoupon?.code,
        items: items.map((item) => ({
          productId: String(item.productId),
          productSlug: item.productSlug,
          name: item.name,
          sku: String(item.sku || `SKU-${item.productId}-${item.selectedSize}`),
          selectedSize: item.selectedSize,
          selectedColor: item.selectedColor,
          colorHex: item.colorHex,
          price: item.price,
          originalPrice: item.originalPrice,
          gstRate: item.gstRate,
          image: item.image,
          quantity: item.quantity,
          maxStock: item.maxStock,
        })),
      });
    } catch (err) {
      const baseMessage = err instanceof Error
        ? err.message
        : 'Failed to initialize checkout payment. Please try again.';
      const diagnostic = err && typeof err === 'object'
        ? err as { code?: unknown; traceId?: unknown }
        : undefined;
      const reference = [
        typeof diagnostic?.code === 'string' ? diagnostic.code : null,
        typeof diagnostic?.traceId === 'string' ? `Trace ${diagnostic.traceId}` : null,
      ].filter(Boolean).join(' · ');
      const message = reference ? `${baseMessage} (${reference})` : baseMessage;
      setErrorMessage(message);
      setFlowState('failed');
      flowStateRef.current = 'failed';
      toast.error('Payment Initialization Failed', { description: message });
      return;
    }

    activeCheckoutUuidRef.current = orderData.checkoutSessionId;
    activeRzpOrderIdRef.current = orderData.razorpayOrderId;
    if (orderData.priceBreakdown) {
      setAuthoritativePricing({ key: pricingKey, totals: orderData.priceBreakdown });
    }

    // Scenario C: Gateway Order was already paid & reconciled -> finalize & redirect without charging again!
    if (orderData.alreadyPaid && orderData.orderId) {
      setFlowState('verified');
      flowStateRef.current = 'verified';
      if (typeof window !== 'undefined') {
        sessionStorage.removeItem('elavin_active_checkout_session_key');
      }
      clearPurchasedItems(items.map((i) => i.id));
      toast.success('Payment Confirmed', {
        description: 'Your payment was already captured. Redirecting to order confirmation.',
      });
      navigateWithProgress(() => router.push(`/order-confirmation/${orderData.orderId}`));
      return;
    }

    if (orderData.verificationRequired) {
      setFlowState('failed');
      flowStateRef.current = 'failed';
      setErrorMessage(
        'Verifying payment status with your bank. Please wait a moment and click Retry / Verify Payment.'
      );
      return;
    }

    setFlowState('awaiting-payment');
    flowStateRef.current = 'awaiting-payment';

    // 3. Open Razorpay modal
    const razorpayKeyId =
      orderData.razorpayKeyId ||
      process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID ||
      '';

    const isValidRazorpayOrderId =
      typeof orderData.razorpayOrderId === 'string' &&
      orderData.razorpayOrderId.startsWith('order_') &&
      !orderData.razorpayOrderId.startsWith('order_RZP_') &&
      !orderData.razorpayOrderId.startsWith('order_mock_') &&
      !orderData.razorpayOrderId.startsWith('order_test_');

    const customerPhone = customerProfile?.phoneNumber?.trim() || selectedAddress?.phone?.trim() || '';
    const validContact = customerPhone.length >= 10 ? customerPhone : undefined;

    const guestEmail =
      isAnonymous && 'email' in selectedAddress && typeof selectedAddress.email === 'string'
        ? selectedAddress.email.trim().toLowerCase()
        : undefined;

    const options: RazorpayOptions = {
      key: razorpayKeyId,
      amount: orderData.amount,
      currency: orderData.currency,
      name: storeName || 'Elavin Fashion Hub',
      description: `Checkout #${checkoutSessionIdRef.current.slice(-8).toUpperCase()}`,
      ...(isValidRazorpayOrderId ? { order_id: orderData.razorpayOrderId } : {}),
      prefill: {
        name: user.displayName || selectedAddress.name || undefined,
        email: guestEmail || user.email || undefined,
        contact: validContact,
      },
      theme: { color: '#141413' },
      handler: async (response: RazorpayResponse) => {
        setFlowState('verifying');
        flowStateRef.current = 'verifying';
        try {
          const verified = await verifyRazorpayPayment({
            checkoutSessionId: orderData.checkoutSessionId,
            razorpayOrderId: response.razorpay_order_id || orderData.razorpayOrderId || '',
            razorpayPaymentId: response.razorpay_payment_id,
            razorpaySignature: response.razorpay_signature || '',
          });
          if (verified.success && verified.paymentStatus === 'PAID' && verified.orderId) {
            setFlowState('verified');
            flowStateRef.current = 'verified';
            if (typeof window !== 'undefined') {
              sessionStorage.removeItem('elavin_active_checkout_session_key');
            }
            clearPurchasedItems(items.map((i) => i.id));
            navigateWithProgress(() => router.push(`/order-confirmation/${verified.orderId}`));
          } else if (verified.verificationRequired) {
            setErrorMessage(
              'Verifying payment status with Razorpay. Your cart is safe—do not pay again while verification completes.'
            );
            setFlowState('failed');
            flowStateRef.current = 'failed';
          } else {
            throw new Error(
              verified.error ||
              'Payment was not completed. Your items are safe in your cart. Please retry using another payment method.'
            );
          }
        } catch (verifyErr) {
          const msg =
            verifyErr instanceof Error
              ? verifyErr.message
              : 'Payment was not completed. Your items are safe in your cart. Please retry using another payment method.';
          setErrorMessage(msg);
          setFlowState('failed');
          flowStateRef.current = 'failed';
          toast.error('Payment Verification Incomplete', { description: msg });
        }
      },
      modal: {
        ondismiss: async () => {
          if (flowStateRef.current === 'verified' || flowStateRef.current === 'verifying') return;
          setFlowState('verifying');
          flowStateRef.current = 'verifying';
          try {
            const rec = await verifyRazorpayPayment({
              checkoutSessionId: orderData.checkoutSessionId,
              razorpayOrderId: orderData.razorpayOrderId,
              reconcileWithGateway: true,
              reportAttemptStatus: 'CANCELLED',
            });
            if (rec.success && rec.paymentStatus === 'PAID' && rec.orderId) {
              setFlowState('verified');
              flowStateRef.current = 'verified';
              if (typeof window !== 'undefined') {
                sessionStorage.removeItem('elavin_active_checkout_session_key');
              }
              clearPurchasedItems(items.map((i) => i.id));
              navigateWithProgress(() => router.push(`/order-confirmation/${rec.orderId}`));
              return;
            }
            if (rec.verificationRequired) {
              setErrorMessage('Verifying payment status with your bank. Please wait before retrying.');
              setFlowState('failed');
              flowStateRef.current = 'failed';
              return;
            }
          } catch {
            // Fall through to safe checkout retry state
          }
          setErrorMessage(
            'Payment was not completed. Your items are safe in your cart. Please retry using another payment method.'
          );
          setFlowState('failed');
          flowStateRef.current = 'failed';
          toast.info('Payment Cancelled', {
            description: 'Your items are safe in your cart. You can retry with another payment method.',
          });
        },
      },
    };

    try {
      const rzp = new window.Razorpay(options);
      rzp.on('payment.failed', async (response: any) => {
        console.warn('[Razorpay] Payment failed event:', response?.error);
        const gatewayReason =
          response?.error?.description ||
          response?.error?.reason ||
          'Payment was not completed.';
        const failedRzpOrderId =
          response?.error?.metadata?.order_id || orderData.razorpayOrderId;
        const failedRzpPaymentId =
          response?.error?.metadata?.payment_id || undefined;
        setFlowState('verifying');
        flowStateRef.current = 'verifying';
        try {
          const rec = await verifyRazorpayPayment({
            checkoutSessionId: orderData.checkoutSessionId,
            razorpayOrderId: failedRzpOrderId,
            razorpayPaymentId: failedRzpPaymentId,
            reconcileWithGateway: true,
            reportAttemptStatus: 'FAILED',
            failureReason: gatewayReason,
          });
          if (rec.success && rec.paymentStatus === 'PAID' && rec.orderId) {
            setFlowState('verified');
            flowStateRef.current = 'verified';
            if (typeof window !== 'undefined') {
              sessionStorage.removeItem('elavin_active_checkout_session_key');
            }
            clearPurchasedItems(items.map((i) => i.id));
            toast.success('Payment Confirmed', {
              description: 'Your payment was captured by Razorpay. Redirecting to your order confirmation.',
            });
            navigateWithProgress(() => router.push(`/order-confirmation/${rec.orderId}`));
            return;
          }
          if (rec.verificationRequired) {
            setErrorMessage(
              'Verifying payment status with Razorpay. Please wait a moment before retrying.'
            );
            setFlowState('failed');
            flowStateRef.current = 'failed';
            return;
          }
        } catch {
          // Safe fallback to checkout retry
        }
        const safeMsg =
          'Payment was not completed. Your items are safe in your cart. Please retry using another payment method.';
        setErrorMessage(safeMsg);
        setFlowState('failed');
        flowStateRef.current = 'failed';
        toast.error('Payment Not Completed', { description: safeMsg });
      });
      rzp.open();
    } catch (rzpErr) {
      console.error('[Razorpay] Initialization failed:', rzpErr);
      const msg = rzpErr instanceof Error ? rzpErr.message : 'Failed to launch Razorpay gateway.';
      setErrorMessage(msg);
      setFlowState('failed');
      flowStateRef.current = 'failed';
      toast.error('Payment Error', { description: msg });
    }
  }, [
    user,
    isAnonymous,
    selectedAddress,
    appliedCoupon?.code,
    pricingKey,
    storeName,
    items,
    customerProfile,
    loadRazorpayScript,
    clearPurchasedItems,
    router,
  ]);

  // ---------------------------------------------------------------------------
  // Loading / Guest-First Entry Gate
  // ---------------------------------------------------------------------------
  if (isAuthLoading || isCartLoading || isCartSyncing) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-[#FBFBF9] py-12 px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl space-y-6">
          <Breadcrumb
            items={[
              { label: 'Home', href: '/' },
              { label: 'Shopping Bag', href: '/bag' },
              { label: 'Checkout' },
            ]}
          />
          <div className="border-b border-[#E8E5DF] pb-4">
            <h1 className="font-serif text-3xl font-normal text-[#141413]">Secure Checkout</h1>
            <p className="mt-1 text-xs text-[#706E6B] flex items-center gap-1.5">
              <Shield className="h-3.5 w-3.5 text-[#9E8975]" />
              256-bit SSL encrypted · Powered by Razorpay
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="border border-[#141413] bg-white p-6 space-y-4 flex flex-col justify-between">
              <div className="space-y-2">
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#9E8975]">
                  Fastest Option
                </p>
                <h2 className="font-serif text-xl text-[#141413]">Continue as Guest</h2>
                <p className="text-xs text-[#55534E] leading-relaxed">
                  Complete your purchase without creating an account. You can track your order anytime or save your account afterwards.
                </p>
              </div>
              <div className="space-y-2">
                {guestAuthError && <p className="text-xs text-[#991B1B]">{guestAuthError}</p>}
                <Button
                  variant="primary"
                  fullWidth
                  size="lg"
                  isLoading={isStartingGuest}
                  onClick={() => void handleContinueAsGuest()}
                >
                  Continue as Guest
                </Button>
              </div>
            </div>

            <div className="border border-[#E8E5DF] bg-white p-6 space-y-4 flex flex-col justify-between">
              <div className="space-y-2">
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#9E8975]">
                  Returning Client
                </p>
                <h2 className="font-serif text-xl text-[#141413]">Sign In to Existing Account</h2>
                <p className="text-xs text-[#55534E] leading-relaxed">
                  Access your saved delivery addresses, order history, and wishlist. Your shopping bag will be preserved.
                </p>
              </div>
              <Button
                variant="outline"
                fullWidth
                size="lg"
                onClick={() => navigateWithProgress(() => router.push('/login?returnUrl=/checkout'))}
              >
                Sign In to Existing Account
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const isProcessing =
    flowState === 'initiating-order' ||
    flowState === 'awaiting-payment' ||
    flowState === 'verifying';
  const isShippingServiceable =
    !shippingQuote || (shippingQuote.valid && shippingQuote.isServiceable);
  const canPlaceOrder =
    selectedAddress !== null &&
    items.length > 0 &&
    !isProcessing &&
    isShippingServiceable;

  const processingLabel =
    flowState === 'initiating-order'
      ? 'Creating Order…'
      : flowState === 'awaiting-payment'
        ? 'Awaiting Payment…'
        : flowState === 'verifying'
          ? 'Verifying Payment…'
          : 'Place Order & Pay';

  return (
    <div className="min-h-screen bg-[#FBFBF9]">
      {/* Page header */}
      <div className="border-b border-[#E8E5DF] bg-white px-4 py-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-6xl">
          <Breadcrumb
            items={[
              { label: 'Home', href: '/' },
              { label: 'Shopping Bag', href: '/bag' },
              { label: 'Checkout' },
            ]}
          />
          <h1 className="mt-3 font-serif text-2xl font-normal text-[#141413] sm:text-3xl">
            Secure Checkout
          </h1>
          <p className="mt-1 text-xs text-[#9E8975] flex items-center gap-1.5">
            <Shield className="h-3 w-3" />
            256-bit SSL encrypted · Powered by Razorpay
          </p>
        </div>
      </div>

      {/* Main layout */}
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">

          {/* ── Left column (2/3 on desktop) ── */}
          <div className="lg:col-span-2 space-y-8">

            {/* Error banner */}
            {flowState === 'failed' && errorMessage && (
              <div className="flex items-start gap-3 border border-[#991B1B]/30 bg-[#FEF2F2] p-4 text-sm text-[#991B1B]">
                <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="font-medium">Payment Failed</p>
                  <p className="mt-0.5 text-xs opacity-80">{errorMessage}</p>
                </div>
                <button
                  type="button"
                  onClick={() => { void handlePlaceOrder(); }}
                  className="shrink-0 text-xs font-medium underline underline-offset-2 hover:no-underline cursor-pointer"
                >
                  Retry Payment
                </button>
              </div>
            )}

            {/* Step 1: Delivery Address */}
            <section>
              <div className="flex items-center gap-3 mb-4">
                <div className="flex h-6 w-6 items-center justify-center rounded-full bg-[#141413] text-white text-xs font-medium">
                  1
                </div>
                <h2 className="font-serif text-lg font-normal text-[#141413]">
                  Delivery Address
                </h2>
              </div>

              {isAnonymous ? (
                <GuestAddressForm
                  value={guestAddress}
                  onChange={setGuestAddress}
                />
              ) : (
                <AddressSelection
                  addresses={addresses}
                  selectedAddress={selectedAddress}
                  onSelect={handleAddressSelect}
                  onAddNew={handleAddNewAddress}
                />
              )}
            </section>

            {/* Step 2: Order Review */}
            <section>
              <div className="flex items-center gap-3 mb-4">
                <div className="flex h-6 w-6 items-center justify-center rounded-full bg-[#141413] text-white text-xs font-medium">
                  2
                </div>
                <h2 className="font-serif text-lg font-normal text-[#141413]">
                  Order Review
                </h2>
              </div>
              <OrderReview />
            </section>

            {/* Mobile: Price Summary (shown before CTA on mobile) */}
            <div className="lg:hidden">
              <PriceSummary
                subtotal={totals.subtotal}
                discountAmount={totals.discountAmount}
                couponCode={appliedCoupon?.code ?? null}
                shippingFee={totals.shippingFee}
                shippingQuote={shippingQuote}
                freeShippingThreshold={freeShippingThreshold || 1500}
                taxAmount={totals.taxAmount}
                estimatedTotal={totals.estimatedTotal}
                onApplyCoupon={applyCoupon}
                onRemoveCoupon={removeCoupon}
              />
            </div>

            {/* Step 3: Payment CTA */}
            <section>
              <div className="flex items-center gap-3 mb-4">
                <div className="flex h-6 w-6 items-center justify-center rounded-full bg-[#141413] text-white text-xs font-medium">
                  3
                </div>
                <h2 className="font-serif text-lg font-normal text-[#141413]">
                  Payment
                </h2>
              </div>

              <div className="border border-[#E8E5DF] bg-white p-6 space-y-5">
                {!selectedAddress && (
                  <div className="flex items-center gap-2 text-xs text-[#B45309] bg-[#FFFBEB] border border-[#FDE68A] px-3 py-2.5">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    Please select a delivery address to continue.
                  </div>
                )}

                {selectedAddress && shippingQuote && (!shippingQuote.valid || !shippingQuote.isServiceable) && (
                  <div className="flex items-center gap-2 text-xs text-rose-800 bg-rose-50 border border-rose-200 px-3 py-2.5">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    {shippingQuote.error || 'Selected PIN code is currently unserviceable for delivery.'}
                  </div>
                )}

                {/* Error Banner */}
                {errorMessage && (
                  <div className="flex items-start justify-between gap-3 p-3.5 bg-rose-50 border border-rose-200 text-xs text-rose-800">
                    <div className="flex items-start gap-2.5">
                      <AlertCircle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-medium">Payment could not be completed</p>
                        <p className="mt-0.5 text-rose-700">{errorMessage}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setErrorMessage(null);
                        setFlowState('ready');
                        flowStateRef.current = 'ready';
                      }}
                      className="text-xs font-medium text-rose-800 hover:text-rose-950 underline shrink-0 cursor-pointer"
                    >
                      Try Again
                    </button>
                  </div>
                )}

                {/* Processing state */}
                {isProcessing && (
                  <div className="flex items-center gap-3 text-sm text-[#706E6B]">
                    <Spinner size="sm" />
                    <span>{processingLabel}</span>
                  </div>
                )}

                {/* CTA */}
                <Button
                  variant="primary"
                  size="lg"
                  fullWidth
                  isLoading={isProcessing}
                  disabled={!canPlaceOrder}
                  onClick={handlePlaceOrder}
                  leftIcon={!isProcessing ? <ShoppingBag className="h-4 w-4" /> : undefined}
                >
                  {processingLabel}
                </Button>

                {/* Manual cancellation fallback while waiting for payment window */}
                {flowState === 'awaiting-payment' && (
                  <div className="text-center">
                    <button
                      type="button"
                      onClick={() => {
                        setFlowState('ready');
                        flowStateRef.current = 'ready';
                        setErrorMessage(null);
                        toast.info('Payment Cancelled', {
                          description: 'Your cart is preserved. You can edit your order or try again.',
                        });
                      }}
                      className="text-xs text-[#706E6B] hover:text-[#141413] underline transition-colors cursor-pointer"
                    >
                      Cancel Payment & Return to Cart
                    </button>
                  </div>
                )}

                <p className="text-center text-[10px] text-[#9E8975]">
                  By placing this order, you agree to our Terms of Service and Privacy Policy.
                  Your payment is secured by Razorpay.
                </p>

                {/* Trust badges */}
                <div className="flex items-center justify-center gap-6 pt-2 border-t border-[#E8E5DF]">
                  <div className="flex items-center gap-1.5 text-xs text-[#706E6B]">
                    <Shield className="h-3.5 w-3.5 text-[#9E8975]" />
                    SSL Secured
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-[#706E6B]">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#9E8975]" />
                    Razorpay
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-[#706E6B]">
                    <ShoppingBag className="h-3.5 w-3.5 text-[#9E8975]" />
                    Free Shipping
                  </div>
                </div>
              </div>
            </section>

            {/* Back to bag */}
            <button
              type="button"
              onClick={() => navigateWithProgress(() => router.push('/bag'))}
              className="flex items-center gap-2 text-xs text-[#9E8975] hover:text-[#141413] transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Return to Shopping Bag
            </button>
          </div>

          {/* ── Right column (1/3 on desktop) — Order Summary ── */}
          <div className="hidden lg:block space-y-4">
            {/* Item count pill */}
            <div className="flex items-center gap-2">
              <ShoppingBag className="h-4 w-4 text-[#9E8975]" />
              <span className="text-sm text-[#706E6B]">
                {items.length} {items.length === 1 ? 'item' : 'items'} in your bag
              </span>
              <ChevronRight className="h-3.5 w-3.5 text-[#9E8975]" />
            </div>

            <PriceSummary
              subtotal={totals.subtotal}
              discountAmount={totals.discountAmount}
              couponCode={appliedCoupon?.code ?? null}
              shippingFee={totals.shippingFee}
              shippingQuote={shippingQuote}
              freeShippingThreshold={freeShippingThreshold || 1500}
              taxAmount={totals.taxAmount}
              estimatedTotal={totals.estimatedTotal}
              onApplyCoupon={applyCoupon}
              onRemoveCoupon={removeCoupon}
            />

            {/* Delivery assurance */}
            <div className="border border-[#E8E5DF] bg-white p-4 space-y-3">
              <h4 className="text-[10px] font-medium tracking-[0.18em] uppercase text-[#9E8975]">
                {storeName || 'Elavin Fashion Hub'} Promise
              </h4>
              <ul className="space-y-2 text-xs text-[#706E6B]">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#047857] shrink-0 mt-0.5" />
                  Free shipping on orders {formatINR(freeShippingThreshold || 1500)} &amp; above
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#047857] shrink-0 mt-0.5" />
                  Size exchange &amp; defect-only return policy (unboxing video required)
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#047857] shrink-0 mt-0.5" />
                  Secure payment via Razorpay
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#047857] shrink-0 mt-0.5" />
                  Dedicated customer care support
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
