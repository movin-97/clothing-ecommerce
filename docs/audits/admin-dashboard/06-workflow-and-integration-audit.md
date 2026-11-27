# 06 — Operational Workflow and Integration Audit

> **Audit Document**: 06 of 09  
> **Target**: 15 End-to-End E-Commerce Workflows across Storefront, Database, Edge Functions & Admin Console  
> **Evaluation Standards**: Domain Integrity, State Machine Rules, Financial Consistency, Stock Conservation

---

## 1. Executive Workflow Health Matrix

| # | Workflow Domain | Trigger & UI Entrypoint | Database Resolution | Integrity Status | Primary Gap / Disconnection |
| :-: | :--- | :--- | :--- | :---: | :--- |
| **01** | **Product Onboarding** | `/admin/products/new` | `products` + `inventory` upsert | **COMPLETE** | Full size matrix allocated; immediately live on storefront. |
| **02** | **Category & Collection** | `/admin/categories/new` | `categories` table insert | **COMPLETE** | Products linked; category PLP filter routes functional. |
| **03** | **Procurement & Intake**| `/admin/procurement/goods-receipts/new` | `goods_receipts` + `inventory` | **PARTIAL** | Restocks inventory, but lacks database transaction & RPC locking. |
| **04** | **Stock Adjustment** | `/admin/inventory/[sku]/adjust` | `inventory` + `stock_movements` | **COMPLETE** | Realtime delta calculated; immutable movement logged. |
| **05** | **Order Placement** | Storefront `/checkout` | `orders` + Edge Function webhook | **COMPLETE** | Atomic stock reservation; Razorpay payment verified. |
| **06** | **Courier Dispatch** | `/admin/orders/[id]/ship` | `orders` + `order_status_history`| **COMPLETE** | AWB number logged; customer live tracking timeline updated. |
| **07** | **Tax Invoice (Rule 46)**| `/admin/orders/[id]/invoice` | Dynamic calculation from order | **PARTIAL** | Complies with Rule 46 CGST; ignores configured prefix in settings. |
| **08** | **Cancellation & Refund**| `/admin/refunds` | `orders.refund_status` update | **DISCONNECTED**| Status updated to `COMPLETED`; Razorpay API NOT called; no stock restock. |
| **09** | **Customer Return & QC** | `/admin/returns/[returnId]` | `order_requests` status update | **DISCONNECTED**| Return marked `COMPLETED`; returned garments NOT restocked to inventory. |
| **10** | **Size Exchange** | `/admin/exchanges` | `order_requests` status update | **DISCONNECTED**| Exchange approved; replacement size stock NOT checked or reserved. |
| **11** | **Coupon Redemption** | `/admin/marketing/coupons/new`| `coupons` table insert | **DISCONNECTED**| Created in admin; storefront `CartContext` has zero coupon integration. |
| **12** | **Storefront Banners** | `/admin/marketing/banners/new` | `banners` table insert | **DISCONNECTED**| Uploaded in admin; storefront `HeroSection.tsx` uses static hardcoded image. |
| **13** | **Financial Rec** | `/admin/reports/finance` | `orders` aggregation | **COMPLETE** | CGST/SGST/IGST breakdown matches statutory GST rules. |
| **14** | **Staff Onboarding** | Out-of-band / `/admin/staff` | `staff_roles` update | **PARTIAL** | Existing staff roles editable; initial SuperAdmin onboarding missing. |
| **15** | **Audit Trail Logging** | Admin actions | `audit_logs` insert | **BLOCKED** | Missing RLS INSERT policy causes all client logs to fail silently. |

---

## 2. In-Depth Operational Workflow Analysis

### Workflow 03: Procurement Intake & Inventory Restocking
- **Trigger**: Sourcing team receives physical shipment from artisan mill against Purchase Order `PO-2026-XXXX`.
- **Admin Action**: Staff opens `/admin/procurement/goods-receipts/new`, enters received quantities, accepted units, damaged units, and inspection notes.
- **Service Execution**: `createAdminGoodsReceipt` in `admin-procurement-service.ts`:
  1. Inserts record into `goods_receipts`.
  2. Inserts line items into `goods_receipt_items`.
  3. Updates received quantities on `purchase_order_items`.
  4. Upserts `public.inventory` for accepted garments (`available_stock = current + accepted`).
  5. Inserts audit transaction into `public.stock_movements` (`movement_type: 'PURCHASE_RECEIPT'`).
- **Integrity Rating: PARTIAL**.
- **The Gap**: Operations 1 through 5 run sequentially in JavaScript over multiple HTTP calls without a PostgreSQL database transaction (`BEGIN ... COMMIT`). If an error occurs on item 3 of 5, the database is left in a partially restocked, corrupt state. Furthermore, stock increment is non-atomic.

---

### Workflow 07: Statutory Tax Invoice Generation (Rule 46 CGST)
- **Trigger**: Staff fulfills order and needs tax invoice for shipment packaging.
- **Admin Action**: Staff clicks "View Tax Invoice" on `/admin/orders/[id]`, navigating to `/admin/orders/[id]/invoice`.
- **Service Execution**: `generateInvoiceData(order)` in `admin-order-service.ts`:
  1. Identifies seller state (Maharashtra, State Code 27) vs buyer delivery state.
  2. Applies intra-state 50% split (CGST + SGST) or inter-state (IGST).
  3. Formats statutory Rule 46 table with HSN codes, taxable values, and tax breakdowns.
- **Integrity Rating: PARTIAL**.
- **The Gap**: The invoice number is generated as `INV-2026-${order.id.slice(0, 6)}`. In `/admin/settings/tax`, an administrative setting exists for `invoicePrefix` (e.g. `AW/2026-27/`), but the invoice generator hardcodes `INV-` and ignores the setting.

---

### Workflow 08: Customer Cancellation & Payment Refund Execution
- **Trigger**: Customer cancels an order before dispatch, or staff cancels an unfulfillable order.
- **Admin Action**: Staff reviews cancellation request in `/admin/refunds`, selects `APPROVED` or `COMPLETED`.
- **Service Execution**: `updateAdminRefundStatus` in `admin-finance-service.ts`:
  1. Updates `orders.refund_status = 'COMPLETED'`.
  2. Updates `orders.refund_amount = $amount`.
  3. Updates `order_requests.status = 'COMPLETED'`.
- **Integrity Rating: DISCONNECTED**.
- **The Gap**:
  1. **Zero Financial Reversal**: No Supabase Edge Function or Razorpay Refund API call is executed. Marking `COMPLETED` records an administrative intent in the database, but money is NOT refunded to the patron's bank account. Staff must manually log in to the Razorpay Dashboard to issue the refund.
  2. **Zero Stock Restocking**: The cancelled garments are NOT added back to `public.inventory`. The inventory remains depleted.

---

### Workflow 09: Customer Return & Quality Control Inspection
- **Trigger**: Patron initiates return within the 7-day luxury trial window.
- **Admin Action**: Garment arrives at the vault; staff inspects garment at `/admin/returns/[returnId]` and approves return (`status = 'COMPLETED'`).
- **Service Execution**: `updateAdminReturnStatus` in `admin-return-service.ts`:
  1. Updates `order_requests.status = 'COMPLETED'`.
  2. Updates `orders.order_status = 'RETURNED'`.
  3. Inserts `order_status_history` milestone (`'Return Completed'`).
- **Integrity Rating: DISCONNECTED**.
- **The Gap**: Garments that pass QC inspection are NOT incremented back into `public.inventory.available_stock`, and no `RETURN_RESTOCK` entry is written to `public.stock_movements`. The physical garment sits in the vault while the digital catalog shows it as sold out.

---

### Workflow 11: Promotional Coupon Creation & Storefront Redemption
- **Trigger**: Marketing team launches a seasonal promotion (e.g. `DIWALI15`).
- **Admin Action**: Marketing staff creates coupon at `/admin/marketing/coupons/new` (15% off, min order ₹5,000, max discount ₹2,000).
- **Service Execution**: Coupon row created in `public.coupons`.
- **Integrity Rating: DISCONNECTED**.
- **The Gap**: In `src/features/cart/context/CartContext.tsx`:
  ```typescript
  summary: {
    appliedCouponCode: null,
    discountAmount: 0,
    ...
  }
  ```
  The storefront shopping bag and checkout components contain NO coupon input field, NO coupon validation service, and NO query to `public.coupons`. Coupons created in the admin console cannot be redeemed by shoppers.

---

### Workflow 12: Merchandising Banners & Storefront Hero Showcase
- **Trigger**: Merchandiser creates a new campaign banner at `/admin/marketing/banners/new`.
- **Admin Action**: Uploads 21:9 hero photo to `brand-assets` bucket, sets destination route `/category/dresses`, and saves.
- **Service Execution**: Banner row inserted into `public.banners` with `is_active = true`.
- **Integrity Rating: DISCONNECTED**.
- **The Gap**: In `src/components/storefront/home/HeroSection.tsx`:
  The hero banner is hardcoded to a static Unsplash URL. It never fetches active banners from `public.banners`. Admin banner changes have zero effect on the storefront.
