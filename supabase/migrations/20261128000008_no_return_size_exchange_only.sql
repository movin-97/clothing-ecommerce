-- ==============================================================================
-- ELAVIN FASHION HUB — Migration: Strict No-Return, Size-Exchange-Only &
-- Post-Dispatch Cancellation Restriction
-- Preserves all historical return, refund, RTO, and audit records.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. EXTEND ORDER_REQUESTS FOR EXCHANGE ISOLATION & LIFECYCLE
-- ------------------------------------------------------------------------------
ALTER TABLE public.order_requests
    ADD COLUMN IF NOT EXISTS product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS original_color TEXT,
    ADD COLUMN IF NOT EXISTS original_size TEXT,
    ADD COLUMN IF NOT EXISTS original_sku TEXT,
    ADD COLUMN IF NOT EXISTS replacement_courier TEXT,
    ADD COLUMN IF NOT EXISTS replacement_tracking_number TEXT,
    ADD COLUMN IF NOT EXISTS replacement_dispatched_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS exchange_completed_at TIMESTAMPTZ;

ALTER TABLE public.order_requests DROP CONSTRAINT IF EXISTS order_requests_status_check;
ALTER TABLE public.order_requests ADD CONSTRAINT order_requests_status_check CHECK (
    status IN (
        'PENDING',
        'UNDER_REVIEW',
        'APPROVED',
        'RECEIVED',
        'INSPECTED',
        'REJECTED',
        'PROCESSING',
        'REFUND_PENDING',
        'REFUND_FAILED',
        'COMPLETED',
        'EXCHANGE_REQUESTED',
        'EXCHANGE_APPROVED',
        'EXCHANGE_PICKUP_ARRANGED',
        'ORIGINAL_ITEM_RECEIVED',
        'INSPECTION_COMPLETED',
        'REPLACEMENT_PROCESSING',
        'REPLACEMENT_SHIPPED',
        'EXCHANGE_COMPLETED',
        'EXCHANGE_REJECTED',
        'EXCHANGE_CANCELLED',
        'EXCHANGE_FAILED'
    )
);

-- ------------------------------------------------------------------------------
-- 2. ENFORCE STRICT NO-RETURN, SIZE-EXCHANGE-ONLY & CANCELLATION RULES ON INSERT
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.enforce_order_request_policy()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_order           public.orders%ROWTYPE;
    v_req_item        JSONB;
    v_order_item      JSONB;
    v_matched         BOOLEAN := FALSE;
    v_req_prod_id     TEXT;
    v_req_sku         TEXT;
    v_req_color       TEXT;
    v_req_size        TEXT;
    v_req_qty         INT;
    v_target_size     TEXT;
    v_avail_stock     INT;
    v_dup_count       INT;
BEGIN
    -- Rule A: Strictly prohibit new normal product return requests
    IF NEW.request_type = 'RETURN' THEN
        RAISE EXCEPTION 'Elavin Fashion Hub does not accept normal product returns. Size exchange is the only post-delivery option.';
    END IF;

    SELECT * INTO v_order
    FROM public.orders
    WHERE id = NEW.order_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Order % not found.', NEW.order_id;
    END IF;

    IF v_order.customer_id IS DISTINCT FROM NEW.customer_id THEN
        RAISE EXCEPTION 'Unauthorized: you do not own this order.';
    END IF;

    -- Rule B: Cancellations allowed ONLY before dispatch
    IF NEW.request_type = 'CANCELLATION' THEN
        IF v_order.order_status IN (
            'SHIPPED',
            'OUT_FOR_DELIVERY',
            'DELIVERED',
            'DELIVERY_FAILED',
            'RTO_INITIATED',
            'RTO_DELIVERED',
            'RETURN_INITIATED',
            'RETURNED',
            'CANCELLED'
        ) THEN
            RAISE EXCEPTION 'This order has already been dispatched or finalized (% status) and cannot be cancelled.', v_order.order_status;
        END IF;
        RETURN NEW;
    END IF;

    -- Rule C: Size Exchange Only (must be DELIVERED, same product, same color, different available size, no duplicate active exchange)
    IF NEW.request_type = 'EXCHANGE' THEN
        IF v_order.order_status <> 'DELIVERED' THEN
            RAISE EXCEPTION 'Size exchange is available only after the order is DELIVERED (current status: %).', v_order.order_status;
        END IF;

        IF jsonb_typeof(NEW.items) <> 'array' OR jsonb_array_length(NEW.items) <> 1 THEN
            RAISE EXCEPTION 'Size exchange must specify exactly one purchased garment item.';
        END IF;

        v_req_item    := NEW.items->0;
        v_req_prod_id := TRIM(COALESCE(v_req_item->>'productId', ''));
        v_req_sku     := TRIM(COALESCE(v_req_item->>'sku', ''));
        v_req_color   := TRIM(COALESCE(v_req_item->>'selectedColor', ''));
        v_req_size    := TRIM(COALESCE(v_req_item->>'selectedSize', ''));
        v_req_qty     := GREATEST(1, COALESCE((v_req_item->>'quantity')::INT, 1));
        v_target_size := TRIM(COALESCE(NEW.requested_exchange_size, ''));

        IF v_target_size = '' THEN
            RAISE EXCEPTION 'Requested exchange size is required.';
        END IF;

        IF UPPER(v_target_size) = UPPER(v_req_size) THEN
            RAISE EXCEPTION 'Requested exchange size (%) must differ from your purchased size (%).', v_target_size, v_req_size;
        END IF;

        -- Verify purchased item belongs to this order with exact product, color & size
        IF jsonb_typeof(v_order.items) = 'array' THEN
            FOR v_order_item IN SELECT * FROM jsonb_array_elements(v_order.items)
            LOOP
                IF TRIM(COALESCE(v_order_item->>'productId', '')) = v_req_prod_id
                   AND (v_req_sku = '' OR TRIM(COALESCE(v_order_item->>'sku', '')) = v_req_sku)
                   AND LOWER(TRIM(COALESCE(v_order_item->>'selectedColor', ''))) = LOWER(v_req_color)
                   AND UPPER(TRIM(COALESCE(v_order_item->>'selectedSize', ''))) = UPPER(v_req_size)
                   AND v_req_qty <= GREATEST(1, COALESCE((v_order_item->>'quantity')::INT, 1))
                THEN
                    v_matched := TRUE;
                    EXIT;
                END IF;
            END LOOP;
        END IF;

        IF NOT v_matched THEN
            RAISE EXCEPTION 'Exchange rejected: requested product, color, or original size does not match the delivered order item.';
        END IF;

        -- Prevent duplicate simultaneous active exchange requests for the same order item
        SELECT COUNT(*) INTO v_dup_count
        FROM public.order_requests
        WHERE order_id = NEW.order_id
          AND request_type = 'EXCHANGE'
          AND status NOT IN ('REJECTED', 'COMPLETED', 'EXCHANGE_REJECTED', 'EXCHANGE_COMPLETED', 'EXCHANGE_CANCELLED', 'EXCHANGE_FAILED')
          AND TRIM(COALESCE((items->0)->>'sku', '')) = v_req_sku
          AND UPPER(TRIM(COALESCE((items->0)->>'selectedSize', ''))) = UPPER(v_req_size);

        IF v_dup_count > 0 THEN
            RAISE EXCEPTION 'An active size exchange request already exists for this garment item.';
        END IF;

        -- Verify requested replacement size is currently available in inventory
        IF v_req_sku <> '' THEN
            SELECT available_stock INTO v_avail_stock
            FROM public.inventory
            WHERE sku = v_req_sku AND UPPER(size) = UPPER(v_target_size)
            LIMIT 1;

            IF FOUND AND v_avail_stock < v_req_qty THEN
                RAISE EXCEPTION 'Requested size % is currently unavailable in inventory (available: %).', v_target_size, v_avail_stock;
            END IF;
        END IF;

        NEW.original_color := v_req_color;
        NEW.original_size  := v_req_size;
        NEW.original_sku   := NULLIF(v_req_sku, '');
        IF v_req_prod_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' THEN
            NEW.product_id := v_req_prod_id::UUID;
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_order_requests_enforce_policy ON public.order_requests;
CREATE TRIGGER trg_order_requests_enforce_policy
    BEFORE INSERT ON public.order_requests
    FOR EACH ROW
    EXECUTE FUNCTION public.enforce_order_request_policy();

-- ------------------------------------------------------------------------------
-- 3. BLOCK POST-DISPATCH CANCELLATIONS & NEW RETURN STATUSES ON PUBLIC.ORDERS
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.enforce_orders_status_policy()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    IF NEW.order_status IS DISTINCT FROM OLD.order_status THEN
        IF OLD.order_status IN (
            'SHIPPED',
            'OUT_FOR_DELIVERY',
            'DELIVERED',
            'DELIVERY_FAILED',
            'RTO_INITIATED',
            'RTO_DELIVERED'
        ) AND NEW.order_status = 'CANCELLED' THEN
            RAISE EXCEPTION 'Post-dispatch cancellation prohibited: order in % status cannot be cancelled.', OLD.order_status;
        END IF;

        IF NEW.order_status IN ('RETURN_INITIATED', 'RETURNED') THEN
            RAISE EXCEPTION 'Normal product returns are disabled. Size exchange is the only post-delivery resolution.';
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_orders_enforce_status_policy ON public.orders;
CREATE TRIGGER trg_orders_enforce_status_policy
    BEFORE UPDATE OF order_status ON public.orders
    FOR EACH ROW
    EXECUTE FUNCTION public.enforce_orders_status_policy();

-- ------------------------------------------------------------------------------
-- 4. UPDATE cancel_order_admin_atomic MESSAGE & DISPATCH GUARD
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.cancel_order_admin_atomic(
    p_order_id UUID,
    p_reason   TEXT,
    p_actor_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_user_id    UUID;
    v_order      public.orders%ROWTYPE;
    v_item       JSONB;
    v_sku        TEXT;
    v_size       TEXT;
    v_qty        INT;
    v_prev_stock INT;
    v_new_stock  INT;
    v_prod_id    UUID;
    v_now        TIMESTAMPTZ := timezone('utc', now());
    v_clean_reason TEXT := TRIM(COALESCE(p_reason, ''));
BEGIN
    IF auth.role() = 'service_role' THEN
        v_user_id := COALESCE(p_actor_id, auth.uid());
    ELSE
        v_user_id := auth.uid();
        IF v_user_id IS NULL THEN
            RAISE EXCEPTION 'Unauthorized: authentication required';
        END IF;
        IF NOT public.has_permission('ORDER_CANCEL', v_user_id) THEN
            RAISE EXCEPTION 'Forbidden: caller lacks ORDER_CANCEL permission';
        END IF;
    END IF;

    IF length(v_clean_reason) < 3 THEN
        RAISE EXCEPTION 'Cancellation reason is mandatory and must be descriptive.';
    END IF;

    SELECT * INTO v_order
    FROM public.orders
    WHERE id = p_order_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Order % not found.', p_order_id;
    END IF;

    IF v_order.order_status = 'CANCELLED' THEN
        RAISE EXCEPTION 'Order is already cancelled.';
    END IF;

    IF v_order.order_status IN ('SHIPPED', 'OUT_FOR_DELIVERY', 'DELIVERED', 'DELIVERY_FAILED', 'RTO_INITIATED', 'RTO_DELIVERED', 'RETURN_INITIATED', 'RETURNED') THEN
        RAISE EXCEPTION 'This order has already been dispatched (% status) and cannot be cancelled.', v_order.order_status;
    END IF;

    -- Restore inventory if order had committed stock (PAID or allocated/packed)
    IF (v_order.payment_status = 'PAID' OR v_order.order_status IN ('CONFIRMED', 'PROCESSING', 'ALLOCATED', 'PACKED'))
       AND jsonb_typeof(v_order.items) = 'array' THEN
        FOR v_item IN SELECT * FROM jsonb_array_elements(v_order.items)
        LOOP
            v_sku  := UPPER(TRIM(COALESCE(v_item->>'sku', '')));
            v_size := TRIM(COALESCE(v_item->>'selectedSize', ''));
            v_qty  := GREATEST(0, COALESCE((v_item->>'quantity')::INT, 0));

            IF v_sku <> '' AND v_size <> '' AND v_qty > 0 THEN
                SELECT available_stock, product_id
                INTO v_prev_stock, v_prod_id
                FROM public.inventory
                WHERE sku = v_sku AND size = v_size
                FOR UPDATE;

                IF FOUND THEN
                    UPDATE public.inventory
                    SET available_stock = available_stock + v_qty,
                        updated_at = v_now
                    WHERE sku = v_sku AND size = v_size
                    RETURNING available_stock INTO v_new_stock;

                    INSERT INTO public.stock_movements (
                        sku, product_id, movement_type, quantity_change,
                        previous_stock, new_stock, reference_id,
                        reason, notes, staff_id
                    ) VALUES (
                        v_sku, v_prod_id, 'REVERSAL', v_qty,
                        v_prev_stock, v_new_stock, p_order_id::TEXT,
                        'Order cancelled inventory restoration',
                        v_clean_reason, v_user_id
                    );
                END IF;
            END IF;
        END LOOP;
    END IF;

    UPDATE public.orders
    SET
        order_status              = 'CANCELLED',
        cancellation_reason       = v_clean_reason,
        cancellation_requested_at = v_now,
        cancelled_by              = v_user_id,
        cancelled_at              = v_now,
        refund_status             = CASE WHEN v_order.payment_status = 'PAID' THEN 'REQUESTED' ELSE refund_status END,
        refund_amount             = CASE WHEN v_order.payment_status = 'PAID' THEN v_order.estimated_total ELSE refund_amount END,
        refund_notes              = CASE WHEN v_order.payment_status = 'PAID' THEN 'Refund initiated following administrative pre-dispatch cancellation: ' || v_clean_reason ELSE refund_notes END,
        updated_at                = v_now
    WHERE id = p_order_id;

    INSERT INTO public.order_status_history (
        order_id, status, title, description, created_by
    ) VALUES (
        p_order_id,
        'CANCELLED',
        'Order Cancelled',
        'Reason: ' || v_clean_reason,
        v_user_id
    );

    IF v_order.customer_id IS NOT NULL THEN
        INSERT INTO public.customer_notifications (
            user_id, order_id, title, message, type
        ) VALUES (
            v_order.customer_id,
            p_order_id,
            'Order Cancelled',
            'Your order #' || COALESCE(v_order.order_number, UPPER(LEFT(p_order_id::TEXT, 8))) || ' has been cancelled prior to dispatch. Reason: ' || v_clean_reason ||
            CASE WHEN v_order.payment_status = 'PAID' THEN '. Refund of ₹' || v_order.estimated_total || ' is queued for processing.' ELSE '' END,
            'ORDER_CANCELLED'
        );
    END IF;

    PERFORM public.log_admin_audit_event(
        'ORDER_CANCELLED_ADMIN',
        'orders',
        p_order_id::TEXT,
        jsonb_build_object('reason', v_clean_reason, 'refund_queued', v_order.payment_status = 'PAID'),
        v_user_id
    );

    RETURN jsonb_build_object(
        'success', TRUE,
        'orderId', p_order_id,
        'refundQueued', v_order.payment_status = 'PAID'
    );
END;
$$;

-- ------------------------------------------------------------------------------
-- 5. ATOMIC REPLACEMENT DISPATCH RPC FOR APPROVED SIZE EXCHANGES
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.dispatch_exchange_replacement_atomic(
    p_request_id      UUID,
    p_courier_name    TEXT,
    p_tracking_number TEXT,
    p_actor_id        UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_user_id    UUID;
    v_req        public.order_requests%ROWTYPE;
    v_qty        INT := 1;
    v_sku        TEXT;
    v_size       TEXT;
    v_prev_avail INT;
    v_prev_res   INT;
    v_prod_id    UUID;
    v_now        TIMESTAMPTZ := timezone('utc', now());
BEGIN
    IF auth.role() = 'service_role' THEN
        v_user_id := COALESCE(p_actor_id, auth.uid());
    ELSE
        v_user_id := auth.uid();
        IF v_user_id IS NULL THEN
            RAISE EXCEPTION 'Unauthorized: authentication required';
        END IF;
        IF NOT public.has_permission('EXCHANGE_MANAGE', v_user_id) THEN
            RAISE EXCEPTION 'Forbidden: caller lacks EXCHANGE_MANAGE permission';
        END IF;
    END IF;

    IF TRIM(COALESCE(p_courier_name, '')) = '' OR TRIM(COALESCE(p_tracking_number, '')) = '' THEN
        RAISE EXCEPTION 'Courier name and tracking number are required for replacement dispatch.';
    END IF;

    SELECT * INTO v_req
    FROM public.order_requests
    WHERE id = p_request_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Exchange request % not found.', p_request_id;
    END IF;

    IF v_req.request_type <> 'EXCHANGE' THEN
        RAISE EXCEPTION 'Request % is not a size exchange.', p_request_id;
    END IF;

    IF v_req.replacement_dispatched_at IS NOT NULL OR v_req.status IN ('REPLACEMENT_SHIPPED', 'COMPLETED', 'EXCHANGE_COMPLETED') THEN
        RAISE EXCEPTION 'Replacement for exchange % has already been dispatched.', p_request_id;
    END IF;

    IF v_req.status NOT IN ('APPROVED', 'EXCHANGE_APPROVED', 'RECEIVED', 'ORIGINAL_ITEM_RECEIVED', 'INSPECTED', 'INSPECTION_COMPLETED', 'PROCESSING', 'REPLACEMENT_PROCESSING') THEN
        RAISE EXCEPTION 'Exchange request % must be approved before replacement dispatch (current status: %).', p_request_id, v_req.status;
    END IF;

    v_sku  := TRIM(COALESCE(v_req.replacement_sku, (v_req.items->0)->>'sku', ''));
    v_size := TRIM(COALESCE(v_req.replacement_size, v_req.requested_exchange_size, ''));
    v_qty  := GREATEST(1, COALESCE(((v_req.items->0)->>'quantity')::INT, 1));

    IF v_sku <> '' AND v_size <> '' THEN
        SELECT available_stock, reserved_stock, product_id
        INTO v_prev_avail, v_prev_res, v_prod_id
        FROM public.inventory
        WHERE sku = v_sku AND size = v_size
        FOR UPDATE;

        IF FOUND THEN
            IF v_prev_res >= v_qty THEN
                UPDATE public.inventory
                SET reserved_stock = reserved_stock - v_qty,
                    updated_at = v_now
                WHERE sku = v_sku AND size = v_size;
            ELSIF v_prev_avail >= v_qty THEN
                UPDATE public.inventory
                SET available_stock = available_stock - v_qty,
                    updated_at = v_now
                WHERE sku = v_sku AND size = v_size;
            ELSE
                RAISE EXCEPTION 'Insufficient reserved or available stock for replacement SKU=% SIZE=%', v_sku, v_size;
            END IF;

            INSERT INTO public.stock_movements (
                sku, product_id, movement_type, quantity_change,
                previous_stock, new_stock, reference_id,
                reason, notes, staff_id
            ) VALUES (
                v_sku, v_prod_id, 'SALE_DISPATCH', -v_qty,
                v_prev_avail, v_prev_avail, p_request_id::TEXT,
                'Size exchange replacement dispatched',
                'Courier: ' || TRIM(p_courier_name) || ' AWB: ' || UPPER(TRIM(p_tracking_number)),
                v_user_id
            );
        END IF;
    END IF;

    UPDATE public.order_requests
    SET status                      = 'REPLACEMENT_SHIPPED',
        replacement_courier         = TRIM(p_courier_name),
        replacement_tracking_number = UPPER(TRIM(p_tracking_number)),
        replacement_dispatched_at   = v_now,
        updated_at                  = v_now
    WHERE id = p_request_id;

    IF v_req.customer_id IS NOT NULL THEN
        INSERT INTO public.customer_notifications (
            user_id, order_id, title, message, type
        ) VALUES (
            v_req.customer_id,
            v_req.order_id,
            'Size Exchange Replacement Dispatched',
            'Your size exchange replacement (Size ' || v_size || ') has been dispatched via ' || TRIM(p_courier_name) || ' (AWB: ' || UPPER(TRIM(p_tracking_number)) || ').',
            'EXCHANGE_DISPATCHED'
        );
    END IF;

    PERFORM public.log_admin_audit_event(
        'EXCHANGE_REPLACEMENT_DISPATCHED',
        'order_requests',
        p_request_id::TEXT,
        jsonb_build_object('courier', TRIM(p_courier_name), 'tracking', UPPER(TRIM(p_tracking_number)), 'size', v_size),
        v_user_id
    );

    RETURN jsonb_build_object('success', TRUE, 'request_id', p_request_id, 'status', 'REPLACEMENT_SHIPPED');
END;
$$;
