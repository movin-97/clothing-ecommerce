---
name: admin-dashboard-e2e-testing
description: >-
  Executes a rigorous, browser-based end-to-end (E2E) testing workflow across all 88 ATELIER Women Admin Dashboard routes.
  Governs automated and interactive browser verification: staff authentication, comprehensive discovery, safe CRUD testing,
  data integrity preservation, responsive multi-viewport testing (320px–1920px), and standardized audit reporting.
---

# Admin Dashboard E2E Testing Protocol — ATELIER Women

This skill governs the systematic, browser-driven end-to-end (E2E) functional and responsive testing of the entire **ATELIER Women Admin Dashboard** (`/admin`). It enforces strict truth-in-testing, non-destructive test data isolation, and comprehensive verification across all 88 administrative pages.

---

## 1. Objective & Scope

The administrative console is built within a single Next.js 16.4.6 App Router application powered by Supabase Cloud (`oiagnrfirvhvvjzlnvbo.supabase.co`).

The E2E testing workflow covers:
- **88 Total Admin Routes**: Overview, Catalog, Inventory, Procurement, Sales Operations, Customers, Financial Settlements, Marketing & CMS, Returns & Exchanges, Reports & Analytics, and Settings & Staff.
- **67 Supported Mutation Operations**: 33 Create, 13 Update, and 21 Delete/Archive operations.
- **9 Standard Viewports**: 320px, 375px, 390px, 430px, 768px, 1024px, 1280px, 1440px, and 1920px.

---

## 2. Browser Automation Architecture & Prerequisites

### 2.1 Execution Modes
Testing is executed using real browser automation:
1. **Google Chrome DevTools Protocol (CDP)**: Direct browser automation controlling `chrome.exe` via headless or interactive remote debugging.
2. **Antigravity Browser Agent / Subagent**: Automated driving of Chrome DevTools for UI actions, form inputs, button clicks, and DOM inspection.
3. **Automated Verification Harness**: Node.js test runner executing authenticated browser sessions against the local Next.js server (`http://localhost:3000`).

### 2.2 Server Lifecycle
Before initiating browser testing, the local production build or development server must be reachable at `http://localhost:3000`:
```powershell
# In production test mode (recommended for performance and exact SSR/RSC behavior):
pnpm run build
pnpm run start
```

---

## 3. Staff Authentication & Session Management

### 3.1 Account Verification
Staff authentication is strictly enforced via Supabase Auth (`/admin/login`) and validated by backend RBAC (`public.staff_roles`):
- **Designated Account**: Confirm the provisioned SuperAdmin email before running (e.g., `movin@gmail.com` / `dev.movin@gmail.com`).
- **Authorization Axiom**: The authenticated user must possess an active record in `public.staff_roles` with `role: SuperAdmin` and granular administrative permissions.

### 3.2 Security & Credential Hygiene
- **Zero Credential Exposure**: Passwords must **NEVER** be hardcoded, logged to stdout/stderr, written to markdown files, included in screenshots, or committed to source code.
- **Runtime Retrieval**: Retrieve passwords from secure environment variables (`ADMIN_E2E_PASSWORD` / `SUPERADMIN_INITIAL_PASSWORD`) or request secure runtime interactive entry.
- **Authentication Failure Circuit Breaker**: If `/admin/login` returns an authentication or authorization failure (e.g., `Invalid login credentials` or `Access Denied`), capture the exact error message, screenshot the failure state, and **immediately halt all authentication-dependent tests**.

---

## 4. Admin Route Discovery Protocol

The test runner discovers all accessible routes by referencing the authoritative inventories:
- `docs/implementation/admin-crud-capabilities.json` (88 cataloged routes)
- `src/config/admin-navigation.ts` (Primary sidebar and subnavigation taxonomy)

### 4.1 Page Inspection Standard
For every page visited:
1. **Load Verification**: Confirm HTTP 200, absence of white screens, 404s, or uncaught React Server Component errors.
2. **Visible Content Audit**: Read and verify headers, breadcrumbs, stat cards, tables, badges, and empty-state placeholders.
3. **Controls & Filters**: Test search inputs, status filter tabs, sorting columns, and pagination (`Previous` / `Next`).
4. **Form Inspection**: Inspect form elements, placeholders, helper text, and identify required (`*`) vs optional fields.
5. **Console & Network Telemetry**: Record all uncaught JavaScript console errors and failed HTTP/PostgREST network requests (`PGRST205`, `PGRST116`, `42501`, `42703`).

---

## 5. Complete CRUD Testing Standard Operating Procedure (SOP)

### 5.1 Create Operations
1. Locate the creation trigger (e.g., dedicated `/new` route or full-page creation portal).
2. Populate all required and applicable optional fields with realistic dummy test values tagged with `ATELIER_E2E_TEST_<RUN_ID>`.
3. Submit the form and verify:
   - Submit button enters loading state (`isSubmitting`) with spinner and prevents double-clicks.
   - Success toast appears with descriptive message.
   - Form redirects to the listing page or updates view.
   - Newly created record appears in the listing table.
   - Hard refresh (`F5` / reload) confirms database persistence.

### 5.2 Read Operations
1. Navigate to the listing view and click to open the target record detail view.
2. Verify that all stored fields, timestamps, status badges, and associated entities render accurately.

### 5.3 Update Operations
1. Open the record editor (`/[id]/edit` or action modal).
2. Modify valid fields (e.g., description, price, stock quantity, notes).
3. Submit update and verify:
   - Mutation persists without error.
   - Success toast appears.
   - Updated values reflect immediately in the UI.
   - Reloading the page confirms database persistence.

### 5.4 Delete / Archive Operations
1. Execute deletion/archive **ONLY** on records created during the current test run (identified by `ATELIER_E2E_TEST_<RUN_ID>`).
2. Verify that an explicit confirmation dialog traps focus and requires confirmation.
3. Confirm deletion and verify:
   - Record is purged from the table (or marked `ARCHIVED` for soft-deletes).
   - Database confirms record removal or status transition.

---

## 6. Test Data Safety & Invariants

To safeguard business continuity and prevent data corruption:

1. **Unique Identification**: Every created test entity (product, category, collection, SKU, vendor, coupon) **MUST** include the unique run identifier:
   ```text
   Name / Title:  [ATELIER_E2E_TEST_<RUN_ID>] <Entity Name>
   Slug / Code:   test-<entity>-<RUN_ID>
   SKU:           SKU-E2E-<RUN_ID>
   ```
2. **Zero Production Mutation**: Never execute automated tests against live production customer environments without explicit written consent.
3. **Preservation of Existing Records**: Never edit, archive, or delete pre-existing customer records, real patron orders, or genuine staff accounts.
4. **Zero Irreversible External Operations**:
   - ❌ Never trigger live Razorpay payments or actual monetary captures.
   - ❌ Never initiate real customer SMS or transactional emails.
   - ❌ Never generate live courier AWB dispatches or third-party logistics API calls.
5. **Tracked Cleanup Manifest**: Maintain a strict manifest of every record ID created during testing. Clean up test records in reverse dependency order (child inventory before parent products).

---

## 7. Issue Severity & Root Cause Taxonomy

Every discovered issue must be recorded with structured metadata:

| Severity | Definition | Example |
| :--- | :--- | :--- |
| **Critical (P0)** | Blocks core business flow, causes data corruption, or crashes application | Uncaught 500 error on orders page, login broken |
| **High (P1)** | Supported CRUD operation fails to persist or throws fatal error | Form submission fails with PGRST205 or RLS denial |
| **Medium (P2)** | Feature works but displays confusing UX, incorrect data, or poor layout | Missing validation message, broken table layout on tablet |
| **Low (P3)** | Minor cosmetic, styling, or typography flaw | Text clipping at 320px, minor padding inconsistency |

### Root Cause Categories
- **Frontend UI**: Form binding bugs, missing loading states, unhandled exceptions.
- **Service Layer**: Column name mismatch, unhandled error codes.
- **Database Schema**: Table missing on remote Supabase (`PGRST205` / `42P01`).
- **Security / RLS**: PostgreSQL Row Level Security policy denial (`PGRST116` / `42501`).
- **Infrastructure**: Undeployed Supabase Edge Function (`404` / `FunctionsFetchError`).

---

## 8. Multi-Viewport Responsive Protocol

The Admin Dashboard must be validated across the complete 9-viewport responsive matrix:

```text
Viewport Testing Matrix
├── Mobile Ultra-Compact:  320px  (iPhone SE / Small Android)
├── Mobile Standard:       375px  (iPhone 13 Mini)
├── Mobile Modern:         390px  (iPhone 14 / 15)
├── Mobile Large:          430px  (iPhone Pro Max / Pixel 8 Pro)
├── Tablet Portrait:       768px  (iPad Mini / 10.2")
├── Tablet Landscape:      1024px (iPad Pro / Nest Hub)
├── Desktop Standard:      1280px (Standard Laptop)
├── Desktop HD:            1440px (MacBook Pro / External Monitor)
└── Desktop Ultra-Wide:    1920px (Full HD / Large Display)
```

### Verification Criteria
- **Zero Horizontal Overflow**: The page root must never exhibit unintended horizontal scrolling.
- **Sidebar & Navigation**: Automatically collapses to mobile drawer `< 1024px`; fixed visible sidebar `≥ 1024px`.
- **Table Adaptability**: High-column tables must provide smooth horizontal scroll within container or adapt to card views.
- **Touch Target Compliance**: All clickable buttons, inputs, and triggers must meet minimum `44x44px` (or `48x48px` on mobile).

---

## 9. Required Audit Deliverables

Every execution of this skill must produce four comprehensive reports in `docs/e2e/`:

1. `docs/e2e/admin-dashboard-e2e-report.md`: Executive summary, metrics, test environment, authentication proof, and high-level results.
2. `docs/e2e/admin-dashboard-page-coverage.md`: Complete audit of all 88 Admin pages with load status and visual component checks.
3. `docs/e2e/admin-dashboard-crud-results.md`: Detailed matrix of every supported Create, Read, Update, and Delete operation with request/response evidence.
4. `docs/e2e/admin-dashboard-issues.md`: Exhaustive issue ledger categorized by severity, layer, and technical root cause.
