---
name: admin-dashboard-and-operations
description: >-
  Governs the ATELIER Women administrative portal, role-based access control (RBAC),
  product catalog management, stock adjustments, manual fulfillment, and audit logging.
  Use when implementing or updating /admin routes, operational forms, tables, or staff permissions.
---

# Admin Dashboard & Operations Standards — ATELIER Women

This skill governs the security, operational efficiency, and user experience of the staff administrative console (`/admin`). The admin portal enables staff to manage the luxury women's catalog, supervise inventory, dispatch orders, and oversee returns while maintaining strict security boundaries.

---

## 1. Role-Based Access Control (RBAC) Architecture

Staff access is strictly controlled by Supabase Auth and database RBAC verified on the backend:

```text
Staff Roles Hierarchy
├── SuperAdmin           → Unrestricted authority across all modules & staff management
├── ProductManager       → Create/edit/publish products, categories, collections, images
├── InventoryManager     → Adjust warehouse stock, reconcile inventory, set safety thresholds
├── OrderManager         → Process fulfillment queue, record courier AWBs, update order status
├── CustomerSupport      → View customer profiles, log support notes, initiate return reviews
└── FinanceManager       → View revenue dashboards, export GST reports, review refund logs
```

### Authorization Axiom
**Hiding an admin button or route is UX, NOT security.**  
Every privileged server operation and database mutation must independently call:
```typescript
import { assertStaffAuthorization } from '@/lib/supabase/auth-guard';

// Inside server endpoint / action
assertStaffAuthorization(staffClaims, 'PRODUCT_CREATE');
```

---

## 2. Operational Modules & Route Map

All administrative surfaces reside under `src/app/admin/`:

| Module | Route | Primary Responsibilities |
| :--- | :--- | :--- |
| **Overview** | `/admin` | Key performance indicators (Revenue, Active Orders, Low Stock Alerts) |
| **Catalog** | `/admin/products` | Product grid, search, status toggles (Draft, Published, Archived) |
| **Product Editor** | `/admin/products/[id]` | Garment details, sizes, images, price, and category mapping |
| **Inventory** | `/admin/inventory` | Stock balances per SKU, manual stock adjustment with audit reasons |
| **Orders** | `/admin/orders` | Order queue filterable by status, date, payment state |
| **Fulfillment** | `/admin/orders/[id]/ship` | Record courier partner name, AWB tracking number, dispatch date |
| **Returns** | `/admin/returns` | Return request inspection queue (Approve, QC Inspect, Refund) |
| **Staff** | `/admin/staff` | Staff directory, role assignments (Restricted to SuperAdmin) |
| **Settings** | `/admin/settings` | Store policies, tax settings, brand metadata |

---

## 3. Operational Standards & Safeguards

### 3.1 Confirmation for Destructive Actions
- Any action that irreversibly alters business state (Archiving a product, Cancelling an order, Deducting inventory) **must** display an explicit confirmation modal detailing:
  - The exact affected entity (e.g., "Pleated Silk Crepe Midi Dress - SKU-DRS-SLK-CHM-M").
  - The operational consequence.
  - A red destructive confirmation button.

### 3.2 Audit Logging Mandatory
- Every admin mutation must append an immutable record to the `audit_logs` table:
  ```typescript
  {
    staff_id: caller.id,
    staff_email: caller.email,
    action: 'INVENTORY_ADJUST',
    entity_type: 'sku',
    entity_id: sku,
    previous_value: { quantity: 12 },
    new_value: { quantity: 8 },
    reason: 'Defective weave discovered during QC',
    created_at: new Date().toISOString()
  }
  ```

### 3.3 Search, Filter & Pagination on Data Tables
- Every administrative listing must support:
  - Text search with debounced filtering.
  - Status filter dropdowns (All, Published, Draft, Out of Stock).
  - Clean cursor pagination with count indicators ("Showing 1–25 of 142 items").

---

## 4. Prohibited Practices

- ❌ **NO client-only RBAC checks**: Never rely on a UI `if (user.role === 'admin')` condition without server-side verification.
- ❌ **NO untracked stock adjustments**: Never mutate `inventory` without logging an audit entry.
- ❌ **NO exposing customer payment secrets**: Staff must never see full credit card numbers or private customer passwords.
- ❌ **NO slow unpaginated tables**: Never load thousands of historical orders in a single unpaginated client fetch.
