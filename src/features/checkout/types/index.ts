// ==============================================================================
// ELAVIN FASHION HUB — Checkout Feature Domain Types
// ==============================================================================

import type { CartItem } from '@/features/cart/types';
import type { AddressObject } from '@/types';
import { extractGstBreakdown } from '@/lib/shipping/india-shipping';

// ---------------------------------------------------------------------------
// Checkout UI state machine
// ---------------------------------------------------------------------------

export type CheckoutStep = 'address' | 'review' | 'payment';

export type CheckoutFlowState =
  | 'idle'
  | 'loading-addresses'
  | 'ready'
  | 'initiating-order'
  | 'awaiting-payment'
  | 'verifying'
  | 'verified'
  | 'failed'
  | 'cancelled';

// ---------------------------------------------------------------------------
// Order totals (GST-inclusive catalog pricing + post-discount shipping)
// ---------------------------------------------------------------------------

export interface OrderTotals {
  subtotal: number;
  discountAmount: number;
  subtotalAfterDiscount: number;
  shippingFee: number;
  taxAmount: number;
  taxRate: number;
  estimatedTotal: number;
}

// ---------------------------------------------------------------------------
// Payload sent to createRazorpayOrder
// ---------------------------------------------------------------------------

export interface CreateOrderFunctionPayload {
  checkoutSessionId: string;
  deliveryAddress: AddressObject;
  couponCode?: string;
  items: Array<{
    productId: string;
    productSlug: string;
    name: string;
    sku: string;
    selectedSize: string;
    selectedColor: string;
    colorHex: string;
    price: number;
    originalPrice?: number;
    gstRate?: number;
    image: string;
    quantity: number;
    maxStock: number;
  }>;
}

export interface CreateOrderFunctionResult {
  checkoutSessionId: string;
  sessionKey?: string;
  razorpayOrderId: string;
  razorpayKeyId: string;
  amount: number; // paise
  currency: 'INR';
  attemptNumber?: number;
  alreadyPaid?: boolean;
  reconciled?: boolean;
  verificationRequired?: boolean;
  orderId?: string;
  priceBreakdown?: OrderTotals;
}

export interface VerifyPaymentFunctionPayload {
  checkoutSessionId?: string;
  orderId?: string;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  razorpaySignature?: string;
  reconcileWithGateway?: boolean;
  syncOnly?: boolean;
  reportAttemptStatus?: 'FAILED' | 'CANCELLED';
  failureReason?: string;
}

export interface VerifyPaymentFunctionResult {
  success: boolean;
  paymentStatus: string;
  orderId?: string;
  checkoutSessionId?: string;
  razorpayPaymentId?: string;
  verificationRequired?: boolean;
  reason?: string;
  error?: string;
}

export type OrderPaymentStatus =
  | 'PENDING'
  | 'AUTHORIZED'
  | 'PROCESSING'
  | 'PAID'
  | 'FAILED'
  | 'CANCELLED'
  | 'VERIFICATION_PENDING';

export type OrderLifecycleStatus =
  | 'PENDING_PAYMENT'
  | 'ORDER_PLACED'
  | 'CONFIRMED'
  | 'PROCESSING'
  | 'ALLOCATED'
  | 'PACKED'
  | 'SHIPPED'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'DELIVERY_FAILED'
  | 'RTO_INITIATED'
  | 'RTO_DELIVERED'
  | 'CANCELLED'
  | 'RETURN_INITIATED'
  | 'RETURNED';

export interface OrderItemSnapshot {
  productId: string;
  productSlug: string;
  name: string;
  sku: string;
  selectedSize: string;
  selectedColor: string;
  colorHex: string;
  price: number;
  originalPrice?: number;
  image: string;
  quantity: number;
  maxStock: number;
  gstRate?: number;
  taxableAmount?: number;
  gstAmount?: number;
  lineTotal: number;
}

export interface OrderDocument {
  id: string;
  customerId: string;
  brandId: string;
  items: OrderItemSnapshot[];
  deliveryAddress: AddressObject;
  subtotal: number;
  couponCode?: string;
  discountAmount?: number;
  shippingFee: number;
  taxAmount: number;
  taxRate: number;
  estimatedTotal: number;
  razorpayOrderId: string;
  razorpayPaymentId?: string;
  razorpaySignature?: string;
  paymentStatus: OrderPaymentStatus;
  orderStatus: OrderLifecycleStatus;
  checkoutSessionId: string;
  createdAt: { seconds: number; nanoseconds: number } | null;
  updatedAt: { seconds: number; nanoseconds: number } | null;
}

/**
 * Authoritative client-side display calculation aligned with backend GST-inclusive math.
 * Product prices already include GST; discounts reduce merchandise subtotal before shipping threshold check.
 */
export function computeClientOrderTotals(
  items: CartItem[],
  options?: { discountAmount?: number; shippingFee?: number }
): OrderTotals {
  const subtotal = items.reduce((acc, item) => acc + item.price * item.quantity, 0);
  const discountAmount = Math.min(subtotal, Math.max(0, Math.round(options?.discountAmount ?? 0)));
  const subtotalAfterDiscount = Math.max(0, subtotal - discountAmount);
  const shippingFee = Math.max(0, Math.round(options?.shippingFee ?? 0));

  // Back-calculate included GST from each item's net share (for invoice/tax note transparency only)
  const discountRatio = subtotal > 0 ? subtotalAfterDiscount / subtotal : 1;
  let includedTaxTotal = 0;
  for (const item of items) {
    const netLine = item.price * item.quantity * discountRatio;
    const rate = item.gstRate ?? 12;
    includedTaxTotal += extractGstBreakdown(netLine, rate).gstAmount;
  }

  const taxAmount = Math.round(includedTaxTotal);
  const taxRate =
    subtotalAfterDiscount > 0
      ? Number((taxAmount / Math.max(1, subtotalAfterDiscount - taxAmount)).toFixed(4))
      : 0.12;
  const estimatedTotal = subtotalAfterDiscount + shippingFee;

  return {
    subtotal,
    discountAmount,
    subtotalAfterDiscount,
    shippingFee,
    taxAmount,
    taxRate,
    estimatedTotal,
  };
}
