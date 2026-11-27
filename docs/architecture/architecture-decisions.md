# Architecture Decision Records (ADRs)

> **Document Type**: Living Architecture Log  
> **Status**: Accepted & In Effect (Single-Brand Canonical Architecture)  
> **See Also**: [System Architecture](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/docs/architecture/system-architecture.md) | [Dependency Matrix](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/docs/architecture/dependency-matrix.md)  

---

## ADR-0001: Monorepo Architecture with pnpm Workspaces & Turborepo

### Context
The platform requires an enterprise web storefront, an operational admin portal, a future mobile client, and a serverless backend. Duplicating domain models, pricing algorithms, Zod validation schemas, and UI components across separate repositories leads to schema drift and duplicated maintenance.

### Decision
Adopt a unified monorepo managed with **pnpm workspaces** and **Turborepo**:
- Applications reside in `apps/` (`storefront`, `admin`, `mobile`).
- Shared libraries reside in `packages/` (`types`, `schemas`, `ui`, `business-logic`, `validation`, `firebase`, `api-client`, `config`, `constants`, `utilities`).
- Serverless backend functions reside in `functions/`.

---

## ADR-0002 (UPDATED): Next.js 16.4 App Router, React 19.3 & Async Request APIs

### Context
In Next.js 16.4, dynamic request parameters (`params`, `searchParams`), cookies, and headers are fully asynchronous Promises. Concurrently, React 19.3 provides native Actions, document metadata, and streaming optimizations.

### Decision
Modernize frontend applications to **Next.js 16.4.5** with **React 19.3.1**:
- In all Page and Layout components, `params` and `searchParams` MUST be awaited (`const { slug } = await params;`).
- Use React 19.3 native `<title>` and `<meta>` tags in Server Components alongside Next.js `generateMetadata`.
- Turbopack is adopted as the standard development bundler.

---

## ADR-0003: Dedicated Cloud Firestore Database for Own-Brand Architecture

### Context
The platform is built exclusively for our own fashion e-commerce brand and website. Introducing complex multi-tenant SaaS billing, multi-organization routing, or dynamic tenant isolation introduces unnecessary schema overhead and query friction for our own-brand business.

### Decision
Implement a **Dedicated Cloud Firestore Database** structured for our own brand's commerce:
- Collections are cleanly partitioned by business domain (`products`, `inventory`, `orders`, `customers`, `coupons`).
- Security rules enforce strict boundaries: public unauthenticated read for published catalog items, customer-isolated data access, and staff role-based access.
- Eliminates multi-tenant SaaS complexity while maintaining enterprise-grade domain boundaries.

---

## ADR-0004: Server-Side Authoritative Commerce & Zero-Trust Client Model

### Context
Client-side manipulation of product pricing, discount amounts, tax splits, or order statuses poses a critical financial security risk.

### Decision
Enforce a **Zero-Trust Client Architecture**:
- All cart pricing, GST tax splits (CGST/SGST/IGST), coupon validations, inventory reservations, order creations, and payment captures MUST execute exclusively on the backend within Cloud Functions v2.
- The browser frontend acts purely as an optimistic display layer.

---

## ADR-0005 (UPDATED): Configurable Reservation TTL & Distributed Reservation Documents

### Context
1. A static 15-minute reservation TTL causes inventory lockup during high-velocity promotional drops (where stock sells out in 3 minutes).
2. Firestore Native Mode limits writes on a single document to ~1 write/sec. During a flash drop, hundreds of customers attempting to reserve the same SKU document simultaneously causes massive write contention and transaction rollbacks.

### Decision
1. **Configurable TTL**: Reservation duration is dynamic:
   - Standard Catalog Checkout: 15 minutes.
   - Flash Drop / Limited Drop Events: 5 minutes (configured in `brandSettings.promotionalTtlMinutes`).
2. **Distributed Reservation Documents**: During high-velocity drops, reservations are NOT written directly to the shared inventory document. Instead, each checkout session creates an isolated document in `inventoryReservations/{reservationId}`. A background task aggregates confirmed reservations, eliminating single-document write contention.

---

## ADR-0006 (UPDATED): Dual Razorpay Verification with Deterministic Late-Capture Resolution

### Context
If a customer authorizes payment at minute 14:55, and the bank capture completes at minute 15:02 (after the 15-minute TTL task has expired the order and released stock), the customer is charged for an order marked `CANCELLED`, and the inventory may have been sold to another buyer.

### Decision
Implement an explicit **Late-Capture Recovery State Machine**:
When Razorpay's `payment.captured` webhook arrives for an order in `CANCELLED` status:
1. The webhook handler checks if the SKU's physical stock is still available.
2. If available: The system automatically re-reserves the stock, transitions the order status to `CONFIRMED`, and logs a `LATE_CAPTURE_RESOLVED` event.
3. If unavailable (stock sold out): The system immediately transitions the order status to `PAYMENT_RECEIVED_OUT_OF_STOCK`, executes a 100% refund via Razorpay Refunds API, captures the bank ARN, and notifies the customer.

---

## ADR-0007 (UPDATED): Tailwind CSS 4.3.3 CSS-First Design Token Architecture

### Context
Tailwind CSS v4 replaces JavaScript-based `tailwind.config.ts` with CSS-first configuration using `@theme` and `@utility` directives and the Rust-based Lightning CSS engine.

### Decision
Adopt **Tailwind CSS `v4.3.3`** across all applications and shared UI packages:
- Remove `tailwind.config.ts`.
- Declare all brand design tokens directly in `globals.css` using the `@theme` directive.
- Dynamically inject brand customization variables via CSS custom properties at the root layout.

---

## ADR-0008: State Management: Server State (TanStack Query) + Client State (Zustand)

### Context
E-commerce applications handle two distinct types of state: server-synchronized state (products, customer orders, reviews) and client-only UI state (slide-out cart open/close, mobile nav drawer).

### Decision
- **Server State**: Managed by **TanStack Query v5** (`@tanstack/react-query`).
- **Client State**: Managed by **Zustand v5** with React 19 `useSyncExternalStore`.
- **Forms**: Managed by **React Hook Form** + **Zod** resolvers.

---

## ADR-0009: Admin Manual Shipping & Fulfillment Management Workflow

### Context
In the initial release of our own-brand fashion platform, integrating third-party courier APIs (such as Delhivery or Shiprocket) or managing commercial logistics API subscriptions introduces unnecessary operational dependencies, third-party failure points, and integration overhead before order volumes justify programmatic dispatch.

### Decision
Implement **Admin Manual Shipping & Fulfillment Management** for the initial version:
- Fulfill orders directly through the Admin Dashboard (`apps/admin`).
- Generate and print standard 4x6" thermal packing slips and GST-compliant tax invoices (Section 31 CGST Act) directly from `@fashion-platform/business-logic`.
- Staff physically books parcels with their preferred courier partner (e.g., Delhivery, Blue Dart, DTDC, India Post, Speed Post) and manually records the courier name, tracking/AWB number, and dispatch date in the order management module.
- Shipping states (`ALLOCATED` -> `PACKED` -> `SHIPPED` -> `OUT_FOR_DELIVERY` -> `DELIVERED`) are updated manually by warehouse staff or marked upon customer confirmation.
- Courier aggregator APIs, shipping subscriptions, and external logistics adapters are excluded from the initial release scope. Internal shipping workflows remain fully defined and operational.

---

## ADR-0010: Regional Deployment in Mumbai (asia-south1) with Delhi (asia-south2) Cold Backup

### Context
Backend API latency directly impacts checkout conversion in India. Deploying in `asia-south1` ensures sub-50ms latency across India and complies with DPDP data residency norms.

### Decision
Deploy all backend services using **Firebase Cloud Functions v2** on Cloud Run in **`asia-south1` (Mumbai)**:
- Configured with `concurrency: 80` per instance, drastically minimizing cold starts.
- Disaster recovery managed via automated daily cold backups exported to **`asia-south2` (Delhi)**.

---

## ADR-0011: Strict WCAG 2.2 AA Accessibility & Semantic Component Engineering

### Context
Fashion e-commerce must be accessible to all customers, including those using screen readers or keyboard navigation.

### Decision
Enforce **WCAG 2.2 AA Compliance** across all storefront and admin UI components:
- Mandatory semantic HTML (`<nav>`, `<main>`, `<article>`, `<button>`).
- Full keyboard navigation with visible focus rings (`focus-visible`).
- Color contrast ratio >= 4.5:1 for normal text and 3:1 for large display text.
- Full support for `prefers-reduced-motion` in all Framer Motion micro-interactions.

---

## ADR-0012: Secret Management via Google Cloud Secret Manager

### Context
Committing secrets to version control or baking them into build-time environment variables exposes payment keys and database administrative credentials.

### Decision
Store all production secrets in **Google Cloud Secret Manager**:
- Cloud Functions access secrets at runtime using `runWith({ secrets: [...] })`.
- Local development relies strictly on untracked `.env.local` files using mock/test credentials.

---

## ADR-0013 (NEW): Strict Separation of Firebase Client vs Server-Only Admin SDK

### Context
Importing Firebase Admin SDK into shared packages can cause it to leak into browser bundles, pulling in Node native modules (`crypto`, `net`, `tls`) and crashing client compilation.

### Decision
Enforce physical package isolation via `@fashion-platform/firebase`:
- `@fashion-platform/firebase/client`: Exports Web SDK initializers only. Safe for browser usage.
- `@fashion-platform/firebase/server`: Exports Firebase Admin SDK only. Guarded with `import 'server-only'`, causing an immediate compile-time failure if imported into any Client Component.

---

## ADR-0014: Mandatory Programmatic Server-Side Authorization for Admin Operations

### Context
**The Firebase Admin SDK completely bypasses Firestore Security Rules.** Relying solely on `firestore.rules` for back-office mutations is a critical security vulnerability.

### Decision
Every privileged Cloud Function and Server Action MUST execute explicit programmatic authorization guards before executing any Admin SDK operation:
1. Verify authentication (`context.auth != null`).
2. Verify staff flag (`claims.isStaff === true`).
3. Verify role authorization against required permissions (`claims.permissions.includes(requiredPermission)`).
4. SuperAdmin role possesses global unrestricted administrative access.

---

## ADR-0015: Staff Access Control & Programmatic Server Authorization Guards

### Context
Our own-brand e-commerce platform employs specialized operational staff (Product Managers, Inventory Managers, Order Fulfillment Leads, Customer Support, Finance Leads). Additionally, client-provided parameters or headers can be spoofed.

### Decision
1. **Staff Token Schema**:
   ```typescript
   export interface StaffClaims {
     uid: string;
     email: string;
     isStaff: true;
     role: StaffRole; // 'SuperAdmin' | 'ProductManager' | 'InventoryManager' | 'OrderManager' | 'FinanceManager' | 'MarketingManager' | 'CustomerSupport'
     permissions: Permission[];
   }
   ```
2. **Untrusted Client Invariant**:
   - The backend never authorizes an operation based on client headers or parameters.
   - Staff roles and permissions are validated exclusively against cryptographically verified Firebase Auth Custom Claims.
   - Unauthorized attempts return `403 Forbidden` immediately before any database or business logic execution.
