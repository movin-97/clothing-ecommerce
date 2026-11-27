# Environment Configuration & Secret Management

> **Standard**: Zero Secrets in Source Code & Strict Schema Validation  
> **Environments**: Local (Emulators), Development, Staging, Production  

---

## 1. Environment Tiers & Project Topology

| Environment | GCP Project ID | Purpose | Secret Storage Strategy |
| :--- | :--- | :--- | :--- |
| **Local** | `fashion-commerce-dev` (Emulated) | Daily developer coding and offline testing. | `.env.local` (Untracked in Git) |
| **Development** | `fashion-commerce-dev` | Feature branch preview and PR automated builds. | GitHub Actions Secrets |
| **Staging** | `fashion-commerce-staging` | Pre-production testing, UAT, and load testing. | Google Cloud Secret Manager |
| **Production** | `fashion-commerce-prod` | Live customer traffic and real financial transactions. | Google Cloud Secret Manager (Restricted IAM) |

---

## 2. Environment Variable Dictionary

### 2.1 Runtime & Public Client Variables (`apps/storefront`, `apps/admin`)
Variables prefixed with `NEXT_PUBLIC_` are bundled into browser JavaScript and MUST contain strictly public identifiers:

| Variable Name | Environment Scope | Description | Sample Development Value |
| :--- | :--- | :--- | :--- |
| `NODE_ENV` | System | Runtime environment flag (`development` \| `production`). | `development` |
| `APP_ENV` | System | Application stage (`local` \| `development` \| `staging` \| `production`). | `local` |
| `PORT_STOREFRONT` | Storefront | Local HTTP port for the web storefront. | `3000` |
| `PORT_ADMIN` | Admin | Local HTTP port for the admin portal. | `3001` |
| `NEXT_PUBLIC_FIREBASE_API_KEY` | Public Client | Firebase project public Web API key. | `AIzaSy...` |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | Public Client | Firebase Authentication domain. | `fashion-commerce-dev.firebaseapp.com` |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | Public Client | Google Cloud project identifier. | `fashion-commerce-dev` |
| `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`| Public Client | Google Cloud Storage media bucket name. | `fashion-commerce-dev.firebasestorage.app` |
| `NEXT_PUBLIC_FIREBASE_APP_CHECK_SITE_KEY`| Public Client | reCAPTCHA Enterprise Site Key for App Check. | `6Ld...` |
| `NEXT_PUBLIC_USE_FIREBASE_EMULATORS` | Public Client | Flag enabling emulator connection redirects. | `true` (in local) |
| `NEXT_PUBLIC_RAZORPAY_KEY_ID` | Public Client | Razorpay public Key ID for the checkout modal. | `rzp_test_...` |

### 2.2 Server-Only Secrets (`functions`, Server Actions)
Variables that MUST NEVER be exposed to browser bundles:

| Variable Name | Secret Classification | Storage Location (Prod) | Purpose |
| :--- | :--- | :--- | :--- |
| `FIREBASE_PRIVATE_KEY` | High Secret | Secret Manager / Service Account | Server-side Firebase Admin SDK authentication. |
| `RAZORPAY_KEY_SECRET` | Critical Financial | Google Cloud Secret Manager | Authoritative order creation and signature verification. |
| `RAZORPAY_WEBHOOK_SECRET` | Critical Financial | Google Cloud Secret Manager | HMAC verification of incoming Razorpay payment webhooks. |
| `MSG91_AUTH_KEY` | Medium Secret | Google Cloud Secret Manager | Transactional SMS OTP and phone authentication. |
| `RESEND_API_KEY` | Medium Secret | Google Cloud Secret Manager | Transactional order confirmation emails. |
| `SENTRY_DSN` | Public / Server | Environment Config | Error reporting and exception telemetry. |

---

## 3. Schema Validation with Zod

Environment variables are validated at startup using `@fashion-platform/config`. Any missing or malformed required variable triggers an immediate compile-time or startup failure:

```typescript
// packages/config/src/env.ts
import { z } from 'zod';

export const serverEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  FIREBASE_PROJECT_ID: z.string().min(1),
  RAZORPAY_KEY_SECRET: z.string().min(1),
  RAZORPAY_WEBHOOK_SECRET: z.string().min(1),
  GCP_LOCATION: z.string().default('asia-south1'),
});

export const clientEnvSchema = z.object({
  NEXT_PUBLIC_FIREBASE_API_KEY: z.string().min(1),
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: z.string().min(1),
  NEXT_PUBLIC_RAZORPAY_KEY_ID: z.string().startsWith('rzp_'),
});
```
