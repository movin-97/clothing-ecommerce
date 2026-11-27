-- ==============================================================================
-- ATELIER WOMEN — Migration 000004: Order Tracking, Status History & Customer Requests
-- ==============================================================================
-- Enables:
-- 1. Manual courier AWB tracking & shipping metadata on public.orders
-- 2. Granular order status transition history (public.order_status_history)
-- 3. Customer self-service cancellations, returns, and size exchanges (public.order_requests)
-- 4. Realtime postgres_changes broadcast for live customer tracking
-- 5. Strict Row Level Security: customer isolation + staff administrative control
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. ENHANCE PUBLIC.ORDERS WITH TRACKING & REFUND METADATA
-- ------------------------------------------------------------------------------

ALTER TABLE public.orders
    ADD COLUMN IF NOT EXISTS courier_name TEXT,
    ADD COLUMN IF NOT EXISTS tracking_number TEXT,
    ADD COLUMN IF NOT EXISTS tracking_url TEXT,
    ADD COLUMN IF NOT EXISTS estimated_delivery_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS dispatched_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS delivered_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS cancellation_reason TEXT,
    ADD COLUMN IF NOT EXISTS cancellation_requested_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS refund_status TEXT NOT NULL DEFAULT 'NONE' CHECK (refund_status IN (
        'NONE', 'REQUESTED', 'UNDER_REVIEW', 'APPROVED', 'PROCESSING', 'COMPLETED', 'REJECTED'
    )),
    ADD COLUMN IF NOT EXISTS refund_amount NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (refund_amount >= 0),
    ADD COLUMN IF NOT EXISTS refund_notes TEXT;

CREATE INDEX IF NOT EXISTS idx_orders_tracking ON public.orders(tracking_number) WHERE tracking_number IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_orders_refund_status ON public.orders(refund_status) WHERE refund_status <> 'NONE';

-- ------------------------------------------------------------------------------
-- 2. ORDER STATUS HISTORY TABLE (LIVE TRACKING TIMELINE)
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.order_status_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
    status TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    location TEXT,
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_order_status_history_order ON public.order_status_history(order_id, created_at ASC);

-- ------------------------------------------------------------------------------
-- 3. ORDER REQUESTS TABLE (CANCELLATIONS, RETURNS & SIZE EXCHANGES)
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.order_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
    customer_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    request_type TEXT NOT NULL CHECK (request_type IN ('CANCELLATION', 'RETURN', 'EXCHANGE')),
    status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN (
        'PENDING', 'UNDER_REVIEW', 'APPROVED', 'REJECTED', 'PROCESSING', 'COMPLETED'
    )),
    items JSONB NOT NULL DEFAULT '[]'::jsonb,
    reason TEXT NOT NULL,
    customer_notes TEXT,
    photos TEXT[] DEFAULT ARRAY[]::TEXT[],
    requested_exchange_size TEXT,
    refund_amount NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (refund_amount >= 0),
    admin_notes TEXT,
    reviewed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    reviewed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_order_requests_customer ON public.order_requests(customer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_order_requests_order ON public.order_requests(order_id);
CREATE INDEX IF NOT EXISTS idx_order_requests_status ON public.order_requests(status);
CREATE INDEX IF NOT EXISTS idx_order_requests_type ON public.order_requests(request_type);

-- ------------------------------------------------------------------------------
-- 4. ROW LEVEL SECURITY (RLS) POLICIES
-- ------------------------------------------------------------------------------

-- A. ORDER STATUS HISTORY POLICIES
ALTER TABLE public.order_status_history ENABLE ROW LEVEL SECURITY;

-- Customers can view status history for their own orders; staff can view all
CREATE POLICY "order_status_history_select_own_or_staff"
    ON public.order_status_history FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM public.orders o
            WHERE o.id = order_status_history.order_id
              AND (o.customer_id = auth.uid() OR public.is_staff())
        )
    );

-- Only staff with OrderManager or SuperAdmin can insert status milestones
CREATE POLICY "order_status_history_insert_staff"
    ON public.order_status_history FOR INSERT
    WITH CHECK (public.has_role('OrderManager') OR public.is_super_admin());

-- Only staff with OrderManager or SuperAdmin can update milestones
CREATE POLICY "order_status_history_update_staff"
    ON public.order_status_history FOR UPDATE
    USING (public.has_role('OrderManager') OR public.is_super_admin())
    WITH CHECK (public.has_role('OrderManager') OR public.is_super_admin());

-- Disallow deletions to maintain immutable audit trail
CREATE POLICY "order_status_history_delete_deny"
    ON public.order_status_history FOR DELETE
    USING (false);

-- B. ORDER REQUESTS POLICIES
ALTER TABLE public.order_requests ENABLE ROW LEVEL SECURITY;

-- Customers can view their own requests; staff can view all
CREATE POLICY "order_requests_select_own_or_staff"
    ON public.order_requests FOR SELECT
    USING (customer_id = auth.uid() OR public.is_staff());

-- Customers can submit requests ONLY for their own orders
CREATE POLICY "order_requests_insert_customer"
    ON public.order_requests FOR INSERT
    WITH CHECK (
        customer_id = auth.uid()
        AND EXISTS (
            SELECT 1 FROM public.orders o
            WHERE o.id = order_requests.order_id
              AND o.customer_id = auth.uid()
        )
    );

-- Only staff can update status, approve, reject, or attach admin review notes
CREATE POLICY "order_requests_update_staff"
    ON public.order_requests FOR UPDATE
    USING (public.has_role('OrderManager') OR public.is_super_admin())
    WITH CHECK (public.has_role('OrderManager') OR public.is_super_admin());

-- Disallow client deletions to preserve dispute records
CREATE POLICY "order_requests_delete_deny"
    ON public.order_requests FOR DELETE
    USING (false);

-- ------------------------------------------------------------------------------
-- 5. REALTIME PUBLICATION SUBSCRIPTIONS
-- ------------------------------------------------------------------------------
-- Enable Supabase Realtime broadcast for order progress & customer requests

DO $$
BEGIN
    -- Add orders to realtime publication if not already included
    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables 
        WHERE pubname = 'supabase_realtime' 
          AND schemaname = 'public' 
          AND tablename = 'orders'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.orders;
    END IF;

    -- Add order_status_history to realtime publication
    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables 
        WHERE pubname = 'supabase_realtime' 
          AND schemaname = 'public' 
          AND tablename = 'order_status_history'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.order_status_history;
    END IF;

    -- Add order_requests to realtime publication
    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables 
        WHERE pubname = 'supabase_realtime' 
          AND schemaname = 'public' 
          AND tablename = 'order_requests'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.order_requests;
    END IF;
END $$;
