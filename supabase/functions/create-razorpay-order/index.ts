// ==============================================================================
// ELAVIN FASHION HUB — Supabase Edge Function: create-razorpay-order
// Server-side Authoritative Category-Based GST Pricing & Payment Order Generation
// ==============================================================================

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { checkoutValidationError } from '../_shared/payment-validation.ts';
import { createCheckoutConflictResponse } from '../_shared/checkout-conflict.ts';
import { calculatePayablePaise, paiseToRupees, rupeesToPaise } from '../_shared/checkout-money.ts';
import { allocateCouponDiscountPaise, calculateInclusiveTaxPaise } from '../_shared/coupon-allocation.ts';
import { hasInsufficientStock, validateCheckoutRequest } from '../_shared/checkout-request-validation.ts';
import {
  applyGlobalPriceAdjustment,
  normalizeGlobalPriceAdjustment,
} from '../_shared/global-price-adjustment.ts';
import {
  obtainPersistedPaymentOrder,
  type CheckoutOrderClaim,
  type GatewayOrderRecord,
} from '../_shared/payment-order-coordinator.ts';
import { buildCorsHeaders } from '../_shared/cors.ts';

export const corsHeaders = {
  'Access-Control-Allow-Origin': 'https://elavinfashionhub.elavintechsolution.in',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Vary': 'Origin',
};

interface OrderItemSnapshot {
  productId: string;
  productSlug: string;
  name: string;
  sku: string;
  selectedSize: string;
  selectedColor: string;
  colorHex: string;
  price: number; // Base tax-exclusive unit price
  originalPrice?: number;
  image: string;
  quantity: number;
  maxStock: number;
  gstRate: number; // Decimal fraction e.g. 0.12
  taxableAmount: number; // base_price * quantity
  gstAmount: number; // Math.round(taxableAmount * gstRate)
  lineTotal: number; // taxableAmount + gstAmount
  grossLineTotalPaise: number;
  couponDiscountPaise: number;
  couponDiscountByUnitPaise: number[];
  discountedLineTotalPaise: number;
  couponSnapshot: {
    code: string;
    type: 'PERCENTAGE' | 'FIXED_AMOUNT';
    value: number;
    eligibleSubtotalPaise: number;
    originalMerchandiseSubtotalPaise: number;
    appliedDiscountPaise: number;
    eligibleProductIds: string[];
    eligibleCategorySlugs: string[];
  } | null;
}

interface AddressSnapshot {
  id: string;
  name: string;
  phone: string;
  phoneNumber?: string;
  addressLine1: string;
  address_line1?: string;
  addressLine2?: string;
  address_line2?: string;
  landmark?: string;
  city: string;
  state: string;
  stateCode?: string;
  pincode: string;
  postalCode?: string;
  postal_code?: string;
  country: 'India';
  addressType: string;
  address_type?: string;
}

interface CreateOrderPayload {
  checkoutSessionId: string;
  couponCode?: string;
  deliveryAddress: AddressSnapshot;
  items: Array<{
    productId: string;
    productSlug?: string;
    name?: string;
    sku?: string;
    selectedSize: string;
    selectedColor: string;
    colorHex?: string;
    quantity: number;
    // Client-supplied prices are strictly IGNORED; server queries authoritative DB prices.
    price?: number;
  }>;
}

Deno.serve(async (req) => {
  const corsHeaders = buildCorsHeaders(req);
  // 1. Preflight CORS
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    const razorpayKeyId =
      Deno.env.get('RAZORPAY_KEY_ID') || Deno.env.get('NEXT_PUBLIC_RAZORPAY_KEY_ID') || '';
    const razorpayKeySecret = Deno.env.get('RAZORPAY_KEY_SECRET') ?? '';

    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

    // 2. Auth Guard
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'You must be signed in to place an order.' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const token = authHeader.replace('Bearer ', '');
    const {
      data: { user },
      error: authError,
    } = await supabaseAdmin.auth.getUser(token);

    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: 'Invalid or expired session. Please log in again.' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const uid = user.id;

    // Strictly block staff/admin accounts from placing customer orders
    const { data: staffCheck } = await supabaseAdmin
      .from('staff_roles')
      .select('id, is_active')
      .eq('user_id', uid)
      .maybeSingle();

    if (staffCheck && staffCheck.is_active !== false) {
      return new Response(
        JSON.stringify({
          error:
            'Staff and SuperAdmin accounts cannot place storefront customer orders. Please sign in with a customer account.',
        }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // 3. Parse & Validate Payload Structure
    let payload: CreateOrderPayload;
    try {
      payload = (await req.json()) as CreateOrderPayload;
    } catch {
      return checkoutValidationError(
        'INVALID_JSON',
        'Checkout request could not be read. Please retry.'
      );
    }

    const requestIssue = validateCheckoutRequest(payload);
    if (requestIssue) return checkoutValidationError(requestIssue.code, requestIssue.message);

    // Legacy pending orders are never returned directly: they have no checkout-session
    // claim and may not have a durable payment_attempts row. Reconcile them separately.
    const { data: existingOrders } = await supabaseAdmin
      .from('orders')
      .select('*')
      .eq('customer_id', uid)
      .eq('checkout_session_id', payload.checkoutSessionId)
      .in('payment_status', ['PENDING', 'AUTHORIZED'])
      .limit(1);

    if (existingOrders && existingOrders.length > 0) {
      return createCheckoutConflictResponse(
        'ORDER_RECONCILIATION_REQUIRED',
        'A previous order is awaiting payment reconciliation.',
        { verificationRequired: true }
      );
    }

    // 5. SERVER-SIDE AUTHORITATIVE PRICING & INVENTORY VALIDATION
    const rawProductIds = payload.items.map((i) => i.productId).filter(Boolean);
    const productIds = Array.from(new Set(rawProductIds));

    if (productIds.length === 0) {
      return checkoutValidationError(
        'INVALID_PRODUCT_IDS',
        'An item in your bag could not be verified. Refresh your bag and try again.'
      );
    }

    // Fetch products including category_slug, gst_rate, weight_grams for authoritative GST & shipping lookup
    const { data: dbProducts, error: dbProdError } = await supabaseAdmin
      .from('products')
      .select(
        'id, slug, sku, name, base_price, original_price, primary_image, sizes, colors, status, is_archived, category_slug, gst_rate, weight_grams'
      )
      .in('id', productIds);

    if (dbProdError || !dbProducts) {
      console.error('[createRazorpayOrder] Failed to query products table:', dbProdError);
      return new Response(
        JSON.stringify({ error: 'Failed to verify catalog items against authoritative database.' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const productMap = new Map(dbProducts.map((p) => [p.id, p]));

    // Fetch centralized store 'general' settings once per checkout:
    //   - globalPriceAdjustmentPercent (non-compounding pricing)
    //   - maintenanceMode (block new checkout initiation during maintenance)
    let globalPriceAdjustmentPercent = 0;
    let isMaintenanceMode = false;
    try {
      const { data: generalSettingsRow } = await supabaseAdmin
        .from('store_settings')
        .select('value')
        .eq('key', 'general')
        .maybeSingle();
      if (generalSettingsRow?.value && typeof generalSettingsRow.value === 'object') {
        const val = generalSettingsRow.value as Record<string, unknown>;
        isMaintenanceMode = Boolean(val.maintenanceMode === true);
        globalPriceAdjustmentPercent = normalizeGlobalPriceAdjustment(
          val.globalPriceAdjustmentPercent
        );
      }
    } catch {
      console.warn('[createRazorpayOrder] Unable to read general store_settings; defaulting safely.');
    }

    if (isMaintenanceMode) {
      return new Response(
        JSON.stringify({
          error: 'Our store is temporarily under maintenance. Please check back soon.',
        }),
        { status: 503, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Query categories table for category-based GST rates
    const rawCategorySlugs = dbProducts.map((p) => p.category_slug).filter(Boolean);
    const categorySlugs = Array.from(new Set(rawCategorySlugs));

    const categoryGstMap = new Map<string, number>();
    if (categorySlugs.length > 0) {
      const { data: dbCategories, error: catError } = await supabaseAdmin
        .from('categories')
        .select('slug, name, gst_rate')
        .in('slug', categorySlugs);

      if (catError) {
        console.warn('[createRazorpayOrder] Failed to query categories for gst_rate:', catError);
      } else if (dbCategories) {
        for (const cat of dbCategories) {
          if (cat.gst_rate !== null && cat.gst_rate !== undefined) {
            categoryGstMap.set(cat.slug, Number(cat.gst_rate));
          }
        }
      }
    }

    // Query inventory table to verify available stock (SKU+Size primary, Product+Size fallback)
    const { data: inventoryRows } = await supabaseAdmin
      .from('inventory')
      .select('product_id, sku, size, available_stock')
      .in('product_id', productIds);

    const skuSizeStock = new Map<string, number>();
    const prodSizeStock = new Map<string, number>();
    if (inventoryRows) {
      for (const row of inventoryRows) {
        const avail = Math.max(0, Number(row.available_stock ?? 0));
        const sz = String(row.size || '')
          .trim()
          .toUpperCase();
        const sku = String(row.sku || '').trim();
        const pid = String(row.product_id || '');
        if (sku && sz) skuSizeStock.set(`${sku}_${sz}`, avail);
        if (pid && sz) {
          const key = `${pid}_${sz}`;
          prodSizeStock.set(key, Math.max(prodSizeStock.get(key) ?? 0, avail));
        }
      }
    }

    // Validate each item and build authoritative OrderItemSnapshot (prices include GST)
    const orderItems: OrderItemSnapshot[] = [];
    let totalWeightGrams = 0;

    for (const item of payload.items) {
      if (!item.productId || !item.selectedSize) {
        return checkoutValidationError(
          'INVALID_ITEM_SELECTION',
          'An item is missing its product or size selection. Update your bag and try again.'
        );
      }

      const dbProduct = productMap.get(item.productId);
      if (!dbProduct || dbProduct.is_archived || dbProduct.status !== 'PUBLISHED') {
        return checkoutValidationError(
          'PRODUCT_UNAVAILABLE',
          'An item in your bag is no longer available. Refresh your bag and try again.'
        );
      }

      if (typeof item.quantity !== 'number' || item.quantity < 1 || item.quantity > 5) {
        return checkoutValidationError(
          'INVALID_QUANTITY',
          'An item quantity is invalid. Update your bag and try again.'
        );
      }

      // Validate size is permitted on this product
      const normalizedSize = item.selectedSize.trim().toUpperCase();
      if (Array.isArray(dbProduct.sizes) && dbProduct.sizes.length > 0) {
        const allowedSizes = dbProduct.sizes.map((s: string) => s.toUpperCase());
        if (!allowedSizes.includes(normalizedSize)) {
          return checkoutValidationError(
            'SIZE_UNAVAILABLE',
            'A selected size is no longer available. Update your bag and try again.'
          );
        }
      }

      // Check stock from inventory table (SKU+Size primary, Product+Size fallback)
      const skuKey = item.sku ? `${item.sku.trim()}_${normalizedSize}` : '';
      const prodKey = `${dbProduct.id}_${normalizedSize}`;
      const recordedStock =
        (skuKey && skuSizeStock.has(skuKey) ? skuSizeStock.get(skuKey) : undefined) ??
        (prodSizeStock.has(prodKey) ? prodSizeStock.get(prodKey) : undefined);
      if (hasInsufficientStock(recordedStock, item.quantity)) {
        return checkoutValidationError(
          'INSUFFICIENT_STOCK',
          'An item no longer has enough stock. Update your bag and try again.'
        );
      }

      const rawBasePrice = Number(dbProduct.base_price);
      const authoritativePrice = applyGlobalPriceAdjustment(
        rawBasePrice,
        globalPriceAdjustmentPercent
      );
      if (isNaN(authoritativePrice) || authoritativePrice <= 0) {
        return new Response(
          JSON.stringify({ error: `Authoritative price for "${dbProduct.name}" is invalid.` }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // Read product or category GST rate (fallback 0.12); adjusted price already includes GST
      const categorySlug = dbProduct.category_slug;
      const rawProdGst = dbProduct.gst_rate != null ? Number(dbProduct.gst_rate) : null;
      const rawCatGst =
        categorySlug && categoryGstMap.has(categorySlug) ? categoryGstMap.get(categorySlug)! : null;
      const chosenRaw = rawProdGst ?? rawCatGst ?? 0.12;
      const categoryGstRate = chosenRaw > 1 ? chosenRaw / 100 : chosenRaw;

      if (isNaN(categoryGstRate) || categoryGstRate < 0) {
        return checkoutValidationError(
          'INVALID_TAX_CONFIGURATION',
          'We could not calculate tax for an item. Please contact support.'
        );
      }

      // GST-inclusive back-calculation: lineTotal equals authoritativePrice * quantity
      const lineTotalPaise = rupeesToPaise(authoritativePrice) * item.quantity;
      const lineTotal = paiseToRupees(lineTotalPaise);
      const includedTax = calculateInclusiveTaxPaise(lineTotalPaise, categoryGstRate);
      const taxableAmount = paiseToRupees(includedTax.taxablePaise);
      const gstAmount = paiseToRupees(includedTax.taxPaise);
      const weightGrams = Math.max(100, Number(dbProduct.weight_grams || 450));
      totalWeightGrams += weightGrams * item.quantity;

      const originalPrice = dbProduct.original_price
        ? applyGlobalPriceAdjustment(Number(dbProduct.original_price), globalPriceAdjustmentPercent)
        : undefined;
      const maxStock = recordedStock !== undefined ? recordedStock : 5;

      orderItems.push({
        productId: dbProduct.id,
        productSlug: dbProduct.slug,
        name: dbProduct.name,
        sku: dbProduct.sku,
        selectedSize: item.selectedSize,
        selectedColor: item.selectedColor || 'Classic',
        colorHex: item.colorHex || '#141413',
        price: authoritativePrice, // GST-inclusive unit price
        originalPrice,
        image: dbProduct.primary_image || '',
        quantity: item.quantity,
        maxStock,
        gstRate: categoryGstRate,
        taxableAmount,
        gstAmount,
        lineTotal,
        grossLineTotalPaise: lineTotalPaise,
        couponDiscountPaise: 0,
        couponDiscountByUnitPaise: Array(item.quantity).fill(0),
        discountedLineTotalPaise: lineTotalPaise,
        couponSnapshot: null,
      });
    }

    // Order totals: merchandiseGrossTotal already includes GST
    const merchandiseGrossPaise = orderItems.reduce(
      (acc, item) => acc + rupeesToPaise(item.lineTotal),
      0
    );
    const merchandiseGrossTotal = paiseToRupees(merchandiseGrossPaise);
    // Validate coupon server-side if supplied
    let appliedCouponCode: string | null = null;
    let discountAmount = 0;
    let couponType: 'PERCENTAGE' | 'FIXED_AMOUNT' | null = null;
    let couponValue = 0;
    let eligibleProductIds: string[] = [];
    let eligibleCategorySlugs: string[] = [];
    let eligibleSubtotalPaise = merchandiseGrossPaise;
    if (payload.couponCode && payload.couponCode.trim().length > 0) {
      const code = payload.couponCode.trim().toUpperCase();
      const couponItems = orderItems.map((it) => {
        const prod = productMap.get(it.productId);
        return {
          productId: it.productId,
          categorySlug: prod?.category_slug || '',
          lineTotal: it.lineTotal,
        };
      });
      const { data: couponRes, error: couponErr } = await supabaseAdmin.rpc('validate_coupon', {
        p_code: code,
        p_order_total: merchandiseGrossTotal,
        p_customer_id: uid,
        p_items: couponItems,
      });
      if (couponErr || !couponRes?.valid) {
        const validationMessage = String(couponRes?.error || '');
        const alreadyUsed = /already (?:redeemed|used)|per-customer usage limit/i.test(validationMessage);
        return checkoutValidationError(
          alreadyUsed ? 'COUPON_ALREADY_USED' : 'INVALID_COUPON',
          alreadyUsed
            ? 'You have already used this coupon.'
            : validationMessage || 'This coupon is invalid or no longer available. Remove it or choose another coupon.'
        );
      }
      appliedCouponCode = String(couponRes.code || code);
      const couponId = String(couponRes.couponId || couponRes.coupon_id || '');
      const rawCouponType = couponRes.discountType || couponRes.discount_type;
      if (!couponId || (rawCouponType !== 'PERCENTAGE' && rawCouponType !== 'FIXED_AMOUNT')) {
        console.error(JSON.stringify({ event: 'checkout.coupon_snapshot_unavailable' }));
        return new Response(JSON.stringify({ error: 'Coupon pricing could not be confirmed. Please retry checkout.' }), {
          status: 503,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      couponType = rawCouponType;
      couponValue = Number(couponRes.discountValue ?? couponRes.discount_value ?? 0);
      eligibleSubtotalPaise = rupeesToPaise(
        Number(couponRes.eligibleSubtotal ?? couponRes.eligible_subtotal ?? merchandiseGrossTotal)
      );
      discountAmount = paiseToRupees(
        rupeesToPaise(Number(couponRes.discountAmount ?? couponRes.discount_amount ?? 0))
      );

      const { data: coupon, error: couponSnapshotError } = await supabaseAdmin
        .from('coupons')
        .select('eligible_product_ids, eligible_category_slugs')
        .eq('id', couponId)
        .maybeSingle();
      if (couponSnapshotError || !coupon) {
        console.error(JSON.stringify({ event: 'checkout.coupon_snapshot_unavailable' }));
        return new Response(JSON.stringify({ error: 'Coupon eligibility could not be confirmed. Please retry checkout.' }), {
          status: 503,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      eligibleProductIds = Array.isArray(coupon.eligible_product_ids)
        ? coupon.eligible_product_ids.map(String)
        : [];
      eligibleCategorySlugs = Array.isArray(coupon.eligible_category_slugs)
        ? coupon.eligible_category_slugs.map(String)
        : [];
    }

    const discountPaise = rupeesToPaise(discountAmount);
    const couponAllocations = allocateCouponDiscountPaise(
      discountPaise,
      orderItems.map((item) => ({
        productId: item.productId,
        categorySlug: String(productMap.get(item.productId)?.category_slug || ''),
        lineTotalPaise: item.grossLineTotalPaise,
        quantity: item.quantity,
      })),
      eligibleProductIds,
      eligibleCategorySlugs
    );
    const couponSnapshot = appliedCouponCode && couponType
      ? {
          code: appliedCouponCode,
          type: couponType,
          value: couponValue,
          eligibleSubtotalPaise,
          originalMerchandiseSubtotalPaise: merchandiseGrossPaise,
          appliedDiscountPaise: discountPaise,
          eligibleProductIds,
          eligibleCategorySlugs,
        }
      : null;

    orderItems.forEach((item, index) => {
      const allocation = couponAllocations[index];
      const lineDiscountPaise = allocation?.discountPaise ?? 0;
      const discountedGrossPaise = item.grossLineTotalPaise - lineDiscountPaise;
      const includedTax = calculateInclusiveTaxPaise(discountedGrossPaise, item.gstRate);
      item.couponDiscountPaise = lineDiscountPaise;
      item.couponDiscountByUnitPaise = allocation?.discountByUnitPaise ?? Array(item.quantity).fill(0);
      item.discountedLineTotalPaise = discountedGrossPaise;
      item.couponSnapshot = couponSnapshot;
      item.taxableAmount = paiseToRupees(includedTax.taxablePaise);
      item.gstAmount = paiseToRupees(includedTax.taxPaise);
    });

    const discountedSubtotalPaise = orderItems.reduce(
      (sum, item) => sum + item.discountedLineTotalPaise,
      0
    );
    const subtotal = paiseToRupees(
      orderItems.reduce((sum, item) => sum + rupeesToPaise(item.taxableAmount), 0)
    );
    const taxAmount = paiseToRupees(
      orderItems.reduce((sum, item) => sum + rupeesToPaise(item.gstAmount), 0)
    );

    const postDiscountMerchandisePaise = Math.max(
      0,
      merchandiseGrossPaise - rupeesToPaise(discountAmount)
    );
    const postDiscountMerchandise = paiseToRupees(postDiscountMerchandisePaise);

    // State-wise shipping calculation (Free at >= Rs 1,500 post-discount)
    const rawAddrObj = payload.deliveryAddress as unknown as Record<string, unknown>;
    const deliveryPincode = String(
      rawAddrObj.pincode || rawAddrObj.postalCode || rawAddrObj.postal_code || ''
    ).trim();
    const deliveryState = String(rawAddrObj.state || '').trim();

    const { data: quoteData, error: quoteError } = await supabaseAdmin.rpc('calculate_shipping_quote', {
      p_pincode: deliveryPincode,
      p_merchandise_subtotal: postDiscountMerchandise,
      p_weight_grams: Math.max(100, totalWeightGrams),
    });
    if (quoteError || !quoteData || typeof quoteData !== 'object') {
      console.error(JSON.stringify({
        event: 'checkout.shipping_quote_failed',
        code: quoteError ? 'RPC_ERROR' : 'EMPTY_RESPONSE',
      }));
      return new Response(JSON.stringify({ error: 'Delivery pricing is temporarily unavailable. Please retry checkout.' }), {
        status: 503,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const shippingQuote = quoteData as {
      valid?: boolean;
      isServiceable?: boolean;
      shippingFee?: number | string;
      stateName?: string;
    };
    if (shippingQuote.valid !== true || shippingQuote.isServiceable !== true) {
      return checkoutValidationError(
        'DELIVERY_UNAVAILABLE',
        'Delivery is unavailable for the selected address. Check the PIN code and try again.'
      );
    }
    if (shippingQuote.shippingFee === undefined || shippingQuote.shippingFee === null) {
      console.error(JSON.stringify({ event: 'checkout.shipping_quote_failed', code: 'MISSING_FEE' }));
      return new Response(JSON.stringify({ error: 'Delivery pricing is temporarily unavailable. Please retry checkout.' }), {
        status: 503,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    const shippingFeePaise = rupeesToPaise(shippingQuote.shippingFee);
    const shippingFee = paiseToRupees(shippingFeePaise);
    const amountInPaise = calculatePayablePaise(
      discountedSubtotalPaise,
      0,
      shippingFeePaise
    );
    const estimatedTotal = paiseToRupees(amountInPaise);
    const effectiveTaxRate = subtotal > 0 ? Number((taxAmount / subtotal).toFixed(4)) : 0;

    if (amountInPaise < 100) {
      return checkoutValidationError(
        'ORDER_AMOUNT_TOO_LOW',
        'The order total is below the minimum payment amount.'
      );
    }

    if (!razorpayKeyId || !razorpayKeySecret) {
      return new Response(
        JSON.stringify({ error: 'Payment gateway credentials not configured on server.' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // 6. Check/Reuse Checkout Session (NEVER insert into public.orders before payment capture)
    const basicAuth = btoa(`${razorpayKeyId}:${razorpayKeySecret}`);
    const sessionKey = (payload.checkoutSessionId || '').trim() || `cs_${crypto.randomUUID()}`;

    // Normalize delivery address snapshot so all naming variants are captured
    const rawAddr = payload.deliveryAddress as Record<string, unknown>;
    const normalizedEmail = rawAddr.email ? String(rawAddr.email).trim().toLowerCase() : '';
    const normalizedDeliveryAddress = {
      id: String(rawAddr.id || crypto.randomUUID()),
      name: String(rawAddr.name || rawAddr.recipient_name || 'Valued Client'),
      ...(normalizedEmail ? { email: normalizedEmail } : {}),
      phone: String(rawAddr.phone || rawAddr.phoneNumber || rawAddr.phone_number || ''),
      addressLine1: String(rawAddr.addressLine1 || rawAddr.address_line1 || ''),
      addressLine2: rawAddr.addressLine2
        ? String(rawAddr.addressLine2)
        : rawAddr.address_line2
          ? String(rawAddr.address_line2)
          : '',
      landmark: rawAddr.landmark ? String(rawAddr.landmark) : '',
      city: String(rawAddr.city || ''),
      state: String(rawAddr.state || ''),
      stateCode: String(rawAddr.stateCode || ''),
      pincode: deliveryPincode,
      country: 'India' as const,
      addressType: String(rawAddr.addressType || rawAddr.address_type || 'HOME'),
    };

    const checkoutSnapshot = {
      brand_id: 'elavin-fashion-hub',
      items: orderItems,
      delivery_address: normalizedDeliveryAddress,
      subtotal,
      coupon_code: appliedCouponCode,
      discount_amount: discountAmount,
      shipping_fee: shippingFee,
      shipping_state: shippingQuote.stateName || deliveryState || null,
      shipping_pincode: deliveryPincode || null,
      tax_amount: taxAmount,
      tax_rate: effectiveTaxRate,
      estimated_total: estimatedTotal,
      currency: 'INR',
    };
    const claimToken = crypto.randomUUID();
    const { data: claimData, error: claimError } = await supabaseAdmin.rpc(
      'claim_checkout_order_creation',
      {
        p_session_key: sessionKey,
        p_customer_id: uid,
        p_snapshot: checkoutSnapshot,
        p_claim_token: claimToken,
        p_lease_seconds: 120,
      }
    );
    if (claimError || !claimData) {
      console.error('[createRazorpayOrder] Checkout claim failed.');
      return new Response(JSON.stringify({ error: 'Checkout is temporarily unavailable. Please retry.' }), {
        status: 503,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const claim = claimData as CheckoutOrderClaim;
    if (claim.state === 'VERIFY') {
      return createCheckoutConflictResponse(
        'PAYMENT_VERIFICATION_REQUIRED',
        'A previous payment is already authorized or captured and needs verification.',
        {
          verificationRequired: true,
          checkoutSessionId: claim.session_id,
          razorpayOrderId: claim.razorpay_order_id,
        }
      );
    }
    if (claim.state === 'BUSY') {
      return createCheckoutConflictResponse(
        'CHECKOUT_BUSY',
        'Another checkout request is being processed. Please wait and retry.'
      );
    }
    if (claim.state === 'SESSION_CONFLICT') {
      return createCheckoutConflictResponse(
        'CHECKOUT_SESSION_CONFLICT',
        'Checkout session is unavailable. Refresh checkout and try again.'
      );
    }
    if (claim.state === 'CHECKOUT_CHANGED') {
      return createCheckoutConflictResponse(
        'CHECKOUT_CHANGED',
        'Your checkout changed. Refresh checkout to start a new payment attempt.',
        { conflictFields: claim.conflict_fields }
      );
    }
    if (claim.state === 'PAID') {
      return new Response(
        JSON.stringify({
          alreadyPaid: true,
          orderId: claim.order_id,
          checkoutSessionId: claim.session_id,
          sessionKey,
          razorpayOrderId: claim.razorpay_order_id || '',
          razorpayKeyId,
          amount: amountInPaise,
          currency: 'INR',
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const sessionId = claim.session_id;
    const releaseOrderClaim = async (): Promise<void> => {
      const { error } = await supabaseAdmin.rpc('release_checkout_order_creation_claim', {
        p_session_id: sessionId,
        p_claim_token: claim.claim_token,
      });
      if (error) console.error('[createRazorpayOrder] Checkout claim release failed.');
    };

    const isGuestOrder = Boolean(user.is_anonymous);
    const guestContactEmail = String(
      (payload.deliveryAddress as unknown as Record<string, unknown>)?.email || user.email || ''
    )
      .trim()
      .toLowerCase();
    const guestContactPhone = String(
      (payload.deliveryAddress as unknown as Record<string, unknown>)?.phone ||
        (payload.deliveryAddress as unknown as Record<string, unknown>)?.phoneNumber ||
        ''
    ).replace(/\D/g, '').slice(-10);

    if (isGuestOrder) {
      if (!guestContactEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guestContactEmail)) {
        await releaseOrderClaim();
        return checkoutValidationError(
          'INVALID_GUEST_EMAIL',
          'Please enter a valid email address for order confirmation and tracking.'
        );
      }
      if (guestContactPhone.length !== 10) {
        await releaseOrderClaim();
        return checkoutValidationError(
          'INVALID_GUEST_PHONE',
          'Please enter a valid 10-digit mobile number for delivery updates.'
        );
      }
      const { error: guestMetaError } = await supabaseAdmin.rpc('set_checkout_session_guest_metadata', {
        p_session_id: sessionId,
        p_is_guest: true,
        p_email: guestContactEmail,
        p_phone: guestContactPhone,
      });
      if (guestMetaError) {
        console.warn('[createRazorpayOrder] Failed to persist guest metadata on session.');
      }
    }

    if (appliedCouponCode) {
      const { data: reservation, error: reservationError } = await supabaseAdmin.rpc(
        'reserve_coupon_usage',
        {
          p_code: appliedCouponCode,
          p_customer_id: uid,
          p_checkout_session_id: sessionId,
        }
      );
      if (reservationError || !reservation) {
        await releaseOrderClaim();
        console.error(JSON.stringify({ event: 'checkout.coupon_reservation_failed' }));
        return new Response(JSON.stringify({ error: 'Coupon usage could not be reserved. Please retry checkout.' }), {
          status: 503,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const reservationState = String(reservation.state || '');
      if (!['RESERVED', 'REDEEMED'].includes(reservationState)) {
        await releaseOrderClaim();
        const alreadyUsed = reservationState === 'ALREADY_USED';
        const conflict = reservationState === 'RESERVED_ELSEWHERE';
        const errorCode = alreadyUsed
          ? 'COUPON_ALREADY_USED'
          : conflict
            ? 'COUPON_RESERVED_IN_ANOTHER_CHECKOUT'
            : 'COUPON_NO_LONGER_AVAILABLE';
        const message = alreadyUsed
          ? 'You have already used this coupon.'
          : String(reservation.message || 'This coupon is no longer available.');
        return checkoutValidationError(errorCode, message, conflict ? 409 : 400);
      }
    }

    const orderDependencies = {
      findByReceipt: async (receipt: string): Promise<GatewayOrderRecord | null> => {
        const response = await fetch(
          `https://api.razorpay.com/v1/orders?receipt=${encodeURIComponent(receipt)}&count=1`,
          { headers: { Authorization: `Basic ${basicAuth}` } }
        );
        if (!response.ok) throw new Error('Razorpay order lookup failed.');
        const body = (await response.json()) as { items?: GatewayOrderRecord[] };
        return (body.items || []).find((item) => item.receipt === receipt) || null;
      },
      createOrder: async (input: {
        receipt: string;
        amount: number;
        currency: string;
      }): Promise<GatewayOrderRecord> => {
        const response = await fetch('https://api.razorpay.com/v1/orders', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Basic ${basicAuth}`,
          },
          body: JSON.stringify({
            amount: input.amount,
            currency: input.currency,
            receipt: input.receipt,
            payment_capture: 1,
            notes: {
              checkout_session_id: sessionId,
              session_key: sessionKey,
              customer_id: uid,
              brand: 'elavin-fashion-hub',
              coupon_code: appliedCouponCode || '',
            },
          }),
        });
        if (!response.ok) throw new Error('Razorpay order creation failed.');
        return (await response.json()) as GatewayOrderRecord;
      },
      persistAttempt: async (input: {
        sessionId: string;
        claimToken: string;
        attemptNumber: number;
        orderId: string;
        amount: number;
        currency: string;
      }): Promise<boolean> => {
        const { data, error } = await supabaseAdmin.rpc('persist_checkout_payment_attempt', {
          p_session_id: input.sessionId,
          p_claim_token: input.claimToken,
          p_attempt_number: input.attemptNumber,
          p_razorpay_order_id: input.orderId,
          p_amount: input.amount,
          p_currency: input.currency,
        });
        if (error) {
          console.error('[createRazorpayOrder] Payment attempt persistence failed.');
          return false;
        }
        return data?.state === 'PERSISTED';
      },
    };

    let reusableOrder: GatewayOrderRecord | undefined;
    if (claim.mode === 'REUSE' && claim.current_razorpay_order_id) {
      try {
        const [orderResponse, paymentsResponse] = await Promise.all([
          fetch(`https://api.razorpay.com/v1/orders/${claim.current_razorpay_order_id}`, {
            headers: { Authorization: `Basic ${basicAuth}` },
          }),
          fetch(`https://api.razorpay.com/v1/orders/${claim.current_razorpay_order_id}/payments`, {
            headers: { Authorization: `Basic ${basicAuth}` },
          }),
        ]);
        if (!orderResponse.ok || !paymentsResponse.ok) throw new Error('Gateway reconciliation unavailable.');
        const gatewayOrder = (await orderResponse.json()) as GatewayOrderRecord & { status?: string };
        const paymentList = (await paymentsResponse.json()) as {
          items?: Array<{ status?: string; captured?: boolean }>;
        };
        const hasCapturedOrAuthorizedPayment = (paymentList.items || []).some(
          (payment) => payment.status === 'captured' || payment.captured === true || payment.status === 'authorized'
        );
        if (hasCapturedOrAuthorizedPayment || gatewayOrder.status === 'paid') {
          await releaseOrderClaim();
          return createCheckoutConflictResponse(
            'GATEWAY_PAYMENT_REQUIRES_VERIFICATION',
            'A previous payment is awaiting verification. Please use Verify Payment or contact support.',
            {
              verificationRequired: true,
              checkoutSessionId: sessionId,
              razorpayOrderId: claim.current_razorpay_order_id,
            }
          );
        }
        reusableOrder = gatewayOrder;
      } catch {
        await releaseOrderClaim();
        return new Response(
          JSON.stringify({ error: 'Unable to verify the existing payment order. Please retry shortly.' }),
          { status: 503, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    }

    let orderResult;
    try {
      orderResult = await obtainPersistedPaymentOrder(claim, orderDependencies, reusableOrder);
    } catch {
      // Keep the claim until lease expiry. A retry uses the same Razorpay receipt,
      // recovers an order created before a network/persistence failure, and never
      // returns an order that lacks a durable payment_attempts row.
      return new Response(
        JSON.stringify({ error: 'Payment setup could not be saved. Please retry checkout shortly.' }),
        { status: 503, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (orderResult.state !== 'READY') {
      await releaseOrderClaim();
      return createCheckoutConflictResponse(
        'CHECKOUT_STATE_CHANGED',
        'Checkout state changed. Please retry.'
      );
    }
    const rzpOrderId = orderResult.order.id;
    if (orderResult.order.amount !== amountInPaise) {
      console.error(JSON.stringify({ event: 'checkout.gateway_amount_mismatch', code: 'ORDER_AMOUNT' }));
      return new Response(JSON.stringify({ error: 'Payment amount could not be confirmed. Please retry checkout.' }), {
        status: 503,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    const nextAttemptNumber = orderResult.attemptNumber;

    return new Response(
      JSON.stringify({
        checkoutSessionId: sessionId,
        sessionKey,
        razorpayOrderId: rzpOrderId,
        razorpayKeyId,
        amount: orderResult.order.amount,
        priceBreakdown: {
          subtotal: merchandiseGrossTotal,
          discountAmount,
          subtotalAfterDiscount: postDiscountMerchandise,
          shippingFee,
          taxAmount,
          taxRate: effectiveTaxRate,
          estimatedTotal,
        },
        currency: 'INR',
        attemptNumber: nextAttemptNumber,
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Internal server error';
    console.error('[createRazorpayOrder] Unexpected error:', err);
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
