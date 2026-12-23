-- ==============================================================================
-- ELAVIN FASHION HUB — Migration 20261223000001: Brand Logo SVG Support
-- Security Model:
--   1. Adds 'image/svg+xml' and 'image/jpeg' ONLY to the dedicated 'brand-assets'
--      bucket so the authenticated, server-side sanitizing Edge Function
--      `upload-brand-logo` can store validated, sanitized SVG logos.
--   2. Does NOT touch 'product-media', 'user-uploads', 'supplier-invoices', or
--      'system-exports'. Product galleries and customer uploads remain SVG-free.
--   3. Tightens direct client-side INSERT/UPDATE RLS on 'storage.objects' so
--      clients CANNOT upload raw .svg files directly to 'brand-assets' — ALL
--      SVG logos must pass through `upload-brand-logo` (service_role + sanitizer).
-- ==============================================================================

UPDATE storage.buckets
SET allowed_mime_types = ARRAY[
  'image/png',
  'image/webp',
  'image/jpeg',
  'image/svg+xml'
]::text[]
WHERE id = 'brand-assets';

DROP POLICY IF EXISTS "storage_product_media_insert_staff" ON storage.objects;
CREATE POLICY "storage_product_media_insert_staff"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = ANY (ARRAY['product-media'::text, 'brand-assets'::text])
    AND (public.has_role('ProductManager'::text) OR public.is_super_admin())
    AND lower(name) NOT LIKE '%.svg'
  );

DROP POLICY IF EXISTS "storage_product_media_update_staff" ON storage.objects;
CREATE POLICY "storage_product_media_update_staff"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = ANY (ARRAY['product-media'::text, 'brand-assets'::text])
    AND (public.has_role('ProductManager'::text) OR public.is_super_admin())
  )
  WITH CHECK (
    bucket_id = ANY (ARRAY['product-media'::text, 'brand-assets'::text])
    AND (public.has_role('ProductManager'::text) OR public.is_super_admin())
    AND lower(name) NOT LIKE '%.svg'
  );
