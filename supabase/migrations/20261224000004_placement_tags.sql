-- ==============================================================================
-- ELAVIN FASHION HUB — Dynamic Product Placement Tags
-- Forward-only migration: adds public.placement_tags with strict RLS
-- Zero seed rows (admins create tags dynamically from Product Create/Edit).
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.placement_tags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(btrim(name)) > 0),
  slug text NOT NULL CHECK (char_length(btrim(slug)) > 0),
  description text,
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Prevent duplicate tags due to casing differences
CREATE UNIQUE INDEX IF NOT EXISTS placement_tags_name_lower_uidx
  ON public.placement_tags (LOWER(btrim(name)));

CREATE UNIQUE INDEX IF NOT EXISTS placement_tags_slug_lower_uidx
  ON public.placement_tags (LOWER(btrim(slug)));

CREATE INDEX IF NOT EXISTS placement_tags_active_idx
  ON public.placement_tags (is_active, name);

-- Keep updated_at current
CREATE OR REPLACE FUNCTION public.touch_placement_tags_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_placement_tags_updated_at ON public.placement_tags;
CREATE TRIGGER trg_placement_tags_updated_at
  BEFORE UPDATE ON public.placement_tags
  FOR EACH ROW
  EXECUTE FUNCTION public.touch_placement_tags_updated_at();

-- Strict default-deny Row Level Security
ALTER TABLE public.placement_tags ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "placement_tags_public_read_active" ON public.placement_tags;
CREATE POLICY "placement_tags_public_read_active"
  ON public.placement_tags
  FOR SELECT
  USING (is_active = true OR public.is_staff(auth.uid()));

DROP POLICY IF EXISTS "placement_tags_staff_insert" ON public.placement_tags;
CREATE POLICY "placement_tags_staff_insert"
  ON public.placement_tags
  FOR INSERT
  WITH CHECK (
    public.is_staff(auth.uid())
    AND (
      public.is_super_admin(auth.uid())
      OR public.has_permission(auth.uid(), 'PRODUCT_CREATE')
      OR public.has_permission(auth.uid(), 'PRODUCT_EDIT')
    )
  );

DROP POLICY IF EXISTS "placement_tags_staff_update" ON public.placement_tags;
CREATE POLICY "placement_tags_staff_update"
  ON public.placement_tags
  FOR UPDATE
  USING (
    public.is_staff(auth.uid())
    AND (
      public.is_super_admin(auth.uid())
      OR public.has_permission(auth.uid(), 'PRODUCT_EDIT')
    )
  )
  WITH CHECK (
    public.is_staff(auth.uid())
    AND (
      public.is_super_admin(auth.uid())
      OR public.has_permission(auth.uid(), 'PRODUCT_EDIT')
    )
  );

DROP POLICY IF EXISTS "placement_tags_super_admin_delete" ON public.placement_tags;
CREATE POLICY "placement_tags_super_admin_delete"
  ON public.placement_tags
  FOR DELETE
  USING (
    public.is_staff(auth.uid())
    AND public.is_super_admin(auth.uid())
  );

GRANT SELECT ON public.placement_tags TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.placement_tags TO authenticated;
