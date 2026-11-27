---
name: phase-implementation-and-documentation
description: >-
  Governs phase-by-phase execution discipline, page inventory tracking, progress documentation,
  and stop-and-wait review protocols for ATELIER Women. Use when initiating a new project phase,
  updating master-page-inventory.md, recording test results, or summarizing completed milestones.
---

# Phase Implementation & Documentation Standards — ATELIER Women

This skill enforces sequential development discipline, rigorous documentation maintenance, and strict execution boundaries. Features are built **one page or phase at a time**, fully validated against quality gates, and documented in living trackers before requesting user review.

---

## 1. Sequential Phase Roadmap

Development follows a strict, dependency-ordered phase sequence:

```text
Phase Roadmap
├── Phase A: Project Discovery & Inventory (COMPLETE ✅)
├── Phase B: Shared UI Foundations (COMPLETE ✅)
├── Phase C: Customer Authentication & Account Management (COMPLETE ✅)
├── Phase D: Product Catalog & Discovery Pages (COMPLETE ✅)
├── Phase E: Cart & Wishlist (UP NEXT 🔄)
├── Phase F: Checkout & Payment (PENDING ⏳)
├── Phase G: Order & Post-Purchase Tracking (PENDING ⏳)
├── Phase H: Policy & Editorial Information Pages (PENDING ⏳)
├── Phase I: Admin Portal & Backoffice Operations (PENDING ⏳)
└── Phase J: Production Readiness, Audits & Deploy (PENDING ⏳)
```

- **Dependency Law**: Never start a phase whose predecessor dependencies are not verified. For example, do not build Checkout (Phase F) before Cart state (Phase E) is fully functional.

---

## 2. Living Documentation Single Sources of Truth

All progress must be documented in the two persistent tracking files:

1. [docs/implementation/master-page-inventory.md](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/docs/implementation/master-page-inventory.md):
   - Catalogs every single route (all 61 planned routes across storefront and admin).
   - Records current status (`✅ Verified`, `🟡 Scaffolded`, `🔴 Not Built`).
   - Details route file locations, architecture notes, and security visibility.
2. [docs/implementation/implementation-progress.md](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/docs/implementation/implementation-progress.md):
   - High-level milestone dashboard.
   - Granular completion checklists per phase.
   - Build Quality Gates Log recording exact dates, exit codes, and test metrics.

---

## 3. Phase Completion Protocol

When completing any phase or page:

1. **Verify Quality Gates**: Run `pnpm run lint` (0 errors), `pnpm run typecheck` (0 errors), and `pnpm run build` (exit 0).
2. **Execute Automated Browser Testing**: Run the automated CDP test script verifying all 9 viewports, capture screenshots, and generate `test-results.json`.
3. **Update Living Trackers**:
   - Update route status in `master-page-inventory.md`.
   - Update checklist items and Build Quality Gates table in `implementation-progress.md`.
4. **Author Comprehensive Artifact Report**: Create a detailed milestone report in the artifact directory (`phase-X-report.md`) embedding screenshots and architecture diagrams.
5. **Stop and Wait**: Present the summary to the user and **halt execution**. Never proceed to the next phase without explicit user approval.

---

## 4. Prohibited Practices

- ❌ **NO multi-phase premature generation**: Never randomly generate multiple pages from future phases simultaneously.
- ❌ **NO claiming completion without test execution**: Status integrity is paramount; never mark a route `✅ Verified` without actual browser and terminal test proof.
- ❌ **NO silent documentation drift**: Code modifications must always be mirrored in documentation updates during the same turn.
- ❌ **NO git operations**: The user manages Git exclusively. Never attempt `git commit`, `git push`, or `git branch`.
