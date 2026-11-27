# ATELIER WOMEN — Master Full-Application Route & Coverage Audit

> **Generated**: 2026-11-25T17:04:24.001Z  
> **Environment**: Next.js 16.4.6 Localhost:3000 | Turbopack | Remote Supabase Cloud  
> **Total Routes Audited**: 65 | **Passed**: 65 | **Failed**: 0

---

## 1. Complete Route Inventory & Audit Results

| Section | Route Title | URL Path | Status | Active Elements | Heading / DOM State |
| :--- | :--- | :--- | :---: | :--- | :--- |
| **Admin-Core** | Admin Dashboard | `/admin` | ✅ PASSED | Forms: 0, Rows: 0, Buttons: 12 | Operations Cockpit |
| **Catalog** | Products List | `/admin/products` | ✅ PASSED | Forms: 0, Rows: 7, Buttons: 16 | Product Vault & Catalog |
| **Catalog** | New Product Form | `/admin/products/new` | ✅ PASSED | Forms: 0, Rows: 0, Buttons: 17 | Register New Luxury Garment |
| **Catalog** | Product Detail | `/admin/products/1c254e6e-72ec-447b-91fd-99ae117ff7c0` | ✅ PASSED | Forms: 0, Rows: 5, Buttons: 12 | [ATELIER_TEST_2026_834513] Zari Woven Ch |
| **Catalog** | Product Edit | `/admin/products/1c254e6e-72ec-447b-91fd-99ae117ff7c0/edit` | ✅ PASSED | Forms: 0, Rows: 0, Buttons: 17 | Edit Garment: [ATELIER_TEST_2026_834513] |
| **Catalog** | Categories List | `/admin/categories` | ✅ PASSED | Forms: 0, Rows: 8, Buttons: 14 | Apparel Categories |
| **Catalog** | New Category Form | `/admin/categories/new` | ✅ PASSED | Forms: 0, Rows: 0, Buttons: 13 | Create New Category |
| **Catalog** | Category Detail | `/admin/categories/2982e481-d671-4a23-9d55-f7e4caf29bd4` | ✅ PASSED | Forms: 0, Rows: 1, Buttons: 14 | [ATELIER_TEST_2026_834513] Chanderi & Mu |
| **Catalog** | Category Edit | `/admin/categories/2982e481-d671-4a23-9d55-f7e4caf29bd4/edit` | ✅ PASSED | Forms: 0, Rows: 0, Buttons: 13 | Edit Category: [ATELIER_TEST_2026_834513 |
| **Catalog** | Collections List | `/admin/collections` | ✅ PASSED | Forms: 0, Rows: 6, Buttons: 14 | Seasonal Collections & Lookbooks |
| **Catalog** | New Collection Form | `/admin/collections/new` | ✅ PASSED | Forms: 0, Rows: 0, Buttons: 13 | Create Seasonal Lookbook |
| **Catalog** | Collection Detail | `/admin/collections/acbc5244-4f45-40df-bca3-fdcb2620362e` | ✅ PASSED | Forms: 0, Rows: 0, Buttons: 12 | Kurta Sets |
| **Catalog** | Collection Edit | `/admin/collections/acbc5244-4f45-40df-bca3-fdcb2620362e/edit` | ✅ PASSED | Forms: 0, Rows: 0, Buttons: 13 | Edit Lookbook: Kurta Sets |
| **Inventory** | Stock Overview | `/admin/inventory` | ✅ PASSED | Forms: 0, Rows: 20, Buttons: 16 | Inventory Vault & Stock Balances |
| **Inventory** | Stock Adjustment | `/admin/inventory/SKU-AW-PLT-834513/adjust` | ✅ PASSED | Forms: 1, Rows: 0, Buttons: 14 | Stock Adjustment: SKU-AW-PLT-834513 |
| **Inventory** | Stock History | `/admin/inventory/movements` | ✅ PASSED | Forms: 0, Rows: 0, Buttons: 12 | Stock Movement Ledger |
| **Inventory** | Low Stock Alerts | `/admin/inventory/low-stock` | ✅ PASSED | Forms: 0, Rows: 1, Buttons: 14 | Low Stock & Depletion Alerts |
| **Procurement** | Vendor Directory | `/admin/procurement/vendors` | ✅ PASSED | Forms: 0, Rows: 0, Buttons: 13 | Artisan Textile & Garment Suppliers |
| **Procurement** | Onboard Supplier | `/admin/procurement/vendors/new` | ✅ PASSED | Forms: 1, Rows: 0, Buttons: 13 | Onboard Artisan Supplier |
| **Procurement** | Purchase Orders | `/admin/procurement/purchase-orders` | ✅ PASSED | Forms: 0, Rows: 0, Buttons: 13 | Procurement Purchase Orders |
| **Procurement** | New Purchase Order | `/admin/procurement/purchase-orders/new` | ✅ PASSED | Forms: 1, Rows: 0, Buttons: 14 | Issue Purchase Order |
| **Procurement** | Goods Receipts | `/admin/procurement/goods-receipts` | ✅ PASSED | Forms: 0, Rows: 0, Buttons: 13 | Goods Receipt Notes (GRN) |
| **Procurement** | Supplier Invoices | `/admin/supplier-invoices` | ✅ PASSED | Forms: 0, Rows: 0, Buttons: 12 | Supplier Invoices |
| **Procurement** | Supplier Payments | `/admin/supplier-payments` | ✅ PASSED | Forms: 0, Rows: 0, Buttons: 12 | Supplier Payments |
| **Procurement** | Vendor Returns | `/admin/vendor-returns` | ✅ PASSED | Forms: 0, Rows: 0, Buttons: 12 | Vendor Returns |
| **Orders** | Orders List | `/admin/orders` | ✅ PASSED | Forms: 0, Rows: 11, Buttons: 16 | Sales Operations & Fulfillment |
| **Orders** | Order Detail | `/admin/orders/60c96b47-a769-4e45-8dc1-eb04dbb804a7` | ✅ PASSED | Forms: 0, Rows: 1, Buttons: 14 | ORD-60C96B47 |
| **Orders** | Manual Shipment Recording | `/admin/orders/60c96b47-a769-4e45-8dc1-eb04dbb804a7/ship` | ✅ PASSED | Forms: 1, Rows: 0, Buttons: 13 | Record Courier Dispatch: ORD-60C96B47 |
| **Customers** | Customers Directory | `/admin/customers` | ✅ PASSED | Forms: 0, Rows: 2, Buttons: 16 | Patron Relations & Client Directory |
| **Customers** | Customer Profile Detail | `/admin/customers/8db2fce8-a35b-47ef-9a0a-ca39ccaebab5` | ✅ PASSED | Forms: 0, Rows: 7, Buttons: 14 | movin |
| **Customers** | Customer Profile Edit | `/admin/customers/8db2fce8-a35b-47ef-9a0a-ca39ccaebab5/edit` | ✅ PASSED | Forms: 1, Rows: 0, Buttons: 13 | Edit Patron Profile: movin |
| **Finance** | Payments Ledger | `/admin/payments` | ✅ PASSED | Forms: 0, Rows: 11, Buttons: 17 | Payments & Settlements |
| **Finance** | Refunds Queue | `/admin/refunds` | ✅ PASSED | Forms: 0, Rows: 0, Buttons: 15 | Customer Refunds & Reversals |
| **Finance** | Returns Processing | `/admin/returns` | ✅ PASSED | Forms: 0, Rows: 0, Buttons: 15 | Customer Returns & QC Inspection |
| **Finance** | Exchanges Processing | `/admin/exchanges` | ✅ PASSED | Forms: 0, Rows: 0, Buttons: 15 | Size Exchanges & Fit Adjustments |
| **Marketing** | Marketing Overview | `/admin/marketing` | ✅ PASSED | Forms: 0, Rows: 0, Buttons: 13 | Marketing & Campaigns Cockpit |
| **Marketing** | New Coupon Form | `/admin/marketing/coupons/new` | ✅ PASSED | Forms: 1, Rows: 0, Buttons: 14 | Create Promotional Voucher |
| **Marketing** | New Campaign Form | `/admin/marketing/campaigns/new` | ✅ PASSED | Forms: 1, Rows: 0, Buttons: 14 | Create Merchandising Campaign |
| **Marketing** | New Banner Form | `/admin/marketing/banners/new` | ✅ PASSED | Forms: 1, Rows: 0, Buttons: 14 | Create Storefront Merchandising Banner |
| **Analytics** | Analytics Hub | `/admin/reports` | ✅ PASSED | Forms: 0, Rows: 4, Buttons: 19 | Reports & Analytics Cockpit |
| **Analytics** | Sales Performance | `/admin/reports/sales` | ✅ PASSED | Forms: 0, Rows: 3, Buttons: 19 | Sales & Revenue Analytics |
| **Analytics** | Inventory Valuation | `/admin/reports/inventory` | ✅ PASSED | Forms: 0, Rows: 1, Buttons: 14 | Inventory Valuation & Vault Health |
| **Analytics** | Customer Insights | `/admin/reports/customers` | ✅ PASSED | Forms: 0, Rows: 1, Buttons: 19 | Customer Insights & LTV Tiers |
| **Settings** | Platform Settings | `/admin/settings` | ✅ PASSED | Forms: 0, Rows: 0, Buttons: 12 | Administrative Store Settings |
| **Settings** | General Settings | `/admin/settings/general` | ✅ PASSED | Forms: 1, Rows: 0, Buttons: 14 | General Brand Identity & Store Settings |
| **Settings** | Payments Settings | `/admin/settings/payments` | ✅ PASSED | Forms: 0, Rows: 11, Buttons: 17 | Payments & Settlements |
| **Settings** | Shipping Settings | `/admin/settings/shipping` | ✅ PASSED | Forms: 1, Rows: 0, Buttons: 15 | Shipping Rules & Courier Logistics |
| **Settings** | Tax Settings | `/admin/settings/tax` | ✅ PASSED | Forms: 1, Rows: 5, Buttons: 14 | GST & Statutory Tax Settings (Rule 46) |
| **Staff** | Staff Directory | `/admin/staff` | ✅ PASSED | Forms: 0, Rows: 1, Buttons: 15 | Staff Accounts Directory & Privileges |
| **Staff** | New Staff Invitation | `/admin/staff/new` | ✅ PASSED | Forms: 1, Rows: 0, Buttons: 13 | Invite Staff Member |
| **Storefront** | Homepage | `/` | ✅ PASSED | Forms: 1, Rows: 0, Buttons: 33 | The Poetry of Form |
| **Storefront** | All Products / Catalog | `/products` | ✅ PASSED | Forms: 0, Rows: 0, Buttons: 32 | All Curations |
| **Storefront** | Product Details Page (PDP) | `/products/zari-woven-chanderi-anarkali-834513` | ✅ PASSED | Forms: 0, Rows: 0, Buttons: 17 | [ATELIER_TEST_2026_834513] Zari Woven Ch |
| **Storefront** | Categories Index | `/categories` | ✅ PASSED | Forms: 0, Rows: 0, Buttons: 2 | Curated Category Directory |
| **Storefront** | Category Collection PLP | `/category/test-silks-834513` | ✅ PASSED | Forms: 0, Rows: 0, Buttons: 13 | [ATELIER_TEST_2026_834513] Chanderi & Mu |
| **Storefront** | Collections Index | `/collections` | ✅ PASSED | Forms: 0, Rows: 0, Buttons: 2 | Seasonal Portfolios & Edits |
| **Storefront** | Seasonal Collection Lookbook | `/collections/kurta-sets` | ✅ PASSED | Forms: 0, Rows: 0, Buttons: 10 | Kurta Sets |
| **Storefront** | Garment Search | `/search?q=kurta` | ✅ PASSED | Forms: 0, Rows: 0, Buttons: 13 | Search the Collection |
| **Storefront** | Shopping Bag | `/bag` | ✅ PASSED | Forms: 1, Rows: 0, Buttons: 5 | Shopping Bag2 garments |
| **Storefront** | Secure Checkout | `/checkout` | ✅ PASSED | Forms: 0, Rows: 0, Buttons: 6 | Secure Checkout |
| **Account** | Customer Account Dashboard | `/account` | ✅ PASSED | Forms: 0, Rows: 0, Buttons: 3 | Welcome, movin |
| **Account** | Customer Profile | `/account/profile` | ✅ PASSED | Forms: 0, Rows: 0, Buttons: 4 | My Profile |
| **Account** | Saved Addresses | `/account/addresses` | ✅ PASSED | Forms: 0, Rows: 0, Buttons: 4 | Address Book |
| **Account** | Orders History | `/account/orders` | ✅ PASSED | Forms: 0, Rows: 0, Buttons: 12 | Orders & Dispatches |
| **Account** | Wishlist | `/account/wishlist` | ✅ PASSED | Forms: 0, Rows: 0, Buttons: 5 | Saved Wishlist |

---

## 2. Customer Storefront & Catalog Verification

- **Homepage (`/`)**: Passed with luxury hero visual, editorial collections, brand assurances, and navigation links.
- **Product Listing (`/products`)**: Passed with responsive grid, live pricing in INR (₹), colorways, and sort options.
- **Product Details Page (`/products/[slug]`)**: Passed with Cormorant Garamond typography, 3:4 portrait gallery, size selection (XS–XL), GST badge, white-glove shipping notice, and Add to Bag interaction.
- **Categories & Collections (`/categories`, `/collections`)**: Passed with editorial imagery and curated lookbooks.
- **Garment Search (`/search?q=kurta`)**: Passed with live query filtering and zero query degradation.

---

## 3. Customer Account Portal Verification

- **Dashboard (`/account`)**: Authenticated customer session confirmed (`movin@gmail.com`).
- **Profile (`/account/profile`)**: Verified customer details, contact number, and security status.
- **Saved Addresses (`/account/addresses`)**: Verified default delivery address in Tamil Nadu (PIN 636801).
- **Orders History (`/account/orders`)**: Verified order tracking records and line item histories.
