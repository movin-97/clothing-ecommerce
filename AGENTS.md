# AGENTS.md — Permanent Engineering Standards: ATELIER Women

> **Project**: ATELIER Women — Enterprise Own-Brand Luxury E-Commerce Platform  
> **Repository Scope**: Single Next.js Application with Supabase Cloud Backend & Razorpay Payments  
> **Audience**: AI Agents, Autonomous Systems, and Software Engineers  
> **Instruction Precedence**: The rules in this document are persistent, mandatory, and non-negotiable.

---

## 1. Project Identity & Business Purpose

- **Brand**: **ATELIER Women** (an exclusive, single-brand women's luxury fashion house).
- **Domain Scope**: Exclusively women's apparel (Dresses & Gowns, Kurtas & Ethnic Sets, Tops & Shirts, Trousers & Skirts, and Seasonal Lookbook Collections).
- **Target Audience**: Discerning luxury shoppers seeking artisan craftsmanship (Chanderi silks, mulberry silks, fine linens, tailored wools), minimalist sophistication, and an uncompromised digital shopping experience.
- **Strict Single-Brand Focus**: Built exclusively for our own brand and website. No multi-tenant vendor marketplaces, no menswear, and no generic third-party retail channels.

---

## 2. Technology Stack & Runtime Environment

- **Framework**: Next.js 16.4.5 (App Router, React Server Components by default, Turbopack/Webpack).
- **UI Library**: React 19.3.1 (Strict Mode).
- **Styling**: Tailwind CSS v4.0.9 (CSS-first design tokens via `@theme` in `src/app/globals.css`).
- **Language**: TypeScript 5.7.3 (`strict: true`, `noImplicitAny: true`, exact optional properties).
- **Backend**: Supabase Cloud (Supabase Auth, PostgreSQL 15+, Supabase Storage, Supabase Edge Functions, Native Row Level Security).
- **Payments**: Razorpay (Server-side order creation via Edge Functions, HMAC-SHA256 signature verification, and webhooks).
- **Package Manager**: `pnpm` (lockfile committed; no npm/yarn).

---

## 3. Mandatory Architecture Restrictions (Zero-Tolerance)

All development must preserve the established Clean Architecture boundaries:

- **Single Application Model**: Storefront and Admin Console live within this single Next.js project.
- **Supabase is the ONLY Backend Platform**:
  - Authorized client-side CRUD uses Supabase Browser Client strictly bounded by Row Level Security (RLS) and Storage policies.
  - Trusted, privileged operations use Supabase Edge Functions or Server/Admin Client with Service Role Key.
- **Razorpay is the ONLY Payment Gateway**: Integrated exclusively via server-side verification.
- **Manual Fulfillment & Shipping**: Shipping and delivery are recorded manually by staff in `/admin/orders/[id]/ship`. Automated courier APIs and shipping aggregators are excluded from scope.
- **STRICTLY PROHIBITED**:
  - ❌ NestJS, Express, or standalone Node.js API backends.
  - ❌ Next.js API Routes (`pages/api/*`) or App Router Route Handlers (`app/api/*/route.ts`).
  - ❌ Next.js Server Actions for ordinary database CRUD.
  - ❌ GraphQL backends or Apollo servers.
  - ❌ Microservices or multi-repository setups.
  - ❌ Third-party marketplace integrations (Amazon, Flipkart, Meesho).
  - ❌ Courier API integrations or third-party logistics aggregators.
  - ❌ Unapproved state management or styling libraries.

---

## 4. Single Sources of Truth & Documentation Index

Before changing any feature, agents must consult the authoritative documentation:

| Domain | Authoritative Reference File |
| :--- | :--- |
| **Complete Route Inventory** | [docs/implementation/master-page-inventory.md](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/docs/implementation/master-page-inventory.md) |
| **Implementation Tracker** | [docs/implementation/implementation-progress.md](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/docs/implementation/implementation-progress.md) |
| **System Architecture** | [docs/architecture/system-architecture.md](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/docs/architecture/system-architecture.md) |
| **Supabase Architecture Target** | [docs/architecture/supabase-target-architecture.md](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/docs/architecture/supabase-target-architecture.md) |
| **Architectural Decisions (ADR)**| [docs/architecture/architecture-decisions.md](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/docs/architecture/architecture-decisions.md) |
| **Database Schema & Migrations** | [supabase/migrations/](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/supabase/migrations/) |
| **Row Level Security Matrix**   | [docs/security/supabase-rls-security-matrix.md](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/docs/security/supabase-rls-security-matrix.md) |
| **Storage Architecture**        | [docs/infrastructure/supabase-storage-architecture.md](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/docs/infrastructure/supabase-storage-architecture.md) |
| **Primary Navigation Structure** | [src/config/navigation.ts](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/config/navigation.ts) |
| **Design Tokens & Theme** | [src/app/globals.css](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/app/globals.css) |
| **Shared UI Component Specs** | [docs/implementation/shared-ui-foundation.md](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/docs/implementation/shared-ui-foundation.md) |
| **Payment Gateway Integration**| [docs/integrations/payment-gateway.md](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/docs/integrations/payment-gateway.md) |
| **Auth & RBAC Specification** | [docs/security/authentication-and-authorization.md](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/docs/security/authentication-and-authorization.md) |

---

## 5. Design System Preservation & Visual Standards

- **Approved Color Palette**: Warm Ivory (`#FBFBF9`), Soft Sand (`#F4F1EA`), Deep Charcoal (`#141413`), Warm Taupe (`#9E8975`), Warm Border (`#E8E5DF`).
- **Typography Pairings**: Cormorant Garamond (`font-serif`) for editorial titles; Plus Jakarta Sans (`font-sans`) for controls, body, and labels.
- **Shared Primitives First**: Always import buttons, inputs, select dropdowns, modals, and toasts from `@/components/shared`.
- **Preserve Approved Layouts**: Never alter the approved Homepage or Header without explicit instruction.
- **Aspect Ratios**: Editorial portrait `3:4` or `4:5` for garment photography; `21:9` for campaign hero banners.

---

## 6. Coding & TypeScript Conventions

- **Strict Mode**: Zero `any` types. Use `unknown`, generics, or discriminated unions.
- **Branded Types**: Use nominal branded types from `src/types/index.ts` for sensitive IDs (`ProductId`, `SKU`, `OrderId`, `CustomerId`, `PaymentId`).
- **Feature Slicing**: Colocate feature-specific UI, hooks, and services under `src/features/<feature-name>/`. Export public contracts via `src/features/<feature-name>/index.ts`.
- **Dynamic Route Params**: In Next.js 16 App Router, unwrap dynamic route parameters with `await params`.
- **Client Directives**: Place `'use client'` strictly at leaf interactive components; leave page wrappers as Server Components (`RSC`).

---

## 7. Supabase Architecture & Security Restrictions

- **Physical Package & Client Isolation**:
  - `src/lib/supabase/client.ts` is safe for browser bundles; bound strictly by PostgreSQL Row Level Security (RLS) and Storage policies.
  - `src/lib/supabase/server.ts` handles cookie-based SSR sessions for React Server Components.
  - `src/lib/supabase/admin.ts` uses `SUPABASE_SERVICE_ROLE_KEY` and is strictly guarded with `import 'server-only'` to prevent leaking secrets.
- **Admin Authorization Enforcement**: Because the Supabase Service Role Key completely bypasses RLS, all privileged server operations and Edge Functions must programmatically verify caller claims (`isStaff: true`, `role: StaffRole`) using `assertStaffAuthorization()`.
- **Default-Deny RLS Policies**: Every PostgreSQL table enforces `ENABLE ROW LEVEL SECURITY;` with default-deny. Never weaken policies to fix a client bug.
- **No In-Memory Query Filtering**: Push filtering down to PostgreSQL queries using indexed columns. Composite queries must be backed by optimal B-tree or GIN indexes in migrations.
- **Keyset Pagination**: High-volume tables (`products`, `orders`, `audit_logs`) must use keyset pagination or `.range()` rather than unbounded reads.

---

## 8. E-Commerce Domain & Payment Restrictions

- **Sole Operating Currency**: Indian Rupees (INR, ₹).
- **GST Fashion Compliance**: 5% GST for garments ≤ ₹1,000; 12% GST for garments > ₹1,000.
- **Zero Client-Side Payments**: The browser never creates Razorpay orders or captures funds.
- **Cryptographic Verification**: All Razorpay signatures verified on the server using HMAC-SHA256 constant-time comparison (`crypto.timingSafeEqual`).
- **Idempotent Webhooks**: All payment events logged to `paymentEvents/{id}` before triggering state changes.
- **Stock Depletion State Machine**: `AVAILABLE` -> `RESERVED` (10m TTL) -> `COMMITTED` (Paid) -> `DISPATCHED` -> `DELIVERED`.

---

## 9. SEO & Core Web Vitals Standards

- **SSR/SSG**: Catalog routes use Server Components for instant HTML rendering.
- **Metadata**: Public pages export `metadata` or `generateMetadata()`.
- **Structured Data**: Product PDPs render valid Schema.org `Product`, `Offer`, and `BreadcrumbList` JSON-LD.
- **Indexation Guard**: Private routes (`/login`, `/register`, `/account/*`, `/checkout/*`, `/admin/*`, `/search`) enforce `robots: { index: false, follow: false }`.
- **Performance Targets**: LCP < 2.0s, INP < 100ms, CLS < 0.05. Always use `next/image` with explicit aspect ratios and `sizes`.

---

## 10. Accessibility Standards (WCAG 2.2 AA)

- Semantic HTML (`<main>`, `<nav>`, `<article>`, `<button>`, `<a>`).
- Full keyboard navigation (`Tab`, `Enter`, `Space`, `Escape`).
- Visible focus rings (`focus-visible:ring-2 focus-visible:ring-[#141413]`).
- Minimum 4.5:1 text contrast for body text; 3:1 for large text and UI borders.
- Dialogs and mobile drawers trap focus, lock background scroll, and close on `Escape`.
- Touch targets meet minimum `44x44px`.

---

## 11. Testing & Quality Assurance Protocol

Before marking any task as complete, the agent must execute and satisfy:

1. `pnpm run lint` → **Exit code 0** (0 errors, 0 warnings).
2. `pnpm run typecheck` → **Exit code 0** (0 errors).
3. `pnpm run build` → **Exit code 0** (All routes compiled statically/dynamically).
4. Automated browser testing via Chrome DevTools Protocol across **all 9 viewports** (320px, 375px, 390px, 430px, 768px, 1024px, 1280px, 1440px, 1920px) with screenshots saved to the artifact directory.
5. **Truth in Testing**: Never report tests as passed unless actually executed in the terminal.

---

## 12. Git Restrictions (User-Managed Version Control)

The user manages Git exclusively. Agents must **NEVER**:
- ❌ Run `git init`.
- ❌ Run `git commit`, `git add`, or `git push`.
- ❌ Change remotes or branch configurations.
- ❌ Switch branches or checkout commits.
- ❌ Perform reset, revert, or stash operations.

---

## 13. Automatic Skill Selection & Discovery

The repository provides 20 specialized project skills in `.agents/skills/<skill-name>/SKILL.md`. For any user instruction, the agent must automatically discover and activate the relevant skills:

```text
Project Skills Inventory (.agents/skills/)
├── ui-development                         → UI standards, visual hierarchy, micro-interactions
├── design-system-management               → Token single source of truth, shared primitives
├── responsive-design                      → 9-viewport protocol, touch targets, layout adaptation
├── customer-experience-and-user-journey   → Frictionless shopping, transparent pricing, 24 journey stages
├── component-state-and-feedback-management→ Loading, empty, error, success, disabled, out-of-stock
├── forms-validation-and-interaction       → Indian formats (PIN, Phone), validation lifecycles
├── supabase-development                   → SDK isolation (Browser vs Server vs Admin), Auth, RLS, Storage
├── supabase-database-and-query-opt        → 14-table relational schema, indexing, keyset pagination, contention
├── ecommerce-domain-and-business-logic    → Product models, SKU generation, GST taxes, stock states
├── cart-checkout-and-payment-experience   → Bag state, Supabase Edge Functions, Razorpay HMAC, webhooks
├── order-inventory-shipping-and-returns   → Fulfillment queue, manual courier AWB, 7-day returns
├── admin-dashboard-and-operations         → Staff RBAC, audit logging, product editor, stock adjust
├── seo-optimization                       → Next.js metadata, Schema.org JSON-LD, robots noindex
├── performance-optimization               → Core Web Vitals, RSC boundary, next/image optimization
├── accessibility-and-inclusive-design     → WCAG 2.2 AA, focus trap, keyboard operability, contrast
├── testing-and-quality-assurance          → Pre-completion quality gates, CDP automated suites
├── security-review                        → Threat modeling, open redirect defense, secret isolation
├── code-review-and-refactoring            → Severity-tiered audits, architectural compliance
├── phase-implementation-and-documentation → Sequential phase roadmap, living documentation trackers
└── error-handling-and-reliability         → Resilience patterns, timeouts, fallbacks, user error masking
```

### Skill Combinations by Task Example:

- **"Implement the Product Listing page"**: `ui-development` + `responsive-design` + `ecommerce-domain-and-business-logic` + `supabase-database-and-query-optimization` + `seo-optimization` + `testing-and-quality-assurance`.
- **"Build the shopping cart"**: `customer-experience-and-user-journey` + `cart-checkout-and-payment-experience` + `component-state-and-feedback-management` + `ecommerce-domain-and-business-logic` + `testing-and-quality-assurance`.
- **"Integrate Razorpay payments"**: `cart-checkout-and-payment-experience` + `supabase-development` + `security-review` + `error-handling-and-reliability` + `testing-and-quality-assurance`.
- **"Create Admin Product Management"**: `admin-dashboard-and-operations` + `forms-validation-and-interaction` + `supabase-database-and-query-optimization` + `security-review` + `testing-and-quality-assurance`.
- **"Improve SEO"**: `seo-optimization` + `performance-optimization` + `testing-and-quality-assurance`.
- **"Optimize performance"**: `performance-optimization` + `supabase-database-and-query-optimization` + `testing-and-quality-assurance`.

---

## 14. Sequential Implementation Rule (One Step at a Time)

- **One Page or Phase at a Time**: Never implement multiple phases or unrelated pages simultaneously.
- **Stop and Wait**: After completing the requested scope, updating living documentation, and executing quality gates, **halt execution and wait for user review** before proceeding to subsequent work.

<!-- BEGIN:nextjs-agent-rules -->


## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
