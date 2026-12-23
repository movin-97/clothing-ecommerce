# SVG Brand Logo Upload Implementation Report — Elavin Fashion Hub

**Date:** 2026-12-23
**Supabase Project:** `ecommerce-store` (`oiagnrfirvhvvjzlnvbo`, `production`)

## 1. Architecture Summary
SVG brand logo uploads are strictly scoped to **Admin → General Settings → General Store Settings → Brand Logo Upload** and routed exclusively through a privileged, sanitizing Supabase Edge Function (`upload-brand-logo`). Product galleries (`product-media`), customer uploads (`user-uploads`), and all other buckets remain SVG-free.

## 2. Files Created / Updated
- **Backend (DEPLOYED to `oiagnrfirvhvvjzlnvbo`):**
  - [20261223000001_brand_assets_svg_logo_support.sql](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/supabase/migrations/20261223000001_brand_assets_svg_logo_support.sql) — Allows `image/svg+xml` and `image/jpeg` on `brand-assets` ONLY, while adding `lower(name) NOT LIKE '%.svg'` to direct client Storage `INSERT`/`UPDATE` policies.
  - [svg-sanitizer.ts](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/supabase/functions/_shared/svg-sanitizer.ts) — Strict XML tokenizer/AST allowlist validator & re-serializer (zero regex-replacement hacks; zero external dependencies).
  - [upload-brand-logo/index.ts](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/supabase/functions/upload-brand-logo/index.ts) — Authenticated Edge Function (`verify_jwt: true`, requires `SuperAdmin` or `STORE_SETTINGS_EDIT`), sanitizes SVGs (`<= 2 MB`), verifies magic bytes for PNG/JPEG/WebP (`<= 5 MB`), stores with `image/svg+xml` and `cacheControl: '3600'`.
- **Frontend (Manual Netlify deploy required):**
  - [src/app/admin/settings/general/page.tsx](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/app/admin/settings/general/page.tsx) — Accepts SVG/PNG/JPG/JPEG/WebP, invokes `upload-brand-logo`, displays transparent logo on a neutral checkerboard preview box with `object-contain` and zero cropping, preserves Remove button.
  - [Header.tsx](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/components/storefront/layout/Header.tsx) & [Footer.tsx](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/components/storefront/layout/Footer.tsx) — Pass `unoptimized` on `.svg` logo URLs so Next.js renders sanitized SVGs crisply.
  - [svg-logo-upload.test.mjs](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/supabase/functions/_shared/svg-logo-upload.test.mjs) — Automated test suite (all pass; **91/91** total suite pass).

## 3. Manual Frontend Deployment
Publish the updated build containing `general/page.tsx`, `Header.tsx`, and `Footer.tsx` to Netlify (`https://elavinfashionhub.elavintechsolution.in`).
