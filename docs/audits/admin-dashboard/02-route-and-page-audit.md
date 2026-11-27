# 02 — Route and Page Inventory Audit

> **Audit Document**: 02 of 09  
> **Target**: Every App Router Route under `src/app/admin/`  
> **Evaluation Criteria**: Route Existence, App Router File Path, Dynamic Segments, Redirect Aliases, Missing Routes, and Broken Links  
> **Status Classifications**: Fully Implemented, Redirect Alias, Broken Link (404), Missing Page

---

## 1. Complete Route Inventory Comparison Table

| Module | Expected Page Name | Actual App Router Path | Exists? | Implementation Status | Findings & Operational Notes |
| :--- | :--- | :--- | :---: | :--- | :--- |
| **Auth** | Staff Sign In Portal | `/admin/login` | Yes | Fully Implemented | RBAC gate with instant non-staff ejection; email & password authentication. |
| **Dashboard** | Operations Cockpit | `/admin` | Yes | Fully Implemented | Root administrative layout with KPI summary cards, recent orders, low-stock alerts. |
| **Catalog** | Product Master Table | `/admin/products` | Yes | Fully Implemented | Search, category filter, stock status filter, table pagination, status badges. |
| **Catalog** | Create Product | `/admin/products/new` | Yes | Fully Implemented | Dedicated full-page route. Size inventory allocation matrix, image upload. |
| **Catalog** | Product Details | `/admin/products/[productId]` | Yes | Fully Implemented | Dynamic route `[productId]`. Size breakdown table, GST breakdown, gallery showcase. |
| **Catalog** | Edit Product | `/admin/products/[productId]/edit`| Yes | Fully Implemented | Dynamic route `[productId]/edit`. Syncs existing fields, allows size stock adjustment. |
| **Categories**| Categories Master Table | `/admin/categories` | Yes | Fully Implemented | Hierarchy display, assigned garment counters, statutory GST rates. |
| **Categories**| Create Category | `/admin/categories/new` | Yes | Fully Implemented | Dedicated full-page route. Banner image upload, statutory GST rate selection. |
| **Categories**| Category Details | `/admin/categories/[categoryId]` | Yes | Fully Implemented | Dynamic route `[categoryId]`. Shows assigned products and category metadata. |
| **Categories**| Edit Category | `/admin/categories/[categoryId]/edit` | Yes | Fully Implemented | Dynamic route `[categoryId]/edit`. Allows updating title, GST rate, and banner. |
| **Collections**| Collections Master Table | `/admin/collections` | Yes | Fully Implemented | Seasonal lookbook campaigns table, hero banner previews, product count. |
| **Collections**| Create Collection | `/admin/collections/new` | Yes | Fully Implemented | Dedicated full-page route. 21:9 hero banner upload, narrative description. |
| **Collections**| Collection Details | `/admin/collections/[collectionId]` | Yes | Fully Implemented | Dynamic route `[collectionId]`. Shows assigned lookbook garments grid. |
| **Collections**| Edit Collection | `/admin/collections/[collectionId]/edit` | Yes | Fully Implemented | Dynamic route `[collectionId]/edit`. Allows updating campaign story and imagery. |
| **Inventory** | Vault Stock Overview | `/admin/inventory` | Yes | Fully Implemented | Master stock ledger with available/reserved/safety stock, stock valuation. |
| **Inventory** | Stock Adjustment Portal | `/admin/inventory/[sku]/adjust` | Yes | Fully Implemented | Dynamic route `[sku]/adjust`. Live delta computation, mandatory audit reason. |
| **Inventory** | Stock Movements Ledger | `/admin/inventory/movements` | Yes | Fully Implemented | Immutable transaction log from `public.stock_movements`, type filter. |
| **Inventory** | Quick Adjustments Hub | `/admin/inventory/adjustments` | Yes | Fully Implemented | Operational hub listing SKUs with direct adjustment actions. |
| **Inventory** | Low-Stock Alerts | `/admin/inventory/low-stock` | Yes | Fully Implemented | Alert view filtering SKUs where available stock ≤ safety stock. |
| **Procurement**| Vendors Master Registry | `/admin/procurement/vendors` | Yes | Fully Implemented | Supplier code, GSTIN, PAN, payment terms, contact info, status. |
| **Procurement**| Create Vendor | `/admin/procurement/vendors/new` | Yes | Fully Implemented | Dedicated full-page onboarding route. Statutory GSTIN/PAN and bank details. |
| **Procurement**| Vendor Dossier | `/admin/procurement/vendors/[vendorId]` | Yes | Fully Implemented | Dynamic route `[vendorId]`. Shows supplier coordinates and linked POs history. |
| **Procurement**| Edit Vendor | `/admin/procurement/vendors/[vendorId]/edit` | Yes | Fully Implemented | Dynamic route `[vendorId]/edit`. Updates payment terms, banking, and address. |
| **Procurement**| Purchase Orders Table | `/admin/procurement/purchase-orders` | Yes | Fully Implemented | PO number search, supplier filter, status filter, order grand totals. |
| **Procurement**| Create Purchase Order | `/admin/procurement/purchase-orders/new` | Yes | Fully Implemented | Dedicated full-page PO builder with dynamic line builder and live GST tax. |
| **Procurement**| Purchase Order Details | `/admin/procurement/purchase-orders/[poId]` | Yes | Fully Implemented | Dynamic route `[poId]`. Ordered vs received quantity line breakdown, linked GRNs. |
| **Procurement**| Goods Receipts Table | `/admin/procurement/goods-receipts` | Yes | Fully Implemented | Goods Receipt Notes (GRN) ledger with linked POs, intake notes. |
| **Procurement**| Create Goods Receipt | `/admin/procurement/goods-receipts/new` | Yes | Fully Implemented | Dedicated full-page QC intake form. Accepted, damaged, rejected line allocation. |
| **Procurement**| Goods Receipt Details | `/admin/procurement/goods-receipts/[grnId]` | Yes | Fully Implemented | Dynamic route `[grnId]`. Inspection record with line-by-line acceptance breakdown. |
| **Procurement**| Supplier Invoices | `/admin/supplier-invoices` | **No** | **Broken Link (404)** | Linked in Admin Sidebar navigation; database table exists, but route is missing! |
| **Procurement**| Supplier Payments | `/admin/supplier-payments` | **No** | **Broken Link (404)** | Linked in Admin Sidebar navigation; database table exists, but route is missing! |
| **Procurement**| Vendor Returns | `/admin/vendor-returns` | **No** | **Broken Link (404)** | Linked in Admin Sidebar navigation; database table exists, but route is missing! |
| **Procurement**| Procurement Reports | `/admin/procurement/reports` | Yes | Redirect / Alias | Renders procurement spend analytics (alias for `/admin/reports/procurement`). |
| **Orders** | All Orders Ledger | `/admin/orders` | Yes | Fully Implemented | Master sales table with status pills, customer name, total amount, pagination. |
| **Orders** | Order Dossier | `/admin/orders/[id]` | Yes | Fully Implemented | Dynamic route `[id]`. Ordered lines, delivery coordinates, timeline, pipeline actions. |
| **Orders** | Manual Dispatch / AWB | `/admin/orders/[id]/ship` | Yes | Fully Implemented | Dedicated full-page dispatch route. AWB number, courier partner, QC checkpoints. |
| **Orders** | Rule 46 Tax Invoice | `/admin/orders/[id]/invoice` | Yes | Fully Implemented | Dedicated full-page statutory GST invoice view and print-ready document. |
| **Customers** | Patron Directory | `/admin/customers` | Yes | Fully Implemented | Patron search, lifetime spend metrics, delivery risk indicators, status filters. |
| **Customers** | Patron Dossier | `/admin/customers/[id]` | Yes | Fully Implemented | Dynamic route `[id]`. Contact info, saved address book, complete purchase ledger. |
| **Customers** | Edit Patron Profile | `/admin/customers/[id]/edit` | Yes | Fully Implemented | Dedicated full-page edit route. Updates phone, status tier, and concierge notes. |
| **Finance** | Payments Master Ledger | `/admin/payments` | Yes | Fully Implemented | Financial cockpit with Razorpay transaction statuses, amounts, payment methods. |
| **Finance** | Customer Refunds | `/admin/refunds` | Yes | Fully Implemented | Refunds ledger showing claims, requested amounts, approval status, notes. |
| **Returns** | Returns Master Ledger | `/admin/returns` | Yes | Fully Implemented | Dispute claims table, customer photos, return reasons, status filters. |
| **Returns** | Return QC Dossier | `/admin/returns/[returnId]` | Yes | Fully Implemented | Dynamic route `[returnId]`. Line breakdown, photo previews, admin review notes. |
| **Returns** | Size Exchanges Ledger | `/admin/exchanges` | Yes | Fully Implemented | Tracks requested replacement sizes and exchange approval status. |
| **Marketing** | Campaigns Overview | `/admin/marketing` | Yes | Fully Implemented | Marketing cockpit with summary metrics, active coupons, and banners overview. |
| **Marketing** | Promotional Coupons | `/admin/marketing/coupons` | Yes | Fully Implemented | Coupons table with discount types, redemption counts, active status toggle. |
| **Marketing** | Create Coupon | `/admin/marketing/coupons/new` | Yes | Fully Implemented | Dedicated full-page coupon creation route with percentage/flat discounts. |
| **Marketing** | Sales Campaigns | `/admin/marketing/campaigns` | Yes | Fully Implemented | Lookbook campaigns table with scheduling bounds, storefront links, active toggle. |
| **Marketing** | Create Campaign | `/admin/marketing/campaigns/new` | Yes | Fully Implemented | Dedicated full-page campaign creation route with kebab-case slug generator. |
| **Marketing** | Merchandising Banners | `/admin/marketing/banners` | Yes | Fully Implemented | Carousel priority order, banner previews, destination links, active toggle. |
| **Marketing** | Create Banner | `/admin/marketing/banners/new` | Yes | Fully Implemented | Dedicated full-page banner creation route with 21:9 image upload to Storage. |
| **Reports** | Central Reports Hub | `/admin/reports` | Yes | Fully Implemented | Executive BI navigation center linking to all 7 operational report domains. |
| **Reports** | Sales Analytics | `/admin/reports/sales` | Yes | Fully Implemented | Daily commercial revenue trends, payment methods distribution, CSV export. |
| **Reports** | Order Trends | `/admin/reports/orders` | Yes | Fully Implemented | Fulfillment pipeline status distribution, state machine velocity metrics. |
| **Reports** | Product Performance | `/admin/reports/products` | Yes | Fully Implemented | SKU revenue velocity, size curve demand (XS-XL), low-stock depletion alarms. |
| **Reports** | Inventory Analytics | `/admin/reports/inventory` | Yes | Fully Implemented | Vault inventory valuation in INR, capital distribution across categories. |
| **Reports** | Customer Insights | `/admin/reports/customers` | Yes | Fully Implemented | Haute VIP patron cohorts, repeat purchase rate, customer retention metrics. |
| **Reports** | Financial P&L | `/admin/reports/finance` | Yes | Fully Implemented | Gross sales, net revenue, CGST/SGST/IGST tax split, Razorpay MDR fees. |
| **Reports** | Procurement Summary | `/admin/reports/procurement` | Yes | Fully Implemented | Artisan mill spend, PO commitments, open liabilities, GRN QC pass rates. |
| **Reports** | Executive BI Cockpit | `/admin/analytics` | Yes | Fully Implemented | Macro-performance metrics, commercial momentum charts, cross-domain health. |
| **Settings** | General Brand Settings | `/admin/settings/general` | Yes | Fully Implemented | Store name, corporate address, concierge lines, DPDP DPO, maintenance mode. |
| **Settings** | GST & Statutory Tax | `/admin/settings/tax` | Yes | Fully Implemented | Corporate GSTIN, state code 27, sequential invoice prefix, apparel tax slabs. |
| **Settings** | Shipping & Logistics | `/admin/settings/shipping` | Yes | Fully Implemented | Free shipping thresholds, express surcharges, 7-day return policy, couriers. |
| **Settings** | Payment Gateway | `/admin/settings/payments` | Yes | Fully Implemented | Razorpay test/live mode, auto-capture, 10-minute reservation TTL, webhooks. |
| **Settings** | Staff Accounts Directory| `/admin/staff` | Yes | Fully Implemented | Staff directory, role allocations, granular permissions, active status toggle. |
| **Settings** | Roles & Privileges | `/admin/roles` | Yes | Fully Implemented | Interactive RBAC inspector with 9 operational roles and 58 granular permissions. |
| **Settings** | Security Audit Logs | `/admin/audit-logs` | Yes | Fully Implemented | Immutable security audit trail with filters, search, JSON payload inspector. |
| **Settings** | Settings Hub | `/admin/settings` | Yes | Fully Implemented | Navigation hub routing to general, tax, shipping, and payment settings. |

---

## 2. Route Aliases & Redirect Pages

To maintain backward compatibility with previous route configurations, several root-level admin paths exist solely to issue Next.js redirects:

| Source Route | Target Destination | Implementation Mechanism | Notes |
| :--- | :--- | :--- | :--- |
| `/admin/vendors` | `/admin/procurement/vendors` | `next/navigation` `redirect()` | Consolidates vendors under procurement domain. |
| `/admin/purchase-orders`| `/admin/procurement/purchase-orders` | `next/navigation` `redirect()` | Consolidates POs under procurement domain. |
| `/admin/goods-receipts` | `/admin/procurement/goods-receipts` | `next/navigation` `redirect()` | Consolidates GRNs under procurement domain. |
| `/admin/coupons` | `/admin/marketing/coupons` | `next/navigation` `redirect()` | Consolidates coupons under marketing domain. |
| `/admin/coupons/new` | `/admin/marketing/coupons/new` | `next/navigation` `redirect()` | Consolidates coupon onboarding under marketing. |
| `/admin/cms` | `/admin/marketing/banners` | `next/navigation` `redirect()` | Consolidates banners under marketing domain. |

---

## 3. Critical Missing Routes & 404 Discrepancies

### A. Broken Navigation Links (Active 404s)
In `src/config/admin-navigation.ts`, the `procurement` group defines three menu items that currently lead to Next.js 404 pages:
1. **`/admin/supplier-invoices`**:
   - Navigation title: `Supplier Invoices` (Icon: `FileSpreadsheet`, Permission: `PROCUREMENT_VIEW`)
   - Issue: Target route directory `src/app/admin/supplier-invoices` does not exist.
2. **`/admin/supplier-payments`**:
   - Navigation title: `Supplier Payments` (Icon: `BadgeDollarSign`, Permission: `SUPPLIER_PAYMENT_RECORD`)
   - Issue: Target route directory `src/app/admin/supplier-payments` does not exist.
3. **`/admin/vendor-returns`**:
   - Navigation title: `Vendor Returns` (Icon: `PackageX`, Permission: `PROCUREMENT_VIEW`)
   - Issue: Target route directory `src/app/admin/vendor-returns` does not exist.

### B. Missing Edit Routes (Operations Gaps)
The approved modal policy mandates dedicated full-page routes for create and edit operations. While creation pages exist, several operational entities lack dedicated edit pages:
1. **`/admin/marketing/coupons/[couponId]/edit`**: Missing. Staff cannot edit discount amounts, usage limits, or validity dates after creation.
2. **`/admin/marketing/campaigns/[campaignId]/edit`**: Missing. Staff cannot adjust campaign schedule or landing routes after creation.
3. **`/admin/marketing/banners/[bannerId]/edit`**: Missing. Staff cannot update banner priority order or hero imagery after creation.
4. **`/admin/procurement/purchase-orders/[poId]/edit`**: Missing. Draft purchase order line quantities and costs cannot be adjusted before issuance.
5. **`/admin/staff/[id]/edit`**: Implemented as an inline top panel in `src/app/admin/staff/page.tsx` rather than a dedicated route.
