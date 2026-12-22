-- ==============================================================================
-- ELAVIN FASHION HUB — Migration 20261222000001: Security Audit RLS & RPC Hardening
-- Resolves:
--   SEC-001 (CRITICAL): Drops permissive USING (true) / WITH CHECK (true) policies
--                       on public.stock_movements for authenticated role.
--   SEC-013 (MEDIUM):   Tightens store_settings writes and profiles staff updates
--                       from generic is_staff() to granular permissions.
--   SEC-014 (MEDIUM):   Enforces staff/role checks inside SECURITY DEFINER RPCs
--                       get_dashboard_product_counts() and next_invoice_number().
--   SEC-015 (MEDIUM):   Revokes EXECUTE on arbitrary-UUID RBAC helper overloads
--                       from PUBLIC and anon to prevent staff UUID enumeration.
--   SEC-020 (LOW):      Revokes EXECUTE on legacy 2-arg increment_coupon_usage(UUID, UUID).
--
-- IMPORTANT: Review and apply via `supabase db push` after verifying in staging.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. SEC-001: Fix public.stock_movements Permissive RLS Policies
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS "staff_read_stock_movements" ON public.stock_movements;
DROP POLICY IF EXISTS "staff_insert_stock_movements" ON public.stock_movements;
DROP POLICY IF EXISTS "Staff access stock movements" ON public.stock_movements;

CREATE POLICY "stock_movements_select_staff"
    ON public.stock_movements
    FOR SELECT
    TO authenticated
    USING (public.is_staff(auth.uid()));

CREATE POLICY "stock_movements_insert_inventory_staff"
    ON public.stock_movements
    FOR INSERT
    TO authenticated
    WITH CHECK (
        public.has_permission('INVENTORY_ADJUST', auth.uid())
        OR public.has_permission('PROCUREMENT_RECEIVE', auth.uid())
        OR public.is_super_admin(auth.uid())
    );

-- ------------------------------------------------------------------------------
-- 2. SEC-013: Tighten store_settings and profiles Staff Policies
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS "Staff manage store settings" ON public.store_settings;

CREATE POLICY "store_settings_insert_authorized"
    ON public.store_settings
    FOR INSERT
    TO authenticated
    WITH CHECK (
        public.has_permission('STORE_SETTINGS_EDIT', auth.uid())
        OR public.is_super_admin(auth.uid())
    );

CREATE POLICY "store_settings_update_authorized"
    ON public.store_settings
    FOR UPDATE
    TO authenticated
    USING (
        public.has_permission('STORE_SETTINGS_EDIT', auth.uid())
        OR public.is_super_admin(auth.uid())
    )
    WITH CHECK (
        public.has_permission('STORE_SETTINGS_EDIT', auth.uid())
        OR public.is_super_admin(auth.uid())
    );

CREATE POLICY "store_settings_delete_super_admin"
    ON public.store_settings
    FOR DELETE
    TO authenticated
    USING (public.is_super_admin(auth.uid()));

DROP POLICY IF EXISTS "profiles_update_own_or_staff" ON public.profiles;

CREATE POLICY "profiles_update_own_or_authorized_staff"
    ON public.profiles
    FOR UPDATE
    TO authenticated
    USING (
        auth.uid() = id
        OR public.has_permission('CUSTOMER_EDIT', auth.uid())
        OR public.is_super_admin(auth.uid())
    )
    WITH CHECK (
        auth.uid() = id
        OR public.has_permission('CUSTOMER_EDIT', auth.uid())
        OR public.is_super_admin(auth.uid())
    );

-- ------------------------------------------------------------------------------
-- 3. SEC-014: Guard SECURITY DEFINER RPCs Against Customer Invocation
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_dashboard_product_counts()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
BEGIN
    IF auth.role() IS DISTINCT FROM 'service_role' AND NOT public.is_staff(auth.uid()) THEN
        RAISE EXCEPTION 'Forbidden: active staff role required';
    END IF;

    RETURN (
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
        FROM public.products
    );
END;
$$;

REVOKE ALL ON FUNCTION public.get_dashboard_product_counts() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_dashboard_product_counts() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.next_invoice_number()
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_prefix   TEXT := 'INV';
    v_seq      BIGINT;
    v_settings JSONB;
BEGIN
    IF auth.role() IS DISTINCT FROM 'service_role'
       AND NOT (
           public.has_role('OrderManager', auth.uid())
           OR public.has_role('FinanceManager', auth.uid())
           OR public.is_super_admin(auth.uid())
       ) THEN
        RAISE EXCEPTION 'Forbidden: authorized invoice staff role required';
    END IF;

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
GRANT EXECUTE ON FUNCTION public.next_invoice_number() TO authenticated, service_role;

-- ------------------------------------------------------------------------------
-- 4. SEC-015: Revoke Anonymous Access to Arbitrary-UUID RBAC Helper Overloads
-- ------------------------------------------------------------------------------
REVOKE EXECUTE ON FUNCTION public.is_staff(UUID) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.has_role(TEXT, UUID) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.has_role(UUID, TEXT) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.is_super_admin(UUID) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.has_permission(TEXT, UUID) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.has_permission(UUID, TEXT) FROM PUBLIC, anon;

-- ------------------------------------------------------------------------------
-- 5. SEC-020: Revoke Legacy 2-Arg increment_coupon_usage(UUID, UUID) if present
-- ------------------------------------------------------------------------------
DO $$
BEGIN
    IF to_regprocedure('public.increment_coupon_usage(uuid, uuid)') IS NOT NULL THEN
        EXECUTE 'REVOKE ALL ON FUNCTION public.increment_coupon_usage(UUID, UUID) FROM PUBLIC, anon, authenticated';
    END IF;
END;
$$;

-- ------------------------------------------------------------------------------
-- 6. SEC-023: Remove SVG From brand-assets Bucket (Stored XSS Mitigation)
-- ------------------------------------------------------------------------------
UPDATE storage.buckets
SET allowed_mime_types = ARRAY['image/png', 'image/webp']::text[]
WHERE id = 'brand-assets';

-- ------------------------------------------------------------------------------
-- 7. SEC-024: Restrict Public SELECT on store_settings to Public Keys Only
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS "Public read general settings" ON public.store_settings;

CREATE POLICY "store_settings_select_public_keys"
    ON public.store_settings
    FOR SELECT
    TO public
    USING (
        key IN ('general', 'shipping', 'tax')
        OR public.is_staff(auth.uid())
    );

NOTIFY pgrst, 'reload schema';
