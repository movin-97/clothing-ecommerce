-- Immutable checkout coupon allocations, server-derived return values, and
-- serialized refund reservations. Depends on checkout/payment and refund tables.

CREATE OR REPLACE FUNCTION public.set_order_request_return_snapshot()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_order public.orders%ROWTYPE;
  v_item JSONB;
  v_order_item JSONB;
  v_matched_item JSONB;
  v_product_id TEXT;
  v_sku TEXT;
  v_size TEXT;
  v_quantity INTEGER;
  v_line_quantity INTEGER;
  v_gross_line_paise BIGINT;
  v_total_gross_paise BIGINT := 0;
  v_coupon_discount_paise BIGINT := 0;
  v_unit_gross_paise BIGINT;
  v_unit_gross_remainder BIGINT;
  v_unit_discount_base BIGINT;
  v_unit_discount_remainder BIGINT;
  v_return_gross_paise BIGINT;
  v_return_discount_paise BIGINT;
  v_found BOOLEAN := FALSE;
  v_return_unit_discounts JSONB := '[]'::JSONB;
BEGIN
  SELECT * INTO v_order
  FROM public.orders
  WHERE id = NEW.order_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found.';
  END IF;
  IF auth.uid() IS NOT NULL AND auth.role() <> 'service_role'
     AND v_order.customer_id <> auth.uid() THEN
    RAISE EXCEPTION 'Unauthorized: the request must belong to the signed-in customer.';
  END IF;

  -- A settled return makes the whole order read-only for every new customer
  -- action, including cancellation and exchange requests.
  IF v_order.order_status = 'RETURNED'
     AND EXISTS (
       SELECT 1
       FROM public.order_requests r
       WHERE r.order_id = v_order.id
         AND r.request_type = 'RETURN'
         AND r.status = 'COMPLETED'
         AND COALESCE(r.refund_amount, 0) = 0
     ) THEN
    RAISE EXCEPTION 'This order is read-only after its return was completed.';
  END IF;
  IF EXISTS (
    SELECT 1
    FROM public.order_requests r
    JOIN public.refund_transactions rt ON rt.order_request_id = r.id
    WHERE r.order_id = v_order.id
      AND r.request_type = 'RETURN'
      AND r.status = 'COMPLETED'
      AND r.refund_amount > 0
      AND rt.status = 'SUCCESSFUL'
    GROUP BY r.id, r.refund_amount
    HAVING SUM(rt.amount) >= r.refund_amount
  ) AND v_order.order_status = 'RETURNED' THEN
    RAISE EXCEPTION 'This order is read-only after its return and refund were completed.';
  END IF;

  IF NEW.request_type <> 'RETURN' THEN
    RETURN NEW;
  END IF;

  IF jsonb_typeof(NEW.items) <> 'array' OR jsonb_array_length(NEW.items) <> 1 THEN
    RAISE EXCEPTION 'A return request must identify exactly one order line.';
  END IF;
  v_item := NEW.items->0;
  v_product_id := COALESCE(v_item->>'productId', v_item->>'product_id', NEW.product_id::TEXT, '');
  v_sku := COALESCE(NULLIF(NEW.original_sku, ''), NULLIF(v_item->>'sku', ''), '');
  v_size := COALESCE(NULLIF(NEW.original_size, ''), NULLIF(v_item->>'selectedSize', ''), NULLIF(v_item->>'size', ''), '');
  v_quantity := COALESCE(NULLIF(v_item->>'quantity', '')::INTEGER, 1);
  IF v_quantity < 1 THEN RAISE EXCEPTION 'Return quantity must be positive.'; END IF;

  FOR v_order_item IN SELECT value FROM jsonb_array_elements(v_order.items)
  LOOP
    IF COALESCE(v_order_item->>'sku', '') = v_sku
       AND COALESCE(v_order_item->>'productId', v_order_item->>'product_id', '') = v_product_id
       AND upper(COALESCE(v_order_item->>'selectedSize', v_order_item->>'size', '')) = upper(v_size) THEN
      v_matched_item := v_order_item;
      v_found := TRUE;
      EXIT;
    END IF;
  END LOOP;
  IF NOT v_found THEN RAISE EXCEPTION 'Return item does not match the persisted order.'; END IF;

  v_line_quantity := GREATEST(1, COALESCE(NULLIF(v_matched_item->>'quantity', '')::INTEGER, 1));
  IF v_quantity > v_line_quantity THEN RAISE EXCEPTION 'Return quantity exceeds the purchased quantity.'; END IF;
  v_gross_line_paise := COALESCE(
    NULLIF(v_matched_item->>'grossLineTotalPaise', '')::BIGINT,
    ROUND(COALESCE(NULLIF(v_matched_item->>'lineTotal', '')::NUMERIC, 0) * 100)::BIGINT
  );
  IF v_gross_line_paise <= 0 THEN RAISE EXCEPTION 'Persisted return item amount is invalid.'; END IF;
  v_unit_gross_paise := v_gross_line_paise / v_line_quantity;
  v_unit_gross_remainder := v_gross_line_paise % v_line_quantity;
  v_return_gross_paise := v_unit_gross_paise * v_quantity + LEAST(v_quantity, v_unit_gross_remainder);

  IF jsonb_typeof(v_matched_item->'couponDiscountByUnitPaise') = 'array' THEN
    IF jsonb_array_length(v_matched_item->'couponDiscountByUnitPaise') <> v_line_quantity THEN
      RAISE EXCEPTION 'Persisted coupon allocation does not match purchased quantity.';
    END IF;
    SELECT COALESCE(SUM(value::TEXT::BIGINT), 0)
    INTO v_return_discount_paise
    FROM jsonb_array_elements(v_matched_item->'couponDiscountByUnitPaise') WITH ORDINALITY AS units(value, ordinal)
    WHERE ordinal <= v_quantity;
    SELECT COALESCE(jsonb_agg(value ORDER BY ordinal), '[]'::JSONB)
    INTO v_return_unit_discounts
    FROM jsonb_array_elements(v_matched_item->'couponDiscountByUnitPaise') WITH ORDINALITY AS units(value, ordinal)
    WHERE ordinal <= v_quantity;
  ELSIF COALESCE(v_order.discount_amount, 0) > 0 THEN
    -- Legacy orders did not persist eligible-item allocations. Apply deterministic
    -- order-level proration from the immutable order total; never consult live coupons.
    FOR v_order_item IN SELECT value FROM jsonb_array_elements(v_order.items)
    LOOP
      v_total_gross_paise := v_total_gross_paise + COALESCE(
        NULLIF(v_order_item->>'grossLineTotalPaise', '')::BIGINT,
        ROUND(COALESCE(NULLIF(v_order_item->>'lineTotal', '')::NUMERIC, 0) * 100)::BIGINT
      );
    END LOOP;
    IF v_total_gross_paise <= 0 THEN RAISE EXCEPTION 'Historical coupon allocation cannot be calculated.'; END IF;
    v_coupon_discount_paise := ROUND(v_order.discount_amount * 100 * v_gross_line_paise / v_total_gross_paise)::BIGINT;
    v_unit_discount_base := v_coupon_discount_paise / v_line_quantity;
    v_unit_discount_remainder := v_coupon_discount_paise % v_line_quantity;
    v_return_discount_paise := v_unit_discount_base * v_quantity + LEAST(v_quantity, v_unit_discount_remainder);
    SELECT COALESCE(jsonb_agg(
      to_jsonb(v_unit_discount_base + CASE WHEN ordinal <= v_unit_discount_remainder THEN 1 ELSE 0 END)
      ORDER BY ordinal
    ), '[]'::JSONB)
    INTO v_return_unit_discounts
    FROM generate_series(1, v_quantity) AS units(ordinal);
  ELSE
    v_return_discount_paise := 0;
    SELECT COALESCE(jsonb_agg('0'::JSONB ORDER BY ordinal), '[]'::JSONB)
    INTO v_return_unit_discounts
    FROM generate_series(1, v_quantity) AS units(ordinal);
  END IF;

  IF v_return_discount_paise < 0 OR v_return_discount_paise > v_return_gross_paise THEN
    RAISE EXCEPTION 'Persisted coupon allocation exceeds the returned product value.';
  END IF;
  NEW.product_id := NULLIF(v_product_id, '')::UUID;
  NEW.original_sku := v_sku;
  NEW.original_size := v_size;
  NEW.refund_amount := (v_return_gross_paise - v_return_discount_paise)::NUMERIC / 100;
  NEW.items := jsonb_build_array(
    v_matched_item || jsonb_build_object(
      'quantity', v_quantity,
      'grossLineTotalPaise', v_return_gross_paise,
      'couponDiscountPaise', v_return_discount_paise,
      'couponDiscountByUnitPaise', v_return_unit_discounts,
      'discountedLineTotalPaise', v_return_gross_paise - v_return_discount_paise,
      'lineTotal', ((v_return_gross_paise - v_return_discount_paise)::NUMERIC / 100)
    )
  );
  RETURN NEW;
END;
$$;

-- The legacy restock RPC is retained and called transactionally by the safe
-- wrapper below; pin its name resolution before using it from a privileged RPC.
ALTER FUNCTION public.complete_return_with_restock(UUID, JSONB, JSONB, TEXT, UUID)
  SET search_path = pg_catalog, public, pg_temp;

DROP TRIGGER IF EXISTS trg_order_requests_snapshot_return_refund ON public.order_requests;
CREATE TRIGGER trg_order_requests_snapshot_return_refund
  BEFORE INSERT ON public.order_requests
  FOR EACH ROW
  EXECUTE FUNCTION public.set_order_request_return_snapshot();

CREATE OR REPLACE FUNCTION public.preserve_order_request_refund_snapshot()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
BEGIN
  IF OLD.request_type = 'RETURN' AND NEW.refund_amount IS DISTINCT FROM OLD.refund_amount THEN
    RAISE EXCEPTION 'Return refund amount is derived from the persisted order snapshot and cannot be edited.';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_order_requests_preserve_refund_snapshot ON public.order_requests;
CREATE TRIGGER trg_order_requests_preserve_refund_snapshot
  BEFORE UPDATE ON public.order_requests
  FOR EACH ROW
  EXECUTE FUNCTION public.preserve_order_request_refund_snapshot();

CREATE OR REPLACE FUNCTION public.complete_return_with_restock_safe(
  p_request_id UUID,
  p_accepted_items JSONB DEFAULT '[]'::JSONB,
  p_damaged_items JSONB DEFAULT '[]'::JSONB,
  p_admin_notes TEXT DEFAULT NULL,
  p_restock BOOLEAN DEFAULT TRUE,
  p_actor_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_request public.order_requests%ROWTYPE;
  v_order_status TEXT;
  v_successful_refund_paise BIGINT;
  v_required_refund_paise BIGINT;
  v_result JSONB;
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role'
     AND NOT public.has_permission('RETURN_QC_INSPECT', auth.uid()) THEN
    RAISE EXCEPTION 'Forbidden: caller lacks RETURN_QC_INSPECT permission.';
  END IF;

  SELECT * INTO v_request
  FROM public.order_requests
  WHERE id = p_request_id
  FOR UPDATE;
  IF NOT FOUND OR v_request.request_type <> 'RETURN' THEN
    RAISE EXCEPTION 'Return request not found.';
  END IF;

  SELECT order_status INTO v_order_status
  FROM public.orders
  WHERE id = v_request.order_id
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Return order not found.'; END IF;

  IF COALESCE(v_request.refund_amount, 0) > 0 THEN
    v_required_refund_paise := ROUND(v_request.refund_amount * 100)::BIGINT;
    SELECT COALESCE(SUM(ROUND(amount * 100)::BIGINT), 0)
    INTO v_successful_refund_paise
    FROM public.refund_transactions
    WHERE order_request_id = p_request_id AND status = 'SUCCESSFUL';
    IF v_successful_refund_paise < v_required_refund_paise THEN
      RAISE EXCEPTION 'Return cannot be completed until its full coupon-adjusted refund is reconciled.';
    END IF;
  END IF;

  IF v_order_status = 'RETURNED' AND v_request.status = 'COMPLETED' THEN
    RETURN jsonb_build_object('success', TRUE, 'already_completed', TRUE, 'request_id', p_request_id);
  END IF;

  -- The legacy restock RPC accepts PENDING, UNDER_REVIEW, APPROVED, or
  -- PROCESSING. Refund callbacks and QC steps can leave other intermediate
  -- statuses; normalize them transactionally before delegating.
  IF v_request.status NOT IN ('PENDING', 'UNDER_REVIEW', 'APPROVED', 'PROCESSING') THEN
    UPDATE public.order_requests SET status = 'APPROVED' WHERE id = p_request_id;
  END IF;

  IF p_restock THEN
    v_result := public.complete_return_with_restock(
      p_request_id,
      COALESCE(p_accepted_items, '[]'::JSONB),
      COALESCE(p_damaged_items, '[]'::JSONB),
      p_admin_notes,
      COALESCE(p_actor_id, auth.uid())
    );
  ELSE
    UPDATE public.order_requests
    SET status = 'COMPLETED', admin_notes = COALESCE(p_admin_notes, admin_notes), updated_at = now()
    WHERE id = p_request_id;
    UPDATE public.orders SET order_status = 'RETURNED', updated_at = now() WHERE id = v_request.order_id;
    v_result := jsonb_build_object('success', TRUE, 'request_id', p_request_id);
  END IF;

  RETURN COALESCE(v_result, jsonb_build_object('success', TRUE, 'request_id', p_request_id));
END;
$$;

REVOKE ALL ON FUNCTION public.complete_return_with_restock_safe(UUID, JSONB, JSONB, TEXT, BOOLEAN, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.complete_return_with_restock_safe(UUID, JSONB, JSONB, TEXT, BOOLEAN, UUID) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.reserve_razorpay_refund(
  p_order_id UUID,
  p_order_request_id UUID,
  p_parent_refund_id UUID,
  p_idempotency_key TEXT,
  p_razorpay_payment_id TEXT,
  p_amount_paise BIGINT,
  p_initiated_by UUID,
  p_notes TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_order public.orders%ROWTYPE;
  v_existing public.refund_transactions%ROWTYPE;
  v_refunded_paise BIGINT;
  v_tx public.refund_transactions%ROWTYPE;
  v_request_type TEXT;
  v_request_amount_paise BIGINT;
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION 'Unauthorized: refund reservations require service_role.';
  END IF;
  IF p_order_id IS NULL OR p_razorpay_payment_id IS NULL OR btrim(p_razorpay_payment_id) = ''
     OR p_amount_paise IS NULL OR p_amount_paise <= 0
     OR p_idempotency_key IS NULL OR btrim(p_idempotency_key) = '' THEN
    RAISE EXCEPTION 'Refund reservation input is incomplete.';
  END IF;

  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND OR v_order.payment_status <> 'PAID'
     OR v_order.razorpay_payment_id IS DISTINCT FROM p_razorpay_payment_id THEN
    RAISE EXCEPTION 'Refund requires the captured payment for the specified order.';
  END IF;

  SELECT * INTO v_existing
  FROM public.refund_transactions
  WHERE idempotency_key = p_idempotency_key
  FOR UPDATE;
  IF FOUND THEN
    IF v_existing.order_id <> p_order_id OR ROUND(v_existing.amount * 100)::BIGINT <> p_amount_paise THEN
      RAISE EXCEPTION 'Refund idempotency key was already used with different details.';
    END IF;
    RETURN jsonb_build_object(
      'state', 'EXISTING', 'refund_transaction_id', v_existing.id,
      'amount_paise', ROUND(v_existing.amount * 100)::BIGINT, 'status', v_existing.status,
      'razorpay_refund_id', v_existing.razorpay_refund_id
    );
  END IF;

  IF p_order_request_id IS NOT NULL THEN
    SELECT request_type, ROUND(refund_amount * 100)::BIGINT
    INTO v_request_type, v_request_amount_paise
    FROM public.order_requests
    WHERE id = p_order_request_id AND order_id = p_order_id
    FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Refund does not match an order request for this order.'; END IF;
    IF v_request_type = 'EXCHANGE' THEN RAISE EXCEPTION 'Size exchanges cannot initiate refunds.'; END IF;
    IF v_request_type = 'RETURN' AND v_request_amount_paise <> p_amount_paise THEN
      RAISE EXCEPTION 'Refund amount must match the persisted coupon-adjusted return value.';
    END IF;
  END IF;

  SELECT COALESCE(SUM(ROUND(amount * 100)::BIGINT), 0)
  INTO v_refunded_paise
  FROM public.refund_transactions
  WHERE order_id = p_order_id AND status IN ('PROCESSING', 'SUCCESSFUL');
  IF p_amount_paise > ROUND(v_order.estimated_total * 100)::BIGINT - v_refunded_paise THEN
    RAISE EXCEPTION 'Refund exceeds the remaining captured payment balance.';
  END IF;

  IF p_parent_refund_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.refund_transactions
    WHERE id = p_parent_refund_id AND order_id = p_order_id AND status = 'FAILED'
  ) THEN
    RAISE EXCEPTION 'Only a failed refund for this order can be retried.';
  END IF;

  INSERT INTO public.refund_transactions (
    order_id, order_request_id, parent_refund_id, idempotency_key,
    razorpay_payment_id, amount, currency, status, notes, initiated_by, initiated_at
  ) VALUES (
    p_order_id, p_order_request_id, p_parent_refund_id, p_idempotency_key,
    p_razorpay_payment_id, p_amount_paise::NUMERIC / 100, 'INR', 'PROCESSING',
    p_notes, p_initiated_by, now()
  ) RETURNING * INTO v_tx;

  RETURN jsonb_build_object(
    'state', 'CREATED', 'refund_transaction_id', v_tx.id,
    'amount_paise', p_amount_paise, 'status', v_tx.status
  );
END;
$$;

REVOKE ALL ON FUNCTION public.reserve_razorpay_refund(UUID, UUID, UUID, TEXT, TEXT, BIGINT, UUID, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_razorpay_refund(UUID, UUID, UUID, TEXT, TEXT, BIGINT, UUID, TEXT) TO service_role;

NOTIFY pgrst, 'reload schema';
