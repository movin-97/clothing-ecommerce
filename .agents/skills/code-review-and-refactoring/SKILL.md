---
name: code-review-and-refactoring
description: >-
  Audits pull requests, file modifications, and architecture alignment against Clean Architecture,
  strict TypeScript standards, and performance baselines for ATELIER Women. Use when conducting code reviews,
  identifying regressions, refactoring redundant logic, or evaluating architectural compliance.
---

# Code Review & Refactoring Standards — ATELIER Women

This skill governs the systematic evaluation of code changes against established architectural principles, TypeScript rigor, and quality standards. Reviews must be rigorous, objective, and ordered strictly by severity.

---

## 1. Code Review Severity Tiers

When conducting a code review or inspection, group findings into four distinct categories:

1. **BLOCKER (Must Fix Immediately)**:
   - Violations of non-negotiable architecture (e.g., introducing an Express backend or Next.js Route Handler for CRUD).
   - Security vulnerabilities (e.g., client-side payment verification, missing auth claims guard, wildcard security rule).
   - TypeScript or build breakages (`pnpm run typecheck` or `pnpm run build` fails).
2. **MAJOR (Must Fix Before Merge)**:
   - Duplicated business logic (e.g., calculating GST or discounts differently on storefront vs. admin).
   - Performance regressions (e.g., N+1 database queries, unoptimized images, layout shift).
   - Accessibility violations (e.g., missing keyboard controls, unescapable modal, low contrast).
3. **MINOR (Improvement / Best Practice)**:
   - Prop drilling that could be simplified via compound component composition.
   - Missing unit test edge cases.
   - Reusable styling that belongs in `@/components/shared`.
4. **INFORMATIONAL (Suggestion / Note)**:
   - Micro-optimizations that have negligible runtime impact.
   - Documentation clarifications or comment improvements.

---

## 2. Review Checklist

### 2.1 Architectural Compliance
- [ ] Layer separation respected: Domain entities do NOT import Next.js, React, Supabase SDK, or Razorpay directly.
- [ ] Physical separation of Supabase SDKs (`client.ts` vs `server-only` in `admin.ts`).
- [ ] Row Level Security (RLS) policies verified for all table operations.
- [ ] No prohibited technologies introduced (No API routes, no Route Handlers, no NestJS, no Amazon/Flipkart/Meesho sync, no courier APIs).
- [ ] Single source of truth: Business calculations reside in shared utilities.

### 2.2 Strict TypeScript Standards
- [ ] Zero `any` types across all files; `unknown`, generics, or discriminated unions used instead.
- [ ] Branded types used for sensitive identifiers (`ProductId`, `SKU`, `OrderId`, `CustomerId`, `PaymentId`).
- [ ] Component props explicitly defined with descriptive types.
- [ ] Dynamic Next.js route parameters unwrapped with `await params`.

### 2.3 Refactoring Discipline
- [ ] **Preserve Working Code**: Never rewrite a working component merely for aesthetic preference. Refactoring is justified only to fix a bug, eliminate duplicated logic, improve accessibility, or resolve a performance bottleneck.
- [ ] **Isolated Changes**: Do not mix unrelated refactorings with feature implementations.

---

## 3. Prohibited Practices

- ❌ **NO silent regressions**: Never alter an existing component without verifying that its existing consumers continue to render correctly.
- ❌ **NO scope creep**: Do not rewrite unrelated components during a targeted code review.
- ❌ **NO adding unapproved packages**: Always verify whether a requested capability can be natively built before adding a new package to `package.json`.
- ❌ **NO bypassing ESLint or TypeScript**: Suppressions are strictly prohibited.
