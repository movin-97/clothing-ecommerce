# Supabase Environment Variable Inventory & Configuration Specification

> **Platform**: ATELIER Women — Enterprise Own-Brand Luxury Fashion E-Commerce  
> **Status**: Production Reference Specification  
> **Backend Architecture**: Supabase Cloud (Unified Auth, PostgreSQL, Storage, Edge Functions)

---

## 1. Active Environment Variables (Supabase Architecture)

### 1.1 Client-Facing Variables (`NEXT_PUBLIC_*`)
*Safe for browser bundles; contains strictly public endpoint identifiers.*

| Variable Name | Required | Default / Format | Description & Purpose |
| :--- | :---: | :--- | :--- |
| `NEXT_PUBLIC_SUPABASE_URL` | **Yes** | `https://[project-ref].supabase.co` | Supabase Cloud project API endpoint. Used for Auth, PostgreSQL queries, Storage CDN URLs, and Edge Functions. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | **Yes** | `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...` | Supabase Anonymous Client Key. Bound strictly by Row Level Security (RLS) policies. |
| `NEXT_PUBLIC_RAZORPAY_KEY_ID` | **Yes** | `rzp_test_...` or `rzp_live_...` | Public Razorpay Key ID used by the client-side checkout modal to launch the payment screen. |

### 1.2 Server-Side Secrets (Server-Only & Edge Functions)
*Strictly guarded with `import 'server-only'`; never exposed to browser bundles or committed to version control.*

| Variable Name | Required | Storage Location | Description & Purpose |
| :--- | :---: | :--- | :--- |
| `SUPABASE_SERVICE_ROLE_KEY` | **Yes** | Local `.env.local` / Supabase Vault | Privileged service key that bypasses RLS. Used exclusively in administrative server operations and Edge Functions. |
| `RAZORPAY_KEY_SECRET` | **Yes** | Supabase Edge Function Secrets | Secret key used for server-side HMAC-SHA256 signature verification (`verify-razorpay-payment`). |
| `RAZORPAY_WEBHOOK_SECRET` | **Yes** | Supabase Edge Function Secrets | Secret token configured in Razorpay Dashboard for webhook payload signature validation (`razorpay-webhook`). |
| `PORT_STOREFRONT` | No | `3000` | Port for local Next.js storefront dev server. |
| `PORT_ADMIN` | No | `3001` | Port for local Next.js admin cockpit. |
| `NODE_ENV` | Yes | `development` / `production` | Node.js runtime environment flag. |

---

## 2. Decommissioned Firebase Variables (Permanently Removed)

The following 18 Firebase environment variables have been completely decommissioned and removed from `.env.example` and `.env.local`:

```bash
# DECOMMISSIONED FIREBASE CLIENT VARIABLES
# ❌ NEXT_PUBLIC_FIREBASE_API_KEY
# ❌ NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN
# ❌ NEXT_PUBLIC_FIREBASE_PROJECT_ID
# ❌ NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET
# ❌ NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID
# ❌ NEXT_PUBLIC_FIREBASE_APP_ID
# ❌ NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID
# ❌ NEXT_PUBLIC_FIREBASE_APP_CHECK_SITE_KEY

# DECOMMISSIONED FIREBASE EMULATOR VARIABLES
# ❌ NEXT_PUBLIC_USE_FIREBASE_EMULATORS
# ❌ NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST
# ❌ NEXT_PUBLIC_FIRESTORE_EMULATOR_HOST
# ❌ NEXT_PUBLIC_FIREBASE_STORAGE_EMULATOR_HOST
# ❌ NEXT_PUBLIC_FIREBASE_FUNCTIONS_EMULATOR_HOST

# DECOMMISSIONED FIREBASE SERVER & GCP VARIABLES
# ❌ FIREBASE_PROJECT_ID
# ❌ FIREBASE_CLIENT_EMAIL
# ❌ FIREBASE_PRIVATE_KEY
# ❌ GOOGLE_APPLICATION_CREDENTIALS
# ❌ GCP_LOCATION
```

---

## 3. Local Developer Setup Guide

1. Create a Supabase project at [database.new](https://database.new) in the **Mumbai (`ap-south-1`)** region.
2. In Project Settings -> API, retrieve your Project URL, `anon` public key, and `service_role` secret key.
3. In Project Settings -> Functions -> Secrets, configure:
   ```bash
   RAZORPAY_KEY_ID="rzp_test_..."
   RAZORPAY_KEY_SECRET="sec_test_..."
   RAZORPAY_WEBHOOK_SECRET="whsec_..."
   ```
4. Copy `.env.example` to `.env.local`:
   ```bash
   cp .env.example .env.local
   ```
5. Populate `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`.
