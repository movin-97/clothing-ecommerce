# Architectural Blueprint: Enterprise Own-Brand Fashion E-Commerce Platform

> **Architecture Status**: Canonical Architecture Baseline (Phase 1.2 Consolidated)  
> **Target Scope**: Exclusive Own-Brand Fashion E-Commerce Platform  
> **Engineering Principles**: Clean Architecture, Domain-Driven Design (DDD), Zero-Trust Security, Defense-in-Depth, and Zero Overselling  
> **Canonical Documentation Index**: [System Architecture](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/docs/architecture/system-architecture.md) | [Architecture Decisions](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/docs/architecture/architecture-decisions.md) | [Dependency Matrix](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/docs/architecture/dependency-matrix.md)

---

## 1. Architectural Style & Core Paradigms

The platform is designed as a **Modular Monolith** transitioning into event-driven serverless services, adhering strictly to:
1. **Clean Architecture (Hexagonal / Ports & Adapters)**: Pure domain entities and business rules at the core; frameworks, external payment/courier SDKs, and Firestore at the periphery.
2. **Domain-Driven Design (DDD)**: Explicit bounded contexts, ubiquitous language, aggregates, and domain events across Catalog, Inventory, Checkout, Payment, Order Fulfillment, and Returns.
3. **Decoupled Full-Stack Applications**: Independent Next.js 16.4 App Router applications for Customer Storefront (`apps/storefront`) and Back-Office Admin (`apps/admin`), sharing pure domain, schema, and UI libraries (`packages/*`).
4. **Zero-Trust Backend**: 100% of privileged business mutations execute in trusted Cloud Functions v2. Because **Firebase Admin SDK completely bypasses Firestore Security Rules**, every server use case enforces programmatic authorization checks before executing mutations.

```mermaid
graph TD
    subgraph ClientLayer ["Presentation Layer (Edge / Browser)"]
        Storefront["Next.js 16.4 Storefront App<br/>(RSC, Streaming SSR, Turbopack)"]
        AdminApp["Next.js 16.4 Admin Dashboard<br/>(RBAC, 14 Operational Modules)"]
        MobileApp["Mobile App (Future)"]
    end

    subgraph EdgeGateway ["Edge & Security Gateways"]
        CloudflareCDN["Cloudflare / Firebase Hosting CDN"]
        AppCheck["Firebase App Check (reCAPTCHA Enterprise)"]
        WAF["Cloud Armor WAF"]
    end

    subgraph BackendLayer ["Application & Domain Layer (Cloud Functions v2 - asia-south1)"]
        ApiGateway["Modular Cloud Functions Router (Callables / HTTPS)"]
        AuthModule["Auth & RBAC Domain (Programmatic Authorization)"]
        CatalogModule["Catalog & Merchandising Domain"]
        InventoryModule["Inventory & Distributed Reservation Domain"]
        CheckoutModule["Cart & Authoritative Pricing Domain"]
        PaymentModule["Payment & Late-Capture Recovery Domain"]
        OrderModule["Order Fulfillment & Tax Invoicing Domain"]
        ReturnsModule["Returns, Exchanges & QC Inspection Domain"]
    end

    subgraph ExternalIntegrations ["External Third-Party Ecosystem"]
        RazorpayApi["Razorpay Payment Gateway API"]
        SMSGateway["Msg91 / WhatsApp Business API"]
    end

    subgraph DataLayer ["Persistence & Messaging Layer"]
        FirestoreDB[("Cloud Firestore (asia-south1)<br/>(34 Collections + Distributed Reservations)")]
        CloudStorage[("Cloud Storage<br/>(Garment Images, Lookbooks, GST Invoices)")]
        CloudTasks[("Google Cloud Tasks<br/>(Dynamic TTL Stock Expiry, Delayed Task Resiliency)")]
        SecretManager[("Google Cloud Secret Manager<br/>(Runtime secret injection)")]
    end

    Storefront --> CloudflareCDN
    AdminApp --> CloudflareCDN
    MobileApp --> EdgeGateway
    CloudflareCDN --> AppCheck
    AppCheck --> ApiGateway

    ApiGateway --> AuthModule
    ApiGateway --> CatalogModule
    ApiGateway --> InventoryModule
    ApiGateway --> CheckoutModule
    ApiGateway --> PaymentModule
    ApiGateway --> OrderModule
    ApiGateway --> ReturnsModule

    PaymentModule --> RazorpayApi
    OrderModule --> SMSGateway

    BackendLayer --> FirestoreDB
    BackendLayer --> CloudStorage
    BackendLayer --> CloudTasks
    BackendLayer --> SecretManager
```

---

## 2. Distributed Reservation Tokens for Hot Document Contention

To overcome Firestore's physical limitation of **~1 write per second per document** during promotional drops:

```mermaid
graph TD
    subgraph ConcurrentDropCheckouts ["Concurrent Customer Checkouts (Drop Event)"]
        Cust1["Customer 1 Checkout"]
        Cust2["Customer 2 Checkout"]
        CustN["Customer N Checkout"]
    end

    subgraph DistributedReservationTokens ["Distributed Token Collection (Zero Contention)"]
        Res1["inventoryReservations/{order1_sku}"]
        Res2["inventoryReservations/{order2_sku}"]
        ResN["inventoryReservations/{orderN_sku}"]
    end

    subgraph MasterStockRecord ["Master Physical Inventory Document"]
        MasterInventory["inventory/{warehouseId}_{sku}<br/>(Aggregated asynchronously without write locks)"]
    end

    Cust1 -->|Writes isolated token| Res1
    Cust2 -->|Writes isolated token| Res2
    CustN -->|Writes isolated token| ResN

    Res1 -.->|Transactional Aggregation| MasterInventory
    Res2 -.->|Transactional Aggregation| MasterInventory
    ResN -.->|Transactional Aggregation| MasterInventory
```

---

## 3. Interlocking Order, Payment & Inventory State Machines

```mermaid
stateDiagram-v2
    [*] --> OrderPending : Checkout Initiated (Dynamic TTL Reservation: 5m/15m)
    
    OrderPending --> OrderConfirmed : Payment Captured (In Time)
    OrderPending --> OrderCancelled : Dynamic TTL Expired
    
    OrderCancelled --> LateCaptureRecovery : Late Payment Captured (Webhook)
    
    LateCaptureRecovery --> OrderConfirmed : Stock Still Available (Re-reserved)
    LateCaptureRecovery --> PaymentReceivedOutOfStock : Stock Sold Out
    
    PaymentReceivedOutOfStock --> RefundProcessed : Automated 100% Refund Executed
    
    OrderConfirmed --> Allocated : Picklist Generated
    Allocated --> Packed : Barcode Verified & Invoiced
    Packed --> Shipped : AWB Manifest Signed
    Shipped --> Delivered : Customer Delivery Verified
    Shipped --> RTO : Failed Delivery / Rejected
    
    Delivered --> ReturnRequested : Customer Return Request (<= 7 Days)
    ReturnRequested --> QCApproved : Tags Intact, Unworn
    ReturnRequested --> QCRejected : Worn / Stained / Odor
    
    QCApproved --> RefundProcessed : Refund Credited to Source
    
    RefundProcessed --> [*]
    QCRejected --> [*]
    RTO --> [*]
```

---

## 4. Key Architectural Decisions Summary

| ADR ID | Decision Title | Status | Impact |
| :--- | :--- | :--- | :--- |
| **ADR-0001** | Next.js 16 App Router & RSC | Accepted | Server-rendered catalog, streaming SSR, zero unnecessary client JS |
| **ADR-0002** | Tailwind CSS v4 `@theme` Architecture | Accepted | CSS-first design tokens, zero runtime CSS-in-JS overhead |
| **ADR-0003** | Dedicated Cloud Firestore Database | Accepted | Dedicated own-brand architecture; zero multi-tenant overhead |
| **ADR-0004** | Cloud Functions v2 for Commerce | Accepted | Serverless compute, auto-scaling, Secret Manager integration |
| **ADR-0005** | Distributed Inventory Reservation Locking | Accepted | Dynamic TTL (5m/15m), zero overselling, 1 write/sec contention bypass |
| **ADR-0006** | Razorpay Gateway & Webhook Idempotency | Accepted | Constant-time HMAC verification, dedicated idempotency ledger |
| **ADR-0007** | Server-Side Programmatic RBAC Enforcement | Accepted | Custom Claims with staff roles, immune to Admin SDK bypass |
| **ADR-0008** | Client vs Server Admin SDK Isolation | Accepted | Physical package separation; Admin SDK blocked by `import 'server-only'` |
| **ADR-0009** | Admin Manual Shipping & Fulfillment | Accepted | In-app AWB entry, packing slips, invoices; no courier API subscriptions |
| **ADR-0010** | Indian GST Compliance Engine | Accepted | Section 31 tax invoices, HSN classification, 5% and 12% apparel slabs |
| **ADR-0011** | Zod External Boundary Validation | Accepted | All HTTP, webhook, and form payloads validated before domain execution |
| **ADR-0012** | Cursor-Based Firestore Pagination | Accepted | O(1) query complexity, bounded document reads, zero offset scans |
| **ADR-0013** | Late-Capture Payment Handling | Accepted | Automated 100% refund on stock exhaustion; eliminates dispute risk |
| **ADR-0014** | Node.js Engine Verification (22.x/24.x) | Accepted | Guaranteed runtime stability for Next.js 16 and Firebase Admin SDK |
| **ADR-0015** | Truth in Testing Governance | Accepted | Honest distinction between planned specifications and executed tests |

---

## 5. Canonical Architecture Documentation Links

For in-depth domain specifications, please consult the canonical documentation suite:

- **Architecture**:
  - [System Architecture](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/docs/architecture/system-architecture.md)
  - [Architecture Decisions (ADRs)](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/docs/architecture/architecture-decisions.md)
  - [Dependency Matrix](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/docs/architecture/dependency-matrix.md)
- **Database**:
  - [Firestore Schema, ERD & Indexes](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/docs/database/firestore-schema.md)
- **Security**:
  - [Authentication, Authorization & Security Architecture](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/docs/security/authentication-and-authorization.md)
- **Workflows**:
  - [Product Discovery & Customer Purchase Workflow](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/docs/workflows/product-workflow.md)
  - [Centralized Inventory & Reservation Workflow](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/docs/workflows/inventory-workflow.md)
  - [Order Fulfillment & State Machine](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/docs/workflows/order-workflow.md)
  - [Payment Architecture & Webhooks](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/docs/workflows/payment-workflow.md)
  - [Returns, Exchanges & QC Workflow](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/docs/workflows/return-and-refund-workflow.md)
- **Integrations**:
  - [Payment Gateway Specification](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/docs/integrations/payment-gateway.md)
- **Development**:
  - [Development Roadmap](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/docs/development/development-roadmap.md)
  - [Testing Strategy & Test Matrix](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/docs/development/testing-strategy.md)
- **Getting Started**:
  - [Development Setup](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/docs/getting-started/development-setup.md)
  - [Environment Configuration](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/docs/getting-started/environment-configuration.md)
