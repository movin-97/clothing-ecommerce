// ==============================================================================
// ELAVIN FASHION HUB — Supabase Edge Function: create-razorpay-order
// Server-side Authoritative Category-Based GST Pricing & Payment Order Generation
// ==============================================================================

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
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
  // 1. Preflight CORS
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    const razorpayKeyId = Deno.env.get('RAZORPAY_KEY_ID') ?? '';
    const razorpayKeySecret = Deno.env.get('RAZORPAY_KEY_SECRET') ?? '';

    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

    // 2. Auth Guard
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'You must be signed in to place an order.' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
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
    const payload = (await req.json()) as CreateOrderPayload;

    if (!payload?.checkoutSessionId) {
      return new Response(
        JSON.stringify({ error: 'checkoutSessionId is required.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    if (!payload?.deliveryAddress || typeof payload.deliveryAddress !== 'object') {
      return new Response(
        JSON.stringify({ error: 'deliveryAddress is required.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    if (!Array.isArray(payload?.items) || payload.items.length === 0) {
      return new Response(
        JSON.stringify({ error: 'At least one item is required.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // 4. Idempotency Check: return existing pending order for same checkout session
    const { data: existingOrders } = await supabaseAdmin
      .from('orders')
      .select('*')
      .eq('customer_id', uid)
      .eq('checkout_session_id', payload.checkoutSessionId)
      .in('payment_status', ['PENDING', 'AUTHORIZED'])
      .limit(1);

    if (existingOrders && existingOrders.length > 0) {
      const existing = existingOrders[0];
      return new Response(
        JSON.stringify({
          razorpayOrderId: existing.razorpay_order_id,
          razorpayKeyId,
          amount: Math.round(Number(existing.estimated_total) * 100),
          currency: 'INR',
          orderId: existing.id,
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // 5. SERVER-SIDE AUTHORITATIVE PRICING & INVENTORY VALIDATION
    const rawProductIds = payload.items.map((i) => i.productId).filter(Boolean);
    const productIds = Array.from(new Set(rawProductIds));

    if (productIds.length === 0) {
      return new Response(
        JSON.stringify({ error: 'Invalid product identifiers in order items.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Fetch products including category_slug, gst_rate, weight_grams for authoritative GST & shipping lookup
    const { data: dbProducts, error: dbProdError } = await supabaseAdmin
      .from('products')
      .select('id, slug, sku, name, base_price, original_price, primary_image, sizes, colors, status, is_archived, category_slug, gst_rate, weight_grams')
      .in('id', productIds);

    if (dbProdError || !dbProducts) {
      console.error('[createRazorpayOrder] Failed to query products table:', dbProdError);
      return new Response(
        JSON.stringify({ error: 'Failed to verify catalog items against authoritative database.' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const productMap = new Map(dbProducts.map((p) => [p.id, p]));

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
        const sz = String(row.size || '').trim().toUpperCase();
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
        return new Response(
          JSON.stringify({ error: 'Each item must have a valid productId and selectedSize.' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const dbProduct = productMap.get(item.productId);
      if (!dbProduct || dbProduct.is_archived || dbProduct.status !== 'PUBLISHED') {
        return new Response(
          JSON.stringify({ error: `Item "${item.name || item.productId}" is not available in the catalog.` }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      if (typeof item.quantity !== 'number' || item.quantity < 1 || item.quantity > 5) {
        return new Response(
          JSON.stringify({ error: `Invalid quantity for "${dbProduct.name}". Must be between 1 and 5.` }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // Validate size is permitted on this product
      const normalizedSize = item.selectedSize.trim().toUpperCase();
      if (Array.isArray(dbProduct.sizes) && dbProduct.sizes.length > 0) {
        const allowedSizes = dbProduct.sizes.map((s: string) => s.toUpperCase());
        if (!allowedSizes.includes(normalizedSize)) {
          return new Response(
            JSON.stringify({ error: `Size "${item.selectedSize}" is not available for ${dbProduct.name}.` }),
            { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }
      }

      // Check stock from inventory table (SKU+Size primary, Product+Size fallback)
      const skuKey = item.sku ? `${item.sku.trim()}_${normalizedSize}` : '';
      const prodKey = `${dbProduct.id}_${normalizedSize}`;
      const recordedStock =
        (skuKey && skuSizeStock.has(skuKey) ? skuSizeStock.get(skuKey) : undefined) ??
        (prodSizeStock.has(prodKey) ? prodSizeStock.get(prodKey) : undefined);
      if (recordedStock !== undefined && recordedStock < item.quantity) {
        return new Response(
          JSON.stringify({
            error: `Insufficient stock for ${dbProduct.name} (Size: ${item.selectedSize}). Only ${recordedStock} available.`,
          }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const authoritativePrice = Number(dbProduct.base_price);
      if (isNaN(authoritativePrice) || authoritativePrice <= 0) {
        return new Response(
          JSON.stringify({ error: `Authoritative price for "${dbProduct.name}" is invalid.` }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // Read product or category GST rate (fallback 0.12); base_price already includes GST
      const categorySlug = dbProduct.category_slug;
      const rawProdGst = dbProduct.gst_rate != null ? Number(dbProduct.gst_rate) : null;
      const rawCatGst = categorySlug && categoryGstMap.has(categorySlug)
        ? categoryGstMap.get(categorySlug)!
        : null;
      const chosenRaw = rawProdGst ?? rawCatGst ?? 0.12;
      const categoryGstRate = chosenRaw > 1 ? chosenRaw / 100 : chosenRaw;

      if (isNaN(categoryGstRate) || categoryGstRate < 0) {
        return new Response(
          JSON.stringify({ error: `GST rate is missing or invalid for "${dbProduct.name}".` }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // GST-inclusive back-calculation: lineTotal equals base_price * quantity
      const lineTotal = Math.round(authoritativePrice * item.quantity * 100) / 100;
      const taxableAmount = Math.round((lineTotal / (1 + categoryGstRate)) * 100) / 100;
      const gstAmount = Math.round((lineTotal - taxableAmount) * 100) / 100;
      const weightGrams = Math.max(100, Number(dbProduct.weight_grams || 450));
      totalWeightGrams += weightGrams * item.quantity;

      const originalPrice = dbProduct.original_price ? Number(dbProduct.original_price) : undefined;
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
      });
    }

    // Order totals: merchandiseGrossTotal already includes GST
    const merchandiseGrossTotal = orderItems.reduce((acc, i) => acc + i.lineTotal, 0);
    const subtotal = Math.round(orderItems.reduce((acc, i) => acc + i.taxableAmount, 0) * 100) / 100;
    const taxAmount = Math.round(orderItems.reduce((acc, i) => acc + i.gstAmount, 0) * 100) / 100;

    // Validate coupon server-side if supplied
    let appliedCouponCode: string | null = null;
    let discountAmount = 0;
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
        p_subtotal: merchandiseGrossTotal,
        p_user_id: uid,
        p_items: couponItems,
      });
      if (couponErr || !couponRes?.valid) {
        return new Response(
          JSON.stringify({ error: couponRes?.error || couponErr?.message || 'Invalid coupon code.' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      appliedCouponCode = String(couponRes.code || code);
      discountAmount = Number(couponRes.discountAmount ?? couponRes.discount_amount ?? 0);
    }

    const postDiscountMerchandise = Math.max(0, Math.round((merchandiseGrossTotal - discountAmount) * 100) / 100);

    // State-wise shipping calculation (Free at >= Rs 1,500 post-discount)
    const rawAddrObj = payload.deliveryAddress as unknown as Record<string, unknown>;
    const deliveryPincode = String(rawAddrObj.pincode || rawAddrObj.postalCode || rawAddrObj.postal_code || '').trim();
    const deliveryState = String(rawAddrObj.state || '').trim();

    let shippingFee = postDiscountMerchandise >= 1500 ? 0 : 99;
    const { data: quoteData } = await supabaseAdmin.rpc('calculate_shipping_quote', {
      p_pincode: deliveryPincode,
      p_subtotal: postDiscountMerchandise,
      p_weight_grams: Math.max(100, totalWeightGrams),
    });
    if (quoteData && typeof quoteData.shippingFee === 'number') {
      shippingFee = Number(quoteData.shippingFee);
    }

    const estimatedTotal = Math.round((postDiscountMerchandise + shippingFee) * 100) / 100;
    const effectiveTaxRate = subtotal > 0 ? Number((taxAmount / subtotal).toFixed(4)) : 0.12;

    const amountInPaise = Math.round(estimatedTotal * 100);

    if (amountInPaise < 100) {
      return new Response(
        JSON.stringify({ error: 'Order amount must be at least ₹1.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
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
    const normalizedDeliveryAddress = {
      id: String(rawAddr.id || crypto.randomUUID()),
      name: String(rawAddr.name || rawAddr.recipient_name || 'Valued Client'),
      phone: String(rawAddr.phone || rawAddr.phoneNumber || rawAddr.phone_number || ''),
      addressLine1: String(rawAddr.addressLine1 || rawAddr.address_line1 || ''),
      addressLine2: rawAddr.addressLine2 ? String(rawAddr.addressLine2) : (rawAddr.address_line2 ? String(rawAddr.address_line2) : ''),
      landmark: rawAddr.landmark ? String(rawAddr.landmark) : '',
      city: String(rawAddr.city || ''),
      state: String(rawAddr.state || ''),
      stateCode: String(rawAddr.stateCode || ''),
      pincode: deliveryPincode,
      country: 'India' as const,
      addressType: String(rawAddr.addressType || rawAddr.address_type || 'HOME'),
    };

    const { data: existingSession } = await supabaseAdmin
      .from('checkout_sessions')
      .select('*')
      .eq('session_key', sessionKey)
      .eq('customer_id', uid)
      .maybeSingle();

    // If session is already PAID / finalized, return immediately without creating another payment
    if (existingSession && (existingSession.status === 'PAID' || existingSession.finalized_order_id)) {
      return new Response(
        JSON.stringify({
          alreadyPaid: true,
          orderId: existingSession.finalized_order_id,
          checkoutSessionId: existingSession.id,
          sessionKey: existingSession.session_key,
          razorpayOrderId: existingSession.current_razorpay_order_id || '',
          razorpayKeyId,
          amount: Math.round(Number(existingSession.estimated_total) * 100),
          currency: 'INR',
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // If an active session already has a Razorpay order, reconcile its gateway state before deciding to reuse or rotate
    let reusableRzpOrderId: string | null = null;
    if (existingSession?.current_razorpay_order_id) {
      const prevRzpOrderId = String(existingSession.current_razorpay_order_id);
      const prevExpectedPaise = Math.round(Number(existingSession.estimated_total) * 100);
      try {
        const payListRes = await fetch(
          `https://api.razorpay.com/v1/orders/${prevRzpOrderId}/payments`,
          { headers: { Authorization: `Basic ${basicAuth}` } }
        );
        if (payListRes.ok) {
          const payList = (await payListRes.json()) as {
            items?: Array<{ id: string; status: string; captured?: boolean; amount: number; currency: string; method?: string }>;
          };
          const payments = Array.isArray(payList?.items) ? payList.items : [];
          const captured = payments.find((p) => p.status === 'captured' || p.captured === true);
          if (captured) {
            if (captured.amount !== prevExpectedPaise || String(captured.currency).toUpperCase() !== 'INR') {
              await supabaseAdmin
                .from('checkout_sessions')
                .update({
                  status: 'PAYMENT_VERIFICATION_REQUIRED',
                  discrepancy_notes: `Captured amount mismatch on ${prevRzpOrderId}: expected ${prevExpectedPaise} paise, got ${captured.amount} ${captured.currency}`,
                  updated_at: new Date().toISOString(),
                })
                .eq('id', existingSession.id);
              return new Response(
                JSON.stringify({
                  error: 'Payment amount discrepancy detected. Our team is reconciling your transaction.',
                  verificationRequired: true,
                  checkoutSessionId: existingSession.id,
                }),
                { status: 409, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
              );
            }

            // Reconcile and finalize the already-captured payment!
            await supabaseAdmin
              .from('payment_attempts')
              .update({
                status: 'CAPTURED',
                razorpay_payment_id: captured.id,
                payment_method: captured.method || null,
                raw_gateway_status: captured.status,
                updated_at: new Date().toISOString(),
              })
              .eq('razorpay_order_id', prevRzpOrderId);

            const { data: finRes, error: finErr } = await supabaseAdmin.rpc('finalize_checkout_order', {
              p_checkout_session_id: existingSession.id,
              p_razorpay_order_id: prevRzpOrderId,
              p_razorpay_payment_id: captured.id,
              p_razorpay_signature: null,
              p_payment_method: captured.method || 'RAZORPAY',
            });
            if (finErr) throw finErr;
            const finalizedOrderId = (finRes as { order_id?: string })?.order_id;
            return new Response(
              JSON.stringify({
                alreadyPaid: true,
                reconciled: true,
                orderId: finalizedOrderId,
                checkoutSessionId: existingSession.id,
                sessionKey: existingSession.session_key,
                razorpayOrderId: prevRzpOrderId,
                razorpayKeyId,
                amount: prevExpectedPaise,
                currency: 'INR',
              }),
              { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
            );
          }

          const authorized = payments.find((p) => p.status === 'authorized');
          if (authorized) {
            await supabaseAdmin
              .from('checkout_sessions')
              .update({
                status: 'PAYMENT_VERIFICATION_REQUIRED',
                updated_at: new Date().toISOString(),
              })
              .eq('id', existingSession.id);
            return new Response(
              JSON.stringify({
                verificationRequired: true,
                error: 'A previous payment authorization is still awaiting confirmation. Please wait while we verify it.',
                checkoutSessionId: existingSession.id,
                razorpayOrderId: prevRzpOrderId,
              }),
              { status: 409, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
            );
          }

          // Check if the Razorpay order itself has status !== 'paid' and zero failed payments and exact same amount
          const ordRes = await fetch(`https://api.razorpay.com/v1/orders/${prevRzpOrderId}`, {
            headers: { Authorization: `Basic ${basicAuth}` },
          });
          if (ordRes.ok) {
            const ordJson = (await ordRes.json()) as { status?: string; amount?: number };
            if (ordJson.status === 'paid') {
              await supabaseAdmin
                .from('checkout_sessions')
                .update({
                  status: 'PAYMENT_VERIFICATION_REQUIRED',
                  discrepancy_notes: `Gateway order ${prevRzpOrderId} reports status=paid; blocking new gateway order creation pending reconciliation.`,
                  updated_at: new Date().toISOString(),
                })
                .eq('id', existingSession.id);
              return new Response(
                JSON.stringify({
                  verificationRequired: true,
                  error: 'Your previous payment order is already marked paid on Razorpay. Reconciling your order now.',
                  checkoutSessionId: existingSession.id,
                  razorpayOrderId: prevRzpOrderId,
                }),
                { status: 409, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
              );
            }
            const hasFailed = payments.some((p) => p.status === 'failed');
            if ((ordJson.status === 'created' || ordJson.status === 'attempted') && !hasFailed && ordJson.amount === amountInPaise) {
              reusableRzpOrderId = prevRzpOrderId;
            }
          }
        }
      } catch (recErr) {
        console.warn('[createRazorpayOrder] Gateway pre-check warning:', recErr);
      }
    }

    // Create or update checkout_sessions row
    let sessionId: string;
    if (existingSession) {
      const { error: updErr } = await supabaseAdmin
        .from('checkout_sessions')
        .update({
          items: orderItems,
          delivery_address: normalizedDeliveryAddress,
          subtotal,
          coupon_code: appliedCouponCode,
          discount_amount: discountAmount,
          shipping_fee: shippingFee,
          shipping_state: (quoteData?.stateName as string | undefined) || deliveryState || null,
          shipping_pincode: deliveryPincode || null,
          tax_amount: taxAmount,
          tax_rate: effectiveTaxRate,
          estimated_total: estimatedTotal,
          status: 'PAYMENT_PROCESSING',
          updated_at: new Date().toISOString(),
        })
        .eq('id', existingSession.id);
      if (updErr) throw updErr;
      sessionId = existingSession.id;
    } else {
      sessionId = crypto.randomUUID();
      const { error: insErr } = await supabaseAdmin.from('checkout_sessions').insert({
        id: sessionId,
        session_key: sessionKey,
        customer_id: uid,
        brand_id: 'elavin-fashion-hub',
        items: orderItems,
        delivery_address: normalizedDeliveryAddress,
        subtotal,
        coupon_code: appliedCouponCode,
        discount_amount: discountAmount,
        shipping_fee: shippingFee,
        shipping_state: (quoteData?.stateName as string | undefined) || deliveryState || null,
        shipping_pincode: deliveryPincode || null,
        tax_amount: taxAmount,
        tax_rate: effectiveTaxRate,
        estimated_total: estimatedTotal,
        currency: 'INR',
        status: 'PAYMENT_PROCESSING',
      });
      if (insErr) {
        console.error('[createRazorpayOrder] checkout_sessions insert error:', insErr);
        return new Response(
          JSON.stringify({ error: 'Failed to initialize checkout session.' }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    }

    // Create fresh Razorpay Order when no valid unpaid gateway order can be reused
    let rzpOrderId = reusableRzpOrderId;
    if (!rzpOrderId) {
      const rzpResponse = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Basic ${basicAuth}`,
        },
        body: JSON.stringify({
          amount: amountInPaise,
          currency: 'INR',
          receipt: sessionId.slice(0, 40),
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

      if (!rzpResponse.ok) {
        const errText = await rzpResponse.text();
        console.error('[createRazorpayOrder] Razorpay API error:', errText);
        return new Response(
          JSON.stringify({ error: 'Failed to initialize payment gateway order.' }),
          { status: 502, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const rzpOrder = (await rzpResponse.json()) as { id: string };
      rzpOrderId = rzpOrder.id;
    }

    // Record Payment Attempt linked to this Checkout Session
    const { data: lastAttempt } = await supabaseAdmin
      .from('payment_attempts')
      .select('attempt_number')
      .eq('checkout_session_id', sessionId)
      .order('attempt_number', { ascending: false })
      .limit(1)
      .maybeSingle();

    const nextAttemptNumber = Number(lastAttempt?.attempt_number || 0) + 1;

    await supabaseAdmin.from('payment_attempts').insert({
      checkout_session_id: sessionId,
      customer_id: uid,
      attempt_number: nextAttemptNumber,
      razorpay_order_id: rzpOrderId,
      amount: estimatedTotal,
      currency: 'INR',
      status: 'CREATED',
    });

    await supabaseAdmin
      .from('checkout_sessions')
      .update({
        current_razorpay_order_id: rzpOrderId,
        status: 'PAYMENT_PROCESSING',
        updated_at: new Date().toISOString(),
      })
      .eq('id', sessionId);

    return new Response(
      JSON.stringify({
        checkoutSessionId: sessionId,
        sessionKey,
        razorpayOrderId: rzpOrderId,
        razorpayKeyId,
        amount: amountInPaise,
        currency: 'INR',
        attemptNumber: nextAttemptNumber,
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Internal server error';
    console.error('[createRazorpayOrder] Unexpected error:', err);
    return new Response(
      JSON.stringify({ error: message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
