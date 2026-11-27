# Project Engineering Rules: Enterprise Own-Brand Fashion E-Commerce Platform

This document defines the persistent, non-negotiable architectural principles, engineering standards, and quality boundaries for this repository. All code, PRs, agents, and developers must adhere to these rules.

---

## 1. Strict TypeScript Standards
- **No Implicit Any**: `noImplicitAny: true`, `strict: true`, and `exactOptionalPropertyTypes: true` are enforced across all workspaces.
- **No `any` Types**: The use of `any` is strictly prohibited. Use `unknown`, generic parameters, or discriminated unions. Any exception requires explicit architectural justification and approval.
- **Type Colocation & Sharing**: Shared domain models, DTOs, and value objects must live in `@fashion-platform/types` or `@fashion-platform/schemas`. UI-specific props stay colocated with components.
- **Branded Types**: Sensitive identifiers (e.g., `BrandId`, `SKU`, `OrderId`, `CustomerId`) must use TypeScript branded/nominal types to prevent primitive obsession and accidental ID swapping.

---

## 2. Clean Architecture and Domain Boundaries
- **Layer Separation**: Code must strictly respect Clean Architecture layers:
  1. *Domain*: Pure entities, value objects, domain events, interface definitions (zero external dependencies).
  2. *Application (Use Cases)*: Business workflows, orchestrators, command/query handlers.
  3. *Infrastructure*: Supabase Admin, PostgreSQL repositories, Razorpay SDK, courier APIs, storage adapters.
  4. *Presentation*: Next.js 16 App Router, React Server Components (RSC), Client Components, Zustand stores.
- **Dependency Inversion**: Outer layers depend on inner layers; inner layers NEVER import from outer layers. Domain logic must never import Next.js, React, Supabase SDKs, or Razorpay directly.

---

## 3. Feature-Based Frontend Organization
- **Feature Encapsulation**: Applications (`apps/storefront`, `apps/admin`) organize code into self-contained feature slices under `features/<feature-name>/`:
  - `components/` (feature-specific UI)
  - `hooks/` (feature-specific state/query hooks)
  - `services/` (feature API calls via `@fashion-platform/api-client`)
  - `types/` (feature-local view models)
- **Public API Exports**: Cross-feature imports must use feature index barrels (`features/<feature-name>/index.ts`). Deep imports into another feature's internal directories are prohibited.

---

## 4. Reusable Components & Shared Packages
- **Design System First**: Use primitives from `@fashion-platform/ui` (built on Tailwind CSS v4 design tokens via `@theme`) rather than raw inline styles.
- **No Copy-Pasting**: Shared utilities, validators, mathematical helpers (currency, discounts, taxes), and API clients must reside in shared monorepo packages (`packages/*`).
- **Composition over Inheritance**: React components must favor composition, render props, and compound components over bloated props flags.

---

## 5. Zero Duplicated Business Logic
- **Single Source of Truth**: Pricing algorithms, discount engines, tax calculations (GST), and inventory reservation checks must be defined once in `@fashion-platform/business-logic` and consumed by both server Edge Functions and frontend simulators.
- **Authoritative Calculations**: While the frontend may display optimistic estimates, the backend Supabase Edge Functions are the sole authoritative calculation engine for orders, payments, and refunds.

---

## 6. Zod Validation for All External Inputs
- **Boundary Verification**: All inputs crossing network or process boundaries (HTTP requests, URL params, webhook payloads, CSV imports, localStorage, form submissions) must be parsed through Zod schemas from `@fashion-platform/validation`.
- **Fail Fast**: Invalid payloads must be rejected immediately with structured 400 Bad Request responses before any database or business logic execution.

---

## 7. Secure Supabase Operations & Admin SDK Isolation
- **Physical Package Separation**: The Supabase Client SDK and Server Admin SDK must be strictly isolated. `@/lib/supabase/client` is safe for browser bundles; `@/lib/supabase/admin` imports the service role key and is strictly guarded with `import 'server-only'` to prevent leaking Node-only modules into the browser.
- **Backend Authorization Enforcement**: **Supabase Service Role Key completely bypasses Row Level Security (RLS).** Therefore, every privileged Edge Function and server action MUST programmatically verify caller authentication, staff roles, and specific permissions before executing any database mutation.
- **Default-Deny Security Policies**: All PostgreSQL tables must enforce `ENABLE ROW LEVEL SECURITY;` with default-deny. Read and write grants must be granular and restricted.
- **App Check & Rate Limiting**: Supabase Edge Functions enforce CORS headers, authentication bearer token verification, and payload validation to prevent unauthorized scraping and bot traffic.

---

## 8. Server-Side Payment Processing
- **Zero Client-Side Payments**: The browser must NEVER communicate with Razorpay to create orders, capture funds, or initiate refunds.
- **HMAC Signature Verification**: Every Razorpay callback and webhook must verify the HMAC-SHA256 signature using constant-time comparison before triggering state changes.
- **Idempotent Webhooks**: All payment webhooks must implement idempotency checks against a dedicated `payment_events` table to prevent double-crediting or duplicate status transitions.
- **Deterministic Late Capture**: If payment is captured after reservation expiration, the backend must atomically check stock; if sold out, it must mark `PAYMENT_RECEIVED_OUT_OF_STOCK` and trigger an automated 100% refund immediately.

---

## 9. Role-Based Access Control (RBAC) Enforcement
- **Backend Enforced**: RBAC permissions must be verified programmatically in Edge Functions and server actions using cryptographically verified database records in `public.staff_roles` (`is_staff(auth.uid())`, `role: StaffRole`).
- **UI Visibility is Not Security**: Hiding an admin button or route is purely UX. Every mutation and query endpoint must independently enforce the required permission set.

---

## 10. Dedicated Own-Brand Data Integrity & Untrusted Client Identifiers
- **Dedicated Single-Brand Focus**: The platform is built exclusively for our own fashion e-commerce brand and website. All product, inventory, and order entities belong to our unified commerce business.
- **Untrusted Client Identifiers**: Client-provided parameters, roles, or headers are treated as untrusted hints. In admin operations, staff permissions are derived strictly from cryptographically verified claims. In storefront operations, catalog queries are validated against active, published records.
- **Zero Privilege Leakage**: Staff members can only execute operations explicitly granted by their role permissions. SuperAdmin possesses unrestricted administrative authority.

---

## 11. Supabase PostgreSQL Query, Indexing & Contention Best Practices
- **No In-Memory Filtering**: Queries must push filtering and sorting down to PostgreSQL. All composite queries must have corresponding definitions in migrations.
- **Keyset Pagination**: Large collections (`products`, `orders`, `audit_logs`) must use keyset pagination or `.range()`. Unbounded reads and offset pagination are prohibited.
- **Contention & Hot Document Mitigation**: During flash drops, stock reservations must use atomic SQL decrements (`quantity = quantity - 1, reserved = reserved + 1 WHERE quantity >= 1`) rather than optimistic in-memory reads.
- **No Unsubstantiated Guarantees**: Never claim "zero scan cost" or "guaranteed sub-100ms reads" without measured real-world telemetry and edge CDN qualification.

---

## 12. Accessibility Standards (WCAG 2.2 AA)
- **Semantic Structure**: Use correct semantic HTML elements (`<main>`, `<nav>`, `<article>`, `<section>`, `<button>`, `<a>`).
- **Interactive Elements**: Every interactive control must support full keyboard navigation (`Tab`, `Enter`, `Space`, `Escape`), have distinct focus indicators (`focus-visible`), and have appropriate ARIA attributes (`aria-expanded`, `aria-controls`, `aria-label`).
- **Visual Compliance**: Maintain minimum 4.5:1 contrast ratio for standard text and 3:1 for large text. Respect `prefers-reduced-motion` for all Framer Motion animations.

---

## 13. Responsive Design Standards
- **Mobile-First Approach**: Layouts must be authored mobile-first (320px–767px) and progressively enhanced for tablet (768px–1023px), desktop (1024px–1439px), and large screens (1440px+).
- **CSS-First Design Tokens**: Sizing, typography, and theme palettes must use Tailwind CSS v4 `@theme` design tokens and CSS variables. Hardcoded arbitrary values are prohibited in shared components.

---

## 14. SEO & Core Web Vitals Standards
- **SSR/SSG Prioritization**: Public catalog pages (Home, Category, Product Details, Collections) must use Next.js Server Components with static generation or ISR (`revalidate`).
- **Structured Data**: Product and breadcrumb pages must render valid Schema.org JSON-LD structured data (`Product`, `BreadcrumbList`, `Organization`).
- **Core Web Vitals Targets**: LCP < 2.0s, INP < 150ms, CLS < 0.05. Images must use `next/image` with explicit aspect ratios, modern formats (WebP/AVIF), and priority tags on hero visuals.

---

## 15. Truth in Testing & Testing Strategy
- **Status Integrity**: Distinguish strictly between **Planned Specifications**, **Implemented Code**, and **Executed/Passed Tests**. Never mark testing as complete when authoring design specifications.
- **Unit Testing**: 100% test coverage for critical business logic (pricing, discounts, coupons, taxes, inventory state machines) using Vitest once implemented.
- **Integration Testing**: Supabase local test environment and mock adapters must be used for testing database operations, security policies, and Edge Functions.
- **E2E Testing**: Core customer and admin journeys must be automated using Playwright.

---

## 16. Environment Variable Validation
- **Schema Validation**: Environment variables across Next.js apps and Edge Functions must be strictly validated at startup using `@t3-oss/env-core` or Zod schemas.
- **Build-Time Verification**: Missing or malformed required environment variables must trigger immediate build failures, preventing broken runtime deployments.

---

## 17. Secure Secret Management
- **Zero Secrets in Code**: API keys, Supabase service role keys, Razorpay secrets, and webhook secrets must NEVER be committed to Git.
- **Supabase Vault & Function Secrets**: Production secrets must be stored in Supabase Vault and Edge Function secrets dynamically.
- **Public vs Secret Keys**: Only variables prefixed with `NEXT_PUBLIC_` may be exposed to the browser, containing strictly public identifiers.

---

## 18. Dependency & Version Hygiene
- **No Deprecated Packages**: Avoid unmaintained or deprecated dependencies. Dependencies must be stable production releases (Next.js 16.4.5, React 19.3.1, Tailwind CSS 4.3.3).
- **Exact Lockfile**: Always commit `pnpm-lock.yaml`. Never bypass peer dependency errors with `--force` or `--legacy-peer-deps`.
- **Impact Assessment**: Before introducing any new third-party library, verify bundle size impact, maintenance health, and whether the capability can be implemented natively.

---

## 19. External Service Isolation & Manual Shipping Management
- **Razorpay as Sole Payment Gateway**: Razorpay is the sole planned external payment gateway. All order creation, HMAC signature verification, and refund requests are abstracted behind `@fashion-platform/types` interface adapters.
- **Manual Shipping & Fulfillment**: In the initial version, shipping and delivery are managed manually through the admin dashboard. Third-party courier API integrations, logistics aggregators, and commercial shipping subscriptions are excluded from the initial release scope.
- **Mock Adapters Required**: In local development and automated CI, a `MockRazorpayAdapter` must be available to allow full offline development and testing without live credentials.
- **Own-Brand E-Commerce Focus**: The platform is built exclusively for our own brand and website. Third-party marketplace integrations (Amazon, Flipkart, Meesho) are strictly prohibited.

---

## 20. Living Architecture Documentation
- **Continuous Documentation**: Any change to domain boundaries, database schemas, API contracts, or payment flows must be accompanied by updates to the corresponding documentation in `docs/`.
- **Architectural Decision Records (ADRs)**: Fundamental technical choices must be documented as ADRs in `docs/architecture/architecture-decisions.md`.
