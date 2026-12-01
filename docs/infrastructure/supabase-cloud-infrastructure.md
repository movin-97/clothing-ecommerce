# Supabase Cloud Infrastructure Specification

## ATELIER Women — Enterprise Own-Brand Luxury E-Commerce Platform

> **Document Version**: 1.0.0  
> **Date**: 2026-11-18  
> **Environment Tier**: Supabase Free Plan (Baseline) with Scale-Ready Architecture  
> **Project Scope**: Single-Brand Luxury Women's E-Commerce

---

## 1. Project Organization & Topology

The platform supports segregated environments to guarantee that local development, automated testing, and staging experiments never contaminate production customer data.

| Environment               | Supabase Project Name      | Project Reference ID    | Primary Region        | Purpose                                                   |
| :------------------------ | :------------------------- | :---------------------- | :-------------------- | :-------------------------------------------------------- |
| **Development / Staging** | `atelier-women-dev`        | `[PROVISIONED_BY_USER]` | `ap-south-1` (Mumbai) | Feature testing, emulator development, and CI regression  |
| **Production**            | `atelier-women-production` | `[PROVISIONED_BY_USER]` | `ap-south-1` (Mumbai) | Production traffic, live order fulfillment, and analytics |

> [!IMPORTANT]
> **Mumbai Region Optimization**: Both projects must be deployed in the `ap-south-1` (Mumbai, India) AWS region to minimize database and storage latency for our domestic Indian luxury customer base and align with Razorpay gateway routing.

---

## 2. Supabase Free Plan Constraints & Operational Parameters

The initial architecture operates within the official Supabase Free Plan parameters:

| Resource Metric                | Free Plan Allowance                  | ATELIER Women Operational Strategy                         | Scale-Up Trigger (Pro Upgrade)                    |
| :----------------------------- | :----------------------------------- | :--------------------------------------------------------- | :------------------------------------------------ |
| **Database Storage**           | 500 MB PostgreSQL                    | Relational normalization, compressed JSONB order snapshots | Approaching 400 MB (~50,000 orders)               |
| **File Storage**               | 1 GB total                           | Optimized WebP/AVIF imagery, CDN caching, size caps        | Approaching 800 MB catalog assets                 |
| **Monthly Egress**             | 2 GB / month                         | CDN caching, Next.js image optimization (`next/image`)     | Approaching 1.8 GB transfer                       |
| **Monthly Active Users (MAU)** | 50,000 MAU                           | Single-brand high-intent audience; ample capacity          | > 40,000 active customer accounts                 |
| **Edge Function Invocations**  | 500,000 / month                      | Scoped strictly to Razorpay checkout, verify, webhook      | > 400,000 invocations                             |
| **Project Inactivity Pausing** | Pauses after 7 days of zero activity | Automated keep-alive ping or manual dashboard unpause      | Unpause elimination on Pro ($25/mo)               |
| **Database Backups**           | Manual `pg_dump` & SQL migrations    | Version-controlled `supabase/migrations/` in repository    | Automated daily backups & PITR on Pro             |
| **Custom Domains**             | Shared `*.supabase.co` endpoint      | Standard API endpoint for Free tier                        | Custom domain API (`api.atelierwomen.com`) on Pro |

---

## 3. Authentication & Redirect Configuration

### 3.1 Authentication Providers

- **Email & Password**: Enabled. Secure password requirements (min 8 chars, uppercase, lowercase, numbers).
- **Email Confirmations**: Enabled in production. Auto-confirm enabled for local test runners.
- **Session Management**: JWT access tokens (1-hour expiry) with auto-refreshing refresh tokens handled securely via `@supabase/ssr` HttpOnly cookies.

### 3.2 Redirect & Callback URLs

```text
Site URL:
https://atelierwomen.com (Production)
http://localhost:3000 (Local Development)

Authorized Redirect URLs:
http://localhost:3000/**
http://localhost:3001/**
https://atelierwomen.com/**
https://*.vercel.app/**
```

---

## 4. Supabase Storage Buckets

| Bucket Name          | Access Tier | Allowed MIME Types                                    | File Size Limit | Security Policy                                                 |
| :------------------- | :---------- | :---------------------------------------------------- | :-------------- | :-------------------------------------------------------------- |
| `product-images`     | Public      | `image/jpeg`, `image/png`, `image/webp`, `image/avif` | 5 MB            | Public read; Admin-only write/delete                            |
| `review-images`      | Public      | `image/jpeg`, `image/png`, `image/webp`               | 5 MB            | Public read; Authenticated buyer upload                         |
| `customer-documents` | Private     | `application/pdf`, `image/jpeg`, `image/png`          | 10 MB           | Owner read/write (`auth.uid() = (storage.foldername(name))[1]`) |

---

## 5. Supabase Edge Functions Inventory

| Function Name             | Invocation Path                         | Auth Guard                                                          | Purpose                                                                                                                                                     |
| :------------------------ | :-------------------------------------- | :------------------------------------------------------------------ | :---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `create-razorpay-order`   | `/functions/v1/create-razorpay-order`   | Supabase Auth Bearer JWT checked in function                        | Validates catalog and inventory, calculates the authoritative total, creates/reuses a checkout session and Razorpay order, records a payment attempt        |
| `verify-razorpay-payment` | `/functions/v1/verify-razorpay-payment` | Supabase Auth Bearer JWT checked in function                        | Verifies callback signature and gateway capture, then invokes `finalize_checkout_order`                                                                     |
| `razorpay-webhook`        | `/functions/v1/razorpay-webhook`        | Public endpoint with Razorpay raw-body HMAC validation              | Deduplicates through `payment_events`, reconciles captured payments and refunds                                                                             |
| `process-razorpay-refund` | `/functions/v1/process-razorpay-refund` | Supabase Auth Bearer JWT and staff role checked in function         | Creates/retries staff-authorized refunds and records `refund_transactions`                                                                                  |
| `sync-razorpay-payment`   | `/functions/v1/sync-razorpay-payment`   | Supabase Auth Bearer JWT and customer ownership checked in function | Reconciles legacy `orders` records against Razorpay; this function is present in source but was absent from the production function list checked 2026-11-30 |

---

## 6. Setup Status & Manual User Actions

| Infrastructure Asset              | Setup Status         | Action Required                                                                        |
| :-------------------------------- | :------------------- | :------------------------------------------------------------------------------------- |
| Database Schema & Migrations      | Implemented in Code  | Run `supabase db push` or apply via Supabase Dashboard SQL Editor                      |
| Edge Functions Code               | Implemented in Code  | Run `supabase functions deploy` via CLI with project link                              |
| RLS Security Policies             | Implemented in Code  | Applied automatically with database migrations                                         |
| Storage Bucket Creation           | Documented & Seeded  | Execute storage bucket SQL script or create via Dashboard                              |
| Live Supabase Project Credentials | User Action Required | Copy `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` to `.env.local`    |
| Razorpay Production Secrets       | User Action Required | Configure `RAZORPAY_KEY_SECRET` and `RAZORPAY_WEBHOOK_SECRET` in Edge Function secrets |
