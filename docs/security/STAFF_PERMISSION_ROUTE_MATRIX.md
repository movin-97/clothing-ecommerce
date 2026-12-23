# Staff Permission & Admin Route Matrix — Elavin Fashion Hub

**Source of Truth:** [src/lib/rbac/admin-permissions.ts](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/lib/rbac/admin-permissions.ts)
**Model:** Strict Default-Deny (every `/admin/**/page.tsx` route must match an explicit rule; unclassified routes are denied to all non-`SuperAdmin` staff).
**Automated Check:** Verified by `supabase/functions/_shared/strict-rbac.test.mjs` (`Every /admin/**/page.tsx route is explicitly mapped in ADMIN_ROUTE_PERMISSIONS`).

| Module | Route Pattern | Required Permission(s) (`anyOf`) |
| :--- | :--- | :--- |
| Exempt | `/admin/login`, `/admin/access-denied` | None (prevents redirect loops) |
| Overview | `/admin` | `DASHBOARD_VIEW` |
| Analytics | `/admin/analytics` | `REPORT_VIEW` |
| Reports | `/admin/reports/finance` | `FINANCE_REPORT_VIEW` |
| Reports | `/admin/reports`, `/admin/reports/{sales,orders,products,inventory,customers,procurement}` | `REPORT_VIEW` |
| Orders | `/admin/orders/:id/ship` | `ORDER_DISPATCH`, `SHIPPING_AWB_RECORD` |
| Orders | `/admin/orders/:id/invoice` | `ORDER_VIEW`, `PAYMENT_VIEW`, `FINANCE_REPORT_VIEW` |
| Orders | `/admin/orders`, `/admin/orders/:id` | `ORDER_VIEW` |
| Returns | `/admin/returns`, `/admin/returns/:returnId` | `RETURN_VIEW` |
| Exchanges | `/admin/exchanges` | `EXCHANGE_MANAGE`, `RETURN_VIEW` |
| Refunds | `/admin/refunds` | `PAYMENT_REFUND_EXECUTE`, `PAYMENT_VIEW` |
| Products | `/admin/products/new` | `PRODUCT_CREATE` |
| Products | `/admin/products/:productId/edit` | `PRODUCT_UPDATE` |
| Products | `/admin/products`, `/admin/products/:productId` | `PRODUCT_VIEW` |
| Categories | `/admin/categories`, `/admin/categories/new`, `/admin/categories/:categoryId/edit`, `/admin/varieties` | `CATEGORY_MANAGE` |
| Categories | `/admin/categories/:categoryId` | `CATEGORY_MANAGE`, `PRODUCT_VIEW` |
| Collections | `/admin/collections`, `/admin/collections/new`, `/admin/collections/:collectionId/edit` | `COLLECTION_MANAGE` |
| Collections | `/admin/collections/:collectionId` | `COLLECTION_MANAGE`, `PRODUCT_VIEW` |
| Size Guides | `/admin/size-guides` | `PRODUCT_UPDATE`, `CATEGORY_MANAGE`, `CMS_EDIT` |
| Reviews | `/admin/reviews` | `REVIEW_VIEW` |
| Inventory | `/admin/inventory/:sku/adjust` | `INVENTORY_ADJUST` |
| Inventory | `/admin/inventory/adjustments` | `INVENTORY_ADJUST`, `INVENTORY_VIEW` |
| Inventory | `/admin/inventory`, `/admin/inventory/movements`, `/admin/inventory/low-stock` | `INVENTORY_VIEW` |
| Customers | `/admin/customers/:id/edit` | `CUSTOMER_EDIT` |
| Customers | `/admin/customers`, `/admin/customers/:id` | `CUSTOMER_VIEW` |
| Finance | `/admin/payments` | `PAYMENT_VIEW` |
| Marketing | `/admin/marketing/coupons/new`, `/admin/coupons/new` | `COUPON_CREATE` |
| Marketing | `/admin/marketing/coupons/:couponId/edit` | `COUPON_UPDATE`, `COUPON_CREATE` |
| Marketing | `/admin/marketing/coupons`, `/admin/coupons` | `COUPON_VIEW` |
| Marketing | `/admin/marketing/**`, `/admin/marketing` | `MARKETING_MANAGE` |
| CMS | `/admin/cms` | `CMS_EDIT`, `CMS_VIEW` |
| Procurement | `/admin/procurement/vendors/{new,:vendorId/edit}`, `/admin/procurement/purchase-orders/{new,:poId/edit}`, `/admin/supplier-invoices/{new,:invoiceId/edit}`, `/admin/vendor-returns/new` | `PROCUREMENT_CREATE` |
| Procurement | `/admin/procurement/goods-receipts/new` | `PROCUREMENT_RECEIVE` |
| Procurement | `/admin/procurement/goods-receipts`, `/admin/goods-receipts`, `/admin/procurement/goods-receipts/:grnId` | `PROCUREMENT_RECEIVE`, `PROCUREMENT_VIEW` |
| Procurement | `/admin/supplier-payments/new` | `SUPPLIER_PAYMENT_RECORD` |
| Procurement | `/admin/supplier-payments`, `/admin/supplier-payments/:paymentId` | `SUPPLIER_PAYMENT_RECORD`, `PROCUREMENT_VIEW` |
| Procurement | `/admin/procurement/vendors`, `/admin/vendors`, `/admin/procurement/purchase-orders`, `/admin/purchase-orders`, `/admin/supplier-invoices`, `/admin/vendor-returns` (+ detail) | `PROCUREMENT_VIEW` |
| Procurement | `/admin/procurement/reports` | `REPORT_VIEW` |
| Settings | `/admin/settings`, `/admin/settings/{general,tax,shipping}` | `STORE_SETTINGS_VIEW` |
| Settings | `/admin/settings/payments` | `STORE_SETTINGS_VIEW`, `PAYMENT_VIEW` |
| Staff | `/admin/staff/new` | `STAFF_INVITE` |
| Staff | `/admin/staff/:staffId/edit` | `STAFF_UPDATE_ROLE`, `STAFF_MANAGE` |
| Staff | `/admin/staff` | `STAFF_VIEW` |
| Roles | `/admin/roles` | `ROLE_MANAGE` |
| Audit Logs | `/admin/audit-logs` | `AUDIT_LOG_VIEW` |
