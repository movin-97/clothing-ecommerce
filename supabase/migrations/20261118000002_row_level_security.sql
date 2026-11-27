-- ==============================================================================
-- ATELIER WOMEN — Row Level Security (RLS) Policies
-- Comprehensive, Production-Grade Database & Storage Security Policies
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. ENABLE RLS ON ALL TABLES
-- ------------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.collections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.carts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cart_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wishlists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wishlist_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- ------------------------------------------------------------------------------
-- 2. PROFILES POLICIES
-- ------------------------------------------------------------------------------
-- Customers can read their own profile. Staff can read customer profiles.
CREATE POLICY "profiles_select_own_or_staff"
    ON public.profiles FOR SELECT
    USING (auth.uid() = id OR public.is_staff());

-- Customers can insert their own profile
CREATE POLICY "profiles_insert_own"
    ON public.profiles FOR INSERT
    WITH CHECK (auth.uid() = id);

-- Customers can update their own profile details
CREATE POLICY "profiles_update_own"
    ON public.profiles FOR UPDATE
    USING (auth.uid() = id)
    WITH CHECK (auth.uid() = id);

-- Only SuperAdmin can delete profiles (soft deletion via account_status preferred)
CREATE POLICY "profiles_delete_super_admin"
    ON public.profiles FOR DELETE
    USING (public.is_super_admin());

-- ------------------------------------------------------------------------------
-- 3. USER ADDRESSES POLICIES
-- ------------------------------------------------------------------------------
CREATE POLICY "user_addresses_select_own_or_staff"
    ON public.user_addresses FOR SELECT
    USING (user_id = auth.uid() OR public.is_staff());

CREATE POLICY "user_addresses_insert_own"
    ON public.user_addresses FOR INSERT
    WITH CHECK (user_id = auth.uid());

CREATE POLICY "user_addresses_update_own"
    ON public.user_addresses FOR UPDATE
    USING (user_id = auth.uid())
    WITH CHECK (user_id = auth.uid());

CREATE POLICY "user_addresses_delete_own"
    ON public.user_addresses FOR DELETE
    USING (user_id = auth.uid());

-- ------------------------------------------------------------------------------
-- 4. STAFF ROLES POLICIES (STRICT ZERO-PRIVILEGE ESCALATION)
-- ------------------------------------------------------------------------------
-- Staff can view their own roles, SuperAdmin can view all
CREATE POLICY "staff_roles_select"
    ON public.staff_roles FOR SELECT
    USING (user_id = auth.uid() OR public.is_super_admin());

-- Only SuperAdmin can grant, modify, or revoke staff roles
CREATE POLICY "staff_roles_insert_super_admin"
    ON public.staff_roles FOR INSERT
    WITH CHECK (public.is_super_admin());

CREATE POLICY "staff_roles_update_super_admin"
    ON public.staff_roles FOR UPDATE
    USING (public.is_super_admin())
    WITH CHECK (public.is_super_admin());

CREATE POLICY "staff_roles_delete_super_admin"
    ON public.staff_roles FOR DELETE
    USING (public.is_super_admin());

-- ------------------------------------------------------------------------------
-- 5. CATEGORIES POLICIES
-- ------------------------------------------------------------------------------
-- Public can view active categories; Staff can view all
CREATE POLICY "categories_select_public"
    ON public.categories FOR SELECT
    USING (is_active = TRUE OR public.is_staff());

CREATE POLICY "categories_insert_product_manager"
    ON public.categories FOR INSERT
    WITH CHECK (public.has_role('ProductManager') OR public.is_super_admin());

CREATE POLICY "categories_update_product_manager"
    ON public.categories FOR UPDATE
    USING (public.has_role('ProductManager') OR public.is_super_admin())
    WITH CHECK (public.has_role('ProductManager') OR public.is_super_admin());

CREATE POLICY "categories_delete_product_manager"
    ON public.categories FOR DELETE
    USING (public.is_super_admin());

-- ------------------------------------------------------------------------------
-- 6. COLLECTIONS POLICIES
-- ------------------------------------------------------------------------------
CREATE POLICY "collections_select_public"
    ON public.collections FOR SELECT
    USING (is_active = TRUE OR public.is_staff());

CREATE POLICY "collections_insert_product_manager"
    ON public.collections FOR INSERT
    WITH CHECK (public.has_role('ProductManager') OR public.is_super_admin());

CREATE POLICY "collections_update_product_manager"
    ON public.collections FOR UPDATE
    USING (public.has_role('ProductManager') OR public.is_super_admin())
    WITH CHECK (public.has_role('ProductManager') OR public.is_super_admin());

CREATE POLICY "collections_delete_product_manager"
    ON public.collections FOR DELETE
    USING (public.is_super_admin());

-- ------------------------------------------------------------------------------
-- 7. PRODUCTS POLICIES
-- ------------------------------------------------------------------------------
-- Public can view published, non-archived products; Staff can view all
CREATE POLICY "products_select_published"
    ON public.products FOR SELECT
    USING ((status = 'PUBLISHED' AND is_archived = FALSE) OR public.is_staff());

CREATE POLICY "products_insert_product_manager"
    ON public.products FOR INSERT
    WITH CHECK (public.has_role('ProductManager') OR public.is_super_admin());

CREATE POLICY "products_update_product_manager"
    ON public.products FOR UPDATE
    USING (public.has_role('ProductManager') OR public.is_super_admin())
    WITH CHECK (public.has_role('ProductManager') OR public.is_super_admin());

CREATE POLICY "products_delete_super_admin"
    ON public.products FOR DELETE
    USING (public.is_super_admin());

-- ------------------------------------------------------------------------------
-- 8. INVENTORY POLICIES
-- ------------------------------------------------------------------------------
-- Stock is server-only / staff visible
CREATE POLICY "inventory_select_staff"
    ON public.inventory FOR SELECT
    USING (public.is_staff());

CREATE POLICY "inventory_mutate_staff"
    ON public.inventory FOR ALL
    USING (public.has_role('InventoryManager') OR public.is_super_admin())
    WITH CHECK (public.has_role('InventoryManager') OR public.is_super_admin());

-- ------------------------------------------------------------------------------
-- 9. SHOPPING CART POLICIES
-- ------------------------------------------------------------------------------
CREATE POLICY "carts_select_own"
    ON public.carts FOR SELECT
    USING (user_id = auth.uid());

CREATE POLICY "carts_insert_own"
    ON public.carts FOR INSERT
    WITH CHECK (user_id = auth.uid());

CREATE POLICY "carts_update_own"
    ON public.carts FOR UPDATE
    USING (user_id = auth.uid())
    WITH CHECK (user_id = auth.uid());

CREATE POLICY "carts_delete_own"
    ON public.carts FOR DELETE
    USING (user_id = auth.uid());

-- Cart Items
CREATE POLICY "cart_items_select_own"
    ON public.cart_items FOR SELECT
    USING (EXISTS (
        SELECT 1 FROM public.carts WHERE id = cart_items.cart_id AND user_id = auth.uid()
    ));

CREATE POLICY "cart_items_insert_own"
    ON public.cart_items FOR INSERT
    WITH CHECK (EXISTS (
        SELECT 1 FROM public.carts WHERE id = cart_items.cart_id AND user_id = auth.uid()
    ));

CREATE POLICY "cart_items_update_own"
    ON public.cart_items FOR UPDATE
    USING (EXISTS (
        SELECT 1 FROM public.carts WHERE id = cart_items.cart_id AND user_id = auth.uid()
    ))
    WITH CHECK (EXISTS (
        SELECT 1 FROM public.carts WHERE id = cart_items.cart_id AND user_id = auth.uid()
    ));

CREATE POLICY "cart_items_delete_own"
    ON public.cart_items FOR DELETE
    USING (EXISTS (
        SELECT 1 FROM public.carts WHERE id = cart_items.cart_id AND user_id = auth.uid()
    ));

-- ------------------------------------------------------------------------------
-- 10. WISHLIST POLICIES
-- ------------------------------------------------------------------------------
CREATE POLICY "wishlists_select_own"
    ON public.wishlists FOR SELECT
    USING (user_id = auth.uid());

CREATE POLICY "wishlists_insert_own"
    ON public.wishlists FOR INSERT
    WITH CHECK (user_id = auth.uid());

CREATE POLICY "wishlists_update_own"
    ON public.wishlists FOR UPDATE
    USING (user_id = auth.uid())
    WITH CHECK (user_id = auth.uid());

CREATE POLICY "wishlists_delete_own"
    ON public.wishlists FOR DELETE
    USING (user_id = auth.uid());

-- Wishlist Items
CREATE POLICY "wishlist_items_select_own"
    ON public.wishlist_items FOR SELECT
    USING (EXISTS (
        SELECT 1 FROM public.wishlists WHERE id = wishlist_items.wishlist_id AND user_id = auth.uid()
    ));

CREATE POLICY "wishlist_items_insert_own"
    ON public.wishlist_items FOR INSERT
    WITH CHECK (EXISTS (
        SELECT 1 FROM public.wishlists WHERE id = wishlist_items.wishlist_id AND user_id = auth.uid()
    ));

CREATE POLICY "wishlist_items_delete_own"
    ON public.wishlist_items FOR DELETE
    USING (EXISTS (
        SELECT 1 FROM public.wishlists WHERE id = wishlist_items.wishlist_id AND user_id = auth.uid()
    ));

-- ------------------------------------------------------------------------------
-- 11. ORDERS POLICIES
-- ------------------------------------------------------------------------------
-- Customer can read only their own orders. Staff can read all orders.
CREATE POLICY "orders_select_own_or_staff"
    ON public.orders FOR SELECT
    USING (customer_id = auth.uid() OR public.is_staff());

-- Client cannot directly insert or modify orders — handled via Edge Functions (Service Role)
-- Staff with OrderManager can update status for fulfillment
CREATE POLICY "orders_update_order_manager"
    ON public.orders FOR UPDATE
    USING (public.has_role('OrderManager') OR public.is_super_admin())
    WITH CHECK (public.has_role('OrderManager') OR public.is_super_admin());

-- ------------------------------------------------------------------------------
-- 12. PAYMENT EVENTS POLICIES (WEBHOOK LEDGER)
-- ------------------------------------------------------------------------------
-- Strictly server-only / Edge Function (Service Role)
CREATE POLICY "payment_events_select_staff"
    ON public.payment_events FOR SELECT
    USING (public.has_role('FinanceManager') OR public.is_super_admin());

-- ------------------------------------------------------------------------------
-- 13. AUDIT LOGS POLICIES
-- ------------------------------------------------------------------------------
-- Append-only. Visible exclusively to SuperAdmin
CREATE POLICY "audit_logs_select_super_admin"
    ON public.audit_logs FOR SELECT
    USING (public.is_super_admin());
