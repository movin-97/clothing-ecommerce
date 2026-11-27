-- ==============================================================================
-- ATELIER WOMEN — Migration 000005: Category-Based GST Rates & Payment Status Check
-- ==============================================================================
-- Establishes:
-- 1. Configurable category-based GST rates (public.categories.gst_rate)
-- 2. Tax-exclusive base pricing with per-category tax calculation
-- 3. Expanded payment_status check constraint to support 'AUTHORIZED' state
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. ADD GST_RATE TO PUBLIC.CATEGORIES
-- ------------------------------------------------------------------------------

ALTER TABLE public.categories
    ADD COLUMN IF NOT EXISTS gst_rate NUMERIC(4, 2) DEFAULT 0.12
    CHECK (gst_rate >= 0 AND gst_rate <= 0.28);

COMMENT ON COLUMN public.categories.gst_rate IS 'Applicable Goods & Services Tax (GST) rate as decimal fraction (e.g. 0.12 for 12%, 0.18 for 18%). Base garment prices in public.products are tax-exclusive.';

-- Set standard Indian GST rates for fashion categories
UPDATE public.categories
SET gst_rate = 0.12
WHERE slug IN ('dresses', 'ethnic-wear', 'kurtas', 'tops', 'bottoms', 'trousers', 'skirts', 'sarees', 'lehengas')
  AND (gst_rate IS NULL OR gst_rate = 0.12);

UPDATE public.categories
SET gst_rate = 0.18
WHERE slug IN ('accessories', 'bags', 'handbags', 'jewelry', 'belts', 'footwear')
  AND (gst_rate IS NULL OR gst_rate = 0.12);

-- ------------------------------------------------------------------------------
-- 2. EXPAND PUBLIC.ORDERS PAYMENT_STATUS CHECK CONSTRAINT
-- ------------------------------------------------------------------------------
-- Ensures Razorpay 'AUTHORIZED' status can be persisted in PostgreSQL without
-- violating the payment_status check constraint.

ALTER TABLE public.orders
    DROP CONSTRAINT IF EXISTS orders_payment_status_check;

ALTER TABLE public.orders
    ADD CONSTRAINT orders_payment_status_check CHECK (payment_status IN (
        'PENDING',
        'AUTHORIZED',
        'PROCESSING',
        'PAID',
        'FAILED',
        'CANCELLED',
        'VERIFICATION_PENDING'
    ));

COMMENT ON CONSTRAINT orders_payment_status_check ON public.orders IS 'Permitted payment statuses including AUTHORIZED for pending payment captures.';
