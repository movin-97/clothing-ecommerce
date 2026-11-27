# Enterprise Own-Brand Fashion E-Commerce Platform

> **Status**: Architecture Specification Baseline (Phase 1.2 Consolidated & Cleaned — Ready for Phase 2 Approval)  
> **Platform Focus**: Exclusive Own-Brand Fashion E-Commerce Platform  
> **Target Market**: India Domestic (Direct-to-Consumer Web & Mobile) with International Multi-Currency Extensibility  
> **Benchmark Experiences**: ZARA, H&M, SNITCH, Myntra, Ajio, The Souled Store  

---

## 1. Executive Summary

This repository contains the enterprise architecture, domain models, security configurations, database schemas, and engineering runbooks for a high-performance fashion e-commerce platform built exclusively for our own brand.

Designed to deliver the seamless, visually captivating shopping experience of global fashion leaders, the platform is engineered to support high-traffic flash sales, dynamic inventory reservation, frictionless UPI/card checkouts, manual shipping fulfillment, and comprehensive back-office operational controls.

### Architectural Hallmarks
- **Clean Architecture & DDD**: Strict layer separation ensuring business logic is 100% decoupled from frameworks, UI, and external database SDKs.
- **Modernized Technology Stack**: Next.js `16.4.5` (App Router & React Server Components), React `19.3.1`, Tailwind CSS `4.3.3` (`@theme` design tokens), Node.js `22.x/24.x`.
- **Zero Overselling Guarantee**: Two-phase distributed inventory reservation tokens (`inventoryReservations`) with dynamic TTL (5 mins for flash sales, 15 mins for standard catalog) that bypass Firestore's 1 write/sec single-document limit.
- **Server-Side Commerce Authority**: 100% of price calculations, tax computations, inventory reservations, order creations, and payment captures run within trusted Firebase Cloud Functions v2.
- **Strict Programmatic RBAC**: Because **Firebase Admin SDK bypasses Firestore Security Rules**, all privileged server endpoints enforce programmatic authorization checks across the 14 operational back-office modules.
- **Tamper-Proof Razorpay Payments**: Constant-time HMAC-SHA256 signature verification, webhook idempotency ledger, and automated late-capture refund recovery.

---

## 2. Technology Stack Overview

| Layer | Technology | Version | Key Capability |
| :--- | :--- | :--- | :--- |
| **Monorepo Engine** | Turborepo + pnpm | Turborepo `^2.4.4`, pnpm `^11.21.0` | Workspace isolation, fast caching, zero duplicate dependencies. |
| **Storefront App** | Next.js (App Router) | `^16.4.5` | React Server Components (RSC), async request APIs, Turbopack. |
| **Admin Dashboard** | Next.js (App Router) | `^16.4.5` | Role-based operational cockpit across 14 operational modules. |
| **Frontend Framework** | React / React DOM | `^19.3.1` | Native Server Actions, `useActionState`, streaming SSR. |
| **Styling & Tokens** | Tailwind CSS | `^4.3.3` | CSS-first design token architecture via `@theme`, Lightning CSS engine. |
| **Client State** | Zustand | `^5.0.3` | Lightweight mini-cart drawer state and local persistence. |
| **Server State / Cache** | TanStack Query | `^5.66.1` | Optimistic UI updates, automated background invalidation. |
| **Database & Auth** | Cloud Firestore & Auth | Firebase `^11.4.0`, Admin `^13.2.0` | Modular Web Client SDK in browser; Server-only Admin SDK. |
| **Compute / Backend** | Cloud Functions v2 | `firebase-functions ^6.3.2` | Concurrency-enabled 2nd gen functions in `asia-south1`. |
| **Payment Gateway** | Razorpay Node SDK | `razorpay ^2.9.5` | Authoritative order creation, HMAC verification, webhook ledger. |
| **Testing Suite** | Vitest + Playwright | Vitest `^3.0.5`, Playwright `^1.50.1` | Planned unit, integration, and cross-browser E2E test suites. |

---

## 3. Monorepo Structure

```text
clothing-ecommerce/
├── apps/
│   ├── storefront/             # Customer-facing fashion e-commerce web application
│   ├── admin/                  # Enterprise back-office operations & analytics dashboard
│   └── mobile/                 # Future native mobile client
├── packages/
│   ├── ui/                     # Accessible UI components (Tailwind CSS v4 primitives)
│   ├── design-system/          # Brand design tokens (CSS variables & @theme scales)
│   ├── types/                  # Pure TypeScript domain interfaces & branded types
│   ├── schemas/                # Shared Zod validation schemas
│   ├── validation/             # Client & server validation utilities
│   ├── firebase/               # Isolated entrypoints: /client (Web SDK) & /server (Admin SDK)
│   ├── api-client/             # Type-safe client for backend endpoints
│   ├── business-logic/         # Pure domain rules: pricing, GST tax, discounts, coupons
│   ├── config/                 # Shared environment schemas and configuration constants
│   ├── constants/              # Global application constants (currencies, statuses, roles)
│   └── utilities/              # Reusable functional helpers (currency, dates, strings)
├── functions/                  # Cloud Functions v2 backend modular services
├── infrastructure/             # Cloud infrastructure, emulator data, security rules
├── docs/                       # Canonical architecture, workflow, and engineering documentation
├── GEMINI.md                   # Persistent project engineering rules (20 non-negotiable rules)
├── ARCHITECTURE.md             # High-level architecture blueprint and ADR summary
├── CHANGELOG.md                # Project version changelog across phases
├── firebase.json               # Firebase services and emulator configuration
├── firestore.rules             # Default-deny Firestore security rules
├── firestore.indexes.json      # Composite query index definitions
├── storage.rules               # MIME-validated Cloud Storage security rules
├── pnpm-workspace.yaml         # Workspace package definitions
├── turbo.json                  # Turborepo task pipeline configuration
└── package.json                # Root package configuration and scripts
```

---

## 4. Canonical Documentation Suite

All system documentation is organized into canonical, maintainable guides in `docs/`:

### Getting Started & Setup
- [Development Setup](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/docs/getting-started/development-setup.md) — Toolchain prerequisites, emulator startup, and Turborepo dev servers.
- [Environment Configuration](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/docs/getting-started/environment-configuration.md) — Secret management, environment tiers, and Zod env validation.

### Architecture & Decisions
- [System Architecture](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/docs/architecture/system-architecture.md) — Clean Architecture, storefront routes, 14 admin modules, and backend inventory.
- [Architecture Decisions (ADRs)](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/docs/architecture/architecture-decisions.md) — 15 authoritative Architectural Decision Records.
- [Dependency Matrix](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/docs/architecture/dependency-matrix.md) — Verified production versions and compatibility matrix.

### Database & Security
- [Firestore Schema, ERD & Indexes](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/docs/database/firestore-schema.md) — Complete 34-collection schema, ERD, and composite indexes.
- [Authentication & Security Architecture](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/docs/security/authentication-and-authorization.md) — Zero-trust model, RBAC matrix, STRIDE threats, and emulator test specs.

### Business Workflows
- [Product Discovery & Customer Purchase](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/docs/workflows/product-workflow.md) — PLP, PDP, size selector, pincode checker, and checkout.
- [Centralized Inventory Consistency](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/docs/workflows/inventory-workflow.md) — Dynamic TTL reservation, zero overselling, and contention mitigation.
- [Order Fulfillment & State Machine](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/docs/workflows/order-workflow.md) — 10-stage lifecycle, Indian GST tax invoices, and manual shipping fulfillment.
- [Payment Architecture & Webhooks](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/docs/workflows/payment-workflow.md) — Razorpay lifecycle, HMAC signatures, and late-capture recovery.
- [Returns, Exchanges & QC Workflow](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/docs/workflows/return-and-refund-workflow.md) — 7-day return policy, reverse pickup, and warehouse QC desk.

### Integrations & Development
- [Payment Gateway Specification](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/docs/integrations/payment-gateway.md) — Razorpay adapter contract and mock adapter for offline CI.
- [Development Roadmap](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/docs/development/development-roadmap.md) — 16-phase milestone plan with strict quality gates.
- [Testing Strategy & Test Matrix](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/docs/development/testing-strategy.md) — Testing pyramid, 17 Playwright E2E journeys, and test specifications.
