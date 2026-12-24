-- ==============================================================================
-- ELAVIN FASHION HUB — GST-Ready Invoicing, Credit Notes & Purchase ITC Fields
-- Strictly backward-compatible: adds nullable/defaulted columns, zero data loss,
-- never fabricates historical HSN, GSTIN, IRN, or invoice numbers.
-- ==============================================================================

-- 1. Extend public.products with GST classification fields
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS hsn_code TEXT,
  ADD COLUMN IF NOT EXISTS gst_description TEXT,
  ADD COLUMN IF NOT EXISTS uqc TEXT NOT NULL DEFAULT 'PCS',
  ADD COLUMN IF NOT EXISTS cess_rate NUMERIC(5, 2) NOT NULL DEFAULT 0;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'products_hsn_code_format_chk'
  ) THEN
    ALTER TABLE public.products
      ADD CONSTRAINT products_hsn_code_format_chk
      CHECK (hsn_code IS NULL OR hsn_code ~ '^(?:[0-9]{4}|[0-9]{6}|[0-9]{8})$');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'products_cess_rate_range_chk'
  ) THEN
    ALTER TABLE public.products
      ADD CONSTRAINT products_cess_rate_range_chk
      CHECK (cess_rate >= 0 AND cess_rate <= 100);
  END IF;
END $$;

-- 2. Extend public.orders with sales channel & B2B/B2C GST classification
-- (strictly separate from account login status GUEST/CLAIMED/REGISTERED)
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS sales_channel TEXT NOT NULL DEFAULT 'DIRECT',
  ADD COLUMN IF NOT EXISTS customer_gst_category TEXT NOT NULL DEFAULT 'B2C',
  ADD COLUMN IF NOT EXISTS customer_gstin TEXT,
  ADD COLUMN IF NOT EXISTS customer_business_name TEXT,
  ADD COLUMN IF NOT EXISTS billing_address JSONB;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'orders_sales_channel_chk'
  ) THEN
    ALTER TABLE public.orders
      ADD CONSTRAINT orders_sales_channel_chk
      CHECK (sales_channel IN ('INSTAGRAM', 'FACEBOOK', 'WHATSAPP', 'DIRECT'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'orders_customer_gst_category_chk'
  ) THEN
    ALTER TABLE public.orders
      ADD CONSTRAINT orders_customer_gst_category_chk
      CHECK (customer_gst_category IN ('B2B', 'B2C'));
  END IF;
END $$;

-- 3. Extend public.invoices with optional E-Invoice / IRP fields (never fabricated)
ALTER TABLE public.invoices
  ADD COLUMN IF NOT EXISTS irn TEXT,
  ADD COLUMN IF NOT EXISTS ack_number TEXT,
  ADD COLUMN IF NOT EXISTS ack_date TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS signed_qr_code TEXT,
  ADD COLUMN IF NOT EXISTS e_invoice_status TEXT NOT NULL DEFAULT 'NOT_APPLICABLE';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'invoices_e_invoice_status_chk'
  ) THEN
    ALTER TABLE public.invoices
      ADD CONSTRAINT invoices_e_invoice_status_chk
      CHECK (e_invoice_status IN ('NOT_APPLICABLE', 'PENDING', 'REGISTERED', 'CANCELLED'));
  END IF;
END $$;

-- Immutability trigger: prevent silently rewriting issued invoice numbers or snapshots
CREATE OR REPLACE FUNCTION public.protect_issued_invoice_immutability()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF OLD.status = 'ISSUED' THEN
    IF NEW.invoice_number IS DISTINCT FROM OLD.invoice_number
       OR NEW.financial_year IS DISTINCT FROM OLD.financial_year
       OR NEW.sequence_number IS DISTINCT FROM OLD.sequence_number
       OR NEW.snapshot IS DISTINCT FROM OLD.snapshot THEN
      RAISE EXCEPTION 'Issued tax invoice % is immutable. Issue a credit/debit note for financial corrections.', OLD.invoice_number;
    END IF;
  END IF;
  NEW.updated_at := timezone('utc'::text, now());
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_invoices_protect_issued_snapshot ON public.invoices;
CREATE TRIGGER trg_invoices_protect_issued_snapshot
  BEFORE UPDATE ON public.invoices
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_issued_invoice_immutability();

-- 4. Create public.credit_notes (distinct from Razorpay refund_transactions)
CREATE TABLE IF NOT EXISTS public.credit_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  credit_note_number TEXT NOT NULL UNIQUE,
  credit_note_date TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  financial_year TEXT NOT NULL,
  invoice_id UUID NOT NULL REFERENCES public.invoices(id) ON DELETE RESTRICT,
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE RESTRICT,
  refund_transaction_id UUID REFERENCES public.refund_transactions(id) ON DELETE SET NULL,
  original_invoice_number TEXT NOT NULL,
  original_invoice_date TIMESTAMPTZ NOT NULL,
  customer_gstin TEXT,
  reason TEXT NOT NULL,
  taxable_adjustment NUMERIC(12, 2) NOT NULL DEFAULT 0,
  cgst_adjustment NUMERIC(12, 2) NOT NULL DEFAULT 0,
  sgst_adjustment NUMERIC(12, 2) NOT NULL DEFAULT 0,
  igst_adjustment NUMERIC(12, 2) NOT NULL DEFAULT 0,
  cess_adjustment NUMERIC(12, 2) NOT NULL DEFAULT 0,
  total_adjustment NUMERIC(12, 2) NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'ISSUED' CHECK (status IN ('ISSUED', 'CANCELLED')),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_credit_notes_invoice_id ON public.credit_notes(invoice_id);
CREATE INDEX IF NOT EXISTS idx_credit_notes_order_id ON public.credit_notes(order_id);
CREATE INDEX IF NOT EXISTS idx_credit_notes_fy ON public.credit_notes(financial_year, credit_note_date DESC);

ALTER TABLE public.credit_notes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "credit_notes_staff_select" ON public.credit_notes;
CREATE POLICY "credit_notes_staff_select"
  ON public.credit_notes FOR SELECT
  TO authenticated
  USING (public.is_staff(auth.uid()));

DROP POLICY IF EXISTS "credit_notes_staff_insert" ON public.credit_notes;
CREATE POLICY "credit_notes_staff_insert"
  ON public.credit_notes FOR INSERT
  TO authenticated
  WITH CHECK (public.has_permission('PAYMENT_REFUND_EXECUTE', auth.uid()) OR public.is_super_admin(auth.uid()));

DROP POLICY IF EXISTS "credit_notes_staff_update" ON public.credit_notes;
CREATE POLICY "credit_notes_staff_update"
  ON public.credit_notes FOR UPDATE
  TO authenticated
  USING (public.has_permission('PAYMENT_REFUND_EXECUTE', auth.uid()) OR public.is_super_admin(auth.uid()))
  WITH CHECK (public.has_permission('PAYMENT_REFUND_EXECUTE', auth.uid()) OR public.is_super_admin(auth.uid()));

GRANT SELECT, INSERT, UPDATE ON TABLE public.credit_notes TO authenticated;
GRANT ALL ON TABLE public.credit_notes TO service_role;

-- 5. Extend existing wholesale public.supplier_invoices for ITC / GSTR-2B tracking
-- (Reuses existing table; never exposed on customer sales invoices)
ALTER TABLE public.supplier_invoices
  ADD COLUMN IF NOT EXISTS hsn_code TEXT,
  ADD COLUMN IF NOT EXISTS gst_rate NUMERIC(5, 2),
  ADD COLUMN IF NOT EXISTS cgst_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS sgst_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS igst_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS eligible_itc NUMERIC(12, 2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS ineligible_itc NUMERIC(12, 2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS gstr2b_status TEXT NOT NULL DEFAULT 'PENDING';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'supplier_invoices_gstr2b_status_chk'
  ) THEN
    ALTER TABLE public.supplier_invoices
      ADD CONSTRAINT supplier_invoices_gstr2b_status_chk
      CHECK (gstr2b_status IN ('PENDING', 'MATCHED', 'MISMATCHED', 'NOT_FOUND', 'INELIGIBLE'));
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';
