---
name: security-review
description: >-
  Audits authentication, authorization, Supabase Row Level Security (RLS), payment verification,
  open redirect defenses, secret isolation, and data exposure vulnerabilities for ATELIER Women.
  Use when reviewing code changes, updating security rules, inspecting auth guards, or handling sensitive data.
---

# Security Review & Vulnerability Assessment — ATELIER Women

This skill enforces defense-in-depth security across the entire application stack. In luxury e-commerce, customer privacy, payment security, and data integrity are existential business requirements.

---

## 1. Vulnerability Classification & Severity Matrix

| Severity | Definition | Examples in this Repository | SLA / Policy |
| :--- | :--- | :--- | :--- |
| **CRITICAL** | Direct unauthorized database mutation, payment tampering, or secret leak | Leaked `SUPABASE_SERVICE_ROLE_KEY`; missing HMAC check on payment; weak RLS policy `USING (true)` | Block release immediately; patch before continuing |
| **HIGH** | Privilege escalation or cross-tenant/cross-user data access | User reading another customer's orders; admin route lacking server-side claims check; public writes on orders | Must be resolved within current sprint/turn |
| **MEDIUM** | Incomplete input sanitization, open redirects, or verbose error leakage | Unvalidated `returnUrl` permitting `//evil.com`; unhandled database error printing raw SQL/database paths | Remediate before final phase sign-off |
| **LOW** | Minor information leakage or missing security headers | Missing `X-Content-Type-Options`; verbose client console debug logging | Address during code hygiene passes |

---

## 2. Core Security Checklists

### 2.1 Authentication & Authorization
- [ ] Passwords managed strictly by Supabase Auth; never stored in plaintext or customer profile tables.
- [ ] Customer profile data is validated on the backend; **authoritative staff permissions come strictly from cryptographically verified records in `public.staff_roles`** (`is_staff(auth.uid())`).
- [ ] All privileged endpoints call `assertStaffAuthorization()` on the server.
- [ ] Customer routes verify `auth.uid() = customer_id`.

### 2.2 Payment Security (Razorpay)
- [ ] Razorpay order creation happens exclusively in trusted Supabase Edge Functions.
- [ ] Every webhook callback verifies the `X-Razorpay-Signature` header using HMAC-SHA256 and constant-time comparison.
- [ ] Webhook handler checks `payment_events` table for idempotency to prevent duplicate fulfillment.
- [ ] Zero storage of card numbers, CVVs, or bank netbanking credentials in application databases.

### 2.3 Secret Management & Admin SDK Guard
- [ ] Zero secrets in code or repository: `.env.local` is gitignored.
- [ ] Production secrets managed via Supabase Edge Function Secrets & Supabase Vault.
- [ ] `src/lib/supabase/admin.ts` imports `'server-only'` to guarantee service role keys never bundle into browser JavaScript.

### 2.4 Open Redirect Defense
- [ ] Any `returnUrl` or redirect parameter accepted from URL query strings must be validated before navigation:
  - Must start with `/` (relative URL).
  - Must NOT start with `//` (protocol-relative external attack).
  - Must NOT contain `:` (e.g., `javascript:` or `https:` external links).

---

## 3. Security Audit Workflow

```mermaid
flowchart TD
    A["1. Inspect Route / Endpoint"] --> B{"Is it Privileged?"}
    B -- Yes --> C["Verify Server-Side Auth Guard & Staff Claims"]
    B -- No --> D{"Does it Access Customer Data?"}
    D -- Yes --> E["Verify Row Level Security (RLS) & Customer Ownership"]
    D -- No --> F["Verify Public Catalog Granularity & No Index on Sensitive Pages"]
    C & E & F --> G["Inspect Input Boundaries (Zod Validation)"]
    G --> H["Check Secrets, Error Masking & Audit Logging"]
```

---

## 4. Prohibited Practices

- ❌ **NO client-side authorization bypass**: Never assume that hiding a UI component prevents unauthorized database access.
- ❌ **NO plain-text secrets in git**: Never commit `.env`, service account JSON, or API secrets.
- ❌ **NO wildcard security rules**: Never write `allow read, write: if true;` or `allow write: if request.auth != null;` on administrative collections.
- ❌ **NO sensitive data logging**: Never log passwords, tokens, full card details, or customer mobile numbers to standard output.
