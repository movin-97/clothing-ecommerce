-- ==============================================================================
-- ELAVIN FASHION HUB — Audit Gap Remediation (Forward-Only, Non-Destructive)
--   GAP 1: Authoritative max_order_value enforcement in public.validate_coupon()
--   GAP 2: Zero-enumeration public.has_unclaimed_guest_orders() boolean RPC
--   GAP 3/5: DB-level sequential order status transition & cancel/failure trigger
--   GAP 4: Safe 7-day operational order archival (archived_at/by/reason + RPC)
-- Zero destructive operations. Zero data deletions. Preserves all RLS/GST/orders.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- GAP 1: COUPON MAXIMUM ORDER VALUE ENFORCEMENT
-- ------------------------------------------------------------------------------
ALTER TABLE public.coupons
    ADD COLUMN IF NOT EXISTS max_order_value NUMERIC(10, 2)
    CHECK (max_order_value IS NULL OR max_order_value >= 0);

CREATE OR REPLACE FUNCTION public.validate_coupon(
    p_code        TEXT,
    p_order_total NUMERIC,
    p_customer_id UUID DEFAULT NULL,
    p_items       JSONB DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
DECLARE
    v_coupon            public.coupons%ROWTYPE;
    v_customer_uses     INT := 0;
    v_eligible_subtotal NUMERIC := 0;
    v_check_subtotal    NUMERIC := 0;
    v_discount          NUMERIC := 0;
    v_has_prod_filter   BOOLEAN;
    v_has_cat_filter    BOOLEAN;
    v_item              JSONB;
    v_prod_id           UUID;
    v_cat_slug          TEXT;
    v_line_total        NUMERIC;
BEGIN
    SELECT * INTO v_coupon
    FROM public.coupons
    WHERE code = UPPER(TRIM(p_code))
      AND is_active = TRUE;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('valid', FALSE, 'error', 'Coupon code not found or inactive.');
    END IF;

    IF NOW() < v_coupon.valid_from THEN
        RETURN jsonb_build_object('valid', FALSE, 'error', 'This promotional code is not yet active.');
    END IF;

    IF v_coupon.valid_until IS NOT NULL AND NOW() > v_coupon.valid_until THEN
        RETURN jsonb_build_object('valid', FALSE, 'error', 'This promotional code has expired.');
    END IF;

    IF v_coupon.usage_limit IS NOT NULL AND v_coupon.used_count >= v_coupon.usage_limit THEN
        RETURN jsonb_build_object('valid', FALSE, 'error', 'This promotional code has reached its maximum usage limit.');
    END IF;

    -- Per-customer usage limit check
    IF v_coupon.per_customer_limit IS NOT NULL AND p_customer_id IS NOT NULL THEN
        SELECT COUNT(*) INTO v_customer_uses
        FROM public.order_coupon_redemptions r
        JOIN public.orders o ON o.id = r.order_id
        WHERE r.coupon_id = v_coupon.id
          AND (r.customer_id = p_customer_id OR o.customer_id = p_customer_id)
          AND o.payment_status = 'PAID';

        IF v_customer_uses >= v_coupon.per_customer_limit THEN
            RETURN jsonb_build_object(
                'valid', FALSE,
                'error', format('You have already redeemed this voucher the maximum %s time(s).', v_coupon.per_customer_limit)
            );
        END IF;
    END IF;

    v_has_prod_filter := v_coupon.eligible_product_ids IS NOT NULL AND cardinality(v_coupon.eligible_product_ids) > 0;
    v_has_cat_filter  := v_coupon.eligible_category_slugs IS NOT NULL AND cardinality(v_coupon.eligible_category_slugs) > 0;

    IF (v_has_prod_filter OR v_has_cat_filter) AND p_items IS NOT NULL AND jsonb_typeof(p_items) = 'array' THEN
        FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
        LOOP
            BEGIN
                v_prod_id := NULLIF(v_item->>'productId', '')::UUID;
            EXCEPTION WHEN OTHERS THEN
                v_prod_id := NULL;
            END;

            v_cat_slug := NULL;
            IF v_prod_id IS NOT NULL THEN
                SELECT category_slug INTO v_cat_slug FROM public.products WHERE id = v_prod_id;
            END IF;
            v_cat_slug := COALESCE(v_cat_slug, v_item->>'categorySlug', v_item->>'categoryId');

            v_line_total := COALESCE((v_item->>'lineTotal')::NUMERIC, (v_item->>'price')::NUMERIC * COALESCE((v_item->>'quantity')::NUMERIC, 1), 0);

            IF (v_has_prod_filter AND v_prod_id IS NOT NULL AND v_prod_id = ANY(v_coupon.eligible_product_ids))
               OR (v_has_cat_filter AND v_cat_slug IS NOT NULL AND v_cat_slug = ANY(v_coupon.eligible_category_slugs)) THEN
                v_eligible_subtotal := v_eligible_subtotal + v_line_total;
            END IF;
        END LOOP;

        IF v_eligible_subtotal <= 0 THEN
            RETURN jsonb_build_object(
                'valid', FALSE,
                'error', 'None of the items in your bag qualify for this promotional voucher.'
            );
        END IF;
    ELSE
        v_eligible_subtotal := COALESCE(p_order_total, 0);
    END IF;

    v_check_subtotal := COALESCE(p_order_total, v_eligible_subtotal);

    IF v_check_subtotal < v_coupon.min_order_value THEN
        RETURN jsonb_build_object(
            'valid', FALSE,
            'error', format('Minimum order value of ₹%s required for this code.', v_coupon.min_order_value)
        );
    END IF;

    IF v_coupon.max_order_value IS NOT NULL AND v_coupon.max_order_value > 0 AND v_check_subtotal > v_coupon.max_order_value THEN
        RETURN jsonb_build_object(
            'valid', FALSE,
            'error', format('This coupon is valid only for orders up to ₹%s.', v_coupon.max_order_value)
        );
    END IF;

    IF v_coupon.discount_type = 'PERCENTAGE' THEN
        v_discount := (v_eligible_subtotal * v_coupon.discount_value / 100.0);
        IF v_coupon.max_discount IS NOT NULL THEN
            v_discount := LEAST(v_discount, v_coupon.max_discount);
        END IF;
    ELSE
        v_discount := LEAST(v_coupon.discount_value, v_eligible_subtotal);
    END IF;

    v_discount := ROUND(GREATEST(0, v_discount), 0);

    RETURN jsonb_build_object(
        'valid', TRUE,
        'couponId', v_coupon.id,
        'coupon_id', v_coupon.id,
        'code', v_coupon.code,
        'discountType', v_coupon.discount_type,
        'discount_type', v_coupon.discount_type,
        'discountValue', v_coupon.discount_value,
        'discount_value', v_coupon.discount_value,
        'discountAmount', v_discount,
        'discount_amount', v_discount,
        'eligibleSubtotal', v_eligible_subtotal,
        'minOrderValue', v_coupon.min_order_value,
        'maxOrderValue', v_coupon.max_order_value,
        'description', v_coupon.description
    );
END;
$$;

GRANT EXECUTE ON FUNCTION public.validate_coupon(TEXT, NUMERIC, UUID, JSONB) TO anon, authenticated, service_role;

-- ------------------------------------------------------------------------------
-- GAP 2: SECURE BOOLEAN CHECK FOR UNCLAIMED GUEST ORDERS
-- Returns ONLY a boolean (zero order IDs, zero customer details, zero enum risk).
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.has_unclaimed_guest_orders()
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
DECLARE
    v_uid          UUID := auth.uid();
    v_email        TEXT;
    v_is_anonymous BOOLEAN;
    v_confirmed_at TIMESTAMPTZ;
BEGIN
    IF v_uid IS NULL THEN
        RETURN FALSE;
    END IF;

    SELECT email, COALESCE(is_anonymous, FALSE), email_confirmed_at
      INTO v_email, v_is_anonymous, v_confirmed_at
    FROM auth.users
    WHERE id = v_uid;

    IF NOT FOUND OR v_is_anonymous OR v_confirmed_at IS NULL OR v_email IS NULL OR BTRIM(v_email) = '' THEN
        RETURN FALSE;
    END IF;

    RETURN EXISTS (
        SELECT 1
        FROM public.orders o
        WHERE o.is_guest_order = TRUE
          AND o.claimed_from_guest_at IS NULL
          AND o.customer_id <> v_uid
          AND LOWER(BTRIM(COALESCE(o.guest_email, ''))) = LOWER(BTRIM(v_email))
    );
END;
$$;

REVOKE ALL ON FUNCTION public.has_unclaimed_guest_orders() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_unclaimed_guest_orders() TO authenticated, service_role;

-- ------------------------------------------------------------------------------
-- GAP 3 & GAP 5: DB-LEVEL SEQUENTIAL ORDER STATUS TRANSITION ENFORCEMENT
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.enforce_order_status_transition()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
    v_allowed TEXT[];
BEGIN
    IF NEW.order_status = OLD.order_status THEN
        RETURN NEW;
    END IF;

    v_allowed := CASE OLD.order_status
        WHEN 'PENDING_PAYMENT' THEN ARRAY['CONFIRMED', 'CANCELLED']
        WHEN 'ORDER_PLACED'    THEN ARRAY['CONFIRMED', 'CANCELLED']
        WHEN 'CONFIRMED'       THEN ARRAY['PROCESSING', 'CANCELLED']
        WHEN 'PROCESSING'      THEN ARRAY['PACKED', 'CANCELLED']
        WHEN 'PACKED'          THEN ARRAY['SHIPPED', 'CANCELLED']
        WHEN 'SHIPPED'         THEN ARRAY['OUT_FOR_DELIVERY', 'DELIVERY_FAILED']
        WHEN 'OUT_FOR_DELIVERY' THEN ARRAY['DELIVERED', 'DELIVERY_FAILED']
        WHEN 'DELIVERY_FAILED' THEN ARRAY['OUT_FOR_DELIVERY', 'RTO_INITIATED']
        WHEN 'RTO_INITIATED'   THEN ARRAY['RTO_DELIVERED']
        ELSE ARRAY[]::TEXT[]
    END;

    IF NOT (NEW.order_status = ANY(v_allowed)) THEN
        RAISE EXCEPTION 'Invalid order status transition from % to % (allowed: %)',
            OLD.order_status, NEW.order_status, COALESCE(array_to_string(v_allowed, ', '), 'none')
            USING ERRCODE = 'check_violation';
    END IF;

    IF NEW.order_status = 'DELIVERED' AND NEW.delivered_at IS NULL THEN
        NEW.delivered_at := timezone('utc', now());
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_order_status_transition ON public.orders;
CREATE TRIGGER trg_enforce_order_status_transition
    BEFORE UPDATE OF order_status ON public.orders
    FOR EACH ROW
    EXECUTE FUNCTION public.enforce_order_status_transition();

REVOKE ALL ON FUNCTION public.enforce_order_status_transition() FROM PUBLIC, anon, authenticated;

-- ------------------------------------------------------------------------------
-- GAP 4: SAFE 7-DAY OPERATIONAL ORDER ARCHIVAL (NON-DESTRUCTIVE)
-- Never deletes orders, payments, refunds, invoices, or GST records.
-- ------------------------------------------------------------------------------
ALTER TABLE public.orders
    ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS archived_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS archive_reason TEXT;

CREATE INDEX IF NOT EXISTS orders_active_archived_at_idx
    ON public.orders (archived_at, created_at DESC);

CREATE OR REPLACE FUNCTION public.archive_order(
    p_order_id UUID,
    p_reason   TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_uid   UUID := auth.uid();
    v_order public.orders%ROWTYPE;
    v_open_requests INT := 0;
BEGIN
    IF v_uid IS NULL OR NOT public.is_staff(v_uid) THEN
        RAISE EXCEPTION 'Unauthorized: staff access required to archive orders.'
            USING ERRCODE = 'insufficient_privilege';
    END IF;

    IF NOT (
        public.is_super_admin(v_uid)
        OR public.has_permission('ORDER_UPDATE_STATUS', v_uid)
        OR public.has_permission('ORDER_CANCEL', v_uid)
    ) THEN
        RAISE EXCEPTION 'Forbidden: insufficient permission to archive orders.'
            USING ERRCODE = 'insufficient_privilege';
    END IF;

    SELECT * INTO v_order
    FROM public.orders
    WHERE id = p_order_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Order not found.' USING ERRCODE = 'no_data_found';
    END IF;

    IF v_order.archived_at IS NOT NULL THEN
        RETURN jsonb_build_object('archived', TRUE, 'alreadyArchived', TRUE, 'archivedAt', v_order.archived_at);
    END IF;

    IF v_order.order_status <> 'DELIVERED' THEN
        RAISE EXCEPTION 'Only DELIVERED orders can be archived (current status: %).', v_order.order_status
            USING ERRCODE = 'check_violation';
    END IF;

    IF v_order.delivered_at IS NULL OR v_order.delivered_at > timezone('utc', now()) - interval '7 days' THEN
        RAISE EXCEPTION 'Orders can only be archived after 7 complete days from delivery.'
            USING ERRCODE = 'check_violation';
    END IF;

    SELECT COUNT(*) INTO v_open_requests
    FROM public.order_requests
    WHERE order_id = p_order_id
      AND status NOT IN ('COMPLETED', 'REJECTED', 'CANCELLED');

    IF v_open_requests > 0 THEN
        RAISE EXCEPTION 'Cannot archive order with % unresolved return/exchange request(s).', v_open_requests
            USING ERRCODE = 'check_violation';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM public.refund_transactions
        WHERE order_id = p_order_id
          AND status IN ('REQUESTED', 'PROCESSING')
    ) THEN
        RAISE EXCEPTION 'Cannot archive order with an unresolved refund transaction.'
            USING ERRCODE = 'check_violation';
    END IF;

    UPDATE public.orders
    SET archived_at = timezone('utc', now()),
        archived_by = v_uid,
        archive_reason = NULLIF(BTRIM(COALESCE(p_reason, '')), ''),
        updated_at = timezone('utc', now())
    WHERE id = p_order_id;

    RETURN jsonb_build_object(
        'archived', TRUE,
        'alreadyArchived', FALSE,
        'orderId', p_order_id
    );
END;
$$;

REVOKE ALL ON FUNCTION public.archive_order(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.archive_order(UUID, TEXT) TO authenticated, service_role;
