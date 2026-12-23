# Global Price Adjustment Implementation Report

**Project:** Elavin Fashion Hub / ATELIER Women  
**Supabase Project:** `ecommerce-store` (`oiagnrfirvhvvjzlnvbo`)  
**Admin Location:** `/admin/settings/general` (General Settings → General Store Settings)  
**Date:** 2026-12-22

---

## 1. Pricing Architecture (Non-Compounding)

- **Storage:** `globalPriceAdjustmentPercent` inside `public.store_settings` under the existing public-readable key `'general'` (default `0`).
- **Zero new tables, zero RLS weakening:** Public storefront reads `'general'` via existing RLS; only staff with `STORE_SETTINGS_EDIT` or `is_super_admin` can update it.
- **Formula (integer paise arithmetic):**
  `Adjusted Price = Base Catalog Price × (1 + Adjustment Percentage / 100)`
- **Non-compounding:** Changing `+5%` → `-5%` computes against the original stored `products.base_price`, never against the previous adjusted price. Resetting to `0%` restores exact base catalog prices.
- **Original DB prices untouched:** `products.base_price` and `products.original_price` are never overwritten. Historical orders, `orders.items` snapshots, invoices, and refunds are strictly immutable.

## 2. Discount, Coupon & GST Precedence

1. Global adjustment is applied identically to both `basePrice` and `originalPrice` via `applyGlobalPriceAdjustmentToPair()` so compare-at / sale discount badges remain accurate.
2. Coupons and promotions operate on the adjusted merchandise subtotal (`lineTotalPaise = rupeesToPaise(authoritativePrice) * item.quantity`). Example: `₹100` + `5%` = `₹105`; additional `10%` coupon = `₹94.50`.
3. GST-inclusive back-calculation, shipping fee, `estimated_total`, and Razorpay order amount all flow from this single server-side authoritative adjusted price.

## 3. Files Created / Modified

| File | Change |
| :--- | :--- |
| [global-price-adjustment.ts](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/lib/pricing/global-price-adjustment.ts) | Shared pure frontend helpers (validation `-50%` to `+200%`, normalization, paise-safe formula, pair adjustment, label formatting). |
| [global-price-adjustment.ts](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/supabase/functions/_shared/global-price-adjustment.ts) | Shared pure Edge Function mirror. |
| [types.ts](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/features/store-settings/types.ts), [server.ts](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/features/store-settings/server.ts), [BusinessSettingsContext.tsx](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/features/store-settings/BusinessSettingsContext.tsx) | Exposed `globalPriceAdjustmentPercent` through existing public business settings context (zero N+1 queries). |
| [admin-settings-service.ts](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/features/admin/services/admin-settings-service.ts) | Added `globalPriceAdjustmentPercent` validation inside `updateStoreSettings('general', ...)` and audit logging. |
| [product-service.ts](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/features/products/services/product-service.ts) | Added cached `getActiveGlobalPriceAdjustmentPercent()` (15s browser TTL + server-side `no-store` REST fallback + `invalidateGlobalPriceAdjustmentCache()`) and applied adjustment in `mapDbRowToCatalogProduct()`. |
| [homepage-server.ts](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/features/products/services/homepage-server.ts) | Passes `getPublicBusinessSettings().globalPriceAdjustmentPercent` into `mapDbRowToCatalogProduct()`. |
| [product-server-service.ts](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/features/products/services/product-server-service.ts) | Passes `getPublicBusinessSettings().globalPriceAdjustmentPercent` into `mapDbRowToCatalogProduct()` for SSR PDPs. |
| [cart-service.ts](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/features/cart/services/cart-service.ts) | Applies `applyGlobalPriceAdjustmentToPair()` inside `reconcileCartWithLiveDatabase()`. |
| [admin/products/page.tsx](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/app/admin/products/page.tsx) | Displays effective storefront price alongside original `Base: ₹...` price (edit form preserves original DB `base_price`). |
| [create-razorpay-order/index.ts](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/supabase/functions/create-razorpay-order/index.ts) | Reads `store_settings` `'general'` once per checkout and computes authoritative adjusted `base_price` & `original_price` server-side (redeployed to `oiagnrfirvhvvjzlnvbo`). |
| [GlobalPriceAdjustmentSection.tsx](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/features/admin/components/GlobalPriceAdjustmentSection.tsx) | Admin UI with current status badge, Increase/Decrease toggle, percentage input, real catalog preview table, affected product/variant count, Confirmation Dialog, and Reset to `0%`. |
| [general/page.tsx](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/app/admin/settings/general/page.tsx) | Embedded `GlobalPriceAdjustmentSection`. |
