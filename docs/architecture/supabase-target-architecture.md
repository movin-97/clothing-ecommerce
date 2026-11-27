# Supabase Target Architecture Specification
## ATELIER Women — Enterprise Own-Brand Luxury E-Commerce Platform

> **Document Version**: 1.0.0  
> **Date**: 2026-11-18  
> **Target Cloud Platform**: Supabase (PostgreSQL 15+, Supabase Auth, Storage, Edge Functions, RLS)  
> **Payment Gateway**: Razorpay (Sole gateway; server-side verification)

---

## 1. Architectural Blueprint

```mermaid
graph TD
    subgraph ClientLayer ["Storefront & Admin (Next.js 16 App Router)"]
        UI["React 19 Components (RSC & Leaf Client)"]
        AuthCtx["Supabase AuthContext (SSR & Browser)"]
        SupaBrowser["@supabase/ssr Browser Client"]
        SupaServer["@supabase/ssr Server Client"]
    end

    subgraph SupabasePlatform ["Supabase Unified Cloud Platform"]
        AuthAPI["Supabase Auth (GoTrue)"]
        PG["PostgreSQL Database (Normalized Schema)"]
        RLS["PostgreSQL Row Level Security (RLS)"]
        Storage["Supabase Storage (S3-compatible)"]
        EdgeFns["Supabase Edge Functions (Deno Runtime)"]
    end

    subgraph PaymentGateway ["Payment Integration"]
        RazorpayAPI["Razorpay API (India INR)"]
    end

    UI --> SupaBrowser
    SupaBrowser --> AuthAPI
    SupaBrowser --> RLS
    RLS --> PG
    SupaBrowser --> Storage
    
    UI --> EdgeFns
    EdgeFns --> RazorpayAPI
    EdgeFns --> PG
    RazorpayAPI -. Webhook .-> EdgeFns
```

---

## 2. Core Architectural Pillars

### 2.1 Single Application Model
- The application remains a single Next.js project containing both the Storefront and the Admin portal.
- Single root `package.json`, single deployment pipeline.
- No microservices, standalone Express servers, NestJS, GraphQL, or external APIs.

### 2.2 Unified Supabase Platform
- **Authentication**: Managed via Supabase Auth (`auth.users`), using `@supabase/ssr` cookies for robust Next.js Server Components (RSC) and Client Component hydration without auth flicker.
- **Relational Database**: Supabase PostgreSQL replacing document-based Firestore. Strict foreign keys, check constraints, default timestamps, UUID primary keys, and indexes.
- **Row Level Security**: Default-deny security model enabled on every table (`ALTER TABLE ... ENABLE ROW LEVEL SECURITY;`). Zero client-side privilege escalation.
- **File Storage**: Supabase Storage buckets replacing Firebase Storage, partitioned by access tier (`product-images`, `review-images`, `customer-documents`).
- **Trusted Operations**: Supabase Edge Functions (`supabase/functions/`) written in TypeScript for Deno runtime, replacing Firebase Cloud Functions for Razorpay order generation, HMAC verification, and webhook processing.

### 2.3 Strict Security & Privilege Boundary
- **Zero Client-Side Payments**: The browser NEVER communicates directly with Razorpay with payment secrets.
- **Anonymous/Public Key**: `NEXT_PUBLIC_SUPABASE_ANON_KEY` is safe for browser bundles; all access is bound by PostgreSQL RLS.
- **Service Role Key**: `SUPABASE_SERVICE_ROLE_KEY` is strictly guarded on the server/Edge Functions; NEVER exposed to client JavaScript.
- **Database-Enforced RBAC**: Staff roles (`SuperAdmin`, `ProductManager`, `InventoryManager`, `OrderManager`, etc.) are recorded in `public.staff_roles` and checked via PostgreSQL security functions (`is_staff()`, `has_role()`), preventing client metadata tampering.

---

## 3. Data Flow & Lifecycles

### 3.1 Customer Authentication
1. Customer registers or logs in via `supabase.auth.signUp()` / `signInWithPassword()`.
2. Supabase sets HttpOnly auth cookies via `@supabase/ssr`.
3. A PostgreSQL trigger (`on_auth_user_created`) automatically provisions a corresponding record in `public.profiles`.
4. RLS policies allow the customer to select and update only their own profile (`auth.uid() = id`).

### 3.2 Shopping Cart & Wishlist Synchronization
1. Unauthenticated guests store cart and wishlist items in browser `localStorage` (`atelier_cart_v1`, `atelier_wishlist_v1`).
2. Upon authentication, guest items are deterministically merged into the user's remote tables (`public.cart_items`, `public.wishlist_items`).
3. RLS ensures that each user can only read and mutate rows where `cart_id` or `wishlist_id` belongs to their authenticated `auth.uid()`.

### 3.3 Checkout & Payment Pipeline
1. Customer clicks "Place Order & Pay" on `/checkout`.
2. Frontend invokes Supabase Edge Function `create-razorpay-order` with `{ checkoutSessionId, deliveryAddress, items }`.
3. Edge Function authenticates user via Supabase Auth token, queries database for authoritative product prices, calculates GST (5% ≤ ₹1,000; 12% > ₹1,000), and calls Razorpay API `orders.create()`.
4. Edge Function inserts record into `public.orders` with `payment_status = 'PENDING'`.
5. Browser opens Razorpay Checkout modal with the returned `razorpay_order_id`.
6. Upon payment authorization, client invokes Edge Function `verify-razorpay-payment`.
7. Edge Function verifies HMAC-SHA256 signature (`crypto.subtle`), updates `public.orders` to `payment_status = 'PAID'`, `order_status = 'CONFIRMED'`.
8. Razorpay asynchronous webhooks hit Edge Function `razorpay-webhook`, which records events in `public.payment_events` for idempotency and guarantees state reconciliation even if the user closes their browser.
