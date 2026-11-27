# Agent Skills & Engineering Standards Setup Report

> **Project**: ATELIER Women — Enterprise Own-Brand Luxury E-Commerce Platform  
> **Subsystem**: Antigravity Workspace Skills & Project Engineering Standards  
> **Status**: Completed & Structurally Validated ✅  
> **Date**: November 17, 2026  
> **Reference File**: [docs/implementation/agent-skills-setup-report.md](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/docs/implementation/agent-skills-setup-report.md)

---

## 1. Repository Audit Summary

A rigorous audit of the workspace was conducted before defining standards or creating skill files:

- **Directory Structure**: Single Next.js 16.4.5 application with root `package.json`, App Router route groups `src/app/(store)` and `src/app/admin`, and feature-sliced domain modules in `src/features/`.
- **Installed Stack**: Next.js 16.4.5, React 19.3.1, Tailwind CSS 4.0.9, TypeScript 5.7.3, Firebase Client SDK (`11.4.0`), Firebase Admin SDK (`13.2.0`), Lucide React icons (`0.475.0`), and Zod (`3.24.2`).
- **Zero Third-Party Clutter**: No bloated UI component libraries (no MUI, Chakra, or Shadcn); no standalone Express or NestJS servers; no microservices.
- **Design Tokens**: Centralized in [src/app/globals.css](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/app/globals.css) via `@theme` directives with a warm neutral palette (Ivory `#FBFBF9`, Sand `#F4F1EA`, Charcoal `#141413`, Taupe `#9E8975`, Border `#E8E5DF`).
- **Brand Consistency**: Exclusively women's luxury apparel (ATELIER Women). The 4-item primary navigation (New Arrivals, Dresses, Kurtas & Sets, Collections) in [src/config/navigation.ts](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/config/navigation.ts) is the persistent single source of truth.

---

## 2. Existing Architecture Findings

- **Physical Package Separation**: Verified in [src/lib/firebase/client.ts](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/lib/firebase/client.ts) (browser safe) and [src/lib/firebase/admin/app.ts](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/lib/firebase/admin/app.ts) (guarded with `import 'server-only'`).
- **Security Rules**: Production-grade `firestore.rules` (266 lines) and `storage.rules` (75 lines) enforce strict default-deny (`allow read, write: if false;`).
- **Razorpay Integration**: Server-only configuration in `src/lib/razorpay/config.ts`.
- **Branded Types**: Core identifiers (`ProductId`, `SKU`, `OrderId`, `CustomerId`, `PaymentId`) are nominally branded in `src/types/index.ts`.
- **Fulfillment Model**: Strictly manual fulfillment via `/admin/orders/[id]/ship`. No third-party courier APIs or logistics aggregators exist.

---

## 3. Existing Skills and Rules Findings

- Prior to this task, `.agents/skills/` did not exist in the repository.
- Root [GEMINI.md](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/GEMINI.md) existed and specified 20 core engineering rules.
- To establish native Google Antigravity discovery and eliminate prompt fatigue, a dedicated root [AGENTS.md](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/AGENTS.md) and 20 workspace skills under `.agents/skills/` were constructed.

---

## 4. Files Created

1. **`AGENTS.md`** — Master permanent project instruction file at the repository root.
2. **`.agents/skills/ui-development/SKILL.md`**
3. **`.agents/skills/design-system-management/SKILL.md`**
4. **`.agents/skills/responsive-design/SKILL.md`**
5. **`.agents/skills/customer-experience-and-user-journey/SKILL.md`**
6. **`.agents/skills/component-state-and-feedback-management/SKILL.md`**
7. **`.agents/skills/forms-validation-and-interaction/SKILL.md`**
8. **`.agents/skills/firebase-development/SKILL.md`**
9. **`.agents/skills/firestore-data-model-and-query-optimization/SKILL.md`**
10. **`.agents/skills/ecommerce-domain-and-business-logic/SKILL.md`**
11. **`.agents/skills/cart-checkout-and-payment-experience/SKILL.md`**
12. **`.agents/skills/order-inventory-shipping-and-returns/SKILL.md`**
13. **`.agents/skills/admin-dashboard-and-operations/SKILL.md`**
14. **`.agents/skills/seo-optimization/SKILL.md`**
15. **`.agents/skills/performance-optimization/SKILL.md`**
16. **`.agents/skills/accessibility-and-inclusive-design/SKILL.md`**
17. **`.agents/skills/testing-and-quality-assurance/SKILL.md`**
18. **`.agents/skills/security-review/SKILL.md`**
19. **`.agents/skills/code-review-and-refactoring/SKILL.md`**
20. **`.agents/skills/phase-implementation-and-documentation/SKILL.md`**
21. **`.agents/skills/error-handling-and-reliability/SKILL.md`**
22. **`docs/implementation/agent-skills-setup-report.md`** (This report)

---

## 5. Files Modified

- No existing application source files, components, routes, or configurations were modified during this setup task. All working code has been preserved.

---

## 6. All 20 Skills & Core Responsibilities

```text
.agents/skills/
├── 01. ui-development
│   └── Editorial luxury aesthetic, Cormorant Garamond / Plus Jakarta Sans pairing, neutral palette, real micro-interactions.
├── 02. design-system-management
│   └── Single source of truth in globals.css, Tailwind v4 @theme tokens, shared primitive governance.
├── 03. responsive-design
│   └── 9-viewport validation protocol (320px–1920px), zero horizontal overflow, mobile-first breakpoints, touch targets.
├── 04. customer-experience-and-user-journey
│   └── 24 connected shopping journey stages, friction-free conversion, transparent pricing, state retention.
├── 05. component-state-and-feedback-management
│   └── Complete state matrix (Loading, Empty, Error, Success, Disabled, Sold Out), toasts, dialogs, zero frozen UI.
├── 06. forms-validation-and-interaction
│   └── Indian data standards (10-digit mobile, 6-digit PIN, 28 States/8 UTs), onBlur/onChange lifecycles, accessible labels.
├── 07. firebase-development
│   └── SDK physical separation (client vs server-only admin), auth custom claims, default-deny rules, listener hygiene.
├── 08. firestore-data-model-and-query-optimization
│   └── Schema adherence, composite indexing, cursor pagination, write contention mitigation (distributed reservations).
├── 09. ecommerce-domain-and-business-logic
│   └── Branded types, SKU generation, fashion apparel GST tax tiers (5%/12%), stock reservation state machine.
├── 10. cart-checkout-and-payment-experience
│   └── Server-only Razorpay order creation, HMAC-SHA256 signature verification, webhook idempotency, late-capture handling.
├── 11. order-inventory-shipping-and-returns
│   └── Order lifecycle state machine, manual courier AWB recording, 7-day return inspection protocol.
├── 12. admin-dashboard-and-operations
│   └── Staff RBAC claims verification, audit logging in auditLogs/, product CRUD, stock adjustment dialogs.
├── 13. seo-optimization
│   └── Dynamic generateMetadata(), Schema.org Product/Offer JSON-LD, semantic headings, robots noindex on private pages.
├── 14. performance-optimization
│   └── Core Web Vitals (LCP < 2.0s, INP < 100ms, CLS < 0.05), RSC by default, next/image optimization, font swap.
├── 15. accessibility-and-inclusive-design
│   └── WCAG 2.2 Level AA compliance, keyboard trap/focus restoration in modals, 4.5:1 text contrast, screen reader ARIA.
├── 16. testing-and-quality-assurance
│   └── Truth-in-testing, pre-completion quality gates (lint, typecheck, build), automated 9-viewport CDP test execution.
├── 17. security-review
│   └── Severity-tiered threat modeling, open-redirect prevention, secret isolation, backend authorization enforcement.
├── 18. code-review-and-refactoring
│   └── Architectural compliance checks, zero `any` types, dead code elimination, regression prevention.
├── 19. phase-implementation-and-documentation
│   └── Sequential phase execution roadmap, master-page-inventory.md and implementation-progress.md tracking, stop-and-wait protocol.
└── 20. error-handling-and-reliability
    └── Multi-tier fault isolation, withTimeout() data fetching guards, graceful local fallbacks, friendly error masking.
```

---

## 7. Permanent Project Restrictions

Every agent working on this repository must enforce these non-negotiable boundaries:
1. **Single Next.js App**: Storefront and Admin Console reside in one application.
2. **Firebase is the Sole Backend**: Client SDK for authorized reads/writes; Admin SDK in Cloud Functions for privileged mutations.
3. **Razorpay is the Sole Payment Gateway**: Zero client-side order creation or verification.
4. **Manual Shipping Only**: Staff records courier partner and AWB tracking manually in `/admin/orders/[id]/ship`.
5. **Strictly Prohibited**:
   - NestJS, Express, or standalone Node.js backends.
   - Next.js API Routes or App Router Route Handlers.
   - Next.js Server Actions for ordinary CRUD.
   - Third-party marketplace integrations (Amazon, Flipkart, Meesho).
   - Courier API integrations or third-party logistics aggregators.
   - Multi-brand or multi-tenant database restructuring.
   - Any Git commands (user manages Git exclusively).

---

## 8. Skill Selection Simulation (15 Tasks)

The following simulations demonstrate how future agents must select and combine skills when presented with concise user prompts:

```text
Task 1: "Implement Product Listing page"
├── Selected Skills: ui-development, responsive-design, ecommerce-domain-and-business-logic,
│                    firestore-data-model-and-query-optimization, seo-optimization, testing-and-quality-assurance
├── Documentation: docs/implementation/master-page-inventory.md, docs/database/firestore-schema.md
├── Implementation Checks: Server Component SSR wrapper; multi-attribute filters; 2-4 col responsive grid; mobile drawer.
└── Expected Validation: Lint/typecheck/build exit 0; CDP test across 9 viewports; verify product count > 0.

Task 2: "Build the Product Details page"
├── Selected Skills: ui-development, responsive-design, ecommerce-domain-and-business-logic,
│                    component-state-and-feedback-management, seo-optimization, testing-and-quality-assurance
├── Documentation: docs/implementation/master-page-inventory.md, docs/database/firestore-schema.md
├── Implementation Checks: Split 2-col desktop layout; zoom gallery; size selector with validation; Schema.org JSON-LD.
└── Expected Validation: Lint/typecheck/build exit 0; CDP test: size validation alert, size selection, add to bag toast.

Task 3: "Integrate Firebase Authentication"
├── Selected Skills: firebase-development, security-review, forms-validation-and-interaction,
│                    component-state-and-feedback-management, testing-and-quality-assurance
├── Documentation: docs/security/authentication-and-authorization.md, firestore.rules
├── Implementation Checks: AuthContext with onAuthStateChanged; users/{uid} sync; open-redirect defense; robots noindex.
└── Expected Validation: Lint/typecheck/build exit 0; verify login validation errors and protected route redirection.

Task 4: "Implement the shopping cart"
├── Selected Skills: customer-experience-and-user-journey, cart-checkout-and-payment-experience,
│                    component-state-and-feedback-management, ecommerce-domain-and-business-logic, testing-and-quality-assurance
├── Documentation: docs/implementation/master-page-inventory.md, src/features/cart/
├── Implementation Checks: CartStore state; slide-out CartDrawer; item quantity adjustment; stock ceiling; item removal.
└── Expected Validation: Cart badge count matches store; subtotal recalculates; empty cart displays return CTA.

Task 5: "Build the checkout experience"
├── Selected Skills: customer-experience-and-user-journey, forms-validation-and-interaction,
│                    cart-checkout-and-payment-experience, security-review, testing-and-quality-assurance
├── Documentation: docs/implementation/master-page-inventory.md, docs/integrations/payment-gateway.md
├── Implementation Checks: 2-step checkout (Address -> Review & Pay); 6-digit PIN validation; zero client-side prices.
└── Expected Validation: Validates required delivery inputs; displays itemized GST; blocks checkout if stock sold out.

Task 6: "Integrate Razorpay payment verification"
├── Selected Skills: cart-checkout-and-payment-experience, firebase-development,
│                    security-review, error-handling-and-reliability, testing-and-quality-assurance
├── Documentation: docs/integrations/payment-gateway.md, docs/workflows/payment-workflow.md
├── Implementation Checks: Server-side HMAC-SHA256 signature verification; crypto.timingSafeEqual; webhook idempotency ledger.
└── Expected Validation: Valid signature confirms order; invalid signature flags tampered alert; order updates atomically.

Task 7: "Create Admin Product Management"
├── Selected Skills: admin-dashboard-and-operations, forms-validation-and-interaction,
│                    firestore-data-model-and-query-optimization, security-review, testing-and-quality-assurance
├── Documentation: docs/security/authentication-and-authorization.md, docs/database/firestore-schema.md
├── Implementation Checks: assertStaffAuthorization check; product editor form; image uploads to Storage; audit logging.
└── Expected Validation: Unauthorized staff blocked; product persists to Firestore; audit log entry recorded.

Task 8: "Implement Order Tracking"
├── Selected Skills: order-inventory-shipping-and-returns, customer-experience-and-user-journey,
│                    responsive-design, testing-and-quality-assurance
├── Documentation: docs/workflows/order-workflow.md, src/types/index.ts
├── Implementation Checks: Public lookup via Order ID + phone; authenticated lookup via /account/orders/[id]; stepped timeline.
└── Expected Validation: Shows current status (Dispatched, AWB, Courier name); timeline reflects actual timestamps.

Task 9: "Improve website SEO"
├── Selected Skills: seo-optimization, performance-optimization, testing-and-quality-assurance
├── Documentation: docs/implementation/master-page-inventory.md, public/robots.txt
├── Implementation Checks: Canonical URLs; unique meta titles; Schema.org JSON-LD; sitemap.ts; robots noindex on private pages.
└── Expected Validation: Valid JSON-LD schema check; meta tags verified in HTML head; sitemap outputs valid XML.

Task 10: "Optimize page performance"
├── Selected Skills: performance-optimization, firestore-data-model-and-query-optimization, testing-and-quality-assurance
├── Documentation: docs/architecture/system-architecture.md
├── Implementation Checks: Audit RSC boundaries; next/image sizes and priority; withTimeout query guards; bundle analysis.
└── Expected Validation: LCP < 2.0s; INP < 100ms; CLS < 0.02; zero redundant Firestore listeners.

Task 11: "Fix responsive UI"
├── Selected Skills: responsive-design, ui-development, accessibility-and-inclusive-design, testing-and-quality-assurance
├── Documentation: src/app/globals.css
├── Implementation Checks: Eliminate horizontal overflow; mobile navigation drawer scroll lock; tap targets >= 44x44px.
└── Expected Validation: Automated CDP evaluation across all 9 viewports (320px–1920px) with screenshots.

Task 12: "Review Firestore Security Rules"
├── Selected Skills: security-review, firebase-development, firestore-data-model-and-query-optimization
├── Documentation: firestore.rules, docs/security/authentication-and-authorization.md
├── Implementation Checks: Verify default-deny; isOwner() on user documents; public read on published products; staff claims check.
└── Expected Validation: Rules audit report with zero open write permissions; test assertions on unauthorized writes.

Task 13: "Improve form validation"
├── Selected Skills: forms-validation-and-interaction, accessibility-and-inclusive-design, testing-and-quality-assurance
├── Documentation: docs/implementation/shared-ui-foundation.md
├── Implementation Checks: 10-digit Indian phone regex; 6-digit Indian PIN regex; aria-invalid; aria-describedby error linking.
└── Expected Validation: Valid inputs pass; invalid inputs highlight error; keyboard focus navigates to first error.

Task 14: "Review accessibility"
├── Selected Skills: accessibility-and-inclusive-design, ui-development, testing-and-quality-assurance
├── Documentation: docs/implementation/shared-ui-foundation.md
├── Implementation Checks: Contrast ratios (4.5:1 body, 3:1 large); keyboard trap in modals; escape dismiss; screen reader labels.
└── Expected Validation: Full keyboard tab traversal passes; modal traps focus; zero missing image alt tags.

Task 15: "Test the complete customer shopping journey"
├── Selected Skills: customer-experience-and-user-journey, testing-and-quality-assurance,
│                    cart-checkout-and-payment-experience, responsive-design
├── Documentation: docs/implementation/master-page-inventory.md, docs/workflows/order-workflow.md
├── Implementation Checks: Automated CDP script executing Discovery -> PDP -> Size Select -> Add to Bag -> Checkout -> Confirmation.
└── Expected Validation: 19 critical journeys pass; order confirms in Firestore; test report JSON generated with timestamps.
```

---

## 9. Validation Results

1. **Filesystem Validation**:
   - `node` script verified that all 20 skill directories contain a valid `SKILL.md` with proper YAML frontmatter (`name` matching directory, non-empty `description`).
   - `AGENTS.md` exists at repository root and links to all single sources of truth.
2. **Architecture Validation**:
   - Confirmed strict adherence: Single Next.js app, Firebase backend, Razorpay payments, manual fulfillment, no API routes/Route Handlers, no microservices, and no git operations.
3. **Quality Gates Execution**:
   - `pnpm run lint` → **Exit code 0** (0 errors, 0 warnings across entire repository).
   - `pnpm run typecheck` → **Exit code 0** (0 TypeScript errors in strict mode).

---

## 10. Conflicting or Missing Requirements Identified

- **Missing `functions/` Directory**: `firebase.json` references a Cloud Functions directory (`"functions": { "source": "functions" }`), but the physical folder does not yet exist. It will be scaffolded during Phase F/J when Cloud Functions are implemented.
- **`public/robots.txt`**: The current file contains only a single comment line (`# Static public assets directory`). A comprehensive robots directive and dynamic `sitemap.ts` should be created during Phase J (Production Readiness).

---

## 11. Antigravity Skill Discovery Status

> [!NOTE]
> **Skill discovery has been structurally validated, but runtime automatic activation has not been independently verified.**
> 
> The 20 skills are placed in standard `.agents/skills/<name>/SKILL.md` locations with valid YAML frontmatter compliant with Antigravity specifications. Their activation descriptions provide clear triggers for autonomous selection.

---

## 12. Recommended Next Step

With the engineering standards, root instructions, and 20 specialized skills established, the repository is prepared for **Phase E — Cart & Wishlist**:
1. Installing **Zustand v5** (`pnpm add zustand`) for client-side state management (`CartStore` with localStorage persistence and `WishlistStore`).
2. Implementing the slide-out **`<CartDrawer />`**, full cart page (`/bag`), and customer wishlist view (`/account/wishlist`).
