-- ==============================================================================
-- ELAVIN FASHION HUB — Migration: Immutable Tax Invoices & FY Sequence Generator
-- ==============================================================================
-- Establishes:
-- 1. public.invoice_sequences: Financial-year atomic sequence table
-- 2. public.invoices: Immutable canonical tax invoice records & JSONB snapshots
-- 3. public.next_invoice_sequence(): Concurrency-safe FY sequence RPC
-- 4. Strict Row Level Security (customer read-own ISSUED, staff read/manage)
-- 5. Private 'invoices' storage bucket (never public)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.invoice_sequences (
    financial_year TEXT PRIMARY KEY,
    last_number BIGINT NOT NULL DEFAULT 0 CHECK (last_number >= 0),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.invoice_sequences ENABLE ROW LEVEL SECURITY;

-- Default-deny: no direct client SELECT/INSERT/UPDATE/DELETE policies on invoice_sequences.
-- Only SECURITY DEFINER functions and service_role access this table.

CREATE TABLE IF NOT EXISTS public.invoices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID NOT NULL UNIQUE REFERENCES public.orders(id) ON DELETE RESTRICT,
    customer_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    invoice_number TEXT NOT NULL UNIQUE,
    financial_year TEXT NOT NULL,
    sequence_number BIGINT NOT NULL CHECK (sequence_number > 0),
    invoice_date TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    status TEXT NOT NULL DEFAULT 'ISSUED' CHECK (status IN ('ISSUED', 'CANCELLED', 'REVISED')),
    snapshot JSONB NOT NULL,
    pdf_storage_path TEXT,
    issued_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    CONSTRAINT uq_invoices_fy_seq UNIQUE (financial_year, sequence_number)
);

CREATE INDEX IF NOT EXISTS idx_invoices_order_id ON public.invoices(order_id);
CREATE INDEX IF NOT EXISTS idx_invoices_customer_id ON public.invoices(customer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_invoices_invoice_number ON public.invoices(invoice_number);

ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "invoices_customer_select" ON public.invoices;
CREATE POLICY "invoices_customer_select"
    ON public.invoices
    FOR SELECT
    USING (auth.uid() = customer_id AND status = 'ISSUED');

DROP POLICY IF EXISTS "invoices_staff_select" ON public.invoices;
CREATE POLICY "invoices_staff_select"
    ON public.invoices
    FOR SELECT
    USING (public.is_staff());

DROP POLICY IF EXISTS "invoices_staff_insert" ON public.invoices;
CREATE POLICY "invoices_staff_insert"
    ON public.invoices
    FOR INSERT
    WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "invoices_staff_update" ON public.invoices;
CREATE POLICY "invoices_staff_update"
    ON public.invoices
    FOR UPDATE
    USING (public.is_staff())
    WITH CHECK (public.is_staff());

-- Atomic financial-year sequence incrementer (safe under concurrent requests)
CREATE OR REPLACE FUNCTION public.next_invoice_sequence(
    p_financial_year TEXT,
    p_start_from BIGINT DEFAULT 1
)
RETURNS BIGINT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_next BIGINT;
    v_seed BIGINT;
BEGIN
    IF auth.uid() IS NOT NULL AND NOT public.is_staff() THEN
        RAISE EXCEPTION 'Unauthorized: only staff or system services may allocate invoice numbers.';
    END IF;

    v_seed := GREATEST(COALESCE(p_start_from, 1), 1);

    INSERT INTO public.invoice_sequences (financial_year, last_number, updated_at)
    VALUES (p_financial_year, v_seed, timezone('utc'::text, now()))
    ON CONFLICT (financial_year) DO UPDATE
        SET last_number = GREATEST(public.invoice_sequences.last_number + 1, v_seed),
            updated_at = timezone('utc'::text, now())
    RETURNING last_number INTO v_next;

    RETURN v_next;
END;
$$;

-- Private storage bucket for archived invoice PDFs (never public)
INSERT INTO storage.buckets (id, name, public)
VALUES ('invoices', 'invoices', false)
ON CONFLICT (id) DO UPDATE SET public = false;
