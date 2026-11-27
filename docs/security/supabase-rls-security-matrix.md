# Supabase Row Level Security (RLS) Matrix & Access Control Model

> **Platform**: ATELIER Women — Enterprise Own-Brand Luxury Fashion E-Commerce  
> **Status**: Authoritative Security Matrix  
> **Backend Architecture**: Supabase PostgreSQL 15+ Native RLS  
> **Core Policy**: Default-Deny (`ALTER TABLE ... ENABLE ROW LEVEL SECURITY;` with no implicit grants)

---

## 1. Security Architecture Principles

1. **Default-Deny Everywhere**: Every table is created with `ENABLE ROW LEVEL SECURITY`. In the absence of an explicit policy match, all operations fail closed.
2. **Strict User Isolation**: Customer tables (`profiles`, `user_addresses`, `carts`, `cart_items`, `wishlists`, `wishlist_items`, `orders`) strictly enforce `auth.uid() = user_id` (or `customer_id`).
3. **Programmatic Staff Verification**: Staff operations evaluate the caller's active role in `public.staff_roles` using security-definer helper functions (`public.is_staff(auth.uid())`, `public.has_role(auth.uid(), ...)`).
4. **Service Role Isolation**: The `service_role` key completely bypasses RLS and is strictly confined to server-only Edge Functions and background workers (`import 'server-only'`).

---

## 2. Table-by-Table Authorization Matrix

| # | Table Name | Anonymous | Authenticated Customer | Staff (Operations / Support) | Edge Function / Service Role | Policy Implementation |
| :-: | :--- | :--- | :--- | :--- | :--- | :--- |
| **1** | `profiles` | ❌ Denied | **SELECT**: Own profile (`id = auth.uid()`)<br>**UPDATE**: Own profile (`id = auth.uid()`)<br>**INSERT**: Trigger or own profile | **SELECT**: Full read<br>**UPDATE**: Status flags (`is_staff(auth.uid())`) | Full Access | `profiles_select_own`<br>`profiles_update_own`<br>`staff_read_profiles` |
| **2** | `user_addresses` | ❌ Denied | **ALL (CRUD)**: Own addresses only (`user_id = auth.uid()`) | **SELECT**: Read addresses for active orders | Full Access | `addresses_customer_manage` |
| **3** | `staff_roles` | ❌ Denied | ❌ Denied (no customer access) | **SELECT**: Verified staff read<br>**INSERT/UPDATE/DELETE**: SuperAdmin only (`is_super_admin()`) | Full Access | `staff_read_staff_roles`<br>`super_admin_manage_staff_roles` |
| **4** | `categories` | **SELECT**: Active categories (`is_active = true`) | **SELECT**: Active categories (`is_active = true`) | **ALL (CRUD)**: Product Managers & Admins | Full Access | `public_read_active_categories`<br>`staff_manage_categories` |
| **5** | `collections` | **SELECT**: Active collections (`is_active = true`) | **SELECT**: Active collections (`is_active = true`) | **ALL (CRUD)**: Product Managers & Admins | Full Access | `public_read_active_collections`<br>`staff_manage_collections` |
| **6** | `products` | **SELECT**: Published & non-archived (`status = 'PUBLISHED' AND is_archived = false`) | **SELECT**: Published & non-archived | **ALL (CRUD)**: Full catalog management | Full Access | `public_read_published_products`<br>`staff_manage_products` |
| **7** | `inventory` | **SELECT**: Public stock check | **SELECT**: Public stock check | **ALL (CRUD)**: Stock adjustments & warehouse reconciliation | Full Access | `public_read_inventory`<br>`staff_manage_inventory` |
| **8** | `carts` | ❌ Denied | **ALL (CRUD)**: Own cart only (`user_id = auth.uid()`) | **SELECT**: Order support inspection | Full Access | `customers_manage_own_cart` |
| **9** | `cart_items` | ❌ Denied | **ALL (CRUD)**: Items in own cart (`cart_id IN (SELECT id FROM carts WHERE user_id = auth.uid())`) | **SELECT**: Order support inspection | Full Access | `customers_manage_own_cart_items` |
| **10** | `wishlists` | ❌ Denied | **ALL (CRUD)**: Own wishlist only (`user_id = auth.uid()`) | ❌ Denied | Full Access | `customers_manage_own_wishlist` |
| **11** | `wishlist_items` | ❌ Denied | **ALL (CRUD)**: Items in own wishlist | ❌ Denied | Full Access | `customers_manage_own_wishlist_items` |
| **12** | `orders` | ❌ Denied | **SELECT**: Own orders (`customer_id = auth.uid()`)<br>**INSERT**: Disallowed from client (Edge Function creates orders) | **SELECT / UPDATE**: Order managers & Support (`is_staff(auth.uid())`) | Full Access (Creates & updates orders) | `customers_read_own_orders`<br>`staff_manage_orders` |
| **13** | `payment_events`| ❌ Denied | ❌ Denied | **SELECT**: Finance managers & Admins | Full Access (Webhook writes & verifies) | `staff_read_payment_events` |
| **14** | `audit_logs` | ❌ Denied | ❌ Denied | **SELECT**: SuperAdmin & Compliance officers<br>**INSERT**: Database triggers & staff actions | Full Access | `staff_read_audit_logs`<br>`staff_insert_audit_logs` |

---

## 3. Threat Modeling & Defense in Depth

### 3.1 ID Swapping / Horizontal Privilege Escalation
- **Threat**: Customer attempts to view another customer's order by guessing `orderId`.
- **Mitigation**: `orders_select_own` policy evaluates `customer_id = auth.uid()::text`. If `orderId` does not belong to the authenticated caller, PostgreSQL returns empty rows (zero data exposure, indistinguishable from a 404).

### 3.2 Client-Side Order Tampering & Price Manipulation
- **Threat**: Attacker creates a checkout order with manipulated base prices (e.g. ₹1 instead of ₹14,990).
- **Mitigation**: Direct `INSERT` on `public.orders` is disabled for all public roles (`authenticated`, `anon`). Orders can **ONLY** be created by the server-side Supabase Edge Function (`create-razorpay-order`) executing with the `service_role` key, which validates prices and totals server-side.

### 3.3 Administrative Privilege Bypass
- **Threat**: Malicious actor sends a fabricated JWT claim asserting `role: SuperAdmin`.
- **Mitigation**: PostgreSQL RLS policies do NOT trust client JWT claims alone. They evaluate `public.is_staff(auth.uid())` which queries the internal, locked `public.staff_roles` database table. Only users with active records in this table can read or mutate protected resources.

### 3.4 Webhook Replay Attacks & Idempotency
- **Threat**: Attacker replays a Razorpay payment webhook payload to double-credit an order.
- **Mitigation**: `payment_events` table enforces unique constraint on `id` (the Razorpay event ID). The webhook Edge Function performs atomic insertion into `payment_events` before updating order status. Duplicate events terminate immediately with `200 OK`.
