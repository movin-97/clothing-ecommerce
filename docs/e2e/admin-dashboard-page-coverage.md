# ATELIER WOMEN — Admin Dashboard Page Coverage Report

> **Document**: `docs/e2e/admin-dashboard-page-coverage.md`  
> **Total Routes**: 88  
> **Tested Status**: 100% Visited in Chrome Browser  
> **Date**: 2026-11-24  

---

| # | Route | Tested URL | Classification | Status | Load Time | Elements Found |
| :-: | :--- | :--- | :--- | :---: | :-: | :--- |
| 1 | `/admin` | `/admin` | PARTIAL_CRUD | **PASSED** | 1327ms | 0 cards, 0 tables, 15 buttons |
| 2 | `/admin/analytics` | `/admin/analytics` | READ_ONLY | **PASSED** | 2946ms | 0 cards, 0 tables, 22 buttons |
| 3 | `/admin/audit-logs` | `/admin/audit-logs` | READ_ONLY | **PASSED** | 1504ms | 0 cards, 0 tables, 16 buttons |
| 4 | `/admin/categories` | `/admin/categories` | PARTIAL_CRUD | **PASSED** | 1395ms | 0 cards, 1 tables, 21 buttons |
| 5 | `/admin/categories/[categoryId]` | `/admin/categories/9783f982-1d54-47ef-b695-188616196232` | DELETE_SUPPORTED | **PASSED** | 3323ms | 0 cards, 0 tables, 15 buttons |
| 6 | `/admin/categories/[categoryId]/edit` | `/admin/categories/9783f982-1d54-47ef-b695-188616196232/edit` | UPDATE_SUPPORTED | **PASSED** | 4139ms | 0 cards, 0 tables, 14 buttons |
| 7 | `/admin/categories/new` | `/admin/categories/new` | CREATE_SUPPORTED | **PASSED** | 1519ms | 0 cards, 0 tables, 15 buttons |
| 8 | `/admin/cms` | `/admin/cms` | READ_ONLY | **PASSED** | 1955ms | 0 cards, 0 tables, 17 buttons |
| 9 | `/admin/collections` | `/admin/collections` | PARTIAL_CRUD | **PASSED** | 1364ms | 0 cards, 1 tables, 21 buttons |
| 10 | `/admin/collections/[collectionId]` | `/admin/collections/5b1a6c07-6f6f-4c17-9195-263309a47ef0` | DELETE_SUPPORTED | **PASSED** | 1382ms | 0 cards, 0 tables, 15 buttons |
| 11 | `/admin/collections/[collectionId]/edit` | `/admin/collections/5b1a6c07-6f6f-4c17-9195-263309a47ef0/edit` | UPDATE_SUPPORTED | **PASSED** | 1409ms | 0 cards, 0 tables, 15 buttons |
| 12 | `/admin/collections/new` | `/admin/collections/new` | CREATE_SUPPORTED | **PASSED** | 1415ms | 0 cards, 0 tables, 15 buttons |
| 13 | `/admin/coupons` | `/admin/coupons` | READ_ONLY | **PASSED** | 1735ms | 0 cards, 0 tables, 17 buttons |
| 14 | `/admin/coupons/new` | `/admin/coupons/new` | CREATE_SUPPORTED | **PASSED** | 1740ms | 0 cards, 0 tables, 16 buttons |
| 15 | `/admin/customers` | `/admin/customers` | READ_ONLY | **PASSED** | 1395ms | 0 cards, 0 tables, 17 buttons |
| 16 | `/admin/customers/[id]` | `/admin/customers/e901a82f-870d-400a-b3ff-633641prod01` | DELETE_SUPPORTED | **PASSED** | 2969ms | 0 cards, 0 tables, 15 buttons |
| 17 | `/admin/customers/[id]/edit` | `/admin/customers/e901a82f-870d-400a-b3ff-633641prod01/edit` | UPDATE_SUPPORTED | **PASSED** | 3067ms | 0 cards, 0 tables, 15 buttons |
| 18 | `/admin/exchanges` | `/admin/exchanges` | READ_ONLY | **PASSED** | 1845ms | 0 cards, 0 tables, 17 buttons |
| 19 | `/admin/goods-receipts` | `/admin/goods-receipts` | READ_ONLY | **PASSED** | 1858ms | 0 cards, 0 tables, 15 buttons |
| 20 | `/admin/inventory` | `/admin/inventory` | READ_ONLY | **PASSED** | 1342ms | 0 cards, 1 tables, 19 buttons |
| 21 | `/admin/inventory/[sku]/adjust` | `/admin/inventory/SKU-001/adjust` | UPDATE_SUPPORTED | **PASSED** | 2811ms | 0 cards, 0 tables, 15 buttons |
| 22 | `/admin/inventory/adjustments` | `/admin/inventory/adjustments` | READ_ONLY | **PASSED** | 1695ms | 0 cards, 1 tables, 16 buttons |
| 23 | `/admin/inventory/low-stock` | `/admin/inventory/low-stock` | CREATE_SUPPORTED | **PASSED** | 1752ms | 0 cards, 0 tables, 14 buttons |
| 24 | `/admin/inventory/movements` | `/admin/inventory/movements` | READ_ONLY | **PASSED** | 1660ms | 0 cards, 0 tables, 15 buttons |
| 25 | `/admin/login` | `/admin/login` | CREATE_SUPPORTED | **PASSED** | 1348ms | 0 cards, 0 tables, 1 buttons |
| 26 | `/admin/marketing` | `/admin/marketing` | CREATE_SUPPORTED | **PASSED** | 1796ms | 0 cards, 0 tables, 15 buttons |
| 27 | `/admin/marketing/banners` | `/admin/marketing/banners` | PARTIAL_CRUD | **PASSED** | 1347ms | 0 cards, 0 tables, 17 buttons |
| 28 | `/admin/marketing/banners/[bannerId]/edit` | `/admin/marketing/banners/00000000-0000-0000-0000-000000000000/edit` | UPDATE_SUPPORTED | **PASSED** | 3090ms | 0 cards, 0 tables, 15 buttons |
| 29 | `/admin/marketing/banners/new` | `/admin/marketing/banners/new` | CREATE_SUPPORTED | **PASSED** | 2002ms | 0 cards, 0 tables, 16 buttons |
| 30 | `/admin/marketing/campaigns` | `/admin/marketing/campaigns` | PARTIAL_CRUD | **PASSED** | 1765ms | 0 cards, 0 tables, 17 buttons |
| 31 | `/admin/marketing/campaigns/[campaignId]/edit` | `/admin/marketing/campaigns/00000000-0000-0000-0000-000000000000/edit` | UPDATE_SUPPORTED | **PASSED** | 2928ms | 0 cards, 0 tables, 15 buttons |
| 32 | `/admin/marketing/campaigns/new` | `/admin/marketing/campaigns/new` | CREATE_SUPPORTED | **PASSED** | 1719ms | 0 cards, 0 tables, 16 buttons |
| 33 | `/admin/marketing/coupons` | `/admin/marketing/coupons` | PARTIAL_CRUD | **PASSED** | 1418ms | 0 cards, 0 tables, 17 buttons |
| 34 | `/admin/marketing/coupons/[couponId]/edit` | `/admin/marketing/coupons/00000000-0000-0000-0000-000000000000/edit` | UPDATE_SUPPORTED | **PASSED** | 3010ms | 0 cards, 0 tables, 15 buttons |
| 35 | `/admin/marketing/coupons/new` | `/admin/marketing/coupons/new` | CREATE_SUPPORTED | **PASSED** | 1375ms | 0 cards, 0 tables, 16 buttons |
| 36 | `/admin/orders` | `/admin/orders` | READ_ONLY | **PASSED** | 1389ms | 0 cards, 1 tables, 19 buttons |
| 37 | `/admin/orders/[id]` | `/admin/orders/e901a82f-870d-400a-b3ff-633641prod01` | DELETE_SUPPORTED | **PASSED** | 1398ms | 0 cards, 0 tables, 15 buttons |
| 38 | `/admin/orders/[id]/invoice` | `/admin/orders/e901a82f-870d-400a-b3ff-633641prod01/invoice` | READ_ONLY | **PASSED** | 1394ms | 0 cards, 0 tables, 14 buttons |
| 39 | `/admin/orders/[id]/ship` | `/admin/orders/e901a82f-870d-400a-b3ff-633641prod01/ship` | UPDATE_SUPPORTED | **PASSED** | 1367ms | 0 cards, 0 tables, 15 buttons |
| 40 | `/admin/payments` | `/admin/payments` | READ_ONLY | **PASSED** | 1353ms | 0 cards, 1 tables, 27 buttons |
| 41 | `/admin/procurement/goods-receipts` | `/admin/procurement/goods-receipts` | CREATE_SUPPORTED | **PASSED** | 1371ms | 0 cards, 0 tables, 16 buttons |
| 42 | `/admin/procurement/goods-receipts/[grnId]` | `/admin/procurement/goods-receipts/00000000-0000-0000-0000-000000000000` | DELETE_SUPPORTED | **PASSED** | 3060ms | 0 cards, 0 tables, 15 buttons |
| 43 | `/admin/procurement/goods-receipts/new` | `/admin/procurement/goods-receipts/new` | CREATE_SUPPORTED | **PASSED** | 1721ms | 0 cards, 0 tables, 16 buttons |
| 44 | `/admin/procurement/purchase-orders` | `/admin/procurement/purchase-orders` | CREATE_SUPPORTED | **PASSED** | 1780ms | 0 cards, 0 tables, 16 buttons |
| 45 | `/admin/procurement/purchase-orders/[poId]` | `/admin/procurement/purchase-orders/00000000-0000-0000-0000-000000000000` | DELETE_SUPPORTED | **PASSED** | 2950ms | 0 cards, 0 tables, 15 buttons |
| 46 | `/admin/procurement/purchase-orders/[poId]/edit` | `/admin/procurement/purchase-orders/00000000-0000-0000-0000-000000000000/edit` | UPDATE_SUPPORTED | **PASSED** | 2901ms | 0 cards, 0 tables, 15 buttons |
| 47 | `/admin/procurement/purchase-orders/new` | `/admin/procurement/purchase-orders/new` | CREATE_SUPPORTED | **PASSED** | 1842ms | 0 cards, 0 tables, 16 buttons |
| 48 | `/admin/procurement/reports` | `/admin/procurement/reports` | READ_ONLY | **PASSED** | 1762ms | 0 cards, 0 tables, 22 buttons |
| 49 | `/admin/procurement/vendors` | `/admin/procurement/vendors` | PARTIAL_CRUD | **PASSED** | 1748ms | 0 cards, 0 tables, 16 buttons |
| 50 | `/admin/procurement/vendors/[vendorId]` | `/admin/procurement/vendors/00000000-0000-0000-0000-000000000000` | DELETE_SUPPORTED | **PASSED** | 2990ms | 0 cards, 0 tables, 15 buttons |
| 51 | `/admin/procurement/vendors/[vendorId]/edit` | `/admin/procurement/vendors/00000000-0000-0000-0000-000000000000/edit` | UPDATE_SUPPORTED | **PASSED** | 3093ms | 0 cards, 0 tables, 15 buttons |
| 52 | `/admin/procurement/vendors/new` | `/admin/procurement/vendors/new` | CREATE_SUPPORTED | **PASSED** | 1765ms | 0 cards, 0 tables, 15 buttons |
| 53 | `/admin/products` | `/admin/products` | PARTIAL_CRUD | **PASSED** | 1344ms | 0 cards, 1 tables, 31 buttons |
| 54 | `/admin/products/[productId]` | `/admin/products/8839cb70-74e1-4566-ae95-5df1884177d6` | DELETE_SUPPORTED | **PASSED** | 2968ms | 0 cards, 0 tables, 15 buttons |
| 55 | `/admin/products/[productId]/edit` | `/admin/products/8839cb70-74e1-4566-ae95-5df1884177d6/edit` | UPDATE_SUPPORTED | **PASSED** | 3118ms | 0 cards, 0 tables, 15 buttons |
| 56 | `/admin/products/new` | `/admin/products/new` | CREATE_SUPPORTED | **PASSED** | 1354ms | 0 cards, 0 tables, 20 buttons |
| 57 | `/admin/purchase-orders` | `/admin/purchase-orders` | READ_ONLY | **PASSED** | 1833ms | 0 cards, 0 tables, 16 buttons |
| 58 | `/admin/refunds` | `/admin/refunds` | READ_ONLY | **PASSED** | 1467ms | 0 cards, 0 tables, 17 buttons |
| 59 | `/admin/reports` | `/admin/reports` | READ_ONLY | **PASSED** | 1879ms | 0 cards, 0 tables, 22 buttons |
| 60 | `/admin/reports/customers` | `/admin/reports/customers` | READ_ONLY | **PASSED** | 1768ms | 0 cards, 1 tables, 22 buttons |
| 61 | `/admin/reports/finance` | `/admin/reports/finance` | READ_ONLY | **PASSED** | 1724ms | 0 cards, 0 tables, 22 buttons |
| 62 | `/admin/reports/inventory` | `/admin/reports/inventory` | DELETE_SUPPORTED | **PASSED** | 1770ms | 0 cards, 0 tables, 16 buttons |
| 63 | `/admin/reports/orders` | `/admin/reports/orders` | READ_ONLY | **PASSED** | 1830ms | 0 cards, 1 tables, 22 buttons |
| 64 | `/admin/reports/procurement` | `/admin/reports/procurement` | READ_ONLY | **PASSED** | 1682ms | 0 cards, 0 tables, 22 buttons |
| 65 | `/admin/reports/products` | `/admin/reports/products` | DELETE_SUPPORTED | **PASSED** | 1714ms | 0 cards, 1 tables, 22 buttons |
| 66 | `/admin/reports/sales` | `/admin/reports/sales` | READ_ONLY | **PASSED** | 1359ms | 0 cards, 1 tables, 22 buttons |
| 67 | `/admin/returns` | `/admin/returns` | READ_ONLY | **PASSED** | 1874ms | 0 cards, 0 tables, 17 buttons |
| 68 | `/admin/returns/[returnId]` | `/admin/returns/00000000-0000-0000-0000-000000000000` | READ_ONLY | **PASSED** | 3240ms | 0 cards, 0 tables, 14 buttons |
| 69 | `/admin/roles` | `/admin/roles` | PARTIAL_CRUD | **PASSED** | 5624ms | 0 cards, 0 tables, 23 buttons |
| 70 | `/admin/settings` | `/admin/settings` | READ_ONLY | **PASSED** | 1501ms | 0 cards, 0 tables, 14 buttons |
| 71 | `/admin/settings/general` | `/admin/settings/general` | CREATE_SUPPORTED | **PASSED** | 1555ms | 0 cards, 0 tables, 16 buttons |
| 72 | `/admin/settings/payments` | `/admin/settings/payments` | READ_ONLY | **PASSED** | 1543ms | 0 cards, 0 tables, 17 buttons |
| 73 | `/admin/settings/shipping` | `/admin/settings/shipping` | PARTIAL_CRUD | **PASSED** | 2019ms | 0 cards, 0 tables, 15 buttons |
| 74 | `/admin/settings/tax` | `/admin/settings/tax` | READ_ONLY | **PASSED** | 2000ms | 0 cards, 1 tables, 16 buttons |
| 75 | `/admin/staff` | `/admin/staff` | DELETE_SUPPORTED | **PASSED** | 1367ms | 0 cards, 0 tables, 15 buttons |
| 76 | `/admin/staff/[staffId]/edit` | `/admin/staff/8db2fce8-a35b-47ef-9a0a-ca39ccaebab5/edit` | UPDATE_SUPPORTED | **PASSED** | 3188ms | 0 cards, 0 tables, 15 buttons |
| 77 | `/admin/staff/new` | `/admin/staff/new` | CREATE_SUPPORTED | **PASSED** | 1740ms | 1 cards, 0 tables, 15 buttons |
| 78 | `/admin/supplier-invoices` | `/admin/supplier-invoices` | CREATE_SUPPORTED | **PASSED** | 1748ms | 1 cards, 0 tables, 15 buttons |
| 79 | `/admin/supplier-invoices/[invoiceId]` | `/admin/supplier-invoices/00000000-0000-0000-0000-000000000000` | READ_ONLY | **PASSED** | 2967ms | 0 cards, 0 tables, 15 buttons |
| 80 | `/admin/supplier-invoices/[invoiceId]/edit` | `/admin/supplier-invoices/00000000-0000-0000-0000-000000000000/edit` | UPDATE_SUPPORTED | **PASSED** | 3087ms | 0 cards, 0 tables, 15 buttons |
| 81 | `/admin/supplier-invoices/new` | `/admin/supplier-invoices/new` | CREATE_SUPPORTED | **PASSED** | 1801ms | 1 cards, 0 tables, 15 buttons |
| 82 | `/admin/supplier-payments` | `/admin/supplier-payments` | CREATE_SUPPORTED | **PASSED** | 1823ms | 1 cards, 0 tables, 15 buttons |
| 83 | `/admin/supplier-payments/[paymentId]` | `/admin/supplier-payments/00000000-0000-0000-0000-000000000000` | READ_ONLY | **PASSED** | 3100ms | 0 cards, 0 tables, 15 buttons |
| 84 | `/admin/supplier-payments/new` | `/admin/supplier-payments/new` | CREATE_SUPPORTED | **PASSED** | 1827ms | 1 cards, 0 tables, 15 buttons |
| 85 | `/admin/vendor-returns` | `/admin/vendor-returns` | CREATE_SUPPORTED | **PASSED** | 1913ms | 1 cards, 0 tables, 15 buttons |
| 86 | `/admin/vendor-returns/[returnId]` | `/admin/vendor-returns/00000000-0000-0000-0000-000000000000` | READ_ONLY | **PASSED** | 2977ms | 0 cards, 0 tables, 15 buttons |
| 87 | `/admin/vendor-returns/new` | `/admin/vendor-returns/new` | CREATE_SUPPORTED | **PASSED** | 1857ms | 1 cards, 0 tables, 15 buttons |
| 88 | `/admin/vendors` | `/admin/vendors` | READ_ONLY | **PASSED** | 1734ms | 0 cards, 0 tables, 16 buttons |
