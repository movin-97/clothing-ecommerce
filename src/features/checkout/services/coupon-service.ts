// ==============================================================================
// ELAVIN FASHION HUB — Storefront Coupon Validation Service
// ==============================================================================

import { getSupabaseBrowserClient } from '@/lib/supabase/client';

export interface CouponValidationItemInput {
  productId: string;
  price: number;
  quantity: number;
  categorySlug?: string;
}

export interface CouponValidationResult {
  valid: boolean;
  couponId?: string;
  code?: string;
  discountType?: 'PERCENTAGE' | 'FIXED_AMOUNT';
  discountValue?: number;
  discountAmount?: number;
  eligibleSubtotal?: number;
  description?: string;
  error?: string;
}

function normalizeRpcResult(raw: Record<string, unknown>): CouponValidationResult {
  const valid = Boolean(raw.valid);
  const rawDiscount = raw.discountAmount ?? raw.discount_amount ?? 0;
  const rawValue = raw.discountValue ?? raw.discount_value ?? 0;
  const rawType = raw.discountType ?? raw.discount_type;
  const rawId = raw.couponId ?? raw.coupon_id;
  const rawEligible = raw.eligibleSubtotal ?? raw.eligible_subtotal;

  const rawError = typeof raw.error === 'string' ? raw.error : undefined;
  return {
    valid,
    couponId: rawId ? String(rawId) : undefined,
    code: raw.code ? String(raw.code) : undefined,
    discountType:
      rawType === 'PERCENTAGE' || rawType === 'FIXED_AMOUNT'
        ? rawType
        : undefined,
    discountValue: Number(rawValue) || 0,
    discountAmount: Math.round(Number(rawDiscount) || 0),
    eligibleSubtotal:
      rawEligible !== undefined ? Math.round(Number(rawEligible) || 0) : undefined,
    description:
      typeof raw.description === 'string' ? raw.description : undefined,
    error: rawError && /already (?:redeemed|used)|per-customer usage limit/i.test(rawError)
      ? 'You have already used this coupon.'
      : rawError,
  };
}

/**
 * Validate a promotional coupon code against public.coupons via `validate_coupon` RPC.
 */
export async function validateCoupon(
  code: string,
  orderSubtotal: number,
  customerId?: string,
  items?: CouponValidationItemInput[]
): Promise<CouponValidationResult> {
  const cleanCode = code.trim().toUpperCase();
  if (!cleanCode) {
    return { valid: false, error: 'Please enter a coupon code.' };
  }

  const supabase = getSupabaseBrowserClient();
  if (!supabase) {
    return { valid: false, error: 'Service temporarily unavailable.' };
  }

  // 1. Primary authoritative RPC call
  try {
    const { data, error } = await supabase.rpc('validate_coupon', {
      p_code: cleanCode,
      p_order_total: orderSubtotal,
      p_customer_id: customerId ?? null,
      p_items: items && items.length > 0 ? items : null,
    });

    if (!error && data && typeof data === 'object') {
      return normalizeRpcResult(data as Record<string, unknown>);
    }
  } catch (rpcErr) {
    console.warn('[CouponService] RPC validate_coupon fallback:', rpcErr);
  }

  // 2. Direct fallback if RPC unavailable
  try {
    const { data: coupon, error } = await supabase
      .from('coupons')
      .select('*')
      .eq('code', cleanCode)
      .eq('is_active', true)
      .maybeSingle();

    if (error || !coupon) {
      return { valid: false, error: 'Coupon code not found or inactive.' };
    }

    const now = new Date();
    if (coupon.valid_from && new Date(coupon.valid_from) > now) {
      return { valid: false, error: 'This coupon is not active yet.' };
    }
    if (coupon.valid_until && new Date(coupon.valid_until) < now) {
      return { valid: false, error: 'This coupon has expired.' };
    }
    if (coupon.usage_limit && Number(coupon.used_count) >= Number(coupon.usage_limit)) {
      return { valid: false, error: 'This coupon has reached its maximum global usage limit.' };
    }

    if (coupon.per_customer_limit && customerId) {
      const { count } = await supabase
        .from('order_coupon_redemptions')
        .select('id', { count: 'exact', head: true })
        .eq('coupon_id', coupon.id)
        .eq('customer_id', customerId);
      if ((count ?? 0) >= Number(coupon.per_customer_limit)) {
        return {
          valid: false,
          error: 'You have already used this coupon.',
        };
      }
    }

    const minOrder = Number(coupon.min_order_value || 0);
    if (orderSubtotal < minOrder) {
      return {
        valid: false,
        error: `Minimum order value of ₹${minOrder.toLocaleString('en-IN')} required for this coupon.`,
      };
    }

    const rawMaxOrder =
      coupon.max_order_value ?? coupon.max_order_amount ?? coupon.max_eligible_amount;
    const maxOrder = rawMaxOrder !== null && rawMaxOrder !== undefined ? Number(rawMaxOrder) : 0;
    if (maxOrder > 0 && orderSubtotal > maxOrder) {
      return {
        valid: false,
        error: `This coupon is valid only for orders up to ₹${maxOrder.toLocaleString('en-IN')}.`,
      };
    }

    let discount = 0;
    const discountVal = Number(coupon.discount_value || 0);
    if (coupon.discount_type === 'PERCENTAGE') {
      discount = (orderSubtotal * discountVal) / 100;
      if (coupon.max_discount) {
        discount = Math.min(discount, Number(coupon.max_discount));
      }
    } else {
      discount = Math.min(discountVal, orderSubtotal);
    }

    return {
      valid: true,
      couponId: coupon.id,
      code: coupon.code,
      discountType: coupon.discount_type,
      discountValue: discountVal,
      discountAmount: Math.round(discount),
      eligibleSubtotal: orderSubtotal,
      description: coupon.description || undefined,
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Coupon validation failed';
    return { valid: false, error: msg };
  }
}
