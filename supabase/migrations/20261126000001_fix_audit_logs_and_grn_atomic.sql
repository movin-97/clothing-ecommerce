-- ==============================================================================
-- ATELIER WOMEN — Database Migration 20261126000001
-- Fixes:
-- 1. audit_logs schema: add actor_id and actor_role columns
-- 2. log_admin_audit_event: update function to write actor_id, actor_role, and user_id
-- 3. record_goods_receipt_atomic: robust product_id resolution across PO items,
--    inventory, and products table (handling size suffixes and prefix matches)
-- 4. products: add rating and review_count columns
-- 5. product_reviews: create table, verified purchase validator function,
--    RLS policies, and automatic rating aggregation trigger
-- ==============================================================================

-- 1. AUDIT LOGS COLUMN ADDITIONS
ALTER TABLE public.audit_logs 
    ADD COLUMN IF NOT EXISTS actor_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS actor_role TEXT;

CREATE INDEX IF NOT EXISTS idx_audit_logs_actor ON public.audit_logs(actor_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON public.audit_logs(action);
CREATE INDEX IF NOT EXISTS idx_audit_logs_entity ON public.audit_logs(entity_type, entity_id);

-- 2. REVISE log_admin_audit_event RPC
DROP FUNCTION IF EXISTS public.log_admin_audit_event(TEXT, TEXT, TEXT, JSONB, UUID);
CREATE OR REPLACE FUNCTION public.log_admin_audit_event(
    p_action      TEXT,
    p_entity_type TEXT,
    p_entity_id   TEXT    DEFAULT NULL,
    p_metadata    JSONB   DEFAULT '{}'::jsonb,
    p_actor_id    UUID    DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id UUID;
    v_role    TEXT;
BEGIN
    -- Determine authentic caller
    v_user_id := COALESCE(p_actor_id, auth.uid());

    -- Derive caller role
    IF v_user_id IS NOT NULL THEN
        SELECT role INTO v_role
        FROM public.staff_roles
        WHERE user_id = v_user_id
          AND is_active = TRUE
        ORDER BY
            CASE role
                WHEN 'SuperAdmin'         THEN 1
                WHEN 'ProductManager'     THEN 2
                WHEN 'InventoryManager'   THEN 3
                WHEN 'OrderManager'       THEN 4
                WHEN 'FinanceManager'     THEN 5
                WHEN 'MarketingManager'   THEN 6
                WHEN 'ProcurementManager' THEN 7
                WHEN 'CustomerSupport'    THEN 8
                WHEN 'Analyst'            THEN 9
                ELSE                          10
            END
        LIMIT 1;
    ELSE
        v_role := 'ServiceRole';
    END IF;

    -- Insert trusted audit record (all actor fields populated)
    INSERT INTO public.audit_logs (
        user_id,
        actor_id,
        actor_role,
        action,
        entity_type,
        entity_id,
        metadata,
        created_at
    ) VALUES (
        v_user_id,
        v_user_id,
        COALESCE(v_role, 'Unknown'),
        p_action,
        p_entity_type,
        p_entity_id,
        COALESCE(p_metadata, '{}'::jsonb),
        timezone('utc', now())
    );
END;
$$;

REVOKE ALL ON FUNCTION public.log_admin_audit_event(TEXT, TEXT, TEXT, JSONB, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.log_admin_audit_event(TEXT, TEXT, TEXT, JSONB, UUID)
    TO authenticated, service_role;

-- 3. REVISE record_goods_receipt_atomic RPC
DROP FUNCTION IF EXISTS public.record_goods_receipt_atomic(UUID, UUID, TEXT, DATE, TEXT, JSONB);
CREATE OR REPLACE FUNCTION public.record_goods_receipt_atomic(
    p_po_id            UUID,
    p_vendor_id        UUID,
    p_grn_number       TEXT,
    p_received_date    DATE,
    p_inspection_notes TEXT,
    p_items            JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id            UUID;
    v_caller_role        TEXT;
    v_po_status          TEXT;
    v_grn_id             UUID;
    v_item               JSONB;
    v_po_item_id         UUID;
    v_sku                TEXT;
    v_size               TEXT;
    v_product_id         UUID;
    v_po_item_product_id UUID;
    v_received_qty       INT;
    v_accepted_qty       INT;
    v_damaged_qty        INT;
    v_rejected_qty       INT;
    v_ordered_qty        INT;
    v_prev_received_qty  INT;
    v_remaining_qty      INT;
    v_po_item_po_id      UUID;
    v_prev_stock         INT;
    v_new_stock          INT;
    v_total_ordered      INT;
    v_total_received     INT;
BEGIN
    -- 1. Authorization check
    v_user_id := auth.uid();
    IF v_user_id IS NOT NULL THEN
        SELECT role INTO v_caller_role
        FROM public.staff_roles
        WHERE user_id = v_user_id AND is_active = TRUE
        LIMIT 1;

        IF v_caller_role IS NULL OR v_caller_role NOT IN ('SuperAdmin', 'ProcurementManager', 'InventoryManager') THEN
            RAISE EXCEPTION 'Access denied: caller does not possess PROCUREMENT_RECEIVE permission';
        END IF;
    END IF;

    -- 2. Purchase order validation
    SELECT status INTO v_po_status
    FROM public.purchase_orders
    WHERE id = p_po_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Purchase order % not found', p_po_id;
    END IF;

    IF v_po_status NOT IN ('ORDERED', 'APPROVED', 'ISSUED', 'PARTIALLY_RECEIVED', 'PENDING') THEN
        RAISE EXCEPTION 'Cannot record goods receipt against purchase order in status %', v_po_status;
    END IF;

    -- 3. Create GRN header record
    INSERT INTO public.goods_receipts (
        grn_number,
        po_id,
        vendor_id,
        received_date,
        inspection_notes,
        created_at
    ) VALUES (
        TRIM(p_grn_number),
        p_po_id,
        p_vendor_id,
        COALESCE(p_received_date, CURRENT_DATE),
        p_inspection_notes,
        timezone('utc', now())
    )
    RETURNING id INTO v_grn_id;

    -- 4. Process line items
    FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
    LOOP
        v_po_item_id   := (v_item->>'poItemId')::UUID;
        v_sku          := UPPER(TRIM(v_item->>'sku'));
        v_size         := UPPER(TRIM(v_item->>'size'));
        v_product_id   := NULL;
        IF v_item->>'productId' IS NOT NULL AND v_item->>'productId' != '' AND v_item->>'productId' != 'null' THEN
            v_product_id := (v_item->>'productId')::UUID;
        END IF;

        v_received_qty := COALESCE((v_item->>'receivedQty')::INT, 0);
        v_accepted_qty := COALESCE((v_item->>'acceptedQty')::INT, 0);
        v_damaged_qty  := COALESCE((v_item->>'damagedQty')::INT, 0);
        v_rejected_qty := COALESCE((v_item->>'rejectedQty')::INT, 0);

        IF v_received_qty <= 0 THEN
            RAISE EXCEPTION 'Received quantity must be positive for SKU % (received: %)', v_sku, v_received_qty;
        END IF;

        IF v_accepted_qty < 0 OR v_damaged_qty < 0 OR v_rejected_qty < 0 THEN
            RAISE EXCEPTION 'Accepted, damaged, and rejected quantities cannot be negative for SKU %', v_sku;
        END IF;

        IF (v_accepted_qty + v_damaged_qty + v_rejected_qty) != v_received_qty THEN
            RAISE EXCEPTION 'Quantity breakdown mismatch for SKU %: accepted(%) + damaged(%) + rejected(%) = %, expected %',
                v_sku, v_accepted_qty, v_damaged_qty, v_rejected_qty,
                (v_accepted_qty + v_damaged_qty + v_rejected_qty), v_received_qty;
        END IF;

        -- Validate PO item relationship
        v_po_item_product_id := NULL;
        IF v_po_item_id IS NOT NULL THEN
            SELECT po_id, product_id, ordered_quantity, received_quantity
            INTO v_po_item_po_id, v_po_item_product_id, v_ordered_qty, v_prev_received_qty
            FROM public.purchase_order_items
            WHERE id = v_po_item_id
            FOR UPDATE;

            IF NOT FOUND THEN
                RAISE EXCEPTION 'Purchase order item % not found', v_po_item_id;
            END IF;

            IF v_po_item_po_id != p_po_id THEN
                RAISE EXCEPTION 'PO item % does not belong to purchase order %', v_po_item_id, p_po_id;
            END IF;

            v_remaining_qty := v_ordered_qty - v_prev_received_qty;
            IF v_received_qty > v_remaining_qty THEN
                RAISE EXCEPTION 'Over-receipt prohibited for SKU %: received % exceeds remaining quantity % (ordered=%, already received=%)',
                    v_sku, v_received_qty, v_remaining_qty, v_ordered_qty, v_prev_received_qty;
            END IF;

            UPDATE public.purchase_order_items
            SET received_quantity = received_quantity + v_received_qty
            WHERE id = v_po_item_id;
        END IF;

        -- Insert GRN line item
        INSERT INTO public.goods_receipt_items (
            grn_id, po_item_id, sku, received_quantity,
            accepted_quantity, damaged_quantity, rejected_quantity,
            rejection_reason
        ) VALUES (
            v_grn_id, v_po_item_id, v_sku, v_received_qty,
            v_accepted_qty, v_damaged_qty, v_rejected_qty,
            v_item->>'rejectionReason'
        );

        -- Restock accepted inventory atomically
        IF v_accepted_qty > 0 THEN
            -- Resolve product_id through comprehensive cascading search
            IF v_product_id IS NULL AND v_po_item_product_id IS NOT NULL THEN
                v_product_id := v_po_item_product_id;
            END IF;

            IF v_product_id IS NULL THEN
                SELECT product_id INTO v_product_id
                FROM public.inventory
                WHERE sku = v_sku AND size = v_size
                LIMIT 1;
            END IF;

            IF v_product_id IS NULL THEN
                SELECT product_id INTO v_product_id
                FROM public.inventory
                WHERE sku = v_sku
                LIMIT 1;
            END IF;

            IF v_product_id IS NULL THEN
                SELECT id INTO v_product_id
                FROM public.products
                WHERE sku = v_sku
                LIMIT 1;
            END IF;

            -- Try removing size suffix (e.g. SKU-AW-001-S -> SKU-AW-001)
            IF v_product_id IS NULL THEN
                SELECT id INTO v_product_id
                FROM public.products
                WHERE sku = REGEXP_REPLACE(v_sku, '-[A-Za-z0-9]+$', '')
                LIMIT 1;
            END IF;

            -- Try prefix matching
            IF v_product_id IS NULL THEN
                SELECT id INTO v_product_id
                FROM public.products
                WHERE v_sku LIKE (sku || '%')
                ORDER BY length(sku) DESC
                LIMIT 1;
            END IF;

            -- Try product name matching if provided
            IF v_product_id IS NULL AND v_item->>'productName' IS NOT NULL THEN
                SELECT id INTO v_product_id
                FROM public.products
                WHERE name ILIKE TRIM(v_item->>'productName')
                LIMIT 1;
            END IF;

            IF v_product_id IS NULL THEN
                RAISE EXCEPTION 'Cannot record goods receipt: SKU % is not mapped to any catalog product.', v_sku;
            END IF;

            -- Lock and update inventory row
            SELECT available_stock
            INTO v_prev_stock
            FROM public.inventory
            WHERE sku = v_sku AND size = v_size
            FOR UPDATE;

            IF FOUND THEN
                UPDATE public.inventory
                SET
                    available_stock = available_stock + v_accepted_qty,
                    product_id      = COALESCE(product_id, v_product_id),
                    updated_at      = timezone('utc', now())
                WHERE sku = v_sku AND size = v_size
                RETURNING available_stock INTO v_new_stock;
            ELSE
                v_prev_stock := 0;
                v_new_stock  := v_accepted_qty;

                INSERT INTO public.inventory (
                    sku, size, product_id, available_stock, reserved_stock, safety_stock
                ) VALUES (
                    v_sku, v_size, v_product_id, v_accepted_qty, 0, 5
                );
            END IF;

            -- Immutable stock movement audit log
            INSERT INTO public.stock_movements (
                sku, product_id, movement_type, quantity_change,
                previous_stock, new_stock, reference_id,
                reason, notes, staff_id
            ) VALUES (
                v_sku, v_product_id, 'PURCHASE_RECEIPT', v_accepted_qty,
                v_prev_stock, v_new_stock, v_grn_id::TEXT,
                'GRN receipt: ' || TRIM(p_grn_number),
                p_inspection_notes, v_user_id
            );
        END IF;
    END LOOP;

    -- 5. Recompute PO status
    SELECT
        COALESCE(SUM(ordered_quantity), 0),
        COALESCE(SUM(received_quantity), 0)
    INTO v_total_ordered, v_total_received
    FROM public.purchase_order_items
    WHERE po_id = p_po_id;

    UPDATE public.purchase_orders
    SET
        status     = CASE
                         WHEN v_total_received >= v_total_ordered THEN 'FULLY_RECEIVED'
                         WHEN v_total_received > 0                THEN 'PARTIALLY_RECEIVED'
                         ELSE                                          status
                     END,
        updated_at = timezone('utc', now())
    WHERE id = p_po_id;

    -- 6. Audit event
    PERFORM public.log_admin_audit_event(
        'GOODS_RECEIPT_CREATE',
        'GOODS_RECEIPT',
        v_grn_id::TEXT,
        jsonb_build_object(
            'grnNumber', p_grn_number,
            'poId', p_po_id,
            'vendorId', p_vendor_id,
            'notes', p_inspection_notes
        ),
        v_user_id
    );

    RETURN jsonb_build_object(
        'grn_id', v_grn_id,
        'grn_number', p_grn_number
    );
END;
$$;

REVOKE ALL ON FUNCTION public.record_goods_receipt_atomic(UUID, UUID, TEXT, DATE, TEXT, JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_goods_receipt_atomic(UUID, UUID, TEXT, DATE, TEXT, JSONB)
    TO authenticated, service_role;

-- 4. PRODUCTS: ADD RATING & REVIEW_COUNT COLUMNS
ALTER TABLE public.products
    ADD COLUMN IF NOT EXISTS rating NUMERIC(3, 2) NOT NULL DEFAULT 0.00,
    ADD COLUMN IF NOT EXISTS review_count INT NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_products_rating ON public.products(rating DESC);

-- 5. PRODUCT REVIEWS TABLE & VERIFIED PURCHASE ENFORCEMENT
CREATE TABLE IF NOT EXISTS public.product_reviews (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    order_id UUID REFERENCES public.orders(id) ON DELETE SET NULL,
    rating INT NOT NULL CHECK (rating >= 1 AND rating <= 5),
    title TEXT NOT NULL CHECK (length(trim(title)) > 0),
    comment TEXT NOT NULL CHECK (length(trim(comment)) > 0),
    author_name TEXT NOT NULL,
    verified_purchase BOOLEAN NOT NULL DEFAULT TRUE,
    status TEXT NOT NULL DEFAULT 'APPROVED' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    CONSTRAINT uq_product_reviews_user_product UNIQUE (product_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_product_reviews_product ON public.product_reviews(product_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_product_reviews_user ON public.product_reviews(user_id);
CREATE INDEX IF NOT EXISTS idx_product_reviews_status ON public.product_reviews(status);

-- Verified purchase validator function (PostgreSQL RLS Level)
CREATE OR REPLACE FUNCTION public.can_review_product(p_user_id UUID, p_product_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF p_user_id IS NULL OR p_product_id IS NULL THEN
        RETURN FALSE;
    END IF;

    -- Staff can submit editorial reviews if needed
    IF public.is_staff(p_user_id) THEN
        RETURN TRUE;
    END IF;

    -- Customer must have a paid/delivered order containing this product
    RETURN EXISTS (
        SELECT 1
        FROM public.orders o
        CROSS JOIN LATERAL jsonb_array_elements(o.items) AS item
        WHERE o.customer_id = p_user_id
          AND o.payment_status = 'PAID'
          AND (
              (item->>'productId') = p_product_id::TEXT
              OR (item->>'productId') IN (SELECT id::TEXT FROM public.products WHERE id = p_product_id)
              OR (item->>'productSlug') IN (SELECT slug FROM public.products WHERE id = p_product_id)
          )
    );
END;
$$;

-- Enable RLS on product_reviews
ALTER TABLE public.product_reviews ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can view approved reviews" ON public.product_reviews;
CREATE POLICY "Public can view approved reviews"
    ON public.product_reviews
    FOR SELECT
    USING (
        status = 'APPROVED'
        OR auth.uid() = user_id
        OR public.is_staff(auth.uid())
    );

DROP POLICY IF EXISTS "Verified customers can submit reviews" ON public.product_reviews;
CREATE POLICY "Verified customers can submit reviews"
    ON public.product_reviews
    FOR INSERT
    WITH CHECK (
        auth.uid() = user_id
        AND public.can_review_product(auth.uid(), product_id)
    );

DROP POLICY IF EXISTS "Authors can update own reviews" ON public.product_reviews;
CREATE POLICY "Authors can update own reviews"
    ON public.product_reviews
    FOR UPDATE
    USING (auth.uid() = user_id OR public.is_staff(auth.uid()))
    WITH CHECK (auth.uid() = user_id OR public.is_staff(auth.uid()));

DROP POLICY IF EXISTS "Staff can moderate reviews" ON public.product_reviews;
CREATE POLICY "Staff can moderate reviews"
    ON public.product_reviews
    FOR DELETE
    USING (auth.uid() = user_id OR public.is_staff(auth.uid()));

-- Trigger to recompute product rating and review count
CREATE OR REPLACE FUNCTION public.recompute_product_rating()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_prod_id UUID;
    v_avg NUMERIC(3, 2);
    v_count INT;
BEGIN
    v_prod_id := COALESCE(NEW.product_id, OLD.product_id);

    SELECT
        COALESCE(ROUND(AVG(rating)::NUMERIC, 2), 0.00),
        COUNT(*)::INT
    INTO v_avg, v_count
    FROM public.product_reviews
    WHERE product_id = v_prod_id AND status = 'APPROVED';

    UPDATE public.products
    SET
        rating = v_avg,
        review_count = v_count,
        updated_at = timezone('utc', now())
    WHERE id = v_prod_id;

    RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_recompute_product_rating ON public.product_reviews;
CREATE TRIGGER trg_recompute_product_rating
    AFTER INSERT OR UPDATE OR DELETE ON public.product_reviews
    FOR EACH ROW
    EXECUTE FUNCTION public.recompute_product_rating();
