-- ==============================================================================
-- ELAVIN FASHION HUB — Expand Shipping Label QR Token Issuance Eligibility
-- Local forward-only migration (do not push until explicitly approved).
-- Allows staff to print/reprint labels for CONFIRMED through DELIVERED orders.
-- Cancelled and unconfirmed orders remain blocked.
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.issue_shipping_label_token(p_order_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
    v_uid       UUID := auth.uid();
    v_status    TEXT;
    v_raw_token TEXT;
    v_hash      TEXT;
    v_expires   TIMESTAMPTZ := timezone('utc', now()) + interval '90 days';
BEGIN
    IF v_uid IS NULL OR NOT public.is_staff(v_uid) THEN
        RAISE EXCEPTION 'Unauthorized: staff access required.'
            USING ERRCODE = 'insufficient_privilege';
    END IF;

    IF NOT (
        public.is_super_admin(v_uid)
        OR public.has_permission('ORDER_DISPATCH', v_uid)
        OR public.has_permission('ORDER_VIEW', v_uid)
    ) THEN
        RAISE EXCEPTION 'Forbidden: insufficient permission to issue shipping label tokens.'
            USING ERRCODE = 'insufficient_privilege';
    END IF;

    SELECT order_status INTO v_status
    FROM public.orders
    WHERE id = p_order_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Order not found.' USING ERRCODE = 'no_data_found';
    END IF;

    IF v_status NOT IN ('CONFIRMED', 'PROCESSING', 'PACKED', 'SHIPPED', 'OUT_FOR_DELIVERY', 'DELIVERED') THEN
        RAISE EXCEPTION 'Shipping label is only available for CONFIRMED through DELIVERED orders (current: %).', v_status
            USING ERRCODE = 'check_violation';
    END IF;

    v_raw_token := encode(gen_random_bytes(32), 'hex');
    v_hash := encode(digest(v_raw_token, 'sha256'), 'hex');

    INSERT INTO public.shipping_label_tokens (order_id, token_hash, expires_at, created_by)
    VALUES (p_order_id, v_hash, v_expires, v_uid);

    RETURN jsonb_build_object(
        'token', v_raw_token,
        'expiresAt', v_expires
    );
END;
$$;

REVOKE ALL ON FUNCTION public.issue_shipping_label_token(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.issue_shipping_label_token(UUID) TO authenticated, service_role;
