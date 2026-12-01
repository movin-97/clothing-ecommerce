-- Serialize gateway-order creation and payment capture per checkout session.
-- Safe to apply more than once. No existing payment/order rows are rewritten.

ALTER TABLE public.checkout_sessions
  ADD COLUMN IF NOT EXISTS payment_attempt_sequence INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS pending_payment_attempt_number INTEGER,
  ADD COLUMN IF NOT EXISTS pending_razorpay_receipt TEXT,
  ADD COLUMN IF NOT EXISTS order_creation_claim_token UUID,
  ADD COLUMN IF NOT EXISTS order_creation_claimed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS payment_capture_claim_token UUID,
  ADD COLUMN IF NOT EXISTS payment_capture_claimed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS capturing_razorpay_payment_id TEXT;

-- Legacy orders are reconciled separately from checkout_sessions. Serialize the
-- admin/customer sync capture path without changing historical payment records.
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS payment_capture_claim_token UUID,
  ADD COLUMN IF NOT EXISTS payment_capture_claimed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS capturing_razorpay_payment_id TEXT;

-- Existing ledger rows are completed history. New events are explicitly claimed
-- before side effects, and failed deliveries can be released for Razorpay retry.
ALTER TABLE public.payment_events
  ADD COLUMN IF NOT EXISTS processing_status TEXT NOT NULL DEFAULT 'PROCESSED',
  ADD COLUMN IF NOT EXISTS processing_started_at TIMESTAMPTZ;

ALTER TABLE public.payment_events
  DROP CONSTRAINT IF EXISTS payment_events_processing_status_check;
ALTER TABLE public.payment_events
  ADD CONSTRAINT payment_events_processing_status_check
  CHECK (processing_status IN ('PROCESSING', 'PROCESSED'));

CREATE OR REPLACE FUNCTION public.claim_checkout_order_creation(
  p_session_key TEXT,
  p_customer_id UUID,
  p_snapshot JSONB,
  p_claim_token UUID,
  p_lease_seconds INTEGER DEFAULT 120
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_session public.checkout_sessions%ROWTYPE;
  v_attempt public.payment_attempts%ROWTYPE;
  v_attempt_number INTEGER;
  v_receipt TEXT;
  v_mode TEXT;
  v_lease_seconds INTEGER := LEAST(GREATEST(COALESCE(p_lease_seconds, 120), 30), 300);
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION 'Unauthorized: checkout order claims require service_role.';
  END IF;
  IF p_session_key IS NULL OR BTRIM(p_session_key) = ''
     OR p_customer_id IS NULL OR p_claim_token IS NULL OR p_snapshot IS NULL THEN
    RAISE EXCEPTION 'Checkout order claim input is incomplete.';
  END IF;

  INSERT INTO public.checkout_sessions (
    session_key, customer_id, brand_id, items, delivery_address, subtotal,
    coupon_code, discount_amount, shipping_fee, shipping_state, shipping_pincode,
    tax_amount, tax_rate, estimated_total, currency, status
  ) VALUES (
    p_session_key, p_customer_id,
    COALESCE(p_snapshot->>'brand_id', 'elavin-fashion-hub'),
    p_snapshot->'items', p_snapshot->'delivery_address',
    (p_snapshot->>'subtotal')::NUMERIC, NULLIF(p_snapshot->>'coupon_code', ''),
    (p_snapshot->>'discount_amount')::NUMERIC, (p_snapshot->>'shipping_fee')::NUMERIC,
    NULLIF(p_snapshot->>'shipping_state', ''), NULLIF(p_snapshot->>'shipping_pincode', ''),
    (p_snapshot->>'tax_amount')::NUMERIC, (p_snapshot->>'tax_rate')::NUMERIC,
    (p_snapshot->>'estimated_total')::NUMERIC,
    COALESCE(NULLIF(p_snapshot->>'currency', ''), 'INR'), 'PAYMENT_PROCESSING'
  ) ON CONFLICT (session_key) DO NOTHING;

  SELECT * INTO v_session
  FROM public.checkout_sessions
  WHERE session_key = p_session_key
  FOR UPDATE;

  IF NOT FOUND OR v_session.customer_id <> p_customer_id THEN
    RETURN jsonb_build_object('state', 'SESSION_CONFLICT');
  END IF;

  IF v_session.status = 'PAID' OR v_session.finalized_order_id IS NOT NULL THEN
    RETURN jsonb_build_object(
      'state', 'PAID', 'session_id', v_session.id,
      'order_id', v_session.finalized_order_id,
      'razorpay_order_id', v_session.current_razorpay_order_id
    );
  END IF;

  IF v_session.order_creation_claim_token IS NOT NULL
     AND v_session.order_creation_claimed_at > now() - make_interval(secs => v_lease_seconds) THEN
    RETURN jsonb_build_object('state', 'BUSY', 'session_id', v_session.id);
  END IF;

  -- A session with a pending or existing gateway order is immutable. A changed
  -- cart/address must use a fresh client session key; do not create a second order.
  IF v_session.current_razorpay_order_id IS NOT NULL
     OR v_session.pending_razorpay_receipt IS NOT NULL THEN
    IF v_session.items IS DISTINCT FROM p_snapshot->'items'
       OR v_session.delivery_address IS DISTINCT FROM p_snapshot->'delivery_address'
       OR v_session.subtotal IS DISTINCT FROM (p_snapshot->>'subtotal')::NUMERIC
       OR v_session.coupon_code IS DISTINCT FROM NULLIF(p_snapshot->>'coupon_code', '')
       OR v_session.discount_amount IS DISTINCT FROM (p_snapshot->>'discount_amount')::NUMERIC
       OR v_session.shipping_fee IS DISTINCT FROM (p_snapshot->>'shipping_fee')::NUMERIC
       OR v_session.tax_amount IS DISTINCT FROM (p_snapshot->>'tax_amount')::NUMERIC
       OR v_session.tax_rate IS DISTINCT FROM (p_snapshot->>'tax_rate')::NUMERIC
       OR v_session.estimated_total IS DISTINCT FROM (p_snapshot->>'estimated_total')::NUMERIC
       OR v_session.currency IS DISTINCT FROM COALESCE(NULLIF(p_snapshot->>'currency', ''), 'INR') THEN
      RETURN jsonb_build_object('state', 'CHECKOUT_CHANGED', 'session_id', v_session.id);
    END IF;
  ELSE
    UPDATE public.checkout_sessions SET
      brand_id = COALESCE(p_snapshot->>'brand_id', brand_id),
      items = p_snapshot->'items',
      delivery_address = p_snapshot->'delivery_address',
      subtotal = (p_snapshot->>'subtotal')::NUMERIC,
      coupon_code = NULLIF(p_snapshot->>'coupon_code', ''),
      discount_amount = (p_snapshot->>'discount_amount')::NUMERIC,
      shipping_fee = (p_snapshot->>'shipping_fee')::NUMERIC,
      shipping_state = NULLIF(p_snapshot->>'shipping_state', ''),
      shipping_pincode = NULLIF(p_snapshot->>'shipping_pincode', ''),
      tax_amount = (p_snapshot->>'tax_amount')::NUMERIC,
      tax_rate = (p_snapshot->>'tax_rate')::NUMERIC,
      estimated_total = (p_snapshot->>'estimated_total')::NUMERIC,
      currency = COALESCE(NULLIF(p_snapshot->>'currency', ''), 'INR'),
      status = 'PAYMENT_PROCESSING',
      updated_at = now()
    WHERE id = v_session.id
    RETURNING * INTO v_session;
  END IF;

  IF v_session.current_razorpay_order_id IS NOT NULL THEN
    SELECT * INTO v_attempt
    FROM public.payment_attempts
    WHERE checkout_session_id = v_session.id
      AND razorpay_order_id = v_session.current_razorpay_order_id
    ORDER BY attempt_number DESC
    LIMIT 1;

    IF FOUND AND v_attempt.status IN ('CAPTURED', 'AUTHORIZED') THEN
      RETURN jsonb_build_object(
        'state', 'VERIFY', 'session_id', v_session.id,
        'razorpay_order_id', v_session.current_razorpay_order_id,
        'payment_status', v_attempt.status
      );
    END IF;
    v_attempt_number := v_attempt.attempt_number;

    IF v_attempt_number IS NULL THEN
      SELECT GREATEST(v_session.payment_attempt_sequence, COALESCE(MAX(attempt_number), 0)) + 1
      INTO v_attempt_number
      FROM public.payment_attempts
      WHERE checkout_session_id = v_session.id;
    END IF;
    v_mode := 'REUSE';
    v_receipt := NULL;
  ELSE
    v_attempt_number := v_session.pending_payment_attempt_number;
    v_receipt := v_session.pending_razorpay_receipt;
    IF v_attempt_number IS NULL OR v_receipt IS NULL THEN
      SELECT GREATEST(v_session.payment_attempt_sequence, COALESCE(MAX(attempt_number), 0)) + 1
      INTO v_attempt_number
      FROM public.payment_attempts
      WHERE checkout_session_id = v_session.id;

      IF v_attempt_number > 9999999 THEN
        RAISE EXCEPTION 'Checkout session has exceeded its payment attempt limit.';
      END IF;

      v_receipt := REPLACE(v_session.id::TEXT, '-', '') || '-' || v_attempt_number::TEXT;
      UPDATE public.checkout_sessions SET
        payment_attempt_sequence = v_attempt_number,
        pending_payment_attempt_number = v_attempt_number,
        pending_razorpay_receipt = v_receipt
      WHERE id = v_session.id
      RETURNING * INTO v_session;
    END IF;
    v_mode := 'CREATE';
  END IF;

  UPDATE public.checkout_sessions SET
    order_creation_claim_token = p_claim_token,
    order_creation_claimed_at = now(),
    payment_attempt_sequence = GREATEST(payment_attempt_sequence, v_attempt_number)
  WHERE id = v_session.id
  RETURNING * INTO v_session;

  RETURN jsonb_build_object(
    'state', 'CLAIMED', 'mode', v_mode,
    'session_id', v_session.id, 'session_key', v_session.session_key,
    'claim_token', p_claim_token,
    'attempt_number', v_attempt_number, 'receipt', v_receipt,
    'current_razorpay_order_id', v_session.current_razorpay_order_id,
    'amount', v_session.estimated_total,
    'currency', v_session.currency,
    'finalized_order_id', v_session.finalized_order_id
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.persist_checkout_payment_attempt(
  p_session_id UUID,
  p_claim_token UUID,
  p_attempt_number INTEGER,
  p_razorpay_order_id TEXT,
  p_amount NUMERIC,
  p_currency TEXT DEFAULT 'INR'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_session public.checkout_sessions%ROWTYPE;
  v_attempt public.payment_attempts%ROWTYPE;
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION 'Unauthorized: payment attempt persistence requires service_role.';
  END IF;
  IF p_session_id IS NULL OR p_claim_token IS NULL THEN
    RAISE EXCEPTION 'Checkout order claim details are incomplete.';
  END IF;

  SELECT * INTO v_session
  FROM public.checkout_sessions
  WHERE id = p_session_id
  FOR UPDATE;

  IF NOT FOUND OR v_session.order_creation_claim_token IS DISTINCT FROM p_claim_token THEN
    RAISE EXCEPTION 'Checkout order claim is no longer valid.';
  END IF;
  IF v_session.status = 'PAID' OR v_session.finalized_order_id IS NOT NULL THEN
    UPDATE public.checkout_sessions
    SET order_creation_claim_token = NULL, order_creation_claimed_at = NULL
    WHERE id = v_session.id;
    RETURN jsonb_build_object('state', 'PAID', 'order_id', v_session.finalized_order_id);
  END IF;
  IF p_attempt_number IS NULL OR p_attempt_number < 1 OR p_razorpay_order_id IS NULL
     OR TRIM(p_razorpay_order_id) = '' THEN
    RAISE EXCEPTION 'Payment attempt details are incomplete.';
  END IF;
  IF p_amount <> v_session.estimated_total OR UPPER(p_currency) <> UPPER(v_session.currency) THEN
    RAISE EXCEPTION 'Payment attempt amount or currency does not match the checkout session.';
  END IF;
  IF v_session.current_razorpay_order_id IS NOT NULL
     AND v_session.current_razorpay_order_id <> p_razorpay_order_id THEN
    RAISE EXCEPTION 'Checkout session already has a different Razorpay order.';
  END IF;

  SELECT * INTO v_attempt
  FROM public.payment_attempts
  WHERE checkout_session_id = v_session.id
    AND razorpay_order_id = p_razorpay_order_id
  ORDER BY attempt_number DESC
  LIMIT 1
  FOR UPDATE;

  IF FOUND THEN
    IF v_attempt.amount <> p_amount OR UPPER(v_attempt.currency) <> UPPER(p_currency) THEN
      RAISE EXCEPTION 'Existing payment attempt does not match the checkout total.';
    END IF;
    IF v_attempt.status IN ('FAILED', 'CANCELLED') THEN
      UPDATE public.payment_attempts SET
        status = 'CREATED', failure_reason = NULL,
        raw_gateway_status = NULL, updated_at = now()
      WHERE id = v_attempt.id
      RETURNING * INTO v_attempt;
    END IF;
  ELSE
    INSERT INTO public.payment_attempts (
      checkout_session_id, customer_id, attempt_number, razorpay_order_id,
      amount, currency, status
    ) VALUES (
      v_session.id, v_session.customer_id, p_attempt_number, p_razorpay_order_id,
      p_amount, UPPER(p_currency), 'CREATED'
    ) RETURNING * INTO v_attempt;
  END IF;

  UPDATE public.checkout_sessions SET
    current_razorpay_order_id = p_razorpay_order_id,
    pending_payment_attempt_number = NULL,
    pending_razorpay_receipt = NULL,
    order_creation_claim_token = NULL,
    order_creation_claimed_at = NULL,
    status = CASE WHEN status = 'PAID' THEN status ELSE 'PAYMENT_PROCESSING' END,
    updated_at = now()
  WHERE id = v_session.id;

  RETURN jsonb_build_object(
    'state', 'PERSISTED', 'attempt_id', v_attempt.id,
    'attempt_number', v_attempt.attempt_number,
    'razorpay_order_id', v_attempt.razorpay_order_id
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.release_checkout_order_creation_claim(
  p_session_id UUID,
  p_claim_token UUID
)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
  UPDATE public.checkout_sessions
  SET order_creation_claim_token = NULL, order_creation_claimed_at = NULL
  WHERE id = p_session_id AND order_creation_claim_token = p_claim_token
  RETURNING TRUE;
$$;

CREATE OR REPLACE FUNCTION public.claim_checkout_payment_capture(
  p_session_id UUID,
  p_payment_id TEXT,
  p_claim_token UUID,
  p_lease_seconds INTEGER DEFAULT 120
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_session public.checkout_sessions%ROWTYPE;
  v_lease_seconds INTEGER := LEAST(GREATEST(COALESCE(p_lease_seconds, 120), 30), 300);
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION 'Unauthorized: payment capture claims require service_role.';
  END IF;
  IF p_session_id IS NULL OR p_payment_id IS NULL OR BTRIM(p_payment_id) = '' OR p_claim_token IS NULL THEN
    RAISE EXCEPTION 'Payment capture claim input is incomplete.';
  END IF;
  SELECT * INTO v_session FROM public.checkout_sessions WHERE id = p_session_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Checkout session not found.'; END IF;
  IF v_session.status = 'PAID' OR v_session.finalized_order_id IS NOT NULL THEN
    RETURN jsonb_build_object('state', 'PAID', 'order_id', v_session.finalized_order_id);
  END IF;
  IF v_session.payment_capture_claim_token IS NOT NULL
     AND v_session.payment_capture_claimed_at > now() - make_interval(secs => v_lease_seconds) THEN
    RETURN jsonb_build_object('state', 'BUSY');
  END IF;
  UPDATE public.checkout_sessions SET
    payment_capture_claim_token = p_claim_token,
    payment_capture_claimed_at = now(),
    capturing_razorpay_payment_id = p_payment_id
  WHERE id = v_session.id;
  RETURN jsonb_build_object('state', 'CLAIMED');
END;
$$;

CREATE OR REPLACE FUNCTION public.release_checkout_payment_capture(
  p_session_id UUID,
  p_claim_token UUID
)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
  UPDATE public.checkout_sessions SET
    payment_capture_claim_token = NULL,
    payment_capture_claimed_at = NULL,
    capturing_razorpay_payment_id = NULL
  WHERE id = p_session_id AND payment_capture_claim_token = p_claim_token
  RETURNING TRUE;
$$;

CREATE OR REPLACE FUNCTION public.record_checkout_payment_failure(
  p_session_id UUID,
  p_razorpay_order_id TEXT,
  p_razorpay_payment_id TEXT,
  p_failure_reason TEXT,
  p_next_status TEXT DEFAULT 'FAILED'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_session public.checkout_sessions%ROWTYPE;
  v_attempt public.payment_attempts%ROWTYPE;
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION 'Unauthorized: payment state changes require service_role.';
  END IF;
  IF p_session_id IS NULL OR p_razorpay_order_id IS NULL OR BTRIM(p_razorpay_order_id) = '' THEN
    RAISE EXCEPTION 'Payment failure update input is incomplete.';
  END IF;
  IF p_next_status IS DISTINCT FROM 'FAILED' AND p_next_status IS DISTINCT FROM 'CANCELLED' THEN
    RAISE EXCEPTION 'Invalid payment failure status.';
  END IF;
  SELECT * INTO v_session FROM public.checkout_sessions WHERE id = p_session_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Checkout session not found.'; END IF;
  IF v_session.status = 'PAID' OR v_session.finalized_order_id IS NOT NULL THEN
    RETURN jsonb_build_object('state', 'PAID', 'order_id', v_session.finalized_order_id);
  END IF;
  SELECT * INTO v_attempt FROM public.payment_attempts
  WHERE checkout_session_id = v_session.id
    AND razorpay_order_id = p_razorpay_order_id
  ORDER BY attempt_number DESC LIMIT 1 FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Payment attempt not found.'; END IF;
  IF v_attempt.status = 'CAPTURED' THEN
    RETURN jsonb_build_object('state', 'CAPTURED', 'payment_id', v_attempt.razorpay_payment_id);
  END IF;
  UPDATE public.payment_attempts SET
    status = p_next_status,
    razorpay_payment_id = COALESCE(p_razorpay_payment_id, razorpay_payment_id),
    failure_reason = p_failure_reason,
    raw_gateway_status = LOWER(p_next_status),
    updated_at = now()
  WHERE id = v_attempt.id;
  UPDATE public.checkout_sessions SET
    status = CASE WHEN p_next_status = 'FAILED' THEN 'PAYMENT_FAILED' ELSE 'PAYMENT_CANCELLED' END,
    updated_at = now()
  WHERE id = v_session.id AND status <> 'PAID';
  RETURN jsonb_build_object('state', p_next_status);
END;
$$;

CREATE OR REPLACE FUNCTION public.claim_legacy_order_payment_capture(
  p_order_id UUID,
  p_customer_id UUID,
  p_payment_id TEXT,
  p_claim_token UUID,
  p_lease_seconds INTEGER DEFAULT 120
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_order public.orders%ROWTYPE;
  v_lease_seconds INTEGER := LEAST(GREATEST(COALESCE(p_lease_seconds, 120), 30), 300);
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION 'Unauthorized: legacy payment capture claims require service_role.';
  END IF;
  IF p_order_id IS NULL OR p_customer_id IS NULL OR p_payment_id IS NULL
     OR BTRIM(p_payment_id) = '' OR p_claim_token IS NULL THEN
    RAISE EXCEPTION 'Legacy payment capture claim input is incomplete.';
  END IF;
  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND OR v_order.customer_id <> p_customer_id THEN
    RETURN jsonb_build_object('state', 'NOT_FOUND');
  END IF;
  IF v_order.payment_status = 'PAID' THEN
    RETURN jsonb_build_object('state', 'PAID');
  END IF;
  IF v_order.payment_capture_claim_token IS NOT NULL
     AND v_order.payment_capture_claimed_at > now() - make_interval(secs => v_lease_seconds) THEN
    RETURN jsonb_build_object('state', 'BUSY');
  END IF;
  UPDATE public.orders SET
    payment_capture_claim_token = p_claim_token,
    payment_capture_claimed_at = now(),
    capturing_razorpay_payment_id = p_payment_id
  WHERE id = v_order.id;
  RETURN jsonb_build_object('state', 'CLAIMED');
END;
$$;

CREATE OR REPLACE FUNCTION public.release_legacy_order_payment_capture(
  p_order_id UUID,
  p_claim_token UUID
)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
  UPDATE public.orders SET
    payment_capture_claim_token = NULL,
    payment_capture_claimed_at = NULL,
    capturing_razorpay_payment_id = NULL
  WHERE id = p_order_id AND payment_capture_claim_token = p_claim_token
  RETURNING TRUE;
$$;

REVOKE ALL ON FUNCTION public.claim_checkout_order_creation(TEXT, UUID, JSONB, UUID, INTEGER) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.persist_checkout_payment_attempt(UUID, UUID, INTEGER, TEXT, NUMERIC, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.release_checkout_order_creation_claim(UUID, UUID) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.claim_checkout_payment_capture(UUID, TEXT, UUID, INTEGER) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.release_checkout_payment_capture(UUID, UUID) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.record_checkout_payment_failure(UUID, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.claim_legacy_order_payment_capture(UUID, UUID, TEXT, UUID, INTEGER) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.release_legacy_order_payment_capture(UUID, UUID) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.claim_checkout_order_creation(TEXT, UUID, JSONB, UUID, INTEGER) TO service_role;
GRANT EXECUTE ON FUNCTION public.persist_checkout_payment_attempt(UUID, UUID, INTEGER, TEXT, NUMERIC, TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.release_checkout_order_creation_claim(UUID, UUID) TO service_role;
GRANT EXECUTE ON FUNCTION public.claim_checkout_payment_capture(UUID, TEXT, UUID, INTEGER) TO service_role;
GRANT EXECUTE ON FUNCTION public.release_checkout_payment_capture(UUID, UUID) TO service_role;
GRANT EXECUTE ON FUNCTION public.record_checkout_payment_failure(UUID, TEXT, TEXT, TEXT, TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.claim_legacy_order_payment_capture(UUID, UUID, TEXT, UUID, INTEGER) TO service_role;
GRANT EXECUTE ON FUNCTION public.release_legacy_order_payment_capture(UUID, UUID) TO service_role;

-- Rollback (manual, only after confirming no requests use these RPCs):
-- DROP FUNCTION IF EXISTS public.record_checkout_payment_failure(UUID, TEXT, TEXT, TEXT, TEXT);
-- DROP FUNCTION IF EXISTS public.release_legacy_order_payment_capture(UUID, UUID);
-- DROP FUNCTION IF EXISTS public.claim_legacy_order_payment_capture(UUID, UUID, TEXT, UUID, INTEGER);
-- DROP FUNCTION IF EXISTS public.release_checkout_payment_capture(UUID, UUID);
-- DROP FUNCTION IF EXISTS public.claim_checkout_payment_capture(UUID, TEXT, UUID, INTEGER);
-- DROP FUNCTION IF EXISTS public.release_checkout_order_creation_claim(UUID, UUID);
-- DROP FUNCTION IF EXISTS public.persist_checkout_payment_attempt(UUID, UUID, INTEGER, TEXT, NUMERIC, TEXT);
-- DROP FUNCTION IF EXISTS public.claim_checkout_order_creation(TEXT, UUID, JSONB, UUID, INTEGER);
-- ALTER TABLE public.checkout_sessions DROP COLUMN IF EXISTS capturing_razorpay_payment_id;
-- ALTER TABLE public.checkout_sessions DROP COLUMN IF EXISTS payment_capture_claimed_at;
-- ALTER TABLE public.checkout_sessions DROP COLUMN IF EXISTS payment_capture_claim_token;
-- ALTER TABLE public.checkout_sessions DROP COLUMN IF EXISTS order_creation_claimed_at;
-- ALTER TABLE public.checkout_sessions DROP COLUMN IF EXISTS order_creation_claim_token;
-- ALTER TABLE public.checkout_sessions DROP COLUMN IF EXISTS pending_razorpay_receipt;
-- ALTER TABLE public.checkout_sessions DROP COLUMN IF EXISTS pending_payment_attempt_number;
-- ALTER TABLE public.checkout_sessions DROP COLUMN IF EXISTS payment_attempt_sequence;
-- ALTER TABLE public.orders DROP COLUMN IF EXISTS capturing_razorpay_payment_id;
-- ALTER TABLE public.orders DROP COLUMN IF EXISTS payment_capture_claimed_at;
-- ALTER TABLE public.orders DROP COLUMN IF EXISTS payment_capture_claim_token;
-- ALTER TABLE public.payment_events DROP CONSTRAINT IF EXISTS payment_events_processing_status_check;
-- ALTER TABLE public.payment_events DROP COLUMN IF EXISTS processing_started_at;
-- ALTER TABLE public.payment_events DROP COLUMN IF EXISTS processing_status;
