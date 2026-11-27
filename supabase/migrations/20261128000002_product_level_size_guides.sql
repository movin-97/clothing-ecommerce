-- ==============================================================================
-- ELAVIN FASHION HUB — Product-Level Size Guides Constraint & Validation
-- Migration: 20261128000002_product_level_size_guides.sql
-- ==============================================================================

-- 1. Enforce strictly ONE Size Guide per product (when product_id is set)
CREATE UNIQUE INDEX IF NOT EXISTS uq_size_guides_product_id
    ON public.size_guides(product_id)
    WHERE product_id IS NOT NULL;

-- 2. Ensure deleting a product cascades cleanly and deleting a size guide
--    never deletes the product (FK is on size_guides.product_id -> products.id)
ALTER TABLE public.size_guides
    DROP CONSTRAINT IF EXISTS size_guides_product_id_fkey;

ALTER TABLE public.size_guides
    ADD CONSTRAINT size_guides_product_id_fkey
    FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE CASCADE;

-- 3. Validate JSONB array shapes for columns and rows at the database layer
ALTER TABLE public.size_guides
    DROP CONSTRAINT IF EXISTS chk_size_guides_columns_array,
    DROP CONSTRAINT IF EXISTS chk_size_guides_rows_array;

ALTER TABLE public.size_guides
    ADD CONSTRAINT chk_size_guides_columns_array
        CHECK (jsonb_typeof(columns) = 'array'),
    ADD CONSTRAINT chk_size_guides_rows_array
        CHECK (jsonb_typeof(rows) = 'array');

-- 4. Re-verify RLS policies: public read published, staff-only write
ALTER TABLE public.size_guides ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read published size guides" ON public.size_guides;
CREATE POLICY "Public read published size guides"
    ON public.size_guides FOR SELECT
    USING (is_published = TRUE OR public.is_staff(auth.uid()));

DROP POLICY IF EXISTS "Staff manage size guides" ON public.size_guides;
CREATE POLICY "Staff manage size guides"
    ON public.size_guides FOR ALL
    TO authenticated
    USING (public.is_staff(auth.uid()))
    WITH CHECK (public.is_staff(auth.uid()));
