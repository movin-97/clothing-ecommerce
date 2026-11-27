---
name: supabase-database-and-query-optimization
description: >-
  Governs Supabase PostgreSQL schema modeling, composite B-tree & GIN indexing, pagination,
  Row Level Security performance, and write contention mitigation for ATELIER Women.
  Use when designing queries, accessing tables, structuring schemas, or optimizing database operations.
---

# Supabase PostgreSQL Database & Query Optimization — ATELIER Women

This skill establishes database modeling discipline, indexing requirements, and contention mitigation for Supabase PostgreSQL within the ATELIER Women platform.

---

## 1. Relational Schema Architecture (14 Core Tables)

The ATELIER Women PostgreSQL schema is organized into normalized relational tables with clear primary and foreign key constraints:

1. `profiles`: Customer profiles (extends `auth.users`).
2. `user_addresses`: Customer shipping and billing addresses.
3. `staff_roles`: Internal RBAC permissions and staff assignments.
4. `categories`: Apparel taxonomy (Dresses, Ethnic Wear, Tops, Bottom Wear).
5. `collections`: Curated seasonal capsules and lookbooks.
6. `products`: Garment catalog with prices, media arrays, and specifications.
7. `inventory`: Variant SKU stock tracking (size, available, reserved, committed).
8. `carts`: Authenticated customer active cart headers.
9. `cart_items`: Normalized line items within customer carts.
10. `wishlists`: Customer wishlist headers.
11. `wishlist_items`: Normalized products saved by customers.
12. `orders`: Authoritative commerce orders with immutable JSONB snapshots.
13. `payment_events`: Idempotent audit record of all Razorpay webhook events.
14. `audit_logs`: Immutable security, stock, and administrative audit trails.

---

## 2. PostgreSQL Indexing Standards

Every query pattern must be backed by an optimal PostgreSQL index:

- **Foreign Keys**: Every foreign key column must have a B-tree index to prevent table locks during cascades and optimize joins:
  - `idx_user_addresses_user_id`
  - `idx_cart_items_cart_id`
  - `idx_wishlist_items_wishlist_id`
  - `idx_inventory_product_id`
  - `idx_orders_customer_id`
- **Composite Query Indexes**:
  - `idx_products_catalog`: `(status, is_archived, category_id, base_price)`
  - `idx_orders_session`: `(customer_id, checkout_session_id, payment_status)`
- **GIN Indexes for Arrays & JSONB**:
  - `idx_products_collection_ids` (`USING GIN (collection_ids)`)
  - `idx_products_details` (`USING GIN (details)`)

---

## 3. Row Level Security (RLS) Query Performance

- **Security Definer Functions**: RLS policies for staff verify authorization via `public.is_staff(auth.uid())` which caches results per transaction rather than executing recursive joins on every row.
- **Index RLS Filtering Columns**: The columns evaluated in `USING` clauses (`user_id`, `customer_id`, `id`) must be indexed so policy evaluation performs index scans rather than sequential table scans.

---

## 4. Keyset & Cursor-Based Pagination

For high-volume tables (`products`, `orders`, `audit_logs`):
- Do **NOT** use high-offset queries (`OFFSET 10000`).
- Use keyset pagination ordering by `(created_at, id)`:
  ```ts
  const { data } = await supabase
    .from('products')
    .select('*')
    .lt('created_at', lastCreatedAt)
    .order('created_at', { ascending: false })
    .limit(24);
  ```

---

## 5. Stock Reservation & Contention Mitigation

During high-demand capsule launches:
- Stock reservations use atomic decrement operations or dedicated reservation rows in `public.inventory` (`quantity = quantity - 1, reserved = reserved + 1 WHERE quantity >= 1`).
- Never perform optimistic reads followed by un-guarded writes on shared product rows.
- Razorpay order creation validates server-side stock before issuing gateway order IDs.

---

## 6. Prohibited Practices

- ❌ **NO unbounded SELECT queries**: Queries without `.limit()` are strictly forbidden.
- ❌ **NO in-memory sorting of large datasets**: Let PostgreSQL perform sorting using indexed columns.
- ❌ **NO raw unindexed string searches on large tables**: Use PostgreSQL full-text search or ILIKE with trigram indexes (`pg_trgm`).
- ❌ **NO disabling RLS**: Never run `ALTER TABLE ... DISABLE ROW LEVEL SECURITY;` in production.
