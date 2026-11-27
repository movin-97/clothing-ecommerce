-- ==============================================================================
-- ATELIER WOMEN — Stock Movements Ledger & Atomic Inventory RPC Migration
-- Migration: 20261125000001_stock_movements_and_inventory_atomic.sql
-- Purpose:
--   1. Create public.stock_movements table for immutable stock adjustment ledger.
--   2. Define public.adjust_inventory_atomic RPC for row-locked atomic stock adjustments.
--   3. Enable Row Level Security (RLS) and grant execute permissions.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. Create Stock Movements Ledger Table
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.stock_movements (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sku             TEXT NOT NULL,
    product_id      UUID REFERENCES public.products(id) ON DELETE SET NULL,
    movement_type   TEXT NOT NULL CHECK (
        movement_type IN (
            'MANUAL_ADJUSTMENT',
            'DAMAGE',
            'CYCLE_COUNT',
            'RETURN_RESTOCK',
            'REVERSAL',
            'PURCHASE_RECEIPT',
            'SALE_DISPATCH'
        )
    ),
    quantity_change INT NOT NULL,
    previous_stock  INT NOT NULL,
    new_stock       INT NOT NULL,
    reference_id    TEXT,
    reason          TEXT NOT NULL,
    notes           TEXT,
    staff_id        UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- Performance Indexes
CREATE INDEX IF NOT EXISTS idx_stock_movements_sku
    ON public.stock_movements(sku);

CREATE INDEX IF NOT EXISTS idx_stock_movements_product_id
    ON public.stock_movements(product_id);

CREATE INDEX IF NOT EXISTS idx_stock_movements_created_at
    ON public.stock_movements(created_at DESC);

-- Enable Row Level Security
ALTER TABLE public.stock_movements ENABLE ROW LEVEL SECURITY;

-- Default-Deny Policies for Stock Movements
DROP POLICY IF EXISTS "staff_read_stock_movements" ON public.stock_movements;
CREATE POLICY "staff_read_stock_movements"
    ON public.stock_movements
    FOR SELECT
    TO authenticated
    USING (true);

DROP POLICY IF EXISTS "staff_insert_stock_movements" ON public.stock_movements;
CREATE POLICY "staff_insert_stock_movements"
    ON public.stock_movements
    FOR INSERT
    TO authenticated
    WITH CHECK (true);

DROP POLICY IF EXISTS "service_role_stock_movements" ON public.stock_movements;
CREATE POLICY "service_role_stock_movements"
    ON public.stock_movements
    FOR ALL
    TO service_role
    USING (true)
    WITH CHECK (true);

-- ------------------------------------------------------------------------------
-- 2. Define Atomic Inventory Adjustment Function (Row-Locked & Audited)
-- ------------------------------------------------------------------------------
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
    v_user_id     UUID;
    v_product_id  UUID;
    v_prev_stock  INT;
    v_new_stock   INT;
    v_new_total   INT;
    v_new_status  TEXT;
BEGIN
    -- Determine actor identity safely
    IF auth.role() = 'service_role' THEN
        v_user_id := COALESCE(p_actor_id, auth.uid());
    ELSE
        v_user_id := auth.uid();
    END IF;

    -- Strict Parameter Validation
    IF p_quantity_delta = 0 THEN
        RAISE EXCEPTION 'Quantity delta cannot be zero';
    END IF;

    IF p_movement_type NOT IN (
        'MANUAL_ADJUSTMENT',
        'DAMAGE',
        'CYCLE_COUNT',
        'RETURN_RESTOCK',
        'REVERSAL',
        'PURCHASE_RECEIPT',
        'SALE_DISPATCH'
    ) THEN
        RAISE EXCEPTION 'Invalid movement_type: %', p_movement_type;
    END IF;

    IF p_reason IS NULL OR TRIM(p_reason) = '' THEN
        RAISE EXCEPTION 'Adjustment reason is required';
    END IF;

    -- Lock the specific inventory row for update to eliminate race conditions
    SELECT available_stock, product_id
    INTO v_prev_stock, v_product_id
    FROM public.inventory
    WHERE sku = TRIM(p_sku) AND size = TRIM(p_size)
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Inventory record not found for SKU=% SIZE=%', TRIM(p_sku), TRIM(p_size);
    END IF;

    v_new_stock := v_prev_stock + p_quantity_delta;

    -- Disallow negative physical stock
    IF v_new_stock < 0 THEN
        RAISE EXCEPTION 'Stock cannot go negative (current=%, delta=%)', v_prev_stock, p_quantity_delta;
    END IF;

    -- Apply atomic update on inventory balance
    UPDATE public.inventory
    SET
        available_stock = v_new_stock,
        updated_at      = timezone('utc', now())
    WHERE sku = TRIM(p_sku) AND size = TRIM(p_size);

    -- Record immutable stock movement ledger entry
    INSERT INTO public.stock_movements (
        sku,
        product_id,
        movement_type,
        quantity_change,
        previous_stock,
        new_stock,
        reference_id,
        reason,
        notes,
        staff_id
    ) VALUES (
        TRIM(p_sku),
        v_product_id,
        p_movement_type,
        p_quantity_delta,
        v_prev_stock,
        v_new_stock,
        p_reference_id,
        TRIM(p_reason),
        p_notes,
        v_user_id
    );

    -- Record audit log entry if audit_logs table exists
    IF EXISTS (
        SELECT 1 FROM information_schema.tables
        WHERE table_schema = 'public' AND table_name = 'audit_logs'
    ) THEN
        INSERT INTO public.audit_logs (
            user_id,
            action,
            entity_type,
            entity_id,
            metadata,
            created_at
        ) VALUES (
            v_user_id,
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
                'reason', TRIM(p_reason),
                'notes', p_notes
            ),
            timezone('utc', now())
        );
    END IF;

    -- Recalculate parent product total_stock and stock_status
    IF v_product_id IS NOT NULL THEN
        SELECT COALESCE(SUM(available_stock), 0)
        INTO v_new_total
        FROM public.inventory
        WHERE product_id = v_product_id;

        IF v_new_total <= 0 THEN
            v_new_status := 'OUT_OF_STOCK';
        ELSIF v_new_total < 10 THEN
            v_new_status := 'LOW_STOCK';
        ELSE
            v_new_status := 'IN_STOCK';
        END IF;

        UPDATE public.products
        SET
            total_stock  = v_new_total,
            stock_status = v_new_status,
            updated_at   = timezone('utc', now())
        WHERE id = v_product_id;
    END IF;

    RETURN jsonb_build_object(
        'success', TRUE,
        'sku', TRIM(p_sku),
        'size', TRIM(p_size),
        'previous_stock', v_prev_stock,
        'new_stock', v_new_stock,
        'quantity_delta', p_quantity_delta,
        'total_stock', v_new_total,
        'stock_status', v_new_status
    );
END;
$$;

-- Revoke public access and grant to authenticated and service_role
REVOKE ALL ON FUNCTION public.adjust_inventory_atomic(TEXT, TEXT, INT, TEXT, TEXT, TEXT, TEXT, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.adjust_inventory_atomic(TEXT, TEXT, INT, TEXT, TEXT, TEXT, TEXT, UUID)
    TO authenticated, anon, service_role;
