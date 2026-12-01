-- Keep the zero-coupon legacy snapshot retry compatible with fields introduced
-- later, while retaining strict per-line coupon allocation comparisons whenever
-- either checkout has a coupon or a non-zero discount.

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
  v_persisted_items_fingerprint JSONB;
  v_requested_items_fingerprint JSONB;
  v_conflict_fields JSONB := '[]'::JSONB;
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

  -- A checkout with an existing gateway order keeps its payment identity and
  -- payable amount immutable. grossLineTotalPaise duplicates existing line
  -- totals. Ignore coupon-allocation fields only for an explicitly zero-coupon
  -- checkout; coupon-bearing snapshots retain strict allocation comparisons.
  IF v_session.current_razorpay_order_id IS NOT NULL
     OR v_session.pending_razorpay_receipt IS NOT NULL THEN
    SELECT COALESCE(jsonb_agg(
      CASE
        WHEN v_session.coupon_code IS NULL
          AND v_session.discount_amount = 0
          AND NULLIF(p_snapshot->>'coupon_code', '') IS NULL
          AND (p_snapshot->>'discount_amount')::NUMERIC = 0
        THEN value - ARRAY[
          'grossLineTotalPaise',
          'couponDiscountPaise',
          'couponDiscountByUnitPaise',
          'discountedLineTotalPaise',
          'couponSnapshot'
        ]::TEXT[]
        ELSE value - ARRAY['grossLineTotalPaise']::TEXT[]
      END ORDER BY ordinal
    ), '[]'::JSONB)
    INTO v_persisted_items_fingerprint
    FROM jsonb_array_elements(COALESCE(v_session.items, '[]'::JSONB)) WITH ORDINALITY AS lines(value, ordinal);

    SELECT COALESCE(jsonb_agg(
      CASE
        WHEN v_session.coupon_code IS NULL
          AND v_session.discount_amount = 0
          AND NULLIF(p_snapshot->>'coupon_code', '') IS NULL
          AND (p_snapshot->>'discount_amount')::NUMERIC = 0
        THEN value - ARRAY[
          'grossLineTotalPaise',
          'couponDiscountPaise',
          'couponDiscountByUnitPaise',
          'discountedLineTotalPaise',
          'couponSnapshot'
        ]::TEXT[]
        ELSE value - ARRAY['grossLineTotalPaise']::TEXT[]
      END ORDER BY ordinal
    ), '[]'::JSONB)
    INTO v_requested_items_fingerprint
    FROM jsonb_array_elements(COALESCE(p_snapshot->'items', '[]'::JSONB)) WITH ORDINALITY AS lines(value, ordinal);

    IF v_persisted_items_fingerprint IS DISTINCT FROM v_requested_items_fingerprint THEN
      v_conflict_fields := v_conflict_fields || jsonb_build_array('items');
    END IF;
    IF v_session.brand_id IS DISTINCT FROM COALESCE(p_snapshot->>'brand_id', 'elavin-fashion-hub') THEN
      v_conflict_fields := v_conflict_fields || jsonb_build_array('brand_id');
    END IF;
    IF v_session.delivery_address IS DISTINCT FROM p_snapshot->'delivery_address' THEN
      v_conflict_fields := v_conflict_fields || jsonb_build_array('delivery_address');
    END IF;
    IF v_session.subtotal IS DISTINCT FROM (p_snapshot->>'subtotal')::NUMERIC THEN
      v_conflict_fields := v_conflict_fields || jsonb_build_array('subtotal');
    END IF;
    IF v_session.coupon_code IS DISTINCT FROM NULLIF(p_snapshot->>'coupon_code', '') THEN
      v_conflict_fields := v_conflict_fields || jsonb_build_array('coupon_code');
    END IF;
    IF v_session.discount_amount IS DISTINCT FROM (p_snapshot->>'discount_amount')::NUMERIC THEN
      v_conflict_fields := v_conflict_fields || jsonb_build_array('discount_amount');
    END IF;
    IF v_session.shipping_fee IS DISTINCT FROM (p_snapshot->>'shipping_fee')::NUMERIC THEN
      v_conflict_fields := v_conflict_fields || jsonb_build_array('shipping_fee');
    END IF;
    IF v_session.shipping_state IS DISTINCT FROM NULLIF(p_snapshot->>'shipping_state', '') THEN
      v_conflict_fields := v_conflict_fields || jsonb_build_array('shipping_state');
    END IF;
    IF v_session.shipping_pincode IS DISTINCT FROM NULLIF(p_snapshot->>'shipping_pincode', '') THEN
      v_conflict_fields := v_conflict_fields || jsonb_build_array('shipping_pincode');
    END IF;
    IF v_session.tax_amount IS DISTINCT FROM (p_snapshot->>'tax_amount')::NUMERIC THEN
      v_conflict_fields := v_conflict_fields || jsonb_build_array('tax_amount');
    END IF;
    IF v_session.tax_rate IS DISTINCT FROM (p_snapshot->>'tax_rate')::NUMERIC THEN
      v_conflict_fields := v_conflict_fields || jsonb_build_array('tax_rate');
    END IF;
    IF v_session.estimated_total IS DISTINCT FROM (p_snapshot->>'estimated_total')::NUMERIC THEN
      v_conflict_fields := v_conflict_fields || jsonb_build_array('estimated_total');
    END IF;
    IF v_session.currency IS DISTINCT FROM COALESCE(NULLIF(p_snapshot->>'currency', ''), 'INR') THEN
      v_conflict_fields := v_conflict_fields || jsonb_build_array('currency');
    END IF;

    IF jsonb_array_length(v_conflict_fields) > 0 THEN
      RETURN jsonb_build_object(
        'state', 'CHECKOUT_CHANGED',
        'session_id', v_session.id,
        'conflict_fields', v_conflict_fields
      );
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

REVOKE ALL ON FUNCTION public.claim_checkout_order_creation(TEXT, UUID, JSONB, UUID, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_checkout_order_creation(TEXT, UUID, JSONB, UUID, INTEGER) TO service_role;

NOTIFY pgrst, 'reload schema';
