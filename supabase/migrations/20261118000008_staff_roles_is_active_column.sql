-- ==============================================================================
-- ATELIER WOMEN — Migration 000008: Staff Roles is_active Column & Index
-- Ensures public.staff_roles possesses the is_active column with default TRUE.
-- Resolves admin login authorization failure caused by missing is_active column.
-- ==============================================================================

ALTER TABLE public.staff_roles
    ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;

CREATE INDEX IF NOT EXISTS idx_staff_roles_active ON public.staff_roles(user_id, is_active);
