# ATELIER Women — Permanent Agent Skills Inventory

> **Platform**: ATELIER Women — Enterprise Own-Brand Luxury Fashion E-Commerce  
> **Status**: Production Reference Catalog  
> **Skills Directory**: `.agents/skills/`  
> **Backend Architecture**: Supabase Cloud (PostgreSQL 15+, Auth, Storage, Edge Functions, RLS)

---

## 1. Complete Skills Catalog (20 Specialized Domains)

```text
Project Skills Inventory (.agents/skills/)
├── ui-development                              → Editorial luxury UI standards, typography, visual hierarchy
├── design-system-management                    → Token single source of truth, shared primitives (@/components/shared)
├── responsive-design                           → 9-viewport protocol, touch targets, multi-device layout adaptation
├── customer-experience-and-user-journey        → 24 journey stages, friction elimination, transparent Indian pricing
├── component-state-and-feedback-management     → Lifecycle feedback (Loading, Empty, Error, Success, Out-of-Stock)
├── forms-validation-and-interaction            → Indian data formats (PIN code, phone), accessible validation lifecycles
├── supabase-development                        → SDK physical isolation (Browser vs Server vs Admin), Auth, RLS, Storage
├── supabase-database-and-query-optimization    → 14-table relational schema, B-tree/GIN indexing, keyset pagination
├── ecommerce-domain-and-business-logic         → Luxury models, SKU generation, dual-tier GST (5%/12%), branded types
├── cart-checkout-and-payment-experience        → Shopping bag state, Supabase Edge Functions, Razorpay HMAC, webhooks
├── order-inventory-shipping-and-returns        → Fulfillment queue, manual courier AWB recording, 7-day return flow
├── admin-dashboard-and-operations              → Internal RBAC, audit logging, product editor, stock adjustment
├── seo-optimization                            → Next.js metadata, Schema.org JSON-LD, robots noindex defenses
├── performance-optimization                    → Core Web Vitals (LCP, INP, CLS), RSC efficiency, next/image CDN
├── accessibility-and-inclusive-design          → WCAG 2.2 AA, focus trap, full keyboard operability, 4.5:1 contrast
├── testing-and-quality-assurance               → Pre-completion quality gates, CDP automated multi-viewport testing
├── security-review                             → Threat modeling, open redirect defense, service role key isolation
├── code-review-and-refactoring                 → Clean Architecture audit, severity-tiered checklists, zero technical debt
├── phase-implementation-and-documentation      → Sequential roadmap, living documentation trackers, stop-and-wait
└── error-handling-and-reliability              → Multi-tier resilience, timeout guards, safe user error masking
```

---

## 2. Automated Trigger Scenarios

| User Intent / Prompt | Primary Skills Activated | Supporting Verification Skills |
| :--- | :--- | :--- |
| *"Implement the Product Listing page"* | `ui-development` + `responsive-design` + `ecommerce-domain-and-business-logic` | `supabase-database-and-query-optimization` + `seo-optimization` + `testing-and-quality-assurance` |
| *"Build the shopping cart & wishlist"* | `customer-experience-and-user-journey` + `cart-checkout-and-payment-experience` | `component-state-and-feedback-management` + `supabase-development` + `testing-and-quality-assurance` |
| *"Integrate Razorpay payments"* | `cart-checkout-and-payment-experience` + `supabase-development` | `security-review` + `error-handling-and-reliability` + `testing-and-quality-assurance` |
| *"Create Admin Product Management"* | `admin-dashboard-and-operations` + `forms-validation-and-interaction` | `supabase-database-and-query-optimization` + `security-review` + `testing-and-quality-assurance` |
| *"Optimize database queries"* | `supabase-database-and-query-optimization` + `performance-optimization` | `testing-and-quality-assurance` + `code-review-and-refactoring` |
| *"Conduct security audit"* | `security-review` + `supabase-development` | `cart-checkout-and-payment-experience` + `code-review-and-refactoring` |
| *"Improve SEO & Web Vitals"* | `seo-optimization` + `performance-optimization` | `ui-development` + `testing-and-quality-assurance` |
