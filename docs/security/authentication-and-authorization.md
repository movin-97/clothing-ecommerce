# Authentication, Authorization & Security Architecture

> **Security Posture**: Zero-Trust Cloud Architecture, Defense-in-Depth, and Strict Client-Server Isolation  
> **Compliance & Standards**: DPDP Act 2023, Information Technology Act 2000, PCI-DSS Level 1 (Offloaded to Payment Gateway)  
> **Core Principle**: **Firebase Admin SDK bypasses Firestore Security Rules.** All privileged operations strictly enforce programmatic server-side authorization guards before executing database mutations.

---

## 1. Zero-Trust Security Perimeter & Defense-in-Depth

The platform operates on a zero-trust model: every incoming request, token, and actor is treated as untrusted until cryptographically verified. The defense layers are organized hierarchically:

```mermaid
graph TD
    Client["Client (Web Browser / Future Mobile App / Bot)"]

    subgraph DefenseLayer1 ["1. Edge Defense & Anti-Bot Protection"]
        WAF["Cloud Armor & Edge CDN WAF<br/>(DDoS mitigation, rate limiting, IP reputation)"]
        AppCheck["Firebase App Check<br/>(reCAPTCHA Enterprise / DeviceCheck attestation)"]
    end

    subgraph DefenseLayer2 ["2. Transport & Cryptography"]
        TLS["Strict TLS 1.3 Encryption<br/>(HSTS Preloaded, PFS)"]
        CORS["Strict Origin CORS Policy<br/>(Allowed domains only, no wildcard credentials)"]
    end

    subgraph DefenseLayer3 ["3. Identity & Access Management (IAM)"]
        FirebaseAuth["Firebase Authentication<br/>(Phone OTP, Email/Password, Short-lived JWTs)"]
        CustomClaims["Custom Claims Engine<br/>(Cryptographically signed RS256 claims)"]
    end

    subgraph DefenseLayer4 ["4. Application & Execution Guards"]
        ZodBoundary["Zod Boundary Validation<br/>(Schema enforcement & type narrowing on all inputs)"]
        ProgrammaticGuard["Server-Side Authorization Guard<br/>(assertStaffAuthorization for brand tenant & permissions)"]
    end

    subgraph DefenseLayer5 ["5. Persistence & Secret Vault"]
        FirestoreRules["Default-Deny Firestore Security Rules<br/>(Protects direct client SDK queries)"]
        SecretManager["Google Cloud Secret Manager<br/>(Zero secrets in code or git)"]
    end

    Client --> WAF
    WAF --> AppCheck
    AppCheck --> TLS
    TLS --> CORS
    CORS --> FirebaseAuth
    FirebaseAuth --> CustomClaims
    CustomClaims --> ZodBoundary
    ZodBoundary --> ProgrammaticGuard
    ProgrammaticGuard --> FirestoreRules
    ProgrammaticGuard --> SecretManager
```

---

## 2. Authentication Architecture

### 2.1 Customer Authentication
- **Phone Number Authentication (Primary)**: Seamless Indian mobile number authentication via Firebase Auth Phone OTP.
  - Rate limited to maximum 5 OTP requests per phone number per 15 minutes.
  - Protected via Firebase App Check (reCAPTCHA Enterprise) to prevent SMS toll fraud and bot exhaustion.
- **Email & Social Sign-In (Secondary)**: Google Sign-In and Email Link / Password for desktop web shoppers.
- **Session Tokens**: RS256-signed JWTs issued by Firebase Auth with 1-hour expiration. Refreshed transparently via the client SDK using secure background channels.

### 2.2 Staff & Admin Authentication
- **MFA Required**: Multi-Factor Authentication (SMS OTP or TOTP Authenticator App) is mandatory for all back-office administrative staff.
- **Custom Claims Provisioning**: Administrative roles, permissions, and brand assignments are embedded directly in Firebase Auth Custom Claims.
- **Privilege Revocation**: When a staff member is suspended or their permissions are updated, `admin.auth().revokeRefreshTokens(uid)` is invoked immediately, forcing token re-issuance and terminating active sessions within 60 seconds.

### 2.3 Custom Claims Schema

```typescript
// packages/types/src/auth.ts

export type StaffRole =
  | 'SuperAdmin'
  | 'ProductManager'
  | 'InventoryManager'
  | 'OrderManager'
  | 'FinanceManager'
  | 'MarketingManager'
  | 'CustomerSupport';

export type Permission =
  | 'DASHBOARD_VIEW'
  | 'PRODUCT_VIEW' | 'PRODUCT_CREATE' | 'PRODUCT_UPDATE' | 'PRODUCT_DELETE' | 'PRODUCT_PUBLISH'
  | 'INVENTORY_VIEW' | 'INVENTORY_ADJUST' | 'INVENTORY_RECONCILE' | 'WAREHOUSE_MANAGE'
  | 'ORDER_VIEW' | 'ORDER_UPDATE_STATUS' | 'ORDER_CANCEL' | 'ORDER_DISPATCH'
  | 'CUSTOMER_VIEW' | 'CUSTOMER_NOTE_CREATE' | 'CUSTOMER_EDIT'
  | 'PAYMENT_VIEW' | 'PAYMENT_REFUND_EXECUTE'
  | 'RETURN_VIEW' | 'RETURN_APPROVE' | 'RETURN_QC_INSPECT'
  | 'COUPON_VIEW' | 'COUPON_CREATE' | 'COUPON_UPDATE'
  | 'REVIEW_VIEW' | 'REVIEW_MODERATE' | 'REVIEW_REPLY'
  | 'CMS_VIEW' | 'CMS_EDIT' | 'CMS_PUBLISH'
  | 'SHIPPING_VIEW' | 'SHIPPING_AWB_RECORD' | 'MANIFEST_GENERATE'
  | 'FINANCE_REPORT_VIEW' | 'GST_EXPORT' | 'PNL_VIEW'
  | 'STAFF_VIEW' | 'STAFF_INVITE' | 'STAFF_UPDATE_ROLE'
  | 'STORE_SETTINGS_VIEW' | 'STORE_SETTINGS_EDIT';

export interface StaffCustomClaims {
  isStaff: true;
  role: StaffRole;
  permissions: Permission[];
}
```

---

## 3. Physical Package Separation: Client SDK vs Server Admin SDK

To guarantee that the privileged `firebase-admin` library and service accounts never leak into client-side JavaScript bundles:

1. **`@fashion-platform/firebase/client`**:
   - Contains only `firebase/app`, `firebase/auth`, `firebase/firestore`, and `firebase/storage`.
   - Stripped of any administrative capability.
   - Safe for Next.js Client Components and browser bundles.
2. **`@fashion-platform/firebase/server`**:
   - Contains `firebase-admin/app`, `firebase-admin/auth`, `firebase-admin/firestore`, and `firebase-admin/storage`.
   - Guarded with `import 'server-only'` at the top of the entrypoint.
   - Any attempt to import this package inside a client component causes an immediate compilation failure at build time.

---

## 4. Role-Based Access Control (RBAC) Matrix

The platform defines 7 operational staff roles controlling access across the 14 operational modules of the own-brand admin dashboard:

| Module | Super Admin | Product Manager | Inventory Manager | Order Manager | Finance Manager | Marketing Manager | Customer Support |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **M1: Overview Dashboard** | Full | View Only | View Only | View Only | View Only | View Only | View Only |
| **M2: Products & Catalog** | Full | Full | View Only | View Only | View Only | View Only | View Only |
| **M3: Central Inventory** | Full | View Only | Full | View Only | View Only | None | View Only |
| **M4: Order Fulfillment** | Full | View Only | View Only | Full | View Only | None | View / Cancel |
| **M5: Customers & CRM** | Full | None | None | View Only | None | View Segments | Full (Tickets/Notes) |
| **M6: Payments & Refunds** | Full | None | None | View Status | Full (Execute Refunds) | None | View Status |
| **M7: Returns & QC** | Full | View Defective | View (Restock) | Full | View (Refunds) | None | Initiate / View |
| **M8: Marketing & Coupons** | Full | None | None | None | View Discounts | Full | View Active |
| **M9: Reviews & UGC** | Full | View Only | None | None | None | Full (Moderate) | Full (Reply) |
| **M10: Website CMS** | Full | None | None | None | None | Full | None |
| **M11: Manual Shipping & AWBs** | Full | None | View Packing | Full (Record AWB / Dispatch) | View Charges | None | View Tracking |
| **M12: Financial Reports** | Full | None | Valuation Only | Fulfillment Only | Full (GST / P&L) | Campaign ROI | None |
| **M13: Staff & RBAC** | Full | None | None | None | None | None | None |
| **M14: Store Settings** | Full | None | None | None | None | None | None |

*Access Level Definitions*:
- **Full**: Unrestricted capability to view, create, edit, and perform actions within the operational module.
- **View Only**: Read-only capability; any mutation request is rejected with `403 Forbidden`.
- **None**: Zero read or write access; UI navigation and API endpoints return `403 Forbidden`.

---

## 5. Mandatory Server-Side Authorization Guard

Because **Firebase Admin SDK operations run with root database privileges and completely bypass `firestore.rules`**, every Cloud Function use case and Next.js Server Action MUST execute the programmatic authorization guard before touching the database:

```typescript
// functions/src/common/guards/assertStaffAuthorization.ts
import { HttpsError } from 'firebase-functions/v2/https';
import type { StaffCustomClaims, Permission } from '@fashion-platform/types';

export function assertStaffAuthorization(
  claims: StaffCustomClaims | undefined,
  requiredPermission: Permission
): boolean {
  // 1. Verify Authentication & Staff Flag
  if (!claims || !claims.isStaff) {
    throw new HttpsError('unauthenticated', 'User is not an authenticated staff member.');
  }

  // 2. SuperAdmin has unrestricted authorization
  if (claims.role === 'SuperAdmin') {
    return true;
  }

  // 3. Verify Specific Functional Capability
  if (!claims.permissions || !claims.permissions.includes(requiredPermission)) {
    throw new HttpsError(
      'permission-denied',
      `Staff role '${claims.role}' lacks required permission '${requiredPermission}'.`
    );
  }

  return true;
}
```

### Untrusted Client Invariant
1. The backend **never authorizes an operation based on client headers or parameters**.
2. Staff roles and permissions are validated exclusively against cryptographically verified Firebase Auth Custom Claims.
3. If an authenticated user with `CustomerSupport` role attempts to invoke a financial refund or adjust physical inventory, the call fails immediately with `403 Permission Denied`.

---

## 6. Cryptographic Signatures & Webhook Verification

Every external event that impacts money or order state (e.g., Razorpay payment webhooks) must pass constant-time cryptographic verification:

```typescript
// packages/business-logic/src/security/verifyWebhookSignature.ts
import crypto from 'node:crypto';

export function verifyWebhookSignature(
  rawPayload: string,
  incomingSignature: string,
  webhookSecret: string
): boolean {
  if (!rawPayload || !incomingSignature || !webhookSecret) {
    return false;
  }

  const expectedSignature = crypto
    .createHmac('sha256', webhookSecret)
    .update(rawPayload)
    .digest('hex');

  // Constant-time comparison prevents timing attack vectors
  return crypto.timingSafeEqual(
    Buffer.from(incomingSignature, 'utf-8'),
    Buffer.from(expectedSignature, 'utf-8')
  );
}
```

---

## 7. STRIDE Threat Model & Mitigations

| STRIDE Category | Specific E-Commerce Threat Vector | Technical Mitigation in Architecture |
| :--- | :--- | :--- |
| **Spoofing** | • Forged Razorpay payment webhooks<br/>• Customer phone OTP interception | • Webhook HMAC-SHA256 signature verification with constant-time equality check.<br/>• Firebase Auth Phone OTP rate-limiting + Firebase App Check device attestation. |
| **Tampering** | • Client-side price or discount tampering in checkout payload<br/>• Inventory count manipulation | • Client cart prices are **completely ignored**; Cloud Functions checkout resolves authoritative prices from catalog.<br/>• Stock reservations execute in atomic Firestore transactions checking physical availability. |
| **Repudiation** | • Staff member denies modifying product prices or issuing fraudulent refunds | • Immutable `/auditLogs` collection written on every mutation with UID, IP, user-agent, before/after diffs; security rules block update/delete on audit logs. |
| **Information Disclosure** | • Customer A reads Customer B's orders or PII<br/>• Catalog scraping by competitor bots | • Firestore Security Rules enforce `request.auth.uid == resource.data.customerId`.<br/>• Edge CDN caching + App Check attestation on public catalog endpoints. |
| **Denial of Service** | • Flash drop checkout bot storm draining database<br/>• Heavy pagination queries exhausting read quotas | • Cloud Tasks queue throttling on checkout.<br/>• Mandatory cursor pagination (`startAfter` + `limit`) across all collections; unbounded reads banned. |
| **Elevation of Privilege** | • Customer injects `isStaff: true` in user profile<br/>• Staff member escalates role to SuperAdmin | • Custom Claims can only be set via the Firebase Admin SDK running in a Cloud Function guarded by SuperAdmin credentials. |

---

## 8. Firestore Security Rules Enforcement & Automated Test Spec

### 8.1 Default-Deny Security Rules Principles
1. **Default-Deny**: Every collection and document path is blocked by default (`allow read, write: if false;`).
2. **Server-Side Immunity**: The most critical financial and operational collections are completely locked against direct client SDK modification:
   - `inventory`: Client writes disabled. (Mutated via Cloud Functions Admin SDK)
   - `inventoryReservations`: Client writes disabled. (Managed via Cloud Tasks & Transactions)
   - `orders`: Client writes disabled. (Created and transitioned via Cloud Functions)
   - `payments`: Client writes disabled. (Captured via Webhook Admin SDK)
   - `refunds`: Client writes disabled.
   - `auditLogs`: Client writes disabled.
   - `stockMovements`: Client writes disabled.

### 8.2 Security Rules Test Specification (`@firebase/rules-unit-testing`)

```typescript
// infrastructure/firebase/tests/firestore-rules.test.ts
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import fs from 'node:fs';

describe('Firestore Security Rules Enforcement (Planned Specification)', () => {
  let testEnv: any;

  beforeAll(async () => {
    testEnv = await initializeTestEnvironment({
      projectId: 'fashion-commerce-security-test',
      firestore: {
        rules: fs.readFileSync('firestore.rules', 'utf8'),
        host: '127.0.0.1',
        port: 8080,
      },
    });
  });

  afterAll(async () => {
    await testEnv.cleanup();
  });

  // TEST 1: Public Catalog Access
  it('allows unauthenticated users to read published products', async () => {
    const unauthDb = testEnv.unauthenticatedContext().firestore();
    const productRef = unauthDb.collection('products').doc('prod_published_1');
    await testEnv.withSecurityRulesDisabled(async (context: any) => {
      await context.firestore().collection('products').doc('prod_published_1').set({
        brandId: 'brand_core',
        status: 'PUBLISHED',
        isArchived: false,
      });
    });

    await assertSucceeds(productRef.get());
  });

  // TEST 2: Customer Data Isolation
  it('prevents Customer A from reading Customer B orders', async () => {
    const customerADb = testEnv.authenticatedContext('cust_A').firestore();
    const customerBOrderRef = customerADb.collection('orders').doc('order_cust_B');

    await testEnv.withSecurityRulesDisabled(async (context: any) => {
      await context.firestore().collection('orders').doc('order_cust_B').set({
        customerId: 'cust_B',
        brandId: 'brand_core',
        total: 2499,
      });
    });

    await assertFails(customerBOrderRef.get());
  });

  // TEST 3: Direct Client Inventory Tampering
  it('blocks direct client SDK writes to inventory documents', async () => {
    const staffDb = testEnv
      .authenticatedContext('staff_1', { isStaff: true, role: 'InventoryManager' })
      .firestore();

    const invRef = staffDb.collection('inventory').doc('WH-01_SKU-001');
    await assertFails(invRef.set({ availableQuantity: 9999 }));
  });

  // TEST 4: Direct Client Payment Injection
  it('blocks direct client writes to the payments collection', async () => {
    const customerDb = testEnv.authenticatedContext('cust_A').firestore();
    const payRef = customerDb.collection('payments').doc('fake_pay_001');
    await assertFails(payRef.set({ status: 'CAPTURED', amount: 9999 }));
  });

  // TEST 5: Direct Client Audit Log Tampering
  it('blocks any client from mutating or deleting audit logs', async () => {
    const adminDb = testEnv
      .authenticatedContext('admin_1', { isStaff: true, role: 'SuperAdmin' })
      .firestore();

    const logRef = adminDb.collection('auditLogs').doc('log_001');
    await assertFails(logRef.delete());
  });
});
```
