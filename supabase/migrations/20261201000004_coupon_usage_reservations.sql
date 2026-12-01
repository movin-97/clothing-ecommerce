-- Serialize coupon claims at checkout while counting only PAID orders as usage.
-- Failed and abandoned checkout reservations can be released or expire safely.

CREATE TABLE IF NOT EXISTS public.coupon_usage_reservations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  coupon_id UUID NOT NULL REFERENCES public.coupons(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  checkout_session_id UUID NOT NULL REFERENCES public.checkout_sessions(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'RESERVED' CHECK (status IN ('RESERVED', 'REDEEMED', 'RELEASED')),
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_coupon_usage_reservation_session UNIQUE (coupon_id, checkout_session_id)
);

CREATE INDEX IF NOT EXISTS idx_coupon_usage_reservations_active
  ON public.coupon_usage_reservations(coupon_id, status, expires_at);
CREATE INDEX IF NOT EXISTS idx_coupon_usage_reservations_customer
  ON public.coupon_usage_reservations(coupon_id, customer_id, status, expires_at);

ALTER TABLE public.coupon_usage_reservations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.coupon_usage_reservations FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.coupon_usage_reservations TO service_role;

CREATE OR REPLACE FUNCTION public.reserve_coupon_usage(
  p_code TEXT,
  p_customer_id UUID,
  p_checkout_session_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_coupon public.coupons%ROWTYPE;
  v_session public.checkout_sessions%ROWTYPE;
  v_reservation public.coupon_usage_reservations%ROWTYPE;
  v_paid_uses INTEGER := 0;
  v_active_customer_reservations INTEGER := 0;
  v_active_global_reservations INTEGER := 0;
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION 'Unauthorized: coupon reservations require service_role.';
  END IF;
  IF p_code IS NULL OR btrim(p_code) = '' OR p_customer_id IS NULL OR p_checkout_session_id IS NULL THEN
    RAISE EXCEPTION 'Coupon reservation input is incomplete.';
  END IF;

  SELECT * INTO v_session
  FROM public.checkout_sessions
  WHERE id = p_checkout_session_id
  FOR UPDATE;
  IF NOT FOUND OR v_session.customer_id <> p_customer_id THEN
    RAISE EXCEPTION 'Checkout session does not belong to the coupon customer.';
  END IF;
  IF upper(coalesce(v_session.coupon_code, '')) <> upper(btrim(p_code)) THEN
    RAISE EXCEPTION 'Coupon does not match the checkout snapshot.';
  END IF;
  IF v_session.status IN ('PAID', 'EXPIRED') OR v_session.expires_at <= now() THEN
    RETURN jsonb_build_object('state', 'CHECKOUT_UNAVAILABLE');
  END IF;

  SELECT * INTO v_coupon
  FROM public.coupons
  WHERE code = upper(btrim(p_code))
  FOR UPDATE;
  IF NOT FOUND OR NOT v_coupon.is_active OR now() < v_coupon.valid_from
     OR (v_coupon.valid_until IS NOT NULL AND now() > v_coupon.valid_until) THEN
    RETURN jsonb_build_object('state', 'INVALID');
  END IF;

  UPDATE public.coupon_usage_reservations
  SET status = 'RELEASED', updated_at = now()
  WHERE coupon_id = v_coupon.id AND status = 'RESERVED' AND expires_at <= now();

  SELECT * INTO v_reservation
  FROM public.coupon_usage_reservations
  WHERE coupon_id = v_coupon.id AND checkout_session_id = p_checkout_session_id
  FOR UPDATE;
  IF FOUND AND v_reservation.status = 'REDEEMED' THEN
    RETURN jsonb_build_object('state', 'REDEEMED');
  END IF;
  IF FOUND AND v_reservation.status = 'RESERVED' AND v_reservation.expires_at > now() THEN
    RETURN jsonb_build_object('state', 'RESERVED');
  END IF;

  SELECT count(*)::INTEGER INTO v_paid_uses
  FROM public.order_coupon_redemptions r
  JOIN public.orders o ON o.id = r.order_id
  WHERE r.coupon_id = v_coupon.id
    AND (r.customer_id = p_customer_id OR o.customer_id = p_customer_id)
    AND o.payment_status = 'PAID';

  IF v_coupon.per_customer_limit IS NOT NULL AND v_paid_uses >= v_coupon.per_customer_limit THEN
    RETURN jsonb_build_object('state', 'ALREADY_USED', 'message', 'You have already used this coupon.');
  END IF;

  SELECT count(*)::INTEGER INTO v_active_customer_reservations
  FROM public.coupon_usage_reservations
  WHERE coupon_id = v_coupon.id AND customer_id = p_customer_id
    AND status = 'RESERVED' AND expires_at > now();
  IF v_coupon.per_customer_limit IS NOT NULL
     AND v_paid_uses + v_active_customer_reservations >= v_coupon.per_customer_limit THEN
    RETURN jsonb_build_object('state', 'RESERVED_ELSEWHERE', 'message', 'This coupon is already being used in another checkout.');
  END IF;

  SELECT count(*)::INTEGER INTO v_active_global_reservations
  FROM public.coupon_usage_reservations
  WHERE coupon_id = v_coupon.id AND status = 'RESERVED' AND expires_at > now();
  IF v_coupon.usage_limit IS NOT NULL
     AND v_coupon.used_count + v_active_global_reservations >= v_coupon.usage_limit THEN
    RETURN jsonb_build_object('state', 'GLOBAL_LIMIT', 'message', 'This coupon has reached its maximum usage limit.');
  END IF;

  INSERT INTO public.coupon_usage_reservations (
    coupon_id, customer_id, checkout_session_id, status, expires_at, updated_at
  ) VALUES (
    v_coupon.id, p_customer_id, p_checkout_session_id, 'RESERVED', v_session.expires_at, now()
  )
  ON CONFLICT (coupon_id, checkout_session_id) DO UPDATE
    SET customer_id = EXCLUDED.customer_id, status = 'RESERVED',
        expires_at = EXCLUDED.expires_at, updated_at = now();

  RETURN jsonb_build_object('state', 'RESERVED');
END;
$$;

CREATE OR REPLACE FUNCTION public.release_coupon_usage_reservation(
  p_code TEXT,
  p_customer_id UUID,
  p_checkout_session_id UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION 'Unauthorized: coupon reservations require service_role.';
  END IF;
  UPDATE public.coupon_usage_reservations r
  SET status = 'RELEASED', updated_at = now()
  FROM public.coupons c, public.checkout_sessions s
  WHERE r.coupon_id = c.id AND r.checkout_session_id = s.id
    AND c.code = upper(btrim(p_code)) AND s.coupon_code = c.code
    AND s.customer_id = p_customer_id
    AND r.customer_id = p_customer_id AND r.checkout_session_id = p_checkout_session_id
    AND r.status = 'RESERVED';
  RETURN FOUND;
END;
$$;

-- This overload matches the deployed Edge Function callers (p_code). It records
-- a redemption only for a PAID order and increments global usage once per order.
CREATE OR REPLACE FUNCTION public.increment_coupon_usage(
  p_code TEXT,
  p_order_id UUID,
  p_customer_id UUID DEFAULT NULL,
  p_discount_applied NUMERIC DEFAULT 0
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_coupon public.coupons%ROWTYPE;
  v_order public.orders%ROWTYPE;
  v_inserted INTEGER := 0;
  v_customer_uses INTEGER := 0;
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION 'Unauthorized: coupon usage updates require service_role.';
  END IF;
  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id;
  IF NOT FOUND OR v_order.payment_status <> 'PAID' THEN
    RAISE EXCEPTION 'Coupon usage is recorded only for a PAID order.';
  END IF;
  IF p_customer_id IS NOT NULL AND p_customer_id <> v_order.customer_id THEN
    RAISE EXCEPTION 'Coupon customer does not match the paid order.';
  END IF;
  IF upper(coalesce(v_order.coupon_code, '')) <> upper(btrim(p_code)) THEN
    RAISE EXCEPTION 'Coupon does not match the paid order.';
  END IF;
  SELECT * INTO v_coupon FROM public.coupons WHERE code = upper(btrim(p_code)) FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Coupon not found.'; END IF;

  IF EXISTS (
    SELECT 1 FROM public.order_coupon_redemptions
    WHERE order_id = p_order_id AND coupon_id = v_coupon.id
  ) THEN
    UPDATE public.coupon_usage_reservations
    SET status = 'REDEEMED', updated_at = now()
    WHERE coupon_id = v_coupon.id AND checkout_session_id = v_order.checkout_session_uuid;
    RETURN;
  END IF;

  IF v_coupon.usage_limit IS NOT NULL AND v_coupon.used_count >= v_coupon.usage_limit THEN
    RAISE EXCEPTION 'Coupon global usage limit reached for this paid order.';
  END IF;

  SELECT count(*)::INTEGER INTO v_customer_uses
  FROM public.order_coupon_redemptions r
  JOIN public.orders o ON o.id = r.order_id
  WHERE r.coupon_id = v_coupon.id AND o.customer_id = v_order.customer_id
    AND o.payment_status = 'PAID';
  IF v_coupon.per_customer_limit IS NOT NULL AND v_customer_uses >= v_coupon.per_customer_limit THEN
    RAISE EXCEPTION 'Customer coupon usage limit reached for this paid order.';
  END IF;

  INSERT INTO public.order_coupon_redemptions(order_id, coupon_id, customer_id, discount_applied)
  VALUES (p_order_id, v_coupon.id, coalesce(p_customer_id, v_order.customer_id), coalesce(p_discount_applied, 0))
  ON CONFLICT (order_id, coupon_id) DO NOTHING;
  GET DIAGNOSTICS v_inserted = ROW_COUNT;
  IF v_inserted > 0 THEN
    UPDATE public.coupons SET used_count = used_count + 1, updated_at = now()
    WHERE id = v_coupon.id;
  END IF;
  UPDATE public.coupon_usage_reservations
  SET status = 'REDEEMED', updated_at = now()
  WHERE coupon_id = v_coupon.id AND checkout_session_id = v_order.checkout_session_uuid;
END;
$$;

-- Disable the legacy UUID overload; no current caller uses it, and the code-based
-- overload below is the only entry point that enforces the new accounting checks.
REVOKE ALL ON FUNCTION public.increment_coupon_usage(UUID, UUID, UUID, NUMERIC) FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.increment_coupon_usage(TEXT, UUID, UUID, NUMERIC) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.increment_coupon_usage(TEXT, UUID, UUID, NUMERIC) TO service_role;
REVOKE ALL ON FUNCTION public.reserve_coupon_usage(TEXT, UUID, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_coupon_usage(TEXT, UUID, UUID) TO service_role;
REVOKE ALL ON FUNCTION public.release_coupon_usage_reservation(TEXT, UUID, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.release_coupon_usage_reservation(TEXT, UUID, UUID) TO service_role;

NOTIFY pgrst, 'reload schema';
