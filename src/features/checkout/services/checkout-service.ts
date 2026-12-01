// ==============================================================================
// ELAVIN FASHION HUB — Checkout Service
// Supabase Edge Functions & PostgreSQL Orders Data Access Layer
// ==============================================================================

import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { FunctionsHttpError } from '@supabase/supabase-js';
import type {
  CreateOrderFunctionPayload,
  CreateOrderFunctionResult,
  VerifyPaymentFunctionPayload,
  VerifyPaymentFunctionResult,
  OrderDocument,
  OrderPaymentStatus,
  OrderLifecycleStatus,
} from '../types';

export const SAMPLE_FALLBACK_ORDER: OrderDocument = {
  id: 'ord_elavin_demo_01',
  customerId: 'cust_demo_01',
  brandId: 'elavin-fashion-hub',
  items: [
    {
      productId: 'prod_chanderi_kurta_01',
      productSlug: 'zari-embroidered-chanderi-kurta-set',
      name: 'Zari Embroidered Chanderi Kurta Set',
      sku: 'SKU-EFH-CHK-01-M',
      selectedSize: 'M',
      selectedColor: 'Ivory Gold',
      colorHex: '#F4F1EA',
      price: 18500,
      originalPrice: 22000,
      image:
        'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=1200&q=80',
      quantity: 1,
      maxStock: 5,
      lineTotal: 18500,
    },
  ],
  deliveryAddress: {
    id: '00000000-0000-0000-0000-000000000001',
    name: 'Ananya Singhania',
    phone: '9876543210',
    addressLine1: 'Flat 1204, Altamount Residency',
    addressLine2: 'Altamount Road, Cumballa Hill',
    city: 'Mumbai',
    state: 'Maharashtra',
    stateCode: '27',
    pincode: '400026',
    country: 'India',
    addressType: 'HOME',
    isDefault: true,
  },
  subtotal: 18500,
  shippingFee: 0,
  taxAmount: 1982,
  taxRate: 0.12,
  estimatedTotal: 18500,
  razorpayOrderId: 'order_RZPDemoOrder12345',
  razorpayPaymentId: 'pay_RZPDemoPayment67890',
  razorpaySignature: 'sig_RZPDemoSignatureValid999',
  paymentStatus: 'PAID',
  orderStatus: 'CONFIRMED',
  checkoutSessionId: 'cs_demo_session_01',
  createdAt: { seconds: Math.floor(Date.now() / 1000) - 3600, nanoseconds: 0 },
  updatedAt: { seconds: Math.floor(Date.now() / 1000) - 3600, nanoseconds: 0 },
};

export class CheckoutFunctionError extends Error {
  constructor(
    message: string,
    readonly code?: string,
    readonly traceId?: string
  ) {
    super(message);
    this.name = 'CheckoutFunctionError';
  }
}

interface FunctionErrorDetails {
  message: string;
  code?: string;
  traceId?: string;
}

async function readFunctionErrorDetails(error: unknown): Promise<FunctionErrorDetails | null> {
  if (!(error instanceof FunctionsHttpError)) return null;

  try {
    const body: unknown = await error.context.clone().json();
    if (!body || typeof body !== 'object') return null;

    const responseBody = body as { error?: unknown; message?: unknown; code?: unknown; traceId?: unknown };
    const message = typeof responseBody.error === 'string'
      ? responseBody.error
      : typeof responseBody.message === 'string'
        ? responseBody.message
        : null;
    if (message) {
      return {
        message,
        ...(typeof responseBody.code === 'string' ? { code: responseBody.code } : {}),
        ...(typeof responseBody.traceId === 'string' ? { traceId: responseBody.traceId } : {}),
      };
    }
  } catch {
    // Keep the SDK's generic message if the function did not return JSON.
  }

  return null;
}

function cacheLocalOrder(doc: OrderDocument): void {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.setItem(`atelier_order_${doc.id}`, JSON.stringify(doc));
  } catch {
    // Non-fatal
  }
}

function getLocalOrder(orderId: string): OrderDocument | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(`atelier_order_${orderId}`);
    if (!raw) return null;
    return JSON.parse(raw) as OrderDocument;
  } catch {
    return null;
  }
}

function mapDatabaseOrderToDocument(row: Record<string, unknown>): OrderDocument {
  const createdSeconds = row.created_at
    ? Math.floor(new Date(row.created_at as string).getTime() / 1000)
    : Math.floor(Date.now() / 1000);
  const updatedSeconds = row.updated_at
    ? Math.floor(new Date(row.updated_at as string).getTime() / 1000)
    : Math.floor(Date.now() / 1000);

  const subtotal = Number(row.subtotal || 0);
  const discountAmount = Number(row.discount_amount || 0);
  const shippingFee = Number(row.shipping_fee || 0);
  const taxAmount = Number(row.tax_amount || 0);
  const taxRate = Number(row.tax_rate || 0.12);
  const estimatedTotal = Number(
    row.estimated_total || Math.max(0, subtotal - discountAmount) + shippingFee
  );

  const rawAddr = (row.delivery_address || {}) as Record<string, unknown>;
  const deliveryAddress = {
    id: String(rawAddr.id || ''),
    name: String(rawAddr.name || rawAddr.recipient_name || 'Valued Customer'),
    phone: String(rawAddr.phone || rawAddr.phoneNumber || rawAddr.phone_number || ''),
    addressLine1: String(rawAddr.addressLine1 || rawAddr.address_line1 || ''),
    addressLine2: rawAddr.addressLine2
      ? String(rawAddr.addressLine2)
      : rawAddr.address_line2
        ? String(rawAddr.address_line2)
        : undefined,
    landmark: rawAddr.landmark ? String(rawAddr.landmark) : undefined,
    city: String(rawAddr.city || ''),
    state: String(rawAddr.state || ''),
    stateCode: rawAddr.stateCode ? String(rawAddr.stateCode) : undefined,
    pincode: String(rawAddr.pincode || rawAddr.postal_code || rawAddr.postalCode || ''),
    country: (rawAddr.country || 'India') as 'India',
    addressType: (rawAddr.addressType || rawAddr.address_type || 'HOME') as
      'HOME' | 'WORK' | 'OTHER',
    isDefault: Boolean(rawAddr.isDefault ?? rawAddr.is_default ?? false),
  };

  return {
    id: String(row.id),
    customerId: String(row.customer_id || ''),
    brandId: String(row.brand_id || 'elavin-fashion-hub'),
    items: (row.items || []) as OrderDocument['items'],
    deliveryAddress,
    subtotal,
    couponCode: row.coupon_code ? String(row.coupon_code) : undefined,
    discountAmount,
    shippingFee,
    taxAmount,
    taxRate,
    estimatedTotal,
    razorpayOrderId: String(row.razorpay_order_id || ''),
    razorpayPaymentId: row.razorpay_payment_id ? String(row.razorpay_payment_id) : undefined,
    razorpaySignature: row.razorpay_signature ? String(row.razorpay_signature) : undefined,
    paymentStatus: row.payment_status as OrderPaymentStatus,
    orderStatus: row.order_status as OrderLifecycleStatus,
    checkoutSessionId: String(row.checkout_session_id || ''),
    createdAt: { seconds: createdSeconds, nanoseconds: 0 },
    updatedAt: { seconds: updatedSeconds, nanoseconds: 0 },
  };
}

/**
 * Create/Reuse Checkout Session & Razorpay Gateway Order via Supabase Edge Function.
 * Never creates a Customer Sales Order before payment capture.
 */
export async function createRazorpayOrder(
  payload: CreateOrderFunctionPayload
): Promise<CreateOrderFunctionResult> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) {
    throw new Error('Authentication service is unavailable. Please refresh and try again.');
  }

  const { data, error } = await supabase.functions.invoke<
    CreateOrderFunctionResult & { error?: string }
  >('create-razorpay-order', { body: payload });

  if (error) {
    const details = await readFunctionErrorDetails(error);
    if (details) throw new CheckoutFunctionError(details.message, details.code, details.traceId);
    throw new Error(error.message || 'Unable to initialize payment gateway.');
  }
  if (!data || data.error) {
    throw new Error(data?.error || 'Unable to create checkout payment session.');
  }

  return data;
}

/**
 * Authoritatively verifies or reconciles Razorpay payment via Supabase Edge Function.
 * Never returns success unless confirmed captured by Razorpay on the server.
 */
export async function verifyRazorpayPayment(
  payload: VerifyPaymentFunctionPayload
): Promise<VerifyPaymentFunctionResult> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) {
    throw new Error('Authentication service is unavailable.');
  }

  const { data, error } = await supabase.functions.invoke<VerifyPaymentFunctionResult>(
    'verify-razorpay-payment',
    { body: payload }
  );

  if (error) {
    throw new Error(error.message || 'Unable to verify payment status.');
  }
  if (!data) {
    return { success: false, paymentStatus: 'UNKNOWN' };
  }

  return data;
}

export async function fetchOrderById(orderId: string): Promise<OrderDocument | null> {
  const supabase = getSupabaseBrowserClient();
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('orders')
        .select('*')
        .eq('id', orderId)
        .maybeSingle();

      if (!error && data) {
        return mapDatabaseOrderToDocument(data as Record<string, unknown>);
      }
    } catch (err) {
      console.warn('[checkout-service] Supabase fetch failed:', err);
    }
  }

  const localDoc = getLocalOrder(orderId);
  if (localDoc) {
    return localDoc;
  }

  if (
    orderId === 'sample' ||
    orderId.startsWith('ord_sample') ||
    orderId.startsWith('ord_test') ||
    orderId === 'ord_atelier_demo_01' ||
    orderId === 'ord_elavin_demo_01'
  ) {
    return { ...SAMPLE_FALLBACK_ORDER, id: orderId };
  }

  return null;
}
