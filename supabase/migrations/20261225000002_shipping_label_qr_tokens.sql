-- ==============================================================================
-- ELAVIN FASHION HUB — Secure Opaque Shipping Label QR Tracking Tokens
-- Local forward-only migration (do not push until explicitly approved).
-- Stores ONLY SHA-256 token hashes; never embeds raw phone/UUID in QR URLs.
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.shipping_label_tokens (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id    UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
    token_hash  TEXT NOT NULL UNIQUE,
    expires_at  TIMESTAMPTZ NOT NULL DEFAULT (timezone('utc', now()) + interval '90 days'),
    revoked_at  TIMESTAMPTZ,
    created_by  UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS shipping_label_tokens_order_idx
    ON public.shipping_label_tokens (order_id, created_at DESC);

ALTER TABLE public.shipping_label_tokens ENABLE ROW LEVEL SECURITY;

-- Default-deny: no direct client reads/writes; all access via SECURITY DEFINER RPCs
REVOKE ALL ON public.shipping_label_tokens FROM PUBLIC, anon, authenticated;

-- Issue a new unguessable 32-byte opaque token for PACKED or SHIPPED orders only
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

    IF v_status NOT IN ('PACKED', 'SHIPPED') THEN
        RAISE EXCEPTION 'Shipping label is only available for PACKED or SHIPPED orders (current: %).', v_status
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

-- Resolve an opaque QR token strictly to order reference + phone for autofill.
-- Never exposes internal database UUIDs, admin routes, or payment details.
CREATE OR REPLACE FUNCTION public.resolve_shipping_label_token(p_token TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
    v_clean TEXT := BTRIM(COALESCE(p_token, ''));
    v_hash  TEXT;
    v_row   RECORD;
    v_ref   TEXT;
    v_phone TEXT;
BEGIN
    IF char_length(v_clean) < 32 THEN
        RETURN jsonb_build_object('valid', FALSE, 'error', 'Invalid tracking token.');
    END IF;

    v_hash := encode(digest(v_clean, 'sha256'), 'hex');

    SELECT t.order_id, t.expires_at, t.revoked_at, o.delivery_address
      INTO v_row
    FROM public.shipping_label_tokens t
    JOIN public.orders o ON o.id = t.order_id
    WHERE t.token_hash = v_hash;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('valid', FALSE, 'error', 'Tracking link not found.');
    END IF;

    IF v_row.revoked_at IS NOT NULL THEN
        RETURN jsonb_build_object('valid', FALSE, 'error', 'Tracking link has been revoked.');
    END IF;

    IF v_row.expires_at <= timezone('utc', now()) THEN
        RETURN jsonb_build_object('valid', FALSE, 'error', 'Tracking link has expired.');
    END IF;

    v_ref := 'ORD-' || UPPER(LEFT(v_row.order_id::TEXT, 8));
    v_phone := COALESCE(
        NULLIF(BTRIM(v_row.delivery_address->>'phone'), ''),
        NULLIF(BTRIM(v_row.delivery_address->>'mobile'), ''),
        ''
    );

    RETURN jsonb_build_object(
        'valid', TRUE,
        'orderReference', v_ref,
        'phone', v_phone
    );
END;
$$;

GRANT EXECUTE ON FUNCTION public.resolve_shipping_label_token(TEXT) TO anon, authenticated, service_role;
