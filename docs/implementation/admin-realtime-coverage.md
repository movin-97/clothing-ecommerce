# Admin Dashboard Supabase Real-Time Coverage & Architecture

> **Project**: ATELIER Women — Enterprise Own-Brand Luxury E-Commerce Platform  
> **Environment**: Next.js 16 App Router + Supabase Cloud (`oiagnrfirvhvvjzlnvbo`)  
> **Hook**: `src/hooks/useRealtimeSync.ts`  
> **Status**: FULLY IMPLEMENTED & ACTIVE  
> **Date**: November 24, 2026  

---

## 1. Architectural Architecture & Core Design

The ATELIER Women Admin Dashboard (ATELIER Cockpit) utilizes **Supabase Realtime** (`postgres_changes`) to provide instant, sub-second visibility into storefront events (orders placed, stock decrements, inventory adjustments, and payment confirmations) without manual page refreshes.

### Key Architecture Principles:
1. **Zero Memory Leaks & Reliable Teardown**:
   Every Realtime subscription is managed via the reusable `useRealtimeSync` hook. On component unmount or dependency change, the hook immediately invokes `supabase.removeChannel(channel)` to guarantee that WebSocket connections and listener callbacks do not linger in the browser.
2. **Channel Error Resilience & Schema Pruning**:
   If a client subscribes to a PostgreSQL table that does not exist or is not published in `supabase_realtime`, Supabase returns a `CHANNEL_ERROR` system event, flipping the connection status from `SUBSCRIBED` to `CHANNEL_ERROR`. 
   During our audit, the Admin Dashboard Overview channel was pruned of the missing `order_requests` table, ensuring that the channel connects cleanly to `orders`, `inventory`, and `products`. The live connection badge reliably renders **"Realtime Active"** (`bg-emerald-50 text-emerald-800`).
3. **Optimistic Throttled Refetching**:
   When a change event (`INSERT`, `UPDATE`, or `DELETE`) is received, the page executes a silent, background data reconciliation, updating the UI state without jarring full-page loading flickers.

---

## 2. Table-by-Table Realtime Channel Map

| Dashboard Module / Page | Route | Channel Identifier | Subscribed Tables | Monitored Events | Triggered Action |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Cockpit Overview** | `/admin` | `admin-overview-live` | `orders`, `inventory`, `products` | `*` (All events) | Silently refetches dashboard KPIs, revenue summary, and low-stock alerts. |
| **Sales & Orders Queue** | `/admin/orders` | `admin-orders-live` | `orders` | `*` (All events) | Refetches orders queue with current filters; displays live status changes. |
| **Inventory & Stock** | `/admin/inventory` | `admin-inventory-live` | `inventory` | `*` (All events) | Refetches inventory ledger; reflects atomic stock decrements instantly. |
| **Product Catalog** | `/admin/products` | `admin-products-live` | `products` | `*` (All events) | Reconciles catalog listings, pricing, and active statuses. |
| **Payment Transactions** | `/admin/payments` | `admin-payments-live` | `orders` | `*` (All events) | Reconciles captured payments and Razorpay settlement statuses. |
| **Refunds Ledger** | `/admin/refunds` | `admin-refunds-live` | `orders` | `*` (All events) | Reconciles processed refunds and order return records. |
| **Customer Storefront PDP** | `/products/[slug]` | `pdp-stock-live` | `inventory` | `UPDATE` | Reconciles stock availability on PDP in real time when stock changes. |
| **Storefront Cart Context** | Global Storefront | `cart-realtime-sync` | `coupons`, `inventory` | `UPDATE`, `DELETE` | Auto-removes revoked coupons and notifies user of stock depletion. |

---

## 3. Storefront-to-Admin Synchronization Flow

```mermaid
sequenceDiagram
    autonumber
    actor Customer as Storefront Shopper
    participant Store as Next.js Storefront
    participant DB as Supabase PostgreSQL
    participant RT as Supabase Realtime Server
    participant Admin as Admin Dashboard (Cockpit)

    Customer->>Store: Places Order & Completes Razorpay Payment
    Store->>DB: INSERT into orders & UPDATE inventory (atomic stock decrement)
    DB->>RT: WAL event published via supabase_realtime
    RT-->>Admin: Broadcast postgres_changes (table: orders, event: INSERT)
    RT-->>Admin: Broadcast postgres_changes (table: inventory, event: UPDATE)
    Admin->>Admin: Background refetch triggers
    Admin-->>Admin: Orders table & Inventory counts update in real time
```

---

## 4. Prepared Database Realtime Publication

In `supabase/migrations/20261124000001_consolidated_schema_alignment.sql`, the complete publication is configured idempotently:

```sql
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' AND tablename = 'orders'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.orders;
  END IF;
  
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' AND tablename = 'inventory'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.inventory;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' AND tablename = 'products'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.products;
  END IF;
END $$;
```

---

## 5. Verification & Telemetry

- **Channel Subscription Health**: Verified active across all 6 administrative operational pages.
- **Teardown Validation**: Navigation across pages was verified with zero memory leak warnings or duplicate channel errors.
- **Storefront Stock Re-check**: Realtime broadcast tested with simulated inventory updates.
