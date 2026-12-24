-- ==============================================================================
-- ELAVIN FASHION HUB — Custom Staff Roles & Granular Page Permissions
-- Backward-compatible extension to public.staff_roles.
-- Preserves all 9 built-in system roles, legacy values, and SuperAdmin authority.
-- ==============================================================================

-- 1. Create custom_roles table
CREATE TABLE IF NOT EXISTS public.custom_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  role_key TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  permissions TEXT[] NOT NULL DEFAULT '{}'::TEXT[],
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT custom_roles_name_length_chk CHECK (char_length(btrim(name)) BETWEEN 2 AND 60),
  CONSTRAINT custom_roles_key_format_chk CHECK (role_key ~ '^[A-Z][A-Z0-9_]{1,49}$'),
  CONSTRAINT custom_roles_reserved_name_chk CHECK (
    lower(btrim(name)) NOT IN (
      'superadmin', 'super admin', 'super administrator',
      'productmanager', 'product manager',
      'inventorymanager', 'inventory manager',
      'ordermanager', 'order manager',
      'financemanager', 'finance manager',
      'marketingmanager', 'marketing manager',
      'procurementmanager', 'procurement manager',
      'customersupport', 'customer support',
      'analyst', 'admin', 'manager', 'staff'
    )
  ),
  CONSTRAINT custom_roles_reserved_key_chk CHECK (
    upper(btrim(role_key)) NOT IN (
      'SUPERADMIN', 'SUPER_ADMIN',
      'PRODUCTMANAGER', 'PRODUCT_MANAGER',
      'INVENTORYMANAGER', 'INVENTORY_MANAGER',
      'ORDERMANAGER', 'ORDER_MANAGER',
      'FINANCEMANAGER', 'FINANCE_MANAGER',
      'MARKETINGMANAGER', 'MARKETING_MANAGER',
      'PROCUREMENTMANAGER', 'PROCUREMENT_MANAGER',
      'CUSTOMERSUPPORT', 'CUSTOMER_SUPPORT',
      'ANALYST', 'ADMIN', 'MANAGER', 'STAFF'
    )
  ),
  CONSTRAINT custom_roles_no_protected_perms_chk CHECK (
    NOT (permissions && ARRAY['ROLE_MANAGE', 'STAFF_UPDATE_ROLE']::TEXT[])
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_custom_roles_name_ci
  ON public.custom_roles (lower(btrim(name)));

CREATE UNIQUE INDEX IF NOT EXISTS idx_custom_roles_key_ci
  ON public.custom_roles (lower(btrim(role_key)));

CREATE INDEX IF NOT EXISTS idx_custom_roles_is_active
  ON public.custom_roles (is_active);

-- 2. updated_at trigger
CREATE OR REPLACE FUNCTION public.touch_custom_roles_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_custom_roles_updated_at ON public.custom_roles;
CREATE TRIGGER trg_custom_roles_updated_at
  BEFORE UPDATE ON public.custom_roles
  FOR EACH ROW
  EXECUTE FUNCTION public.touch_custom_roles_updated_at();

-- 3. Strict Default-Deny Row Level Security on public.custom_roles
ALTER TABLE public.custom_roles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "custom_roles_select_staff" ON public.custom_roles;
CREATE POLICY "custom_roles_select_staff"
  ON public.custom_roles FOR SELECT
  TO authenticated
  USING (public.is_staff(auth.uid()));

DROP POLICY IF EXISTS "custom_roles_insert_super_admin" ON public.custom_roles;
CREATE POLICY "custom_roles_insert_super_admin"
  ON public.custom_roles FOR INSERT
  TO authenticated
  WITH CHECK (public.is_super_admin(auth.uid()));

DROP POLICY IF EXISTS "custom_roles_update_super_admin" ON public.custom_roles;
CREATE POLICY "custom_roles_update_super_admin"
  ON public.custom_roles FOR UPDATE
  TO authenticated
  USING (public.is_super_admin(auth.uid()))
  WITH CHECK (public.is_super_admin(auth.uid()));

DROP POLICY IF EXISTS "custom_roles_delete_super_admin" ON public.custom_roles;
CREATE POLICY "custom_roles_delete_super_admin"
  ON public.custom_roles FOR DELETE
  TO authenticated
  USING (public.is_super_admin(auth.uid()));

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.custom_roles TO authenticated;
GRANT ALL ON TABLE public.custom_roles TO service_role;

-- 4. Add nullable custom_role_id FK to public.staff_roles (ON DELETE RESTRICT prevents orphan assignments)
ALTER TABLE public.staff_roles
  ADD COLUMN IF NOT EXISTS custom_role_id UUID REFERENCES public.custom_roles(id) ON DELETE RESTRICT;

CREATE INDEX IF NOT EXISTS idx_staff_roles_custom_role_id
  ON public.staff_roles (custom_role_id)
  WHERE custom_role_id IS NOT NULL;

-- 5. Update public.has_permission to resolve custom_roles live when custom_role_id IS NOT NULL
CREATE OR REPLACE FUNCTION public.has_permission(required_permission TEXT, user_uid UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT CASE
    WHEN user_uid IS NULL OR required_permission IS NULL THEN FALSE
    WHEN auth.role() <> 'service_role' AND user_uid IS DISTINCT FROM auth.uid() THEN FALSE
    ELSE EXISTS (
      SELECT 1
      FROM public.staff_roles sr
      LEFT JOIN public.custom_roles cr ON cr.id = sr.custom_role_id
      WHERE sr.user_id = user_uid
        AND sr.is_active = TRUE
        AND (
          sr.role = 'SuperAdmin'
          OR (
            sr.custom_role_id IS NOT NULL
            AND cr.is_active = TRUE
            AND required_permission NOT IN ('ROLE_MANAGE', 'STAFF_UPDATE_ROLE')
            AND required_permission = ANY(cr.permissions)
          )
          OR (
            sr.custom_role_id IS NULL
            AND required_permission = ANY(sr.permissions)
          )
        )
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

GRANT EXECUTE ON FUNCTION public.has_permission(TEXT, UUID) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.has_permission(UUID, TEXT) TO anon, authenticated, service_role;

-- 6. Prevent non-SuperAdmin or malformed custom_role_id tampering
-- (Already enforced by staff_roles_insert/update_super_admin RLS policies.)

NOTIFY pgrst, 'reload schema';
