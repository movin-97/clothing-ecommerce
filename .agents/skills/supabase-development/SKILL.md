---
name: supabase-development
description: >-
  Governs client and server Supabase operations, authentication, Row Level Security (RLS), storage, and SDK separation.
  Use when interacting with Supabase Auth, PostgreSQL, Supabase Storage, RLS policies, Edge Functions,
  or Supabase Admin Client within ATELIER Women.
---

# Supabase Development & Architecture Standards — ATELIER Women

This skill enforces strict Supabase SDK separation, secure authentication workflows, robust error handling, and default-deny Row Level Security (RLS) enforcement. Supabase is the **sole backend platform** for this repository.

---

## 1. SDK Isolation: Browser vs. Server vs. Admin

The repository enforces a strict physical separation between client, server, and administrative Supabase SDKs:

```text
┌────────────────────────────────────────────────────────┐
│                   BROWSER ENVIRONMENT                  │
│  src/lib/supabase/client.ts                            │
│  • @supabase/ssr createBrowserClient                   │
│  • Initialized with NEXT_PUBLIC_SUPABASE_* configs     │
│  • BOUND STRICTLY BY ROW LEVEL SECURITY (RLS) POLICIES │
└───────────────────────────┬────────────────────────────┘
                            │
                      Boundary Wall
                            │
┌───────────────────────────┴────────────────────────────┐
│              SERVER COMPONENT ENVIRONMENT              │
│  src/lib/supabase/server.ts                            │
│  • Guarded by: import 'server-only';                   │
│  • @supabase/ssr createServerClient with Next cookies  │
│  • BOUND BY RLS POLICIES (Evaluates authenticated user)│
└───────────────────────────┬────────────────────────────┘
                            │
                      Privileged Boundary
                            │
┌───────────────────────────┴────────────────────────────┐
│              TRUSTED ADMIN & EDGE ENVIRONMENT          │
│  src/lib/supabase/admin.ts & supabase/functions/       │
│  • Guarded by: import 'server-only';                   │
│  • createClient with SUPABASE_SERVICE_ROLE_KEY         │
│  • BYPASSES RLS (Full Database Access)                 │
│  • Programmatic RBAC verification MUST be performed    │
│    in code before any privileged mutation              │
└────────────────────────────────────────────────────────┘
```

---

## 2. Authentication Protocol

- **Client Auth**: Managed via `src/features/authentication/context/AuthContext.tsx`.
- **Session Observer**: Listen via `supabase.auth.onAuthStateChange()`. Store minimum essential state (`user`, `customerProfile`, `isLoading`).
- **Profile Synchronization**: Customer profiles reside in `public.profiles` in PostgreSQL. User creation trigger automatically creates initial profile.
- **Staff Claims & RBAC**: Staff privileges are derived strictly from cryptographically verified records in `public.staff_roles` evaluated via security-definer helper functions (`is_staff(auth.uid())`, `has_role(auth.uid(), ...)`). Never store admin roles in customer-writable profile columns.

---

## 3. Storage Upload Standards

Four dedicated Supabase Storage buckets:
- `product-media` (Public: catalog photography, 10MB max).
- `brand-assets` (Public: logos, editorial graphics, 5MB max).
- `user-uploads` (Authenticated: review photos, return proof, 8MB max).
- `system-exports` (Private: GST invoices, manifests, 25MB max).
- Always generate public URLs via `supabase.storage.from('product-media').getPublicUrl(path)` and store canonical paths in database records.

---

## 4. Database & Query Hygiene

- **Push Filtering Down to PostgreSQL**: Never filter large result sets in memory. Use `.eq()`, `.in()`, `.gte()`, `.lte()`, `.order()`, and `.limit()`.
- **Cursor Pagination**: Large collections (`products`, `orders`, `audit_logs`) must use `.range(start, end)` or cursor-based pagination.
- **Transactions & Atomic Operations**: Financial and stock changes must execute via database RPC functions or atomic server operations.

---

## 5. Row Level Security (RLS) Governance

- **Default Deny**: Every table must have `ALTER TABLE ... ENABLE ROW LEVEL SECURITY;`.
- **Ownership Verification**: Customers may only read and write their own data:
  - `auth.uid() = user_id` (or `customer_id`).
- **Catalog Visibility**: Public can read published products:
  - `status = 'PUBLISHED' AND is_archived = false`.
- **Never Weaken Policies**: Never create `USING (true)` or `WITH CHECK (true)` on sensitive tables to fix an application error. Fix authentication or query constraints instead.

---

## 6. Prohibited Practices

- ❌ **NO exposing `SUPABASE_SERVICE_ROLE_KEY` to browser**: Leakage completely compromises Row Level Security.
- ❌ **NO direct client-side orders creation**: Direct `INSERT` on `orders` is disabled for client roles; orders are created solely via `create-razorpay-order` Edge Function.
- ❌ **NO hardcoded project keys**: Project URLs and keys must come strictly from environment variables.
- ❌ **NO unbounded reads**: Always attach `.limit()` to queries.
