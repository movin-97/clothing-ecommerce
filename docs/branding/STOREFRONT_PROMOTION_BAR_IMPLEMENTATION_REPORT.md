# Storefront Promotion / Announcement Bar — Implementation Report

**Project:** Elavin Fashion Hub (`oiagnrfirvhvvjzlnvbo`)  
**Date:** 2026-12-24  
**Scope:** Admin-controlled storefront promotion announcement bar stored in existing `public.store_settings` (`key = 'general'`). No new database table or migration required.

---

## 1. Summary of Changes

| File | Change |
| :--- | :--- |
| `src/lib/storefront/promo-bar.ts` | New shared validation & normalization helpers (`sanitizePromoBarUrl`, `isValidHexColor`, `normalizePromoBarSettings`, `isExternalPromoUrl`). |
| `src/features/store-settings/types.ts` | Extended `PublicBusinessSettings` with `promoBarEnabled`, `promoBarMessage`, `promoBarCtaLabel`, `promoBarCtaUrl`, `promoBarBgColor`, `promoBarTextColor`. Defaults: `promoBarEnabled: false`, `promoBarMessage: ''`, colors `#141413` / `#FBFBF9`. |
| `src/features/store-settings/server.ts` | Reads and normalizes promo bar settings via `normalizePromoBarSettings(general)`. |
| `src/features/store-settings/BusinessSettingsContext.tsx` | Normalizes and exposes promo bar fields to all storefront Client Components. |
| `src/components/storefront/layout/AnnouncementBar.tsx` | Replaced hardcoded text (`Free Shipping on Orders ₹1,500 and Above`) with live `useBusinessSettings()` values. Hidden (`return null`) when disabled or message is empty. Supports dismiss per unique announcement signature, safe internal (`<Link>`) and external (`rel="noopener noreferrer"`) CTAs, and responsive wrapping. |
| `src/features/admin/services/admin-settings-service.ts` | Extended `GeneralSettings` & `DEFAULT_GENERAL_SETTINGS`. Enforces URL & HEX validation in `updateStoreSettings('general', ...)` before persisting. |
| `src/app/admin/settings/general/page.tsx` | Added **Storefront Promotion / Announcement Bar** section with enable/disable toggle, message (240-char max), optional action label (40-char max), optional safe URL, HEX + native color pickers, and live storefront preview. |

## 2. Security Controls

- **Zero hardcoded promotional copy:** Hidden automatically when `promoBarEnabled !== true` or `promoBarMessage` is empty.
- **URL validation:** `sanitizePromoBarUrl()` allows only internal relative paths starting with `/` (blocking `//` and `\`) or explicit `http://` / `https://` URLs. Rejects `javascript:`, `data:`, `vbscript:`, control characters, and malformed URLs on both client save and storefront render.
- **Color validation:** `isValidHexColor()` accepts only `#RGB` or `#RRGGBB`, falling back to `#141413` / `#FBFBF9`.
- **Audit logging:** Existing `updateStoreSettings('general', ...)` records `STORE_SETTINGS_UPDATE_GENERAL` via the `writeAuditLog` secure RPC.

## 3. Verification Status

- **Automated tests:** Passed (`supabase/functions/_shared/promo-branding-custom-rbac.test.mjs`).
- **Typecheck / Lint:** Passed (`0` errors, `0` warnings).
- **Live storefront browser verification:** Pending manual Netlify frontend deployment by user (frontend deployment is strictly manual).
