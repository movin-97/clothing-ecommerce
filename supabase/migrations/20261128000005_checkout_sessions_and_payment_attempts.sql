-- ==============================================================================
-- ELAVIN FASHION HUB — Migration: Checkout Sessions, Payment Attempts &
-- Atomic Idempotent Order Finalization
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. CHECKOUT SESSIONS TABLE (Separated from Sales Orders)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.checkout_sessions (
    id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_key                 TEXT NOT NULL UNIQUE,
    customer_id                 UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    brand_id                    TEXT NOT NULL DEFAULT 'elavin-fashion-hub',
    items                       JSONB NOT NULL,
    delivery_address            JSONB NOT NULL,
    billing_address             JSONB,
    subtotal                    NUMERIC(10, 2) NOT NULL CHECK (subtotal >= 0),
    coupon_code                 TEXT,
    discount_amount             NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
    shipping_fee                NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (shipping_fee >= 0),
    shipping_state              TEXT,
    shipping_pincode            TEXT,
    tax_amount                  NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (tax_amount >= 0),
    tax_rate                    NUMERIC(4, 2) NOT NULL DEFAULT 0.12,
    estimated_total             NUMERIC(10, 2) NOT NULL CHECK (estimated_total >= 0),
    currency                    TEXT NOT NULL DEFAULT 'INR',
    status                      TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN (
        'OPEN',
        'PAYMENT_PROCESSING',
        'PAYMENT_VERIFICATION_REQUIRED',
        'PAYMENT_FAILED',
        'PAYMENT_CANCELLED',
        'PAID',
        'EXPIRED'
    )),
    current_razorpay_order_id   TEXT,
    finalized_order_id          UUID UNIQUE REFERENCES public.orders(id) ON DELETE SET NULL,
    discrepancy_notes           TEXT,
    expires_at                  TIMESTAMPTZ NOT NULL DEFAULT (timezone('utc'::text, now()) + interval '24 hours'),
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at                  TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_checkout_sessions_customer_status
    ON public.checkout_sessions(customer_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_checkout_sessions_rzp_order
    ON public.checkout_sessions(current_razorpay_order_id)
    WHERE current_razorpay_order_id IS NOT NULL;

ALTER TABLE public.checkout_sessions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "checkout_sessions_customer_select" ON public.checkout_sessions;
CREATE POLICY "checkout_sessions_customer_select"
    ON public.checkout_sessions
    FOR SELECT
    USING (auth.uid() = customer_id);

DROP POLICY IF EXISTS "checkout_sessions_staff_select" ON public.checkout_sessions;
CREATE POLICY "checkout_sessions_staff_select"
    ON public.checkout_sessions
    FOR SELECT
    USING (public.is_staff());

-- ------------------------------------------------------------------------------
-- 2. PAYMENT ATTEMPTS TABLE (Independent Gateway Attempt Tracking)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.payment_attempts (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    checkout_session_id UUID NOT NULL REFERENCES public.checkout_sessions(id) ON DELETE CASCADE,
    customer_id         UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    attempt_number      INT NOT NULL CHECK (attempt_number > 0),
    razorpay_order_id   TEXT NOT NULL,
    razorpay_payment_id TEXT,
    payment_method      TEXT,
    amount              NUMERIC(10, 2) NOT NULL CHECK (amount >= 0),
    currency            TEXT NOT NULL DEFAULT 'INR',
    status              TEXT NOT NULL DEFAULT 'CREATED' CHECK (status IN (
        'CREATED',
        'PENDING',
        'AUTHORIZED',
        'CAPTURED',
        'FAILED',
        'CANCELLED',
        'UNKNOWN'
    )),
    failure_reason      TEXT,
    raw_gateway_status  TEXT,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    CONSTRAINT uq_payment_attempts_session_num UNIQUE (checkout_session_id, attempt_number)
);

CREATE INDEX IF NOT EXISTS idx_payment_attempts_session
    ON public.payment_attempts(checkout_session_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_payment_attempts_rzp_order
    ON public.payment_attempts(razorpay_order_id);

CREATE UNIQUE INDEX IF NOT EXISTS uq_payment_attempts_captured_rzp_payment
    ON public.payment_attempts(razorpay_payment_id)
    WHERE status = 'CAPTURED' AND razorpay_payment_id IS NOT NULL;

ALTER TABLE public.payment_attempts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "payment_attempts_customer_select" ON public.payment_attempts;
CREATE POLICY "payment_attempts_customer_select"
    ON public.payment_attempts
    FOR SELECT
    USING (auth.uid() = customer_id);

DROP POLICY IF EXISTS "payment_attempts_staff_select" ON public.payment_attempts;
CREATE POLICY "payment_attempts_staff_select"
    ON public.payment_attempts
    FOR SELECT
    USING (public.is_staff());

-- ------------------------------------------------------------------------------
-- 3. HARDEN ORDERS & PAYMENT_EVENTS TABLES FOR IDEMPOTENCY
-- ------------------------------------------------------------------------------
ALTER TABLE public.orders
    ADD COLUMN IF NOT EXISTS checkout_session_uuid UUID UNIQUE REFERENCES public.checkout_sessions(id) ON DELETE SET NULL;

ALTER TABLE public.orders
    ADD COLUMN IF NOT EXISTS payment_method TEXT NOT NULL DEFAULT 'RAZORPAY';

CREATE UNIQUE INDEX IF NOT EXISTS uq_orders_captured_rzp_payment
    ON public.orders(razorpay_payment_id)
    WHERE razorpay_payment_id IS NOT NULL AND payment_status = 'PAID';

ALTER TABLE public.payment_events
    ADD COLUMN IF NOT EXISTS razorpay_event_id TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS uq_payment_events_rzp_event_id
    ON public.payment_events(razorpay_event_id)
    WHERE razorpay_event_id IS NOT NULL;

-- ------------------------------------------------------------------------------
-- 4. ATOMIC IDEMPOTENT ORDER FINALIZATION RPC
-- ------------------------------------------------------------------------------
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
    v_existing_order  UUID;
    v_order_id        UUID;
    v_item            JSONB;
    v_sku             TEXT;
    v_size            TEXT;
    v_qty             INT;
BEGIN
    IF auth.role() <> 'service_role' AND NOT public.is_staff() THEN
        RAISE EXCEPTION 'Unauthorized: finalize_checkout_order requires trusted server execution.';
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

    -- Prevent same captured Razorpay payment ID from creating multiple orders
    IF p_razorpay_payment_id IS NOT NULL THEN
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
        format('Payment verified (%s). Order confirmed for fulfillment.', COALESCE(p_razorpay_payment_id, p_razorpay_order_id))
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
