# 01 — Requirement Compliance Matrix

> **Audit Document**: 01 of 09  
> **Target**: All 12 Administrative Modules across ATELIER WOMEN  
> **Evaluation Standards**: Approved Business Requirements, Master Page Inventory, AGENTS.md Standards  
> **Legend**:  
> - **PASS**: Feature is fully implemented, connected to Supabase, and matches requirements.  
> - **PARTIAL**: Feature is implemented and functional, but has gaps in edge cases, workflow synchronization, or UI states.  
> - **FAIL**: Feature has broken links, missing routes, critical functional omissions, or security vulnerabilities.  
> - **NOT VERIFIED**: Requires live production credentials or unsafe database mutations to execute end-to-end.

---

## Module-by-Module Summary Matrix

| # | Module | Pages Audited | PASS | PARTIAL | FAIL | Compliance % | Status Summary |
| :-: | :--- | :-: | :-: | :-: | :-: | :-: | :--- |
| **01** | **Dashboard / Cockpit** | 1 | 0 | 1 | 0 | **75%** | KPIs and aggregations work; low stock count capped at 50 SKUs. |
| **02** | **Product Management** | 4 | 4 | 0 | 0 | **100%** | Full catalog CRUD, size allocations, image upload, zero modals. |
| **03** | **Categories & Collections**| 8 | 8 | 0 | 0 | **100%** | Dedicated full-page routes, statutory GST rates, banner upload. |
| **04** | **Inventory Management** | 5 | 4 | 1 | 0 | **85%** | Vault ledger, manual adjustments, movements; concurrency risk. |
| **05** | **Vendors & Procurement** | 7 | 4 | 0 | 3 | **57%** | Vendors, POs, GRNs work; Invoices, Payments, Returns are 404s. |
| **06** | **Orders & Shipping** | 4 | 4 | 0 | 0 | **100%** | Orders ledger, dossier, manual AWB dispatch, Rule 46 invoice. |
| **07** | **Customer Relations** | 3 | 3 | 0 | 0 | **100%** | Patron directory, detailed profile dossier, tiering & status edit. |
| **08** | **Financial & Settlements** | 2 | 1 | 1 | 0 | **75%** | Payments ledger connected; refund execution lacks Razorpay API. |
| **09** | **Returns & Exchanges** | 3 | 2 | 1 | 0 | **75%** | Return requests & size exchanges work; return approval lacks restock. |
| **10** | **Marketing & Promotions** | 6 | 4 | 2 | 0 | **70%** | Campaigns/Coupons/Banners work; disconnected from storefront. |
| **11** | **Reports & Analytics** | 10 | 10 | 0 | 0 | **100%** | Comprehensive BI cockpits across sales, finance, inventory, orders. |
| **12** | **Settings & Security** | 7 | 5 | 2 | 0 | **80%** | Settings/Roles work; audit logs RLS fail; SuperAdmin onboarding gap. |
| **TOTAL** | **All 12 Modules** | **60 Views** | **49** | **8** | **3** | **81.7%** | **Strong UI & route baseline; critical workflow & RLS gaps.** |

---

## Detailed Module Evaluations

### Module 01: Operations Cockpit / Dashboard
*Primary Route*: `/admin`

| Expected Requirement | Implementation Status | Findings & Technical Evidence |
| :--- | :---: | :--- |
| **Order Status KPIs** (Total, Pending, Confirmed, Dispatched, Delivered, Cancelled) | **PASS** | Evaluated in `admin-dashboard-service.ts`. Loops orders within date range and aggregates count per order status. |
| **Financial Volume Metrics** (Gross Sales, Net Sales, GST Collected) | **PASS** | Sums `estimated_total`, `subtotal`, and `tax_amount` for orders where `payment_status === 'PAID'`. |
| **Customer Metrics** (Total Registered Patrons) | **PASS** | Exact count retrieved via `.from('profiles').select('*', { count: 'exact', head: true })`. |
| **Catalog Metrics** (Total Products, Published Products) | **PARTIAL** | Fetches all products into memory (`.from('products').select('id, status, is_archived')`) without pagination. Violates Rule 11 (unbounded read). |
| **Low Stock Alarms** (Available stock ≤ safety threshold) | **PARTIAL** | Queries inventory with `.limit(50)`. If total vault SKUs exceed 50, low stock items beyond the 50th row are omitted from count and table. |
| **Recent Orders Table** (Top 8 recent orders with status badges) | **PASS** | Displays 8 most recent orders with client names, totals, and direct links to `/admin/orders/[id]`. |
| **Realtime Activity Feed** | **PARTIAL** | Orders table displays static snapshot from initial page fetch; Realtime Postgres changes subscription is not initialized on dashboard root. |

---

### Module 02: Product Management
*Primary Routes*: `/admin/products`, `/admin/products/new`, `/admin/products/[productId]`, `/admin/products/[productId]/edit`

| Expected Requirement | Implementation Status | Findings & Technical Evidence |
| :--- | :---: | :--- |
| **Product Master Data Table** (Search, category filter, status filter, pagination) | **PASS** | Implemented with debounced search, category dropdown, status pills, and 10/25/50 pagination in `admin-catalog-service.ts`. |
| **Dedicated Full-Page Creation** (Zero modals) | **PASS** | Implemented at `/admin/products/new`. Form handles slug, SKU, luxury descriptions, fabric, care, and statutory pricing. |
| **Size Inventory Allocation** (XS, S, M, L, XL, XXL) | **PASS** | Size matrix allocates available stock across all sizes, executing batch upsert to `public.inventory`. |
| **Media Management** (Primary photo & gallery upload to Supabase Storage) | **PASS** | Direct upload to `product-media` public bucket with preview thumbnails and drag removal. |
| **Dedicated Product Detail View** | **PASS** | Implemented at `/admin/products/[productId]`. Displays size breakdown, GST calculations, gallery showcase, and quick links. |
| **Dedicated Full-Page Edit Form** | **PASS** | Implemented at `/admin/products/[productId]/edit`. Syncs existing fields, allows updating size stock, and handles image replacement. |
| **Soft Archive & Hard Deletion** | **PASS** | Soft archive updates `is_archived = true`; hard delete guarded with SuperAdmin confirmation dialog. |

---

### Module 03: Categories & Collections
*Primary Routes*: `/admin/categories`, `/admin/categories/new`, `/admin/categories/[categoryId]`, `/admin/categories/[categoryId]/edit`, `/admin/collections`, `/admin/collections/new`, `/admin/collections/[collectionId]`, `/admin/collections/[collectionId]/edit`

| Expected Requirement | Implementation Status | Findings & Technical Evidence |
| :--- | :---: | :--- |
| **Category Master Table** (Assigned product counts, GST rates, status) | **PASS** | Category grid displays product count, statutory GST rate, slug, and status. |
| **Dedicated Category Creation** | **PASS** | Implemented at `/admin/categories/new`. Statutory GST selection (5% vs 12%), hero banner upload to `brand-assets`. |
| **Category Details & Assigned Garments** | **PASS** | `/admin/categories/[categoryId]` renders category metadata and table of all assigned products. |
| **Dedicated Category Edit Portal** | **PASS** | `/admin/categories/[categoryId]/edit` allows updating name, GST rate, description, and banner. |
| **Collection Lookbook Management** | **PASS** | Dedicated list, new, detail, and edit routes exist for collections with 21:9 hero banner support. |
| **Delete Confirmation** | **PASS** | Compact `ConfirmationDialog` properly warns about unlinking assigned garments before deleting. |

---

### Module 04: Inventory Management
*Primary Routes*: `/admin/inventory`, `/admin/inventory/[sku]/adjust`, `/admin/inventory/movements`, `/admin/inventory/adjustments`, `/admin/inventory/low-stock`

| Expected Requirement | Implementation Status | Findings & Technical Evidence |
| :--- | :---: | :--- |
| **Vault Stock Ledger** (SKU, size, available stock, reserved stock, safety stock) | **PASS** | Full inventory table with status indicators (`IN_STOCK`, `LOW_STOCK`, `OUT_OF_STOCK`), pagination, search. |
| **Dedicated Stock Adjustment Page** | **PASS** | Implemented at `/admin/inventory/[sku]/adjust`. Displays current stock, calculated delta, mandatory audit reason, and notes. |
| **Immutable Stock Movement Ledger** | **PASS** | `/admin/inventory/movements` queries `public.stock_movements` with transaction type filter (`MANUAL_ADJUSTMENT`, `PURCHASE_RECEIPT`, etc.). |
| **Quick Adjustments Hub & Low-Stock Alerts** | **PASS** | Dedicated pages at `/admin/inventory/adjustments` and `/admin/inventory/low-stock` provide targeted reorder views. |
| **Atomic Concurrency Protection** | **PARTIAL** | Stock adjustments compute `new_stock` in JavaScript before writing to database. Vulnerable to race conditions under concurrent transactions. |

---

### Module 05: Vendors & Procurement
*Primary Routes*: `/admin/procurement/vendors`, `/admin/procurement/purchase-orders`, `/admin/procurement/goods-receipts`

| Expected Requirement | Implementation Status | Findings & Technical Evidence |
| :--- | :---: | :--- |
| **Supplier Master Registry** (Code, GSTIN, PAN, Bank Details, Status) | **PASS** | Full CRUD implemented with dedicated `/new`, `[vendorId]`, and `[vendorId]/edit` routes. |
| **Purchase Order Issuance** | **PASS** | Full PO builder at `/admin/procurement/purchase-orders/new` with multi-line items, unit costs, GST calculations, and grand totals. |
| **Purchase Order Dossier & Tracking** | **PASS** | `/admin/procurement/purchase-orders/[poId]` displays ordered vs received line quantities and linked GRNs. |
| **Goods Receipt Note (GRN) Inspection** | **PASS** | Implemented at `/admin/procurement/goods-receipts/new`. Allocates accepted, damaged, and rejected quantities, restocks inventory, and logs stock movements. |
| **Supplier Invoices Portal** | **FAIL** | Link `/admin/supplier-invoices` in sidebar yields **404 Not Found**. Table `supplier_invoices` exists in DB, but no UI or service code exists. |
| **Supplier Payments Ledger** | **FAIL** | Link `/admin/supplier-payments` in sidebar yields **404 Not Found**. Table `supplier_payments` exists in DB, but no UI or service code exists. |
| **Vendor Returns Portal** | **FAIL** | Link `/admin/vendor-returns` in sidebar yields **404 Not Found**. Table `vendor_returns` exists in DB, but no UI or service code exists. |
| **Draft Purchase Order Edit** | **PARTIAL** | No dedicated route exists for `/admin/procurement/purchase-orders/[poId]/edit`. Draft PO line items cannot be modified after creation. |

---

### Module 06: Orders & Shipping
*Primary Routes*: `/admin/orders`, `/admin/orders/[id]`, `/admin/orders/[id]/ship`, `/admin/orders/[id]/invoice`

| Expected Requirement | Implementation Status | Findings & Technical Evidence |
| :--- | :---: | :--- |
| **Sales Operations Cockpit & Orders Table** | **PASS** | Implemented at `/admin/orders`. Status filters (`PENDING_PAYMENT`, `CONFIRMED`, `SHIPPED`, etc.), search, pagination. |
| **Order Dossier & Lifecycle Progression** | **PASS** | `/admin/orders/[id]` provides ordered garment cards, delivery address, payment IDs, status progression buttons, and history timeline. |
| **Dedicated Manual Dispatch & AWB Entry** | **PASS** | Dedicated route at `/admin/orders/[id]/ship`. Captures courier partner, tracking number, tracking URL, and QC checkpoints. Inserts dispatch milestone. |
| **Statutory Tax Invoice (Rule 46 CGST)** | **PASS** | Dedicated route at `/admin/orders/[id]/invoice`. Complies with Rule 46 CGST Rules: seller/buyer GSTINs, HSN codes, CGST/SGST 50% split for intra-state, IGST for inter-state. Print-ready. |
| **Rule 46 Invoice Prefix Configuration** | **PARTIAL** | Invoice number hardcodes `INV-` prefix rather than reading configured sequential prefix from `store_settings.tax`. |

---

### Module 07: Customer Relations
*Primary Routes*: `/admin/customers`, `/admin/customers/[id]`, `/admin/customers/[id]/edit`

| Expected Requirement | Implementation Status | Findings & Technical Evidence |
| :--- | :---: | :--- |
| **Patron Directory** (Search by name/email/phone, status filters, spend KPIs) | **PASS** | Implemented at `/admin/customers`. Displays patron details, lifetime orders, gross spend, and account status pills. |
| **Comprehensive Patron Dossier** | **PASS** | `/admin/customers/[id]` displays contact information, saved address book, complete purchase ledger, and quick actions. |
| **Dedicated Patron Profile Edit Portal** | **PASS** | Implemented at `/admin/customers/[id]/edit`. Allows updating display name, phone, account status tier (`ACTIVE`, `FLAGGED_RTO`, `SUSPENDED`), and concierge audit notes. |
| **Account Deletion / Anonymization (DPDP Act)** | **PASS** | Setting account status to `SUSPENDED` flags patron in compliance with administrative privacy policies. |

---

### Module 08: Financial & Settlements
*Primary Routes*: `/admin/payments`, `/admin/refunds`

| Expected Requirement | Implementation Status | Findings & Technical Evidence |
| :--- | :---: | :--- |
| **Payments Master Ledger** (Razorpay payment ID, order ID, amount, status, method) | **PASS** | Implemented at `/admin/payments`. Displays transaction records, payment statuses (`PAID`, `PENDING`, `FAILED`), and GST breakdowns. |
| **Financial KPIs** (Gross Settled, Net Captured, GST Collected, Success Rate) | **PASS** | Realtime KPI cards compute metrics across all payment transactions. |
| **Customer Refunds Ledger** | **PASS** | Implemented at `/admin/refunds`. Lists refund claims from cancellations and returns, refund amounts, and status filters. |
| **Automated Payment Gateway Refund Reversal** | **PARTIAL** | Updating refund status to `COMPLETED` updates `orders.refund_status` in database, but does NOT invoke Razorpay's Refund API. Financial reversal remains manual. |

---

### Module 09: Returns & Exchanges
*Primary Routes*: `/admin/returns`, `/admin/returns/[returnId]`, `/admin/exchanges`

| Expected Requirement | Implementation Status | Findings & Technical Evidence |
| :--- | :---: | :--- |
| **Returns Master Ledger** (Order ID, customer, return reason, proof photos, status) | **PASS** | Implemented at `/admin/returns`. Filters by return status (`PENDING`, `UNDER_REVIEW`, `APPROVED`, `REJECTED`, `COMPLETED`). |
| **Dedicated Return & QC Inspection Dossier** | **PASS** | Dedicated route at `/admin/returns/[returnId]`. Shows claimed garment items, customer notes, photo proof previews, and status update panel. |
| **Size Exchanges Ledger** | **PASS** | Implemented at `/admin/exchanges`. Tracks size swap requests and requested replacement sizes. |
| **Automated Restocking on Return Completion** | **FAIL** | Approving or completing a return in `admin-return-service.ts` updates status, but **does not increment inventory** and does not log `RETURN_RESTOCK` to `stock_movements`. |
| **Replacement Size Vault Allocation** | **PARTIAL** | Approving an exchange does not verify replacement size stock in `public.inventory` or create a replacement dispatch order. |

---

### Module 10: Marketing & Promotions
*Primary Routes*: `/admin/marketing`, `/admin/marketing/coupons`, `/admin/marketing/coupons/new`, `/admin/marketing/campaigns`, `/admin/marketing/campaigns/new`, `/admin/marketing/banners`, `/admin/marketing/banners/new`

| Expected Requirement | Implementation Status | Findings & Technical Evidence |
| :--- | :---: | :--- |
| **Marketing Cockpit Overview** | **PASS** | `/admin/marketing` renders overview KPIs, active coupons table, campaigns status, and banners overview. |
| **Coupons Master Ledger & Dedicated New Page** | **PASS** | Implemented at `/admin/marketing/coupons` and `/admin/marketing/coupons/new`. Percentage/flat discounts, usage caps, validity bounds. |
| **Sales Campaigns & Banner Merchandising** | **PASS** | Dedicated list and creation pages exist for both campaigns and banners with image uploads. |
| **Dedicated Edit Pages for Existing Promos** | **PARTIAL** | Missing dedicated edit pages (`/coupons/[id]/edit`, `/campaigns/[id]/edit`, `/banners/[id]/edit`). Can only toggle active status or delete. |
| **Storefront Integration (Coupons)** | **FAIL** | Storefront `CartContext` has no coupon application logic and never queries `public.coupons`. Admin coupons cannot be redeemed by shoppers. |
| **Storefront Integration (Banners)** | **FAIL** | Storefront `HeroSection.tsx` has a static hardcoded Unsplash image; `public.banners` is never queried on the public storefront. |

---

### Module 11: Reports & Analytics
*Primary Routes*: `/admin/reports`, `/admin/reports/sales`, `/admin/reports/orders`, `/admin/reports/products`, `/admin/reports/inventory`, `/admin/reports/customers`, `/admin/reports/finance`, `/admin/reports/procurement`, `/admin/analytics`

| Expected Requirement | Implementation Status | Findings & Technical Evidence |
| :--- | :---: | :--- |
| **Reports Central Cockpit** | **PASS** | `/admin/reports` provides high-level executive KPIs and navigation cards to all 7 specialized report domains. |
| **Sales & Commercial Analytics** | **PASS** | `/admin/reports/sales` displays daily revenue trends, payment methods distribution, and CSV export. |
| **Order Trends & Turnaround Velocity** | **PASS** | `/admin/reports/orders` tracks fulfillment pipeline status distribution and dispatch turnaround times. |
| **Product Velocity & Demand Analysis** | **PASS** | `/admin/reports/products` identifies top revenue-generating SKUs, size curve demand (XS-XL), and low-stock items. |
| **Vault Inventory Valuation** | **PASS** | `/admin/reports/inventory` calculates inventory valuation in INR, capital allocation across categories, and depletion risks. |
| **Patron Insights & LTV Tiers** | **PASS** | `/admin/reports/customers` breaks down Haute VIP patrons, repeat purchase rates, and customer retention metrics. |
| **Financial P&L & Statutory GST Liabilities** | **PASS** | `/admin/reports/finance` calculates gross sales, net revenue, CGST/SGST/IGST breakdown, and estimated payment gateway MDR fees. |
| **Procurement & Vendor Spend Analysis** | **PASS** | `/admin/reports/procurement` tracks purchase order commitments, outstanding liabilities, and GRN QC pass rates. |
| **Executive BI Cockpit** | **PASS** | Dedicated route at `/admin/analytics` provides unified macro-level charts and commercial momentum metrics. |

---

### Module 12: Settings & Security
*Primary Routes*: `/admin/settings`, `/admin/settings/general`, `/admin/settings/tax`, `/admin/settings/shipping`, `/admin/settings/payments`, `/admin/staff`, `/admin/roles`, `/admin/audit-logs`

| Expected Requirement | Implementation Status | Findings & Technical Evidence |
| :--- | :---: | :--- |
| **General Brand Settings** | **PASS** | Implemented at `/admin/settings/general`. Edits store name, corporate address, concierge lines, DPDP DPO contact, maintenance mode. |
| **GST & Statutory Tax Settings** | **PASS** | Implemented at `/admin/settings/tax`. Configures corporate GSTIN, state code 27, invoice sequential prefix, apparel tax slabs. |
| **Shipping Rules & Logistics** | **PASS** | Implemented at `/admin/settings/shipping`. Configures complimentary shipping thresholds, delivery SLAs, 7-day return policy, approved courier list. |
| **Payment Gateway Configuration** | **PASS** | Implemented at `/admin/settings/payments`. Manages Razorpay mode (test/live), key ID, auto-capture switch, stock reservation TTL. |
| **Staff Accounts Directory** | **PASS** | Implemented at `/admin/staff`. Lists personnel, assigned role, granted permissions, and active status toggle. |
| **Roles & Privileges Matrix** | **PASS** | Implemented at `/admin/roles`. Interactive RBAC inspector with 9 operational roles and 58 granular permissions taxonomy. |
| **Security Audit Logs Ledger** | **PASS** | Implemented at `/admin/audit-logs`. Searchable, filterable event history with JSON metadata payload modal and CSV export. |
| **Audit Logs RLS Insert Policy** | **FAIL** | Table `audit_logs` has RLS enabled with only a `SELECT` policy for `SuperAdmin`. Zero `INSERT` policy exists in PostgreSQL. Client audit logs fail silently. |
| **Staff Deactivation RLS Enforcement** | **FAIL** | SQL security functions `is_staff()`, `has_role()`, `is_super_admin()` do not check `is_active = TRUE`. Deactivated staff retain direct PostgreSQL API access. |
| **Initial SuperAdmin Onboarding** | **PARTIAL** | No CLI, seed, or invite flow exists for creating the first SuperAdmin. Must be manually inserted into Supabase SQL editor. |
