# ATELIER WOMEN — Admin Page Inventory & Route Review

> **Review Date**: November 24, 2026  
> **Application Scope**: Single Next.js 16 App Router Application  
> **Route Structure**: `/admin/*`  
> **Status**: **VERIFIED & ALIGNED WITH BUSINESS TERMINOLOGY**

---

## 1. Executive Summary

This inventory documents all administrative routes within the ATELIER WOMEN Cockpit, detailing their business purpose, data access methods, supported CRUD capabilities, and RBAC permissions.

All navigation items have been updated to use human-friendly business terminology rather than technical abbreviations, and the dedicated Payment Gateway settings page has been successfully decommissioned in favor of the centralized Payments Ledger.

---

## 2. Navigation Hierarchy & Route Inventory

### Group 1: Overview
| Route | Business Title | Permission | Supported Operations | Primary Data Source |
| :--- | :--- | :--- | :---: | :--- |
| `/admin` | **Dashboard** | `DASHBOARD_VIEW` | Read | Aggregated KPIs (`orders`, `products`, `inventory`, `audit_logs`) |

### Group 2: Catalog
| Route | Business Title | Permission | Supported Operations | Primary Data Source |
| :--- | :--- | :--- | :---: | :--- |
| `/admin/products` | **Products** | `PRODUCT_VIEW` | Read, Delete | `public.products`, `public.inventory` |
| `/admin/products/new` | **Create Product** | `PRODUCT_CREATE` | Create | Form submission -> `public.products` & `inventory` |
| `/admin/products/[id]` | **Product Details** | `PRODUCT_VIEW` | Read | `public.products` |
| `/admin/products/[id]/edit` | **Edit Product** | `PRODUCT_UPDATE` | Read, Update | `public.products` |
| `/admin/categories` | **Categories** | `CATEGORY_MANAGE` | Create, Read, Update, Delete | `public.categories` |
| `/admin/collections` | **Collections** | `COLLECTION_MANAGE` | Create, Read, Update, Delete | `public.collections` |

### Group 3: Stock Management
| Route | Business Title | Permission | Supported Operations | Primary Data Source |
| :--- | :--- | :--- | :---: | :--- |
| `/admin/inventory` | **Stock Overview** | `INVENTORY_VIEW` | Read | `public.inventory`, `public.products` |
| `/admin/inventory/adjustments` | **Stock Adjustments** | `INVENTORY_ADJUST` | Create, Read | `public.inventory`, `public.audit_logs` |
| `/admin/inventory/movements` | **Stock History** | `INVENTORY_VIEW` | Read | `public.audit_logs` (Stock movement events) |
| `/admin/inventory/low-stock` | **Low Stock Alerts** | `INVENTORY_VIEW` | Read | `public.inventory` (`available_stock <= safety_stock`) |

### Group 4: Vendors & Purchasing (Procurement)
| Route | Business Title | Permission | Supported Operations | Primary Data Source |
| :--- | :--- | :--- | :---: | :--- |
| `/admin/procurement/vendors` | **Vendors** | `PROCUREMENT_VIEW` | Create, Read, Update, Delete | `public.vendors` |
| `/admin/procurement/purchase-orders` | **Purchase Orders** | `PROCUREMENT_VIEW` | Create, Read, Update | `public.purchase_orders` |
| `/admin/procurement/goods-receipts` | **Receive Inventory (GRN)** | `PROCUREMENT_RECEIVE` | Create, Read | `public.goods_receipts` |
| `/admin/supplier-invoices` | **Supplier Invoices** | `PROCUREMENT_VIEW` | Create, Read, Update | `public.supplier_invoices` |
| `/admin/supplier-payments` | **Supplier Payments** | `SUPPLIER_PAYMENT_RECORD` | Create, Read | `public.supplier_payments` |
| `/admin/vendor-returns` | **Vendor Returns** | `PROCUREMENT_VIEW` | Create, Read, Update | `public.vendor_returns` |
| `/admin/procurement/reports` | **Procurement Reports** | `REPORT_VIEW` | Read | Procurement aggregation RPCs / views |

### Group 5: Sales & Orders
| Route | Business Title | Permission | Supported Operations | Primary Data Source |
| :--- | :--- | :--- | :---: | :--- |
| `/admin/orders` | **Orders** | `ORDER_VIEW` | Read, Search, Filter | `public.orders` (Live Supabase DB) |
| `/admin/orders/[id]` | **Order Details** | `ORDER_VIEW` | Read | `public.orders` |
| `/admin/orders/[id]/status` | **Update Order Status** | `ORDER_STATUS_UPDATE` | Read, Update | `public.orders` |
| `/admin/orders/[id]/ship` | **Record Dispatch & AWB** | `ORDER_DISPATCH` | Read, Update | `public.orders` (Manual courier fulfillment) |
| `/admin/orders/[id]/invoice` | **Tax Invoice (Rule 46)** | `ORDER_INVOICE_PRINT` | Read (Printable) | `public.orders` (Indian GST compliance) |

### Group 6: Customers
| Route | Business Title | Permission | Supported Operations | Primary Data Source |
| :--- | :--- | :--- | :---: | :--- |
| `/admin/customers` | **Customer Directory** | `CUSTOMER_VIEW` | Read, Search | `public.profiles`, `public.orders` |
| `/admin/customers/[id]` | **Customer Profile** | `CUSTOMER_VIEW` | Read, Update Status | `public.profiles`, `public.orders` |

### Group 7: Finance & Payments
| Route | Business Title | Permission | Supported Operations | Primary Data Source |
| :--- | :--- | :--- | :---: | :--- |
| `/admin/payments` | **Payments Ledger** | `PAYMENT_VIEW` | Read, Filter, Search | `public.orders` (`payment_status = 'PAID'`) |
| `/admin/refunds` | **Customer Refunds** | `PAYMENT_REFUND_EXECUTE` | Read, Update Status | `public.orders`, `public.payment_events` |

### Group 8: Returns & Exchanges
| Route | Business Title | Permission | Supported Operations | Primary Data Source |
| :--- | :--- | :--- | :---: | :--- |
| `/admin/returns` | **Return Requests** | `RETURN_VIEW` | Read, Update Status | `public.orders` / fallback |
| `/admin/exchanges` | **Size Exchanges** | `EXCHANGE_MANAGE` | Read, Update Status | `public.orders` / fallback |

### Group 9: Marketing & Promos
| Route | Business Title | Permission | Supported Operations | Primary Data Source |
| :--- | :--- | :--- | :---: | :--- |
| `/admin/marketing` | **Marketing Hub** | `MARKETING_MANAGE` | Read | Aggregated campaign KPIs |
| `/admin/marketing/coupons` | **Discount Vouchers** | `COUPON_VIEW` | Create, Read, Update, Delete | `public.coupons` |
| `/admin/marketing/campaigns` | **Sales Campaigns** | `MARKETING_MANAGE` | Create, Read, Update, Delete | `public.campaigns` |
| `/admin/marketing/banners` | **Storefront Banners** | `MARKETING_MANAGE` | Create, Read, Update, Delete | `public.banners` |

### Group 10: Reports & Analytics
| Route | Business Title | Permission | Supported Operations | Primary Data Source |
| :--- | :--- | :--- | :---: | :--- |
| `/admin/reports` | **Analytics Hub** | `REPORT_VIEW` | Read | Executive analytics aggregates |
| `/admin/reports/sales` | **Sales Analytics** | `REPORT_VIEW` | Read | Sales volume & revenue trends |
| `/admin/reports/orders` | **Order Trends** | `REPORT_VIEW` | Read | Order lifecycle velocity |
| `/admin/reports/products` | **Product Performance** | `REPORT_VIEW` | Read | Top-selling SKUs & sell-through rates |
| `/admin/reports/inventory` | **Inventory Analytics** | `REPORT_VIEW` | Read | Stock turnover & low-stock exposure |
| `/admin/reports/customers` | **Customer Insights** | `REPORT_VIEW` | Read | Repeat purchase rate & average order value |
| `/admin/reports/finance` | **Financial P&L** | `FINANCE_REPORT_VIEW` | Read | Gross revenue, GST liability, net margin |
| `/admin/reports/procurement` | **Procurement Summary** | `REPORT_VIEW` | Read | Supplier spend & fulfillment lead time |

### Group 11: Settings & Administration
| Route | Business Title | Permission | Supported Operations | Primary Data Source |
| :--- | :--- | :--- | :---: | :--- |
| `/admin/settings/general` | **General Store Settings** | `STORE_SETTINGS_VIEW` | Read, Update | `public.store_settings` (`section = 'general'`) |
| `/admin/settings/tax` | **GST & Tax Settings** | `STORE_SETTINGS_VIEW` | Read, Update | `public.store_settings` (`section = 'tax'`) |
| `/admin/settings/shipping` | **Shipping Rules** | `STORE_SETTINGS_VIEW` | Read, Update | `public.store_settings` (`section = 'shipping'`) |
| `/admin/settings/payments` | *(Decommissioned)* | — | **Redirects to `/admin/payments`** | Centralized Payments Ledger |
| `/admin/staff` | **Staff Team** | `STAFF_VIEW` | Create, Read, Update Status | `public.staff_roles`, `auth.users` |
| `/admin/roles` | **Staff Roles & Access** | `ROLE_MANAGE` | Read, Update Permissions | RBAC permissions matrix |
| `/admin/audit-logs` | **Audit Logs** | `AUDIT_LOG_VIEW` | Read, Search, Export | `public.audit_logs` |

---

## 3. Decommissioned Route Audit: `/admin/settings/payments`

- **Previous Purpose**: Dedicated configuration page for Razorpay API keys and settlement parameters.
- **Decommission Reason**: Per enterprise security standards and Phase 5 requirements, gateway credentials must reside in server environment variables (`.env.local` / Supabase Vault) rather than in mutable client-facing database forms. The centralized transaction ledger at `/admin/payments` provides authoritative visibility into all captured and settled payments.
- **Current State**: 
  - Removed from sidebar navigation (`src/config/admin-navigation.ts`).
  - Removed from settings subnav pill bar (`src/features/admin/components/SettingsSubnav.tsx`).
  - Route `/admin/settings/payments` performs a permanent server redirect via `redirect('/admin/payments')`.
  - Customer Razorpay checkout remains 100% active and functional.
