# ATELIER WOMEN — Supabase Realtime Architecture & Channel Map

**Architecture Version**: 2.0  
**Backend**: Supabase PostgreSQL 15+ via Supabase Realtime (WebSockets / Broadcast / Postgres Changes)  
**Client**: `@supabase/supabase-js` v2  
**Lifecycle Manager**: `src/hooks/useRealtimeSync.ts`

---

## 1. Principles & Channel Isolation

1. **Selective Subscriptions**: All subscriptions specify exact target tables (`orders`, `products`, `coupons`, `banners`) and optional row-level filters (`id=eq.{id}`) to prevent unbounded stream overhead.
2. **Strict Unmount Teardown**: `useRealtimeSync` guarantees that `supabase.removeChannel(channel)` is invoked on React unmount, preventing dangling WebSocket listeners or memory leaks.
3. **Ref-Stabilized Handlers**: Event callbacks are captured in React `useRef` to prevent unnecessary channel re-subscriptions on re-render.
4. **Optimistic Invalidation with Authoritative State**: Realtime events invalidate local caches or trigger targeted queries; authoritative business logic and pricing reside in PostgreSQL and Edge Functions.

---

## 2. Channel Mapping Matrix

| Channel Identifier | Target Table | Monitored Events | Consumers / Components | Client Action |
| :--- | :--- | :--- | :--- | :--- |
| `realtime:orders:admin-cockpit-realtime` | `public.orders` | `INSERT`, `UPDATE` | Admin Cockpit (`/admin`) | Debounced trigger refetches operational metrics & recent orders table |
| `realtime:inventory:admin-cockpit-realtime`| `public.inventory` | `*` | Admin Cockpit (`/admin`) | Debounced trigger refetches low stock alerts and inventory counters |
| `realtime:products:pdp-{productId}` | `public.products` | `UPDATE` (filter: `id=eq.{id}`) | Storefront PDP (`ProductPurchaseForm.tsx`) | Updates live stock count (`total_stock`) and stock status badge; disables CTA if sold out |
| `realtime:coupons:cart-coupons` | `public.coupons` | `UPDATE`, `DELETE` | Shopping Bag (`CartContext.tsx`) | Automatically removes coupon from client bag if deactivated (`is_active = false`) by staff |
| `realtime:banners:active` | `public.banners` | `INSERT`, `UPDATE`, `DELETE` | Storefront Hero (`HeroSection.tsx`) | Refetches active seasonal banners on marketing publication |

---

## 3. Hook Reference: `useRealtimeSync`

Located at `src/hooks/useRealtimeSync.ts`:
```typescript
export function useRealtimeSync<T = Record<string, unknown>>({
  table,
  schema = 'public',
  event = '*',
  filter,
  channelSuffix,
  onInsert,
  onUpdate,
  onDelete,
  onChange,
  enabled = true,
}: UseRealtimeSyncOptions<T>): void
```
- Automatically handles channel registration and teardown.
- Tolerates offline or restricted network environments silently without throwing unhandled exceptions.
