# Enterprise Testing Strategy & Automation Framework

> **Methodology**: Testing Pyramid (Unit, Integration, End-to-End) with Strict Truth-in-Testing Governance  
> **Status**: **Planned Specifications** (Authoritative blueprints for automated implementation in Phases 3–15)  
> **Toolchain**: Vitest `v3.0.5`, Playwright `v1.50.1`, `@firebase/rules-unit-testing`, Firebase Local Emulator Suite

---

## 1. Testing Pyramid Architecture

```mermaid
graph TD
    subgraph TestPyramid ["The E-Commerce Testing Pyramid"]
        E2E["End-to-End Browser Tests (Playwright)<br/>(17 Critical Customer & Staff User Journeys)"]
        Integration["Integration Tests (Vitest + Firebase Emulators)<br/>(Security Rules, Firestore Transactions, Webhooks, Adapters)"]
        Unit["Unit Tests (Vitest)<br/>(Pricing Math, GST Splits, Coupons, Zod Schemas, Domain Entities)"]
    end

    Unit --> Integration
    Integration --> E2E
```

| Layer | Tooling | Scope | Execution Target | Target Coverage |
| :--- | :--- | :--- | :--- | :--- |
| **Unit Testing** | Vitest `v3.0.5` | `@fashion-platform/business-logic`, `@fashion-platform/schemas`, `@fashion-platform/utilities` | Pre-commit hook & CI (< 15 seconds) | 100% of calculation & validation logic |
| **Integration Testing** | Vitest + Firebase Emulators | `firestore.rules`, `storage.rules`, Cloud Functions v2 handlers, Razorpay webhooks | Pull Request CI (< 90 seconds) | 90% of database mutations & rules |
| **End-to-End (E2E)** | Playwright `v1.50.1` | `apps/storefront` and `apps/admin` user journeys (Desktop & Mobile viewports) | Nightly & Staging Deployment (< 10 minutes) | 100% of core revenue workflows |

---

## 2. End-to-End User Journey Matrix (Playwright)

The following 17 critical user journeys form the mandatory acceptance criteria for the platform:

| Test ID | User Journey Name | User Role | Primary Assertions & Success Criteria |
| :--- | :--- | :--- | :--- |
| **E2E-01** | Customer Phone OTP Registration | Guest | Phone OTP submitted, user document created in Firestore with DPDP consent timestamp. |
| **E2E-02** | Customer Login & Session Persistence | Customer | Verified session cookie set, `/account` dashboard accessible across page reloads. |
| **E2E-03** | PLP Facet Filtering & Sorting | Public | URL params updated, product cards dynamically filter by Size, Fit, Color, and Price. |
| **E2E-04** | Live Search Suggestion & Execution | Public | Debounced search dropdown displays live matches with thumbnail previews and pricing. |
| **E2E-05** | Variant & Stock Selection on PDP | Public | Selecting Size updates stock counter badge; Out-of-Stock disables "Add to Bag". |
| **E2E-06** | Add to Bag & Slide-out Cart Drawer | Public | Item added to Zustand mini-cart, free shipping threshold progress bar animates. |
| **E2E-07** | Coupon Code Application & Validation | Public | Applying valid coupon calculates discount and updates final total breakdown. |
| **E2E-08** | Guest 3-Step Checkout Execution | Guest | Address validated, pincode delivery date checked, order reserved in DB. |
| **E2E-09** | Razorpay Modal Payment Success | Customer | Razorpay test modal completes, signature verified, redirected to `/order-success`. |
| **E2E-10** | Razorpay Payment Failure Recovery | Customer | Payment bank decline simulation routes to `/payment-failed` with 1-click retry. |
| **E2E-11** | Live Order Tracking Timeline | Customer | Order status progresses: Confirmed -> Packed -> Shipped -> Delivered. |
| **E2E-12** | Customer Self-Service Cancellation | Customer | Pre-pack order cancellation releases reserved stock and initiates auto-refund. |
| **E2E-13** | Customer Size Exchange Request | Customer | Eligible customer requests size exchange (M -> L), replacement SKU reserved. |
| **E2E-14** | Admin Product Variant Creation | ProductManager | Matrix generator creates 12 variants across S/M/L x Black/White with unique SKUs. |
| **E2E-15** | Admin Inventory Adjustment & Audit | InventoryManager | Physical count adjusted, immutable record written to `stockMovements`. |
| **E2E-16** | Admin Order Fulfillment & Invoice | OrderManager | Thermal packing slip and GST invoice PDF generated with correct tax breakdown. |
| **E2E-17** | Staff Permission Boundary Enforcement | CustomerSupport | Staff member attempting to execute financial refund or adjust inventory receives 403 Forbidden. |

---

## 3. Concurrency & Security Test Specifications

| Test ID | Scenario Name | Test Framework | Execution Method & Assertions |
| :--- | :--- | :--- | :--- |
| **SEC-01** | Public Document Write Denial | Vitest + Rules Test SDK | Direct unauthenticated write to `products` or `orders` throws `PERMISSION_DENIED`. |
| **SEC-02** | Customer Account Isolation | Vitest + Rules Test SDK | Customer A cannot read or write Customer B profile or order history. |
| **SEC-03** | Immutable Audit Log Lock | Vitest + Rules Test SDK | Attempting to delete or update an existing document in `auditLogs` is rejected by security rules. |
| **CONC-01** | Flash Drop Last Unit Race | Vitest Parallel Promises | 10 simultaneous checkout requests for 1 remaining unit: exactly 1 succeeds, 9 receive 409 Conflict. |
| **CONC-02** | Duplicate Webhook Idempotency | Vitest + Functions | Razorpay `payment.captured` webhook fired 5 times in parallel: stock committed once only. |

---

## 4. Planned Unit Test Implementation Blueprints

### 4.1 Indian GST Tax Calculation Specification
```typescript
// packages/business-logic/tests/taxCalculation.test.ts
import { describe, it, expect } from 'vitest';
import { calculateGstBreakup } from '../src/tax/calculateGst';

describe('Indian Apparel GST Calculation (Planned Specification)', () => {
  it('applies 5% GST for garments <= ₹1,000 (Intra-state Maharashtra -> Maharashtra)', () => {
    const result = calculateGstBreakup({
      unitPriceInInr: 800,
      quantity: 1,
      sellerStateCode: '27', // Maharashtra
      deliveryStateCode: '27', // Maharashtra
    });

    expect(result.gstRate).toBe(5);
    expect(result.cgst).toBe(20);
    expect(result.sgst).toBe(20);
    expect(result.igst).toBe(0);
    expect(result.totalGst).toBe(40);
  });

  it('applies 12% GST for garments > ₹1,000 (Inter-state Maharashtra -> Karnataka)', () => {
    const result = calculateGstBreakup({
      unitPriceInInr: 2500,
      quantity: 1,
      sellerStateCode: '27',
      deliveryStateCode: '29', // Karnataka
    });

    expect(result.gstRate).toBe(12);
    expect(result.cgst).toBe(0);
    expect(result.sgst).toBe(0);
    expect(result.igst).toBe(300);
    expect(result.totalGst).toBe(300);
  });
});
```

### 4.2 Playwright Checkout User Journey Specification
```typescript
// apps/storefront/e2e/checkout-journey.spec.ts
import { test, expect } from '@playwright/test';

test('Full guest checkout journey with Razorpay test modal (Planned Specification)', async ({ page }) => {
  // 1. Visit PDP
  await page.goto('/product/heavyweight-boxy-tshirt');
  await expect(page.locator('h1')).toContainText('Heavyweight French Terry');

  // 2. Select Size
  await page.getByRole('button', { name: 'L', exact: true }).click();
  await page.getByRole('button', { name: 'Add to Bag' }).click();

  // 3. Open Cart Drawer & Proceed
  await expect(page.locator('#cart-drawer')).toBeVisible();
  await page.getByRole('button', { name: 'Proceed to Checkout' }).click();

  // 4. Fill Address
  await page.fill('input[name="fullName"]', 'Aditya Verma');
  await page.fill('input[name="phone"]', '9876543210');
  await page.fill('input[name="pincode"]', '400001');
  await page.fill('textarea[name="addressLine1"]', 'Flat 402, High Street');
  await page.getByRole('button', { name: 'Continue to Payment' }).click();

  // 5. Razorpay Modal Verification
  await expect(page.locator('.razorpay-checkout-frame')).toBeVisible();
});
```
