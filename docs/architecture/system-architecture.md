# System Architecture Specification (Own-Brand Direct-to-Consumer)

> **Platform**: Enterprise Fashion E-Commerce Platform (Own Brand)  
> **Architecture Paradigms**: Clean Architecture, Domain-Driven Design (DDD), Serverless Event-Driven Core  
> **Status**: Canonical Architecture Specification  

---

## 1. Architectural Style & Layering

The platform is designed as a **Modular Monolith** with serverless compute, adhering strictly to:
1. **Clean Architecture (Hexagonal / Ports & Adapters)**: Business domain rules remain pure and isolated at the center; databases, payment gateways, and frameworks operate at the periphery.
2. **Domain-Driven Design (DDD)**: Explicit bounded contexts, ubiquitous language, aggregates, and domain events.
3. **Decoupled Monorepo Architecture**: Independent Next.js 16.4 App Router applications for Customer Storefront and Back-Office Admin, sharing pure domain, schema, and design packages.
4. **Zero-Trust Backend**: 100% of privileged business mutations (pricing, stock reservation, payment verification, order status changes) execute in trusted Cloud Functions v2 in `asia-south1` (Mumbai).

```mermaid
graph TD
    subgraph ClientLayer ["Presentation Layer (Edge / Browser)"]
        Storefront["Next.js 16.4 Storefront App<br/>(RSC, Streaming SSR, Turbopack)"]
        AdminApp["Next.js 16.4 Admin Dashboard<br/>(RBAC, Real-time Listeners)"]
    end

    subgraph SecurityGateway ["Security & Ingress Perimeter"]
        CDN["Firebase Hosting & Edge CDN<br/>(Asset Optimization, Edge Caching)"]
        AppCheck["Firebase App Check<br/>(reCAPTCHA Enterprise Attestation)"]
    end

    subgraph BackendLayer ["Application & Domain Layer (Cloud Functions v2 - asia-south1)"]
        ApiRouter["Modular Cloud Functions Router (Callables & REST)"]
        AuthService["Auth & RBAC Domain (Programmatic Authorization)"]
        CatalogService["Catalog & Merchandising Domain"]
        InventoryService["Inventory & Distributed Reservation Domain"]
        CheckoutService["Cart & Authoritative Pricing Domain"]
        PaymentService["Razorpay Payment & Refund Domain"]
        OrderService["Order Fulfillment & Invoicing Domain"]
        ShippingService["Order Shipping & Packing Management Domain"]
    end

    subgraph ExternalServices ["External Service Boundaries"]
        RazorpayApi["Razorpay Payments Engine (Orders & Refunds)"]
        CommsGateway["Msg91 (SMS OTP & WhatsApp Notifications)"]
    end

    subgraph DataLayer ["Persistence & Cloud Infrastructure"]
        FirestoreDB[("Cloud Firestore (asia-south1)<br/>(Brand Documents & Distributed Reservations)")]
        CloudStorage[("Cloud Storage<br/>(High-Res Garment Media & PDF Invoices)")]
        CloudTasks[("Google Cloud Tasks<br/>(Dynamic TTL Stock Expiry & Auto-Release)")]
        SecretManager[("Google Cloud Secret Manager<br/>(API Secrets & Vault)")]
    end

    Storefront --> CDN
    AdminApp --> CDN
    CDN --> AppCheck
    AppCheck --> ApiRouter

    ApiRouter --> AuthService
    ApiRouter --> CatalogService
    ApiRouter --> InventoryService
    ApiRouter --> CheckoutService
    ApiRouter --> PaymentService
    ApiRouter --> OrderService
    ApiRouter --> ShippingService

    PaymentService --> RazorpayApi
    OrderService --> CommsGateway

    BackendLayer --> FirestoreDB
    BackendLayer --> CloudStorage
    BackendLayer --> CloudTasks
    BackendLayer --> SecretManager
```

---

## 2. Monorepo Structure & Package Dependencies

Managed via **pnpm workspaces** (`v11.21.0`) and **Turborepo** (`v2.4.4`):

```mermaid
graph TD
    subgraph Applications ["apps/ (Deployable Applications)"]
        StorefrontApp["apps/storefront<br/>(Customer E-Commerce Web App)"]
        AdminApp["apps/admin<br/>(Back-Office Operations Cockpit)"]
    end

    subgraph ServerlessBackend ["functions/ (Serverless Compute)"]
        FunctionsBackend["functions<br/>(Cloud Functions v2 on Cloud Run)"]
    end

    subgraph SharedPackages ["packages/ (Monorepo Libraries)"]
        PkgTypes["@fashion-platform/types<br/>(Pure Domain Interfaces & Branded Types)"]
        PkgSchemas["@fashion-platform/schemas<br/>(Zod Validation Schemas)"]
        PkgValidation["@fashion-platform/validation<br/>(Input Validators & Phone Verification)"]
        PkgLogic["@fashion-platform/business-logic<br/>(Pricing, Indian GST Tax, Discount Engine)"]
        PkgFirebase["@fashion-platform/firebase<br/>(Isolated /client Web SDK & /server Admin SDK)"]
        PkgApiClient["@fashion-platform/api-client<br/>(Strongly Typed API Client Wrapper)"]
        PkgConfig["@fashion-platform/config<br/>(Validated Environment Schemas)"]
        PkgConstants["@fashion-platform/constants<br/>(Order Statuses, Sizes, States)"]
        PkgUtils["@fashion-platform/utilities<br/>(Formatting, Dates, Math Helpers)"]
        PkgDesignSystem["@fashion-platform/design-system<br/>(Design Tokens, CSS Variables)"]
        PkgUI["@fashion-platform/ui<br/>(Accessible Tailwind UI Primitives)"]
    end

    StorefrontApp --> PkgTypes & PkgSchemas & PkgValidation & PkgLogic & PkgFirebase & PkgApiClient & PkgConfig & PkgConstants & PkgUtils & PkgDesignSystem & PkgUI
    AdminApp --> PkgTypes & PkgSchemas & PkgValidation & PkgFirebase & PkgApiClient & PkgConfig & PkgConstants & PkgUtils & PkgUI
    FunctionsBackend --> PkgTypes & PkgSchemas & PkgValidation & PkgLogic & PkgFirebase & PkgConfig & PkgConstants & PkgUtils

    PkgSchemas --> PkgTypes
    PkgValidation --> PkgSchemas
    PkgLogic --> PkgTypes & PkgConstants
    PkgUI --> PkgDesignSystem
    PkgApiClient --> PkgTypes & PkgSchemas
```

---

## 3. Storefront Complete Route Inventory (48 Routes)

The customer-facing application (`apps/storefront`) provides a comprehensive route structure across all customer journeys:

| Route URL | Page Name | Rendering Strategy | Auth Guard | Key Purpose & Features |
| :--- | :--- | :--- | :--- | :--- |
| **Main Shopping Pages** |
| `/` | Brand Homepage | ISR (`revalidate: 300`) | Public | Hero visual slider, dynamic collection drops, trending apparel carousel. |
| `/shop` | Shop All Hub | ISR (`revalidate: 600`) | Public | Category taxonomy, department directory, best-seller previews. |
| `/products` | Catalog Listing (PLP) | Dynamic SSR / RSC | Public | Faceted search: Size, Color, Fabric, Fit, Price Range, Discount %. |
| `/category/[slug]` | Category PLP | ISR (`revalidate: 300`) | Public | Category metadata, subcategory tabs, filtered product grid. |
| `/category/[slug]/[subslug]`| Subcategory PLP | ISR (`revalidate: 300`) | Public | Subcategory products, size/color filters, price range. |
| `/product/[slug]` | Product Details (PDP) | ISR (`revalidate: 60`) + Dynamic Stock | Public | High-res gallery, optical zoom, size selector, size guide modal, pincode checker. |
| `/collections` | Collections Index | ISR (`revalidate: 3600`) | Public | Curated fashion drops, lookbooks, and seasonal campaigns. |
| `/collections/[slug]` | Collection Lookbook PLP | ISR (`revalidate: 300`) | Public | Drop editorial banner, curated garment grid, lookbook video. |
| `/new-arrivals` | New Arrivals | ISR (`revalidate: 300`) | Public | Newest releases sorted by release timestamp. |
| `/best-sellers` | Best Sellers | ISR (`revalidate: 600`) | Public | Top-performing apparel items over trailing 30 days. |
| `/trending` | Trending Apparel | ISR (`revalidate: 300`) | Public | High-velocity page view and add-to-bag garments. |
| `/featured` | Featured Editorial | ISR (`revalidate: 600`) | Public | Editorial styling guides and featured lookbook curations. |
| `/offers` | Sale & Promotions | Dynamic SSR | Public | Discount-filtered garments (>= 20% off), active coupon showcases. |
| `/search` | Search Results | Dynamic SSR / Client | Public | Full-text query match with live thumbnail previews and facet filters. |
| `/wishlist` | Customer Wishlist | Client / SSR | Optional | Saved garments with real-time stock counters and move-to-bag CTAs. |
| `/recently-viewed` | Browsing History | Client (localStorage) | Public | Cached garment IDs hydrated with live pricing and variant status. |
| **Cart & Checkout Pipeline** |
| `/cart` | Shopping Bag | Client Island / SSR | Public | Cart items, free shipping threshold progress bar, coupon validator. |
| `/checkout` | 3-Step Checkout | Dynamic SSR / Client | Guest or Auth | Address selection, delivery SLA checker, GST tax breakdown, Razorpay launcher. |
| `/order-success` | Order Confirmation | Dynamic SSR | Session Token | Authoritative order summary, Razorpay payment reference, tracking link. |
| `/payment-failed` | Payment Failure Recovery | Dynamic SSR | Session Token | Error diagnostics (card declined / timeout), 1-click retry CTA. |
| `/payment-pending` | Payment Reconciliation | Client Polling | Session Token | Webhook status checker resolving async UPI intent transactions. |
| **Customer Authentication** |
| `/login` | Customer Login | Client Component | Guest Only | Phone OTP login & Email/Password via Firebase Auth. |
| `/register` | Account Registration | Client Component | Guest Only | Name, Email, Phone number verification, DPDP consent. |
| `/forgot-password` | Password Reset Request | Client Component | Guest Only | Dispatches Firebase password reset email. |
| `/reset-password` | Set New Password | Client Component | Guest Only | Action code verification and password update form. |
| `/verify-email` | Email Verification | Client Component | Authenticated | Confirms customer email address verification. |
| **Customer Account Portal** |
| `/account` | Dashboard Overview | Dynamic SSR / Client | Auth Required | Recent orders, default delivery address, profile overview. |
| `/account/profile` | Personal Profile | Client Component | Auth Required | Profile edit form: Name, Phone, Email, Gender, Birthday. |
| `/account/orders` | Order History | Dynamic SSR | Auth Required | Paginated customer orders sorted by date with live status pills. |
| `/account/orders/[id]` | Order Deep Dive | Dynamic SSR | Auth (Owner) | Full order lines, GST tax invoice PDF download, tracking timeline. |
| `/account/wishlist` | Cloud Wishlist | Client Component | Auth Required | Synced customer saved items with size pickers. |
| `/account/addresses` | Address Book | Client Component | Auth Required | Saved shipping & billing addresses, pincode validator. |
| `/account/reviews` | My Reviews & Ratings | Client Component | Auth Required | Submitted reviews and pending review requests for delivered items. |
| `/account/returns` | Return Requests | Dynamic SSR | Auth Required | Self-service return requests with reverse pickup tracking. |
| `/account/exchanges` | Size Exchange Portal | Dynamic SSR | Auth Required | Size exchange requests with replacement SKU reservation. |
| `/account/refunds` | Refund Ledger | Dynamic SSR | Auth Required | Razorpay refund IDs, bank Acquirer Reference Numbers (ARN). |
| `/account/preferences` | Communication Settings| Client Component | Auth Required | WhatsApp, SMS, and Email opt-in toggles (DPDP compliant). |
| **Order Tracking** |
| `/track-order` | Order Lookup Form | Client Component | Public | Fast guest lookup by Order Number + Phone OTP. |
| `/track-order/[id]` | Live Tracking Details | Dynamic SSR | Token Verified | 10-stage delivery progress timeline with courier AWB link. |
| **Brand & Content Pages** |
| `/about` | Brand Story & Craft | SSG (Static) | Public | Brand heritage, ethical manufacturing disclosures. |
| `/contact` | Customer Concierge | SSG (Static) | Public | Support tickets, WhatsApp concierge link, corporate office. |
| `/faq` | Frequently Asked Questions| SSG (Static) | Public | Grouped FAQ accordion (Orders, Sizing, Payments, Returns). |
| `/size-guide` | Comprehensive Fit Guide | SSG (Static) | Public | Sizing tables (Inches & CM), measurement visual diagram. |
| `/blog` | Fashion Editorial Blog | ISR (`revalidate: 3600`) | Public | Fashion trends, styling guides, fabric care tutorials. |
| `/blog/[slug]` | Blog Post Deep Dive | ISR (`revalidate: 3600`) | Public | Full article body, author bio, shoppable product cards. |
| `/style-guide` | Lookbook & Outfits | ISR (`revalidate: 3600`) | Public | Outfit combinations, seasonal palettes, fit matching. |
| **Legal & Mandatory Compliance** |
| `/privacy-policy` | DPDP Privacy Policy | SSG (Static) | Public | Data processing disclosures, right to erasure, cookie terms. |
| `/terms` | Terms of Service | SSG (Static) | Public | Commercial terms, intellectual property, arbitration in India. |
| `/shipping-policy` | Shipping & Delivery Terms| SSG (Static) | Public | Delivery timelines (Metro 2-3 days, Non-metro 4-6 days). |
| `/return-policy` | Return & Exchange Terms | SSG (Static) | Public | 7-day return window, non-returnable hygiene items, QC rules. |
| `/refund-policy` | Refund & Bank Credit SLA | SSG (Static) | Public | 24-48 hour refund processing SLA, bank credit timelines. |
| `/cancellation-policy`| Cancellation Policy | SSG (Static) | Public | Pre-pack cancellation zero penalty, dispatch cancellation terms. |
| `/grievance-redressal`| Legal Grievance Redressal | SSG (Static) | Public | Officer Name, Designation, Email, Phone (Mandatory Indian law). |
| `/help` | Customer Help Center | SSG (Static) | Public | Guided resolution trees, automated support chatbot. |

---

## 4. Admin Dashboard Module Architecture (14 Modules)

The back-office application (`apps/admin`) is organized into **14 operational suites** dedicated exclusively to our own direct-to-consumer business:

1. **Module 1: Executive Dashboard**: Real-time GMV, Net Sales, Order Velocity, Low-Stock Alerts, Recent Orders stream.
2. **Module 2: Product & SKU Matrix Management**: Clothing variation matrix (Sizes x Colors x Fits), Variant pricing, Media uploader, HSN codes, Bulk CSV import/export.
3. **Module 3: Central Inventory & Warehouses**: Multi-warehouse stock tracking, Dynamic TTL reservations, Manual stock adjustments with audit reason codes, Supplier purchase orders.
4. **Module 4: Order Fulfillment & Invoicing**: 10-stage fulfillment state machine, Thermal packing slip generation, GST-compliant tax invoice PDF printing.
5. **Module 5: Customer Management & CRM**: 360-degree customer profile, Lifetime Value (LTV), Delivery address book, RTO risk scoring and COD restrictions.
6. **Module 6: Payment Management & Reconciliation**: Unified transaction ledger, Razorpay settlement reconciliation, Direct refund processing desk, Failed payment diagnostics.
7. **Module 7: Returns, Exchanges & QC Desk**: Return approval pipeline, Warehouse physical QC desk (inspection photos), Size exchange automation.
8. **Module 8: Marketing, Promotions & Coupons**: Percentage and flat discount coupons, Flash sale scheduler, Abandoned cart recovery campaigns.
9. **Module 9: Product Reviews & UGC**: Review moderation queue, Verified Buyer verification, Official brand reply authoring.
10. **Module 10: Website CMS**: Visual homepage layout manager, Promotional banner scheduler (16:9 desktop / 9:16 mobile), Menu navigation builder.
11. **Module 11: Manual Shipping & AWB Management**: Manual courier partner selection, Physical AWB / tracking number entry, Thermal packing slip printing, Dispatch manifest PDF, Delivery milestone status updates.
12. **Module 12: Reports & Analytics**: Monthly GST sales register (GSTR-1 format), FIFO inventory valuation, Net profit margin reporting.
13. **Module 13: Staff Management & RBAC**: Staff user lifecycle, Role assignment, MFA enforcement, Immutable system audit log viewer.
14. **Module 14: Platform & Brand Configuration**: Store identity, GSTIN, PAN, Currency (INR ₹), Notification SMS/WhatsApp templates, Security policies.

---

## 5. Backend Cloud Functions Module Architecture & API Endpoints

The backend (`functions/src/`) is organized around clean domain boundaries:

```text
functions/src/
├── modules/
│   ├── authentication/         # Custom claims, session verification, user profiles
│   ├── products/               # Product catalog, variant matrix generator
│   ├── categories/             # Category & collection taxonomies
│   ├── inventory/              # Dynamic stock reservation & distributed tokens
│   ├── carts/                  # Cart synchronization & coupon validation
│   ├── checkout/               # Authoritative pricing & order creation
│   ├── orders/                 # Order fulfillment state machine & tax invoicing
│   ├── payments/               # Razorpay order generation & signature verification
│   ├── refunds/                # Refund dispatch & bank credit tracking
│   ├── customers/              # Customer CRM & DPDP data erasure
│   ├── shipping/               # Manual AWB assignment, packing slips & dispatch tracking
│   ├── returns/                # Return requests, size exchange & QC inspection
│   ├── reviews/                # Review submission & moderation workflow
│   ├── marketing/              # Coupon engine & flash sale scheduler
│   ├── cms/                    # Dynamic banners & homepage layout CMS
│   ├── notifications/          # SMS (Msg91), WhatsApp & Email dispatch
│   ├── analytics/              # Aggregations, GST reporting & valuation
│   └── administration/         # Staff management & system audit logs
├── integrations/
│   └── razorpay/               # Razorpay API adapter & mock adapter (only external payment gateway)
├── common/                     # Error taxonomy, auth guards, Zod validators, telemetry
├── triggers/                   # Scheduled cron workers & Cloud Tasks handlers
└── index.ts                    # Root export routing
```

### Complete API Endpoint Catalog
- **Authentication**: `auth-setStaffClaims`, `auth-updateProfile`, `auth-deleteAccount`.
- **Catalog**: `catalog-createProduct`, `catalog-updateProduct`, `catalog-publishProduct`, `catalog-archiveProduct`, `catalog-generateVariants`, `catalog-bulkImport`.
- **Cart & Checkout**: `cart-syncCart`, `cart-applyCoupon`, `checkout-initiate`, `checkout-checkPincode`.
- **Payments**: `payment-verifySignature`, `payment-webhookRazorpay`, `payment-createRefund`, `payment-reconcileBatch`.
- **Orders & Logistics**: `orders-cancelOrder`, `orders-updateStatus`, `orders-generateInvoice`, `shipping-createShipment`, `shipping-webhookCourier`.
- **Returns & Exchanges**: `returns-requestReturn`, `returns-approveReturn`, `returns-recordQc`.
- **Inventory**: `inventory-adjustStock`, `inventory-createPO`, `inventory-receiveGRN`.
- **Marketing & CMS**: `marketing-createCoupon`, `cms-updateHomepage`, `reviews-moderate`.

---

## 6. Infrastructure Topology & Cost Classification

The platform is architected for maximum cost efficiency on Google Cloud & Firebase:

```mermaid
graph TD
    subgraph Tier1 ["Tier 1: Mandatory for Launch (~$35 - $130 / month initial)"]
        T1_Auth["Firebase Auth (Phone OTP ₹0.75-₹1.00/auth)"]
        T1_DB["Cloud Firestore (Blaze Pay-as-you-go)"]
        T1_Functions["Cloud Functions v2 (Cloud Run in asia-south1)"]
        T1_Storage["Cloud Storage (Media & Invoices)"]
        T1_Secrets["Google Cloud Secret Manager"]
        T1_Razorpay["Razorpay (2% + GST per successful transaction)"]
    end

    subgraph Tier2 ["Tier 2: Recommended for Production Stability (~$30 - $70 / month)"]
        T2_Tasks["Google Cloud Tasks (Dynamic TTL & Retries)"]
        T2_AppCheck["Firebase App Check (reCAPTCHA Enterprise)"]
        T2_Sentry["Sentry Error Monitoring ($26/mo team plan)"]
        T2_Comms["Msg91 Transactional SMS & WhatsApp"]
    end

    subgraph Tier3 ["Tier 3: Optional Future Enhancements"]
        T3_Search["Algolia / Meilisearch Dedicated Search"]
        T3_WAF["Cloudflare Enterprise WAF & Bot Management"]
        T3_BigQuery["BigQuery Historical Analytics & Looker Studio"]
    end
```
