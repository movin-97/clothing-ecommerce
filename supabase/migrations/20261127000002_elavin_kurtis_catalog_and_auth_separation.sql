-- ==============================================================================
-- ELAVIN FASHION HUB — Kurtis & Kurti Sets Catalog, Variants & Strict Auth Separation
-- Migration: 20261127000002_elavin_kurtis_catalog_and_auth_separation.sql
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS "pg_trgm";

-- ------------------------------------------------------------------------------
-- 1. VARIETIES TABLE (2 Primary Categories -> 10 Specific Varieties)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.varieties (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug              TEXT UNIQUE NOT NULL,
    category_slug     TEXT NOT NULL REFERENCES public.categories(slug) ON UPDATE CASCADE ON DELETE CASCADE,
    name              TEXT NOT NULL,
    primary_fabric    TEXT NOT NULL DEFAULT '',
    recommended_price NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (recommended_price >= 0),
    description       TEXT,
    image             TEXT,
    is_active         BOOLEAN NOT NULL DEFAULT TRUE,
    sort_order        INT NOT NULL DEFAULT 0,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_varieties_category ON public.varieties(category_slug, sort_order);
CREATE INDEX IF NOT EXISTS idx_varieties_slug ON public.varieties(slug);

ALTER TABLE public.varieties ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "varieties_select_public" ON public.varieties;
CREATE POLICY "varieties_select_public"
    ON public.varieties FOR SELECT
    USING (is_active = TRUE OR public.is_staff());

DROP POLICY IF EXISTS "varieties_mutate_staff" ON public.varieties;
CREATE POLICY "varieties_mutate_staff"
    ON public.varieties FOR ALL
    USING (public.has_role('ProductManager') OR public.has_role('Admin') OR public.is_super_admin())
    WITH CHECK (public.has_role('ProductManager') OR public.has_role('Admin') OR public.is_super_admin());

-- ------------------------------------------------------------------------------
-- 2. PRODUCTS & INVENTORY: VARIETY LINK, FABRIC, COLOR-VARIANT STOCK & SEARCH
-- ------------------------------------------------------------------------------
ALTER TABLE public.products
    ADD COLUMN IF NOT EXISTS variety_slug TEXT REFERENCES public.varieties(slug) ON UPDATE CASCADE ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS variety_name TEXT,
    ADD COLUMN IF NOT EXISTS fabric TEXT,
    ADD COLUMN IF NOT EXISTS search_text TEXT NOT NULL DEFAULT '';

CREATE INDEX IF NOT EXISTS idx_products_variety_slug ON public.products(variety_slug);
CREATE INDEX IF NOT EXISTS idx_products_fabric ON public.products(fabric);
CREATE INDEX IF NOT EXISTS idx_products_search_text_trgm ON public.products USING GIN (search_text gin_trgm_ops);

ALTER TABLE public.inventory
    ADD COLUMN IF NOT EXISTS color_name TEXT NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS color_hex TEXT NOT NULL DEFAULT '#141413';

CREATE INDEX IF NOT EXISTS idx_inventory_product_color ON public.inventory(product_id, color_name);

-- Trigger to keep search_text synchronized with all searchable catalog fields
CREATE OR REPLACE FUNCTION public.sync_product_search_text()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_color_text TEXT := '';
    v_elem JSONB;
BEGIN
    IF jsonb_typeof(COALESCE(NEW.colors, '[]'::jsonb)) = 'array' THEN
        FOR v_elem IN SELECT * FROM jsonb_array_elements(COALESCE(NEW.colors, '[]'::jsonb))
        LOOP
            IF jsonb_typeof(v_elem) = 'object' THEN
                v_color_text := v_color_text || ' ' || COALESCE(v_elem->>'name', '') || ' ' || COALESCE(v_elem->>'sku', '');
            ELSIF jsonb_typeof(v_elem) = 'string' THEN
                v_color_text := v_color_text || ' ' || trim(both '"' from v_elem::text);
            END IF;
        END LOOP;
    END IF;

    NEW.search_text := lower(
        concat_ws(
            ' ',
            COALESCE(NEW.name, ''),
            COALESCE(NEW.sku, ''),
            COALESCE(NEW.tagline, ''),
            COALESCE(NEW.category_slug, ''),
            COALESCE(NEW.variety_slug, ''),
            COALESCE(NEW.variety_name, ''),
            COALESCE(NEW.fabric, ''),
            COALESCE(NEW.fabric_details, ''),
            COALESCE(NEW.description, ''),
            array_to_string(COALESCE(NEW.sizes, '{}'), ' '),
            array_to_string(COALESCE(NEW.tags, '{}'), ' '),
            array_to_string(COALESCE(NEW.collection_slugs, '{}'), ' '),
            v_color_text
        )
    );
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_product_search_text ON public.products;
CREATE TRIGGER trg_sync_product_search_text
    BEFORE INSERT OR UPDATE ON public.products
    FOR EACH ROW EXECUTE FUNCTION public.sync_product_search_text();

-- Safe public RPC for per-color & per-size variant stock on PDPs
CREATE OR REPLACE FUNCTION public.get_product_variant_stock(p_product_id UUID)
RETURNS TABLE (
    sku             TEXT,
    size            TEXT,
    color_name      TEXT,
    color_hex       TEXT,
    available_stock INT
)
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
    SELECT
        i.sku,
        i.size,
        i.color_name,
        i.color_hex,
        GREATEST(0, i.available_stock)::INT AS available_stock
    FROM public.inventory i
    INNER JOIN public.products p ON p.id = i.product_id
    WHERE i.product_id = p_product_id
      AND ((p.status = 'PUBLISHED' AND p.is_archived = FALSE) OR public.is_staff());
$$;

REVOKE ALL ON FUNCTION public.get_product_variant_stock(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_product_variant_stock(UUID) TO anon, authenticated, service_role;

-- ------------------------------------------------------------------------------
-- 3. ADMIN & CUSTOMER AUTHENTICATION SEPARATION (RBAC + RLS HARDENING)
-- ------------------------------------------------------------------------------
ALTER TABLE public.staff_roles DROP CONSTRAINT IF EXISTS staff_roles_role_check;
ALTER TABLE public.staff_roles ADD CONSTRAINT staff_roles_role_check CHECK (
    role IN (
        'SuperAdmin',
        'Admin',
        'Manager',
        'Staff',
        'ProductManager',
        'InventoryManager',
        'OrderManager',
        'FinanceManager',
        'MarketingManager',
        'ProcurementManager',
        'CustomerSupport',
        'Analyst'
    )
);

-- Update has_role so Admin is treated cleanly alongside SuperAdmin for catalog/ops when assigned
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
      AND (role = required_role OR role = 'SuperAdmin' OR (role = 'Admin' AND required_role <> 'SuperAdmin'))
  );
$$;

CREATE OR REPLACE FUNCTION public.has_role(required_role TEXT)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT public.has_role(required_role, auth.uid());
$$;

-- Returns TRUE if caller exists in staff_roles (regardless of active status)
CREATE OR REPLACE FUNCTION public.is_current_user_staff()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.staff_roles
    WHERE user_id = auth.uid()
  );
$$;

-- Returns TRUE strictly for authenticated non-staff customer accounts
CREATE OR REPLACE FUNCTION public.is_customer_only()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT auth.uid() IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.staff_roles
    WHERE user_id = auth.uid()
  );
$$;

REVOKE ALL ON FUNCTION public.is_current_user_staff() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_current_user_staff() TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.is_customer_only() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_customer_only() TO authenticated, service_role;

-- Harden customer-only tables so Admin/Staff sessions can NEVER read/write customer carts, wishlists, addresses, reviews, or orders as customers
DROP POLICY IF EXISTS "profiles_select_own_or_staff" ON public.profiles;
CREATE POLICY "profiles_select_own_or_staff"
    ON public.profiles FOR SELECT
    USING ((auth.uid() = id AND public.is_customer_only()) OR public.is_staff());

DROP POLICY IF EXISTS "profiles_insert_own" ON public.profiles;
CREATE POLICY "profiles_insert_own"
    ON public.profiles FOR INSERT
    WITH CHECK (auth.uid() = id AND public.is_customer_only());

DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
CREATE POLICY "profiles_update_own"
    ON public.profiles FOR UPDATE
    USING (auth.uid() = id AND public.is_customer_only())
    WITH CHECK (auth.uid() = id AND public.is_customer_only());

DROP POLICY IF EXISTS "user_addresses_select_own_or_staff" ON public.user_addresses;
CREATE POLICY "user_addresses_select_own_or_staff"
    ON public.user_addresses FOR SELECT
    USING ((user_id = auth.uid() AND public.is_customer_only()) OR public.is_staff());

DROP POLICY IF EXISTS "user_addresses_insert_own" ON public.user_addresses;
CREATE POLICY "user_addresses_insert_own"
    ON public.user_addresses FOR INSERT
    WITH CHECK (user_id = auth.uid() AND public.is_customer_only());

DROP POLICY IF EXISTS "user_addresses_update_own" ON public.user_addresses;
CREATE POLICY "user_addresses_update_own"
    ON public.user_addresses FOR UPDATE
    USING (user_id = auth.uid() AND public.is_customer_only())
    WITH CHECK (user_id = auth.uid() AND public.is_customer_only());

DROP POLICY IF EXISTS "user_addresses_delete_own" ON public.user_addresses;
CREATE POLICY "user_addresses_delete_own"
    ON public.user_addresses FOR DELETE
    USING (user_id = auth.uid() AND public.is_customer_only());

DROP POLICY IF EXISTS "carts_select_own" ON public.carts;
CREATE POLICY "carts_select_own"
    ON public.carts FOR SELECT
    USING (user_id = auth.uid() AND public.is_customer_only());

DROP POLICY IF EXISTS "carts_insert_own" ON public.carts;
CREATE POLICY "carts_insert_own"
    ON public.carts FOR INSERT
    WITH CHECK (user_id = auth.uid() AND public.is_customer_only());

DROP POLICY IF EXISTS "carts_update_own" ON public.carts;
CREATE POLICY "carts_update_own"
    ON public.carts FOR UPDATE
    USING (user_id = auth.uid() AND public.is_customer_only())
    WITH CHECK (user_id = auth.uid() AND public.is_customer_only());

DROP POLICY IF EXISTS "carts_delete_own" ON public.carts;
CREATE POLICY "carts_delete_own"
    ON public.carts FOR DELETE
    USING (user_id = auth.uid() AND public.is_customer_only());

DROP POLICY IF EXISTS "cart_items_select_own" ON public.cart_items;
CREATE POLICY "cart_items_select_own"
    ON public.cart_items FOR SELECT
    USING (public.is_customer_only() AND EXISTS (SELECT 1 FROM public.carts WHERE id = cart_items.cart_id AND user_id = auth.uid()));

DROP POLICY IF EXISTS "cart_items_insert_own" ON public.cart_items;
CREATE POLICY "cart_items_insert_own"
    ON public.cart_items FOR INSERT
    WITH CHECK (public.is_customer_only() AND EXISTS (SELECT 1 FROM public.carts WHERE id = cart_items.cart_id AND user_id = auth.uid()));

DROP POLICY IF EXISTS "cart_items_update_own" ON public.cart_items;
CREATE POLICY "cart_items_update_own"
    ON public.cart_items FOR UPDATE
    USING (public.is_customer_only() AND EXISTS (SELECT 1 FROM public.carts WHERE id = cart_items.cart_id AND user_id = auth.uid()))
    WITH CHECK (public.is_customer_only() AND EXISTS (SELECT 1 FROM public.carts WHERE id = cart_items.cart_id AND user_id = auth.uid()));

DROP POLICY IF EXISTS "cart_items_delete_own" ON public.cart_items;
CREATE POLICY "cart_items_delete_own"
    ON public.cart_items FOR DELETE
    USING (public.is_customer_only() AND EXISTS (SELECT 1 FROM public.carts WHERE id = cart_items.cart_id AND user_id = auth.uid()));

DROP POLICY IF EXISTS "wishlists_select_own" ON public.wishlists;
CREATE POLICY "wishlists_select_own"
    ON public.wishlists FOR SELECT
    USING (user_id = auth.uid() AND public.is_customer_only());

DROP POLICY IF EXISTS "wishlists_insert_own" ON public.wishlists;
CREATE POLICY "wishlists_insert_own"
    ON public.wishlists FOR INSERT
    WITH CHECK (user_id = auth.uid() AND public.is_customer_only());

DROP POLICY IF EXISTS "wishlists_update_own" ON public.wishlists;
CREATE POLICY "wishlists_update_own"
    ON public.wishlists FOR UPDATE
    USING (user_id = auth.uid() AND public.is_customer_only())
    WITH CHECK (user_id = auth.uid() AND public.is_customer_only());

DROP POLICY IF EXISTS "wishlists_delete_own" ON public.wishlists;
CREATE POLICY "wishlists_delete_own"
    ON public.wishlists FOR DELETE
    USING (user_id = auth.uid() AND public.is_customer_only());

DROP POLICY IF EXISTS "wishlist_items_select_own" ON public.wishlist_items;
CREATE POLICY "wishlist_items_select_own"
    ON public.wishlist_items FOR SELECT
    USING (public.is_customer_only() AND EXISTS (SELECT 1 FROM public.wishlists WHERE id = wishlist_items.wishlist_id AND user_id = auth.uid()));

DROP POLICY IF EXISTS "wishlist_items_insert_own" ON public.wishlist_items;
CREATE POLICY "wishlist_items_insert_own"
    ON public.wishlist_items FOR INSERT
    WITH CHECK (public.is_customer_only() AND EXISTS (SELECT 1 FROM public.wishlists WHERE id = wishlist_items.wishlist_id AND user_id = auth.uid()));

DROP POLICY IF EXISTS "wishlist_items_delete_own" ON public.wishlist_items;
CREATE POLICY "wishlist_items_delete_own"
    ON public.wishlist_items FOR DELETE
    USING (public.is_customer_only() AND EXISTS (SELECT 1 FROM public.wishlists WHERE id = wishlist_items.wishlist_id AND user_id = auth.uid()));

DROP POLICY IF EXISTS "orders_select_own_or_staff" ON public.orders;
CREATE POLICY "orders_select_own_or_staff"
    ON public.orders FOR SELECT
    USING ((customer_id = auth.uid() AND public.is_customer_only()) OR public.is_staff());

DROP POLICY IF EXISTS "Customers read own requests" ON public.order_requests;
CREATE POLICY "Customers read own requests"
    ON public.order_requests FOR SELECT
    USING ((customer_id = auth.uid() AND public.is_customer_only()) OR public.is_staff());

DROP POLICY IF EXISTS "Customers create own requests" ON public.order_requests;
CREATE POLICY "Customers create own requests"
    ON public.order_requests FOR INSERT
    WITH CHECK (customer_id = auth.uid() AND public.is_customer_only());

DROP POLICY IF EXISTS "Customers read own notifications" ON public.customer_notifications;
CREATE POLICY "Customers read own notifications"
    ON public.customer_notifications FOR SELECT TO authenticated
    USING ((user_id = auth.uid() AND public.is_customer_only()) OR public.is_staff());

DROP POLICY IF EXISTS "Customers insert own reviews" ON public.product_reviews;
CREATE POLICY "Customers insert own reviews"
    ON public.product_reviews FOR INSERT
    WITH CHECK (
        user_id = auth.uid()
        AND public.is_customer_only()
        AND public.can_review_order_item(auth.uid(), product_id, order_id)
    );
