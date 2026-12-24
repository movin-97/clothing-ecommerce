# Custom Staff Role Permission Matrix

**Canonical Permission Count:** `59`  
**Assignable to Custom Roles:** `57`  
**Protected (SuperAdmin / Built-in Only):** `2`

---

## 1. Protected Governance Permissions (Blocked for Custom Roles)

Enforced at **all three layers**: PostgreSQL CHECK constraint (`custom_roles_no_protected_perms_chk`), Edge Function (`invite-staff-member`), and shared resolver (`sanitizeCustomRolePermissions` + UI disabled checkboxes).

| Permission Key | Reason Protected |
| :--- | :--- |
| `ROLE_MANAGE` | Prevents custom roles from creating/editing roles or escalating privileges. |
| `STAFF_UPDATE_ROLE` | Prevents custom roles from reassigning themselves or others to privileged roles. |

## 2. Reserved System Role Names / Keys (Blocked for Custom Roles)

Custom role names and generated `role_key` slugs cannot collide with: `SuperAdmin`, `ProductManager`, `InventoryManager`, `OrderManager`, `FinanceManager`, `MarketingManager`, `ProcurementManager`, `CustomerSupport`, `Analyst`, `Admin`, `Manager`, `Staff`.

## 3. Assignable Modules & Permissions (57 Total)

| Module | Count | Keys |
| :--- | ---: | :--- |
| Product & Merchandising | 7 | `PRODUCT_VIEW`, `PRODUCT_CREATE`, `PRODUCT_UPDATE`, `PRODUCT_DELETE`, `PRODUCT_PUBLISH`, `CATEGORY_MANAGE`, `COLLECTION_MANAGE` |
| Inventory & Vault Management | 4 | `INVENTORY_VIEW`, `INVENTORY_ADJUST`, `INVENTORY_RECONCILE`, `WAREHOUSE_MANAGE` |
| Procurement & Mill Sourcing | 5 | `PROCUREMENT_VIEW`, `PROCUREMENT_CREATE`, `PROCUREMENT_APPROVE`, `PROCUREMENT_RECEIVE`, `SUPPLIER_PAYMENT_RECORD` |
| Sales & Fulfillment Operations | 7 | `ORDER_VIEW`, `ORDER_UPDATE_STATUS`, `ORDER_DISPATCH`, `SHIPPING_VIEW`, `SHIPPING_AWB_RECORD`, `MANIFEST_GENERATE`, `ORDER_CANCEL` |
| Customer Relations & Concierge | 6 | `CUSTOMER_VIEW`, `CUSTOMER_NOTE_CREATE`, `CUSTOMER_EDIT`, `REVIEW_VIEW`, `REVIEW_MODERATE`, `REVIEW_REPLY` |
| Finance, Payments & Settlements | 6 | `PAYMENT_VIEW`, `PAYMENT_RECONCILE`, `PAYMENT_REFUND_EXECUTE`, `FINANCE_REPORT_VIEW`, `GST_EXPORT`, `PNL_VIEW` |
| Returns, Exchanges & Quality QC | 5 | `RETURN_VIEW`, `RETURN_REVIEW`, `RETURN_APPROVE`, `RETURN_QC_INSPECT`, `EXCHANGE_MANAGE` |
| Marketing, Coupons & CMS | 8 | `COUPON_VIEW`, `COUPON_CREATE`, `COUPON_UPDATE`, `COUPON_DELETE`, `MARKETING_MANAGE`, `CMS_VIEW`, `CMS_EDIT`, `CMS_PUBLISH` |
| Overview & Analytics Reports | 3 | `DASHBOARD_VIEW`, `REPORT_VIEW`, `REPORT_EXPORT` |
| Administration, Settings & Audit | 6 | `STORE_SETTINGS_VIEW`, `STORE_SETTINGS_EDIT`, `STAFF_VIEW`, `STAFF_MANAGE`, `STAFF_INVITE`, `AUDIT_LOG_VIEW` |
