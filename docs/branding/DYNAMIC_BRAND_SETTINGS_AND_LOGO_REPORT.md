# Dynamic Brand Settings & Conditional Logo Report — Elavin Fashion Hub

**Date:** 2026-12-23

## 1. Empty Brand Name Root Cause & Fix
- **Before:**
  - `src/features/store-settings/server.ts` (`asString()`) converted `""` into `DEFAULT_PUBLIC_BUSINESS_SETTINGS.storeName`.
  - `src/features/store-settings/BusinessSettingsContext.tsx` used `initialSettings?.storeName?.trim() || DEFAULT_PUBLIC_BUSINESS_SETTINGS.storeName`.
  - `src/app/admin/settings/general/page.tsx` marked Brand Name and Tagline inputs `required`.
- **After:**
  - Added `asPreservedString()` in [server.ts](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/features/store-settings/server.ts) — falls back **only** when missing/null/non-string; explicitly saved `""` stays `""`.
  - Updated [BusinessSettingsContext.tsx](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/features/store-settings/BusinessSettingsContext.tsx) to preserve `""` for `storeName`, `tagline`, `logoUrl`, `supportEmail`, `supportPhone`, `address`, and `operatingHours`.
  - Removed `required` from Brand Name & Tagline inputs in [general/page.tsx](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/app/admin/settings/general/page.tsx), normalized saved values to trimmed strings, restricted upload `accept` to `image/png,image/webp` (matching `brand-assets` bucket XSS policy), and added a **Remove** logo button.

## 2. Conditional Logo & Name Display (Zero Fake Monograms)
- [Header.tsx](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/components/storefront/layout/Header.tsx) — Omits logo and brand name text cleanly when empty.
- [Footer.tsx](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/components/storefront/layout/Footer.tsx) — Omits logo and brand name cleanly when empty; copyright adapts cleanly.
- [AdminSidebar.tsx](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/components/admin/AdminSidebar.tsx) — Removed hardcoded monogram box; renders live `logoUrl` only when configured.
- [AdminTopbar.tsx](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/components/admin/AdminTopbar.tsx) — Shows `Operations` without fallback brand name when cleared.
- [MaintenanceClientView.tsx](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/app/maintenance/MaintenanceClientView.tsx) — Removed hardcoded monogram and `'Elavin Fashion Hub'` fallback.
