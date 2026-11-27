# 08 — Prioritized Issues and Remediation Plan

> **Audit Document**: 08 of 09  
> **Target**: Consolidated Defect Log & Sequenced Remediation Roadmap  
> **Severity Tiers**:  
> - **CRITICAL (P0)**: Security vulnerabilities, silent data loss, active 404 routes.  
> - **HIGH (P1)**: Broken operational workflows, stock desynchronization, race conditions.  
> - **MEDIUM (P2)**: Missing operational edit pages, settings desynchronization.  
> - **LOW (P3)**: Ergonomic friction, mobile data table horizontal scrolling, aesthetic polish.

---

## 1. Consolidated Defect & Vulnerability Log

### 🔴 Critical Severity Issues (P0)

| Issue ID | Domain | Defect Description | Impact | Target Remediation |
| :---: | :--- | :--- | :--- | :--- |
| **SEC-01** | **Database / RLS** | `public.audit_logs` lacks an `INSERT` policy in RLS. | All operational audit log insertions fail silently; zero audit records saved. | Add PostgreSQL RLS `INSERT` policy for `public.is_staff()`. |
| **SEC-02** | **Database / RLS** | `is_staff()`, `has_role()`, `is_super_admin()` do not check `is_active = TRUE`. | Deactivated staff retain direct PostgreSQL API query/mutation capabilities. | Update SQL functions in migration to evaluate `AND is_active = TRUE`. |
| **ROU-01** | **App Router** | Sidebar links `/admin/supplier-invoices`, `/admin/supplier-payments`, `/admin/vendor-returns` yield 404. | Admin staff encounter dead ends on 3 core procurement operations. | Create App Router page directories and link service queries. |
| **AUT-01** | **Operations / Auth** | Zero initial SuperAdmin seed or CLI provisioning mechanism. | System cannot be accessed on fresh deployment without manual SQL injection. | Add idempotent SQL seed migration or Supabase CLI provisioning script. |

---

### 🟠 High Severity Issues (P1)

| Issue ID | Domain | Defect Description | Impact | Target Remediation |
| :---: | :--- | :--- | :--- | :--- |
| **WKF-01** | **Returns & Stock** | Completing a return does not restock `inventory.available_stock` or log `RETURN_RESTOCK`. | Physical vault inventory diverges from digital catalog count. | Add atomic inventory restock and stock movement insert in return completion. |
| **WKF-02** | **Finance / Refunds**| Approving a refund does not invoke Razorpay refund API or an Edge Function. | Customer receives status update but money is not reversed to their bank. | Implement `process-razorpay-refund` Edge Function or server adapter. |
| **WKF-03** | **Procurement / QC** | `createAdminGoodsReceipt` restocks inventory via multiple client-side HTTP calls without a transaction. | Network drops during multi-item intake leave inventory in an inconsistent state. | Encapsulate GRN creation and inventory updates in a single PostgreSQL RPC. |
| **INT-01** | **Marketing / Cart** | Storefront `CartContext` has zero coupon redemption logic and never queries `public.coupons`. | Marketing coupons created in admin cannot be applied by customers. | Connect `public.coupons` validation to storefront cart & checkout services. |
| **INT-02** | **Marketing / CMS** | Storefront `HeroSection.tsx` uses hardcoded Unsplash image; ignores `public.banners`. | Storefront banners created in admin are never displayed to visitors. | Query `public.banners` in `HeroSection.tsx` Server Component. |

---

### 🟡 Medium Severity Issues (P2)

| Issue ID | Domain | Defect Description | Impact | Target Remediation |
| :---: | :--- | :--- | :--- | :--- |
| **ROU-02** | **Operations** | Missing dedicated edit routes for `/coupons/[id]/edit`, `/campaigns/[id]/edit`, `/banners/[id]/edit`. | Staff cannot edit discount amounts or validity dates after initial creation. | Create dedicated App Router edit pages. |
| **ROU-03** | **Operations** | Missing `/admin/procurement/purchase-orders/[poId]/edit` for draft POs. | Staff cannot modify line items on draft purchase orders before issuance. | Create dedicated draft PO editor page. |
| **TAX-01** | **GST Compliance** | Statutory invoice generator hardcodes `INV-` prefix, ignoring `store_settings.tax.invoicePrefix`. | Sequential Rule 46 invoice numbering is broken if custom prefix configured. | Wire `generateInvoiceData()` to read configured invoice prefix. |
| **STO-01** | **Storage** | Missing dedicated storage bucket for vendor invoices (`supplier-invoices`). | Staff cannot upload PDF supplier bills to a secure, private bucket. | Add `supplier-invoices` private bucket in migration. |

---

### 🟢 Low Severity Issues (P3)

| Issue ID | Domain | Defect Description | Impact | Target Remediation |
| :---: | :--- | :--- | :--- | :--- |
| **UI-01** | **Responsive Design** | 6-8 column tables on narrow mobile screens (320px–375px) require horizontal scroll. | Minor UX friction on mobile phones. | Add mobile stacked-card view toggle for table rows. |
| **UI-02** | **Realtime** | Admin dashboard root `/admin` does not subscribe to Supabase Realtime order events. | Admin must refresh page to see new incoming orders. | Add `postgres_changes` subscription on dashboard root. |

---

## 2. Sequenced Remediation Roadmap

The identified defects must be resolved in 5 ordered phases to maintain data integrity and platform security:

```mermaid
flowchart TD
    P1["Phase 1: Security & RLS Hardening (P0)<br/>• Fix audit_logs RLS INSERT<br/>• Fix is_active check in SQL functions<br/>• Seed initial SuperAdmin"] --> P2["Phase 2: Missing Procurement Routes (P0)<br/>• Build /admin/supplier-invoices<br/>• Build /admin/supplier-payments<br/>• Build /admin/vendor-returns"]
    P2 --> P3["Phase 3: Inventory Restock & Financial Reversals (P1)<br/>• Wire return completion to inventory restock<br/>• Wrap GRN intake in atomic PostgreSQL RPC<br/>• Wire Razorpay refund Edge Function"]
    P3 --> P4["Phase 4: Storefront Integrations (P1)<br/>• Connect coupons to CartContext<br/>• Connect banners to HeroSection"]
    P4 --> P5["Phase 5: Operational Edit Pages & Polish (P2/P3)<br/>• Build edit routes for coupons/campaigns/banners<br/>• Wire custom invoice prefix<br/>• Add mobile stacked card views"]
```

### Phase 1: Security & Database Hardening (Immediate)
1. **Migration 7 (`20261118000007_security_and_rls_hardening.sql`)**:
   - Add `CREATE POLICY "audit_logs_insert_staff" ON public.audit_logs FOR INSERT WITH CHECK (public.is_staff());`.
   - Update `public.is_staff()`, `public.has_role()`, and `public.is_super_admin()` to include `AND is_active = TRUE`.
   - Add idempotent seed to ensure at least one `SuperAdmin` account is initialized.

### Phase 2: Missing Procurement Routes (Eliminate 404s)
1. Build `src/app/admin/supplier-invoices/page.tsx` and service methods in `admin-procurement-service.ts`.
2. Build `src/app/admin/supplier-payments/page.tsx`.
3. Build `src/app/admin/vendor-returns/page.tsx`.

### Phase 3: Restocking & Financial Reversals
1. Update `updateAdminReturnStatus` in `admin-return-service.ts` to execute `available_stock = available_stock + $qty` and insert `RETURN_RESTOCK` movement on `COMPLETED`.
2. Implement PostgreSQL function `record_goods_receipt_atomic()` to wrap GRN creation and inventory updates in a single database transaction.
3. Wire Razorpay refund execution via Supabase Edge Function.

### Phase 4: Storefront Business Logic Connections
1. Add `applyCouponCode(code)` in `CartContext.tsx` to validate against `public.coupons` and calculate discounts.
2. Update `HeroSection.tsx` to fetch active banners from `public.banners` with SSR fallback.

### Phase 5: Operational Edit Pages & UX Polish
1. Create dedicated edit routes for promotional entities (`/coupons/[id]/edit`, `/campaigns/[id]/edit`, `/banners/[id]/edit`).
2. Connect `store_settings.tax.invoicePrefix` to invoice generator.
