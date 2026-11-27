---
name: error-handling-and-reliability
description: >-
  Governs error boundary architecture, Supabase failure handling, network timeouts,
  safe retry policies, transaction recovery, and defensive resilience across ATELIER Women.
  Use when writing async functions, handling network calls, catching errors, or designing resilient UI states.
---

# Error Handling & System Reliability Standards — ATELIER Women

This skill enforces predictable, graceful fault tolerance, user-friendly error recovery, and strict boundary defenses across all client and server operations. Systems must never crash, freeze, or display raw exception dumps when encountering network interruptions, database errors, or external payment delays.

---

## 1. Multi-Tiered Resilience Strategy

```text
Tier 1: Global & Layout Error Boundaries
├── app/error.tsx              → Catches uncaught runtime exceptions across the application
├── (store)/layout.tsx error   → Localized storefront boundary preserving header/footer
└── admin/layout.tsx error     → Administrative boundary preserving sidebar navigation

Tier 2: Async Data Fetching & Service Fallbacks
├── withTimeout() Guard        → Database calls capped at 1.2s to prevent UI freeze
├── Fallback Data Layer        → Verified fallback catalog used if Supabase is offline
└── Cache-Aside Recovery       → Reads from local cache if transient network drop occurs

Tier 3: Component-Level Fault Isolation
├── Form Alert Banners         → Inline error notices with clear recovery guidance
├── Image onError Fallback     → Gracefully swaps broken image with neutral placeholder
└── Skeletons with Timeout     → Transitions from loading to empty/error if delay exceeds 3s
```

---

## 2. Timeout & Resilient Data Fetching Pattern

When calling Supabase or external APIs from client or server components, wrap queries in a strict timeout guard to prevent UI freezes:

```typescript
export function withTimeout<T>(promise: Promise<T>, ms = 1500): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      setTimeout(
        () => reject(new Error(`Operation timed out after ${ms}ms`)),
        ms
      )
    ),
  ]);
}

// In service functions:
export async function fetchWithResilience<T>(
  networkFn: () => Promise<T>,
  fallbackValue: T
): Promise<T> {
  try {
    return await withTimeout(networkFn(), 1500);
  } catch (error) {
    // Log internal diagnostics safely without exposing customer PII
    console.warn('[Service Fallback Activated]:', error instanceof Error ? error.message : 'Network error');
    return fallbackValue;
  }
}
```

---

## 3. Safe Retry vs. Non-Idempotent Operations

| Operation Type | Safe to Retry? | Retry Policy | Constraints |
| :--- | :--- | :--- | :--- |
| **Catalog Reads (`getDocs`)** | **YES** | Exponential backoff (1s, 2s, 4s) | Max 3 attempts; fall back to local dataset |
| **Search Queries** | **YES** | Immediate on query change | Debounced input (350ms) |
| **Customer Login** | **YES** | Manual retry by user | Clear error messaging; no automated spam |
| **Order Creation** | **NO** | NEVER blindly retry | Requires idempotency key (`orderId`); check database first |
| **Payment Capture** | **NO** | NEVER blindly retry | Check Razorpay payment status via server API first |
| **Refund Execution** | **NO** | NEVER blindly retry | Query `paymentEvents` ledger before initiating refund |

---

## 4. User-Friendly Error Masking

Never present raw error codes or exception traces to customers:

| Internal / Auth Error | User-Facing Display Message | Recovery Action |
| :--- | :--- | :--- |
| `invalid_credentials` / invalid login | "Invalid email address or password. Please verify your credentials and try again." | Re-enter credentials or click "Forgot Password" |
| `user_already_exists` / email taken | "An account with this email address already exists." | Direct to Sign In link |
| `PGRST301` / RLS denied | "You do not have permission to view or modify this record." | Verify session or contact support |
| `unavailable` / Network error | "Unable to connect to our atelier servers. Please check your internet connection." | Provide "Try Again" button |
| `PAYMENT_FAILED` | "Payment could not be completed. Your card has not been charged." | Provide "Retry Payment" with alternative payment method |

---

## 5. Prohibited Practices

- ❌ **NO empty catch blocks (`catch {}`)**: Always log or handle errors so issues can be diagnosed.
- ❌ **NO infinite loading loops**: Never leave a component permanently in a loading skeleton state if an error occurs.
- ❌ **NO blind payment retries**: Never loop on failed payment API calls without verifying state on the server.
- ❌ **NO unhandled Promise rejections**: All asynchronous calls must be wrapped in `try/catch` or return explicit error results.
