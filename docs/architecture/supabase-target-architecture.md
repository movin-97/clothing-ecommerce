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
2. `CheckoutClientView` calls `createRazorpayOrder` in `src/features/checkout/services/checkout-service.ts`, which invokes `create-razorpay-order` with a stable checkout session key, address, coupon, and item selections.
3. The Edge Function authenticates the customer, reads authoritative products/categories/inventory, validates selections, calculates GST and shipping, creates or updates `public.checkout_sessions`, calls the Razorpay Orders REST API, and writes `public.payment_attempts`. It does not create a sales order at this stage.
4. The browser opens Razorpay Checkout using the returned gateway order ID and amount.
5. The success callback invokes `verify-razorpay-payment`. The function verifies the callback HMAC and fetches the payment from Razorpay. It only proceeds after capture, amount, currency, and order ID are confirmed.
6. The verification function marks the attempt `CAPTURED` and calls `public.finalize_checkout_order`. The RPC requires a matching captured attempt and creates the paid `public.orders` record while marking the checkout session `PAID`.
7. Modal dismissal and payment failure invoke `verify-razorpay-payment` in reconciliation mode. The function checks Razorpay before recording a failed or cancelled attempt.
8. Razorpay webhooks invoke `razorpay-webhook`, which verifies the raw-body signature, uses `public.payment_events` for deduplication, and can finalize a captured payment if the browser callback did not complete.
