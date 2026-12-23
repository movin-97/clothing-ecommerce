# Maintenance Mode Root Cause Report

**Project:** Elavin Fashion Hub / ATELIER Women  
**Supabase Project:** `ecommerce-store` (`oiagnrfirvhvvjzlnvbo`)  
**Date:** 2026-12-23

---

## Exact Root Cause

1. The Admin toggle under `/admin/settings/general` persisted `maintenanceMode: boolean` correctly into `public.store_settings` (`key = 'general'`).
2. `getPublicBusinessSettings()` read `maintenanceMode` from Supabase.
3. **Nothing enforced `maintenanceMode`.** Neither `src/proxy.ts` nor `src/app/(store)/layout.tsx` checked it, and no `/maintenance` route existed.
4. `create-razorpay-order` also did not check `maintenanceMode`, so new checkouts were never blocked.
