# Maintenance `Try Again` Backend Fix & Deployment Report — Elavin Fashion Hub

**Date:** 2026-12-23
**Supabase Project:** `ecommerce-store` (`oiagnrfirvhvvjzlnvbo`, `production`)

## 1. Backend Deployment Status
- **No Supabase backend changes or deployments were required.**
- Existing `public.store_settings` row (`key = 'general'`) persists `maintenanceMode: false`.
- Existing RLS policy `store_settings_select_public_keys` permits public `SELECT` on `general`, and PostgREST natively supports `select=maintenanceMode:value->maintenanceMode&key=eq.general` (live-verified `HTTP 200` returning `[{"maintenanceMode":false}]`).
- Existing `OPTIONS` CORS preflight with `apikey,authorization,cache-control,pragma` returns `HTTP 200`.

## 2. Frontend Files Requiring Manual Netlify Deployment
1. [src/app/maintenance/MaintenanceClientView.tsx](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/app/maintenance/MaintenanceClientView.tsx)

The user handles Netlify frontend deployment manually. Do **not** consider the live storefront fix complete until this updated build is published to `https://elavinfashionhub.elavintechsolution.in`.

## 3. Verification Steps After Manual Netlify Deploy
1. Turn Maintenance Mode **ON** in Admin → General Settings.
2. In an incognito tab on `/maintenance`, click **Try Again** → expect `HTTP 200 [{"maintenanceMode":true}]` and `"Our store is still under maintenance. Please check again shortly."`.
3. Turn Maintenance Mode **OFF** in Admin.
4. Return to the incognito tab and click **Try Again** → expect `HTTP 200 [{"maintenanceMode":false}]` and navigation to `/`.
