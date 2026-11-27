# Supabase Storage Architecture & Media Infrastructure

> **Platform**: ATELIER Women — Enterprise Own-Brand Luxury Fashion E-Commerce  
> **Status**: Production Reference Architecture  
> **Infrastructure Layer**: Supabase Storage with Global Cloudflare CDN  

---

## 1. Storage Buckets Inventory

The ATELIER Women media architecture defines four dedicated storage buckets strictly isolated by privacy level, MIME type constraints, and security policies:

| Bucket Name | Privacy Level | Max File Size | Permitted MIME Types | Primary Use Case |
| :--- | :--- | :--- | :--- | :--- |
| **`product-media`** | Public | 10 MB | `image/jpeg`, `image/png`, `image/webp`, `image/avif` | Garment catalog photography, lookbook editorial slides, campaign banners. |
| **`brand-assets`** | Public | 5 MB | `image/svg+xml`, `image/png`, `image/webp` | ATELIER logos, monograms, packaging graphics, editorial badges. |
| **`user-uploads`** | Authenticated | 8 MB | `image/jpeg`, `image/png`, `image/webp` | Customer review imagery, return defect verification photos. |
| **`system-exports`**| Private | 25 MB | `application/pdf`, `text/csv`, `application/json` | GST B2C compliance invoices, warehouse shipping manifests, audit logs. |

---

## 2. Storage Row Level Security (RLS) Policies

Supabase stores bucket object metadata in the `storage.objects` table. The following declarative RLS policies enforce access control:

```sql
-- 1. Public buckets read access (Anonymous + Authenticated)
CREATE POLICY "Public media is accessible to all"
  ON storage.objects
  FOR SELECT
  USING (bucket_id IN ('product-media', 'brand-assets'));

-- 2. Staff management of product and brand media
CREATE POLICY "Staff can manage product media"
  ON storage.objects
  FOR ALL
  TO authenticated
  USING (
    bucket_id IN ('product-media', 'brand-assets')
    AND public.is_staff(auth.uid())
  )
  WITH CHECK (
    bucket_id IN ('product-media', 'brand-assets')
    AND public.is_staff(auth.uid())
  );

-- 3. Customer uploads (owned by user)
CREATE POLICY "Customers can view their own uploads"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'user-uploads'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "Customers can upload return proof and review photos"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'user-uploads'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

-- 4. Staff access to user uploads and system exports
CREATE POLICY "Staff can inspect user uploads"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id IN ('user-uploads', 'system-exports')
    AND public.is_staff(auth.uid())
  );
```

---

## 3. CDN Caching, Image Transformations & Next.js Integration

### 3.1 Edge Cache Headers
Public assets in `product-media` and `brand-assets` are immutable once uploaded (using versioned or content-hashed filenames):
- `Cache-Control: public, max-age=31536000, immutable`
- CDN Edge Time-To-Live: 1 Year (31,536,000 seconds)

### 3.2 Next.js Image Optimization Configuration
In `next.config.ts`, the Supabase project domain is configured under `images.remotePatterns`:

```ts
// next.config.ts
const nextConfig: NextConfig = {
  images: {
    formats: ['image/avif', 'image/webp'],
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**.supabase.co',
        pathname: '/storage/v1/object/public/**',
      },
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
    ],
  },
};
```

---

## 4. Free Plan Storage Quota Guard

Under the Supabase Free Tier:
- **Total Storage Allowance**: 1.0 GB across all buckets.
- **Bandwidth Allowance**: 2.0 GB / month.

### Optimization Directives:
1. All product photography must be compressed to high-efficiency WebP/AVIF formats prior to upload (target: 150KB - 350KB per 1200px portrait).
2. Unsplash high-resolution photography is utilized for fallback and initial mock catalog presentation, conserving Supabase storage bytes.
3. System exports (PDFs, CSVs) are automatically expired after 30 days via database cleanup triggers.
