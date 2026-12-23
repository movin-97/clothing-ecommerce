# Global Price Adjustment Runtime Fix Report

**Project:** Elavin Fashion Hub / ATELIER Women  
**Supabase Project:** `ecommerce-store` (`oiagnrfirvhvvjzlnvbo`)  
**Storefront Domain:** `https://elavinfashionhub.elavintechsolution.in`  
**Date:** 2026-12-22

---

## 1. Database Persistence Verification

Queried remote `public.store_settings` (`key=eq.general`) on `oiagnrfirvhvvjzlnvbo` (no secrets or unrelated settings printed):

```
KEY:general HAS_PCT:True PCT_VALUE:5
```

- **Database persistence was working properly.** Saving `5` persisted `globalPriceAdjustmentPercent: 5` directly inside `public.store_settings.value` for key `'general'`.

## 2. Exact Root Causes Identified & Fixed

Even though `store_settings.general.globalPriceAdjustmentPercent` was `5`, four code paths bypassed or dropped it to `0`:

| Location | Root Cause | Fix Applied |
| :--- | :--- | :--- |
| [homepage-server.ts](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/features/products/services/homepage-server.ts) | Called `mapDbRowToCatalogProduct(row)` without passing `globalAdjPct`, so SSR used the module-level server default (`0`). | Added `getPublicBusinessSettings()` to the existing `Promise.all` and passed `globalAdjPct` into `mapDbRowToCatalogProduct(row, globalAdjPct)`. |
| [product-server-service.ts](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/features/products/services/product-server-service.ts) | SSR PDP fetch called `mapDbRowToCatalogProduct(row)` without passing `globalAdjPct`. | Called `getPublicBusinessSettings()` and passed `globalAdjPct` into `mapDbRowToCatalogProduct(row, globalAdjPct)`. |
| [product-service.ts](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/features/products/services/product-service.ts) | `getActiveGlobalPriceAdjustmentPercent()` relied solely on `getSupabaseBrowserClient()`, which is `null` during SSR / `unstable_cache` calls (`getStorefrontProductPageForRender`, `getRelatedProductsForRender`). | Added server-side cookie-free REST fallback fetching `store_settings?select=value&key=eq.general` with `cache: 'no-store'`. |
| [cart-service.ts](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/features/cart/services/cart-service.ts) | `reconcileCartWithLiveDatabase()` replaced cart item prices directly from raw `products.base_price` without applying global adjustment. | Fetched `getActiveGlobalPriceAdjustmentPercent()` in the same `Promise.all` and applied `applyGlobalPriceAdjustmentToPair()`. |
| [admin/products/page.tsx](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/app/admin/products/page.tsx) | Admin Product Catalog displayed raw `basePrice` without showing the effective adjusted storefront price. | Reads `useBusinessSettings().globalPriceAdjustmentPercent`, displays **effective storefront price** prominently and **original `Base: ₹...`** beneath when non-zero. Edit form (`/admin/products/[productId]/edit`) remains bound to original DB `basePrice` to prevent compounding. |

## 3. Server-Side Checkout & Razorpay

- `create-razorpay-order` was already deployed and ACTIVE on `oiagnrfirvhvvjzlnvbo` reading `store_settings` `'general'` and applying the identical integer-paise non-compounding formula once per checkout. No Edge Function redeploy was required for this fix.
- Historical orders, `orders.items` snapshots, invoices, and refunds remain untouched.

## 4. Verification Status

- **Unit & regression tests:** `57/57` **PASS** ([global-pricing-and-courier.test.mjs](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/supabase/functions/_shared/global-pricing-and-courier.test.mjs))
- **`pnpm run build` / `pnpm run typecheck` / `pnpm run lint`:** Running sequentially (results reported in final summary).
- **Live Netlify frontend deploy:** **PENDING** — `netlify` CLI is not installed locally; deploy latest repository build to `https://elavinfashionhub.elavintechsolution.in` via Netlify Dashboard / connected Git pipeline so the live site serves these fixes.
