-- ==============================================================================
-- ELAVIN FASHION HUB — Complete E-Commerce Schema Migration
-- Migration: 20261127000001_elavin_complete_ecommerce.sql
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. PRODUCTS TABLE: TAGS, MULTI-COLLECTION ASSIGNMENTS, GST RATE & WEIGHT
-- ------------------------------------------------------------------------------
ALTER TABLE public.products
    ADD COLUMN IF NOT EXISTS is_new BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS tags TEXT[] NOT NULL DEFAULT '{}',
    ADD COLUMN IF NOT EXISTS collection_slugs TEXT[] NOT NULL DEFAULT '{}',
    ADD COLUMN IF NOT EXISTS gst_rate NUMERIC(5, 2) NOT NULL DEFAULT 12.00,
    ADD COLUMN IF NOT EXISTS weight_grams INT NOT NULL DEFAULT 500;

CREATE INDEX IF NOT EXISTS idx_products_tags ON public.products USING GIN (tags);
CREATE INDEX IF NOT EXISTS idx_products_collection_slugs ON public.products USING GIN (collection_slugs);
CREATE INDEX IF NOT EXISTS idx_products_is_new ON public.products(is_new);

-- Backfill existing products safely without overwriting custom arrays
UPDATE public.products
SET collection_slugs = ARRAY[collection_slug]
WHERE collection_slug IS NOT NULL
  AND collection_slug <> ''
  AND (collection_slugs IS NULL OR cardinality(collection_slugs) = 0);

UPDATE public.products
SET tags = ARRAY_REMOVE(ARRAY[
    CASE WHEN category_slug = 'dresses' THEN 'dresses' END,
    CASE WHEN category_slug IN ('ethnic-wear', 'kurti-sets') THEN 'kurti-sets' END,
    CASE WHEN collection_slug = 'new-arrivals' OR is_new THEN 'new-arrivals' END
], NULL)
WHERE tags IS NULL OR cardinality(tags) = 0;

-- ------------------------------------------------------------------------------
-- 2. CART ITEMS: ALLOW MULTI-COLOR VARIANTS PER PRODUCT & SIZE
-- ------------------------------------------------------------------------------
ALTER TABLE public.cart_items
    DROP CONSTRAINT IF EXISTS cart_items_cart_id_product_id_selected_size_key;

ALTER TABLE public.cart_items
    DROP CONSTRAINT IF EXISTS cart_items_cart_id_product_id_size_color_key;

ALTER TABLE public.cart_items
    ADD CONSTRAINT cart_items_cart_id_product_id_size_color_key
    UNIQUE (cart_id, product_id, selected_size, selected_color);

-- ------------------------------------------------------------------------------
-- 3. PRODUCT REVIEWS: DELIVERED-ONLY ORDER-ITEM ELIGIBILITY & ADMIN MODERATION
-- ------------------------------------------------------------------------------
ALTER TABLE public.product_reviews
    DROP CONSTRAINT IF EXISTS uq_product_reviews_user_product;

ALTER TABLE public.product_reviews
    ADD COLUMN IF NOT EXISTS order_item_ref TEXT NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS edited_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS edited_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS admin_notes TEXT;

ALTER TABLE public.product_reviews
    ALTER COLUMN status SET DEFAULT 'PENDING';

-- Enforce uniqueness per purchased order + product + item ref (allows repeat orders)
DROP INDEX IF EXISTS uq_product_reviews_order_item;
CREATE UNIQUE INDEX uq_product_reviews_order_item
    ON public.product_reviews(order_id, product_id, order_item_ref)
    WHERE order_id IS NOT NULL;

-- Strict Delivered Purchase Validator (Order-specific + Global fallback check)
CREATE OR REPLACE FUNCTION public.can_review_order_item(
    p_user_id UUID,
    p_product_id UUID,
    p_order_id UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
BEGIN
    IF p_user_id IS NULL OR p_product_id IS NULL OR p_order_id IS NULL THEN
        RETURN FALSE;
    END IF;

    RETURN EXISTS (
        SELECT 1
        FROM public.orders o
        CROSS JOIN LATERAL jsonb_array_elements(o.items) AS item
        WHERE o.id = p_order_id
          AND o.customer_id = p_user_id
          AND o.order_status = 'DELIVERED'
          AND (
              (item->>'productId') = p_product_id::TEXT
              OR (item->>'productSlug') IN (SELECT slug FROM public.products WHERE id = p_product_id)
          )
    );
END;
$$;

CREATE OR REPLACE FUNCTION public.can_review_product(p_user_id UUID, p_product_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
BEGIN
    IF p_user_id IS NULL OR p_product_id IS NULL THEN
        RETURN FALSE;
    END IF;

    RETURN EXISTS (
        SELECT 1
        FROM public.orders o
        CROSS JOIN LATERAL jsonb_array_elements(o.items) AS item
        WHERE o.customer_id = p_user_id
          AND o.order_status = 'DELIVERED'
          AND (
              (item->>'productId') = p_product_id::TEXT
              OR (item->>'productSlug') IN (SELECT slug FROM public.products WHERE id = p_product_id)
          )
    );
END;
$$;

-- Fetch eligible DELIVERED purchases for the calling customer & product
CREATE OR REPLACE FUNCTION public.get_eligible_review_purchases(p_product_id UUID)
RETURNS TABLE (
    order_id UUID,
    order_number TEXT,
    delivered_at TIMESTAMPTZ,
    order_item_ref TEXT,
    selected_size TEXT,
    selected_color TEXT,
    already_reviewed BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
DECLARE
    v_user_id UUID := auth.uid();
BEGIN
    IF v_user_id IS NULL OR p_product_id IS NULL THEN
        RETURN;
    END IF;

    RETURN QUERY
    SELECT DISTINCT ON (o.id, ref_key)
        o.id AS order_id,
        COALESCE(o.order_number, 'ORD-' || UPPER(LEFT(o.id::TEXT, 8))) AS order_number,
        COALESCE(o.delivered_at, o.updated_at, o.created_at) AS delivered_at,
        ref_key AS order_item_ref,
        COALESCE(item->>'selectedSize', 'Standard') AS selected_size,
        COALESCE(item->>'selectedColor', 'Classic') AS selected_color,
        EXISTS (
            SELECT 1 FROM public.product_reviews pr
            WHERE pr.order_id = o.id
              AND pr.product_id = p_product_id
              AND pr.order_item_ref = ref_key
        ) AS already_reviewed
    FROM public.orders o
    CROSS JOIN LATERAL jsonb_array_elements(o.items) WITH ORDINALITY AS t(item, ord_idx)
    CROSS JOIN LATERAL (
        SELECT p_product_id::TEXT || '::' || COALESCE(NULLIF(item->>'selectedSize', ''), 'STD') || '::' || COALESCE(NULLIF(item->>'selectedColor', ''), 'DEF') AS ref_key
    ) rk
    WHERE o.customer_id = v_user_id
      AND o.order_status = 'DELIVERED'
      AND (
          (item->>'productId') = p_product_id::TEXT
          OR (item->>'productSlug') IN (SELECT slug FROM public.products WHERE id = p_product_id)
      )
    ORDER BY o.id, ref_key, o.created_at DESC;
END;
$$;

REVOKE ALL ON FUNCTION public.get_eligible_review_purchases(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_eligible_review_purchases(UUID) TO authenticated, service_role;

-- Guard trigger so review purchase provenance can never be forged on update (even by staff edits)
CREATE OR REPLACE FUNCTION public.guard_product_review_integrity()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    IF TG_OP = 'UPDATE' THEN
        IF NEW.user_id IS DISTINCT FROM OLD.user_id
           OR NEW.product_id IS DISTINCT FROM OLD.product_id
           OR NEW.order_id IS DISTINCT FROM OLD.order_id
           OR NEW.order_item_ref IS DISTINCT FROM OLD.order_item_ref THEN
            RAISE EXCEPTION 'Cannot alter verified purchase provenance of an existing review';
        END IF;

        IF public.is_staff(auth.uid()) AND NOT public.can_review_order_item(OLD.user_id, OLD.product_id, OLD.order_id) THEN
            -- Allow status/moderation only if record already existed validly; block forging verified_purchase
            NEW.verified_purchase := OLD.verified_purchase;
        END IF;

        NEW.updated_at := timezone('utc', now());
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_product_review_integrity ON public.product_reviews;
CREATE TRIGGER trg_guard_product_review_integrity
    BEFORE UPDATE ON public.product_reviews
    FOR EACH ROW
    EXECUTE FUNCTION public.guard_product_review_integrity();

-- Update RLS policies on product_reviews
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
    TO authenticated
    WITH CHECK (
        auth.uid() = user_id
        AND status = 'PENDING'
        AND order_id IS NOT NULL
        AND length(trim(order_item_ref)) > 0
        AND public.can_review_order_item(auth.uid(), product_id, order_id)
    );

DROP POLICY IF EXISTS "Authors can update own reviews" ON public.product_reviews;
DROP POLICY IF EXISTS "Staff can moderate or update reviews" ON public.product_reviews;
CREATE POLICY "Staff can moderate or update reviews"
    ON public.product_reviews
    FOR UPDATE
    TO authenticated
    USING (
        public.has_permission('REVIEW_MODERATE', auth.uid())
        OR public.is_super_admin(auth.uid())
    )
    WITH CHECK (
        public.has_permission('REVIEW_MODERATE', auth.uid())
        OR public.is_super_admin(auth.uid())
    );

DROP POLICY IF EXISTS "Staff can moderate reviews" ON public.product_reviews;
DROP POLICY IF EXISTS "Staff or authors can delete reviews" ON public.product_reviews;
CREATE POLICY "Staff or authors can delete reviews"
    ON public.product_reviews
    FOR DELETE
    TO authenticated
    USING (
        auth.uid() = user_id
        OR public.has_permission('REVIEW_MODERATE', auth.uid())
        OR public.is_super_admin(auth.uid())
    );

-- ------------------------------------------------------------------------------
-- 4. COUPONS: PER-CUSTOMER LIMITS & ELIGIBLE PRODUCTS / CATEGORIES
-- ------------------------------------------------------------------------------
ALTER TABLE public.coupons
    ADD COLUMN IF NOT EXISTS per_customer_limit INTEGER,
    ADD COLUMN IF NOT EXISTS eligible_product_ids UUID[] NOT NULL DEFAULT '{}',
    ADD COLUMN IF NOT EXISTS eligible_category_slugs TEXT[] NOT NULL DEFAULT '{}';

ALTER TABLE public.order_coupon_redemptions
    ADD COLUMN IF NOT EXISTS customer_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS discount_applied NUMERIC(10, 2) NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_order_coupon_redemptions_customer
    ON public.order_coupon_redemptions(coupon_id, customer_id);

-- Drop older validate_coupon before recreating with richer validation
DROP FUNCTION IF EXISTS public.validate_coupon(TEXT, NUMERIC, UUID);
DROP FUNCTION IF EXISTS public.validate_coupon(TEXT, NUMERIC, UUID, JSONB);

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

    IF COALESCE(p_order_total, v_eligible_subtotal) < v_coupon.min_order_value THEN
        RETURN jsonb_build_object(
            'valid', FALSE,
            'error', format('Minimum order value of ₹%s required for this code.', v_coupon.min_order_value)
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
        'description', v_coupon.description
    );
END;
$$;

-- 3-argument compatibility wrapper
CREATE OR REPLACE FUNCTION public.validate_coupon(
    p_code        TEXT,
    p_order_total NUMERIC,
    p_customer_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
    SELECT public.validate_coupon(p_code, p_order_total, p_customer_id, NULL::jsonb);
$$;

GRANT EXECUTE ON FUNCTION public.validate_coupon(TEXT, NUMERIC, UUID, JSONB) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.validate_coupon(TEXT, NUMERIC, UUID) TO anon, authenticated, service_role;

-- Enhance increment_coupon_usage to store customer_id & discount_applied
DROP FUNCTION IF EXISTS public.increment_coupon_usage(UUID, UUID);
CREATE OR REPLACE FUNCTION public.increment_coupon_usage(
    p_coupon_id        UUID,
    p_order_id         UUID,
    p_customer_id      UUID DEFAULT NULL,
    p_discount_applied NUMERIC DEFAULT 0
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_cust UUID;
BEGIN
    SELECT customer_id INTO v_cust
    FROM public.orders
    WHERE id = p_order_id AND payment_status = 'PAID';

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Order % is not in PAID status — coupon usage not incremented', p_order_id;
    END IF;

    IF EXISTS (
        SELECT 1 FROM public.order_coupon_redemptions
        WHERE order_id = p_order_id AND coupon_id = p_coupon_id
    ) THEN
        RETURN;
    END IF;

    INSERT INTO public.order_coupon_redemptions (order_id, coupon_id, customer_id, discount_applied)
    VALUES (p_order_id, p_coupon_id, COALESCE(p_customer_id, v_cust), COALESCE(p_discount_applied, 0))
    ON CONFLICT (order_id, coupon_id) DO NOTHING;

    UPDATE public.coupons
    SET used_count = used_count + 1,
        updated_at = timezone('utc', now())
    WHERE id = p_coupon_id;
END;
$$;

REVOKE ALL ON FUNCTION public.increment_coupon_usage(UUID, UUID, UUID, NUMERIC) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.increment_coupon_usage(UUID, UUID, UUID, NUMERIC) TO authenticated, service_role;

-- ------------------------------------------------------------------------------
-- 5. CAMPAIGNS TABLE: DYNAMIC PRODUCT & COLLECTION MERCHANDISING
-- ------------------------------------------------------------------------------
ALTER TABLE public.campaigns
    ADD COLUMN IF NOT EXISTS subtitle TEXT,
    ADD COLUMN IF NOT EXISTS hero_image TEXT,
    ADD COLUMN IF NOT EXISTS provenance_title TEXT,
    ADD COLUMN IF NOT EXISTS provenance_desc TEXT,
    ADD COLUMN IF NOT EXISTS cta_label TEXT,
    ADD COLUMN IF NOT EXISTS cta_href TEXT,
    ADD COLUMN IF NOT EXISTS featured_product_ids UUID[] NOT NULL DEFAULT '{}',
    ADD COLUMN IF NOT EXISTS featured_collection_slugs TEXT[] NOT NULL DEFAULT '{}';

DROP POLICY IF EXISTS "Public can view active campaigns" ON public.campaigns;
CREATE POLICY "Public can view active campaigns" ON public.campaigns
    FOR SELECT TO public
    USING (is_active = true);

-- ------------------------------------------------------------------------------
-- 6. STATE-WISE SHIPPING & PINCODE RESOLUTION (ALL 36 INDIAN STATES & UTs)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.shipping_state_rates (
    state_code         TEXT PRIMARY KEY,
    state_name         TEXT UNIQUE NOT NULL,
    is_ut              BOOLEAN NOT NULL DEFAULT FALSE,
    base_weight_grams  INT NOT NULL DEFAULT 500 CHECK (base_weight_grams > 0),
    rate_per_slab      NUMERIC(10, 2) NOT NULL DEFAULT 120.00 CHECK (rate_per_slab >= 0),
    is_enabled         BOOLEAN NOT NULL DEFAULT TRUE,
    updated_at         TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

ALTER TABLE public.shipping_state_rates ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can read shipping state rates" ON public.shipping_state_rates;
CREATE POLICY "Public can read shipping state rates" ON public.shipping_state_rates
    FOR SELECT TO public USING (true);

DROP POLICY IF EXISTS "Staff can manage shipping state rates" ON public.shipping_state_rates;
CREATE POLICY "Staff can manage shipping state rates" ON public.shipping_state_rates
    FOR ALL TO authenticated
    USING (public.has_permission('STORE_SETTINGS_EDIT', auth.uid()) OR public.is_super_admin(auth.uid()))
    WITH CHECK (public.has_permission('STORE_SETTINGS_EDIT', auth.uid()) OR public.is_super_admin(auth.uid()));

-- Seed all 28 States + 8 Union Territories (preserve existing rows on conflict)
INSERT INTO public.shipping_state_rates (state_code, state_name, is_ut, base_weight_grams, rate_per_slab, is_enabled)
VALUES
    ('AP', 'Andhra Pradesh', FALSE, 500, 120, TRUE),
    ('AR', 'Arunachal Pradesh', FALSE, 500, 180, TRUE),
    ('AS', 'Assam', FALSE, 500, 160, TRUE),
    ('BR', 'Bihar', FALSE, 500, 140, TRUE),
    ('CG', 'Chhattisgarh', FALSE, 500, 130, TRUE),
    ('GA', 'Goa', FALSE, 500, 100, TRUE),
    ('GJ', 'Gujarat', FALSE, 500, 100, TRUE),
    ('HR', 'Haryana', FALSE, 500, 110, TRUE),
    ('HP', 'Himachal Pradesh', FALSE, 500, 140, TRUE),
    ('JH', 'Jharkhand', FALSE, 500, 140, TRUE),
    ('KA', 'Karnataka', FALSE, 500, 110, TRUE),
    ('KL', 'Kerala', FALSE, 500, 120, TRUE),
    ('MP', 'Madhya Pradesh', FALSE, 500, 120, TRUE),
    ('MH', 'Maharashtra', FALSE, 500, 80, TRUE),
    ('MN', 'Manipur', FALSE, 500, 180, TRUE),
    ('ML', 'Meghalaya', FALSE, 500, 170, TRUE),
    ('MZ', 'Mizoram', FALSE, 500, 180, TRUE),
    ('NL', 'Nagaland', FALSE, 500, 180, TRUE),
    ('OD', 'Odisha', FALSE, 500, 130, TRUE),
    ('PB', 'Punjab', FALSE, 500, 120, TRUE),
    ('RJ', 'Rajasthan', FALSE, 500, 110, TRUE),
    ('SK', 'Sikkim', FALSE, 500, 170, TRUE),
    ('TN', 'Tamil Nadu', FALSE, 500, 120, TRUE),
    ('TS', 'Telangana', FALSE, 500, 110, TRUE),
    ('TR', 'Tripura', FALSE, 500, 180, TRUE),
    ('UP', 'Uttar Pradesh', FALSE, 500, 120, TRUE),
    ('UK', 'Uttarakhand', FALSE, 500, 130, TRUE),
    ('WB', 'West Bengal', FALSE, 500, 130, TRUE),
    ('AN', 'Andaman and Nicobar Islands', TRUE, 500, 220, TRUE),
    ('CH', 'Chandigarh', TRUE, 500, 110, TRUE),
    ('DN', 'Dadra and Nagar Haveli and Daman and Diu', TRUE, 500, 100, TRUE),
    ('DL', 'Delhi', TRUE, 500, 100, TRUE),
    ('JK', 'Jammu and Kashmir', TRUE, 500, 160, TRUE),
    ('LA', 'Ladakh', TRUE, 500, 200, TRUE),
    ('LD', 'Lakshadweep', TRUE, 500, 220, TRUE),
    ('PY', 'Puducherry', TRUE, 500, 120, TRUE)
ON CONFLICT (state_code) DO NOTHING;

-- Prefix lookup table for authoritative India Post PIN -> State/UT resolution
CREATE TABLE IF NOT EXISTS public.pincode_state_prefixes (
    prefix     TEXT PRIMARY KEY,
    state_code TEXT NOT NULL REFERENCES public.shipping_state_rates(state_code) ON DELETE CASCADE
);

ALTER TABLE public.pincode_state_prefixes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can read pincode prefixes" ON public.pincode_state_prefixes;
CREATE POLICY "Public can read pincode prefixes" ON public.pincode_state_prefixes
    FOR SELECT TO public USING (true);

-- Populate India Post 3-digit PIN prefixes + 6-digit enclave exceptions
WITH prefix_ranges(state_code, start_p, end_p) AS (
    VALUES
        ('DL', 110, 110),
        ('HR', 121, 136),
        ('PB', 140, 152),
        ('CH', 160, 160),
        ('HP', 171, 177),
        ('JK', 180, 193),
        ('LA', 194, 194),
        ('UP', 201, 245),
        ('UK', 246, 246),
        ('UP', 247, 247),
        ('UK', 248, 249),
        ('UP', 250, 261),
        ('UK', 262, 263),
        ('UP', 271, 285),
        ('RJ', 301, 345),
        ('GJ', 360, 396),
        ('MH', 400, 402),
        ('GA', 403, 403),
        ('MH', 404, 445),
        ('MP', 450, 488),
        ('CG', 490, 497),
        ('TS', 500, 509),
        ('AP', 515, 535),
        ('KA', 560, 591),
        ('TN', 600, 643),
        ('KL', 670, 681),
        ('LD', 682, 682),
        ('KL', 683, 695),
        ('WB', 700, 736),
        ('SK', 737, 737),
        ('WB', 741, 743),
        ('AN', 744, 744),
        ('OD', 751, 770),
        ('AS', 781, 788),
        ('AR', 790, 792),
        ('ML', 793, 794),
        ('MN', 795, 795),
        ('MZ', 796, 796),
        ('NL', 797, 798),
        ('TR', 799, 799),
        ('BR', 800, 813),
        ('JH', 814, 816),
        ('BR', 821, 821),
        ('JH', 822, 822),
        ('BR', 823, 824),
        ('JH', 825, 835),
        ('BR', 841, 855)
)
INSERT INTO public.pincode_state_prefixes (prefix, state_code)
SELECT gs::TEXT, pr.state_code
FROM prefix_ranges pr
CROSS JOIN LATERAL generate_series(pr.start_p, pr.end_p) AS gs
ON CONFLICT (prefix) DO UPDATE SET state_code = EXCLUDED.state_code;

-- Exact UT & enclave overrides (Puducherry, Daman & Diu, Dadra & Nagar Haveli, Uttarakhand 2447xx/2476xx)
INSERT INTO public.pincode_state_prefixes (prefix, state_code)
VALUES
    ('605', 'PY'),
    ('6096', 'PY'),
    ('673310', 'PY'),
    ('533464', 'PY'),
    ('396210', 'DN'),
    ('396220', 'DN'),
    ('396230', 'DN'),
    ('396240', 'DN'),
    ('362520', 'DN'),
    ('2447', 'UK'),
    ('2476', 'UK')
ON CONFLICT (prefix) DO UPDATE SET state_code = EXCLUDED.state_code;

-- Ensure store_settings 'shipping' uses ₹1,500 free shipping threshold & cap
INSERT INTO public.store_settings (key, value, description)
VALUES (
    'shipping',
    jsonb_build_object(
        'freeShippingThreshold', 1500,
        'maxShippingCap', 250,
        'weightSlabGrams', 500,
        'standardDeliveryTimeline', '3 – 6 Business Days Pan-India',
        'expressDeliveryTimeline', '1 – 3 Business Days (Metro Express)',
        'returnWindowDays', 7,
        'qcWindowDays', 2,
        'courierPartners', jsonb_build_array('Blue Dart Express', 'Delhivery Air & Surface', 'DTDC Priority', 'India Post Speed Post'),
        'primaryVaultAddress', 'Elavin Fashion Hub Central Vault, Mumbai, Maharashtra 400013'
    ),
    'State-wise shipping rules, cap, and free shipping threshold'
)
ON CONFLICT (key) DO UPDATE
SET value = public.store_settings.value || jsonb_build_object(
    'freeShippingThreshold', 1500,
    'maxShippingCap', COALESCE((public.store_settings.value->>'maxShippingCap')::NUMERIC, 250),
    'weightSlabGrams', COALESCE((public.store_settings.value->>'weightSlabGrams')::INT, 500)
),
updated_at = timezone('utc', now());

-- Update general store settings default identity to Elavin Fashion Hub if still legacy ATELIER
INSERT INTO public.store_settings (key, value, description)
VALUES (
    'general',
    jsonb_build_object(
        'storeName', 'Elavin Fashion Hub',
        'tagline', 'Contemporary Women''s Luxury & Handcrafted Apparel',
        'supportEmail', 'concierge@elavinfashionhub.com',
        'supportPhone', '+91 22 6900 4800',
        'address', 'Elavin House, Lower Parel, Mumbai, Maharashtra 400013, India',
        'operatingHours', 'Monday – Saturday, 10:00 AM – 7:00 PM IST',
        'logoUrl', '',
        'currency', 'INR',
        'timezone', 'Asia/Kolkata',
        'maintenanceMode', false,
        'dpoName', 'Priya V. Sharma, Head of Governance',
        'dpoEmail', 'privacy@elavinfashionhub.com'
    ),
    'Elavin Fashion Hub business identity and store configuration'
)
ON CONFLICT (key) DO UPDATE
SET value = CASE
    WHEN COALESCE(public.store_settings.value->>'storeName', '') ILIKE '%ATELIER%'
         OR public.store_settings.value->>'storeName' IS NULL THEN
        public.store_settings.value || jsonb_build_object(
            'storeName', 'Elavin Fashion Hub',
            'supportEmail', REPLACE(COALESCE(public.store_settings.value->>'supportEmail', 'concierge@elavinfashionhub.com'), 'atelierwomen.com', 'elavinfashionhub.com'),
            'dpoEmail', REPLACE(COALESCE(public.store_settings.value->>'dpoEmail', 'privacy@elavinfashionhub.com'), 'atelierwomen.com', 'elavinfashionhub.com')
        )
    ELSE public.store_settings.value
END,
updated_at = timezone('utc', now());

-- Resolve 6-digit Indian pincode to State/UT
CREATE OR REPLACE FUNCTION public.resolve_pincode_state(p_pincode TEXT)
RETURNS TABLE (
    state_code TEXT,
    state_name TEXT,
    is_ut BOOLEAN,
    rate_per_slab NUMERIC,
    base_weight_grams INT,
    is_enabled BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
DECLARE
    v_pin TEXT := TRIM(COALESCE(p_pincode, ''));
BEGIN
    IF v_pin !~ '^[1-8][0-9]{5}$' THEN
        RETURN;
    END IF;

    RETURN QUERY
    SELECT s.state_code, s.state_name, s.is_ut, s.rate_per_slab, s.base_weight_grams, s.is_enabled
    FROM public.pincode_state_prefixes p
    JOIN public.shipping_state_rates s ON s.state_code = p.state_code
    WHERE v_pin LIKE (p.prefix || '%')
    ORDER BY length(p.prefix) DESC
    LIMIT 1;
END;
$$;

GRANT EXECUTE ON FUNCTION public.resolve_pincode_state(TEXT) TO anon, authenticated, service_role;

-- Trusted server-side Shipping Quote RPC (Single Source of Truth)
CREATE OR REPLACE FUNCTION public.calculate_shipping_quote(
    p_pincode              TEXT,
    p_merchandise_subtotal NUMERIC,
    p_weight_grams         INT DEFAULT 500
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
DECLARE
    v_pin           TEXT := TRIM(COALESCE(p_pincode, ''));
    v_subtotal      NUMERIC := GREATEST(0, COALESCE(p_merchandise_subtotal, 0));
    v_weight        INT := GREATEST(1, COALESCE(p_weight_grams, 500));
    v_state_rec     RECORD;
    v_ship_cfg      JSONB;
    v_free_thresh   NUMERIC := 1500;
    v_cap           NUMERIC := 250;
    v_slab_grams    INT := 500;
    v_slabs         INT;
    v_raw_fee       NUMERIC;
    v_final_fee     NUMERIC;
BEGIN
    IF v_pin !~ '^[1-8][0-9]{5}$' THEN
        RETURN jsonb_build_object(
            'valid', FALSE,
            'pincode', v_pin,
            'error', 'Please enter a valid 6-digit Indian delivery pincode.'
        );
    END IF;

    SELECT * INTO v_state_rec FROM public.resolve_pincode_state(v_pin);
    IF NOT FOUND THEN
        RETURN jsonb_build_object(
            'valid', FALSE,
            'pincode', v_pin,
            'error', format('Pincode %s could not be mapped to a supported Indian State or Union Territory.', v_pin)
        );
    END IF;

    SELECT value INTO v_ship_cfg FROM public.store_settings WHERE key = 'shipping';
    IF v_ship_cfg IS NOT NULL THEN
        v_free_thresh := COALESCE((v_ship_cfg->>'freeShippingThreshold')::NUMERIC, 1500);
        v_cap         := COALESCE((v_ship_cfg->>'maxShippingCap')::NUMERIC, 250);
        v_slab_grams  := GREATEST(100, COALESCE((v_ship_cfg->>'weightSlabGrams')::INT, 500));
    END IF;

    IF NOT v_state_rec.is_enabled THEN
        RETURN jsonb_build_object(
            'valid', FALSE,
            'pincode', v_pin,
            'stateCode', v_state_rec.state_code,
            'stateName', v_state_rec.state_name,
            'isUT', v_state_rec.is_ut,
            'isServiceable', FALSE,
            'error', format('Delivery to %s is currently paused by store administration.', v_state_rec.state_name)
        );
    END IF;

    v_slabs := CEIL(v_weight::NUMERIC / GREATEST(100, COALESCE(v_state_rec.base_weight_grams, v_slab_grams))::NUMERIC)::INT;
    v_raw_fee := ROUND(v_state_rec.rate_per_slab * GREATEST(1, v_slabs), 0);

    IF v_subtotal >= v_free_thresh THEN
        v_final_fee := 0;
    ELSE
        v_final_fee := LEAST(v_raw_fee, v_cap);
    END IF;

    RETURN jsonb_build_object(
        'valid', TRUE,
        'isServiceable', TRUE,
        'pincode', v_pin,
        'stateCode', v_state_rec.state_code,
        'stateName', v_state_rec.state_name,
        'isUT', v_state_rec.is_ut,
        'baseRatePer500g', v_state_rec.rate_per_slab,
        'maxShippingCap', v_cap,
        'freeShippingThreshold', v_free_thresh,
        'qualifiesForFreeShipping', (v_subtotal >= v_free_thresh),
        'uncappedFee', v_raw_fee,
        'shippingFee', v_final_fee
    );
END;
$$;

GRANT EXECUTE ON FUNCTION public.calculate_shipping_quote(TEXT, NUMERIC, INT) TO anon, authenticated, service_role;

-- ------------------------------------------------------------------------------
-- 7. ORDERS, ORDER REQUESTS, NOTIFICATIONS & ATOMIC ADMIN CANCELLATION
-- ------------------------------------------------------------------------------
ALTER TABLE public.orders
    ADD COLUMN IF NOT EXISTS coupon_code TEXT,
    ADD COLUMN IF NOT EXISTS discount_amount NUMERIC(10, 2) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS cancelled_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS shipping_state TEXT,
    ADD COLUMN IF NOT EXISTS shipping_pincode TEXT,
    ADD COLUMN IF NOT EXISTS razorpay_refund_id TEXT,
    ADD COLUMN IF NOT EXISTS refund_error TEXT;

ALTER TABLE public.orders DROP CONSTRAINT IF EXISTS orders_order_status_check;
ALTER TABLE public.orders ADD CONSTRAINT orders_order_status_check CHECK (order_status IN (
    'PENDING_PAYMENT',
    'ORDER_PLACED',
    'CONFIRMED',
    'PROCESSING',
    'ALLOCATED',
    'PACKED',
    'SHIPPED',
    'OUT_FOR_DELIVERY',
    'DELIVERED',
    'DELIVERY_FAILED',
    'RTO_INITIATED',
    'RTO_DELIVERED',
    'CANCELLED',
    'RETURN_INITIATED',
    'RETURNED'
));

ALTER TABLE public.orders DROP CONSTRAINT IF EXISTS orders_refund_status_check;
ALTER TABLE public.orders ADD CONSTRAINT orders_refund_status_check CHECK (refund_status IN (
    'NONE', 'REQUESTED', 'UNDER_REVIEW', 'APPROVED', 'PROCESSING', 'COMPLETED', 'FAILED', 'REJECTED'
));

ALTER TABLE public.order_requests
    ADD COLUMN IF NOT EXISTS received_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS inspected_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS inspection_outcome TEXT,
    ADD COLUMN IF NOT EXISTS replacement_order_id UUID REFERENCES public.orders(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS razorpay_refund_id TEXT,
    ADD COLUMN IF NOT EXISTS refund_error TEXT,
    ADD COLUMN IF NOT EXISTS refund_initiated_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS refund_completed_at TIMESTAMPTZ;

ALTER TABLE public.order_requests DROP CONSTRAINT IF EXISTS order_requests_status_check;
ALTER TABLE public.order_requests ADD CONSTRAINT order_requests_status_check CHECK (status IN (
    'PENDING',
    'UNDER_REVIEW',
    'APPROVED',
    'RECEIVED',
    'INSPECTED',
    'PROCESSING',
    'REFUND_PENDING',
    'REFUND_FAILED',
    'COMPLETED',
    'REJECTED'
));

-- Customer Notifications Table (synchronized on order cancellations, refunds & tracking)
CREATE TABLE IF NOT EXISTS public.customer_notifications (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id    UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    order_id   UUID REFERENCES public.orders(id) ON DELETE CASCADE,
    title      TEXT NOT NULL,
    message    TEXT NOT NULL,
    type       TEXT NOT NULL DEFAULT 'ORDER_UPDATE',
    is_read    BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_customer_notifications_user ON public.customer_notifications(user_id, created_at DESC);

ALTER TABLE public.customer_notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Customers read own notifications" ON public.customer_notifications;
CREATE POLICY "Customers read own notifications" ON public.customer_notifications
    FOR SELECT TO authenticated
    USING (user_id = auth.uid() OR public.is_staff(auth.uid()));

DROP POLICY IF EXISTS "Customers mark own notifications read" ON public.customer_notifications;
CREATE POLICY "Customers mark own notifications read" ON public.customer_notifications
    FOR UPDATE TO authenticated
    USING (user_id = auth.uid())
    WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Staff insert notifications" ON public.customer_notifications;
CREATE POLICY "Staff insert notifications" ON public.customer_notifications
    FOR INSERT TO authenticated
    WITH CHECK (public.is_staff(auth.uid()));

-- Atomic Admin Order Cancellation RPC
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
        RAISE EXCEPTION 'Cannot cancel order in % status. Please manage via Return or RTO workflow instead.', v_order.order_status;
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

    -- Update order record cleanly (refund tracked separately if payment collected)
    UPDATE public.orders
    SET
        order_status              = 'CANCELLED',
        cancellation_reason       = v_clean_reason,
        cancellation_requested_at = v_now,
        cancelled_by              = v_user_id,
        cancelled_at              = v_now,
        refund_status             = CASE WHEN v_order.payment_status = 'PAID' THEN 'REQUESTED' ELSE refund_status END,
        refund_amount             = CASE WHEN v_order.payment_status = 'PAID' THEN v_order.estimated_total ELSE refund_amount END,
        refund_notes              = CASE WHEN v_order.payment_status = 'PAID' THEN 'Refund initiated following administrative order cancellation: ' || v_clean_reason ELSE refund_notes END,
        updated_at                = v_now
    WHERE id = p_order_id;

    -- Milestone history entry
    INSERT INTO public.order_status_history (
        order_id, status, title, description, created_by
    ) VALUES (
        p_order_id,
        'CANCELLED',
        'Order Cancelled',
        'Reason: ' || v_clean_reason,
        v_user_id
    );

    -- Notify customer if registered
    IF v_order.customer_id IS NOT NULL THEN
        INSERT INTO public.customer_notifications (
            user_id, order_id, title, message, type
        ) VALUES (
            v_order.customer_id,
            p_order_id,
            'Order Cancelled',
            'Your order #' || COALESCE(v_order.order_number, UPPER(LEFT(p_order_id::TEXT, 8))) || ' has been cancelled. Reason: ' || v_clean_reason ||
            CASE WHEN v_order.payment_status = 'PAID' THEN '. Refund of ₹' || v_order.estimated_total || ' is queued for processing.' ELSE '' END,
            'ORDER_CANCELLED'
        );
    END IF;

    PERFORM public.log_admin_audit_event(
        'ORDER_CANCELLED',
        'orders',
        p_order_id::TEXT,
        jsonb_build_object(
            'reason', v_clean_reason,
            'previousStatus', v_order.order_status,
            'paymentStatus', v_order.payment_status,
            'refundQueued', (v_order.payment_status = 'PAID')
        ),
        v_user_id
    );

    RETURN jsonb_build_object(
        'success', TRUE,
        'orderId', p_order_id,
        'refundQueued', (v_order.payment_status = 'PAID'),
        'reason', v_clean_reason
    );
END;
$$;

REVOKE ALL ON FUNCTION public.cancel_order_admin_atomic(UUID, TEXT, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cancel_order_admin_atomic(UUID, TEXT, UUID) TO authenticated, service_role;

-- ------------------------------------------------------------------------------
-- 8. ENABLE REALTIME FOR NEW TABLES
-- ------------------------------------------------------------------------------
DO $$
DECLARE
    tbl text;
    pub_tables text[] := ARRAY[
        'product_reviews',
        'customer_notifications',
        'shipping_state_rates',
        'campaigns'
    ];
BEGIN
    FOREACH tbl IN ARRAY pub_tables LOOP
        IF NOT EXISTS (
            SELECT 1 FROM pg_publication_tables
            WHERE pubname = 'supabase_realtime'
              AND schemaname = 'public'
              AND tablename = tbl
        ) THEN
            EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', tbl);
        END IF;
    END LOOP;
END $$;
