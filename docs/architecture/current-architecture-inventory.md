# Current Architecture Inventory: Firebase to Supabase Migration
## ATELIER Women — Enterprise Own-Brand Luxury E-Commerce Platform

> **Document Version**: 1.0.0  
> **Date**: 2026-11-18  
> **Status**: Comprehensive Discovery Complete  
> **Scope**: Full repository inspection covering backend, database, auth, storage, functions, environment, and agent skills.

---

## 1. Executive Summary

This inventory catalogs every existing backend component, data access pattern, cloud service, environment variable, and architectural boundary in the ATELIER Women codebase prior to the Supabase cloud migration.

The existing application is a single Next.js 16.4.6 (App Router) project with React 19.3.1, TypeScript 5.7.3 (`strict: true`), Tailwind CSS v4, Razorpay payment processing, and Google Cloud Firebase.

---

## 2. Component-by-Component Inventory

| Domain / Subsystem | Current Firebase Implementation | File Locations | Status | Migration Strategy to Supabase |
| :--- | :--- | :--- | :--- | :--- |
| **Authentication** | Firebase Auth (Email/Password, Email Verification, Password Reset) | `src/features/authentication/context/AuthContext.tsx`<br>`src/features/authentication/services/auth-service.ts` | Implemented & Verified | Migrate to Supabase Auth using `@supabase/ssr` (browser client, server client, middleware session refresh, secure cookies) |
| **User Profiles** | Firestore document `users/{uid}` | `src/features/authentication/services/auth-service.ts` | Implemented & Verified | Migrate to PostgreSQL `public.profiles` table with foreign key `auth.users(id)` and RLS |
| **Delivery Addresses** | Embedded array in `users/{uid}.addresses[]` | `src/app/(store)/account/addresses/` | Implemented & Verified | Normalize into relational table `public.user_addresses` (`user_id REFERENCES profiles(id)`) with default address enforcement and RLS |
| **Product Catalog** | Firestore `products` collection with fallback sample dataset | `src/features/products/services/product-service.ts` | Implemented & Verified | Normalize into PostgreSQL `public.products`, `public.categories`, `public.collections`, `public.product_variants`, and `public.inventory` tables |
| **Shopping Cart** | LocalStorage (`atelier_cart_v1`) + Firestore `carts/{uid}` document sync | `src/features/cart/services/cart-service.ts`<br>`src/features/cart/context/CartContext.tsx` | Implemented & Verified | Preserve guest LocalStorage persistence; synchronize authenticated cart to normalized `public.carts` and `public.cart_items` tables via Supabase client with RLS |
| **Wishlist** | LocalStorage (`atelier_wishlist_v1`) + Firestore `users/{uid}.wishlist[]` | `src/features/wishlist/services/wishlist-service.ts`<br>`src/features/wishlist/context/WishlistContext.tsx` | Implemented & Verified | Preserve guest LocalStorage persistence; synchronize authenticated wishlist to normalized `public.wishlists` and `public.wishlist_items` tables with RLS |
| **Checkout & Order Creation** | Firebase Callable Cloud Function `createRazorpayOrder` | `functions/src/index.ts`<br>`src/features/checkout/services/checkout-service.ts`<br>`src/app/(store)/checkout/` | Implemented & Verified | Migrate order creation and Razorpay order generation to Supabase Edge Function `create-razorpay-order` (Deno runtime, Razorpay Node/fetch SDK) |
| **Payment Verification** | Firebase Callable Cloud Function `verifyRazorpayPayment` (HMAC-SHA256) | `functions/src/index.ts`<br>`src/features/checkout/services/checkout-service.ts` | Implemented & Verified | Migrate cryptographic HMAC verification and order confirmation to Supabase Edge Function `verify-razorpay-payment` |
| **Payment Webhooks** | Firebase HTTP Function `razorpayWebhook` with `paymentEvents/{id}` idempotency | `functions/src/index.ts` | Implemented & Verified | Migrate to Supabase Edge Function `razorpay-webhook` reading raw request body, verifying HMAC signature, and inserting into `public.payment_events` |
| **Orders Database** | Firestore `orders/{orderId}` collection with snapshot schema | `firestore.rules`<br>`firestore.indexes.json`<br>`src/features/checkout/types/index.ts` | Implemented & Verified | Migrate to PostgreSQL `public.orders` table with JSONB snapshots for immutable item lines and delivery address, and integer/decimal pricing |
| **Admin Authorization** | Firebase Admin SDK (`firebase-admin`) + Custom Claims (`isStaff`, `role`, `permissions`) + `assertStaffAuthorization()` | `src/lib/firebase/admin/app.ts`<br>`src/lib/firebase/admin/auth-guard.ts` | Implemented but Scaffolded | Migrate to database-enforced RBAC: PostgreSQL table `public.staff_roles`, security definer functions, and Supabase RLS policies (never client-side alone) |
| **File Storage** | Firebase Storage (`storage.rules`) | `storage.rules`<br>`src/lib/firebase/client.ts` | Scaffolded (Rules only) | Migrate to Supabase Storage: Buckets `product-images` (public), `review-images` (public), `customer-documents` (private), with storage RLS policies |
| **Security Rules** | `firestore.rules` (266 lines), `storage.rules` (75 lines) | Root repository | Implemented & Verified | Replace entirely with PostgreSQL Row Level Security (RLS) on all tables and Supabase Storage bucket policies |
| **Environment Config** | Firebase API keys, Project ID, App ID, Messaging Sender, Private Key | `.env.example`, `.env.local`, `src/lib/env.ts`, `src/lib/firebase/config.ts` | Implemented & Verified | Remove all 18 Firebase variables; introduce standard Supabase variables (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`) |
| **Project Agent Skills** | 20 Agent Skills in `.agents/skills/` + root `AGENTS.md` | `.agents/skills/*`<br>`AGENTS.md` | Implemented & Verified | Update all 27 project skills and root `AGENTS.md` to reflect unified Supabase architecture, eliminating all Firebase references |

---

## 3. Dependency Inventory & Removal Plan

### Dependencies to Remove
```json
{
  "dependencies": {
    "firebase": "^11.4.0",
    "firebase-admin": "^13.2.0"
  }
}
```
And inside `functions/`: The entire `functions/` directory (Firebase Cloud Functions) will be retired once Supabase Edge Functions (`supabase/functions/`) are implemented and verified.

### Dependencies to Add
```json
{
  "dependencies": {
    "@supabase/supabase-js": "^2.49.1",
    "@supabase/ssr": "^0.5.2"
  }
}
```

---

## 4. Integrity and Preservation Verification
- The Next.js 16 App Router storefront UI, styling, editorial typography (Cormorant Garamond + Plus Jakarta Sans), Tailwind CSS v4 design tokens, aspect ratios (3:4, 21:9), and luxury brand identity are strictly preserved.
- All completed storefront and account pages (`/`, `/products`, `/category/[slug]`, `/collections/[slug]`, `/products/[slug]`, `/search`, `/bag`, `/account/wishlist`, `/account/*`, `/checkout`, `/order-confirmation/[orderId]`) remain fully intact with identical user experience.
