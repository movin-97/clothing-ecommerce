-- ==============================================================================
-- ATELIER WOMEN — SUPABASE STORAGE BUCKETS & ROW LEVEL SECURITY POLICIES
-- Migration: 20261118000003_storage_buckets_and_policies.sql
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. STORAGE BUCKET DEFINITIONS (storage.buckets)
-- ------------------------------------------------------------------------------

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  (
    'product-media',
    'product-media',
    true,
    10485760, -- 10 MB (10 * 1024 * 1024 bytes)
    ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif']::text[]
  ),
  (
    'brand-assets',
    'brand-assets',
    true,
    5242880,  -- 5 MB (5 * 1024 * 1024 bytes)
    ARRAY['image/svg+xml', 'image/png', 'image/webp']::text[]
  ),
  (
    'user-uploads',
    'user-uploads',
    false,
    8388608,  -- 8 MB (8 * 1024 * 1024 bytes)
    ARRAY['image/jpeg', 'image/png', 'image/webp']::text[]
  ),
  (
    'system-exports',
    'system-exports',
    false,
    26214400, -- 25 MB (25 * 1024 * 1024 bytes)
    ARRAY['application/pdf', 'text/csv', 'application/json']::text[]
  )
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- ------------------------------------------------------------------------------
-- 2. STORAGE ROW LEVEL SECURITY (RLS) POLICIES (storage.objects)
-- ------------------------------------------------------------------------------

-- ------------------------------------------------------------------------------
-- 2.1 PUBLIC BUCKETS: product-media & brand-assets
-- ------------------------------------------------------------------------------

-- Anyone (public/anonymous/authenticated) can view public catalog & brand assets
DROP POLICY IF EXISTS "storage_public_media_select" ON storage.objects;
DROP POLICY IF EXISTS "Public media is viewable by everyone" ON storage.objects;
CREATE POLICY "storage_public_media_select"
  ON storage.objects
  FOR SELECT
  TO public
  USING (bucket_id IN ('product-media', 'brand-assets'));

-- Only ProductManager or SuperAdmin can insert product and brand media
DROP POLICY IF EXISTS "storage_product_media_insert_staff" ON storage.objects;
DROP POLICY IF EXISTS "Staff can insert product and brand media" ON storage.objects;
CREATE POLICY "storage_product_media_insert_staff"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id IN ('product-media', 'brand-assets')
    AND (public.has_role('ProductManager') OR public.is_super_admin())
  );

-- Only ProductManager or SuperAdmin can update product and brand media
-- Both USING and WITH CHECK enforce bucket isolation to prevent moving objects
DROP POLICY IF EXISTS "storage_product_media_update_staff" ON storage.objects;
DROP POLICY IF EXISTS "Staff can update product and brand media" ON storage.objects;
CREATE POLICY "storage_product_media_update_staff"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id IN ('product-media', 'brand-assets')
    AND (public.has_role('ProductManager') OR public.is_super_admin())
  )
  WITH CHECK (
    bucket_id IN ('product-media', 'brand-assets')
    AND (public.has_role('ProductManager') OR public.is_super_admin())
  );

-- Only ProductManager or SuperAdmin can delete product and brand media
DROP POLICY IF EXISTS "storage_product_media_delete_staff" ON storage.objects;
DROP POLICY IF EXISTS "Staff can delete product and brand media" ON storage.objects;
CREATE POLICY "storage_product_media_delete_staff"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id IN ('product-media', 'brand-assets')
    AND (public.has_role('ProductManager') OR public.is_super_admin())
  );

-- ------------------------------------------------------------------------------
-- 2.2 PRIVATE BUCKET: user-uploads (Customer Return Proof & Reviews)
-- ------------------------------------------------------------------------------

-- Customers can view only their own uploaded files in their isolated UUID folder
DROP POLICY IF EXISTS "storage_user_uploads_select_own" ON storage.objects;
DROP POLICY IF EXISTS "Customers can view own uploads" ON storage.objects;
CREATE POLICY "storage_user_uploads_select_own"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'user-uploads'
    AND (storage.foldername(name))[1] = (auth.uid())::text
  );

-- Customers can upload files strictly into their own UUID folder.
-- Notice: NO UPDATE policy is granted to customers, preventing silent overwriting of evidence.
DROP POLICY IF EXISTS "storage_user_uploads_insert_own" ON storage.objects;
DROP POLICY IF EXISTS "Customers can insert own uploads" ON storage.objects;
CREATE POLICY "storage_user_uploads_insert_own"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'user-uploads'
    AND (storage.foldername(name))[1] = (auth.uid())::text
  );

-- Evidence Protection: Customer DELETE is deliberately PROHIBITED.
-- Once return defect evidence or review photos are submitted, customers cannot delete them
-- during active dispute or inspection workflows. Only staff can remove invalid/spam files.
DROP POLICY IF EXISTS "Customers can delete own uploads" ON storage.objects;

-- Staff can inspect all customer return photos and review evidence
DROP POLICY IF EXISTS "storage_user_uploads_select_staff" ON storage.objects;
DROP POLICY IF EXISTS "Staff can inspect customer uploads" ON storage.objects;
CREATE POLICY "storage_user_uploads_select_staff"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'user-uploads'
    AND public.is_staff()
  );

-- Staff can delete invalid, malicious, or expired customer upload files
DROP POLICY IF EXISTS "storage_user_uploads_delete_staff" ON storage.objects;
CREATE POLICY "storage_user_uploads_delete_staff"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'user-uploads'
    AND public.is_staff()
  );

-- ------------------------------------------------------------------------------
-- 2.3 PRIVATE BUCKET: system-exports (GST Invoices, Manifests & Audit Logs)
-- ------------------------------------------------------------------------------

-- Staff can view/download generated compliance invoices, shipping manifests, and audit reports
DROP POLICY IF EXISTS "storage_system_exports_select_staff" ON storage.objects;
DROP POLICY IF EXISTS "Staff can view system exports" ON storage.objects;
CREATE POLICY "storage_system_exports_select_staff"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'system-exports'
    AND public.is_staff()
  );

-- Server-Side Generation Only: Client-side INSERT is deliberately PROHIBITED.
-- All GST invoices, packing manifests, and audit exports are authored exclusively by
-- trusted server-side Edge Functions / Server Admin Client using the Supabase Service Role key
-- (which safely bypasses RLS). This prevents untrusted browser clients from forging tax records.
DROP POLICY IF EXISTS "Staff can insert system exports" ON storage.objects;

-- SuperAdmins can delete/prune historical or expired system exports (Least Privilege)
-- Notice: NO UPDATE policy is granted to any role, guaranteeing audit immutability for invoices.
DROP POLICY IF EXISTS "storage_system_exports_delete_admin" ON storage.objects;
DROP POLICY IF EXISTS "SuperAdmins can delete system exports" ON storage.objects;
CREATE POLICY "storage_system_exports_delete_admin"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'system-exports'
    AND public.is_super_admin()
  );
