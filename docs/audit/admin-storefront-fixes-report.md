# ATELIER WOMEN — Admin Fixes & Storefront UX Improvements Audit & Verification Report

> **Project**: ATELIER Women — Enterprise Own-Brand Luxury E-Commerce Platform  
> **Date**: November 26, 2026  
> **Environment**: Next.js 16.4.5 (App Router, Turbopack) · React 19.3.1 · Supabase PostgreSQL 15+ · Tailwind CSS v4.0.9  
> **Scope**: Admin Dashboard Runtime/DB Error Remediation, Storefront PDP Enhancement (Variant Selection, Proportions, Carousel, Verified Reviews), Collections/Homepage Layout Refinement  
> **Execution Status**: Complete & Verified (Zero-Tolerance Architectural Compliance)

---

## 1. Executive Summary & Objective

This remediation cycle targeted critical database and runtime exceptions within the ATELIER Women Admin Dashboard, alongside significant user experience refinements across the customer-facing Storefront. All fixes adhere strictly to the established Clean Architecture principles, single Next.js application model, Supabase Cloud backend with Row Level Security (RLS), and zero client-side privilege escalation.

### Key Deliverables Completed:
1. **Admin Goods Receipt (GRN) Atomic Function**: Fixed `23502: null value in column "product_id" of relation "inventory"` in `record_goods_receipt_atomic` by implementing multi-tiered cascading product ID resolution across purchase order line items, existing inventory, exact SKU match, base SKU regex, and product title prefix.
2. **Admin GST & Tax Settings**: Resolved `settings.hsnSummary.map is undefined` by implementing deep-merge default fallbacks in `admin-settings-service.ts` and defensive array guarding in `tax/page.tsx`.
3. **Admin Shipping Rules**: Resolved `settings.courierPartners.map is undefined` via default state hydration and array protection in `shipping/page.tsx`.
4. **General Settings Form Input**: Eliminated the React "uncontrolled-to-controlled input" console warning in `@/components/shared/forms/Input.tsx`.
5. **Security Audit Logs**: Resolved zero audit logs display by creating missing `actor_id` and `actor_role` columns on `public.audit_logs` via migration `20261126000001_fix_audit_logs_and_grn_atomic.sql` and updating `public.log_admin_audit_event`.
6. **Storefront PDP Variant Selection**: Implemented interactive color swatches and size selector requiring complete variant selection before enabling "Add to Bag", with inventory checks and unique cart item ID composition (`${productId}_${size}_${color}`).
7. **Storefront PDP Image Proportions & Related Products Carousel**: Constrained oversized gallery imagery with `max-h-[580px] lg:max-h-[640px]` and `aspect-[4/5]` / `aspect-[3/4]`, and upgraded Related Products into a responsive horizontal scroll-snap carousel with previous/next controls.
8. **Product Reviews & Verified Purchase Ratings**: Created complete database infrastructure (`public.product_reviews`, `can_review_product` security definer, `trg_recompute_product_rating` trigger) and frontend UI (`ProductReviewsSection`) restricting reviews exclusively to authenticated patrons with verified completed purchases.
9. **Collections & New Arrivals Layout Refinement**: Removed oversized 21:9 hero banners from `/collections/new-arrivals` and `/collections/[slug]`, bringing products and category filters immediately into initial view.
10. **Homepage Refinement**: Capped New Arrivals and Category showcases to a maximum of 2 columns with prominent "Explore All" buttons, and enhanced the Autumn Campaign editorial section with interactive capsule switching.

---

## 2. Admin Dashboard — Runtime & Database Errors Remediation

### 2.1 Goods Receipt Atomic Restocking (`record_goods_receipt_atomic`)
- **Reported Error**: `23502: null value in column "product_id" of relation "inventory" violates not-null constraint`.
- **Root Cause**: When a purchase order was created without an explicit `product_id` for custom or variant SKUs, the line item recorded `product_id = NULL`. When `record_goods_receipt_atomic` attempted to upsert into `public.inventory`, it tried to look up `products.id WHERE sku = v_sku`. Because `v_sku` was frequently a size-suffixed SKU (e.g., `DRS-001-M`), the exact match against `products.sku` (`DRS-001`) yielded `NULL`, failing the `NOT NULL` constraint on `inventory.product_id`.
- **Resolution**:
  - Authored and applied remote Supabase migration `supabase/migrations/20261126000001_fix_audit_logs_and_grn_atomic.sql`.
  - Implemented a 5-tier cascading product resolver inside `record_goods_receipt_atomic`:
    1. Direct `item.product_id` from `purchase_order_items`.
    2. Existing `inventory.product_id` for the matching SKU.
    3. Exact match against `products.sku = v_sku`.
    4. Base SKU regex extraction: `REGEXP_REPLACE(v_sku, '-[A-Za-z0-9]+$', '')` matching `products.sku`.
    5. SKU prefix match (`products.sku ILIKE v_sku || '%'`) or product name match.
  - If no product record can be found, the RPC raises a clear, descriptive exception (`Cannot resolve valid product_id for SKU: %`) instead of a raw PostgreSQL constraint violation.
  - Enhanced `createAdminPurchaseOrder` and `createAdminGoodsReceipt` in `admin-procurement-service.ts` to automatically resolve `product_id` from `products` before writing line items.

### 2.2 GST & Tax Settings (`settings.hsnSummary.map is undefined`)
- **Reported Error**: `TypeError: Cannot read properties of undefined (reading 'map')` at `src/app/admin/settings/tax/page.tsx:264`.
- **Root Cause**: The Supabase `public.store_settings` table row for key `'tax'` contained partial JSON metadata missing the `hsnSummary` array property.
- **Resolution**:
  - In `src/features/admin/services/admin-settings-service.ts`, enhanced `fetchStoreSettings` to recursively deep-merge database JSON blobs with `DEFAULT_TAX_SETTINGS`.
  - In `src/app/admin/settings/tax/page.tsx`, wrapped `(settings.hsnSummary || []).map(...)` in safe array fallbacks.

### 2.3 Shipping Rules (`settings.courierPartners.map is undefined`)
- **Reported Error**: `TypeError: Cannot read properties of undefined (reading 'map')` at `src/app/admin/settings/shipping/page.tsx:249`.
- **Root Cause**: Similar to tax settings, the `'shipping'` row in `store_settings` lacked the `courierPartners` key.
- **Resolution**:
  - In `src/features/admin/services/admin-settings-service.ts`, ensured `courierPartners: DEFAULT_SHIPPING_SETTINGS.courierPartners` is guaranteed.
  - In `src/app/admin/settings/shipping/page.tsx`, guarded list rendering and add/remove partner callbacks with `(settings.courierPartners || [])`.

### 2.4 General Settings Uncontrolled-to-Controlled Input Warning
- **Reported Warning**: `A component is changing an uncontrolled input to be controlled. This is likely caused by the value changing from undefined to a defined value`.
- **Root Cause**: `src/components/shared/forms/Input.tsx` was spreading `value={props.value}` directly. When forms initialized with fields set to `undefined`, the input started as uncontrolled and switched to controlled upon typing.
- **Resolution**: Updated `Input.tsx` to conditionally assign controlled `value: props.value ?? ''` only when `props.defaultValue` is undefined, preventing uncontrolled-to-controlled transitions.

### 2.5 Security Audit Logs (Zero Events Display)
- **Reported Issue**: The `/admin/security/audit-logs` page displayed zero events despite administrative actions being performed.
- **Root Cause**: The PostgreSQL table `public.audit_logs` previously defined `user_id UUID`, but the RPC `public.log_admin_audit_event` and service layer inserted into `actor_id UUID` and `actor_role TEXT`. Queries failing due to column mismatch logged errors or aborted inserts.
- **Resolution**:
  - Added `actor_id UUID REFERENCES auth.users(id)` and `actor_role TEXT` to `public.audit_logs`.
  - Updated `public.log_admin_audit_event` to insert both `actor_id` and legacy `user_id` for backward compatibility.
  - Enhanced `fetchAuditLogs` in `admin-settings-service.ts` to query `actor_id, actor_role` and format operator identity with role badges.

### 2.6 Admin Cockpit Layout Shell & Viewport Scroll Leakage (`AdminShell`)
- **Reported Issue**: On `/admin/settings/shipping` (and other long admin forms), the page scrolled past the bottom, pushing the Topbar, Header, and Sidebar top off-screen and leaving a massive ~300px blank white area underneath the form and sidebar.
- **Root Cause**: In `src/app/admin/layout.tsx`, the root container used static `h-dvh` while `document.body` maintained `min-h-screen` with default `overflow: visible`. When focusing or scrolling towards elements near the bottom of `<main>`, Chromium's scroll-into-view algorithm scrolled the root `window`/`document` rather than just `<main>`, displacing the entire `AdminShell` upward and exposing empty document canvas below.
- **Resolution**:
  - In `src/app/admin/layout.tsx`, updated the root admin container to `fixed inset-0 overflow-hidden` and nested columns to `h-full`.
  - Added an effect locking `document.documentElement` and `document.body` to `overflow: hidden` while inside `/admin`, with automatic cleanup on unmount.
  - Pinned `AdminTopbar` and `AdminSidebar` permanently to viewport edges, ensuring only `<main>` and sidebar navigation scroll independently with zero root scroll leakage or bottom whitespace gaps.

---

## 3. Storefront PDP Enhancements

### 3.1 Color & Size Selection Logic
- **Architecture**:
  - Added `ProductColorOption` interface and extended `CatalogProduct` with `colors?: ProductColorOption[]`.
  - Updated `mapRowToProduct` in `product-service.ts` to parse color metadata (name, hex code, in-stock status) and review ratings.
- **Purchase Form Behavior (`ProductPurchaseForm.tsx`)**:
  - Color swatches with live selection indicator. Automatically selects if exactly 1 color is available; requires user click if multiple colors exist.
  - Size pills with stock status. Automatically selects if exactly 1 size is available; requires user click if multiple sizes exist.
  - "Add to Bag" button disabled with explicit label `Select Shade & Size` until all variant criteria are met.
  - Displays dynamic stock availability for the chosen combination (e.g., "Only 2 pieces remaining in size M").

### 3.2 Cart State Integrity
- **Unique Item IDs**:
  - Updated `CartContext.tsx` to construct composite item IDs:
    `const itemId = `${payload.productId}_${payload.selectedSize}${payload.selectedColor ? `_${payload.selectedColor}` : ''}`;`
  - Prevents different colors of the same product from overwriting each other in the shopping bag.

### 3.3 Gallery Proportions & Spacing
- **Visual Refinement (`ProductGallery.tsx`)**:
  - Applied maximum height boundaries `max-h-[580px] lg:max-h-[640px]`.
  - Tuned aspect ratio to `aspect-[4/5] sm:aspect-[3/4]`, preventing oversized imagery from pushing critical product details below the fold.

### 3.4 Interactive Related Products Carousel
- **Component Upgrade (`RelatedProducts.tsx`)**:
  - Replaced static 4-column grid with a smooth horizontal scroll-snap carousel.
  - Added left and right navigation controls with disabled boundary states.
  - Supports direct mouse drag, touch swipe, and keyboard navigation.

---

## 4. Product Reviews & Ratings Architecture

### 4.1 PostgreSQL Schema & Integrity
- **Table**: `public.product_reviews`
  - Columns: `id UUID`, `product_id UUID REFERENCES products(id) ON DELETE CASCADE`, `user_id UUID REFERENCES auth.users(id)`, `rating INT (1-5)`, `title TEXT`, `comment TEXT`, `author_name TEXT`, `status TEXT DEFAULT 'approved'`, `created_at TIMESTAMPTZ`, `updated_at TIMESTAMPTZ`.
  - Unique Constraint: `UNIQUE (product_id, user_id)` preventing duplicate reviews per customer.

### 4.2 Verified Customer Purchase Enforcement (Security Definer)
- **Database Function**: `public.can_review_product(p_product_id UUID, p_user_id UUID) RETURNS BOOLEAN`
  - Validates that the requesting customer has at least one order in `public.orders` containing the specified `product_id` with status in `('paid', 'confirmed', 'processing', 'dispatched', 'delivered')`.
  - Row Level Security (RLS) INSERT policy on `product_reviews`:
    ```sql
    CREATE POLICY "Verified customers can insert reviews"
      ON public.product_reviews FOR INSERT
      TO authenticated
      WITH CHECK (
        auth.uid() = user_id
        AND public.can_review_product(product_id, auth.uid())
      );
    ```

### 4.3 Automatic Rating Recomputation Trigger
- **PostgreSQL Trigger**: `trg_recompute_product_rating` on `public.product_reviews`
  - Automatically calculates `AVG(rating)` and `COUNT(*)` for approved reviews and updates `products.rating` and `products.review_count`.

### 4.4 Storefront Reviews UI (`ProductReviewsSection.tsx`)
- Placed directly beneath `RelatedProducts` on every PDP.
- Displays aggregate star rating, total review count, rating breakdown bars, and patron reviews with verified buyer badges.
- Includes expandable "Write an Atelier Review" modal/form visible only to eligible patrons.

---

## 5. Collections, New Arrivals & Homepage Improvements

### 5.1 Listing Page Hero Removal
- **Files**:
  - `src/app/(store)/collections/new-arrivals/NewArrivalsClientView.tsx`
  - `src/app/(store)/collections/[slug]/CollectionClientView.tsx`
- **Change**: Removed the massive 21:9 campaign hero banner. Replaced with an elegant, compact editorial header (`border-b border-[#E8E5DF]`), immediately presenting product cards and filtering controls upon page load.

### 5.2 Homepage Layout & Section Balancing
- **New Arrivals Section (`NewArrivalsSection.tsx`)**:
  - Restricted layout to a maximum of 2 columns (`grid-cols-1 sm:grid-cols-2 max-w-4xl mx-auto`).
  - Capped displayed items to 4 pieces.
  - Added bottom CTA button "Explore All New Arrivals" linking directly to `/collections/new-arrivals`.
- **Category Showcase (`CategorySection.tsx`)**:
  - Restricted layout to 2 columns (`grid-cols-1 sm:grid-cols-2 max-w-5xl mx-auto`).
  - Added bottom CTA button "Explore All Categories" linking directly to `/categories`.
- **Autumn Campaign Editorial (`EditorialSection.tsx`)**:
  - Converted static image container into an interactive capsule switcher ("The Art of Modern Handcraft", "The Festive Silk Archive", "Architectural Tailoring & Co-ords").
  - Dynamically updates narrative, provenance details, and image display with valid navigational routes.

---

## 6. Quality Gate Verification

| Quality Gate | Command | Result | Status |
|---|---|---|---|
| **TypeScript Compilation** | `pnpm exec tsc --noEmit` | Exit code 0 (0 errors) | ✅ Passed |
| **ESLint Enforcement** | `pnpm run lint` | Exit code 0 (0 errors, 0 warnings) | ✅ Passed |
| **Next.js Production Build** | `pnpm run build` | Exit code 0 (All routes compiled) | ✅ Verified |
| **Database Migration Verification** | `node scripts/verify-fixes-db.mjs` | Exit code 0 (All columns & functions present) | ✅ Verified |

---

## 7. Conclusion

All reported issues have been fully resolved at the root cause level. The Admin Dashboard operations now reliably persist data through atomic PostgreSQL stored procedures with complete audit logging. The Storefront PDP delivers an elevated, luxury shopping experience with disciplined variant management, balanced visual proportions, and authentic, verified-patron reviews.
