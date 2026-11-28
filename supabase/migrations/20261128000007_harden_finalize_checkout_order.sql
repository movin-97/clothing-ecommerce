-- ==============================================================================
-- ELAVIN FASHION HUB — Migration: Harden finalize_checkout_order() Invariants
-- Ensures finalize_checkout_order() NEVER finalizes without a verified CAPTURED
-- payment_attempts row matching exact checkout_session, razorpay_order_id,
-- razorpay_payment_id, amount, and currency.
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.finalize_checkout_order(
    p_checkout_session_id UUID,
    p_razorpay_order_id   TEXT,
    p_razorpay_payment_id TEXT,
    p_razorpay_signature  TEXT DEFAULT NULL,
    p_payment_method      TEXT DEFAULT 'RAZORPAY'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_session         public.checkout_sessions%ROWTYPE;
    v_attempt         public.payment_attempts%ROWTYPE;
    v_existing_order  UUID;
    v_order_id        UUID;
    v_item            JSONB;
    v_sku             TEXT;
    v_size            TEXT;
    v_qty             INT;
BEGIN
    IF auth.role() <> 'service_role' THEN
        RAISE EXCEPTION 'Unauthorized: finalize_checkout_order requires trusted service_role execution.';
    END IF;

    IF p_razorpay_payment_id IS NULL OR TRIM(p_razorpay_payment_id) = '' THEN
        RAISE EXCEPTION 'Cannot finalize order without a verified Razorpay Payment ID.';
    END IF;

    IF p_razorpay_order_id IS NULL OR TRIM(p_razorpay_order_id) = '' THEN
        RAISE EXCEPTION 'Cannot finalize order without a Razorpay Gateway Order ID.';
    END IF;

    -- Lock checkout session row to serialize concurrent callback + webhook execution
    SELECT *
    INTO v_session
    FROM public.checkout_sessions
    WHERE id = p_checkout_session_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Checkout session % not found.', p_checkout_session_id;
    END IF;

    -- Idempotent fast-path: already finalized into a Sales Order
    IF v_session.finalized_order_id IS NOT NULL THEN
        RETURN jsonb_build_object(
            'order_id', v_session.finalized_order_id,
            'already_finalized', true
        );
    END IF;

    -- Require an explicit CAPTURED payment_attempts record matching order, payment, amount, and currency
    SELECT *
    INTO v_attempt
    FROM public.payment_attempts
    WHERE checkout_session_id = p_checkout_session_id
      AND razorpay_order_id = p_razorpay_order_id
      AND razorpay_payment_id = p_razorpay_payment_id
      AND status = 'CAPTURED'
    LIMIT 1;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Refusing finalization: no CAPTURED payment attempt found for session=%, rzp_order=%, rzp_payment=%',
            p_checkout_session_id, p_razorpay_order_id, p_razorpay_payment_id;
    END IF;

    IF v_attempt.amount <> v_session.estimated_total OR UPPER(v_attempt.currency) <> UPPER(v_session.currency) THEN
        RAISE EXCEPTION 'Refusing finalization: payment amount/currency mismatch (attempt=% %, session=% %)',
            v_attempt.amount, v_attempt.currency, v_session.estimated_total, v_session.currency;
    END IF;

    -- Prevent same captured Razorpay payment ID from creating multiple orders
    SELECT id INTO v_existing_order
    FROM public.orders
    WHERE razorpay_payment_id = p_razorpay_payment_id
      AND payment_status = 'PAID'
    LIMIT 1;

    IF v_existing_order IS NOT NULL THEN
        UPDATE public.checkout_sessions
        SET status = 'PAID',
            finalized_order_id = v_existing_order,
            updated_at = timezone('utc'::text, now())
        WHERE id = v_session.id;

        RETURN jsonb_build_object(
            'order_id', v_existing_order,
            'already_finalized', true
        );
    END IF;

    v_order_id := gen_random_uuid();

    -- Create finalized Customer Sales Order (CONFIRMED & PAID)
    INSERT INTO public.orders (
        id,
        customer_id,
        brand_id,
        items,
        delivery_address,
        subtotal,
        coupon_code,
        discount_amount,
        shipping_fee,
        shipping_state,
        shipping_pincode,
        tax_amount,
        tax_rate,
        estimated_total,
        razorpay_order_id,
        razorpay_payment_id,
        razorpay_signature,
        payment_status,
        order_status,
        payment_method,
        checkout_session_id,
        checkout_session_uuid
    ) VALUES (
        v_order_id,
        v_session.customer_id,
        v_session.brand_id,
        v_session.items,
        v_session.delivery_address,
        v_session.subtotal,
        v_session.coupon_code,
        v_session.discount_amount,
        v_session.shipping_fee,
        v_session.shipping_state,
        v_session.shipping_pincode,
        v_session.tax_amount,
        v_session.tax_rate,
        v_session.estimated_total,
        p_razorpay_order_id,
        p_razorpay_payment_id,
        p_razorpay_signature,
        'PAID',
        'CONFIRMED',
        COALESCE(NULLIF(TRIM(p_payment_method), ''), 'RAZORPAY'),
        v_session.session_key,
        v_session.id
    );

    -- Deduct inventory atomically once per line item
    FOR v_item IN SELECT * FROM jsonb_array_elements(v_session.items)
    LOOP
        v_sku := TRIM(COALESCE(v_item->>'sku', ''));
        v_size := TRIM(COALESCE(v_item->>'selectedSize', ''));
        v_qty := GREATEST(1, COALESCE((v_item->>'quantity')::INT, 1));

        IF v_sku <> '' AND v_size <> '' AND EXISTS (
            SELECT 1 FROM public.inventory WHERE sku = v_sku AND size = v_size
        ) THEN
            PERFORM public.adjust_inventory_atomic(
                v_sku,
                v_size,
                -v_qty,
                'SALE_DISPATCH',
                'Captured Razorpay payment order finalization',
                NULL,
                v_order_id::TEXT,
                v_session.customer_id
            );
        END IF;
    END LOOP;

    -- Record initial confirmed order timeline event
    INSERT INTO public.order_status_history (
        order_id,
        status,
        title,
        description
    ) VALUES (
        v_order_id,
        'CONFIRMED',
        'Payment Captured & Order Confirmed',
        format('Payment verified (%s). Order confirmed for fulfillment.', p_razorpay_payment_id)
    );

    -- Link finalized Sales Order back to Checkout Session
    UPDATE public.checkout_sessions
    SET status = 'PAID',
        current_razorpay_order_id = p_razorpay_order_id,
        finalized_order_id = v_order_id,
        updated_at = timezone('utc'::text, now())
    WHERE id = v_session.id;

    RETURN jsonb_build_object(
        'order_id', v_order_id,
        'already_finalized', false
    );
END;
$$;
