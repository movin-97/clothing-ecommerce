# Platform Architecture & Project Changelog

All notable architecture, engineering, and documentation changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/).

---

## [Phase 1.2] - 2026-11-17
### Enterprise Architecture Refinement & Documentation Consolidation
- **Strict Single-Brand E-Commerce Focus**: Refactored the entire platform architecture to operate exclusively for our own single-brand fashion e-commerce website; removed multi-brand tenancy complexity and multi-tenant routing.
- **Complete Elimination of Marketplace Clutter**: Permanently removed all references, adapters, endpoints, and schemas related to Amazon SP-API, Flipkart, and Meesho.
- **Manual Shipping & Delivery Management**: Excluded third-party courier API integrations (`ILogisticsAdapter`, Delhivery, Shiprocket) and external shipping subscriptions from the initial scope; established comprehensive in-app manual shipping workflows (thermal packing slips, GST invoices, manual AWB assignment, dispatch manifests, and delivery tracking).
- **Streamlined Staff RBAC**: Structured staff access around 7 operational roles (`SuperAdmin`, `ProductManager`, `InventoryManager`, `OrderManager`, `FinanceManager`, `MarketingManager`, `CustomerSupport`) governed by programmatic server-side authorization guards.
- **Canonical Documentation Structure**: Consolidated 58 scattered, redundant, and temporary audit Markdown files into exactly 20 clean, high-density, authoritative specifications organized under `docs/`.
- **Database Schema Cleaned**: Removed `marketplaceListings` and `marketplaceOrders` collections from Firestore schema, rules, and indexes. Added `inventoryReservations` for hot document contention mitigation.
- **Admin Modules Consolidated**: Removed Module 11 (Marketplace Management). All remaining 14 operational modules are dedicated to our own direct-to-consumer commerce operations.
- **Roadmap Streamlined**: Removed marketplace ingestion phase; structured development into 16 focused execution phases.

---

## [Phase 1.1] - 2026-11-16
### Architecture Audit & Technology Modernization
- **Modernized Technology Stack**: Upgraded core framework baselines to Next.js `16.4.5`, React `19.3.1`, and Tailwind CSS `4.3.3` (CSS-first `@theme` configuration). Pinned Node.js engine `>=22.0.0 <=24.x`.
- **Firebase Admin SDK Isolation**: Separated `@fashion-platform/firebase` into `/client` and `/server` subpaths, with `/server` protected by `import 'server-only'` to prevent leaking Node-only Admin SDK into client bundles.
- **Mandatory Programmatic Server-Side Authorization**: Addressed the critical rule that Firebase Admin SDK bypasses `firestore.rules` by requiring explicit `assertStaffAuthorization` guards in every Cloud Function use case.
- **Multi-Brand Staff Access**: Updated staff token schema to support `assignedBrandIds: string[]` and `isGlobalSuperAdmin: boolean`. Enforced client brand identifiers as untrusted hints.
- **Dynamic Reservation TTL & Contention Mitigation**: Converted static 15-minute reservation TTL into a configurable parameter (5 mins for flash drops, 15 mins for standard orders). Specified distributed reservation documents (`inventoryReservations`) to overcome Firestore's 1 write/sec hot document limit.
- **Late-Capture Recovery Workflow**: Established deterministic out-of-stock auto-refund workflow for payments captured after order cancellation.
- **Truth in Testing**: Reclassified all Phase 1 test coverage and test execution claims as **Planned Specifications**.

---

## [Phase 1.0] - 2026-11-16
### Initial Architecture Blueprint & Domain Modeling
- Established initial Clean Architecture, Domain-Driven Design (DDD), and pnpm workspace monorepo layout.
- Authored initial Firestore database schemas, composite indexes, and default-deny security rules.
- Defined Razorpay payment integration, order fulfillment state machine, and basic inventory reservation workflow.
