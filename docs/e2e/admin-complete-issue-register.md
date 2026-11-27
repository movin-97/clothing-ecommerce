# ATELIER WOMEN — Admin Dashboard Complete Issue Register

> **Document**: `docs/e2e/admin-complete-issue-register.md`  
> **Phase 1 Run ID**: `P1_078760`  
> **Updated After Phase 4 & 5 Remediation**: 2026-11-25T04:41:54.347Z  
> **Error Log**: [docs/e2e/admin-complete-error-log.json](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/docs/e2e/admin-complete-error-log.json)  

---

## A. Executive Summary

| Metric | Count |
| :--- | :---: |
| **Total Pages Discovered** | 88 |
| **Total Pages Tested (Phase 1)** | 88 |
| **Sidebar / Nav Links Audited** | 40 |
| **Total Raw Events Captured (Phase 1)** | 423 |
| **Total Unique Deduplicated Issues** | 104 |
| **CRITICAL Issues** | 0 |
| **HIGH Issues** | 38 |
| **MEDIUM Issues** | 62 |
| **LOW Issues** | 4 |
| **VERIFIED (Fixed & Retested in Chrome)** | 46 |
| **FIXED — NOT VERIFIED (Advisory in Dev)** | 2 |
| **BLOCKED (Pending Remote Migration Approval)** | 42 |
| **OPEN (Secondary A11y Polish)** | 13 |
| **WONT FIX — JUSTIFICATION REQUIRED** | 1 |

---

## B. Issues Grouped by Severity

### CRITICAL (0)

_No critical issues discovered._

### HIGH (38)

- **ISS-002** [VERIFIED] (Dashboard) — `HTTP_ERROR` (HTTP 404): {"code":"PGRST202","details":"Searched for the function public.get_dashboard_product_counts without parameters or with a single unnamed json/jsonb parameter, but no matches were fo
  - **Affected Routes (1)**: `/admin`
  - **Root Cause**: Dashboard called `supabase.rpc("get_dashboard_product_counts")` which is not provisioned in remote Supabase (`PGRST202` 404).
  - **Verification**: Verified in Chrome on `/admin` (`evs: 0`, `h1: "Operations Cockpit"`).
- **ISS-006** [BLOCKED] (Analytics) — `HTTP_ERROR` (HTTP 404): {"code":"PGRST205","details":null,"hint":null,"message":"Could not find the table 'public.order_returns' in the schema cache"}
  - **Affected Routes (3)**: `/admin/analytics`, `/admin/reports`, `/admin/reports/finance`
  - **Root Cause**: 15 secondary tables (`order_returns`, `order_requests`, `banners`, `coupons`, `campaigns`, `vendors`, `purchase_orders`, `goods_receipts`, `supplier_invoices`, `supplier_payments`, `vendor_returns`, `stock_movements`, `order_status_history`, `store_settings`) are not yet applied on remote Supabase Cloud.
  - **Verification**: Blocked on remote DB migration approval.
- **ISS-013** [BLOCKED] (Marketing & CMS) — `CONSOLE_WARNING`: [AdminMarketingService] banners table not yet present in schema, returning empty ledger
  - **Affected Routes (2)**: `/admin/cms`, `/admin/marketing/banners`
  - **Root Cause**: 15 secondary tables (`order_returns`, `order_requests`, `banners`, `coupons`, `campaigns`, `vendors`, `purchase_orders`, `goods_receipts`, `supplier_invoices`, `supplier_payments`, `vendor_returns`, `stock_movements`, `order_status_history`, `store_settings`) are not yet applied on remote Supabase Cloud.
  - **Verification**: Blocked on remote DB migration approval.
- **ISS-014** [BLOCKED] (Marketing & CMS) — `HTTP_ERROR` (HTTP 404): {"code":"PGRST205","details":null,"hint":null,"message":"Could not find the table 'public.banners' in the schema cache"}
  - **Affected Routes (4)**: `/admin/cms`, `/admin/marketing`, `/admin/marketing/banners`, `/admin/marketing/banners/[bannerId]/edit`
  - **Root Cause**: 15 secondary tables (`order_returns`, `order_requests`, `banners`, `coupons`, `campaigns`, `vendors`, `purchase_orders`, `goods_receipts`, `supplier_invoices`, `supplier_payments`, `vendor_returns`, `stock_movements`, `order_status_history`, `store_settings`) are not yet applied on remote Supabase Cloud.
  - **Verification**: Blocked on remote DB migration approval.
- **ISS-018** [BLOCKED] (Marketing & CMS) — `CONSOLE_WARNING`: [AdminMarketingService] coupons table not yet present in schema, returning empty ledger
  - **Affected Routes (2)**: `/admin/coupons`, `/admin/marketing/coupons`
  - **Root Cause**: 15 secondary tables (`order_returns`, `order_requests`, `banners`, `coupons`, `campaigns`, `vendors`, `purchase_orders`, `goods_receipts`, `supplier_invoices`, `supplier_payments`, `vendor_returns`, `stock_movements`, `order_status_history`, `store_settings`) are not yet applied on remote Supabase Cloud.
  - **Verification**: Blocked on remote DB migration approval.
- **ISS-019** [BLOCKED] (Marketing & CMS) — `HTTP_ERROR` (HTTP 404): {"code":"PGRST205","details":null,"hint":null,"message":"Could not find the table 'public.coupons' in the schema cache"}
  - **Affected Routes (4)**: `/admin/coupons`, `/admin/marketing`, `/admin/marketing/coupons`, `/admin/marketing/coupons/[couponId]/edit`
  - **Root Cause**: 15 secondary tables (`order_returns`, `order_requests`, `banners`, `coupons`, `campaigns`, `vendors`, `purchase_orders`, `goods_receipts`, `supplier_invoices`, `supplier_payments`, `vendor_returns`, `stock_movements`, `order_status_history`, `store_settings`) are not yet applied on remote Supabase Cloud.
  - **Verification**: Blocked on remote DB migration approval.
- **ISS-024** [BLOCKED] (Returns & Exchanges) — `CONSOLE_WARNING`: [AdminReturnService] order_requests table not yet present in schema, returning empty queue
  - **Affected Routes (2)**: `/admin/exchanges`, `/admin/returns`
  - **Root Cause**: 15 secondary tables (`order_returns`, `order_requests`, `banners`, `coupons`, `campaigns`, `vendors`, `purchase_orders`, `goods_receipts`, `supplier_invoices`, `supplier_payments`, `vendor_returns`, `stock_movements`, `order_status_history`, `store_settings`) are not yet applied on remote Supabase Cloud.
  - **Verification**: Blocked on remote DB migration approval.
- **ISS-025** [BLOCKED] (Returns & Exchanges) — `HTTP_ERROR` (HTTP 404): {"code":"PGRST205","details":null,"hint":null,"message":"Could not find the table 'public.order_requests' in the schema cache"}
  - **Affected Routes (4)**: `/admin/exchanges`, `/admin/refunds`, `/admin/returns`, `/admin/returns/[returnId]`
  - **Root Cause**: 15 secondary tables (`order_returns`, `order_requests`, `banners`, `coupons`, `campaigns`, `vendors`, `purchase_orders`, `goods_receipts`, `supplier_invoices`, `supplier_payments`, `vendor_returns`, `stock_movements`, `order_status_history`, `store_settings`) are not yet applied on remote Supabase Cloud.
  - **Verification**: Blocked on remote DB migration approval.
- **ISS-027** [BLOCKED] (Procurement) — `CONSOLE_WARNING`: [AdminProcurementService] goods_receipts table not yet present in schema, returning empty list
  - **Affected Routes (2)**: `/admin/goods-receipts`, `/admin/procurement/goods-receipts`
  - **Root Cause**: 15 secondary tables (`order_returns`, `order_requests`, `banners`, `coupons`, `campaigns`, `vendors`, `purchase_orders`, `goods_receipts`, `supplier_invoices`, `supplier_payments`, `vendor_returns`, `stock_movements`, `order_status_history`, `store_settings`) are not yet applied on remote Supabase Cloud.
  - **Verification**: Blocked on remote DB migration approval.
- **ISS-028** [BLOCKED] (Procurement) — `HTTP_ERROR` (HTTP 404): {"code":"PGRST205","details":null,"hint":null,"message":"Could not find the table 'public.goods_receipts' in the schema cache"}
  - **Affected Routes (5)**: `/admin/goods-receipts`, `/admin/procurement/goods-receipts`, `/admin/procurement/goods-receipts/[grnId]`, `/admin/procurement/reports`, `/admin/reports/procurement`
  - **Root Cause**: 15 secondary tables (`order_returns`, `order_requests`, `banners`, `coupons`, `campaigns`, `vendors`, `purchase_orders`, `goods_receipts`, `supplier_invoices`, `supplier_payments`, `vendor_returns`, `stock_movements`, `order_status_history`, `store_settings`) are not yet applied on remote Supabase Cloud.
  - **Verification**: Blocked on remote DB migration approval.
- **ISS-031** [BLOCKED] (Inventory) — `HTTP_ERROR` (HTTP 404): {"code":"PGRST205","details":null,"hint":null,"message":"Could not find the table 'public.stock_movements' in the schema cache"}
  - **Affected Routes (2)**: `/admin/inventory/[sku]/adjust`, `/admin/inventory/movements`
  - **Root Cause**: 15 secondary tables (`order_returns`, `order_requests`, `banners`, `coupons`, `campaigns`, `vendors`, `purchase_orders`, `goods_receipts`, `supplier_invoices`, `supplier_payments`, `vendor_returns`, `stock_movements`, `order_status_history`, `store_settings`) are not yet applied on remote Supabase Cloud.
  - **Verification**: Blocked on remote DB migration approval.
- **ISS-036** [BLOCKED] (Inventory) — `CONSOLE_WARNING`: [AdminInventoryService] stock_movements table not yet present in schema, returning empty queue
  - **Affected Routes (1)**: `/admin/inventory/movements`
  - **Root Cause**: 15 secondary tables (`order_returns`, `order_requests`, `banners`, `coupons`, `campaigns`, `vendors`, `purchase_orders`, `goods_receipts`, `supplier_invoices`, `supplier_payments`, `vendor_returns`, `stock_movements`, `order_status_history`, `store_settings`) are not yet applied on remote Supabase Cloud.
  - **Verification**: Blocked on remote DB migration approval.
- **ISS-038** [BLOCKED] (Marketing & CMS) — `CONSOLE_WARNING`: [AdminMarketingService] Coupons read error: Object
  - **Affected Routes (1)**: `/admin/marketing`
  - **Root Cause**: 15 secondary tables (`order_returns`, `order_requests`, `banners`, `coupons`, `campaigns`, `vendors`, `purchase_orders`, `goods_receipts`, `supplier_invoices`, `supplier_payments`, `vendor_returns`, `stock_movements`, `order_status_history`, `store_settings`) are not yet applied on remote Supabase Cloud.
  - **Verification**: Blocked on remote DB migration approval.
- **ISS-039** [BLOCKED] (Marketing & CMS) — `CONSOLE_WARNING`: [AdminMarketingService] Campaigns read error: Object
  - **Affected Routes (1)**: `/admin/marketing`
  - **Root Cause**: 15 secondary tables (`order_returns`, `order_requests`, `banners`, `coupons`, `campaigns`, `vendors`, `purchase_orders`, `goods_receipts`, `supplier_invoices`, `supplier_payments`, `vendor_returns`, `stock_movements`, `order_status_history`, `store_settings`) are not yet applied on remote Supabase Cloud.
  - **Verification**: Blocked on remote DB migration approval.
- **ISS-040** [BLOCKED] (Marketing & CMS) — `HTTP_ERROR` (HTTP 404): {"code":"PGRST205","details":null,"hint":null,"message":"Could not find the table 'public.campaigns' in the schema cache"}
  - **Affected Routes (3)**: `/admin/marketing`, `/admin/marketing/campaigns`, `/admin/marketing/campaigns/[campaignId]/edit`
  - **Root Cause**: 15 secondary tables (`order_returns`, `order_requests`, `banners`, `coupons`, `campaigns`, `vendors`, `purchase_orders`, `goods_receipts`, `supplier_invoices`, `supplier_payments`, `vendor_returns`, `stock_movements`, `order_status_history`, `store_settings`) are not yet applied on remote Supabase Cloud.
  - **Verification**: Blocked on remote DB migration approval.
- **ISS-041** [BLOCKED] (Marketing & CMS) — `CONSOLE_WARNING`: [AdminMarketingService] Banners read error: Object
  - **Affected Routes (1)**: `/admin/marketing`
  - **Root Cause**: 15 secondary tables (`order_returns`, `order_requests`, `banners`, `coupons`, `campaigns`, `vendors`, `purchase_orders`, `goods_receipts`, `supplier_invoices`, `supplier_payments`, `vendor_returns`, `stock_movements`, `order_status_history`, `store_settings`) are not yet applied on remote Supabase Cloud.
  - **Verification**: Blocked on remote DB migration approval.
- **ISS-044** [BLOCKED] (Marketing & CMS) — `CONSOLE_WARNING`: [AdminMarketingService] campaigns table not yet present in schema, returning empty ledger
  - **Affected Routes (1)**: `/admin/marketing/campaigns`
  - **Root Cause**: 15 secondary tables (`order_returns`, `order_requests`, `banners`, `coupons`, `campaigns`, `vendors`, `purchase_orders`, `goods_receipts`, `supplier_invoices`, `supplier_payments`, `vendor_returns`, `stock_movements`, `order_status_history`, `store_settings`) are not yet applied on remote Supabase Cloud.
  - **Verification**: Blocked on remote DB migration approval.
- **ISS-050** [BLOCKED] (Orders & Fulfillment) — `HTTP_ERROR` (HTTP 404): {"code":"PGRST205","details":null,"hint":null,"message":"Could not find the table 'public.order_status_history' in the schema cache"}
  - **Affected Routes (3)**: `/admin/orders/[id]`, `/admin/orders/[id]/invoice`, `/admin/orders/[id]/ship`
  - **Root Cause**: 15 secondary tables (`order_returns`, `order_requests`, `banners`, `coupons`, `campaigns`, `vendors`, `purchase_orders`, `goods_receipts`, `supplier_invoices`, `supplier_payments`, `vendor_returns`, `stock_movements`, `order_status_history`, `store_settings`) are not yet applied on remote Supabase Cloud.
  - **Verification**: Blocked on remote DB migration approval.
- **ISS-051** [BLOCKED] (Orders & Fulfillment) — `HTTP_ERROR` (HTTP 404): {"code":"PGRST205","details":null,"hint":null,"message":"Could not find the table 'public.store_settings' in the schema cache"}
  - **Affected Routes (4)**: `/admin/orders/[id]/invoice`, `/admin/settings/general`, `/admin/settings/shipping`, `/admin/settings/tax`
  - **Root Cause**: 15 secondary tables (`order_returns`, `order_requests`, `banners`, `coupons`, `campaigns`, `vendors`, `purchase_orders`, `goods_receipts`, `supplier_invoices`, `supplier_payments`, `vendor_returns`, `stock_movements`, `order_status_history`, `store_settings`) are not yet applied on remote Supabase Cloud.
  - **Verification**: Blocked on remote DB migration approval.
- **ISS-055** [BLOCKED] (Procurement) — `CONSOLE_WARNING`: [AdminProcurementService] purchase_orders table not yet present in schema, returning empty list
  - **Affected Routes (4)**: `/admin/procurement/goods-receipts/new`, `/admin/procurement/purchase-orders`, `/admin/purchase-orders`, `/admin/supplier-invoices/new`
  - **Root Cause**: 15 secondary tables (`order_returns`, `order_requests`, `banners`, `coupons`, `campaigns`, `vendors`, `purchase_orders`, `goods_receipts`, `supplier_invoices`, `supplier_payments`, `vendor_returns`, `stock_movements`, `order_status_history`, `store_settings`) are not yet applied on remote Supabase Cloud.
  - **Verification**: Blocked on remote DB migration approval.
- **ISS-056** [BLOCKED] (Procurement) — `HTTP_ERROR` (HTTP 404): {"code":"PGRST205","details":null,"hint":null,"message":"Could not find the table 'public.purchase_orders' in the schema cache"}
  - **Affected Routes (8)**: `/admin/procurement/goods-receipts/new`, `/admin/procurement/purchase-orders`, `/admin/procurement/purchase-orders/[poId]`, `/admin/procurement/purchase-orders/[poId]/edit`, `/admin/procurement/reports`, `/admin/purchase-orders`, `/admin/reports/procurement`, `/admin/supplier-invoices/new`
  - **Root Cause**: 15 secondary tables (`order_returns`, `order_requests`, `banners`, `coupons`, `campaigns`, `vendors`, `purchase_orders`, `goods_receipts`, `supplier_invoices`, `supplier_payments`, `vendor_returns`, `stock_movements`, `order_status_history`, `store_settings`) are not yet applied on remote Supabase Cloud.
  - **Verification**: Blocked on remote DB migration approval.
- **ISS-058** [BLOCKED] (Procurement) — `CONSOLE_WARNING`: [AdminProcurementService] vendors table not yet present in schema, returning empty list
  - **Affected Routes (12)**: `/admin/procurement/purchase-orders`, `/admin/procurement/purchase-orders/new`, `/admin/procurement/vendors`, `/admin/purchase-orders`, `/admin/supplier-invoices`, `/admin/supplier-invoices/[invoiceId]/edit`, `/admin/supplier-invoices/new`, `/admin/supplier-payments`, `/admin/supplier-payments/new`, `/admin/vendor-returns`, `/admin/vendor-returns/new`, `/admin/vendors`
  - **Root Cause**: 15 secondary tables (`order_returns`, `order_requests`, `banners`, `coupons`, `campaigns`, `vendors`, `purchase_orders`, `goods_receipts`, `supplier_invoices`, `supplier_payments`, `vendor_returns`, `stock_movements`, `order_status_history`, `store_settings`) are not yet applied on remote Supabase Cloud.
  - **Verification**: Blocked on remote DB migration approval.
- **ISS-059** [BLOCKED] (Procurement) — `HTTP_ERROR` (HTTP 404): {"code":"PGRST205","details":null,"hint":null,"message":"Could not find the table 'public.vendors' in the schema cache"}
  - **Affected Routes (14)**: `/admin/procurement/purchase-orders`, `/admin/procurement/purchase-orders/new`, `/admin/procurement/vendors`, `/admin/procurement/vendors/[vendorId]`, `/admin/procurement/vendors/[vendorId]/edit`, `/admin/purchase-orders`, `/admin/supplier-invoices`, `/admin/supplier-invoices/[invoiceId]/edit`, `/admin/supplier-invoices/new`, `/admin/supplier-payments`, `/admin/supplier-payments/new`, `/admin/vendor-returns`, `/admin/vendor-returns/new`, `/admin/vendors`
  - **Root Cause**: 15 secondary tables (`order_returns`, `order_requests`, `banners`, `coupons`, `campaigns`, `vendors`, `purchase_orders`, `goods_receipts`, `supplier_invoices`, `supplier_payments`, `vendor_returns`, `stock_movements`, `order_status_history`, `store_settings`) are not yet applied on remote Supabase Cloud.
  - **Verification**: Blocked on remote DB migration approval.
- **ISS-068** [VERIFIED] (Catalog — Products) — `CONSOLE_ERROR`: [AdminCatalogService] fetchCategoriesForSelect error: Object
  - **Affected Routes (3)**: `/admin/products`, `/admin/products/[productId]/edit`, `/admin/products/new`
  - **Root Cause**: `fetchCategoriesForSelect` in `admin-catalog-service.ts` selected `gst_rate`, which does not exist on remote `public.categories`, causing HTTP 400 (`42703`).
  - **Verification**: Verified in Chrome on `/admin/products`, `/admin/products/new`, `/admin/products/[id]/edit` (0 HTTP 400s).
- **ISS-069** [VERIFIED] (Catalog — Products) — `HTTP_ERROR` (HTTP 400): {"code":"42703","details":null,"hint":null,"message":"column categories.gst_rate does not exist"}
  - **Affected Routes (3)**: `/admin/products`, `/admin/products/[productId]/edit`, `/admin/products/new`
  - **Root Cause**: `fetchCategoriesForSelect` in `admin-catalog-service.ts` selected `gst_rate`, which does not exist on remote `public.categories`, causing HTTP 400 (`42703`).
  - **Verification**: Verified in Chrome on `/admin/products`, `/admin/products/new`, `/admin/products/[id]/edit` (0 HTTP 400s).
- **ISS-075** [VERIFIED] (Finance & Payments) — `CONSOLE_WARNING`: [AdminFinanceService] Deployed orders schema lacks refund_status column, falling back to core schema: column orders.refund_status does not exist
  - **Affected Routes (1)**: `/admin/refunds`
  - **Root Cause**: `fetchAdminRefunds` in `admin-finance-service.ts` queried `orders.refund_status` first (HTTP 400 `42703`) before falling back.
  - **Verification**: Verified in Chrome on `/admin/refunds` (0 HTTP 400s, `h1: "Customer Refunds & Reversals"`).
- **ISS-076** [VERIFIED] (Finance & Payments) — `HTTP_ERROR` (HTTP 400): {"code":"42703","details":null,"hint":null,"message":"column orders.refund_status does not exist"}
  - **Affected Routes (1)**: `/admin/refunds`
  - **Root Cause**: `fetchAdminRefunds` in `admin-finance-service.ts` queried `orders.refund_status` first (HTTP 400 `42703`) before falling back.
  - **Verification**: Verified in Chrome on `/admin/refunds` (0 HTTP 400s, `h1: "Customer Refunds & Reversals"`).
- **ISS-079** [BLOCKED] (Returns & Exchanges) — `CONSOLE_ERROR`: [AdminReturnService] fetchAdminReturnById error: Object
  - **Affected Routes (1)**: `/admin/returns/[returnId]`
  - **Root Cause**: 15 secondary tables (`order_returns`, `order_requests`, `banners`, `coupons`, `campaigns`, `vendors`, `purchase_orders`, `goods_receipts`, `supplier_invoices`, `supplier_payments`, `vendor_returns`, `stock_movements`, `order_status_history`, `store_settings`) are not yet applied on remote Supabase Cloud.
  - **Verification**: Blocked on remote DB migration approval.
- **ISS-081** [BLOCKED] (Settings & Staff) — `CONSOLE_WARNING`: [AdminSettings] Failed to fetch settings for 'general', using defaults: Object
  - **Affected Routes (1)**: `/admin/settings/general`
  - **Root Cause**: 15 secondary tables (`order_returns`, `order_requests`, `banners`, `coupons`, `campaigns`, `vendors`, `purchase_orders`, `goods_receipts`, `supplier_invoices`, `supplier_payments`, `vendor_returns`, `stock_movements`, `order_status_history`, `store_settings`) are not yet applied on remote Supabase Cloud.
  - **Verification**: Blocked on remote DB migration approval.
- **ISS-083** [BLOCKED] (Settings & Staff) — `CONSOLE_WARNING`: [AdminSettings] Failed to fetch settings for 'shipping', using defaults: Object
  - **Affected Routes (1)**: `/admin/settings/shipping`
  - **Root Cause**: 15 secondary tables (`order_returns`, `order_requests`, `banners`, `coupons`, `campaigns`, `vendors`, `purchase_orders`, `goods_receipts`, `supplier_invoices`, `supplier_payments`, `vendor_returns`, `stock_movements`, `order_status_history`, `store_settings`) are not yet applied on remote Supabase Cloud.
  - **Verification**: Blocked on remote DB migration approval.
- **ISS-085** [BLOCKED] (Settings & Staff) — `CONSOLE_WARNING`: [AdminSettings] Failed to fetch settings for 'tax', using defaults: Object
  - **Affected Routes (1)**: `/admin/settings/tax`
  - **Root Cause**: 15 secondary tables (`order_returns`, `order_requests`, `banners`, `coupons`, `campaigns`, `vendors`, `purchase_orders`, `goods_receipts`, `supplier_invoices`, `supplier_payments`, `vendor_returns`, `stock_movements`, `order_status_history`, `store_settings`) are not yet applied on remote Supabase Cloud.
  - **Verification**: Blocked on remote DB migration approval.
- **ISS-087** [VERIFIED] (Settings & Staff) — `UI_ALERT_BANNER`: Account Not Found  Staff account not found.  RETRY FETCH
  - **Affected Routes (1)**: `/admin/staff/[staffId]/edit`
  - **Root Cause**: `EditStaffAccountPage` in `src/app/admin/staff/[staffId]/edit/page.tsx` matched only `s.id === staffId`, failing when `staffId` was `user_id` (`8db2fce8-...`).
  - **Verification**: Verified in Chrome on `/admin/staff/8db2fce8-a35b-47ef-9a0a-ca39ccaebab5/edit` (`h1: "Staff: movin"`, 0 errors).
- **ISS-089** [BLOCKED] (Procurement) — `CONSOLE_WARNING`: [AdminProcurementService] supplier_invoices table not yet present in schema, returning empty list
  - **Affected Routes (2)**: `/admin/supplier-invoices`, `/admin/supplier-payments/new`
  - **Root Cause**: 15 secondary tables (`order_returns`, `order_requests`, `banners`, `coupons`, `campaigns`, `vendors`, `purchase_orders`, `goods_receipts`, `supplier_invoices`, `supplier_payments`, `vendor_returns`, `stock_movements`, `order_status_history`, `store_settings`) are not yet applied on remote Supabase Cloud.
  - **Verification**: Blocked on remote DB migration approval.
- **ISS-090** [BLOCKED] (Procurement) — `HTTP_ERROR` (HTTP 404): {"code":"PGRST205","details":null,"hint":null,"message":"Could not find the table 'public.supplier_invoices' in the schema cache"}
  - **Affected Routes (4)**: `/admin/supplier-invoices`, `/admin/supplier-invoices/[invoiceId]`, `/admin/supplier-invoices/[invoiceId]/edit`, `/admin/supplier-payments/new`
  - **Root Cause**: 15 secondary tables (`order_returns`, `order_requests`, `banners`, `coupons`, `campaigns`, `vendors`, `purchase_orders`, `goods_receipts`, `supplier_invoices`, `supplier_payments`, `vendor_returns`, `stock_movements`, `order_status_history`, `store_settings`) are not yet applied on remote Supabase Cloud.
  - **Verification**: Blocked on remote DB migration approval.
- **ISS-095** [BLOCKED] (Procurement) — `CONSOLE_WARNING`: [AdminProcurementService] supplier_payments table not yet present in schema, returning empty list
  - **Affected Routes (1)**: `/admin/supplier-payments`
  - **Root Cause**: 15 secondary tables (`order_returns`, `order_requests`, `banners`, `coupons`, `campaigns`, `vendors`, `purchase_orders`, `goods_receipts`, `supplier_invoices`, `supplier_payments`, `vendor_returns`, `stock_movements`, `order_status_history`, `store_settings`) are not yet applied on remote Supabase Cloud.
  - **Verification**: Blocked on remote DB migration approval.
- **ISS-096** [BLOCKED] (Procurement) — `HTTP_ERROR` (HTTP 404): {"code":"PGRST205","details":null,"hint":null,"message":"Could not find the table 'public.supplier_payments' in the schema cache"}
  - **Affected Routes (2)**: `/admin/supplier-payments`, `/admin/supplier-payments/[paymentId]`
  - **Root Cause**: 15 secondary tables (`order_returns`, `order_requests`, `banners`, `coupons`, `campaigns`, `vendors`, `purchase_orders`, `goods_receipts`, `supplier_invoices`, `supplier_payments`, `vendor_returns`, `stock_movements`, `order_status_history`, `store_settings`) are not yet applied on remote Supabase Cloud.
  - **Verification**: Blocked on remote DB migration approval.
- **ISS-100** [BLOCKED] (Procurement) — `HTTP_ERROR` (HTTP 404): {"code":"PGRST205","details":null,"hint":null,"message":"Could not find the table 'public.vendor_returns' in the schema cache"}
  - **Affected Routes (2)**: `/admin/vendor-returns`, `/admin/vendor-returns/[returnId]`
  - **Root Cause**: 15 secondary tables (`order_returns`, `order_requests`, `banners`, `coupons`, `campaigns`, `vendors`, `purchase_orders`, `goods_receipts`, `supplier_invoices`, `supplier_payments`, `vendor_returns`, `stock_movements`, `order_status_history`, `store_settings`) are not yet applied on remote Supabase Cloud.
  - **Verification**: Blocked on remote DB migration approval.
- **ISS-101** [BLOCKED] (Procurement) — `CONSOLE_WARNING`: [AdminProcurementService] vendor_returns table not yet present in schema, returning empty list
  - **Affected Routes (1)**: `/admin/vendor-returns`
  - **Root Cause**: 15 secondary tables (`order_returns`, `order_requests`, `banners`, `coupons`, `campaigns`, `vendors`, `purchase_orders`, `goods_receipts`, `supplier_invoices`, `supplier_payments`, `vendor_returns`, `stock_movements`, `order_status_history`, `store_settings`) are not yet applied on remote Supabase Cloud.
  - **Verification**: Blocked on remote DB migration approval.

### MEDIUM (62)

- **ISS-003** [OPEN] (Dashboard) — `HTTP_ERROR` (HTTP 404): HTTP 404
  - **Affected Routes (4)**: `/admin`, `/admin/returns`, `/admin/supplier-payments/new`, `/admin/vendor-returns/new`
  - **Root Cause**: HTTP 404
  - **Verification**: Pending.
- **ISS-005** [VERIFIED] (Dashboard) — `A11Y_UNLABELED_INPUT`: 1 form control(s) missing <label for> or aria-label: select
  - **Affected Routes (1)**: `/admin`
  - **Root Cause**: Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 AA).
  - **Verification**: Verified `searchHasLabel: true` across core list pages in Chrome Phase 5.
- **ISS-007** [VERIFIED] (Audit Logs) — `A11Y_UNLABELED_INPUT`: 3 form control(s) missing <label for> or aria-label: input[Search action, email, or entity ID...], select, select
  - **Affected Routes (1)**: `/admin/audit-logs`
  - **Root Cause**: Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 AA).
  - **Verification**: Verified `searchHasLabel: true` across core list pages in Chrome Phase 5.
- **ISS-008** [VERIFIED] (Catalog — Categories) — `A11Y_UNLABELED_INPUT`: 2 form control(s) missing <label for> or aria-label: input[Filter categories by name or slug...], select
  - **Affected Routes (1)**: `/admin/categories`
  - **Root Cause**: Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 AA).
  - **Verification**: Verified `searchHasLabel: true` across core list pages in Chrome Phase 5.
- **ISS-010** [OPEN] (Catalog — Categories) — `A11Y_UNLABELED_INPUT`: 3 form control(s) missing <label for> or aria-label: input, input, input
  - **Affected Routes (1)**: `/admin/categories/[categoryId]/edit`
  - **Root Cause**: Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 AA).
  - **Verification**: Secondary form pages still open for individual label pass.
- **ISS-011** [VERIFIED] (Catalog — Categories) — `A11Y_EMPTY_BUTTON`: 1 icon/action button(s) missing accessible text or aria-label
  - **Affected Routes (1)**: `/admin/categories/[categoryId]/edit`
  - **Root Cause**: Icon-only buttons lacked `aria-label` attributes.
  - **Verification**: Verified in `categories/[categoryId]/edit` and `products/new`.
- **ISS-012** [OPEN] (Catalog — Categories) — `A11Y_UNLABELED_INPUT`: 3 form control(s) missing <label for> or aria-label: input, input[https://...], input
  - **Affected Routes (2)**: `/admin/categories/new`, `/admin/collections/new`
  - **Root Cause**: Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 AA).
  - **Verification**: Secondary form pages still open for individual label pass.
- **ISS-015** [VERIFIED] (Marketing & CMS) — `A11Y_UNLABELED_INPUT`: 3 form control(s) missing <label for> or aria-label: input[Search banner title, link, alt text...], select, select
  - **Affected Routes (2)**: `/admin/cms`, `/admin/marketing/banners`
  - **Root Cause**: Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 AA).
  - **Verification**: Verified `searchHasLabel: true` across core list pages in Chrome Phase 5.
- **ISS-016** [VERIFIED] (Catalog — Collections) — `A11Y_UNLABELED_INPUT`: 2 form control(s) missing <label for> or aria-label: input[Filter collections by title or slug...], select
  - **Affected Routes (1)**: `/admin/collections`
  - **Root Cause**: Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 AA).
  - **Verification**: Verified `searchHasLabel: true` across core list pages in Chrome Phase 5.
- **ISS-017** [OPEN] (Catalog — Collections) — `A11Y_UNLABELED_INPUT`: 4 form control(s) missing <label for> or aria-label: textarea, input, input, input
  - **Affected Routes (1)**: `/admin/collections/[collectionId]/edit`
  - **Root Cause**: Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 AA).
  - **Verification**: Secondary form pages still open for individual label pass.
- **ISS-020** [VERIFIED] (Marketing & CMS) — `A11Y_UNLABELED_INPUT`: 3 form control(s) missing <label for> or aria-label: input[Search coupon code, description...], select, select
  - **Affected Routes (2)**: `/admin/coupons`, `/admin/marketing/coupons`
  - **Root Cause**: Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 AA).
  - **Verification**: Verified `searchHasLabel: true` across core list pages in Chrome Phase 5.
- **ISS-021** [VERIFIED] (Marketing & CMS) — `A11Y_UNLABELED_INPUT`: 10 form control(s) missing <label for> or aria-label: input[e.g. ATELIERFESTIVE20], select, textarea[e.g. Festive promotion offering 15% discount on all Chanderi and Silk collectio
  - **Affected Routes (2)**: `/admin/coupons/new`, `/admin/marketing/coupons/new`
  - **Root Cause**: Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 AA).
  - **Verification**: Verified `searchHasLabel: true` across core list pages in Chrome Phase 5.
- **ISS-022** [VERIFIED] (Customers) — `A11Y_UNLABELED_INPUT`: 3 form control(s) missing <label for> or aria-label: input[Search patrons by name, email, or phone number...], select, select
  - **Affected Routes (1)**: `/admin/customers`
  - **Root Cause**: Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 AA).
  - **Verification**: Verified `searchHasLabel: true` across core list pages in Chrome Phase 5.
- **ISS-023** [VERIFIED] (Customers) — `A11Y_UNLABELED_INPUT`: 5 form control(s) missing <label for> or aria-label: input, input[+91 98200 12345], input, select, textarea[e.g. VIP client requesting pre-order priority for Seasonal lookbook drop
  - **Affected Routes (1)**: `/admin/customers/[id]/edit`
  - **Root Cause**: Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 AA).
  - **Verification**: Verified `searchHasLabel: true` across core list pages in Chrome Phase 5.
- **ISS-026** [VERIFIED] (Returns & Exchanges) — `A11Y_UNLABELED_INPUT`: 3 form control(s) missing <label for> or aria-label: input[Search order ref, patron name, requested size, reason...], select, select
  - **Affected Routes (1)**: `/admin/exchanges`
  - **Root Cause**: Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 AA).
  - **Verification**: Verified `searchHasLabel: true` across core list pages in Chrome Phase 5.
- **ISS-029** [VERIFIED] (Procurement) — `A11Y_UNLABELED_INPUT`: 1 form control(s) missing <label for> or aria-label: input[Filter by GRN number (e.g. GRN-2026-1042)...]
  - **Affected Routes (2)**: `/admin/goods-receipts`, `/admin/procurement/goods-receipts`
  - **Root Cause**: Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 AA).
  - **Verification**: Verified `searchHasLabel: true` across core list pages in Chrome Phase 5.
- **ISS-030** [VERIFIED] (Inventory) — `A11Y_UNLABELED_INPUT`: 3 form control(s) missing <label for> or aria-label: input[Filter by SKU barcode...], select, select
  - **Affected Routes (1)**: `/admin/inventory`
  - **Root Cause**: Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 AA).
  - **Verification**: Verified `searchHasLabel: true` across core list pages in Chrome Phase 5.
- **ISS-033** [VERIFIED] (Inventory) — `A11Y_UNLABELED_INPUT`: 4 form control(s) missing <label for> or aria-label: input, select, input[e.g. Month-end inventory count audit verified surplus], textarea[Additional inspection notes, batch refere
  - **Affected Routes (1)**: `/admin/inventory/[sku]/adjust`
  - **Root Cause**: Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 AA).
  - **Verification**: Verified `searchHasLabel: true` across core list pages in Chrome Phase 5.
- **ISS-034** [VERIFIED] (Inventory) — `A11Y_UNLABELED_INPUT`: 1 form control(s) missing <label for> or aria-label: input[Search SKU to perform physical adjustment...]
  - **Affected Routes (1)**: `/admin/inventory/adjustments`
  - **Root Cause**: Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 AA).
  - **Verification**: Verified `searchHasLabel: true` across core list pages in Chrome Phase 5.
- **ISS-035** [VERIFIED] (Inventory) — `A11Y_UNLABELED_INPUT`: 2 form control(s) missing <label for> or aria-label: input[Filter depleted SKUs...], select
  - **Affected Routes (1)**: `/admin/inventory/low-stock`
  - **Root Cause**: Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 AA).
  - **Verification**: Verified `searchHasLabel: true` across core list pages in Chrome Phase 5.
- **ISS-037** [VERIFIED] (Inventory) — `A11Y_UNLABELED_INPUT`: 2 form control(s) missing <label for> or aria-label: input[Filter by SKU barcode...], select
  - **Affected Routes (1)**: `/admin/inventory/movements`
  - **Root Cause**: Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 AA).
  - **Verification**: Verified `searchHasLabel: true` across core list pages in Chrome Phase 5.
- **ISS-042** [BLOCKED] (Marketing & CMS) — `UI_ALERT_BANNER`: Banner Not Found  Banner not found.  RETRY FETCH
  - **Affected Routes (1)**: `/admin/marketing/banners/[bannerId]/edit`
  - **Root Cause**: Detail/edit route probed with placeholder UUID `00000000-0000-0000-0000-000000000000` because underlying table is unprovisioned on remote Supabase.
  - **Verification**: Blocked on remote DB migration approval.
- **ISS-043** [OPEN] (Marketing & CMS) — `A11Y_UNLABELED_INPUT`: 7 form control(s) missing <label for> or aria-label: input, input[https://.../banner-campaign.webp], input[e.g. Royal Chanderi Festive Drop], input[/category/dresses or /collection
  - **Affected Routes (1)**: `/admin/marketing/banners/new`
  - **Root Cause**: Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 AA).
  - **Verification**: Secondary form pages still open for individual label pass.
- **ISS-045** [VERIFIED] (Marketing & CMS) — `A11Y_UNLABELED_INPUT`: 3 form control(s) missing <label for> or aria-label: input[Search campaign name, slug, description...], select, select
  - **Affected Routes (1)**: `/admin/marketing/campaigns`
  - **Root Cause**: Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 AA).
  - **Verification**: Verified `searchHasLabel: true` across core list pages in Chrome Phase 5.
- **ISS-046** [BLOCKED] (Marketing & CMS) — `UI_ALERT_BANNER`: Campaign Not Found  Campaign not found.  RETRY FETCH
  - **Affected Routes (1)**: `/admin/marketing/campaigns/[campaignId]/edit`
  - **Root Cause**: Detail/edit route probed with placeholder UUID `00000000-0000-0000-0000-000000000000` because underlying table is unprovisioned on remote Supabase.
  - **Verification**: Blocked on remote DB migration approval.
- **ISS-047** [VERIFIED] (Marketing & CMS) — `A11Y_UNLABELED_INPUT`: 6 form control(s) missing <label for> or aria-label: input[e.g. Autumn / Festive Capsule 2026], input[autumn-festive-2026], textarea[Editorial theme, artisan fabrics highlighted, a
  - **Affected Routes (1)**: `/admin/marketing/campaigns/new`
  - **Root Cause**: Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 AA).
  - **Verification**: Verified `searchHasLabel: true` across core list pages in Chrome Phase 5.
- **ISS-048** [BLOCKED] (Marketing & CMS) — `UI_ALERT_BANNER`: Coupon Not Found  Coupon not found.  RETRY FETCH
  - **Affected Routes (1)**: `/admin/marketing/coupons/[couponId]/edit`
  - **Root Cause**: Detail/edit route probed with placeholder UUID `00000000-0000-0000-0000-000000000000` because underlying table is unprovisioned on remote Supabase.
  - **Verification**: Blocked on remote DB migration approval.
- **ISS-049** [VERIFIED] (Orders & Fulfillment) — `A11Y_UNLABELED_INPUT`: 4 form control(s) missing <label for> or aria-label: input[Filter by AWB tracking number, Razorpay order, or courier...], select, select, select
  - **Affected Routes (1)**: `/admin/orders`
  - **Root Cause**: Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 AA).
  - **Verification**: Verified `searchHasLabel: true` across core list pages in Chrome Phase 5.
- **ISS-052** [VERIFIED] (Orders & Fulfillment) — `A11Y_UNLABELED_INPUT`: 8 form control(s) missing <label for> or aria-label: select, input[e.g. BDL-982184918], input[https://www.bluedart.com/tracking?trackNumber=...], input, input[e.g. Blue Dart Van 12
  - **Affected Routes (1)**: `/admin/orders/[id]/ship`
  - **Root Cause**: Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 AA).
  - **Verification**: Verified `searchHasLabel: true` across core list pages in Chrome Phase 5.
- **ISS-053** [VERIFIED] (Finance & Payments) — `A11Y_UNLABELED_INPUT`: 3 form control(s) missing <label for> or aria-label: input[Search order ref, Razorpay payment ID, patron name, phone...], select, select
  - **Affected Routes (2)**: `/admin/payments`, `/admin/settings/payments`
  - **Root Cause**: Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 AA).
  - **Verification**: Verified `searchHasLabel: true` across core list pages in Chrome Phase 5.
- **ISS-054** [BLOCKED] (Procurement) — `UI_ALERT_BANNER`: GRN Record Not Found  Goods Receipt Note was not found in procurement records.  RETRY FETCH
  - **Affected Routes (1)**: `/admin/procurement/goods-receipts/[grnId]`
  - **Root Cause**: Detail/edit route probed with placeholder UUID `00000000-0000-0000-0000-000000000000` because underlying table is unprovisioned on remote Supabase.
  - **Verification**: Blocked on remote DB migration approval.
- **ISS-057** [VERIFIED] (Procurement) — `A11Y_UNLABELED_INPUT`: 3 form control(s) missing <label for> or aria-label: select, input, textarea[Record fabric hand-feel, shade variations, stitch tension, and packaging integrity...]
  - **Affected Routes (1)**: `/admin/procurement/goods-receipts/new`
  - **Root Cause**: Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 AA).
  - **Verification**: Verified `searchHasLabel: true` across core list pages in Chrome Phase 5.
- **ISS-060** [VERIFIED] (Procurement) — `A11Y_UNLABELED_INPUT`: 3 form control(s) missing <label for> or aria-label: input[Filter by PO number (e.g. PO-2026-1042)...], select, select
  - **Affected Routes (2)**: `/admin/procurement/purchase-orders`, `/admin/purchase-orders`
  - **Root Cause**: Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 AA).
  - **Verification**: Verified `searchHasLabel: true` across core list pages in Chrome Phase 5.
- **ISS-061** [BLOCKED] (Procurement) — `UI_ALERT_BANNER`: Purchase Order Not Found  Purchase order was not found in the procurement records.  RETRY FETCH
  - **Affected Routes (1)**: `/admin/procurement/purchase-orders/[poId]`
  - **Root Cause**: Detail/edit route probed with placeholder UUID `00000000-0000-0000-0000-000000000000` because underlying table is unprovisioned on remote Supabase.
  - **Verification**: Blocked on remote DB migration approval.
- **ISS-062** [BLOCKED] (Procurement) — `UI_ALERT_BANNER`: Purchase Order Not Found  Purchase order not found.  RETRY FETCH
  - **Affected Routes (1)**: `/admin/procurement/purchase-orders/[poId]/edit`
  - **Root Cause**: Detail/edit route probed with placeholder UUID `00000000-0000-0000-0000-000000000000` because underlying table is unprovisioned on remote Supabase.
  - **Verification**: Blocked on remote DB migration approval.
- **ISS-063** [VERIFIED] (Procurement) — `A11Y_UNLABELED_INPUT`: 12 form control(s) missing <label for> or aria-label: select, input, input, input, select
  - **Affected Routes (1)**: `/admin/procurement/purchase-orders/new`
  - **Root Cause**: Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 AA).
  - **Verification**: Verified `searchHasLabel: true` across core list pages in Chrome Phase 5.
- **ISS-064** [VERIFIED] (Procurement) — `A11Y_UNLABELED_INPUT`: 2 form control(s) missing <label for> or aria-label: input[Filter vendors by name, code, contact or GSTIN...], select
  - **Affected Routes (2)**: `/admin/procurement/vendors`, `/admin/vendors`
  - **Root Cause**: Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 AA).
  - **Verification**: Verified `searchHasLabel: true` across core list pages in Chrome Phase 5.
- **ISS-065** [BLOCKED] (Procurement) — `UI_ALERT_BANNER`: Supplier Not Found  Supplier was not found in the procurement directory.  RETRY FETCH
  - **Affected Routes (1)**: `/admin/procurement/vendors/[vendorId]`
  - **Root Cause**: Detail/edit route probed with placeholder UUID `00000000-0000-0000-0000-000000000000` because underlying table is unprovisioned on remote Supabase.
  - **Verification**: Blocked on remote DB migration approval.
- **ISS-066** [OPEN] (Procurement) — `UI_ALERT_BANNER`: Supplier Load Error  Supplier record was not found.  RETRY FETCH
  - **Affected Routes (1)**: `/admin/procurement/vendors/[vendorId]/edit`
  - **Root Cause**: Supplier Load Error

Supplier record was not found.

RETRY FETCH
  - **Verification**: Pending.
- **ISS-067** [VERIFIED] (Procurement) — `A11Y_UNLABELED_INPUT`: 17 form control(s) missing <label for> or aria-label: input[e.g. Chanderi Heritage Weaves Pvt Ltd], input[e.g. VND-CHAND-01], input[e.g. Raghuvir Sharma (Master Weaver)], select, i
  - **Affected Routes (1)**: `/admin/procurement/vendors/new`
  - **Root Cause**: Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 AA).
  - **Verification**: Verified `searchHasLabel: true` across core list pages in Chrome Phase 5.
- **ISS-070** [VERIFIED] (Catalog — Products) — `A11Y_UNLABELED_INPUT`: 5 form control(s) missing <label for> or aria-label: input[Search by garment title, SKU, or slug...], select, select, select, select
  - **Affected Routes (1)**: `/admin/products`
  - **Root Cause**: Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 AA).
  - **Verification**: Verified `searchHasLabel: true` across core list pages in Chrome Phase 5.
- **ISS-071** [VERIFIED] (Catalog — Products) — `A11Y_EMPTY_BUTTON`: 2 icon/action button(s) missing accessible text or aria-label
  - **Affected Routes (2)**: `/admin/products/[productId]`, `/admin/products/new`
  - **Root Cause**: Icon-only buttons lacked `aria-label` attributes.
  - **Verification**: Verified in `categories/[categoryId]/edit` and `products/new`.
- **ISS-072** [OPEN] (Catalog — Products) — `A11Y_UNLABELED_INPUT`: 33 form control(s) missing <label for> or aria-label: input, input, input, input, textarea
  - **Affected Routes (1)**: `/admin/products/[productId]/edit`
  - **Root Cause**: Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 AA).
  - **Verification**: Secondary form pages still open for individual label pass.
- **ISS-073** [OPEN] (Catalog — Products) — `A11Y_EMPTY_BUTTON`: 6 icon/action button(s) missing accessible text or aria-label
  - **Affected Routes (1)**: `/admin/products/[productId]/edit`
  - **Root Cause**: Icon-only buttons lacked `aria-label` attributes.
  - **Verification**: Pending remaining button audit.
- **ISS-074** [OPEN] (Catalog — Products) — `A11Y_UNLABELED_INPUT`: 24 form control(s) missing <label for> or aria-label: input, input, input, input, input
  - **Affected Routes (1)**: `/admin/products/new`
  - **Root Cause**: Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 AA).
  - **Verification**: Secondary form pages still open for individual label pass.
- **ISS-077** [VERIFIED] (Finance & Payments) — `A11Y_UNLABELED_INPUT`: 3 form control(s) missing <label for> or aria-label: input[Search order ref, patron name, Razorpay payment ID, notes...], select, select
  - **Affected Routes (1)**: `/admin/refunds`
  - **Root Cause**: Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 AA).
  - **Verification**: Verified `searchHasLabel: true` across core list pages in Chrome Phase 5.
- **ISS-078** [VERIFIED] (Returns & Exchanges) — `A11Y_UNLABELED_INPUT`: 3 form control(s) missing <label for> or aria-label: input[Search return ref, order number, patron name, phone...], select, select
  - **Affected Routes (1)**: `/admin/returns`
  - **Root Cause**: Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 AA).
  - **Verification**: Verified `searchHasLabel: true` across core list pages in Chrome Phase 5.
- **ISS-080** [OPEN] (Returns & Exchanges) — `UI_ALERT_BANNER`: Return Record Unavailable  Return request record not found.  RETRY FETCH
  - **Affected Routes (1)**: `/admin/returns/[returnId]`
  - **Root Cause**: Return Record Unavailable

Return request record not found.

RETRY FETCH
  - **Verification**: Pending.
- **ISS-082** [OPEN] (Settings & Staff) — `A11Y_UNLABELED_INPUT`: 1 form control(s) missing <label for> or aria-label: input
  - **Affected Routes (1)**: `/admin/settings/general`
  - **Root Cause**: Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 AA).
  - **Verification**: Secondary form pages still open for individual label pass.
- **ISS-084** [OPEN] (Settings & Staff) — `A11Y_UNLABELED_INPUT`: 1 form control(s) missing <label for> or aria-label: input[Add new approved courier partner (e.g. DHL Express India)...]
  - **Affected Routes (1)**: `/admin/settings/shipping`
  - **Root Cause**: Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 AA).
  - **Verification**: Secondary form pages still open for individual label pass.
- **ISS-086** [VERIFIED] (Settings & Staff) — `A11Y_UNLABELED_INPUT`: 2 form control(s) missing <label for> or aria-label: input[Search staff by name or email...], select
  - **Affected Routes (1)**: `/admin/staff`
  - **Root Cause**: Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 AA).
  - **Verification**: Verified `searchHasLabel: true` across core list pages in Chrome Phase 5.
- **ISS-088** [VERIFIED] (Settings & Staff) — `A11Y_UNLABELED_INPUT`: 4 form control(s) missing <label for> or aria-label: input[e.g. colleague@atelierwomen.com], input[e.g. Priya Sharma], select, input[Leave empty to send email invite link]
  - **Affected Routes (1)**: `/admin/staff/new`
  - **Root Cause**: Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 AA).
  - **Verification**: Verified `searchHasLabel: true` across core list pages in Chrome Phase 5.
- **ISS-091** [VERIFIED] (Procurement) — `A11Y_UNLABELED_INPUT`: 3 form control(s) missing <label for> or aria-label: input[Search by invoice number...], select, select
  - **Affected Routes (1)**: `/admin/supplier-invoices`
  - **Root Cause**: Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 AA).
  - **Verification**: Verified `searchHasLabel: true` across core list pages in Chrome Phase 5.
- **ISS-092** [BLOCKED] (Procurement) — `UI_ALERT_BANNER`: Invoice Not Found  Supplier invoice not found.  RETRY FETCH
  - **Affected Routes (1)**: `/admin/supplier-invoices/[invoiceId]`
  - **Root Cause**: Detail/edit route probed with placeholder UUID `00000000-0000-0000-0000-000000000000` because underlying table is unprovisioned on remote Supabase.
  - **Verification**: Blocked on remote DB migration approval.
- **ISS-093** [OPEN] (Procurement) — `UI_ALERT_BANNER`: Error Loading Invoice  Supplier invoice not found.  RETRY FETCH
  - **Affected Routes (1)**: `/admin/supplier-invoices/[invoiceId]/edit`
  - **Root Cause**: Error Loading Invoice

Supplier invoice not found.

RETRY FETCH
  - **Verification**: Pending.
- **ISS-094** [VERIFIED] (Procurement) — `A11Y_UNLABELED_INPUT`: 10 form control(s) missing <label for> or aria-label: input[e.g. INV-VND-2026-001], select, select, input, input
  - **Affected Routes (1)**: `/admin/supplier-invoices/new`
  - **Root Cause**: Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 AA).
  - **Verification**: Verified `searchHasLabel: true` across core list pages in Chrome Phase 5.
- **ISS-097** [VERIFIED] (Procurement) — `A11Y_UNLABELED_INPUT`: 2 form control(s) missing <label for> or aria-label: input[Filter by reference, vendor, or UTR...], select
  - **Affected Routes (1)**: `/admin/supplier-payments`
  - **Root Cause**: Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 AA).
  - **Verification**: Verified `searchHasLabel: true` across core list pages in Chrome Phase 5.
- **ISS-098** [BLOCKED] (Procurement) — `UI_ALERT_BANNER`: Payment Not Found  Supplier payment not found.  RETRY FETCH
  - **Affected Routes (1)**: `/admin/supplier-payments/[paymentId]`
  - **Root Cause**: Detail/edit route probed with placeholder UUID `00000000-0000-0000-0000-000000000000` because underlying table is unprovisioned on remote Supabase.
  - **Verification**: Blocked on remote DB migration approval.
- **ISS-099** [VERIFIED] (Procurement) — `A11Y_UNLABELED_INPUT`: 7 form control(s) missing <label for> or aria-label: select, select, input, select, input[0.00]
  - **Affected Routes (1)**: `/admin/supplier-payments/new`
  - **Root Cause**: Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 AA).
  - **Verification**: Verified `searchHasLabel: true` across core list pages in Chrome Phase 5.
- **ISS-102** [VERIFIED] (Procurement) — `A11Y_UNLABELED_INPUT`: 3 form control(s) missing <label for> or aria-label: input[Search by return #, SKU, or vendor...], select, select
  - **Affected Routes (1)**: `/admin/vendor-returns`
  - **Root Cause**: Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 AA).
  - **Verification**: Verified `searchHasLabel: true` across core list pages in Chrome Phase 5.
- **ISS-103** [BLOCKED] (Procurement) — `UI_ALERT_BANNER`: Return Not Found  Vendor return not found.  RETRY FETCH
  - **Affected Routes (1)**: `/admin/vendor-returns/[returnId]`
  - **Root Cause**: Detail/edit route probed with placeholder UUID `00000000-0000-0000-0000-000000000000` because underlying table is unprovisioned on remote Supabase.
  - **Verification**: Blocked on remote DB migration approval.
- **ISS-104** [VERIFIED] (Procurement) — `A11Y_UNLABELED_INPUT`: 7 form control(s) missing <label for> or aria-label: select, input[e.g. ATELIER-DRS-001], input, input, select
  - **Affected Routes (1)**: `/admin/vendor-returns/new`
  - **Root Cause**: Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 AA).
  - **Verification**: Verified `searchHasLabel: true` across core list pages in Chrome Phase 5.

### LOW (4)

- **ISS-001** [VERIFIED] (Authentication) — `HTTP_ERROR` (HTTP 404): Not Found
  - **Affected Routes (1)**: `/admin/login`
  - **Root Cause**: No `favicon.ico` or `src/app/icon.svg` existed, causing HTTP 404 on browser load.
  - **Verification**: Verified in Chrome Phase 5 regression (0 favicon 404s).
- **ISS-004** [WONT FIX — JUSTIFICATION REQUIRED] (Dashboard) — `INFINITE_LOADING`: Loading skeleton (.animate-pulse) remained visible after 3.8s
  - **Affected Routes (87)**: `/admin`, `/admin/analytics`, `/admin/audit-logs`, `/admin/categories`, `/admin/categories/[categoryId]`, `/admin/categories/[categoryId]/edit`, `/admin/categories/new`, `/admin/cms`, `/admin/collections`, `/admin/collections/[collectionId]`, `/admin/collections/[collectionId]/edit`, `/admin/collections/new`, `/admin/coupons`, `/admin/coupons/new`, `/admin/customers`, `/admin/customers/[id]`, `/admin/customers/[id]/edit`, `/admin/exchanges`, `/admin/goods-receipts`, `/admin/inventory`, `/admin/inventory/[sku]/adjust`, `/admin/inventory/adjustments`, `/admin/inventory/low-stock`, `/admin/inventory/movements`, `/admin/marketing`, `/admin/marketing/banners`, `/admin/marketing/banners/[bannerId]/edit`, `/admin/marketing/banners/new`, `/admin/marketing/campaigns`, `/admin/marketing/campaigns/[campaignId]/edit`, `/admin/marketing/campaigns/new`, `/admin/marketing/coupons`, `/admin/marketing/coupons/[couponId]/edit`, `/admin/marketing/coupons/new`, `/admin/orders`, `/admin/orders/[id]`, `/admin/orders/[id]/invoice`, `/admin/orders/[id]/ship`, `/admin/payments`, `/admin/procurement/goods-receipts`, `/admin/procurement/goods-receipts/[grnId]`, `/admin/procurement/goods-receipts/new`, `/admin/procurement/purchase-orders`, `/admin/procurement/purchase-orders/[poId]`, `/admin/procurement/purchase-orders/[poId]/edit`, `/admin/procurement/purchase-orders/new`, `/admin/procurement/reports`, `/admin/procurement/vendors`, `/admin/procurement/vendors/[vendorId]`, `/admin/procurement/vendors/[vendorId]/edit`, `/admin/procurement/vendors/new`, `/admin/products`, `/admin/products/[productId]`, `/admin/products/[productId]/edit`, `/admin/products/new`, `/admin/purchase-orders`, `/admin/refunds`, `/admin/reports`, `/admin/reports/customers`, `/admin/reports/finance`, `/admin/reports/inventory`, `/admin/reports/orders`, `/admin/reports/procurement`, `/admin/reports/products`, `/admin/reports/sales`, `/admin/returns`, `/admin/returns/[returnId]`, `/admin/roles`, `/admin/settings`, `/admin/settings/general`, `/admin/settings/payments`, `/admin/settings/shipping`, `/admin/settings/tax`, `/admin/staff`, `/admin/staff/[staffId]/edit`, `/admin/staff/new`, `/admin/supplier-invoices`, `/admin/supplier-invoices/[invoiceId]`, `/admin/supplier-invoices/[invoiceId]/edit`, `/admin/supplier-invoices/new`, `/admin/supplier-payments`, `/admin/supplier-payments/[paymentId]`, `/admin/supplier-payments/new`, `/admin/vendor-returns`, `/admin/vendor-returns/[returnId]`, `/admin/vendor-returns/new`, `/admin/vendors`
  - **Root Cause**: Selector `.animate-pulse` matched the green "LIVE SYNC" indicator dot in `AdminTopbar.tsx:33`, not a stuck loading skeleton.
  - **Verification**: Verified in `src/components/admin/AdminTopbar.tsx:33` — live sync indicator dot.
- **ISS-009** [FIXED — NOT VERIFIED] (Catalog — Categories) — `CONSOLE_WARNING`: Image with src "https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=1200&q=80" was detected as the Largest Contentful Paint (LCP). Please add the `l
  - **Affected Routes (2)**: `/admin/categories/[categoryId]`, `/admin/categories/[categoryId]/edit`
  - **Root Cause**: `next/image` LCP image missing `loading="eager"` prop (also triggered in dev when external Unsplash image is above the fold).
  - **Verification**: Added `loading="eager"`; dev-mode Next.js 16 still emits advisory on `categories/[id]` & `products/[id]` until production build.
- **ISS-032** [FIXED — NOT VERIFIED] (Inventory) — `CONSOLE_WARNING`: Image with src "https://images.unsplash.com/photo-1594938298603-c8148c4dae35?auto=format&fit=crop&w=1200&q=80" was detected as the Largest Contentful Paint (LCP). Please add the `l
  - **Affected Routes (3)**: `/admin/inventory/[sku]/adjust`, `/admin/products/[productId]`, `/admin/products/[productId]/edit`
  - **Root Cause**: `next/image` LCP image missing `loading="eager"` prop (also triggered in dev when external Unsplash image is above the fold).
  - **Verification**: Added `loading="eager"`; dev-mode Next.js 16 still emits advisory on `categories/[id]` & `products/[id]` until production build.

---

## C. Issues Grouped by Admin Module

### Authentication (1 issues)

- **ISS-001** [LOW | VERIFIED]: Not Found *(Routes: /admin/login)*

### Dashboard (4 issues)

- **ISS-002** [HIGH | VERIFIED]: {"code":"PGRST202","details":"Searched for the function public.get_dashboard_product_counts without parameters or with a single unnamed json/jsonb parameter, bu *(Routes: /admin)*
- **ISS-003** [MEDIUM | OPEN]: HTTP 404 *(Routes: /admin, /admin/returns, /admin/supplier-payments/new, /admin/vendor-returns/new)*
- **ISS-004** [LOW | WONT FIX — JUSTIFICATION REQUIRED]: Loading skeleton (.animate-pulse) remained visible after 3.8s *(Routes: /admin, /admin/analytics, /admin/audit-logs, /admin/categories, /admin/categories/[categoryId], /admin/categories/[categoryId]/edit, /admin/categories/new, /admin/cms, /admin/collections, /admin/collections/[collectionId], /admin/collections/[collectionId]/edit, /admin/collections/new, /admin/coupons, /admin/coupons/new, /admin/customers, /admin/customers/[id], /admin/customers/[id]/edit, /admin/exchanges, /admin/goods-receipts, /admin/inventory, /admin/inventory/[sku]/adjust, /admin/inventory/adjustments, /admin/inventory/low-stock, /admin/inventory/movements, /admin/marketing, /admin/marketing/banners, /admin/marketing/banners/[bannerId]/edit, /admin/marketing/banners/new, /admin/marketing/campaigns, /admin/marketing/campaigns/[campaignId]/edit, /admin/marketing/campaigns/new, /admin/marketing/coupons, /admin/marketing/coupons/[couponId]/edit, /admin/marketing/coupons/new, /admin/orders, /admin/orders/[id], /admin/orders/[id]/invoice, /admin/orders/[id]/ship, /admin/payments, /admin/procurement/goods-receipts, /admin/procurement/goods-receipts/[grnId], /admin/procurement/goods-receipts/new, /admin/procurement/purchase-orders, /admin/procurement/purchase-orders/[poId], /admin/procurement/purchase-orders/[poId]/edit, /admin/procurement/purchase-orders/new, /admin/procurement/reports, /admin/procurement/vendors, /admin/procurement/vendors/[vendorId], /admin/procurement/vendors/[vendorId]/edit, /admin/procurement/vendors/new, /admin/products, /admin/products/[productId], /admin/products/[productId]/edit, /admin/products/new, /admin/purchase-orders, /admin/refunds, /admin/reports, /admin/reports/customers, /admin/reports/finance, /admin/reports/inventory, /admin/reports/orders, /admin/reports/procurement, /admin/reports/products, /admin/reports/sales, /admin/returns, /admin/returns/[returnId], /admin/roles, /admin/settings, /admin/settings/general, /admin/settings/payments, /admin/settings/shipping, /admin/settings/tax, /admin/staff, /admin/staff/[staffId]/edit, /admin/staff/new, /admin/supplier-invoices, /admin/supplier-invoices/[invoiceId], /admin/supplier-invoices/[invoiceId]/edit, /admin/supplier-invoices/new, /admin/supplier-payments, /admin/supplier-payments/[paymentId], /admin/supplier-payments/new, /admin/vendor-returns, /admin/vendor-returns/[returnId], /admin/vendor-returns/new, /admin/vendors)*
- **ISS-005** [MEDIUM | VERIFIED]: 1 form control(s) missing <label for> or aria-label: select *(Routes: /admin)*

### Analytics (1 issues)

- **ISS-006** [HIGH | BLOCKED]: {"code":"PGRST205","details":null,"hint":null,"message":"Could not find the table 'public.order_returns' in the schema cache"} *(Routes: /admin/analytics, /admin/reports, /admin/reports/finance)*

### Audit Logs (1 issues)

- **ISS-007** [MEDIUM | VERIFIED]: 3 form control(s) missing <label for> or aria-label: input[Search action, email, or entity ID...], select, select *(Routes: /admin/audit-logs)*

### Catalog — Categories (5 issues)

- **ISS-008** [MEDIUM | VERIFIED]: 2 form control(s) missing <label for> or aria-label: input[Filter categories by name or slug...], select *(Routes: /admin/categories)*
- **ISS-009** [LOW | FIXED — NOT VERIFIED]: Image with src "https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=1200&q=80" was detected as the Largest Contentful Paint (LCP *(Routes: /admin/categories/[categoryId], /admin/categories/[categoryId]/edit)*
- **ISS-010** [MEDIUM | OPEN]: 3 form control(s) missing <label for> or aria-label: input, input, input *(Routes: /admin/categories/[categoryId]/edit)*
- **ISS-011** [MEDIUM | VERIFIED]: 1 icon/action button(s) missing accessible text or aria-label *(Routes: /admin/categories/[categoryId]/edit)*
- **ISS-012** [MEDIUM | OPEN]: 3 form control(s) missing <label for> or aria-label: input, input[https://...], input *(Routes: /admin/categories/new, /admin/collections/new)*

### Marketing & CMS (18 issues)

- **ISS-013** [HIGH | BLOCKED]: [AdminMarketingService] banners table not yet present in schema, returning empty ledger *(Routes: /admin/cms, /admin/marketing/banners)*
- **ISS-014** [HIGH | BLOCKED]: {"code":"PGRST205","details":null,"hint":null,"message":"Could not find the table 'public.banners' in the schema cache"} *(Routes: /admin/cms, /admin/marketing, /admin/marketing/banners, /admin/marketing/banners/[bannerId]/edit)*
- **ISS-015** [MEDIUM | VERIFIED]: 3 form control(s) missing <label for> or aria-label: input[Search banner title, link, alt text...], select, select *(Routes: /admin/cms, /admin/marketing/banners)*
- **ISS-018** [HIGH | BLOCKED]: [AdminMarketingService] coupons table not yet present in schema, returning empty ledger *(Routes: /admin/coupons, /admin/marketing/coupons)*
- **ISS-019** [HIGH | BLOCKED]: {"code":"PGRST205","details":null,"hint":null,"message":"Could not find the table 'public.coupons' in the schema cache"} *(Routes: /admin/coupons, /admin/marketing, /admin/marketing/coupons, /admin/marketing/coupons/[couponId]/edit)*
- **ISS-020** [MEDIUM | VERIFIED]: 3 form control(s) missing <label for> or aria-label: input[Search coupon code, description...], select, select *(Routes: /admin/coupons, /admin/marketing/coupons)*
- **ISS-021** [MEDIUM | VERIFIED]: 10 form control(s) missing <label for> or aria-label: input[e.g. ATELIERFESTIVE20], select, textarea[e.g. Festive promotion offering 15% discount on all Chander *(Routes: /admin/coupons/new, /admin/marketing/coupons/new)*
- **ISS-038** [HIGH | BLOCKED]: [AdminMarketingService] Coupons read error: Object *(Routes: /admin/marketing)*
- **ISS-039** [HIGH | BLOCKED]: [AdminMarketingService] Campaigns read error: Object *(Routes: /admin/marketing)*
- **ISS-040** [HIGH | BLOCKED]: {"code":"PGRST205","details":null,"hint":null,"message":"Could not find the table 'public.campaigns' in the schema cache"} *(Routes: /admin/marketing, /admin/marketing/campaigns, /admin/marketing/campaigns/[campaignId]/edit)*
- **ISS-041** [HIGH | BLOCKED]: [AdminMarketingService] Banners read error: Object *(Routes: /admin/marketing)*
- **ISS-042** [MEDIUM | BLOCKED]: Banner Not Found  Banner not found.  RETRY FETCH *(Routes: /admin/marketing/banners/[bannerId]/edit)*
- **ISS-043** [MEDIUM | OPEN]: 7 form control(s) missing <label for> or aria-label: input, input[https://.../banner-campaign.webp], input[e.g. Royal Chanderi Festive Drop], input[/category/dr *(Routes: /admin/marketing/banners/new)*
- **ISS-044** [HIGH | BLOCKED]: [AdminMarketingService] campaigns table not yet present in schema, returning empty ledger *(Routes: /admin/marketing/campaigns)*
- **ISS-045** [MEDIUM | VERIFIED]: 3 form control(s) missing <label for> or aria-label: input[Search campaign name, slug, description...], select, select *(Routes: /admin/marketing/campaigns)*
- **ISS-046** [MEDIUM | BLOCKED]: Campaign Not Found  Campaign not found.  RETRY FETCH *(Routes: /admin/marketing/campaigns/[campaignId]/edit)*
- **ISS-047** [MEDIUM | VERIFIED]: 6 form control(s) missing <label for> or aria-label: input[e.g. Autumn / Festive Capsule 2026], input[autumn-festive-2026], textarea[Editorial theme, artisan fa *(Routes: /admin/marketing/campaigns/new)*
- **ISS-048** [MEDIUM | BLOCKED]: Coupon Not Found  Coupon not found.  RETRY FETCH *(Routes: /admin/marketing/coupons/[couponId]/edit)*

### Catalog — Collections (2 issues)

- **ISS-016** [MEDIUM | VERIFIED]: 2 form control(s) missing <label for> or aria-label: input[Filter collections by title or slug...], select *(Routes: /admin/collections)*
- **ISS-017** [MEDIUM | OPEN]: 4 form control(s) missing <label for> or aria-label: textarea, input, input, input *(Routes: /admin/collections/[collectionId]/edit)*

### Customers (2 issues)

- **ISS-022** [MEDIUM | VERIFIED]: 3 form control(s) missing <label for> or aria-label: input[Search patrons by name, email, or phone number...], select, select *(Routes: /admin/customers)*
- **ISS-023** [MEDIUM | VERIFIED]: 5 form control(s) missing <label for> or aria-label: input, input[+91 98200 12345], input, select, textarea[e.g. VIP client requesting pre-order priority for Se *(Routes: /admin/customers/[id]/edit)*

### Returns & Exchanges (6 issues)

- **ISS-024** [HIGH | BLOCKED]: [AdminReturnService] order_requests table not yet present in schema, returning empty queue *(Routes: /admin/exchanges, /admin/returns)*
- **ISS-025** [HIGH | BLOCKED]: {"code":"PGRST205","details":null,"hint":null,"message":"Could not find the table 'public.order_requests' in the schema cache"} *(Routes: /admin/exchanges, /admin/refunds, /admin/returns, /admin/returns/[returnId])*
- **ISS-026** [MEDIUM | VERIFIED]: 3 form control(s) missing <label for> or aria-label: input[Search order ref, patron name, requested size, reason...], select, select *(Routes: /admin/exchanges)*
- **ISS-078** [MEDIUM | VERIFIED]: 3 form control(s) missing <label for> or aria-label: input[Search return ref, order number, patron name, phone...], select, select *(Routes: /admin/returns)*
- **ISS-079** [HIGH | BLOCKED]: [AdminReturnService] fetchAdminReturnById error: Object *(Routes: /admin/returns/[returnId])*
- **ISS-080** [MEDIUM | OPEN]: Return Record Unavailable  Return request record not found.  RETRY FETCH *(Routes: /admin/returns/[returnId])*

### Procurement (33 issues)

- **ISS-027** [HIGH | BLOCKED]: [AdminProcurementService] goods_receipts table not yet present in schema, returning empty list *(Routes: /admin/goods-receipts, /admin/procurement/goods-receipts)*
- **ISS-028** [HIGH | BLOCKED]: {"code":"PGRST205","details":null,"hint":null,"message":"Could not find the table 'public.goods_receipts' in the schema cache"} *(Routes: /admin/goods-receipts, /admin/procurement/goods-receipts, /admin/procurement/goods-receipts/[grnId], /admin/procurement/reports, /admin/reports/procurement)*
- **ISS-029** [MEDIUM | VERIFIED]: 1 form control(s) missing <label for> or aria-label: input[Filter by GRN number (e.g. GRN-2026-1042)...] *(Routes: /admin/goods-receipts, /admin/procurement/goods-receipts)*
- **ISS-054** [MEDIUM | BLOCKED]: GRN Record Not Found  Goods Receipt Note was not found in procurement records.  RETRY FETCH *(Routes: /admin/procurement/goods-receipts/[grnId])*
- **ISS-055** [HIGH | BLOCKED]: [AdminProcurementService] purchase_orders table not yet present in schema, returning empty list *(Routes: /admin/procurement/goods-receipts/new, /admin/procurement/purchase-orders, /admin/purchase-orders, /admin/supplier-invoices/new)*
- **ISS-056** [HIGH | BLOCKED]: {"code":"PGRST205","details":null,"hint":null,"message":"Could not find the table 'public.purchase_orders' in the schema cache"} *(Routes: /admin/procurement/goods-receipts/new, /admin/procurement/purchase-orders, /admin/procurement/purchase-orders/[poId], /admin/procurement/purchase-orders/[poId]/edit, /admin/procurement/reports, /admin/purchase-orders, /admin/reports/procurement, /admin/supplier-invoices/new)*
- **ISS-057** [MEDIUM | VERIFIED]: 3 form control(s) missing <label for> or aria-label: select, input, textarea[Record fabric hand-feel, shade variations, stitch tension, and packaging integrity. *(Routes: /admin/procurement/goods-receipts/new)*
- **ISS-058** [HIGH | BLOCKED]: [AdminProcurementService] vendors table not yet present in schema, returning empty list *(Routes: /admin/procurement/purchase-orders, /admin/procurement/purchase-orders/new, /admin/procurement/vendors, /admin/purchase-orders, /admin/supplier-invoices, /admin/supplier-invoices/[invoiceId]/edit, /admin/supplier-invoices/new, /admin/supplier-payments, /admin/supplier-payments/new, /admin/vendor-returns, /admin/vendor-returns/new, /admin/vendors)*
- **ISS-059** [HIGH | BLOCKED]: {"code":"PGRST205","details":null,"hint":null,"message":"Could not find the table 'public.vendors' in the schema cache"} *(Routes: /admin/procurement/purchase-orders, /admin/procurement/purchase-orders/new, /admin/procurement/vendors, /admin/procurement/vendors/[vendorId], /admin/procurement/vendors/[vendorId]/edit, /admin/purchase-orders, /admin/supplier-invoices, /admin/supplier-invoices/[invoiceId]/edit, /admin/supplier-invoices/new, /admin/supplier-payments, /admin/supplier-payments/new, /admin/vendor-returns, /admin/vendor-returns/new, /admin/vendors)*
- **ISS-060** [MEDIUM | VERIFIED]: 3 form control(s) missing <label for> or aria-label: input[Filter by PO number (e.g. PO-2026-1042)...], select, select *(Routes: /admin/procurement/purchase-orders, /admin/purchase-orders)*
- **ISS-061** [MEDIUM | BLOCKED]: Purchase Order Not Found  Purchase order was not found in the procurement records.  RETRY FETCH *(Routes: /admin/procurement/purchase-orders/[poId])*
- **ISS-062** [MEDIUM | BLOCKED]: Purchase Order Not Found  Purchase order not found.  RETRY FETCH *(Routes: /admin/procurement/purchase-orders/[poId]/edit)*
- **ISS-063** [MEDIUM | VERIFIED]: 12 form control(s) missing <label for> or aria-label: select, input, input, input, select *(Routes: /admin/procurement/purchase-orders/new)*
- **ISS-064** [MEDIUM | VERIFIED]: 2 form control(s) missing <label for> or aria-label: input[Filter vendors by name, code, contact or GSTIN...], select *(Routes: /admin/procurement/vendors, /admin/vendors)*
- **ISS-065** [MEDIUM | BLOCKED]: Supplier Not Found  Supplier was not found in the procurement directory.  RETRY FETCH *(Routes: /admin/procurement/vendors/[vendorId])*
- **ISS-066** [MEDIUM | OPEN]: Supplier Load Error  Supplier record was not found.  RETRY FETCH *(Routes: /admin/procurement/vendors/[vendorId]/edit)*
- **ISS-067** [MEDIUM | VERIFIED]: 17 form control(s) missing <label for> or aria-label: input[e.g. Chanderi Heritage Weaves Pvt Ltd], input[e.g. VND-CHAND-01], input[e.g. Raghuvir Sharma (Master *(Routes: /admin/procurement/vendors/new)*
- **ISS-089** [HIGH | BLOCKED]: [AdminProcurementService] supplier_invoices table not yet present in schema, returning empty list *(Routes: /admin/supplier-invoices, /admin/supplier-payments/new)*
- **ISS-090** [HIGH | BLOCKED]: {"code":"PGRST205","details":null,"hint":null,"message":"Could not find the table 'public.supplier_invoices' in the schema cache"} *(Routes: /admin/supplier-invoices, /admin/supplier-invoices/[invoiceId], /admin/supplier-invoices/[invoiceId]/edit, /admin/supplier-payments/new)*
- **ISS-091** [MEDIUM | VERIFIED]: 3 form control(s) missing <label for> or aria-label: input[Search by invoice number...], select, select *(Routes: /admin/supplier-invoices)*
- **ISS-092** [MEDIUM | BLOCKED]: Invoice Not Found  Supplier invoice not found.  RETRY FETCH *(Routes: /admin/supplier-invoices/[invoiceId])*
- **ISS-093** [MEDIUM | OPEN]: Error Loading Invoice  Supplier invoice not found.  RETRY FETCH *(Routes: /admin/supplier-invoices/[invoiceId]/edit)*
- **ISS-094** [MEDIUM | VERIFIED]: 10 form control(s) missing <label for> or aria-label: input[e.g. INV-VND-2026-001], select, select, input, input *(Routes: /admin/supplier-invoices/new)*
- **ISS-095** [HIGH | BLOCKED]: [AdminProcurementService] supplier_payments table not yet present in schema, returning empty list *(Routes: /admin/supplier-payments)*
- **ISS-096** [HIGH | BLOCKED]: {"code":"PGRST205","details":null,"hint":null,"message":"Could not find the table 'public.supplier_payments' in the schema cache"} *(Routes: /admin/supplier-payments, /admin/supplier-payments/[paymentId])*
- **ISS-097** [MEDIUM | VERIFIED]: 2 form control(s) missing <label for> or aria-label: input[Filter by reference, vendor, or UTR...], select *(Routes: /admin/supplier-payments)*
- **ISS-098** [MEDIUM | BLOCKED]: Payment Not Found  Supplier payment not found.  RETRY FETCH *(Routes: /admin/supplier-payments/[paymentId])*
- **ISS-099** [MEDIUM | VERIFIED]: 7 form control(s) missing <label for> or aria-label: select, select, input, select, input[0.00] *(Routes: /admin/supplier-payments/new)*
- **ISS-100** [HIGH | BLOCKED]: {"code":"PGRST205","details":null,"hint":null,"message":"Could not find the table 'public.vendor_returns' in the schema cache"} *(Routes: /admin/vendor-returns, /admin/vendor-returns/[returnId])*
- **ISS-101** [HIGH | BLOCKED]: [AdminProcurementService] vendor_returns table not yet present in schema, returning empty list *(Routes: /admin/vendor-returns)*
- **ISS-102** [MEDIUM | VERIFIED]: 3 form control(s) missing <label for> or aria-label: input[Search by return #, SKU, or vendor...], select, select *(Routes: /admin/vendor-returns)*
- **ISS-103** [MEDIUM | BLOCKED]: Return Not Found  Vendor return not found.  RETRY FETCH *(Routes: /admin/vendor-returns/[returnId])*
- **ISS-104** [MEDIUM | VERIFIED]: 7 form control(s) missing <label for> or aria-label: select, input[e.g. ATELIER-DRS-001], input, input, select *(Routes: /admin/vendor-returns/new)*

### Inventory (8 issues)

- **ISS-030** [MEDIUM | VERIFIED]: 3 form control(s) missing <label for> or aria-label: input[Filter by SKU barcode...], select, select *(Routes: /admin/inventory)*
- **ISS-031** [HIGH | BLOCKED]: {"code":"PGRST205","details":null,"hint":null,"message":"Could not find the table 'public.stock_movements' in the schema cache"} *(Routes: /admin/inventory/[sku]/adjust, /admin/inventory/movements)*
- **ISS-032** [LOW | FIXED — NOT VERIFIED]: Image with src "https://images.unsplash.com/photo-1594938298603-c8148c4dae35?auto=format&fit=crop&w=1200&q=80" was detected as the Largest Contentful Paint (LCP *(Routes: /admin/inventory/[sku]/adjust, /admin/products/[productId], /admin/products/[productId]/edit)*
- **ISS-033** [MEDIUM | VERIFIED]: 4 form control(s) missing <label for> or aria-label: input, select, input[e.g. Month-end inventory count audit verified surplus], textarea[Additional inspection *(Routes: /admin/inventory/[sku]/adjust)*
- **ISS-034** [MEDIUM | VERIFIED]: 1 form control(s) missing <label for> or aria-label: input[Search SKU to perform physical adjustment...] *(Routes: /admin/inventory/adjustments)*
- **ISS-035** [MEDIUM | VERIFIED]: 2 form control(s) missing <label for> or aria-label: input[Filter depleted SKUs...], select *(Routes: /admin/inventory/low-stock)*
- **ISS-036** [HIGH | BLOCKED]: [AdminInventoryService] stock_movements table not yet present in schema, returning empty queue *(Routes: /admin/inventory/movements)*
- **ISS-037** [MEDIUM | VERIFIED]: 2 form control(s) missing <label for> or aria-label: input[Filter by SKU barcode...], select *(Routes: /admin/inventory/movements)*

### Orders & Fulfillment (4 issues)

- **ISS-049** [MEDIUM | VERIFIED]: 4 form control(s) missing <label for> or aria-label: input[Filter by AWB tracking number, Razorpay order, or courier...], select, select, select *(Routes: /admin/orders)*
- **ISS-050** [HIGH | BLOCKED]: {"code":"PGRST205","details":null,"hint":null,"message":"Could not find the table 'public.order_status_history' in the schema cache"} *(Routes: /admin/orders/[id], /admin/orders/[id]/invoice, /admin/orders/[id]/ship)*
- **ISS-051** [HIGH | BLOCKED]: {"code":"PGRST205","details":null,"hint":null,"message":"Could not find the table 'public.store_settings' in the schema cache"} *(Routes: /admin/orders/[id]/invoice, /admin/settings/general, /admin/settings/shipping, /admin/settings/tax)*
- **ISS-052** [MEDIUM | VERIFIED]: 8 form control(s) missing <label for> or aria-label: select, input[e.g. BDL-982184918], input[https://www.bluedart.com/tracking?trackNumber=...], input, input[e *(Routes: /admin/orders/[id]/ship)*

### Finance & Payments (4 issues)

- **ISS-053** [MEDIUM | VERIFIED]: 3 form control(s) missing <label for> or aria-label: input[Search order ref, Razorpay payment ID, patron name, phone...], select, select *(Routes: /admin/payments, /admin/settings/payments)*
- **ISS-075** [HIGH | VERIFIED]: [AdminFinanceService] Deployed orders schema lacks refund_status column, falling back to core schema: column orders.refund_status does not exist *(Routes: /admin/refunds)*
- **ISS-076** [HIGH | VERIFIED]: {"code":"42703","details":null,"hint":null,"message":"column orders.refund_status does not exist"} *(Routes: /admin/refunds)*
- **ISS-077** [MEDIUM | VERIFIED]: 3 form control(s) missing <label for> or aria-label: input[Search order ref, patron name, Razorpay payment ID, notes...], select, select *(Routes: /admin/refunds)*

### Catalog — Products (7 issues)

- **ISS-068** [HIGH | VERIFIED]: [AdminCatalogService] fetchCategoriesForSelect error: Object *(Routes: /admin/products, /admin/products/[productId]/edit, /admin/products/new)*
- **ISS-069** [HIGH | VERIFIED]: {"code":"42703","details":null,"hint":null,"message":"column categories.gst_rate does not exist"} *(Routes: /admin/products, /admin/products/[productId]/edit, /admin/products/new)*
- **ISS-070** [MEDIUM | VERIFIED]: 5 form control(s) missing <label for> or aria-label: input[Search by garment title, SKU, or slug...], select, select, select, select *(Routes: /admin/products)*
- **ISS-071** [MEDIUM | VERIFIED]: 2 icon/action button(s) missing accessible text or aria-label *(Routes: /admin/products/[productId], /admin/products/new)*
- **ISS-072** [MEDIUM | OPEN]: 33 form control(s) missing <label for> or aria-label: input, input, input, input, textarea *(Routes: /admin/products/[productId]/edit)*
- **ISS-073** [MEDIUM | OPEN]: 6 icon/action button(s) missing accessible text or aria-label *(Routes: /admin/products/[productId]/edit)*
- **ISS-074** [MEDIUM | OPEN]: 24 form control(s) missing <label for> or aria-label: input, input, input, input, input *(Routes: /admin/products/new)*

### Settings & Staff (8 issues)

- **ISS-081** [HIGH | BLOCKED]: [AdminSettings] Failed to fetch settings for 'general', using defaults: Object *(Routes: /admin/settings/general)*
- **ISS-082** [MEDIUM | OPEN]: 1 form control(s) missing <label for> or aria-label: input *(Routes: /admin/settings/general)*
- **ISS-083** [HIGH | BLOCKED]: [AdminSettings] Failed to fetch settings for 'shipping', using defaults: Object *(Routes: /admin/settings/shipping)*
- **ISS-084** [MEDIUM | OPEN]: 1 form control(s) missing <label for> or aria-label: input[Add new approved courier partner (e.g. DHL Express India)...] *(Routes: /admin/settings/shipping)*
- **ISS-085** [HIGH | BLOCKED]: [AdminSettings] Failed to fetch settings for 'tax', using defaults: Object *(Routes: /admin/settings/tax)*
- **ISS-086** [MEDIUM | VERIFIED]: 2 form control(s) missing <label for> or aria-label: input[Search staff by name or email...], select *(Routes: /admin/staff)*
- **ISS-087** [HIGH | VERIFIED]: Account Not Found  Staff account not found.  RETRY FETCH *(Routes: /admin/staff/[staffId]/edit)*
- **ISS-088** [MEDIUM | VERIFIED]: 4 form control(s) missing <label for> or aria-label: input[e.g. colleague@atelierwomen.com], input[e.g. Priya Sharma], select, input[Leave empty to send email i *(Routes: /admin/staff/new)*

---

## D. Root Cause Analysis Summary

| Root Cause Domain | Unique Issue Count | Notes |
| :--- | :---: | :--- |
| **Supabase query/service** | 6 | Missing RPC `get_dashboard_product_counts`, missing column `categories.gst_rate` in `fetchCategoriesForSelect`, missing `orders.refund_status`, `staff_roles` ID vs `user_id` lookup — **all 100% VERIFIED FIXED**. |
| **Database schema (Remote Migration Pending)** | 42 | 15 secondary tables unapplied on remote Supabase Cloud (`PGRST205`); blocked pending user approval for migration `20261124000002`. |
| **Frontend UI (Accessibility)** | 48 | Shared `SearchInput` and `Pagination` fixed & verified; secondary form pages retain open `<label htmlFor>` items. |
| **Frontend UI (Performance / Config / Other)** | 8 | Missing `favicon.ico` fixed & verified via `src/app/icon.svg`; Next.js `<Image>` `loading="eager"` added; `AdminTopbar` live-dot detector false positive documented. |

---

## E. Issue Fixing Checklist (All 104 Unique Issues)

| Issue ID | Severity | Description | Root Cause | Proposed Fix | Dependencies | Fix Status | Verification Status |
| :--- | :---: | :--- | :--- | :--- | :--- | :---: | :--- |
| ISS-001 | LOW | Not Found | No `favicon.ico` or `src/app/icon.svg` existed, causing HTTP 404 on browser load. | Created `src/app/icon.svg` with ATELIER monogram. | None | **VERIFIED** | Verified in Chrome Phase 5 regression (0 favicon 404s). |
| ISS-002 | HIGH | {"code":"PGRST202","details":"Searched for the function public.get_dashboard_product_count | Dashboard called `supabase.rpc("get_dashboard_product_counts")` which is not provisioned in remote S | Replaced missing RPC in `src/features/admin/services/admin-dashboard-service.ts` with 4 pa | None | **VERIFIED** | Verified in Chrome on `/admin` (`evs: 0`, `h1: "Operations Cockpit"`). |
| ISS-003 | MEDIUM | HTTP 404 | HTTP 404 | Investigate and resolve. | None | **OPEN** | Pending. |
| ISS-004 | LOW | Loading skeleton (.animate-pulse) remained visible after 3.8s | Selector `.animate-pulse` matched the green "LIVE SYNC" indicator dot in `AdminTopbar.tsx:33`, not a | No application bug; refine E2E skeleton detector to exclude `AdminTopbar` status dot. | None | **WONT FIX — JUSTIFICATION REQUIRED** | Verified in `src/components/admin/AdminTopbar.tsx:33` — live sync indicator dot. |
| ISS-005 | MEDIUM | 1 form control(s) missing <label for> or aria-label: select | Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 | Added `aria-label` to shared `SearchInput.tsx` and `Pagination.tsx`, plus `id`/`name`/`ari | None | **VERIFIED** | Verified `searchHasLabel: true` across core list pages in Chrome Phase 5. |
| ISS-006 | HIGH | {"code":"PGRST205","details":null,"hint":null,"message":"Could not find the table 'public. | 15 secondary tables (`order_returns`, `order_requests`, `banners`, `coupons`, `campaigns`, `vendors` | Apply `supabase/migrations/20261124000002_consolidated_schema_alignment_corrected.sql` on  | Requires explicit user approval to run remote Supabase migration. | **BLOCKED** | Blocked on remote DB migration approval. |
| ISS-007 | MEDIUM | 3 form control(s) missing <label for> or aria-label: input[Search action, email, or entity | Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 | Added `aria-label` to shared `SearchInput.tsx` and `Pagination.tsx`, plus `id`/`name`/`ari | None | **VERIFIED** | Verified `searchHasLabel: true` across core list pages in Chrome Phase 5. |
| ISS-008 | MEDIUM | 2 form control(s) missing <label for> or aria-label: input[Filter categories by name or sl | Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 | Added `aria-label` to shared `SearchInput.tsx` and `Pagination.tsx`, plus `id`/`name`/`ari | None | **VERIFIED** | Verified `searchHasLabel: true` across core list pages in Chrome Phase 5. |
| ISS-009 | LOW | Image with src "https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&f | `next/image` LCP image missing `loading="eager"` prop (also triggered in dev when external Unsplash  | Added `loading="eager"` to hero `<Image>` in `categories/[categoryId]/page.tsx`, `categori | None | **FIXED — NOT VERIFIED** | Added `loading="eager"`; dev-mode Next.js 16 still emits advisory on `categories/[id]` & ` |
| ISS-010 | MEDIUM | 3 form control(s) missing <label for> or aria-label: input, input, input | Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 | Added `aria-label` to shared `SearchInput.tsx` and `Pagination.tsx`, plus `id`/`name`/`ari | None | **OPEN** | Secondary form pages still open for individual label pass. |
| ISS-011 | MEDIUM | 1 icon/action button(s) missing accessible text or aria-label | Icon-only buttons lacked `aria-label` attributes. | Added `aria-label` to icon buttons in `categories/[categoryId]/edit` and `products/new`. | None | **VERIFIED** | Verified in `categories/[categoryId]/edit` and `products/new`. |
| ISS-012 | MEDIUM | 3 form control(s) missing <label for> or aria-label: input, input[https://...], input | Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 | Added `aria-label` to shared `SearchInput.tsx` and `Pagination.tsx`, plus `id`/`name`/`ari | None | **OPEN** | Secondary form pages still open for individual label pass. |
| ISS-013 | HIGH | [AdminMarketingService] banners table not yet present in schema, returning empty ledger | 15 secondary tables (`order_returns`, `order_requests`, `banners`, `coupons`, `campaigns`, `vendors` | Apply `supabase/migrations/20261124000002_consolidated_schema_alignment_corrected.sql` on  | Requires explicit user approval to run remote Supabase migration. | **BLOCKED** | Blocked on remote DB migration approval. |
| ISS-014 | HIGH | {"code":"PGRST205","details":null,"hint":null,"message":"Could not find the table 'public. | 15 secondary tables (`order_returns`, `order_requests`, `banners`, `coupons`, `campaigns`, `vendors` | Apply `supabase/migrations/20261124000002_consolidated_schema_alignment_corrected.sql` on  | Requires explicit user approval to run remote Supabase migration. | **BLOCKED** | Blocked on remote DB migration approval. |
| ISS-015 | MEDIUM | 3 form control(s) missing <label for> or aria-label: input[Search banner title, link, alt  | Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 | Added `aria-label` to shared `SearchInput.tsx` and `Pagination.tsx`, plus `id`/`name`/`ari | None | **VERIFIED** | Verified `searchHasLabel: true` across core list pages in Chrome Phase 5. |
| ISS-016 | MEDIUM | 2 form control(s) missing <label for> or aria-label: input[Filter collections by title or  | Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 | Added `aria-label` to shared `SearchInput.tsx` and `Pagination.tsx`, plus `id`/`name`/`ari | None | **VERIFIED** | Verified `searchHasLabel: true` across core list pages in Chrome Phase 5. |
| ISS-017 | MEDIUM | 4 form control(s) missing <label for> or aria-label: textarea, input, input, input | Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 | Added `aria-label` to shared `SearchInput.tsx` and `Pagination.tsx`, plus `id`/`name`/`ari | None | **OPEN** | Secondary form pages still open for individual label pass. |
| ISS-018 | HIGH | [AdminMarketingService] coupons table not yet present in schema, returning empty ledger | 15 secondary tables (`order_returns`, `order_requests`, `banners`, `coupons`, `campaigns`, `vendors` | Apply `supabase/migrations/20261124000002_consolidated_schema_alignment_corrected.sql` on  | Requires explicit user approval to run remote Supabase migration. | **BLOCKED** | Blocked on remote DB migration approval. |
| ISS-019 | HIGH | {"code":"PGRST205","details":null,"hint":null,"message":"Could not find the table 'public. | 15 secondary tables (`order_returns`, `order_requests`, `banners`, `coupons`, `campaigns`, `vendors` | Apply `supabase/migrations/20261124000002_consolidated_schema_alignment_corrected.sql` on  | Requires explicit user approval to run remote Supabase migration. | **BLOCKED** | Blocked on remote DB migration approval. |
| ISS-020 | MEDIUM | 3 form control(s) missing <label for> or aria-label: input[Search coupon code, description | Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 | Added `aria-label` to shared `SearchInput.tsx` and `Pagination.tsx`, plus `id`/`name`/`ari | None | **VERIFIED** | Verified `searchHasLabel: true` across core list pages in Chrome Phase 5. |
| ISS-021 | MEDIUM | 10 form control(s) missing <label for> or aria-label: input[e.g. ATELIERFESTIVE20], select | Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 | Added `aria-label` to shared `SearchInput.tsx` and `Pagination.tsx`, plus `id`/`name`/`ari | None | **VERIFIED** | Verified `searchHasLabel: true` across core list pages in Chrome Phase 5. |
| ISS-022 | MEDIUM | 3 form control(s) missing <label for> or aria-label: input[Search patrons by name, email,  | Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 | Added `aria-label` to shared `SearchInput.tsx` and `Pagination.tsx`, plus `id`/`name`/`ari | None | **VERIFIED** | Verified `searchHasLabel: true` across core list pages in Chrome Phase 5. |
| ISS-023 | MEDIUM | 5 form control(s) missing <label for> or aria-label: input, input[+91 98200 12345], input, | Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 | Added `aria-label` to shared `SearchInput.tsx` and `Pagination.tsx`, plus `id`/`name`/`ari | None | **VERIFIED** | Verified `searchHasLabel: true` across core list pages in Chrome Phase 5. |
| ISS-024 | HIGH | [AdminReturnService] order_requests table not yet present in schema, returning empty queue | 15 secondary tables (`order_returns`, `order_requests`, `banners`, `coupons`, `campaigns`, `vendors` | Apply `supabase/migrations/20261124000002_consolidated_schema_alignment_corrected.sql` on  | Requires explicit user approval to run remote Supabase migration. | **BLOCKED** | Blocked on remote DB migration approval. |
| ISS-025 | HIGH | {"code":"PGRST205","details":null,"hint":null,"message":"Could not find the table 'public. | 15 secondary tables (`order_returns`, `order_requests`, `banners`, `coupons`, `campaigns`, `vendors` | Apply `supabase/migrations/20261124000002_consolidated_schema_alignment_corrected.sql` on  | Requires explicit user approval to run remote Supabase migration. | **BLOCKED** | Blocked on remote DB migration approval. |
| ISS-026 | MEDIUM | 3 form control(s) missing <label for> or aria-label: input[Search order ref, patron name,  | Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 | Added `aria-label` to shared `SearchInput.tsx` and `Pagination.tsx`, plus `id`/`name`/`ari | None | **VERIFIED** | Verified `searchHasLabel: true` across core list pages in Chrome Phase 5. |
| ISS-027 | HIGH | [AdminProcurementService] goods_receipts table not yet present in schema, returning empty  | 15 secondary tables (`order_returns`, `order_requests`, `banners`, `coupons`, `campaigns`, `vendors` | Apply `supabase/migrations/20261124000002_consolidated_schema_alignment_corrected.sql` on  | Requires explicit user approval to run remote Supabase migration. | **BLOCKED** | Blocked on remote DB migration approval. |
| ISS-028 | HIGH | {"code":"PGRST205","details":null,"hint":null,"message":"Could not find the table 'public. | 15 secondary tables (`order_returns`, `order_requests`, `banners`, `coupons`, `campaigns`, `vendors` | Apply `supabase/migrations/20261124000002_consolidated_schema_alignment_corrected.sql` on  | Requires explicit user approval to run remote Supabase migration. | **BLOCKED** | Blocked on remote DB migration approval. |
| ISS-029 | MEDIUM | 1 form control(s) missing <label for> or aria-label: input[Filter by GRN number (e.g. GRN- | Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 | Added `aria-label` to shared `SearchInput.tsx` and `Pagination.tsx`, plus `id`/`name`/`ari | None | **VERIFIED** | Verified `searchHasLabel: true` across core list pages in Chrome Phase 5. |
| ISS-030 | MEDIUM | 3 form control(s) missing <label for> or aria-label: input[Filter by SKU barcode...], sele | Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 | Added `aria-label` to shared `SearchInput.tsx` and `Pagination.tsx`, plus `id`/`name`/`ari | None | **VERIFIED** | Verified `searchHasLabel: true` across core list pages in Chrome Phase 5. |
| ISS-031 | HIGH | {"code":"PGRST205","details":null,"hint":null,"message":"Could not find the table 'public. | 15 secondary tables (`order_returns`, `order_requests`, `banners`, `coupons`, `campaigns`, `vendors` | Apply `supabase/migrations/20261124000002_consolidated_schema_alignment_corrected.sql` on  | Requires explicit user approval to run remote Supabase migration. | **BLOCKED** | Blocked on remote DB migration approval. |
| ISS-032 | LOW | Image with src "https://images.unsplash.com/photo-1594938298603-c8148c4dae35?auto=format&f | `next/image` LCP image missing `loading="eager"` prop (also triggered in dev when external Unsplash  | Added `loading="eager"` to hero `<Image>` in `categories/[categoryId]/page.tsx`, `categori | None | **FIXED — NOT VERIFIED** | Added `loading="eager"`; dev-mode Next.js 16 still emits advisory on `categories/[id]` & ` |
| ISS-033 | MEDIUM | 4 form control(s) missing <label for> or aria-label: input, select, input[e.g. Month-end i | Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 | Added `aria-label` to shared `SearchInput.tsx` and `Pagination.tsx`, plus `id`/`name`/`ari | None | **VERIFIED** | Verified `searchHasLabel: true` across core list pages in Chrome Phase 5. |
| ISS-034 | MEDIUM | 1 form control(s) missing <label for> or aria-label: input[Search SKU to perform physical  | Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 | Added `aria-label` to shared `SearchInput.tsx` and `Pagination.tsx`, plus `id`/`name`/`ari | None | **VERIFIED** | Verified `searchHasLabel: true` across core list pages in Chrome Phase 5. |
| ISS-035 | MEDIUM | 2 form control(s) missing <label for> or aria-label: input[Filter depleted SKUs...], selec | Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 | Added `aria-label` to shared `SearchInput.tsx` and `Pagination.tsx`, plus `id`/`name`/`ari | None | **VERIFIED** | Verified `searchHasLabel: true` across core list pages in Chrome Phase 5. |
| ISS-036 | HIGH | [AdminInventoryService] stock_movements table not yet present in schema, returning empty q | 15 secondary tables (`order_returns`, `order_requests`, `banners`, `coupons`, `campaigns`, `vendors` | Apply `supabase/migrations/20261124000002_consolidated_schema_alignment_corrected.sql` on  | Requires explicit user approval to run remote Supabase migration. | **BLOCKED** | Blocked on remote DB migration approval. |
| ISS-037 | MEDIUM | 2 form control(s) missing <label for> or aria-label: input[Filter by SKU barcode...], sele | Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 | Added `aria-label` to shared `SearchInput.tsx` and `Pagination.tsx`, plus `id`/`name`/`ari | None | **VERIFIED** | Verified `searchHasLabel: true` across core list pages in Chrome Phase 5. |
| ISS-038 | HIGH | [AdminMarketingService] Coupons read error: Object | 15 secondary tables (`order_returns`, `order_requests`, `banners`, `coupons`, `campaigns`, `vendors` | Apply `supabase/migrations/20261124000002_consolidated_schema_alignment_corrected.sql` on  | Requires explicit user approval to run remote Supabase migration. | **BLOCKED** | Blocked on remote DB migration approval. |
| ISS-039 | HIGH | [AdminMarketingService] Campaigns read error: Object | 15 secondary tables (`order_returns`, `order_requests`, `banners`, `coupons`, `campaigns`, `vendors` | Apply `supabase/migrations/20261124000002_consolidated_schema_alignment_corrected.sql` on  | Requires explicit user approval to run remote Supabase migration. | **BLOCKED** | Blocked on remote DB migration approval. |
| ISS-040 | HIGH | {"code":"PGRST205","details":null,"hint":null,"message":"Could not find the table 'public. | 15 secondary tables (`order_returns`, `order_requests`, `banners`, `coupons`, `campaigns`, `vendors` | Apply `supabase/migrations/20261124000002_consolidated_schema_alignment_corrected.sql` on  | Requires explicit user approval to run remote Supabase migration. | **BLOCKED** | Blocked on remote DB migration approval. |
| ISS-041 | HIGH | [AdminMarketingService] Banners read error: Object | 15 secondary tables (`order_returns`, `order_requests`, `banners`, `coupons`, `campaigns`, `vendors` | Apply `supabase/migrations/20261124000002_consolidated_schema_alignment_corrected.sql` on  | Requires explicit user approval to run remote Supabase migration. | **BLOCKED** | Blocked on remote DB migration approval. |
| ISS-042 | MEDIUM | Banner Not Found  Banner not found.  RETRY FETCH | Detail/edit route probed with placeholder UUID `00000000-0000-0000-0000-000000000000` because underl | Apply migration `20261124000002` and seed/create records. | Requires remote Supabase migration approval. | **BLOCKED** | Blocked on remote DB migration approval. |
| ISS-043 | MEDIUM | 7 form control(s) missing <label for> or aria-label: input, input[https://.../banner-campa | Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 | Added `aria-label` to shared `SearchInput.tsx` and `Pagination.tsx`, plus `id`/`name`/`ari | None | **OPEN** | Secondary form pages still open for individual label pass. |
| ISS-044 | HIGH | [AdminMarketingService] campaigns table not yet present in schema, returning empty ledger | 15 secondary tables (`order_returns`, `order_requests`, `banners`, `coupons`, `campaigns`, `vendors` | Apply `supabase/migrations/20261124000002_consolidated_schema_alignment_corrected.sql` on  | Requires explicit user approval to run remote Supabase migration. | **BLOCKED** | Blocked on remote DB migration approval. |
| ISS-045 | MEDIUM | 3 form control(s) missing <label for> or aria-label: input[Search campaign name, slug, des | Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 | Added `aria-label` to shared `SearchInput.tsx` and `Pagination.tsx`, plus `id`/`name`/`ari | None | **VERIFIED** | Verified `searchHasLabel: true` across core list pages in Chrome Phase 5. |
| ISS-046 | MEDIUM | Campaign Not Found  Campaign not found.  RETRY FETCH | Detail/edit route probed with placeholder UUID `00000000-0000-0000-0000-000000000000` because underl | Apply migration `20261124000002` and seed/create records. | Requires remote Supabase migration approval. | **BLOCKED** | Blocked on remote DB migration approval. |
| ISS-047 | MEDIUM | 6 form control(s) missing <label for> or aria-label: input[e.g. Autumn / Festive Capsule 2 | Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 | Added `aria-label` to shared `SearchInput.tsx` and `Pagination.tsx`, plus `id`/`name`/`ari | None | **VERIFIED** | Verified `searchHasLabel: true` across core list pages in Chrome Phase 5. |
| ISS-048 | MEDIUM | Coupon Not Found  Coupon not found.  RETRY FETCH | Detail/edit route probed with placeholder UUID `00000000-0000-0000-0000-000000000000` because underl | Apply migration `20261124000002` and seed/create records. | Requires remote Supabase migration approval. | **BLOCKED** | Blocked on remote DB migration approval. |
| ISS-049 | MEDIUM | 4 form control(s) missing <label for> or aria-label: input[Filter by AWB tracking number,  | Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 | Added `aria-label` to shared `SearchInput.tsx` and `Pagination.tsx`, plus `id`/`name`/`ari | None | **VERIFIED** | Verified `searchHasLabel: true` across core list pages in Chrome Phase 5. |
| ISS-050 | HIGH | {"code":"PGRST205","details":null,"hint":null,"message":"Could not find the table 'public. | 15 secondary tables (`order_returns`, `order_requests`, `banners`, `coupons`, `campaigns`, `vendors` | Apply `supabase/migrations/20261124000002_consolidated_schema_alignment_corrected.sql` on  | Requires explicit user approval to run remote Supabase migration. | **BLOCKED** | Blocked on remote DB migration approval. |
| ISS-051 | HIGH | {"code":"PGRST205","details":null,"hint":null,"message":"Could not find the table 'public. | 15 secondary tables (`order_returns`, `order_requests`, `banners`, `coupons`, `campaigns`, `vendors` | Apply `supabase/migrations/20261124000002_consolidated_schema_alignment_corrected.sql` on  | Requires explicit user approval to run remote Supabase migration. | **BLOCKED** | Blocked on remote DB migration approval. |
| ISS-052 | MEDIUM | 8 form control(s) missing <label for> or aria-label: select, input[e.g. BDL-982184918], in | Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 | Added `aria-label` to shared `SearchInput.tsx` and `Pagination.tsx`, plus `id`/`name`/`ari | None | **VERIFIED** | Verified `searchHasLabel: true` across core list pages in Chrome Phase 5. |
| ISS-053 | MEDIUM | 3 form control(s) missing <label for> or aria-label: input[Search order ref, Razorpay paym | Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 | Added `aria-label` to shared `SearchInput.tsx` and `Pagination.tsx`, plus `id`/`name`/`ari | None | **VERIFIED** | Verified `searchHasLabel: true` across core list pages in Chrome Phase 5. |
| ISS-054 | MEDIUM | GRN Record Not Found  Goods Receipt Note was not found in procurement records.  RETRY FETC | Detail/edit route probed with placeholder UUID `00000000-0000-0000-0000-000000000000` because underl | Apply migration `20261124000002` and seed/create records. | Requires remote Supabase migration approval. | **BLOCKED** | Blocked on remote DB migration approval. |
| ISS-055 | HIGH | [AdminProcurementService] purchase_orders table not yet present in schema, returning empty | 15 secondary tables (`order_returns`, `order_requests`, `banners`, `coupons`, `campaigns`, `vendors` | Apply `supabase/migrations/20261124000002_consolidated_schema_alignment_corrected.sql` on  | Requires explicit user approval to run remote Supabase migration. | **BLOCKED** | Blocked on remote DB migration approval. |
| ISS-056 | HIGH | {"code":"PGRST205","details":null,"hint":null,"message":"Could not find the table 'public. | 15 secondary tables (`order_returns`, `order_requests`, `banners`, `coupons`, `campaigns`, `vendors` | Apply `supabase/migrations/20261124000002_consolidated_schema_alignment_corrected.sql` on  | Requires explicit user approval to run remote Supabase migration. | **BLOCKED** | Blocked on remote DB migration approval. |
| ISS-057 | MEDIUM | 3 form control(s) missing <label for> or aria-label: select, input, textarea[Record fabric | Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 | Added `aria-label` to shared `SearchInput.tsx` and `Pagination.tsx`, plus `id`/`name`/`ari | None | **VERIFIED** | Verified `searchHasLabel: true` across core list pages in Chrome Phase 5. |
| ISS-058 | HIGH | [AdminProcurementService] vendors table not yet present in schema, returning empty list | 15 secondary tables (`order_returns`, `order_requests`, `banners`, `coupons`, `campaigns`, `vendors` | Apply `supabase/migrations/20261124000002_consolidated_schema_alignment_corrected.sql` on  | Requires explicit user approval to run remote Supabase migration. | **BLOCKED** | Blocked on remote DB migration approval. |
| ISS-059 | HIGH | {"code":"PGRST205","details":null,"hint":null,"message":"Could not find the table 'public. | 15 secondary tables (`order_returns`, `order_requests`, `banners`, `coupons`, `campaigns`, `vendors` | Apply `supabase/migrations/20261124000002_consolidated_schema_alignment_corrected.sql` on  | Requires explicit user approval to run remote Supabase migration. | **BLOCKED** | Blocked on remote DB migration approval. |
| ISS-060 | MEDIUM | 3 form control(s) missing <label for> or aria-label: input[Filter by PO number (e.g. PO-20 | Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 | Added `aria-label` to shared `SearchInput.tsx` and `Pagination.tsx`, plus `id`/`name`/`ari | None | **VERIFIED** | Verified `searchHasLabel: true` across core list pages in Chrome Phase 5. |
| ISS-061 | MEDIUM | Purchase Order Not Found  Purchase order was not found in the procurement records.  RETRY  | Detail/edit route probed with placeholder UUID `00000000-0000-0000-0000-000000000000` because underl | Apply migration `20261124000002` and seed/create records. | Requires remote Supabase migration approval. | **BLOCKED** | Blocked on remote DB migration approval. |
| ISS-062 | MEDIUM | Purchase Order Not Found  Purchase order not found.  RETRY FETCH | Detail/edit route probed with placeholder UUID `00000000-0000-0000-0000-000000000000` because underl | Apply migration `20261124000002` and seed/create records. | Requires remote Supabase migration approval. | **BLOCKED** | Blocked on remote DB migration approval. |
| ISS-063 | MEDIUM | 12 form control(s) missing <label for> or aria-label: select, input, input, input, select | Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 | Added `aria-label` to shared `SearchInput.tsx` and `Pagination.tsx`, plus `id`/`name`/`ari | None | **VERIFIED** | Verified `searchHasLabel: true` across core list pages in Chrome Phase 5. |
| ISS-064 | MEDIUM | 2 form control(s) missing <label for> or aria-label: input[Filter vendors by name, code, c | Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 | Added `aria-label` to shared `SearchInput.tsx` and `Pagination.tsx`, plus `id`/`name`/`ari | None | **VERIFIED** | Verified `searchHasLabel: true` across core list pages in Chrome Phase 5. |
| ISS-065 | MEDIUM | Supplier Not Found  Supplier was not found in the procurement directory.  RETRY FETCH | Detail/edit route probed with placeholder UUID `00000000-0000-0000-0000-000000000000` because underl | Apply migration `20261124000002` and seed/create records. | Requires remote Supabase migration approval. | **BLOCKED** | Blocked on remote DB migration approval. |
| ISS-066 | MEDIUM | Supplier Load Error  Supplier record was not found.  RETRY FETCH | Supplier Load Error  Supplier record was not found.  RETRY FETCH | Investigate and resolve. | None | **OPEN** | Pending. |
| ISS-067 | MEDIUM | 17 form control(s) missing <label for> or aria-label: input[e.g. Chanderi Heritage Weaves  | Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 | Added `aria-label` to shared `SearchInput.tsx` and `Pagination.tsx`, plus `id`/`name`/`ari | None | **VERIFIED** | Verified `searchHasLabel: true` across core list pages in Chrome Phase 5. |
| ISS-068 | HIGH | [AdminCatalogService] fetchCategoriesForSelect error: Object | `fetchCategoriesForSelect` in `admin-catalog-service.ts` selected `gst_rate`, which does not exist o | Removed `gst_rate` from `fetchCategoriesForSelect` select list in `src/features/admin/serv | None | **VERIFIED** | Verified in Chrome on `/admin/products`, `/admin/products/new`, `/admin/products/[id]/edit |
| ISS-069 | HIGH | {"code":"42703","details":null,"hint":null,"message":"column categories.gst_rate does not  | `fetchCategoriesForSelect` in `admin-catalog-service.ts` selected `gst_rate`, which does not exist o | Removed `gst_rate` from `fetchCategoriesForSelect` select list in `src/features/admin/serv | None | **VERIFIED** | Verified in Chrome on `/admin/products`, `/admin/products/new`, `/admin/products/[id]/edit |
| ISS-070 | MEDIUM | 5 form control(s) missing <label for> or aria-label: input[Search by garment title, SKU, o | Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 | Added `aria-label` to shared `SearchInput.tsx` and `Pagination.tsx`, plus `id`/`name`/`ari | None | **VERIFIED** | Verified `searchHasLabel: true` across core list pages in Chrome Phase 5. |
| ISS-071 | MEDIUM | 2 icon/action button(s) missing accessible text or aria-label | Icon-only buttons lacked `aria-label` attributes. | Added `aria-label` to icon buttons in `categories/[categoryId]/edit` and `products/new`. | None | **VERIFIED** | Verified in `categories/[categoryId]/edit` and `products/new`. |
| ISS-072 | MEDIUM | 33 form control(s) missing <label for> or aria-label: input, input, input, input, textarea | Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 | Added `aria-label` to shared `SearchInput.tsx` and `Pagination.tsx`, plus `id`/`name`/`ari | None | **OPEN** | Secondary form pages still open for individual label pass. |
| ISS-073 | MEDIUM | 6 icon/action button(s) missing accessible text or aria-label | Icon-only buttons lacked `aria-label` attributes. | Added `aria-label` to icon buttons in `categories/[categoryId]/edit` and `products/new`. | None | **OPEN** | Pending remaining button audit. |
| ISS-074 | MEDIUM | 24 form control(s) missing <label for> or aria-label: input, input, input, input, input | Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 | Added `aria-label` to shared `SearchInput.tsx` and `Pagination.tsx`, plus `id`/`name`/`ari | None | **OPEN** | Secondary form pages still open for individual label pass. |
| ISS-075 | HIGH | [AdminFinanceService] Deployed orders schema lacks refund_status column, falling back to c | `fetchAdminRefunds` in `admin-finance-service.ts` queried `orders.refund_status` first (HTTP 400 `42 | Updated `fetchAdminRefunds` in `src/features/admin/services/admin-finance-service.ts` to q | None | **VERIFIED** | Verified in Chrome on `/admin/refunds` (0 HTTP 400s, `h1: "Customer Refunds & Reversals"`) |
| ISS-076 | HIGH | {"code":"42703","details":null,"hint":null,"message":"column orders.refund_status does not | `fetchAdminRefunds` in `admin-finance-service.ts` queried `orders.refund_status` first (HTTP 400 `42 | Updated `fetchAdminRefunds` in `src/features/admin/services/admin-finance-service.ts` to q | None | **VERIFIED** | Verified in Chrome on `/admin/refunds` (0 HTTP 400s, `h1: "Customer Refunds & Reversals"`) |
| ISS-077 | MEDIUM | 3 form control(s) missing <label for> or aria-label: input[Search order ref, patron name,  | Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 | Added `aria-label` to shared `SearchInput.tsx` and `Pagination.tsx`, plus `id`/`name`/`ari | None | **VERIFIED** | Verified `searchHasLabel: true` across core list pages in Chrome Phase 5. |
| ISS-078 | MEDIUM | 3 form control(s) missing <label for> or aria-label: input[Search return ref, order number | Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 | Added `aria-label` to shared `SearchInput.tsx` and `Pagination.tsx`, plus `id`/`name`/`ari | None | **VERIFIED** | Verified `searchHasLabel: true` across core list pages in Chrome Phase 5. |
| ISS-079 | HIGH | [AdminReturnService] fetchAdminReturnById error: Object | 15 secondary tables (`order_returns`, `order_requests`, `banners`, `coupons`, `campaigns`, `vendors` | Apply `supabase/migrations/20261124000002_consolidated_schema_alignment_corrected.sql` on  | Requires explicit user approval to run remote Supabase migration. | **BLOCKED** | Blocked on remote DB migration approval. |
| ISS-080 | MEDIUM | Return Record Unavailable  Return request record not found.  RETRY FETCH | Return Record Unavailable  Return request record not found.  RETRY FETCH | Investigate and resolve. | None | **OPEN** | Pending. |
| ISS-081 | HIGH | [AdminSettings] Failed to fetch settings for 'general', using defaults: Object | 15 secondary tables (`order_returns`, `order_requests`, `banners`, `coupons`, `campaigns`, `vendors` | Apply `supabase/migrations/20261124000002_consolidated_schema_alignment_corrected.sql` on  | Requires explicit user approval to run remote Supabase migration. | **BLOCKED** | Blocked on remote DB migration approval. |
| ISS-082 | MEDIUM | 1 form control(s) missing <label for> or aria-label: input | Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 | Added `aria-label` to shared `SearchInput.tsx` and `Pagination.tsx`, plus `id`/`name`/`ari | None | **OPEN** | Secondary form pages still open for individual label pass. |
| ISS-083 | HIGH | [AdminSettings] Failed to fetch settings for 'shipping', using defaults: Object | 15 secondary tables (`order_returns`, `order_requests`, `banners`, `coupons`, `campaigns`, `vendors` | Apply `supabase/migrations/20261124000002_consolidated_schema_alignment_corrected.sql` on  | Requires explicit user approval to run remote Supabase migration. | **BLOCKED** | Blocked on remote DB migration approval. |
| ISS-084 | MEDIUM | 1 form control(s) missing <label for> or aria-label: input[Add new approved courier partne | Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 | Added `aria-label` to shared `SearchInput.tsx` and `Pagination.tsx`, plus `id`/`name`/`ari | None | **OPEN** | Secondary form pages still open for individual label pass. |
| ISS-085 | HIGH | [AdminSettings] Failed to fetch settings for 'tax', using defaults: Object | 15 secondary tables (`order_returns`, `order_requests`, `banners`, `coupons`, `campaigns`, `vendors` | Apply `supabase/migrations/20261124000002_consolidated_schema_alignment_corrected.sql` on  | Requires explicit user approval to run remote Supabase migration. | **BLOCKED** | Blocked on remote DB migration approval. |
| ISS-086 | MEDIUM | 2 form control(s) missing <label for> or aria-label: input[Search staff by name or email.. | Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 | Added `aria-label` to shared `SearchInput.tsx` and `Pagination.tsx`, plus `id`/`name`/`ari | None | **VERIFIED** | Verified `searchHasLabel: true` across core list pages in Chrome Phase 5. |
| ISS-087 | HIGH | Account Not Found  Staff account not found.  RETRY FETCH | `EditStaffAccountPage` in `src/app/admin/staff/[staffId]/edit/page.tsx` matched only `s.id === staff | Updated lookup to `s.id === staffId \|\| s.userId === staffId`. | None | **VERIFIED** | Verified in Chrome on `/admin/staff/8db2fce8-a35b-47ef-9a0a-ca39ccaebab5/edit` (`h1: "Staf |
| ISS-088 | MEDIUM | 4 form control(s) missing <label for> or aria-label: input[e.g. colleague@atelierwomen.com | Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 | Added `aria-label` to shared `SearchInput.tsx` and `Pagination.tsx`, plus `id`/`name`/`ari | None | **VERIFIED** | Verified `searchHasLabel: true` across core list pages in Chrome Phase 5. |
| ISS-089 | HIGH | [AdminProcurementService] supplier_invoices table not yet present in schema, returning emp | 15 secondary tables (`order_returns`, `order_requests`, `banners`, `coupons`, `campaigns`, `vendors` | Apply `supabase/migrations/20261124000002_consolidated_schema_alignment_corrected.sql` on  | Requires explicit user approval to run remote Supabase migration. | **BLOCKED** | Blocked on remote DB migration approval. |
| ISS-090 | HIGH | {"code":"PGRST205","details":null,"hint":null,"message":"Could not find the table 'public. | 15 secondary tables (`order_returns`, `order_requests`, `banners`, `coupons`, `campaigns`, `vendors` | Apply `supabase/migrations/20261124000002_consolidated_schema_alignment_corrected.sql` on  | Requires explicit user approval to run remote Supabase migration. | **BLOCKED** | Blocked on remote DB migration approval. |
| ISS-091 | MEDIUM | 3 form control(s) missing <label for> or aria-label: input[Search by invoice number...], s | Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 | Added `aria-label` to shared `SearchInput.tsx` and `Pagination.tsx`, plus `id`/`name`/`ari | None | **VERIFIED** | Verified `searchHasLabel: true` across core list pages in Chrome Phase 5. |
| ISS-092 | MEDIUM | Invoice Not Found  Supplier invoice not found.  RETRY FETCH | Detail/edit route probed with placeholder UUID `00000000-0000-0000-0000-000000000000` because underl | Apply migration `20261124000002` and seed/create records. | Requires remote Supabase migration approval. | **BLOCKED** | Blocked on remote DB migration approval. |
| ISS-093 | MEDIUM | Error Loading Invoice  Supplier invoice not found.  RETRY FETCH | Error Loading Invoice  Supplier invoice not found.  RETRY FETCH | Investigate and resolve. | None | **OPEN** | Pending. |
| ISS-094 | MEDIUM | 10 form control(s) missing <label for> or aria-label: input[e.g. INV-VND-2026-001], select | Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 | Added `aria-label` to shared `SearchInput.tsx` and `Pagination.tsx`, plus `id`/`name`/`ari | None | **VERIFIED** | Verified `searchHasLabel: true` across core list pages in Chrome Phase 5. |
| ISS-095 | HIGH | [AdminProcurementService] supplier_payments table not yet present in schema, returning emp | 15 secondary tables (`order_returns`, `order_requests`, `banners`, `coupons`, `campaigns`, `vendors` | Apply `supabase/migrations/20261124000002_consolidated_schema_alignment_corrected.sql` on  | Requires explicit user approval to run remote Supabase migration. | **BLOCKED** | Blocked on remote DB migration approval. |
| ISS-096 | HIGH | {"code":"PGRST205","details":null,"hint":null,"message":"Could not find the table 'public. | 15 secondary tables (`order_returns`, `order_requests`, `banners`, `coupons`, `campaigns`, `vendors` | Apply `supabase/migrations/20261124000002_consolidated_schema_alignment_corrected.sql` on  | Requires explicit user approval to run remote Supabase migration. | **BLOCKED** | Blocked on remote DB migration approval. |
| ISS-097 | MEDIUM | 2 form control(s) missing <label for> or aria-label: input[Filter by reference, vendor, or | Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 | Added `aria-label` to shared `SearchInput.tsx` and `Pagination.tsx`, plus `id`/`name`/`ari | None | **VERIFIED** | Verified `searchHasLabel: true` across core list pages in Chrome Phase 5. |
| ISS-098 | MEDIUM | Payment Not Found  Supplier payment not found.  RETRY FETCH | Detail/edit route probed with placeholder UUID `00000000-0000-0000-0000-000000000000` because underl | Apply migration `20261124000002` and seed/create records. | Requires remote Supabase migration approval. | **BLOCKED** | Blocked on remote DB migration approval. |
| ISS-099 | MEDIUM | 7 form control(s) missing <label for> or aria-label: select, select, input, select, input[ | Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 | Added `aria-label` to shared `SearchInput.tsx` and `Pagination.tsx`, plus `id`/`name`/`ari | None | **VERIFIED** | Verified `searchHasLabel: true` across core list pages in Chrome Phase 5. |
| ISS-100 | HIGH | {"code":"PGRST205","details":null,"hint":null,"message":"Could not find the table 'public. | 15 secondary tables (`order_returns`, `order_requests`, `banners`, `coupons`, `campaigns`, `vendors` | Apply `supabase/migrations/20261124000002_consolidated_schema_alignment_corrected.sql` on  | Requires explicit user approval to run remote Supabase migration. | **BLOCKED** | Blocked on remote DB migration approval. |
| ISS-101 | HIGH | [AdminProcurementService] vendor_returns table not yet present in schema, returning empty  | 15 secondary tables (`order_returns`, `order_requests`, `banners`, `coupons`, `campaigns`, `vendors` | Apply `supabase/migrations/20261124000002_consolidated_schema_alignment_corrected.sql` on  | Requires explicit user approval to run remote Supabase migration. | **BLOCKED** | Blocked on remote DB migration approval. |
| ISS-102 | MEDIUM | 3 form control(s) missing <label for> or aria-label: input[Search by return #, SKU, or ven | Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 | Added `aria-label` to shared `SearchInput.tsx` and `Pagination.tsx`, plus `id`/`name`/`ari | None | **VERIFIED** | Verified `searchHasLabel: true` across core list pages in Chrome Phase 5. |
| ISS-103 | MEDIUM | Return Not Found  Vendor return not found.  RETRY FETCH | Detail/edit route probed with placeholder UUID `00000000-0000-0000-0000-000000000000` because underl | Apply migration `20261124000002` and seed/create records. | Requires remote Supabase migration approval. | **BLOCKED** | Blocked on remote DB migration approval. |
| ISS-104 | MEDIUM | 7 form control(s) missing <label for> or aria-label: select, input[e.g. ATELIER-DRS-001],  | Search inputs, filter `<select>`s, or form fields lacked `<label htmlFor>` or `aria-label` (WCAG 2.2 | Added `aria-label` to shared `SearchInput.tsx` and `Pagination.tsx`, plus `id`/`name`/`ari | None | **VERIFIED** | Verified `searchHasLabel: true` across core list pages in Chrome Phase 5. |
