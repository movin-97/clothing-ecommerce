# Master Page Inventory — ATELIER Women

> **Document Type**: Living Implementation Reference  
> **Last Updated**: Phase A — Project Discovery  
> **Project**: Single-brand premium women's fashion e-commerce (Next.js App Router, Firebase, Razorpay)  
> **Working Directory**: `c:\Users\MovinD\Desktop\new\clothing-ecommerce`

---

## Implementation Status Legend

| Symbol | Meaning |
|--------|---------|
| ✅ | Implemented and verified (build passes, visually confirmed) |
| 🟡 | Scaffolded / UI only — no Firebase integration |
| 🔴 | Not implemented — route does not exist |
| ⚠️ | Exists but has known issues or is incomplete |

---

## 1. App Router — Current Route Tree

```
src/app/
├── layout.tsx                    ← Root layout (fonts, metadata)
├── globals.css                   ← Tailwind v4 @theme design tokens
├── error.tsx                     ← Global error boundary
├── not-found.tsx                 ← 404 page
│
├── (store)/                      ← Storefront route group
│   ├── layout.tsx                ← Storefront layout (AnnouncementBar + Header + Footer)
│   └── page.tsx                  ← Homepage /
│
└── admin/                        ← Admin dashboard
    ├── layout.tsx                ← Admin layout (sidebar shell)
    └── page.tsx                  ← Admin overview /admin
```

---

## 2. Storefront Pages — Complete Inventory

### 2.1 Structural / Layout (Already Exists)

| Route | File | Status | Notes |
|-------|------|--------|-------|
| `(store)/layout.tsx` | Storefront layout | ✅ | AnnouncementBar + Header + Footer wired |
| `app/layout.tsx` | Root layout | ✅ | Cormorant Garamond + Plus Jakarta Sans, metadata |
| `app/globals.css` | Design tokens | ✅ | Tailwind v4 `@theme`, ivory/charcoal/taupe palette |
| `app/error.tsx` | Error boundary | ✅ | Global error boundary exists |
| `app/not-found.tsx` | 404 page | ✅ | Elevated with ATELIER luxury brand typography & actions |

### 2.2 Homepage

| Route | File | Status | Notes |
|-------|------|--------|-------|
| `/` | `(store)/page.tsx` | ✅ | 7 sections: Hero, Categories, New Arrivals, Editorial, Trending Collections, Brand Story, Newsletter |

**Homepage Sections:**
- `HeroSection.tsx` ✅
- `CategorySection.tsx` ✅
- `NewArrivalsSection.tsx` ✅ (mock data from `lib/mock-data/products.ts`)
- `EditorialSection.tsx` ✅
- `TrendingCollections.tsx` ✅ (mock data)
- `BrandStorySection.tsx` ✅
- `NewsletterSection.tsx` ✅ (UI only — no Firebase integration)

### 2.3 Authentication Pages

| Route | Status | Notes |
|-------|--------|-------|
| `/login` | ✅ | Sign In page with email/password validation, remember me, returnUrl preservation, and robots noindex |
| `/register` | ✅ | Registration page with real-time password strength meter (Weak/Fair/Strong/Optimal), DPDP consent checkboxes, and robots noindex |
| `/forgot-password` | ✅ | Account recovery page with secure reset link dispatch and timing/enumeration defenses |
| `/reset-password` | ✅ | Set new password flow with code validation and confirmation matching |
| `/verify-email` | ✅ | Email verification gate with cooldown resend timer and instant status refresh |
| `/access-denied` | 🔴 | Not implemented (reserved for admin RBAC) |

### 2.4 Product Catalog Pages

| Route | Status | Notes |
|-------|--------|-------|
| `/products` | ✅ | All products listing (PLP) — SSR Server Component with client filters (silhouette, size, price, availability), luxury sorting, responsive 2-to-4 col grid, mobile slide-over drawer, and Schema.org metadata |
| `/products/[slug]` | ✅ | Product detail page (PDP) — Server Component with editorial gallery (zoom & carousel), size selector with validation, Add to Bag feedback, Wishlist toggle, specifications accordions, Size Guide modal, Related Products grid, and Schema.org Product/Offer JSON-LD |
| `/category/[slug]` | ✅ | Category listing (PLP) — Dynamic route supporting `/category/dresses`, `/category/ethnic-wear`, `/category/tops`, `/category/bottom-wear` with category hero banner, active filter chips, and sorting |
| `/collections` | ✅ | All collections overview — Editorial lookbook gallery displaying seasonal archive lookbooks, curated tags, and story blurbs |
| `/collections/[slug]` | ✅ | Individual collection page — Themed collection gallery with lookbook header, curation details, and dynamic product filtering |
| `/collections/new-arrivals` | ✅ | Primary nav New Arrivals destination — Autumn/Festive campaign hero banner, "NEW" badges, and latest release sorting (also `/new-arrivals` redirect) |
| `/search` | ✅ | Search results page (`/search?q=...`) — Debounced live query input, popular search suggestion chips, instant keyword match against title/category/fabric, and `robots: noindex` |

### 2.5 Customer Account Pages

| Route | Status | Notes |
|-------|--------|-------|
| `/account` | ✅ | Client Salon Overview — private stats, orders/addresses overview, concierge contact, and protected route guard |
| `/account/profile` | ✅ | Personal Profile Dossier — view personal details, verified status, contact details |
| `/account/profile/edit` | ✅ | Edit Profile — update name, phone, date of birth with validation |
| `/account/change-password` | ✅ | Change Password — reauthentication with existing password, new password confirmation |
| `/account/addresses` | ✅ | Address Book — delivery destinations list, default shipping/billing badges, delete confirmation dialog |
| `/account/addresses/new` | ✅ | Add Address — 28 Indian States & 8 UTs dropdown, 6-digit PIN validation, address type tags |
| `/account/addresses/[addressId]` | ✅ | Edit Address — update saved address, delete destination action |
| `/account/settings` | ✅ | Account Settings & Privacy — email/SMS notifications, DPDP Act 2023 rights, account deletion guidance |
| `/account/orders` | ✅ | Orders & Dispatches — order history, status filter tabs (Processing, Shipped, Delivered, Cancelled, Returned), pagination, Supabase query |
| `/account/orders/[orderId]` | ✅ | Order Details & Live Tracking — garment lines, delivery address, price breakdown, 5-stage progress timeline, courier AWB tracking, cancellation/return/exchange modals, Supabase Realtime subscription |
| `/account/wishlist` | ✅ | Saved Wishlist — dedicated grid of saved curations with portrait imagery, unit price, stock status, Quick Add to Bag (Size S), remove action, and guest/auth persistence |
| `/account/returns/[orderId]` | 🔴 | Initiate return / exchange — reserved for Phase G |

### 2.6 Cart & Checkout Pages

| Route | Status | Notes |
|-------|--------|-------|
| `/bag` | ✅ | Shopping Bag page — editorial 2-column layout with itemized rows, portrait thumbnails, quantity stepper, stock capping (5 max), item removal, subtotal/shipping breakdown, trust badges, and luxury empty state |
| `/wishlist` | ✅ | Legacy redirect route — 307/308 redirect to `/account/wishlist` |
| `/checkout` | ✅ | Checkout flow (3-step) — delivery address selection, order review, price summary with GST (5%/12%), Razorpay Checkout modal, and session idempotency |
| `/order-confirmation/[orderId]` | ✅ | Order confirmation & status tracking — live polling for pending state, failure recovery with retry CTA, payment & address breakdown, and atelier fulfillment timeline |
| `/checkout/success` | ✅ | Legacy order confirmation redirect — route guard redirects to customer portal |
| `/checkout/failed` | ✅ | Payment failure recovery route — returns customer to `/checkout` with preserved bag state |

### 2.7 Policy & Information Pages

| Route | Status | Notes |
|-------|--------|-------|
| `/about` | 🔴 | Sourcing manifesto / brand story — not implemented |
| `/shipping` | 🔴 | Shipping & delivery policy — not implemented |
| `/returns` | 🔴 | 7-day returns & exchange policy — not implemented |
| `/size-guide` | 🔴 | Women's size guide (XS–XXL) — not implemented |
| `/garment-care` | 🔴 | Silk & linen care guide — not implemented |
| `/privacy` | 🔴 | Privacy policy (DPDP Act, 2023) — not implemented |
| `/terms` | 🔴 | Terms of service — not implemented |
| `/contact` | 🔴 | Contact concierge — not implemented |
| `/orders` | 🔴 | Public order tracking (by order ID) — not implemented |

---

## 3. Admin Dashboard Pages — Complete Inventory

### 3.1 Admin Layout & Auth

| Route | Status | Notes |
|-------|--------|-------|
| `/admin` | ✅ | Operations Cockpit — Live KPIs, Supabase aggregations, pipeline queues, date filter |
| `/admin/login` | ✅ | Staff login — RBAC authentication, instant non-staff ejection |
| `admin/layout.tsx` | ✅ | Complete Admin Shell — StaffAuthProvider, responsive sidebar, topbar with profile pill |

### 3.2 Admin Operational Modules

| Route | Status | Notes |
|-------|--------|-------|
| `/admin/products` | ✅ | Product master data table with search, category/status/stock filters, pagination, quick actions |
| `/admin/products/new` | ✅ | Dedicated full-page product onboarding form, multi-size inventory allocation, Storage upload |
| `/admin/products/[productId]` | ✅ | Product details view with size inventory breakdown, gallery showcase, GST calculations, audit IDs |
| `/admin/products/[productId]/edit` | ✅ | Dedicated full-page product edit portal with live form sync, storage upload, size matrix adjustments |
| `/admin/categories` | ✅ | Category master table with hierarchy, assigned product counts, GST rates, status filtering |
| `/admin/categories/new` | ✅ | Dedicated category creation form with statutory GST rate selection and hero banner upload |
| `/admin/categories/[categoryId]` | ✅ | Category detail view with assigned garments table and direct management links |
| `/admin/categories/[categoryId]/edit` | ✅ | Dedicated category edit portal with banner upload and GST rate adjustments |
| `/admin/collections` | ✅ | Curated lookbook campaigns table with hero previews and garment counts |
| `/admin/collections/new` | ✅ | Dedicated collection creation form with 21:9 hero banner upload and editorial narrative |
| `/admin/collections/[collectionId]` | ✅ | Collection detail view with assigned lookbook garments grid |
| `/admin/collections/[collectionId]/edit` | ✅ | Dedicated collection edit portal with banner upload and narrative editing |
| `/admin/inventory` | ✅ | Vault stock master ledger with KPI cards, valuation, stock status filters, and pagination |
| `/admin/inventory/[sku]/adjust` | ✅ | Dedicated full-page stock adjustment portal with real-time delta calculation, audit reason logging, and movement history |
| `/admin/inventory/movements` | ✅ | Dedicated full-page stock movements ledger with audit trail, transaction type filters, and reason notes |
| `/admin/inventory/adjustments` | ✅ | Quick stock adjustment hub with direct SKU adjustment actions |
| `/admin/inventory/low-stock` | ✅ | Low stock & depletion alert dashboard with one-click reorder and adjustment triggers |
| `/admin/procurement/vendors` | ✅ | Artisan supplier master registry with code, GSTIN, payment terms, and status filters |
| `/admin/procurement/vendors/new` | ✅ | Dedicated full-page supplier onboarding portal with statutory GSTIN/PAN and banking coordinates |
| `/admin/procurement/vendors/[vendorId]` | ✅ | Supplier dossier detail view with contact info, statutory details, and issued purchase orders history |
| `/admin/procurement/vendors/[vendorId]/edit` | ✅ | Dedicated full-page supplier edit portal with live form sync and banking updates |
| `/admin/procurement/purchase-orders` | ✅ | Purchase order master ledger with PO number search, supplier/status filters, and grand totals |
| `/admin/procurement/purchase-orders/new` | ✅ | Dedicated full-page PO issuance portal with dynamic garment line builder, GST rates, and live valuation |
| `/admin/procurement/purchase-orders/[poId]` | ✅ | Purchase order detail dossier with line-item delivery tracking and linked goods receipts history |
| `/admin/procurement/purchase-orders/[poId]/edit` | ✅ | Dedicated draft purchase order editor page for modifying line items, quantities, and supplier details |
| `/admin/procurement/goods-receipts` | ✅ | Goods receipt notes (GRN) master ledger with PO reference links and intake notes |
| `/admin/procurement/goods-receipts/new` | ✅ | Dedicated full-page GRN inspection form with QC pass/fail allocation and atomic inventory restock |
| `/admin/procurement/goods-receipts/[grnId]` | ✅ | Goods receipt inspection record with line-by-line accepted/damaged/rejected audit breakdown |
| `/admin/supplier-invoices` | ✅ | Supplier invoices & billing master ledger with status filters, vendor matching, and payment tracking |
| `/admin/supplier-invoices/new` | ✅ | Dedicated supplier invoice intake portal with PDF document upload to private storage and line breakdown |
| `/admin/supplier-invoices/[invoiceId]` | ✅ | Supplier invoice detail dossier with tax verification, matched PO/GRN links, and payment actions |
| `/admin/supplier-invoices/[invoiceId]/edit` | ✅ | Dedicated supplier invoice editor portal for status transitions, invoice notes, and due dates |
| `/admin/supplier-payments` | ✅ | Artisan supplier settlements & disbursements ledger with payment mode, UTR reference, and status |
| `/admin/supplier-payments/new` | ✅ | Dedicated supplier payment recording portal with invoice allocation, payment method, and audit trail |
| `/admin/supplier-payments/[paymentId]` | ✅ | Supplier disbursement voucher with complete bank coordinates, invoice allocations, and receipt notes |
| `/admin/vendor-returns` | ✅ | Vendor returns & debit notes master ledger with rejection reason tracking and settlement status |
| `/admin/vendor-returns/new` | ✅ | Dedicated return-to-vendor initiation portal with defective SKU selection and quantity return builder |
| `/admin/vendor-returns/[returnId]` | ✅ | Vendor debit note & return dossier with dispatch proof, credit note references, and resolution tracking |
| `/admin/orders` | ✅ | Sales operations cockpit & order master ledger with KPIs, status filters, payment tracking, and pagination |
| `/admin/orders/[id]` | ✅ | Dedicated order dossier with ordered garments, delivery coordinates, payment refs, status timeline, and pipeline progression |
| `/admin/orders/[id]/ship` | ✅ | Dedicated manual courier dispatch portal with AWB entry, courier partner selection, and luxury QC inspection checkpoints |
| `/admin/orders/[id]/invoice` | ✅ | Dedicated statutory Indian GST tax invoice view & printable document compliant with Rule 46 of CGST Rules, 2017 |
| `/admin/customers` | ✅ | Patron relations & client directory with lifetime spend metrics, delivery risk indicators, and status filters |
| `/admin/customers/[id]` | ✅ | Dedicated patron dossier with contact info, saved addresses, purchase history ledger, and quick status actions |
| `/admin/customers/[id]/edit` | ✅ | Dedicated full-page patron profile edit portal with status tiering (ACTIVE, FLAGGED_RTO, SUSPENDED) and concierge audit notes |
| `/admin/payments` | ✅ | Financial cockpit & payments master ledger with Razorpay gateway settlements, GST breakdowns, live reconciliation, and pagination |
| `/admin/refunds` | ✅ | Customer refunds & reversals ledger with return/cancellation claims, review status execution, and immutable audit logging |
| `/admin/returns` | ✅ | Returns & disputes master ledger with QC status filters, claim values, proof photos, and pagination |
| `/admin/returns/[returnId]` | ✅ | Dedicated full-page return & QC inspection dossier with claimed garments breakdown, evidence photos, status updates, and audit logging |
| `/admin/exchanges` | ✅ | Size exchanges master ledger with requested size swap tracking, vault allocation, and status management |
| `/admin/marketing` | ✅ | Marketing cockpit & campaigns overview with real-time KPI metrics, active coupon showcases, and banner status |
| `/admin/marketing/coupons` | ✅ | Promotional coupons master ledger with discount types, redemption tracking, active toggle, and pagination |
| `/admin/marketing/coupons/new` | ✅ | Dedicated full-page coupon issuance portal with percentage/flat discounts, usage caps, and validity scheduling |
| `/admin/marketing/coupons/[couponId]/edit` | ✅ | Dedicated full-page coupon editor with discount values, minimum order adjustments, and validity extensions |
| `/admin/marketing/campaigns` | ✅ | Sales & lookbook campaigns master ledger with scheduling windows, storefront routes, and status toggles |
| `/admin/marketing/campaigns/new` | ✅ | Dedicated full-page campaign creation portal with kebab-case slug generation and calendar bounds |
| `/admin/marketing/campaigns/[campaignId]/edit` | ✅ | Dedicated full-page campaign editor with calendar date shifts, active toggles, and metadata revisions |
| `/admin/marketing/banners` | ✅ | Storefront merchandising banners master ledger with visual previews, carousel order priority, and links |
| `/admin/marketing/banners/new` | ✅ | Dedicated full-page banner creation portal with 21:9 hero image upload to Supabase Storage and routing |
| `/admin/marketing/banners/[bannerId]/edit` | ✅ | Dedicated full-page banner editor with destination links, display priority adjustments, and status toggles |
| `/admin/coupons` | ✅ | Direct route redirect to `/admin/marketing/coupons` |
| `/admin/coupons/new` | ✅ | Direct route redirect to `/admin/marketing/coupons/new` |
| `/admin/cms` | ✅ | Direct route redirect to `/admin/marketing/banners` |
| `/admin/reports` | ✅ | Central BI reports cockpit & navigation hub with KPI cards, revenue trends, category share, and deep-dive routes |
| `/admin/reports/sales` | ✅ | Sales & commercial revenue analytics with daily trends, payment distribution, merchandise subtotals, and CSV export |
| `/admin/reports/orders` | ✅ | Order trends & fulfillment funnel with state machine transition velocity, dispatch turnaround, and state distribution |
| `/admin/reports/products` | ✅ | Product velocity & category performance with SKU revenue rankings, luxury size curve demand (XS-XL), and low-stock alarms |
| `/admin/reports/inventory` | ✅ | Vault inventory valuation in INR, capital distribution across categories, stockout alerts, and critical stock ledger |
| `/admin/reports/customers` | ✅ | Customer insights & LTV tiers with Haute VIP cohorts, repeat buying rates, client retention, and top patrons directory |
| `/admin/reports/finance` | ✅ | Financial P&L & statutory GST liabilities with CGST/SGST 50% split, Razorpay MDR estimates, and net operating cash |
| `/admin/reports/procurement` | ✅ | Procurement & artisan mill spend with PO commitments, open liabilities, and incoming GRN inspection QC pass rates |
| `/admin/procurement/reports` | ✅ | Direct route alias for `/admin/reports/procurement` |
| `/admin/analytics` | ✅ | Executive BI Analytics Cockpit with macro-performance KPIs, commercial momentum charts, and cross-domain health matrix |
| `/admin/settings` | ✅ | Store settings overview & navigation hub linking to general, tax, shipping, and payments |
| `/admin/settings/general` | ✅ | General brand settings — corporate name, tagline, address, concierge lines, DPDP officers, maintenance mode |
| `/admin/settings/tax` | ✅ | GST & statutory tax settings (Rule 46) — GSTIN, legal entity, state codes, sequential invoice prefix, apparel tax slabs |
| `/admin/settings/shipping` | ✅ | Shipping rules & logistics — complimentary thresholds, express fees, 7-day returns, approved courier partners, vault address |
| `/admin/settings/payments` | ✅ | Razorpay payment gateway — test/live mode, key ID, auto-capture, 10-minute reservation TTL, webhook subscriptions |
| `/admin/staff` | ✅ | Staff accounts directory — verified personnel, role allocations, granular permissions, and active status toggles |
| `/admin/staff/new` | ✅ | Dedicated staff invitation and onboarding portal with RBAC role assignment and permission preview |
| `/admin/staff/[staffId]/edit` | ✅ | Dedicated staff role editor with role reassignment, suspension/deactivation toggles, and audit tracking |
| `/admin/roles` | ✅ | Roles & privileges matrix — 9 operational role profiles, interactive role inspector, and granular permission dictionary |
| `/admin/audit-logs` | ✅ | Security & operations audit trail — immutable event ledger, action & entity filters, search, metadata payload inspector |

---

## 4. Shared Components — Inventory

### 4.1 Storefront Layout (Implemented ✅)

| Component | File | Status |
|-----------|------|--------|
| AnnouncementBar | `components/storefront/layout/AnnouncementBar.tsx` | ✅ |
| Header | `components/storefront/layout/Header.tsx` | ✅ CSS Grid 3-region, 4 nav items |
| Navigation (desktop) | `components/storefront/layout/Navigation.tsx` | ✅ Imports `PRIMARY_NAVIGATION` |
| MobileNavigation | `components/storefront/layout/MobileNavigation.tsx` | ✅ Drawer, `PRIMARY_NAVIGATION`, 3-col footer |
| Footer | `components/storefront/layout/Footer.tsx` | ✅ 4-col grid, brand links |

### 4.2 Product Components (Partial)

| Component | File | Status |
|-----------|------|--------|
| ProductCard | `components/storefront/product/ProductCard.tsx` | 🟡 Exists, uses mock data interface |

### 4.3 Admin Components (Implemented & Verified ✅)

| Component | File | Status | Notes |
|-----------|------|--------|-------|
| Admin index barrel | `components/admin/index.ts` | ✅ | Clean re-export of all 13 enterprise admin primitives |
| `AdminBreadcrumbs` | `components/admin/AdminBreadcrumbs.tsx` | ✅ | Hierarchical navigation trail with Operations Cockpit root |
| `AdminPageHeader` | `components/admin/AdminPageHeader.tsx` | ✅ | Standardized page title, subtitle, breadcrumbs, action slots |
| `AdminSidebar` | `components/admin/AdminSidebar.tsx` | ✅ | 11 Collapsible operation groups, permission-filtered, mobile drawer |
| `AdminTopbar` | `components/admin/AdminTopbar.tsx` | ✅ | Staff profile pill, active role badge, mobile trigger, logout action |
| `StatusBadge` | `components/admin/StatusBadge.tsx` | ✅ | Semantic status indicator pills with status dots |
| `ConfirmationDialog` | `components/admin/ConfirmationDialog.tsx` | ✅ | Compact confirmation dialog for destructive actions (modal policy) |
| `EmptyState` | `components/admin/EmptyState.tsx` | ✅ | Brand-aligned empty state with icon, headline, and action button |
| `ErrorState` | `components/admin/ErrorState.tsx` | ✅ | Error message container with retry action |
| `InlineAlert` | `components/admin/InlineAlert.tsx` | ✅ | Severity alerts (info, success, warning, error) |
| `SearchInput` | `components/admin/SearchInput.tsx` | ✅ | Debounced search field with clear control and prop synchronization |
| `Pagination` | `components/admin/Pagination.tsx` | ✅ | Enterprise pagination controls with size selector and item counter |
| `DataTable` | `components/admin/DataTable.tsx` | ✅ | Responsive data table with skeleton loaders and custom cell renderers |
| `DataTableToolbar` | `components/admin/DataTableToolbar.tsx` | ✅ | Search and filter toolbar with reset action |

### 4.4 Shared Components (Implemented & Verified in Phase B ✅)

| Component | File | Status | Notes |
|-----------|------|--------|-------|
| `Button` | `components/shared/forms/Button.tsx` | ✅ | 5 variants, 3 sizes, loading/disabled states, icons |
| `Input` | `components/shared/forms/Input.tsx` | ✅ | Label, helperText, error, leading/trailing icons |
| `Textarea` | `components/shared/forms/Textarea.tsx` | ✅ | Rows, label, helperText, error, luxury focus state |
| `Select` | `components/shared/forms/Select.tsx` | ✅ | Native accessible select with custom SVG chevron |
| `Checkbox` | `components/shared/forms/Checkbox.tsx` | ✅ | Accessible sr-only input with custom luxury indicator |
| `Radio` | `components/shared/forms/Radio.tsx` | ✅ | Custom circular dot indicator with accessible label |
| `Label` | `components/shared/forms/Label.tsx` | ✅ | Upper-case tracked typography, required & optional tags |
| `FormField` | `components/shared/forms/FormField.tsx` | ✅ | Composable layout wrapper for form controls |
| `FormError` | `components/shared/forms/FormError.tsx` | ✅ | Inline alert with `role="alert"` and AlertCircle icon |
| `Spinner` | `components/shared/feedback/Spinner.tsx` | ✅ | Semantic SVG with `role="status"` and sr-only label |
| `Skeleton` | `components/shared/feedback/Skeleton.tsx` | ✅ | Base, SkeletonText, SkeletonImage, SkeletonButton, SkeletonCircle |
| `EmptyState` | `components/shared/feedback/EmptyState.tsx` | ✅ | Editorial empty state with icon, headline, CTAs |
| `ErrorState` | `components/shared/feedback/ErrorState.tsx` | ✅ | Accessible `role="alert"`, retry action, non-leaking error text |
| `SuccessMessage` | `components/shared/feedback/SuccessMessage.tsx` | ✅ | Soft emerald banner/card with dismiss action |
| `Toast` / `Toaster` | `components/shared/feedback/Toast.tsx` | ✅ | Success, error, warning, info toasts with stack & pause on hover |
| `useToast` | `components/shared/feedback/useToast.ts` | ✅ | Hook & imperative `toast.success()`, zero extra npm packages |
| `Modal` | `components/shared/layout/Modal.tsx` | ✅ | React portal, focus trap, ESC dismiss, scroll lock, focus restore |
| `ConfirmationDialog` | `components/shared/layout/ConfirmationDialog.tsx` | ✅ | Specialized confirmation dialog with primary/destructive actions |
| `Breadcrumb` | `components/shared/layout/Breadcrumb.tsx` | ✅ | Semantic nav with ordered list, last item `aria-current="page"` |
| `Badge` | `components/shared/layout/Badge.tsx` | ✅ | 7 luxury palette variants, 2 sizes |
| `Divider` | `components/shared/layout/Divider.tsx` | ✅ | Horizontal/vertical with optional center label |
| Shared barrel | `components/shared/index.ts` | ✅ | Clean re-exports of all 21 primitives |

### 4.5 Domain-Specific Components (To Build in Later Feature Phases)

| Component | Target Phase | Notes |
|-----------|--------------|-------|
| `<CartDrawer />` | Phase E | Slide-out mini cart using Zustand |
| `<ImageGallery />` | Phase D | PDP product image viewer |
| `<SizeSelector />` | Phase D | Size button matrix for PDP |
| `<QuantitySelector />` | Phase E | +/- quantity control for cart/bag |
| `<FilterSidebar />` | Phase D | Category/PLP faceted filter panel |
| `<Pagination />` | Phase D | Cursor-based pagination controls |
| `<RatingStars />` | Phase D | Product star rating display |
| `<OrderTimeline />` | Phase G | Order status timeline component |

---

## 5. Feature Modules — Status

| Feature Module | Directory | Status | Notes |
|----------------|-----------|--------|-------|
| Authentication | `features/authentication/` | ✅ | Full customer auth, profile, and address service |
| Cart | `features/cart/` | ✅ | CartContext, storage sync, drawer, summary, and items |
| Checkout | `features/checkout/` | ✅ | Multi-step pipeline, types, Cloud Functions, and Razorpay client |
| Customers | `features/customers/` | 🔴 | Empty barrel only |
| Inventory | `features/inventory/` | 🔴 | Empty barrel only |
| Orders | `features/orders/` | ✅ | Orders & Tracking feature module with services, components, and types |
| Payments | `features/payments/` | 🔴 | Empty barrel only |
| Products | `features/products/` | ✅ | Catalog filtering, sorting, PDP, and recommendations |
| Returns | `features/returns/` | 🔴 | Empty barrel only |

---

## 6. Backend & Infrastructure — Status

### 6.1 Firebase Configuration

| Item | Status | Notes |
|------|--------|-------|
| `firebase.json` | ✅ | Emulators configured (Auth 9099, Functions 5001, Firestore 8080, Storage 9199) |
| `firestore.rules` | ✅ | Full production-grade rules (266 lines); default-deny + granular grants |
| `storage.rules` | ✅ | Full production-grade rules (75 lines); default-deny |
| `firestore.indexes.json` | ✅ | Composite indexes defined |
| Firebase Client SDK | ✅ | `src/lib/firebase/client.ts` — graceful null handling |
| Firebase Admin SDK | ✅ | `src/lib/firebase/admin/app.ts` — `import 'server-only'` guarded |
| Auth Guard | ✅ | `src/lib/firebase/admin/auth-guard.ts` — `assertStaffAuthorization()` |

### 6.2 Cloud Functions

| Item | Status | Notes |
|------|--------|-------|
| `functions/` directory | 🔴 | Referenced in `firebase.json` but directory does not exist |
| Cart pricing Cloud Function | 🔴 | Not implemented |
| Order creation Cloud Function | 🔴 | Not implemented |
| Razorpay order creation CF | 🔴 | Not implemented |
| Razorpay webhook handler CF | 🔴 | Not implemented (HMAC verification, idempotency) |
| Refund execution CF | 🔴 | Not implemented |
| Inventory reservation CF | 🔴 | Not implemented |

### 6.3 Razorpay Integration

| Item | Status | Notes |
|------|--------|-------|
| `src/lib/razorpay/config.ts` | 🟡 | Config file exists; only env variable references |
| Razorpay Cloud Function | 🔴 | No Cloud Function implemented |
| MockRazorpayAdapter | 🔴 | Required for local dev per GEMINI.md — not built |

### 6.4 Environment Variables

| Variable | Status | Notes |
|----------|--------|-------|
| `NEXT_PUBLIC_FIREBASE_*` | ✅ | Documented in `.env.example` |
| `FIREBASE_*` (admin) | ✅ | Documented in `.env.example` |
| `NEXT_PUBLIC_RAZORPAY_KEY_ID` | ✅ | Documented |
| `RAZORPAY_KEY_SECRET` | ✅ | Documented (server-only) |
| `RAZORPAY_WEBHOOK_SECRET` | ✅ | Documented |
| `.env.local` | ⚠️ | Not present — developer must create from `.env.example` |

---

## 7. SEO & Technical Pages

| Item | Status | Notes |
|------|--------|-------|
| `robots.txt` | 🔴 | Not implemented |
| `sitemap.xml` | 🔴 | Not implemented |
| Schema.org JSON-LD (Product) | 🔴 | Not implemented |
| Schema.org JSON-LD (BreadcrumbList) | 🔴 | Not implemented |
| Schema.org JSON-LD (Organization) | 🔴 | Not implemented |
| `generateMetadata` on PDP | 🔴 | Not implemented |
| `generateMetadata` on category pages | 🔴 | Not implemented |
| Open Graph tags | 🔴 | Not implemented |
| `next/image` optimization | 🟡 | Used in components but Unsplash CDN images used |

---

## 8. Type System — Status

| Item | File | Status |
|------|------|--------|
| Branded types (ProductId, SKU, OrderId, etc.) | `src/types/index.ts` | ✅ |
| StaffRole + Permission unions | `src/types/index.ts` | ✅ |
| StaffCustomClaims interface | `src/types/index.ts` | ✅ |
| OrderStatus + PaymentStatus + ReservationStatus | `src/types/index.ts` | ✅ |
| Product / Variant domain types | — | 🔴 Only mock-data interface exists |
| Cart / CartItem types | — | 🔴 Not defined |
| Order / OrderItem types | — | 🔴 Not defined |
| Zod validation schemas | — | 🔴 Not defined (only env.ts uses Zod) |
| Navigation config (typed) | `src/config/navigation.ts` | ✅ |

---

## 9. Recommended Implementation Order

### PHASE B — Shared UI Foundations (Next)

**Goal**: Build missing shared components needed by all pages.

1. `not-found.tsx` — Brand-styled 404 page  
2. `<Button />` — All variants  
3. `<Input />` + `<Textarea />` — Form primitives  
4. `<Toast />` / `<Toaster />` — Notification system  
5. `<Spinner />` + `<Skeleton />` — Loading states  
6. `<Modal />` / `<Dialog />` — Accessible overlay  
7. `<Badge />` — Status labels  
8. `<Breadcrumb />` — Navigation  

### PHASE C — Authentication Pages

1. `/login` — Email + password with Firebase Auth  
2. `/register` — Account creation + Firestore user document  
3. `/forgot-password` — Firebase sendPasswordResetEmail  
4. `/reset-password` — OOB code handling  
5. `/verify-email` — Firebase sendEmailVerification  
6. `/access-denied` — 403 page  

### PHASE D — Product Catalog

1. Domain types: `Product`, `ProductVariant`, `Category`, `Collection` (Zod schemas)  
2. `/category/[slug]` — PLP with filter sidebar + mock data  
3. `/collections/new-arrivals` — New arrivals grid  
4. `/collections/[slug]` — Collection page  
5. `/collections` — All collections  
6. `/products/[slug]` — PDP with gallery, size selector, add-to-bag  
7. `/search` — Search results  

### PHASE E — Cart & Wishlist

1. Cart Zustand store (`CartStore`)  
2. `<CartDrawer />` slide-out  
3. `/bag` — Full cart page  
4. `/account/wishlist` — Wishlist page  

### PHASE F — Checkout & Payment

1. Checkout Zustand store  
2. `/checkout` — 3-step form (address → review → payment)  
3. Firebase Cloud Function: cart validation + order creation  
4. Firebase Cloud Function: Razorpay order creation  
5. Razorpay Checkout modal (client)  
6. Firebase Cloud Function: webhook handler (HMAC + idempotency)  
7. `/checkout/success` — Order confirmation  
8. `/checkout/failed` — Payment failure  

### PHASE G — Order & Account Pages

1. `/account` — Dashboard overview  
2. `/account/orders` — Order history  
3. `/account/orders/[orderId]` — Order timeline  
4. `/account/returns/[orderId]` — Initiate return  
5. `/account/profile` + `/account/addresses`  
6. `/orders` — Public order tracker (by ID)  

### PHASE H — Policy & Information Pages

1. `/about` — Brand story / sourcing manifesto  
2. `/shipping` — Shipping policy  
3. `/returns` — Return policy  
4. `/size-guide` — Size chart  
5. `/garment-care` — Care guide  
6. `/privacy` — DPDP Act privacy policy  
7. `/terms` — Terms of service  
8. `/contact` — Contact form  

### PHASE I — Admin Auth & Dashboard

1. `/admin/login` — Staff login  
2. Admin RBAC middleware (custom claims check)  
3. Admin layout with role-aware sidebar  
4. `/admin/products` + CRUD  
5. `/admin/inventory`  
6. `/admin/orders` + fulfillment  
7. `/admin/customers`  
8. `/admin/returns`  
9. `/admin/coupons`  
10. `/admin/analytics`  
11. `/admin/cms`  
12. `/admin/settings` + `/admin/staff`  

### PHASE J — Production Readiness

1. `robots.txt` + `sitemap.xml`  
2. Schema.org JSON-LD on PDP, category, homepage  
3. `generateMetadata` on all public pages  
4. Open Graph tags  
5. Cloud Functions directory scaffold + all functions  
6. Firebase Emulator test suite  
7. Accessibility audit (WCAG 2.2 AA)  
8. Core Web Vitals audit (LCP < 2.0s, INP < 150ms, CLS < 0.05)  

---

## 10. Page Count Summary

| Category | Total | Implemented | Scaffolded | Not Built |
|----------|-------|-------------|------------|-----------|
| Storefront structural | 4 | 4 ✅ | 0 | 0 |
| Homepage | 1 | 1 ✅ | 0 | 0 |
| Authentication | 6 | 5 ✅ | 0 | 1 🔴 |
| Product catalog | 8 | 8 ✅ | 0 | 0 |
| Account portal | 7 | 6 ✅ | 0 | 1 🔴 |
| Cart & checkout | 6 | 6 ✅ | 0 | 0 |
| Policy & info | 9 | 0 | 0 | 9 🔴 |
| Admin auth & layout | 2 | 0 | 1 🟡 | 1 🔴 |
| Admin modules | 20 | 0 | 0 | 20 🔴 |
| **TOTAL** | **63** | **30 ✅** | **1 🟡** | **32 🔴** |
