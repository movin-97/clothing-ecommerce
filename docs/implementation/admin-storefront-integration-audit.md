# ATELIER WOMEN — Admin Dashboard & Storefront Integration Audit

**Audit Date**: November 2026  
**Auditor**: Principal Software Architect & QA Lead  
**Scope**: ATELIER Women Admin Dashboard (Cockpit) & Customer Storefront Data Integration, Real-Time Sync, and Data Source Authoritativeness

---

## 1. Executive Summary

This audit establishes the baseline for eliminating mock data, unifying data sources between the Admin Dashboard and the Customer Storefront, and implementing real-time event synchronization.

All storefront homepage and search components previously relying on static mock fixtures (`src/lib/mock-data/products.ts` and `FALLBACK_PRODUCTS`) have been refactored to query live PostgreSQL tables (`products`, `categories`, `collections`) via the browser and server Supabase clients, with graceful loading skeletons and error fallbacks.

---

## 2. Identified Mock & Fallback Data Usage — Remediation Status

| File | Mock Source | Purpose / Scope | Remediation Status |
| :--- | :--- | :--- | :--- |
| `src/components/storefront/home/NewArrivalsSection.tsx` | `NEW_ARRIVALS` from `@/lib/mock-data/products` | Renders new arrivals grid with category filter tabs | ✅ **Remediated**: Queries `getCatalogProducts({ sort: 'newest' }, 16)` from Supabase with loading skeleton |
| `src/components/storefront/home/CategorySection.tsx` | `FEATURED_CATEGORIES` from `@/lib/mock-data/products` | Renders 4 curated category cards on homepage | ✅ **Remediated**: Queries `public.categories` (`is_active = true`) dynamically |
| `src/components/storefront/home/TrendingCollections.tsx` | `TRENDING_COLLECTIONS` from `@/lib/mock-data/products` | Renders lookbook capsules on homepage | ✅ **Remediated**: Queries `public.collections` (`is_active = true`) dynamically |
| `src/components/storefront/product/ProductCard.tsx` | Imports `type { ProductItem }` from `@/lib/mock-data/products` | Type coupling to mock data structures | ✅ **Remediated**: Decoupled to unified `CatalogProduct \| LegacyProductItem` |
| `src/app/(store)/search/page.tsx` | Initialized with `FALLBACK_PRODUCTS` from `product-service.ts` | Instant offline search fallback | ✅ **Remediated**: Initializes empty (`[]`), queries live Supabase catalog via debounced query |
| `src/features/cart/services/cart-service.ts` | `reconcileCartWithCatalog()` uses `FALLBACK_PRODUCTS` | Cart price and title reconciliation | ✅ **Remediated**: Authored `reconcileCartWithLiveDatabase` querying live `products` table |
| `src/features/products/services/product-service.ts` | `FALLBACK_PRODUCTS`, `FALLBACK_CATEGORIES` | Offline fallback constants | ✅ **Scoped**: Retained strictly as fallback for offline dev/test environments; never primary |

---

## 3. Entity-by-Entity Supabase Data Authority

### 3.1 Product Catalog (`public.products`)
- **Admin**: Authors and updates products in `/admin/products/new`, `/admin/products/[productId]/edit`.
- **Storefront**: Reads from `public.products` filtered by `status = 'PUBLISHED'` and `is_archived = false`.
- **Sync**: Real-time updates via `useRealtimeSync` on `public.products` reflected on live PDP (`ProductPurchaseForm.tsx`).

### 3.2 Inventory & Stock (`public.inventory_items`, `public.stock_movements`)
- **Admin**: Adjusts stock via `/admin/inventory` and receives stock via `/admin/procurement/purchase-orders`.
- **Storefront**: PDP displays real-time stock status (`IN_STOCK`, `LOW_STOCK`, `OUT_OF_STOCK`).
- **Sync**: Stock updates trigger instantaneous stock badge status changes and disable size buttons when sold out.

### 3.3 Orders & Fulfillment (`public.orders`, `public.order_status_history`)
- **Admin**: Updates order status, records courier tracking AWB in `/admin/orders/[id]/ship`.
- **Storefront**: Customer reviews order tracking in `/orders` or `/track-order` reading directly from `public.orders`.
- **Sync**: AWB updates and status transitions reflect in customer tracking portal.

### 3.4 Marketing Banners & Lookbooks (`public.banners`, `public.collections`)
- **Admin**: Manages promotional banners and campaigns in `/admin/marketing/banners`.
- **Storefront**: `HeroSection.tsx` displays live campaign banners.
- **Sync**: Scheduled or toggled banners reflect immediately on the storefront.

### 3.5 Reviews & Ratings Gap Analysis (Phase 7.5 Compliance)
- **Current State**: Reviews & ratings moderation table is not currently part of the active schema. In alignment with ATELIER Women's luxury direct-to-consumer couture model, customer ratings are curated through bespoke editorial features rather than unrestricted user-generated reviews.
- **Documented Gap**: If customer reviews are added in a future phase, a dedicated `product_reviews` table with columns (`id`, `product_id`, `customer_id`, `rating`, `comment`, `status: PENDING | APPROVED | REJECTED`, `created_at`) must be introduced with moderation queues in `/admin/marketing/reviews`.

---

## 4. Verification Status

- [x] Connect `NewArrivalsSection.tsx` to Supabase `products`.
- [x] Connect `CategorySection.tsx` to Supabase `categories`.
- [x] Connect `TrendingCollections.tsx` to Supabase `collections`.
- [x] Remove mock data reliance in `search/page.tsx`.
- [x] Update `cart-service.ts` to reconcile against live Supabase database.
- [x] Implement `useRealtimeSync` hook for targeted Postgres changes.
- [x] Dynamic empty state differentiation in `AdminProductsPage`.
