-- Fix SEC-015 regression on public RLS policies (e.g., cms_pages, categories,
-- collections, products, store_settings) that evaluate public.is_staff(auth.uid())
-- as role `anon` (which threw SQLSTATE 42501 after REVOKE EXECUTE FROM anon).
--
-- Security preserved:
--   When called by non-service_role with any UUID other than auth.uid(),
--   each helper returns FALSE immediately (zero arbitrary-UUID enumeration).
--   Calling with NULL (unauthenticated auth.uid()) also returns FALSE cleanly.

CREATE OR REPLACE FUNCTION public.is_staff(user_uid UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT CASE
    WHEN user_uid IS NULL THEN FALSE
    WHEN auth.role() <> 'service_role' AND user_uid IS DISTINCT FROM auth.uid() THEN FALSE
    ELSE EXISTS (
      SELECT 1 FROM public.staff_roles
      WHERE user_id = user_uid
        AND is_active = TRUE
    )
  END;
$$;

CREATE OR REPLACE FUNCTION public.has_role(required_role TEXT, user_uid UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT CASE
    WHEN user_uid IS NULL THEN FALSE
    WHEN auth.role() <> 'service_role' AND user_uid IS DISTINCT FROM auth.uid() THEN FALSE
    ELSE EXISTS (
      SELECT 1 FROM public.staff_roles
      WHERE user_id = user_uid
        AND is_active = TRUE
        AND (role = required_role OR role = 'SuperAdmin')
    )
  END;
$$;

CREATE OR REPLACE FUNCTION public.has_role(user_uid UUID, required_role TEXT)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT public.has_role(required_role, user_uid);
$$;

CREATE OR REPLACE FUNCTION public.is_super_admin(user_uid UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT CASE
    WHEN user_uid IS NULL THEN FALSE
    WHEN auth.role() <> 'service_role' AND user_uid IS DISTINCT FROM auth.uid() THEN FALSE
    ELSE EXISTS (
      SELECT 1 FROM public.staff_roles
      WHERE user_id = user_uid
        AND is_active = TRUE
        AND role = 'SuperAdmin'
    )
  END;
$$;

CREATE OR REPLACE FUNCTION public.has_permission(required_permission TEXT, user_uid UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT CASE
    WHEN user_uid IS NULL THEN FALSE
    WHEN auth.role() <> 'service_role' AND user_uid IS DISTINCT FROM auth.uid() THEN FALSE
    ELSE EXISTS (
      SELECT 1 FROM public.staff_roles
      WHERE user_id = user_uid
        AND is_active = TRUE
        AND (role = 'SuperAdmin' OR required_permission = ANY(permissions))
    )
  END;
$$;

CREATE OR REPLACE FUNCTION public.has_permission(user_uid UUID, required_permission TEXT)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT public.has_permission(required_permission, user_uid);
$$;

GRANT EXECUTE ON FUNCTION public.is_staff(UUID) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.has_role(TEXT, UUID) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.has_role(UUID, TEXT) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_super_admin(UUID) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.has_permission(TEXT, UUID) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.has_permission(UUID, TEXT) TO anon, authenticated, service_role;

NOTIFY pgrst, 'reload schema';
