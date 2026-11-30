-- ==============================================================================
-- ELAVIN FASHION HUB — CONSOLIDATED ORDER REQUESTS, DEFECT RETURNS & REFUNDS
-- Migration: 20261130000001_consolidated_order_requests_and_refunds.sql
--
-- Safe expand-and-contract migration:
-- 1. Preserves all existing orders, order_requests, and payment records.
-- 2. Extends public.order_requests for defect-only returns (mandatory unboxing
--    video verification via WhatsApp), cancellations, and size exchanges.
-- 3. Creates public.refund_transactions for auditable, idempotent Razorpay
--    refunds, partial refunds, and explicit retry chains.
-- 4. Backfills existing order refund records into public.refund_transactions.
-- 5. Enforces server-side eligibility, state transitions, and RLS policies.
-- ==============================================================================

-- 1. Extend public.order_requests with defect-return & audit columns
ALTER TABLE public.order_requests
  ADD COLUMN IF NOT EXISTS request_number TEXT GENERATED ALWAYS AS ('REQ-' || upper(substr(id::text, 1, 8))) STORED,
  ADD COLUMN IF NOT EXISTS defect_type TEXT,
  ADD COLUMN IF NOT EXISTS has_unboxing_video_confirmed BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS video_received_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS video_verified_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS video_verified_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS previous_status TEXT,
  ADD COLUMN IF NOT EXISTS admin_review_history JSONB NOT NULL DEFAULT '[]'::jsonb;

-- Expand status check constraint safely to support defect-return lifecycle
ALTER TABLE public.order_requests
  DROP CONSTRAINT IF EXISTS order_requests_status_check;

ALTER TABLE public.order_requests
  ADD CONSTRAINT order_requests_status_check CHECK (
    status IN (
      'SUBMITTED',
      'PENDING',
      'AWAITING_VIDEO',
      'VIDEO_RECEIVED',
      'UNDER_REVIEW',
      'APPROVED',
      'RECEIVED',
      'INSPECTED',
      'REJECTED',
      'PROCESSING',
      'REFUND_PENDING',
      'REFUND_FAILED',
      'COMPLETED',
      'EXCHANGE_REQUESTED',
      'EXCHANGE_APPROVED',
      'EXCHANGE_PICKUP_ARRANGED',
      'ORIGINAL_ITEM_RECEIVED',
      'INSPECTION_COMPLETED',
      'REPLACEMENT_PROCESSING',
      'REPLACEMENT_SHIPPED',
      'EXCHANGE_COMPLETED',
      'EXCHANGE_REJECTED',
      'EXCHANGE_CANCELLED',
      'EXCHANGE_FAILED'
    )
  );

CREATE INDEX IF NOT EXISTS idx_order_requests_order_type_status
  ON public.order_requests (order_id, request_type, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_order_requests_customer_created
  ON public.order_requests (customer_id, created_at DESC);

-- 2. Create public.refund_transactions table for multi-attempt & partial refunds
CREATE TABLE IF NOT EXISTS public.refund_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  order_request_id UUID REFERENCES public.order_requests(id) ON DELETE SET NULL,
  parent_refund_id UUID REFERENCES public.refund_transactions(id) ON DELETE SET NULL,
  idempotency_key TEXT NOT NULL UNIQUE,
  razorpay_payment_id TEXT NOT NULL,
  razorpay_refund_id TEXT UNIQUE,
  amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
  currency TEXT NOT NULL DEFAULT 'INR',
  status TEXT NOT NULL CHECK (status IN ('REQUESTED', 'PROCESSING', 'SUCCESSFUL', 'FAILED')),
  failure_reason TEXT,
  notes TEXT,
  gateway_response JSONB,
  initiated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  initiated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_refund_transactions_order_created
  ON public.refund_transactions (order_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_refund_transactions_request
  ON public.refund_transactions (order_request_id)
  WHERE order_request_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_refund_transactions_status
  ON public.refund_transactions (status, created_at DESC);

-- Enable strict default-deny RLS on public.refund_transactions
ALTER TABLE public.refund_transactions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS refund_transactions_select_own_or_staff ON public.refund_transactions;
CREATE POLICY refund_transactions_select_own_or_staff
  ON public.refund_transactions
  FOR SELECT
  USING (
    (
      EXISTS (
        SELECT 1
        FROM public.orders o
        WHERE o.id = refund_transactions.order_id
          AND o.customer_id = auth.uid()
      )
      AND public.is_customer_only()
    )
    OR public.is_staff()
  );

DROP POLICY IF EXISTS refund_transactions_no_client_insert ON public.refund_transactions;
CREATE POLICY refund_transactions_no_client_insert
  ON public.refund_transactions
  FOR INSERT
  WITH CHECK (false);

DROP POLICY IF EXISTS refund_transactions_no_client_update ON public.refund_transactions;
CREATE POLICY refund_transactions_no_client_update
  ON public.refund_transactions
  FOR UPDATE
  USING (false);

DROP POLICY IF EXISTS refund_transactions_no_client_delete ON public.refund_transactions;
CREATE POLICY refund_transactions_no_client_delete
  ON public.refund_transactions
  FOR DELETE
  USING (false);

-- 3. Backfill historical refund records from public.orders into public.refund_transactions
INSERT INTO public.refund_transactions (
  order_id,
  order_request_id,
  idempotency_key,
  razorpay_payment_id,
  razorpay_refund_id,
  amount,
  currency,
  status,
  failure_reason,
  notes,
  initiated_at,
  completed_at,
  created_at,
  updated_at
)
SELECT
  o.id,
  (
    SELECT r.id
    FROM public.order_requests r
    WHERE r.order_id = o.id
      AND r.request_type IN ('CANCELLATION', 'RETURN')
    ORDER BY r.created_at DESC
    LIMIT 1
  ),
  'backfill-order-' || o.id::text || '-' || COALESCE(o.razorpay_refund_id, o.refund_status),
  COALESCE(NULLIF(o.razorpay_payment_id, ''), 'legacy-payment-' || o.id::text),
  NULLIF(o.razorpay_refund_id, ''),
  COALESCE(NULLIF(o.refund_amount, 0), o.estimated_total),
  'INR',
  CASE o.refund_status
    WHEN 'COMPLETED' THEN 'SUCCESSFUL'
    WHEN 'FAILED' THEN 'FAILED'
    WHEN 'PROCESSING' THEN 'PROCESSING'
    ELSE 'REQUESTED'
  END,
  o.refund_error,
  o.refund_notes,
  COALESCE(o.updated_at, o.created_at, NOW()),
  CASE WHEN o.refund_status = 'COMPLETED' THEN COALESCE(o.updated_at, NOW()) ELSE NULL END,
  COALESCE(o.created_at, NOW()),
  COALESCE(o.updated_at, NOW())
FROM public.orders o
WHERE o.refund_status IN ('REQUESTED', 'PROCESSING', 'COMPLETED', 'FAILED')
  AND COALESCE(NULLIF(o.refund_amount, 0), o.estimated_total) > 0
ON CONFLICT (idempotency_key) DO NOTHING;

-- 4. Update order_requests INSERT policy trigger:
--    - CANCELLATION: strictly pre-dispatch; no duplicate active cancellation
--    - RETURN: strictly defect-only on DELIVERED orders with unboxing video confirmation
--    - EXCHANGE: strictly DELIVERED orders, same product/color, different size with stock
CREATE OR REPLACE FUNCTION public.enforce_order_request_policy()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order RECORD;
  v_item JSONB;
  v_order_item JSONB;
  v_matched_item JSONB := NULL;
  v_product_id TEXT;
  v_orig_sku TEXT;
  v_orig_color TEXT;
  v_orig_size TEXT;
  v_req_qty INTEGER;
  v_available_stock INTEGER;
  v_active_duplicate INTEGER;
BEGIN
  SELECT id, customer_id, order_status, payment_status, items
  INTO v_order
  FROM public.orders
  WHERE id = NEW.order_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found.';
  END IF;

  -- Ownership check when executed by an authenticated customer
  IF auth.uid() IS NOT NULL AND NOT public.is_staff() THEN
    IF v_order.customer_id <> auth.uid() THEN
      RAISE EXCEPTION 'Unauthorized: you can only create requests for your own orders.';
    END IF;
    NEW.customer_id := auth.uid();
  END IF;

  -- A. CANCELLATION: strictly pre-dispatch only
  IF NEW.request_type = 'CANCELLATION' THEN
    IF v_order.order_status NOT IN ('ORDER_PLACED', 'CONFIRMED', 'PROCESSING', 'ALLOCATED', 'PACKED') THEN
      RAISE EXCEPTION 'Order cannot be cancelled after dispatch (current status: %).', v_order.order_status;
    END IF;

    SELECT COUNT(*) INTO v_active_duplicate
    FROM public.order_requests
    WHERE order_id = NEW.order_id
      AND request_type = 'CANCELLATION'
      AND status NOT IN ('REJECTED');

    IF v_active_duplicate > 0 THEN
      RAISE EXCEPTION 'An active cancellation request already exists for this order.';
    END IF;

    RETURN NEW;
  END IF;

  -- B. DEFECT RETURN: strictly delivered orders, defect/damaged reason, unboxing video confirmed
  IF NEW.request_type = 'RETURN' THEN
    IF v_order.order_status <> 'DELIVERED' THEN
      RAISE EXCEPTION 'Defect returns can only be requested after the order has been delivered.';
    END IF;

    IF COALESCE(NEW.has_unboxing_video_confirmed, FALSE) = FALSE THEN
      RAISE EXCEPTION 'A complete, unedited unboxing video confirmation is mandatory for defect return requests.';
    END IF;

    IF COALESCE(NULLIF(trim(NEW.defect_type), ''), '') = ''
       AND COALESCE(NEW.reason, '') !~* '(defect|damage|damaged|torn|broken|stain|wrong)' THEN
      RAISE EXCEPTION 'Returns are accepted only for products received in defective or damaged condition.';
    END IF;

    -- Prevent customer from self-verifying video or self-approving return
    IF auth.uid() IS NOT NULL AND NOT public.is_staff() THEN
      NEW.video_verification_status := 'PENDING';
      NEW.status := 'AWAITING_VIDEO';
      NEW.refund_status := 'NONE';
    END IF;

    v_orig_sku := COALESCE(NEW.original_sku, NEW.items->0->>'sku', '');
    SELECT COUNT(*) INTO v_active_duplicate
    FROM public.order_requests
    WHERE order_id = NEW.order_id
      AND request_type = 'RETURN'
      AND status NOT IN ('REJECTED')
      AND (
        v_orig_sku = ''
        OR COALESCE(original_sku, items->0->>'sku', '') = v_orig_sku
      );

    IF v_active_duplicate > 0 THEN
      RAISE EXCEPTION 'An active defect return request already exists for this item.';
    END IF;

    RETURN NEW;
  END IF;

  -- C. SIZE EXCHANGE: strictly delivered orders, same product/color, different size with stock
  IF NEW.request_type = 'EXCHANGE' THEN
    IF v_order.order_status <> 'DELIVERED' THEN
      RAISE EXCEPTION 'Size exchange can only be requested after order delivery.';
    END IF;

    IF NEW.items IS NULL OR jsonb_typeof(NEW.items) <> 'array' OR jsonb_array_length(NEW.items) <> 1 THEN
      RAISE EXCEPTION 'Size exchange requests must specify exactly one line item.';
    END IF;

    v_item := NEW.items->0;
    v_product_id := COALESCE(NEW.product_id, v_item->>'productId', v_item->>'product_id');
    v_orig_sku := COALESCE(NEW.original_sku, v_item->>'sku');
    v_orig_color := COALESCE(NEW.original_color, v_item->>'color');
    v_orig_size := COALESCE(NEW.original_size, v_item->>'size');
    v_req_qty := GREATEST(1, COALESCE((v_item->>'quantity')::INTEGER, 1));

    IF COALESCE(NEW.requested_exchange_size, '') = '' THEN
      RAISE EXCEPTION 'Replacement size is required for size exchange.';
    END IF;

    IF lower(trim(NEW.requested_exchange_size)) = lower(trim(COALESCE(v_orig_size, ''))) THEN
      RAISE EXCEPTION 'Replacement size must differ from the original size.';
    END IF;

    FOR v_order_item IN SELECT * FROM jsonb_array_elements(v_order.items)
    LOOP
      IF COALESCE(v_order_item->>'sku', '') = COALESCE(v_orig_sku, '')
         AND COALESCE(v_order_item->>'productId', v_order_item->>'product_id', '') = COALESCE(v_product_id, '') THEN
        v_matched_item := v_order_item;
        EXIT;
      END IF;
    END LOOP;

    IF v_matched_item IS NULL THEN
      RAISE EXCEPTION 'Exchange item does not match the delivered order.';
    END IF;

    IF lower(trim(COALESCE(v_matched_item->>'color', ''))) <> lower(trim(COALESCE(v_orig_color, ''))) THEN
      RAISE EXCEPTION 'Size exchange must be for the same product and color.';
    END IF;

    SELECT COUNT(*) INTO v_active_duplicate
    FROM public.order_requests
    WHERE order_id = NEW.order_id
      AND request_type = 'EXCHANGE'
      AND COALESCE(original_sku, items->0->>'sku') = v_orig_sku
      AND status NOT IN ('EXCHANGE_REJECTED', 'EXCHANGE_CANCELLED', 'EXCHANGE_COMPLETED', 'REJECTED');

    IF v_active_duplicate > 0 THEN
      RAISE EXCEPTION 'An active size exchange request already exists for this item.';
    END IF;

    -- Replacement size stock is checked and reserved upon Admin approval,
    -- not when the customer submits the request.
    RETURN NEW;
  END IF;

  RETURN NEW;
END;
$$;

-- 5. Enforce valid state transitions & immutable review history on public.order_requests
CREATE OR REPLACE FUNCTION public.enforce_order_request_transition()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_entry JSONB;
BEGIN
  -- Block customers from updating admin-controlled fields
  IF auth.uid() IS NOT NULL AND NOT public.is_staff() THEN
    RAISE EXCEPTION 'Only authorized staff can update request statuses.';
  END IF;

  -- Size exchanges must never trigger an automatic refund
  IF NEW.request_type = 'EXCHANGE' AND COALESCE(NEW.refund_status, 'NONE') <> 'NONE' THEN
    RAISE EXCEPTION 'Size exchange requests cannot carry a monetary refund.';
  END IF;

  -- Defect return cannot be approved or refunded before video verification
  IF NEW.request_type = 'RETURN'
     AND NEW.status IN ('APPROVED', 'REFUND_PENDING', 'COMPLETED')
     AND COALESCE(NEW.video_verification_status, 'PENDING') <> 'VERIFIED' THEN
    RAISE EXCEPTION 'Defect return cannot be approved or refunded before unboxing video proof is verified.';
  END IF;

  -- Refund states cannot be entered without approval (unless already in refund flow)
  IF NEW.status IN ('REFUND_PENDING', 'COMPLETED')
     AND OLD.status NOT IN ('APPROVED', 'REFUND_PENDING', 'REFUND_FAILED', 'COMPLETED') THEN
    RAISE EXCEPTION 'Refund cannot start before the request is approved (current status: %).', OLD.status;
  END IF;

  IF OLD.status IS DISTINCT FROM NEW.status
     OR OLD.video_verification_status IS DISTINCT FROM NEW.video_verification_status THEN
    NEW.previous_status := OLD.status;
    v_entry := jsonb_build_object(
      'timestamp', NOW(),
      'actor_id', auth.uid(),
      'from_status', OLD.status,
      'to_status', NEW.status,
      'video_status', NEW.video_verification_status,
      'note', COALESCE(NEW.admin_video_notes, NEW.admin_notes, '')
    );
    NEW.admin_review_history := COALESCE(OLD.admin_review_history, '[]'::jsonb) || jsonb_build_array(v_entry);
  END IF;

  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_order_requests_enforce_transition ON public.order_requests;
CREATE TRIGGER trg_order_requests_enforce_transition
  BEFORE UPDATE ON public.order_requests
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_order_request_transition();

-- 6. Reload PostgREST schema cache so newly added columns (defect_type, etc.) are immediately visible
NOTIFY pgrst, 'reload schema';

-- 7. Rollback guidance (commented, for emergency manual rollback only):
-- DROP TRIGGER IF EXISTS trg_order_requests_enforce_transition ON public.order_requests;
-- DROP FUNCTION IF EXISTS public.enforce_order_request_transition();
-- DROP TABLE IF EXISTS public.refund_transactions;
