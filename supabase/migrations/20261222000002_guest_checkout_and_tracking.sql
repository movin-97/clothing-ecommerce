-- ==============================================================================
-- ELAVIN FASHION HUB — Migration 20261222000002: Guest Checkout & Order Tracking
-- Additive, non-destructive migration supporting:
--   1. Guest checkout metadata on checkout_sessions and orders
--   2. Cross-device single-order OTP challenges (keyed HMAC-SHA256 hashes only)
--   3. Short-lived, revocable, single-order tracking/claim grant tokens (hashed)
--   4. Atomic guest-to-registered order claim RPC with immutable audit ledger
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. Extend checkout_sessions and orders with guest contact metadata
-- ------------------------------------------------------------------------------
ALTER TABLE public.checkout_sessions
  ADD COLUMN IF NOT EXISTS is_guest_order BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS guest_contact_email TEXT,
  ADD COLUMN IF NOT EXISTS guest_contact_phone TEXT;

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS is_guest_order BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS guest_contact_email TEXT,
  ADD COLUMN IF NOT EXISTS guest_contact_phone TEXT,
  ADD COLUMN IF NOT EXISTS claimed_from_guest_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS claimed_by_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_orders_is_guest ON public.orders(is_guest_order, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_guest_email ON public.orders(guest_contact_email)
  WHERE guest_contact_email IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_orders_guest_phone ON public.orders(guest_contact_phone)
  WHERE guest_contact_phone IS NOT NULL;

-- ------------------------------------------------------------------------------
-- 2. Guest Order Tracking OTP Challenges (Service Role ONLY — No Plaintext OTP)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.guest_order_tracking_otps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  channel TEXT NOT NULL CHECK (channel IN ('email', 'phone')),
  destination_masked TEXT NOT NULL,
  otp_hash TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  max_attempts INTEGER NOT NULL DEFAULT 5 CHECK (max_attempts >= 1 AND max_attempts <= 10),
  expires_at TIMESTAMPTZ NOT NULL,
  consumed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_guest_otps_order_created
  ON public.guest_order_tracking_otps(order_id, created_at DESC);

ALTER TABLE public.guest_order_tracking_otps ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.guest_order_tracking_otps FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.guest_order_tracking_otps TO service_role;

-- ------------------------------------------------------------------------------
-- 3. Guest Order Tracking / Claim Grants (Hashed Opaque Tokens, Single-Order)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.guest_order_tracking_grants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  purpose TEXT NOT NULL CHECK (purpose IN ('TRACK', 'CLAIM')),
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_guest_grants_order
  ON public.guest_order_tracking_grants(order_id, purpose);

ALTER TABLE public.guest_order_tracking_grants ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.guest_order_tracking_grants FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.guest_order_tracking_grants TO service_role;

-- ------------------------------------------------------------------------------
-- 4. Immutable Audit Ledger for Verified Guest-to-Registered Order Claims
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.guest_order_claim_audit (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  previous_customer_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  new_customer_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  grant_id UUID REFERENCES public.guest_order_tracking_grants(id) ON DELETE SET NULL,
  claimed_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_guest_claim_audit_order
  ON public.guest_order_claim_audit(order_id, claimed_at DESC);

ALTER TABLE public.guest_order_claim_audit ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.guest_order_claim_audit FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.guest_order_claim_audit TO authenticated;
GRANT SELECT, INSERT ON TABLE public.guest_order_claim_audit TO service_role;

DROP POLICY IF EXISTS "guest_claim_audit_super_admin_select" ON public.guest_order_claim_audit;
CREATE POLICY "guest_claim_audit_super_admin_select"
  ON public.guest_order_claim_audit
  FOR SELECT
  TO authenticated
  USING (public.is_super_admin(auth.uid()));

-- ------------------------------------------------------------------------------
-- 5. Update claim_checkout_order_creation to persist guest metadata safely
-- ------------------------------------------------------------------------------
-- Note: Existing finalize_checkout_order() continues to work unchanged for
-- registered orders; this helper records guest flags after claim creation.
CREATE OR REPLACE FUNCTION public.set_checkout_session_guest_metadata(
  p_session_id UUID,
  p_is_guest BOOLEAN,
  p_email TEXT DEFAULT NULL,
  p_phone TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION 'Unauthorized: guest metadata update requires service_role.';
  END IF;

  UPDATE public.checkout_sessions
  SET is_guest_order = COALESCE(p_is_guest, FALSE),
      guest_contact_email = NULLIF(LOWER(BTRIM(COALESCE(p_email, ''))), ''),
      guest_contact_phone = NULLIF(BTRIM(COALESCE(p_phone, '')), ''),
      updated_at = timezone('utc'::text, now())
  WHERE id = p_session_id;
END;
$$;

REVOKE ALL ON FUNCTION public.set_checkout_session_guest_metadata(UUID, BOOLEAN, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.set_checkout_session_guest_metadata(UUID, BOOLEAN, TEXT, TEXT) TO service_role;

-- ------------------------------------------------------------------------------
-- 6. Atomic Verified Guest Order Claim RPC (Service Role ONLY)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.claim_guest_order_atomic(
  p_order_id UUID,
  p_target_user_id UUID,
  p_grant_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_grant public.guest_order_tracking_grants%ROWTYPE;
  v_order public.orders%ROWTYPE;
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION 'Unauthorized: claiming guest orders requires service_role.';
  END IF;

  IF p_order_id IS NULL OR p_target_user_id IS NULL OR p_grant_id IS NULL THEN
    RAISE EXCEPTION 'Claim parameters are incomplete.';
  END IF;

  SELECT * INTO v_grant
  FROM public.guest_order_tracking_grants
  WHERE id = p_grant_id
  FOR UPDATE;

  IF NOT FOUND
     OR v_grant.order_id <> p_order_id
     OR v_grant.purpose <> 'CLAIM'
     OR v_grant.revoked_at IS NOT NULL
     OR v_grant.expires_at <= now() THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'Invalid or expired claim authorization.');
  END IF;

  SELECT * INTO v_order
  FROM public.orders
  WHERE id = p_order_id
  FOR UPDATE;

  IF NOT FOUND OR NOT v_order.is_guest_order THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'Order is not eligible for guest claim.');
  END IF;

  IF v_order.claimed_from_guest_at IS NOT NULL THEN
    RETURN jsonb_build_object('success', FALSE, 'error', 'Order has already been claimed.');
  END IF;

  UPDATE public.orders
  SET customer_id = p_target_user_id,
      claimed_from_guest_at = now(),
      claimed_by_user_id = p_target_user_id,
      updated_at = now()
  WHERE id = v_order.id;

  UPDATE public.guest_order_tracking_grants
  SET revoked_at = now()
  WHERE id = v_grant.id;

  INSERT INTO public.guest_order_claim_audit (
    order_id, previous_customer_id, new_customer_id, grant_id
  ) VALUES (
    v_order.id, v_order.customer_id, p_target_user_id, v_grant.id
  );

  RETURN jsonb_build_object('success', TRUE, 'order_id', v_order.id);
END;
$$;

REVOKE ALL ON FUNCTION public.claim_guest_order_atomic(UUID, UUID, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_guest_order_atomic(UUID, UUID, UUID) TO service_role;

-- ------------------------------------------------------------------------------
-- 7. Sync guest metadata from checkout_sessions onto newly finalized orders
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.sync_order_guest_metadata_from_session()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_session RECORD;
BEGIN
  IF NEW.checkout_session_uuid IS NOT NULL THEN
    SELECT is_guest_order, guest_contact_email, guest_contact_phone
    INTO v_session
    FROM public.checkout_sessions
    WHERE id = NEW.checkout_session_uuid;

    IF FOUND AND v_session.is_guest_order THEN
      NEW.is_guest_order := TRUE;
      NEW.guest_contact_email := COALESCE(NEW.guest_contact_email, v_session.guest_contact_email);
      NEW.guest_contact_phone := COALESCE(NEW.guest_contact_phone, v_session.guest_contact_phone);
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_orders_sync_guest_metadata ON public.orders;
CREATE TRIGGER trg_orders_sync_guest_metadata
  BEFORE INSERT ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_order_guest_metadata_from_session();

NOTIFY pgrst, 'reload schema';

-- Rollback Notes (manual, only after confirming no guest orders depend on these):
-- DROP TRIGGER IF EXISTS trg_orders_sync_guest_metadata ON public.orders;
-- DROP FUNCTION IF EXISTS public.sync_order_guest_metadata_from_session();
-- DROP FUNCTION IF EXISTS public.claim_guest_order_atomic(UUID, UUID, UUID);
-- DROP FUNCTION IF EXISTS public.set_checkout_session_guest_metadata(UUID, BOOLEAN, TEXT, TEXT);
-- DROP TABLE IF EXISTS public.guest_order_claim_audit;
-- DROP TABLE IF EXISTS public.guest_order_tracking_grants;
-- DROP TABLE IF EXISTS public.guest_order_tracking_otps;
-- ALTER TABLE public.orders DROP COLUMN IF EXISTS claimed_by_user_id,
--   DROP COLUMN IF EXISTS claimed_from_guest_at,
--   DROP COLUMN IF EXISTS guest_contact_phone,
--   DROP COLUMN IF EXISTS guest_contact_email,
--   DROP COLUMN IF EXISTS is_guest_order;
-- ALTER TABLE public.checkout_sessions DROP COLUMN IF EXISTS guest_contact_phone,
--   DROP COLUMN IF EXISTS guest_contact_email,
--   DROP COLUMN IF EXISTS is_guest_order;
