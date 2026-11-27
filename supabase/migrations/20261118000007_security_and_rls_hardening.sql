-- ==============================================================================
-- ATELIER WOMEN — Migration 000007: Security Hardening & RLS Remediation (HARDENED)
-- Resolves: SEC-01 (audit_logs INSERT), SEC-02 (is_active bypass),
--           WKF-03 (atomic GRN + stock adjust with granular permissions & over-receipt checks),
--           WKF-01 (atomic return QC restock & exchange reservation idempotency),
--           INT-01 (idempotent coupon usage ledger & server validation),
--           STO-01 (supplier-invoices private bucket),
--           TAX-01 (invoice sequence), AUT-01 (staff is_active column present)
-- ==============================================================================

-- ==============================================================================
-- SECTION 1 — FIX SEC-02 & Schema Consistency: RBAC Helper Functions & Overloads
-- Resolves signature mismatch between is_staff(), has_role(), is_super_admin()
-- Supports both 0-arg (auth.uid()) and explicit user_uid arguments.
-- Enforces is_active = TRUE and granular permissions via has_permission().
-- ==============================================================================

-- 1A. is_staff() 0-arg and 1-arg distinct signatures (prevents SQLSTATE 42725 ambiguity)
CREATE OR REPLACE FUNCTION public.is_staff()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.staff_roles
    WHERE user_id = auth.uid()
      AND is_active = TRUE
  );
$$;

CREATE OR REPLACE FUNCTION public.is_staff(user_uid UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.staff_roles
    WHERE user_id = user_uid
      AND is_active = TRUE
  );
$$;

-- 1B. has_role(required_role) 1-arg and has_role(required_role, user_uid) 2-arg (no DEFAULT to prevent ambiguity)
CREATE OR REPLACE FUNCTION public.has_role(required_role TEXT)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.staff_roles
    WHERE user_id = auth.uid()
      AND is_active = TRUE
      AND (role = required_role OR role = 'SuperAdmin')
  );
$$;

CREATE OR REPLACE FUNCTION public.has_role(required_role TEXT, user_uid UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.staff_roles
    WHERE user_id = user_uid
      AND is_active = TRUE
      AND (role = required_role OR role = 'SuperAdmin')
  );
$$;

-- 1C. has_role(user_uid, required_role) overload for reversed parameter callers
CREATE OR REPLACE FUNCTION public.has_role(user_uid UUID, required_role TEXT)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT public.has_role(required_role, user_uid);
$$;

-- 1D. is_super_admin() 0-arg and is_super_admin(user_uid) 1-arg
CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.staff_roles
    WHERE user_id = auth.uid()
      AND is_active = TRUE
      AND role = 'SuperAdmin'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_super_admin(user_uid UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.staff_roles
    WHERE user_id = user_uid
      AND is_active = TRUE
      AND role = 'SuperAdmin'
  );
$$;

-- 1E. has_permission(required_permission) 1-arg and has_permission(required_permission, user_uid) 2-arg
CREATE OR REPLACE FUNCTION public.has_permission(required_permission TEXT)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.staff_roles
    WHERE user_id = auth.uid()
      AND is_active = TRUE
      AND (
          role = 'SuperAdmin'
          OR required_permission = ANY(permissions)
      )
  );
$$;

CREATE OR REPLACE FUNCTION public.has_permission(required_permission TEXT, user_uid UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.staff_roles
    WHERE user_id = user_uid
      AND is_active = TRUE
      AND (
          role = 'SuperAdmin'
          OR required_permission = ANY(permissions)
      )
  );
$$;

-- Overload for has_permission(user_uid, required_permission)
CREATE OR REPLACE FUNCTION public.has_permission(user_uid UUID, required_permission TEXT)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT public.has_permission(required_permission, user_uid);
$$;

GRANT EXECUTE ON FUNCTION public.is_staff() TO authenticated, anon, service_role;
GRANT EXECUTE ON FUNCTION public.is_staff(UUID) TO authenticated, anon, service_role;
GRANT EXECUTE ON FUNCTION public.has_role(TEXT) TO authenticated, anon, service_role;
GRANT EXECUTE ON FUNCTION public.has_role(TEXT, UUID) TO authenticated, anon, service_role;
GRANT EXECUTE ON FUNCTION public.has_role(UUID, TEXT) TO authenticated, anon, service_role;
GRANT EXECUTE ON FUNCTION public.is_super_admin() TO authenticated, anon, service_role;
GRANT EXECUTE ON FUNCTION public.is_super_admin(UUID) TO authenticated, anon, service_role;
GRANT EXECUTE ON FUNCTION public.has_permission(TEXT) TO authenticated, anon, service_role;
GRANT EXECUTE ON FUNCTION public.has_permission(TEXT, UUID) TO authenticated, anon, service_role;
GRANT EXECUTE ON FUNCTION public.has_permission(UUID, TEXT) TO authenticated, anon, service_role;

-- ==============================================================================
-- SECTION 2 — Schema Consistency: Extend staff_roles.role Check Constraint
-- Adds ProcurementManager and Analyst to the 7 initial roles.
-- ==============================================================================

ALTER TABLE public.staff_roles DROP CONSTRAINT IF EXISTS staff_roles_role_check;
ALTER TABLE public.staff_roles ADD CONSTRAINT staff_roles_role_check CHECK (role IN (
    'SuperAdmin',
    'ProductManager',
    'InventoryManager',
    'OrderManager',
    'FinanceManager',
    'MarketingManager',
    'ProcurementManager',
    'CustomerSupport',
    'Analyst'
));

-- Ensure is_active column is present with default TRUE and index
ALTER TABLE public.staff_roles
    ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;
CREATE INDEX IF NOT EXISTS idx_staff_roles_active ON public.staff_roles(user_id, is_active);

-- ==============================================================================
-- SECTION 3 — Schema Consistency: Extend orders & order_requests Constraints
-- Adds RETURN_INITIATED, RETURNED, and RTO states to orders.order_status
-- Ensures order_requests has replacement_sku, replacement_size, notes, refund_status
-- ==============================================================================

ALTER TABLE public.orders DROP CONSTRAINT IF EXISTS orders_order_status_check;
ALTER TABLE public.orders ADD CONSTRAINT orders_order_status_check CHECK (order_status IN (
    'PENDING_PAYMENT',
    'CONFIRMED',
    'ALLOCATED',
    'PACKED',
    'SHIPPED',
    'OUT_FOR_DELIVERY',
    'DELIVERED',
    'CANCELLED',
    'RTO_INITIATED',
    'RTO_DELIVERED',
    'RETURN_INITIATED',
    'RETURNED'
));

ALTER TABLE public.order_requests
    ADD COLUMN IF NOT EXISTS replacement_sku  TEXT,
    ADD COLUMN IF NOT EXISTS replacement_size TEXT,
    ADD COLUMN IF NOT EXISTS notes            TEXT,
    ADD COLUMN IF NOT EXISTS refund_status    TEXT NOT NULL DEFAULT 'NONE' CHECK (refund_status IN (
        'NONE', 'REQUESTED', 'UNDER_REVIEW', 'APPROVED', 'PROCESSING', 'COMPLETED', 'REJECTED'
    ));

-- ==============================================================================
-- SECTION 4 — FIX SEC-01: Secure Audit Log Write via log_admin_audit_event()
-- Derives actor identity from session; allows service_role to specify p_actor_id
-- for trusted server scripts / Edge Functions.
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.log_admin_audit_event(
    p_action        TEXT,
    p_entity_type   TEXT,
    p_entity_id     TEXT DEFAULT NULL,
    p_metadata      JSONB DEFAULT '{}'::jsonb,
    p_actor_id      UUID DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_user_id UUID;
    v_role    TEXT;
BEGIN
    -- Resolve actor: service_role can specify p_actor_id; authenticated users are locked to auth.uid()
    IF auth.role() = 'service_role' THEN
        v_user_id := COALESCE(p_actor_id, auth.uid());
    ELSE
        v_user_id := auth.uid();
        IF v_user_id IS NULL THEN
            RAISE EXCEPTION 'Unauthorized: caller is not authenticated';
        END IF;

        IF NOT public.is_staff(v_user_id) THEN
            RAISE EXCEPTION 'Unauthorized: caller is not active staff';
        END IF;
    END IF;

    -- Resolve primary role for context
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

    -- Insert trusted audit record (all actor fields derived server-side)
    INSERT INTO public.audit_logs (
        actor_id,
        actor_role,
        action,
        entity_type,
        entity_id,
        metadata,
        created_at
    ) VALUES (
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

-- ==============================================================================
-- SECTION 5 — FIX WKF-03 (Part A): Atomic GRN Receipt PostgreSQL Function
-- Enforces:
-- 1. Granular permission: PROCUREMENT_RECEIVE (or SuperAdmin)
-- 2. PO locked FOR UPDATE, in receivable status (ORDERED, PARTIALLY_RECEIVED)
-- 3. PO/vendor relationship validation (po.vendor_id = p_vendor_id)
-- 4. Line item relationship validation (po_item.po_id = p_po_id)
-- 5. Non-negativity, positive received quantity, and exact breakdown matching
-- 6. Over-receipt policy: received_quantity <= (ordered_quantity - already_received)
-- 7. Unique GRN number guard
-- 8. Row-level locked atomic inventory increment and immutable stock movement ledger
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.record_goods_receipt_atomic(
    p_po_id             UUID,
    p_vendor_id         UUID,
    p_grn_number        TEXT,
    p_received_date     DATE,
    p_inspection_notes  TEXT DEFAULT NULL,
    p_items             JSONB DEFAULT '[]'::jsonb,
    p_actor_id          UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_user_id           UUID;
    v_grn_id            UUID;
    v_item              JSONB;
    v_po_item_id        UUID;
    v_sku               TEXT;
    v_size              TEXT;
    v_product_id        UUID;
    v_accepted_qty      INT;
    v_damaged_qty       INT;
    v_rejected_qty      INT;
    v_received_qty      INT;
    v_prev_stock        INT;
    v_new_stock         INT;
    v_po_status         TEXT;
    v_po_vendor_id      UUID;
    v_po_item_po_id     UUID;
    v_ordered_qty       INT;
    v_prev_received_qty INT;
    v_remaining_qty     INT;
    v_total_ordered     INT;
    v_total_received    INT;
BEGIN
    -- 1. Authorization check
    IF auth.role() = 'service_role' THEN
        v_user_id := COALESCE(p_actor_id, auth.uid());
    ELSE
        v_user_id := auth.uid();
        IF v_user_id IS NULL THEN
            RAISE EXCEPTION 'Unauthorized: caller is not authenticated';
        END IF;

        IF NOT public.has_permission('PROCUREMENT_RECEIVE', v_user_id) THEN
            RAISE EXCEPTION 'Forbidden: caller lacks PROCUREMENT_RECEIVE permission';
        END IF;
    END IF;

    -- 2. Input validations
    IF p_grn_number IS NULL OR TRIM(p_grn_number) = '' THEN
        RAISE EXCEPTION 'GRN number is required';
    END IF;

    IF jsonb_array_length(COALESCE(p_items, '[]'::jsonb)) = 0 THEN
        RAISE EXCEPTION 'Goods receipt must contain at least one line item';
    END IF;

    -- 3. Lock and validate Purchase Order
    SELECT status, vendor_id
    INTO v_po_status, v_po_vendor_id
    FROM public.purchase_orders
    WHERE id = p_po_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Purchase Order % not found', p_po_id;
    END IF;

    -- PO/vendor relationship check
    IF v_po_vendor_id != p_vendor_id THEN
        RAISE EXCEPTION 'Vendor mismatch: Purchase Order % belongs to vendor %, not %',
            p_po_id, v_po_vendor_id, p_vendor_id;
    END IF;

    -- Receivable state check
    IF v_po_status NOT IN ('ORDERED', 'PARTIALLY_RECEIVED') THEN
        RAISE EXCEPTION 'Purchase Order % is not in a receivable state (current: %)',
            p_po_id, v_po_status;
    END IF;

    -- Duplicate GRN guard
    IF EXISTS (SELECT 1 FROM public.goods_receipts WHERE grn_number = TRIM(p_grn_number)) THEN
        RAISE EXCEPTION 'GRN number % already exists', TRIM(p_grn_number);
    END IF;

    -- 4. Create GRN header record
    INSERT INTO public.goods_receipts (
        grn_number, po_id, vendor_id, received_date, inspection_notes, received_by
    ) VALUES (
        TRIM(p_grn_number), p_po_id, p_vendor_id, p_received_date,
        p_inspection_notes, v_user_id
    )
    RETURNING id INTO v_grn_id;

    -- 5. Process each line item with strict verification
    FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
    LOOP
        v_po_item_id   := (v_item->>'poItemId')::UUID;
        v_sku          := TRIM(v_item->>'sku');
        v_size         := TRIM(v_item->>'size');
        v_product_id   := (v_item->>'productId')::UUID;
        v_received_qty := COALESCE((v_item->>'receivedQty')::INT, 0);
        v_accepted_qty := COALESCE((v_item->>'acceptedQty')::INT, 0);
        v_damaged_qty  := COALESCE((v_item->>'damagedQty')::INT, 0);
        v_rejected_qty := COALESCE((v_item->>'rejectedQty')::INT, 0);

        -- Non-negativity & positive received quantity check
        IF v_received_qty <= 0 THEN
            RAISE EXCEPTION 'Received quantity must be positive for SKU % (received: %)', v_sku, v_received_qty;
        END IF;

        IF v_accepted_qty < 0 OR v_damaged_qty < 0 OR v_rejected_qty < 0 THEN
            RAISE EXCEPTION 'Accepted, damaged, and rejected quantities cannot be negative for SKU %', v_sku;
        END IF;

        -- Mathematical breakdown check: accepted + damaged + rejected = received
        IF (v_accepted_qty + v_damaged_qty + v_rejected_qty) != v_received_qty THEN
            RAISE EXCEPTION 'Quantity breakdown mismatch for SKU %: accepted(%) + damaged(%) + rejected(%) = %, which does not equal received(%)',
                v_sku, v_accepted_qty, v_damaged_qty, v_rejected_qty,
                (v_accepted_qty + v_damaged_qty + v_rejected_qty), v_received_qty;
        END IF;

        -- Validate PO item relationship and remaining quantity
        IF v_po_item_id IS NOT NULL THEN
            SELECT po_id, ordered_quantity, received_quantity
            INTO v_po_item_po_id, v_ordered_qty, v_prev_received_qty
            FROM public.purchase_order_items
            WHERE id = v_po_item_id
            FOR UPDATE;

            IF NOT FOUND THEN
                RAISE EXCEPTION 'Purchase order item % not found', v_po_item_id;
            END IF;

            IF v_po_item_po_id != p_po_id THEN
                RAISE EXCEPTION 'PO item % does not belong to purchase order %', v_po_item_id, p_po_id;
            END IF;

            -- Over-receipt prevention policy
            v_remaining_qty := v_ordered_qty - v_prev_received_qty;
            IF v_received_qty > v_remaining_qty THEN
                RAISE EXCEPTION 'Over-receipt prohibited for SKU %: received % exceeds remaining quantity % (ordered=%, already received=%)',
                    v_sku, v_received_qty, v_remaining_qty, v_ordered_qty, v_prev_received_qty;
            END IF;

            -- Update PO item received quantity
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

        -- Update inventory atomically (only accepted quantity increments stock)
        IF v_accepted_qty > 0 THEN
            SELECT available_stock, product_id
            INTO v_prev_stock, v_product_id
            FROM public.inventory
            WHERE sku = v_sku AND size = v_size
            FOR UPDATE;

            IF FOUND THEN
                UPDATE public.inventory
                SET
                    available_stock = available_stock + v_accepted_qty,
                    updated_at      = timezone('utc', now())
                WHERE sku = v_sku AND size = v_size
                RETURNING available_stock INTO v_new_stock;
            ELSE
                v_prev_stock := 0;
                v_new_stock  := v_accepted_qty;
                IF v_product_id IS NULL THEN
                    SELECT id INTO v_product_id FROM public.products WHERE sku = v_sku LIMIT 1;
                END IF;

                INSERT INTO public.inventory (
                    sku, size, product_id, available_stock, reserved_stock, safety_stock
                ) VALUES (
                    v_sku, v_size, v_product_id, v_accepted_qty, 0, 5
                );
            END IF;

            -- Immutable stock movement record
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

    -- 6. Recompute PO status based on all items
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
                         ELSE status
                     END,
        updated_at = timezone('utc', now())
    WHERE id = p_po_id;

    -- 7. Secure audit logging
    PERFORM public.log_admin_audit_event(
        'GRN_CREATED',
        'goods_receipts',
        v_grn_id::TEXT,
        jsonb_build_object(
            'grn_number', TRIM(p_grn_number),
            'po_id', p_po_id,
            'vendor_id', p_vendor_id,
            'item_count', jsonb_array_length(p_items)
        ),
        v_user_id
    );

    RETURN jsonb_build_object(
        'success', TRUE,
        'grn_id', v_grn_id,
        'grn_number', TRIM(p_grn_number)
    );
END;
$$;

REVOKE ALL ON FUNCTION public.record_goods_receipt_atomic(UUID, UUID, TEXT, DATE, TEXT, JSONB, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_goods_receipt_atomic(UUID, UUID, TEXT, DATE, TEXT, JSONB, UUID)
    TO authenticated, service_role;

-- ==============================================================================
-- SECTION 6 — FIX WKF-03 (Part B): Atomic Stock Adjustment PostgreSQL Function
-- Enforces:
-- 1. Granular permission: INVENTORY_ADJUST (or SuperAdmin)
-- 2. Non-zero delta, mandatory reason, valid movement type
-- 3. Row-level locked atomic inventory modification (no negative stock)
-- 4. Immutable stock movement ledger entry
-- 5. Audit event logging
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.adjust_inventory_atomic(
    p_sku             TEXT,
    p_size            TEXT,
    p_quantity_delta  INT,
    p_movement_type   TEXT,
    p_reason          TEXT,
    p_notes           TEXT DEFAULT NULL,
    p_reference_id    TEXT DEFAULT NULL,
    p_actor_id        UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_user_id    UUID;
    v_product_id UUID;
    v_prev_stock INT;
    v_new_stock  INT;
BEGIN
    -- Authorization check
    IF auth.role() = 'service_role' THEN
        v_user_id := COALESCE(p_actor_id, auth.uid());
    ELSE
        v_user_id := auth.uid();
        IF v_user_id IS NULL THEN
            RAISE EXCEPTION 'Unauthorized: caller is not authenticated';
        END IF;

        IF NOT public.has_permission('INVENTORY_ADJUST', v_user_id) THEN
            RAISE EXCEPTION 'Forbidden: caller lacks INVENTORY_ADJUST permission';
        END IF;
    END IF;

    -- Validate parameters
    IF p_quantity_delta = 0 THEN
        RAISE EXCEPTION 'Quantity delta cannot be zero';
    END IF;

    IF p_movement_type NOT IN ('MANUAL_ADJUSTMENT', 'DAMAGE', 'CYCLE_COUNT', 'RETURN_RESTOCK', 'REVERSAL') THEN
        RAISE EXCEPTION 'Invalid movement_type: %', p_movement_type;
    END IF;

    IF p_reason IS NULL OR TRIM(p_reason) = '' THEN
        RAISE EXCEPTION 'Adjustment reason is required';
    END IF;

    -- Lock and read current row
    SELECT available_stock, product_id
    INTO v_prev_stock, v_product_id
    FROM public.inventory
    WHERE sku = TRIM(p_sku) AND size = TRIM(p_size)
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Inventory record not found for SKU=% SIZE=%', TRIM(p_sku), TRIM(p_size);
    END IF;

    v_new_stock := v_prev_stock + p_quantity_delta;

    IF v_new_stock < 0 THEN
        RAISE EXCEPTION 'Stock cannot go negative (current=%, delta=%)', v_prev_stock, p_quantity_delta;
    END IF;

    -- Apply atomic update
    UPDATE public.inventory
    SET
        available_stock = v_new_stock,
        updated_at      = timezone('utc', now())
    WHERE sku = TRIM(p_sku) AND size = TRIM(p_size);

    -- Write immutable stock movement ledger entry
    INSERT INTO public.stock_movements (
        sku, product_id, movement_type, quantity_change,
        previous_stock, new_stock, reference_id,
        reason, notes, staff_id
    ) VALUES (
        TRIM(p_sku), v_product_id, p_movement_type, p_quantity_delta,
        v_prev_stock, v_new_stock, p_reference_id,
        p_reason, p_notes, v_user_id
    );

    PERFORM public.log_admin_audit_event(
        'STOCK_ADJUSTED',
        'inventory',
        TRIM(p_sku) || '-' || TRIM(p_size),
        jsonb_build_object(
            'sku', TRIM(p_sku),
            'size', TRIM(p_size),
            'previous_stock', v_prev_stock,
            'new_stock', v_new_stock,
            'quantity_delta', p_quantity_delta,
            'movement_type', p_movement_type,
            'reason', p_reason
        ),
        v_user_id
    );

    RETURN jsonb_build_object(
        'success', TRUE,
        'sku', TRIM(p_sku),
        'size', TRIM(p_size),
        'previous_stock', v_prev_stock,
        'new_stock', v_new_stock,
        'quantity_delta', p_quantity_delta
    );
END;
$$;

REVOKE ALL ON FUNCTION public.adjust_inventory_atomic(TEXT, TEXT, INT, TEXT, TEXT, TEXT, TEXT, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.adjust_inventory_atomic(TEXT, TEXT, INT, TEXT, TEXT, TEXT, TEXT, UUID)
    TO authenticated, service_role;

-- ==============================================================================
-- SECTION 7 — FIX WKF-01 (Part A): Atomic Return QC Restock Function
-- Enforces:
-- 1. Granular permission: RETURN_QC_INSPECT (or SuperAdmin)
-- 2. Request type must be 'RETURN'
-- 3. Idempotency guard: block if already 'COMPLETED'
-- 4. Status must be in receivable states ('PENDING', 'UNDER_REVIEW', 'APPROVED', 'PROCESSING')
-- 5. Row-level locked inventory restock and immutable stock movement ledgers
-- 6. Status transition to 'COMPLETED' and order status synchronization
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.complete_return_with_restock(
    p_request_id     UUID,
    p_accepted_items JSONB,
    p_damaged_items  JSONB,
    p_admin_notes    TEXT DEFAULT NULL,
    p_actor_id       UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_user_id         UUID;
    v_order_id        UUID;
    v_current_status  TEXT;
    v_request_type    TEXT;
    v_item            JSONB;
    v_sku             TEXT;
    v_size            TEXT;
    v_qty             INT;
    v_prev_stock      INT;
    v_new_stock       INT;
    v_product_id      UUID;
    v_restocked_count INT := 0;
BEGIN
    -- Authorization check
    IF auth.role() = 'service_role' THEN
        v_user_id := COALESCE(p_actor_id, auth.uid());
    ELSE
        v_user_id := auth.uid();
        IF v_user_id IS NULL THEN
            RAISE EXCEPTION 'Unauthorized: caller is not authenticated';
        END IF;

        IF NOT public.has_permission('RETURN_QC_INSPECT', v_user_id) THEN
            RAISE EXCEPTION 'Forbidden: caller lacks RETURN_QC_INSPECT permission';
        END IF;
    END IF;

    -- Lock return request row
    SELECT status, request_type, order_id
    INTO v_current_status, v_request_type, v_order_id
    FROM public.order_requests
    WHERE id = p_request_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Return request % not found', p_request_id;
    END IF;

    -- Validate request type
    IF v_request_type != 'RETURN' THEN
        RAISE EXCEPTION 'Request % is of type %, not RETURN', p_request_id, v_request_type;
    END IF;

    -- Idempotency guard: prevent double-restocking
    IF v_current_status = 'COMPLETED' THEN
        RAISE EXCEPTION 'Return request % is already completed — restock already applied', p_request_id;
    END IF;

    -- Status check: must be in inspectable states
    IF v_current_status NOT IN ('PENDING', 'UNDER_REVIEW', 'APPROVED', 'PROCESSING') THEN
        RAISE EXCEPTION 'Return request % cannot be restocked in status: %', p_request_id, v_current_status;
    END IF;

    -- Process accepted (restock) items
    FOR v_item IN SELECT * FROM jsonb_array_elements(COALESCE(p_accepted_items, '[]'::jsonb))
    LOOP
        v_sku  := TRIM(v_item->>'sku');
        v_size := TRIM(v_item->>'size');
        v_qty  := COALESCE((v_item->>'quantity')::INT, 0);

        IF v_qty <= 0 THEN
            CONTINUE;
        END IF;

        SELECT available_stock, product_id
        INTO v_prev_stock, v_product_id
        FROM public.inventory
        WHERE sku = v_sku AND size = v_size
        FOR UPDATE;

        IF FOUND THEN
            UPDATE public.inventory
            SET
                available_stock = available_stock + v_qty,
                updated_at      = timezone('utc', now())
            WHERE sku = v_sku AND size = v_size
            RETURNING available_stock INTO v_new_stock;
        ELSE
            v_prev_stock := 0;
            v_new_stock  := v_qty;
            SELECT id INTO v_product_id FROM public.products WHERE sku = v_sku LIMIT 1;
            INSERT INTO public.inventory (sku, size, product_id, available_stock, reserved_stock, safety_stock)
            VALUES (v_sku, v_size, v_product_id, v_qty, 0, 0);
        END IF;

        -- Write RETURN_RESTOCK movement
        INSERT INTO public.stock_movements (
            sku, product_id, movement_type, quantity_change,
            previous_stock, new_stock, reference_id,
            reason, notes, staff_id
        ) VALUES (
            v_sku, v_product_id, 'RETURN_RESTOCK', v_qty,
            v_prev_stock, v_new_stock, p_request_id::TEXT,
            'Customer return restocked after QC approval',
            p_admin_notes, v_user_id
        );

        v_restocked_count := v_restocked_count + 1;
    END LOOP;

    -- Process damaged items (write-off, zero stock change, movement record for audit)
    FOR v_item IN SELECT * FROM jsonb_array_elements(COALESCE(p_damaged_items, '[]'::jsonb))
    LOOP
        v_sku  := TRIM(v_item->>'sku');
        v_size := TRIM(v_item->>'size');
        v_qty  := COALESCE((v_item->>'quantity')::INT, 0);

        IF v_qty <= 0 THEN
            CONTINUE;
        END IF;

        SELECT product_id INTO v_product_id
        FROM public.inventory
        WHERE sku = v_sku AND size = v_size
        LIMIT 1;

        IF v_product_id IS NULL THEN
            SELECT id INTO v_product_id FROM public.products WHERE sku = v_sku LIMIT 1;
        END IF;

        INSERT INTO public.stock_movements (
            sku, product_id, movement_type, quantity_change,
            previous_stock, new_stock, reference_id,
            reason, notes, staff_id
        ) VALUES (
            v_sku, v_product_id, 'DAMAGE', 0,
            0, 0, p_request_id::TEXT,
            'Returned item damaged — written off (qty: ' || v_qty || ')',
            p_admin_notes, v_user_id
        );
    END LOOP;

    -- Mark return request as COMPLETED
    UPDATE public.order_requests
    SET
        status      = 'COMPLETED',
        admin_notes = COALESCE(p_admin_notes, admin_notes),
        notes       = COALESCE(p_admin_notes, notes),
        updated_at  = timezone('utc', now())
    WHERE id = p_request_id;

    -- Update parent order status to RETURNED if exists
    IF v_order_id IS NOT NULL THEN
        UPDATE public.orders
        SET
            order_status = 'RETURNED',
            updated_at   = timezone('utc', now())
        WHERE id = v_order_id;
    END IF;

    -- Log audit event
    PERFORM public.log_admin_audit_event(
        'RETURN_COMPLETED',
        'order_requests',
        p_request_id::TEXT,
        jsonb_build_object(
            'restocked_lines', v_restocked_count,
            'admin_notes', p_admin_notes
        ),
        v_user_id
    );

    RETURN jsonb_build_object(
        'success', TRUE,
        'request_id', p_request_id,
        'restocked_lines', v_restocked_count
    );
END;
$$;

REVOKE ALL ON FUNCTION public.complete_return_with_restock(UUID, JSONB, JSONB, TEXT, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.complete_return_with_restock(UUID, JSONB, JSONB, TEXT, UUID)
    TO authenticated, service_role;

-- ==============================================================================
-- SECTION 8 — FIX WKF-01 (Part B): Atomic Exchange Reservation Function
-- Enforces:
-- 1. Granular permission: EXCHANGE_MANAGE (or SuperAdmin)
-- 2. Request type must be 'EXCHANGE'
-- 3. Status must be 'PENDING' or 'UNDER_REVIEW' (blocks double-reservation if already 'APPROVED')
-- 4. Positive replacement quantity check (p_replacement_qty > 0)
-- 5. Row-level locked stock check and atomic transfer from available to reserved
-- 6. Immutable stock movement ledger entry
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.approve_exchange_with_reservation(
    p_request_id         UUID,
    p_replacement_sku    TEXT,
    p_replacement_size   TEXT,
    p_replacement_qty    INT DEFAULT 1,
    p_actor_id           UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_user_id        UUID;
    v_current_status TEXT;
    v_request_type   TEXT;
    v_avail_stock    INT;
    v_product_id     UUID;
BEGIN
    -- Authorization check
    IF auth.role() = 'service_role' THEN
        v_user_id := COALESCE(p_actor_id, auth.uid());
    ELSE
        v_user_id := auth.uid();
        IF v_user_id IS NULL THEN
            RAISE EXCEPTION 'Unauthorized: caller is not authenticated';
        END IF;

        IF NOT public.has_permission('EXCHANGE_MANAGE', v_user_id) THEN
            RAISE EXCEPTION 'Forbidden: caller lacks EXCHANGE_MANAGE permission';
        END IF;
    END IF;

    -- Validate replacement quantity
    IF p_replacement_qty IS NULL OR p_replacement_qty <= 0 THEN
        RAISE EXCEPTION 'Replacement quantity must be positive (received: %)', p_replacement_qty;
    END IF;

    -- Lock the exchange request
    SELECT status, request_type
    INTO v_current_status, v_request_type
    FROM public.order_requests
    WHERE id = p_request_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Exchange request % not found', p_request_id;
    END IF;

    -- Validate request type
    IF v_request_type != 'EXCHANGE' THEN
        RAISE EXCEPTION 'Request % is of type %, not EXCHANGE', p_request_id, v_request_type;
    END IF;

    -- Double-reservation guard: strictly block if already approved
    IF v_current_status = 'APPROVED' THEN
        RAISE EXCEPTION 'Exchange request % is already approved — replacement stock already reserved', p_request_id;
    END IF;

    IF v_current_status NOT IN ('PENDING', 'UNDER_REVIEW') THEN
        RAISE EXCEPTION 'Exchange request % cannot be approved in current status: %',
            p_request_id, v_current_status;
    END IF;

    -- Lock and validate replacement stock
    SELECT available_stock, product_id
    INTO v_avail_stock, v_product_id
    FROM public.inventory
    WHERE sku = TRIM(p_replacement_sku) AND size = TRIM(p_replacement_size)
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'No inventory record for replacement SKU=% SIZE=%',
            TRIM(p_replacement_sku), TRIM(p_replacement_size);
    END IF;

    IF v_avail_stock < p_replacement_qty THEN
        RAISE EXCEPTION 'Insufficient stock for replacement SKU=% SIZE=% (available=%, requested=%)',
            TRIM(p_replacement_sku), TRIM(p_replacement_size), v_avail_stock, p_replacement_qty;
    END IF;

    -- Atomically reserve replacement stock
    UPDATE public.inventory
    SET
        available_stock = available_stock - p_replacement_qty,
        reserved_stock  = reserved_stock  + p_replacement_qty,
        updated_at      = timezone('utc', now())
    WHERE sku = TRIM(p_replacement_sku) AND size = TRIM(p_replacement_size);

    -- Write stock movement for exchange reservation
    INSERT INTO public.stock_movements (
        sku, product_id, movement_type, quantity_change,
        previous_stock, new_stock, reference_id,
        reason, notes, staff_id
    ) VALUES (
        TRIM(p_replacement_sku), v_product_id, 'MANUAL_ADJUSTMENT', -p_replacement_qty,
        v_avail_stock, v_avail_stock - p_replacement_qty, p_request_id::TEXT,
        'Exchange reservation: replacement item held for customer exchange',
        'Reserved ' || p_replacement_qty || ' units of size ' || TRIM(p_replacement_size),
        v_user_id
    );

    -- Update request status to APPROVED
    UPDATE public.order_requests
    SET
        status           = 'APPROVED',
        replacement_sku  = TRIM(p_replacement_sku),
        replacement_size = TRIM(p_replacement_size),
        updated_at       = timezone('utc', now())
    WHERE id = p_request_id;

    -- Audit log
    PERFORM public.log_admin_audit_event(
        'EXCHANGE_APPROVED',
        'order_requests',
        p_request_id::TEXT,
        jsonb_build_object(
            'replacement_sku', TRIM(p_replacement_sku),
            'replacement_size', TRIM(p_replacement_size),
            'replacement_qty', p_replacement_qty
        ),
        v_user_id
    );

    RETURN jsonb_build_object('success', TRUE, 'request_id', p_request_id);
END;
$$;

REVOKE ALL ON FUNCTION public.approve_exchange_with_reservation(UUID, TEXT, TEXT, INT, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.approve_exchange_with_reservation(UUID, TEXT, TEXT, INT, UUID)
    TO authenticated, service_role;

-- ==============================================================================
-- SECTION 9 — Refund Execution Helper Function: execute_refund_record
-- Enforces:
-- 1. Granular permission: PAYMENT_REFUND_EXECUTE (or SuperAdmin)
-- 2. Non-negative refund amount
-- 3. Row lock on orders and order_requests
-- 4. Status history milestone creation and audit logging
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.execute_refund_record(
    p_order_id     UUID,
    p_request_id   UUID DEFAULT NULL,
    p_amount       NUMERIC DEFAULT NULL,
    p_reason       TEXT DEFAULT NULL,
    p_actor_id     UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_user_id      UUID;
    v_order_total  NUMERIC;
    v_refund_amt   NUMERIC;
BEGIN
    -- Authorization check
    IF auth.role() = 'service_role' THEN
        v_user_id := COALESCE(p_actor_id, auth.uid());
    ELSE
        v_user_id := auth.uid();
        IF v_user_id IS NULL THEN
            RAISE EXCEPTION 'Unauthorized: caller is not authenticated';
        END IF;

        IF NOT public.has_permission('PAYMENT_REFUND_EXECUTE', v_user_id) THEN
            RAISE EXCEPTION 'Forbidden: caller lacks PAYMENT_REFUND_EXECUTE permission';
        END IF;
    END IF;

    -- Lock and validate order
    SELECT estimated_total INTO v_order_total
    FROM public.orders
    WHERE id = p_order_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Order % not found', p_order_id;
    END IF;

    v_refund_amt := COALESCE(p_amount, v_order_total);
    IF v_refund_amt < 0 THEN
        RAISE EXCEPTION 'Refund amount cannot be negative';
    END IF;

    -- Update order refund status
    UPDATE public.orders
    SET
        refund_status = 'COMPLETED',
        refund_amount = v_refund_amt,
        refund_notes  = COALESCE(p_reason, refund_notes),
        updated_at    = timezone('utc', now())
    WHERE id = p_order_id;

    -- If linked to an order_request, update that too
    IF p_request_id IS NOT NULL THEN
        UPDATE public.order_requests
        SET
            refund_amount = v_refund_amt,
            refund_status = 'COMPLETED',
            status        = 'COMPLETED',
            admin_notes   = COALESCE(p_reason, admin_notes),
            updated_at    = timezone('utc', now())
        WHERE id = p_request_id;
    END IF;

    -- Insert order status history
    INSERT INTO public.order_status_history (
        order_id, status, title, description, created_by
    ) VALUES (
        p_order_id, 'REFUNDED', 'Refund Processed',
        COALESCE(p_reason, 'Refund of ₹' || v_refund_amt || ' executed successfully.'),
        v_user_id
    );

    -- Log audit event
    PERFORM public.log_admin_audit_event(
        'REFUND_EXECUTED',
        'orders',
        p_order_id::TEXT,
        jsonb_build_object(
            'amount', v_refund_amt,
            'reason', p_reason,
            'request_id', p_request_id
        ),
        v_user_id
    );

    RETURN jsonb_build_object('success', TRUE, 'order_id', p_order_id, 'amount', v_refund_amt);
END;
$$;

REVOKE ALL ON FUNCTION public.execute_refund_record(UUID, UUID, NUMERIC, TEXT, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.execute_refund_record(UUID, UUID, NUMERIC, TEXT, UUID)
    TO authenticated, service_role;

-- ==============================================================================
-- SECTION 10 — FIX INT-01: Idempotent Coupon Redemption Ledger & Server Validation
-- Creates order_coupon_redemptions table to guarantee zero duplicate increments.
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.order_coupon_redemptions (
    order_id    UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
    coupon_id   UUID NOT NULL REFERENCES public.coupons(id) ON DELETE CASCADE,
    redeemed_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    PRIMARY KEY (order_id, coupon_id)
);

CREATE INDEX IF NOT EXISTS idx_order_coupon_redemptions_coupon ON public.order_coupon_redemptions(coupon_id);

ALTER TABLE public.order_coupon_redemptions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "order_coupon_redemptions_staff_select"
    ON public.order_coupon_redemptions FOR SELECT
    TO authenticated
    USING (public.is_staff());

CREATE OR REPLACE FUNCTION public.increment_coupon_usage(
    p_coupon_id UUID,
    p_order_id  UUID
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    -- Only increment if order is confirmed PAID (prevents unearned redemptions)
    IF NOT EXISTS (
        SELECT 1 FROM public.orders
        WHERE id = p_order_id AND payment_status = 'PAID'
    ) THEN
        RAISE EXCEPTION 'Order % is not in PAID status — coupon usage not incremented', p_order_id;
    END IF;

    -- Idempotency check: if this order already recorded redemption for this coupon, return immediately
    IF EXISTS (
        SELECT 1 FROM public.order_coupon_redemptions
        WHERE order_id = p_order_id AND coupon_id = p_coupon_id
    ) THEN
        RETURN;
    END IF;

    -- Record the redemption in the idempotency ledger
    INSERT INTO public.order_coupon_redemptions (order_id, coupon_id)
    VALUES (p_order_id, p_coupon_id)
    ON CONFLICT (order_id, coupon_id) DO NOTHING;

    -- Atomically increment usage count
    UPDATE public.coupons
    SET used_count = used_count + 1,
        updated_at = timezone('utc', now())
    WHERE id = p_coupon_id;
END;
$$;

REVOKE ALL ON FUNCTION public.increment_coupon_usage(UUID, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.increment_coupon_usage(UUID, UUID)
    TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.validate_coupon(
    p_code          TEXT,
    p_order_total   NUMERIC,
    p_customer_id   UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
DECLARE
    v_coupon   public.coupons%ROWTYPE;
    v_discount NUMERIC := 0;
BEGIN
    SELECT * INTO v_coupon
    FROM public.coupons
    WHERE code = UPPER(TRIM(p_code))
      AND is_active = TRUE;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('valid', FALSE, 'error', 'Coupon not found or inactive');
    END IF;

    -- Validity window check
    IF NOW() < v_coupon.valid_from THEN
        RETURN jsonb_build_object('valid', FALSE, 'error', 'Coupon is not yet active');
    END IF;

    IF v_coupon.valid_until IS NOT NULL AND NOW() > v_coupon.valid_until THEN
        RETURN jsonb_build_object('valid', FALSE, 'error', 'Coupon has expired');
    END IF;

    -- Usage limit check
    IF v_coupon.usage_limit IS NOT NULL AND v_coupon.used_count >= v_coupon.usage_limit THEN
        RETURN jsonb_build_object('valid', FALSE, 'error', 'Coupon usage limit reached');
    END IF;

    -- Minimum order check
    IF p_order_total < v_coupon.min_order_value THEN
        RETURN jsonb_build_object(
            'valid', FALSE,
            'error', format('Minimum order value of ₹%s required', v_coupon.min_order_value)
        );
    END IF;

    -- Calculate discount
    IF v_coupon.discount_type = 'PERCENTAGE' THEN
        v_discount := (p_order_total * v_coupon.discount_value / 100);
        IF v_coupon.max_discount IS NOT NULL THEN
            v_discount := LEAST(v_discount, v_coupon.max_discount);
        END IF;
    ELSE
        v_discount := LEAST(v_coupon.discount_value, p_order_total);
    END IF;

    RETURN jsonb_build_object(
        'valid', TRUE,
        'coupon_id', v_coupon.id,
        'code', v_coupon.code,
        'discount_type', v_coupon.discount_type,
        'discount_value', v_coupon.discount_value,
        'discount_amount', ROUND(v_discount, 2),
        'description', v_coupon.description
    );
END;
$$;

GRANT EXECUTE ON FUNCTION public.validate_coupon(TEXT, NUMERIC, UUID)
    TO anon, authenticated, service_role;

-- ==============================================================================
-- SECTION 11 — FIX TAX-01: Invoice Sequence for Deterministic Invoice Numbers
-- ==============================================================================

CREATE SEQUENCE IF NOT EXISTS public.invoice_number_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE OR REPLACE FUNCTION public.next_invoice_number()
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_prefix TEXT := 'INV';
    v_seq    BIGINT;
    v_settings JSONB;
BEGIN
    SELECT value INTO v_settings
    FROM public.store_settings
    WHERE key = 'tax';

    IF v_settings IS NOT NULL AND v_settings->>'invoicePrefix' IS NOT NULL THEN
        v_prefix := v_settings->>'invoicePrefix';
    END IF;

    v_seq := nextval('public.invoice_number_seq');

    RETURN v_prefix || '-' || TO_CHAR(v_seq, 'FM000000');
END;
$$;

REVOKE ALL ON FUNCTION public.next_invoice_number() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.next_invoice_number()
    TO authenticated, service_role;

-- ==============================================================================
-- SECTION 12 — FIX STO-01: Private Storage Bucket for Supplier Invoice Documents
-- ==============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'supplier-invoices',
    'supplier-invoices',
    FALSE,
    10485760,   -- 10 MB limit
    ARRAY['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "supplier_invoices_docs_staff_read"
    ON storage.objects FOR SELECT
    TO authenticated
    USING (
        bucket_id = 'supplier-invoices'
        AND public.is_staff()
    );

CREATE POLICY "supplier_invoices_docs_finance_insert"
    ON storage.objects FOR INSERT
    TO authenticated
    WITH CHECK (
        bucket_id = 'supplier-invoices'
        AND (public.has_role('FinanceManager') OR public.has_permission('SUPPLIER_PAYMENT_RECORD') OR public.is_super_admin())
    );

CREATE POLICY "supplier_invoices_docs_finance_delete"
    ON storage.objects FOR DELETE
    TO authenticated
    USING (
        bucket_id = 'supplier-invoices'
        AND (public.has_role('FinanceManager') OR public.has_permission('SUPPLIER_PAYMENT_RECORD') OR public.is_super_admin())
    );

-- ==============================================================================
-- SECTION 13 — Dashboard Aggregate Count Function
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.get_dashboard_product_counts()
RETURNS JSONB
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
    SELECT jsonb_build_object(
        'total', COUNT(*),
        'published', COUNT(*) FILTER (WHERE status = 'PUBLISHED' AND is_archived = FALSE),
        'draft', COUNT(*) FILTER (WHERE status = 'DRAFT'),
        'archived', COUNT(*) FILTER (WHERE is_archived = TRUE),
        'low_stock', (
            SELECT COUNT(DISTINCT sku)
            FROM public.inventory
            WHERE available_stock > 0
              AND available_stock <= safety_stock
        ),
        'out_of_stock', (
            SELECT COUNT(DISTINCT sku)
            FROM public.inventory
            WHERE available_stock = 0
        )
    )
    FROM public.products;
$$;

REVOKE ALL ON FUNCTION public.get_dashboard_product_counts() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_dashboard_product_counts()
    TO authenticated, service_role;
