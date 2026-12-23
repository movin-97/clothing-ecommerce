# SVG Logo Security Validation Report — Elavin Fashion Hub

**Date:** 2026-12-23
**Supabase Project:** `ecommerce-store` (`oiagnrfirvhvvjzlnvbo`, `production`)

## 1. Threat Controls Verified
- **Direct Client Upload Blocked:** `storage_product_media_insert_staff` and `storage_product_media_update_staff` enforce `lower(name) NOT LIKE '%.svg'`. Raw unsanitized SVGs cannot bypass the Edge Function.
- **Privileged Authorization:** `upload-brand-logo` enforces `verify_jwt: true` + active `public.staff_roles` lookup requiring `SuperAdmin` or `STORE_SETTINGS_EDIT`.
- **Strict XML Allowlist Sanitizer (`svg-sanitizer.ts`):**
  - Parses real XML tokens & AST; re-serializes clean output with escaped attributes.
  - Preserves legitimate paths, shapes, fills, strokes, gradients, clipPaths, masks, opacity, viewBox, and transparent backgrounds.
  - Tested and confirmed **rejects**: `<script>`, `onload`/`onclick` event handlers, `<foreignObject>`, `href`/`xlink:href`, external `url(https://...)`, `javascript:`/`vbscript:`/`data:` schemes, CSS `@import`/`expression`, `<!DOCTYPE>`/`<!ENTITY>` (XXE), `<style>`, malformed/unclosed XML, non-`<svg>` root, and oversized (`> 2 MB`) SVGs.
  - Confirmed **accepts**: official Brand Kit `public/brand/header-horizontal-light-transparent.svg`.
- **No `dangerouslySetInnerHTML`:** Logos render exclusively as image resources (`<img>` / `<Image unoptimized>`).
- **Raster Magic-Byte Verification:** PNG, JPEG/JPG, and WebP bytes are validated server-side before storage.
- **Product Galleries Unchanged:** `src/lib/supabase/storage.ts` and `product-media` bucket remain completely SVG-free.

## 2. Live Test & Probe Results
- `node --test supabase/functions/_shared/*.test.mjs`: **91/91 PASS**
- Migration `20261223000001_brand_assets_svg_logo_support.sql`: **APPLIED** to `oiagnrfirvhvvjzlnvbo`
- Edge Function `upload-brand-logo`: **DEPLOYED & ACTIVE** on `oiagnrfirvhvvjzlnvbo`
