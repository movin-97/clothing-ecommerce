# Payment Implementation Audit

**Project:** Elavin Fashion Hub  
**Supabase project:** `oiagnrfirvhvvjzlnvbo` (`ecommerce-store`, production)  
**Audit date:** 2026-12-01 (Asia/Kolkata)  
**Scope:** Current source, focused payment tests, and read-only production metadata. No application code, database, secrets, or deployments were changed for this audit.

## 1. Executive Summary

The local implementation contains substantial corrections for the earlier checkout amount mismatch and payment concurrency risks. The original mismatch was caused by `create-razorpay-order` calling `calculate_shipping_quote` with `p_subtotal` instead of the declared `p_merchandise_subtotal`, ignoring the RPC error, and substituting a ₹99 shipping fallback. A displayed ₹120 shipping quote therefore produced a server payment total ₹21 lower.

The current local code fixes the argument, fails closed when the shipping quote is missing or unserviceable, calculates the payable amount in paise, verifies the Razorpay order amount, and returns a server price breakdown to the checkout page. Product prices are GST-inclusive; GST is extracted for reporting and is not added to the payable total.

**The payment implementation is not production-ready.** Read-only inspection confirms the concurrency migration is pending and its columns/RPCs are absent from production. The remote function list does not contain `sync-razorpay-payment`. Local checkout, verification, webhook, and admin sync implementations call RPCs from the pending migration. No live Razorpay Test Mode payment or production end-to-end verification has been performed.

## 2. Original Problems and Root Causes

### Checkout amount mismatch

- The frontend calls `calculate_shipping_quote` with the correct named argument `p_merchandise_subtotal` in `src/app/(store)/checkout/CheckoutClientView.tsx:496-500`.
- The RPC declaration is in `supabase/migrations/20261127000001_elavin_complete_ecommerce.sql:745-748`.
- The earlier server implementation used the incorrect key `p_subtotal` and ignored the RPC error; when quote data was absent, it retained the fixed ₹99 fallback. The current local implementation uses the correct argument and removes that fallback at `supabase/functions/create-razorpay-order/index.ts:401-434`.
- The reported ₹1,419 vs ₹1,398 difference is exactly ₹21, matching the ₹120 quote versus ₹99 fallback. This is source-supported root cause evidence; the current production runtime was not exercised.

### GST

`base_price` is treated as the GST-inclusive selling price. The server separately calculates taxable and GST components for accounting, while payable total is discounted inclusive merchandise plus shipping (`create-razorpay-order/index.ts:315-319, 345-352, 384-444`). No additional GST is added to `amountInPaise`.

## 3. Complete Change Inventory

### A. Checkout Amount Calculation — **PASS locally / PENDING production**

- Corrected shipping RPC argument and fail-closed quote handling: `supabase/functions/create-razorpay-order/index.ts:401-434`.
- Removed the ₹99 fixed fallback. RPC errors/missing fee return 503; invalid or unserviceable quote returns structured validation response.
- Added `supabase/functions/_shared/checkout-money.ts`: `rupeesToPaise`, `paiseToRupees`, `calculatePayablePaise`, and `isExactPaiseMatch`.
- Server uses catalog `base_price`, validates coupons server-side, converts discount and shipping to paise, and builds the total from integer paise (`create-razorpay-order/index.ts:315-444`). Client-submitted price is ignored.
- The normal successful response includes `priceBreakdown`; response `amount` comes from the persisted/validated Razorpay order (`create-razorpay-order/index.ts:698-722`).
- Checkout stores the response breakdown as authoritative pricing and uses it in `CheckoutClientView.tsx:431, 556-557, 660-661`; the widget amount comes from `orderData.amount` at `:692-698`.
- The UI’s pre-request estimate still uses a client shipping quote and approximate weight. It is replaced by server pricing after order creation, but no browser integration test established that the React update is visibly committed before `rzp.open()` (there is no explicit render/paint wait). Treat visual equality at modal-open time as **PARTIAL** until verified in a browser.
- Accounting subtotal semantics differ across layers: the server snapshot’s `subtotal` is the sum of tax-exclusive `taxableAmount` values, while the response `priceBreakdown.subtotal` is GST-inclusive gross merchandise. The total payable remains consistent, but UI/invoice/ledger subtotal labels require reconciliation.
- Server `taxAmount` is computed before applying coupon discount (`create-razorpay-order/index.ts:345-352`), whereas the checkout estimate prorates included tax after discount (`src/features/checkout/types/index.ts:188-194`). This does not add GST to the payable total, but a discounted order may retain pre-discount tax reporting values in its snapshot/invoice.
- Test assertions cover ₹1,299 + ₹120 = ₹1,419 = 141,900 paise, multiple items/quantities, a discount, free-shipping-as-zero-fee input, rounding, Razorpay mock amount, and amount mismatch. These are unit/mocked checks, not a live order.

### B. Payment Order Creation — **PARTIAL**

- `create-razorpay-order` authenticates the user, blocks staff checkout, validates payload, fetches authoritative products/inventory, validates coupon and shipping, and coordinates a checkout session.
- `claim_checkout_order_creation` serializes creation; a stable receipt allows a retry to find a previously-created Razorpay order. `obtainPersistedPaymentOrder` only returns an order after the payment attempt persistence RPC succeeds (`_shared/payment-order-coordinator.ts:60-113`).
- The coordinator rejects mismatched gateway amount/currency/receipt. A successful Razorpay request is formed in `create-razorpay-order/index.ts:589-610`.
- Mock tests cover a duplicate `BUSY` claim, retry recovery by receipt, and persistence failure. Database concurrency is not tested against production because the required migration remains unapplied.

### C. Payment Verification — **PARTIAL**

- `verify-razorpay-payment` validates Razorpay HMAC using the order/payment ID pair, retrieves payment state from Razorpay, verifies expected amount and currency, coordinates capture, persists captured attempt status, then calls `finalize_checkout_order` (`index.ts:219-321, 508-626`).
- Captured amount comparisons use `rupeesToPaise` and `isExactPaiseMatch`; legacy order reconciliation has a corresponding amount guard (`:710-730`).
- Capture coordination calls `claim_checkout_payment_capture` / `release_checkout_payment_capture`. The captured payment is recorded before finalization; failures return verification-pending errors rather than claiming the order is finalized.
- Mock tests cover single capture, duplicate claim blocking, ambiguous capture recovery, and authorized-but-not-captured retry. No real Test Mode verification ran.

### D. Webhook Processing — **PARTIAL / BLOCKED on migration**

- `razorpay-webhook` verifies the raw-body Razorpay signature and records event IDs in `payment_events` before state changes.
- It tracks `PROCESSING` / `PROCESSED`, reclaims stale processing claims after five minutes, recognizes duplicate event IDs, and releases/deletes a failed event record so Razorpay can retry (`index.ts:100-180, 696-709`).
- Captured payment amount/currency is checked against the persisted checkout or legacy order total before marking PAID (`:236-333, 457-477`). Finalization failures retain retry behavior.
- The current source selects/writes `processing_status` and `processing_started_at`; these columns are supplied by the pending migration and are absent in production. The webhook cannot safely be updated to this source before the migration.
- `processed_at` is assigned at initial event insertion as well as completion; this makes the timestamp misleading while an event remains PROCESSING. It does not itself set a payment state, but should be reviewed.

### E. Admin Payment Sync — **BLOCKED on migration and deployment**

- `src/features/admin/services/admin-finance-service.ts` and admin payment UI call `sync-razorpay-payment` for legacy order reconciliation.
- The function retrieves Razorpay order/payment state, validates order ownership, currency and exact amount, coordinates capture through `claim_legacy_order_payment_capture` / `release_legacy_order_payment_capture`, and avoids demoting a PAID order (`sync-razorpay-payment/index.ts:70-106, 210-349`).
- The remote function list does not include this function, and its required capture-claim RPCs/columns are absent in production. Admin legacy-order sync is therefore not deployable yet.

### F. Refund Processing — **PARTIAL**

- `process-razorpay-refund` checks caller authentication and active staff/refund permission, requires a PAID order, records/reserves an idempotent `refund_transactions` row before the Razorpay request, sends an idempotency key, and reconciles response statuses into the refund/order/request records.
- It is deployed remotely as active version 2. Local tests inspect that the ledger insert precedes the gateway call and that success/failure response branches exist; no Razorpay Test Mode refund was executed.
- Relevant dependencies are `orders`, `refund_transactions`, `order_requests`, `staff_roles`, `order_status_history`, `customer_notifications`, and `audit_logs`; the refund tables/fields are introduced by earlier migrations, including `20261130000001_consolidated_order_requests_and_refunds.sql`.

## 4. File-by-File Implementation Details

### Payment and shared Edge Function code

| File | Responsibility / reviewed change |
|---|---|
| `supabase/functions/create-razorpay-order/index.ts` | Authoritative product, stock, coupon, shipping, checkout session and Razorpay order creation; now uses correct shipping argument and integer paise. |
| `supabase/functions/verify-razorpay-payment/index.ts` | HMAC/payment retrieval, capture coordination, exact amount check, checkout finalization and legacy reconciliation. |
| `supabase/functions/razorpay-webhook/index.ts` | Signature verification, event deduplication/claim/retry, payment/refund reconciliation. |
| `supabase/functions/sync-razorpay-payment/index.ts` | Admin/legacy payment reconciliation and capture coordination; local only in current deployment inventory. |
| `supabase/functions/process-razorpay-refund/index.ts` | Staff-authorized, idempotent refund request and reconciliation. |
| `supabase/functions/_shared/checkout-money.ts` | INR/paise conversion and exact monetary comparisons. |
| `supabase/functions/_shared/payment-order-coordinator.ts` | Receipt recovery, Razorpay order amount assertion, durable attempt requirement. |
| `supabase/functions/_shared/capture-coordinator.ts` | Abstracted capture claim, gateway capture, reconciliation and release behavior. |
| `supabase/functions/_shared/checkout-request-validation.ts` | Checkout payload and stock validation. |
| `supabase/functions/_shared/payment-validation.ts` | Sanitized structured 400 response and validation diagnostics. |
| `supabase/functions/_shared/payment-order-coordinator.test.mjs` | Mock coordinator, pricing, capture, webhook/refund source checks. |
| `supabase/functions/_shared/payment-validation.test.mjs` | Structured validation response checks. |

### Frontend and adjacent payment modules

| File | Responsibility / reviewed change |
|---|---|
| `src/app/(store)/checkout/CheckoutClientView.tsx` | Shipping estimate, place-order invocation, Razorpay Checkout setup, payment callback and server price breakdown display. |
| `src/features/checkout/types/index.ts` | Checkout/order types and client estimate calculation; carries optional `priceBreakdown`. |
| `src/features/checkout/services/checkout-service.ts` | Invokes `create-razorpay-order` and `verify-razorpay-payment`; parses safe function errors. |
| `src/features/checkout/services/coupon-service.ts` | Coupon UI/service path; Edge Function revalidates coupon authoritatively. |
| `src/lib/razorpay/config.ts` | Browser Razorpay key configuration via `NEXT_PUBLIC_RAZORPAY_KEY_ID`. |
| `src/features/admin/services/admin-finance-service.ts` | Admin payment ledger and sync invocation. |
| `src/features/admin/components/AdminOrderPaymentsTab.tsx` | Per-order payment attempts and refund management UI. |
| `src/app/admin/payments/page.tsx`, `src/app/admin/refunds/page.tsx` | Admin payment and refund screens. |
| `src/features/orders/services/order-service.ts` | Customer order/payment/refund reads and legacy verification invocation. |
| `src/features/orders/types/index.ts`, `src/features/orders/components/RefundTracker.tsx` | Payment/refund types and customer refund status presentation. |
| `src/lib/shipping/india-shipping.ts` | Client shipping estimate/quote typing; server quote remains authoritative. |
| `src/features/products/components/ProductPurchaseForm.tsx`, `src/features/cart/components/CartSummary.tsx` | Product/cart shipping estimates used before server checkout recalculation. |

The checkout Server Action `checkout-actions.ts` was previously removed after reference review as an unused duplicate. This audit found no active checkout import of that duplicate.

## 5. Edge Function Audit

Local inventory identifies five payment functions. The additional deployed `download-invoice-pdf` is invoice-related but not a payment gateway function.

| Function | Local implementation | Tests | Database dependencies | Production version | Status |
|---|---|---|---|---|---|
| `create-razorpay-order` | Present; corrected shipping argument and authoritative amount | Mock coordinator/pricing tests | `products`, `categories`, `inventory`, `staff_roles`, `orders`, `checkout_sessions`, `payment_attempts`; RPCs `validate_coupon`, `calculate_shipping_quote`, `claim_checkout_order_creation`, `release_checkout_order_creation_claim`, `persist_checkout_payment_attempt` | v6, ACTIVE | **PARTIAL**; local changes depend on absent migration RPCs |
| `verify-razorpay-payment` | Present; signature, amount, capture and finalize paths | Mock capture tests/source checks | `checkout_sessions`, `payment_attempts`, `orders`; `claim_checkout_payment_capture`, `release_checkout_payment_capture`, `record_checkout_payment_failure`, `finalize_checkout_order`, `increment_coupon_usage` | v6, ACTIVE | **PARTIAL**; local changes depend on absent migration RPCs |
| `razorpay-webhook` | Present; signature, event retry, payment/refund updates | Mock/source checks | `payment_events`, `checkout_sessions`, `payment_attempts`, `orders`, `refund_transactions`, `order_status_history`; concurrency columns/RPC | v7, ACTIVE | **PARTIAL**; local source requires absent event columns and failure RPC |
| `sync-razorpay-payment` | Present locally; legacy gateway reconciliation/capture | Coordinator tests cover core capture; no live sync integration | `orders`; `claim_legacy_order_payment_capture`, `release_legacy_order_payment_capture` and order claim columns | **Not listed remotely** | **BLOCKED** |
| `process-razorpay-refund` | Present; staff-controlled idempotent refund | Mock/source checks only | `staff_roles`, `orders`, `refund_transactions`, `order_requests`, `order_status_history`, `customer_notifications`, `audit_logs` | v2, ACTIVE | **PARTIAL**; no Test Mode refund verification |

Remote versions and presence come from a read-only `supabase functions list --remote=oiagnrfirvhvvjzlnvbo` query. The deployed bundle hashes are not treated as proof of source parity. No deployment was performed.

## 6. Database Migration Audit

### `supabase/migrations/20261130000002_checkout_payment_concurrency.sql`

Adds columns:

- `checkout_sessions`: `payment_attempt_sequence`, `pending_payment_attempt_number`, `pending_razorpay_receipt`, `order_creation_claim_token`, `order_creation_claimed_at`, `payment_capture_claim_token`, `payment_capture_claimed_at`, `capturing_razorpay_payment_id`.
- `orders`: `payment_capture_claim_token`, `payment_capture_claimed_at`, `capturing_razorpay_payment_id`.
- `payment_events`: `processing_status` (default `PROCESSED`) and `processing_started_at`.

Adds/replaces the `payment_events_processing_status_check` constraint to allow `PROCESSING` and `PROCESSED`. The migration creates no indexes and no tables. It defines eight RPCs:

1. `claim_checkout_order_creation`
2. `persist_checkout_payment_attempt`
3. `release_checkout_order_creation_claim`
4. `claim_checkout_payment_capture`
5. `release_checkout_payment_capture`
6. `record_checkout_payment_failure`
7. `claim_legacy_order_payment_capture`
8. `release_legacy_order_payment_capture`

All eight are `SECURITY DEFINER` with `SET search_path = pg_catalog, public, pg_temp`. Execute is revoked from `PUBLIC`, `anon`, and `authenticated`, and granted to `service_role`. Claim/persist/failure RPCs also check `auth.role()` for service role. Release RPC authorization relies on execute grants.

The migration uses `ADD COLUMN IF NOT EXISTS`, replaces the named check constraint, and `CREATE OR REPLACE FUNCTION`, making reapplication broadly idempotent. It does not intentionally update existing order/payment rows; new event status defaults existing rows to `PROCESSED` if the column was absent. The manual rollback comments drop the newly-added columns and functions; rollback after runtime use would discard values recorded in those fields.

**Production status:** Migration history lists versions through `20261130000001` as applied and `20261130000002` pending. A read-only catalog query found 0 of the checked concurrency columns and 0 of the 8 required RPCs. The migration is required by the current local checkout, verification, webhook, and admin-sync implementations.

Earlier dependencies include:

- `20261128000005_checkout_sessions_and_payment_attempts.sql`: checkout sessions/payment attempts and webhook event identity ledger.
- `20261128000007_harden_finalize_checkout_order.sql`: idempotent finalization against captured attempt and expected amount.
- `20261127000001_elavin_complete_ecommerce.sql`: `calculate_shipping_quote` and shipping data/config.
- `20261130000001_consolidated_order_requests_and_refunds.sql`: refund ledger and order-request refund model.

## 7. Payment Security Audit

- Order creation and verification use `SUPABASE_SERVICE_ROLE_KEY` server-side and verify the caller’s Supabase user; order creation blocks staff accounts from customer checkout.
- Refund processing checks authenticated caller identity and active staff role/permission before privileged mutations.
- Webhook signature is checked over the raw request body with `RAZORPAY_WEBHOOK_SECRET`; payment signature is checked server-side with the Razorpay key secret.
- Amount and currency are verified against server-persisted expected totals before finalization/reconciliation.
- The production function list reports `verify_jwt=false` for create, verify and webhook; source code performs manual user auth for create/verify, while webhook authenticates by Razorpay signature. Refund reports `verify_jwt=true` and also verifies caller/staff authorization.
- Required names referenced by local code: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_ANON_KEY` (refund), `RAZORPAY_KEY_ID` with `NEXT_PUBLIC_RAZORPAY_KEY_ID` fallback, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET` (webhook). Secret values were not included in this document.
- The project secret-name listing was previously checked without using values; current runtime validity/mode is not proven by the names alone.

## 8. Amount Calculation and GST Audit

Current server formula:

```text
gross merchandise paise = Σ(round(product.base_price × 100) × quantity)
payable paise = max(0, gross merchandise paise − validated coupon discount paise)
                 + validated shipping quote paise
```

For the requested example: ₹1,299 → 129,900 paise; shipping ₹120 → 12,000 paise; total ₹1,419 → **141,900 paise**. No extracted GST is added again. The test asserts this calculation and a mocked Razorpay `createOrder` dependency receiving 141,900.

Razorpay order amount is checked against the amount in the checkout claim before persistence and returned to frontend only after payment-attempt persistence. Verify, webhook, and sync compare the captured/gateway amount with the persisted estimated total converted to paise. The finalization migration checks captured attempt/order/session consistency.

**Limit:** the test invokes the shared coordinator with a mocked `createOrder`; it does not capture the outgoing HTTP request from a running Edge Function or prove the popup displayed ₹1,419 in a browser. Production amount equality is therefore **not verified**.

## 9. Test and Build Results

| Check | Result | Evidence / limitation |
|---|---|---|
| Focused payment tests | **PASS**, 17/17 | Executed `node --experimental-strip-types --test ...payment-order-coordinator.test.mjs ...payment-validation.test.mjs` during this audit. Tests are mocks/source checks. |
| `pnpm exec tsc --noEmit` | **PASS** | Executed during this audit. |
| Scoped ESLint on payment implementation files | **PASS** | Executed during this audit. |
| `pnpm run lint` | **FAIL** | One unrelated existing error: `src/app/(store)/account/orders/[orderId]/page.tsx:988`, `react/no-unescaped-entities`. |
| Production build | **PASS (last recorded run)** | Last run after the amount implementation completed successfully on 2026-11-30; not rerun during this audit-only turn to keep changes limited to this document. |
| Actual DB concurrency/RPC integration | **NOT TESTED** | Production migration is pending; no local Supabase container was started. |
| Razorpay Test Mode checkout/webhook/refund | **NOT TESTED** | No gateway transactions or refunds were initiated. |
| Production payment runtime | **NOT TESTED** | No deployment/runtime calls were made. |

## 10. Production Deployment Status

Read-only production evidence on 2026-12-01:

- Project ref resolves to `ecommerce-store` and is reported ACTIVE/healthy by the project listing.
- Applied migration history ends at `20261130000001`; `20261130000002` is pending.
- Checked concurrency columns: 0 present. Required concurrency RPCs: 0 present.
- Deployed payment functions: create v6, verify v6, webhook v7, refund v2. `sync-razorpay-payment` is missing remotely.
- Frontend hosting/deployment status cannot be established from Supabase function/migration metadata and was not queried elsewhere.
- Previous backup listing reported no available physical snapshots and PITR disabled. This audit did not modify backup settings or create a backup.

Do not deploy the local concurrency-dependent functions until the migration is safely applied and verified. Do not claim the frontend pricing correction is deployed.

## 11. Known Issues and Remaining Risks

1. **Critical deployment blocker:** local checkout/verification/webhook/sync source references RPCs and columns missing from production.
2. **Admin sync unavailable:** local `sync-razorpay-payment` is not deployed.
3. **No recovery checkpoint:** physical backup listing was empty; PITR was disabled in the prior read-only check. No backup was produced in this audit.
4. **No live payment verification:** all successful payment evidence is mocked or static.
5. **Checkout visual timing:** server pricing state is set immediately before modal opening; no browser evidence proves it paints before Razorpay opens.
6. **Webhook timestamp semantics:** `processed_at` is initialized during event claim, not only completion.
7. **Full lint gate:** unrelated account-order page lint error remains.
8. **History attribution limit:** Git was not used as prohibited by project instructions. This inventory reflects current source and prior task context; exact historical diff attribution cannot be independently reconstructed from the current files alone.
9. **Accounting display mismatch:** inclusive subtotal in checkout response and tax-exclusive `checkout_sessions.subtotal` are different fields by design/current implementation; confirm invoice and ledger presentation for coupon-discounted orders.

## 12. Recommended Next Development Tasks

1. Establish an encrypted, restore-tested recovery checkpoint outside the repository; do not enable PITR without billing approval.
2. Apply the pending migration only after checkpoint verification; read back all columns, RPC definitions, grants, search paths and before/after order/payment counts.
3. Deploy only `create-razorpay-order`, `verify-razorpay-payment`, `razorpay-webhook`, and `sync-razorpay-payment`; inspect remote versions and logs after each deployment. Keep refund v2 unless a required source change is identified.
4. Deploy the frontend checkout update and verify the server breakdown is visibly rendered before launching the Razorpay popup.
5. Run controlled Razorpay Test Mode scenarios for success, failure, dismissal, duplicate checkout, webhook retry, amount mismatch, admin sync and refund; retain evidence without live credentials or real funds.
6. Correct `processed_at` semantics and resolve the unrelated lint failure in separate reviewed work.

## 13. Final Audit Conclusion

**Overall readiness: BLOCKED for production rollout.** The local amount calculation and shared mock checks pass, and the earlier ₹21 mismatch has a code-supported root cause and local correction. Production schema dependencies remain absent, the admin sync function is missing, there is no verified recovery checkpoint, and no live Test Mode or runtime verification has occurred. Local test/build success does not establish production readiness.

### Status totals

Using 15 implementation/readiness tracks (pricing, shipping failure behavior, GST, order amount guard, session idempotency, attempt persistence, verification/capture, finalization, webhook signature, webhook retries, admin sync, refund processing, migration, deployment compatibility, and live Test Mode verification):

- **PASS:** 5 (local shipping fix, GST treatment, paise arithmetic, amount guard mocks, attempt persistence mock behavior)
- **PARTIAL:** 5 (checkout display, order-creation gateway flow, verification, webhook, refund)
- **FAIL:** 0
- **PENDING:** 3 (production function deployment, frontend deployment, Test Mode end-to-end)
- **BLOCKED:** 2 (migration-dependent production compatibility, verified recovery checkpoint)

These classifications do not mean the payment system is production-ready.

## 14. Coupon, Return, Refund and Order-Lifecycle Implementation Update (2026-12-01)

This amendment records local changes made after the read-only audit above. It does not replace the production deployment evidence or imply that any migration/function/frontend deployment occurred.

### Local implementation

- `create-razorpay-order` now calls `validate_coupon` with the declared SQL argument names `p_order_total` and `p_customer_id`. The prior names `p_subtotal` and `p_user_id` did not match the migration signature and caused the checkout coupon RPC to fail.
- The same function now records the validated coupon type/value, eligible product/category scope, original merchandise total, total discount and deterministic line/per-unit discount allocations in the server-generated order item JSON snapshot. Amount allocation and inclusive-GST extraction use integer paise; the discount is not added back to the amount due.
- The canonical invoice builder prefers persisted coupon allocations, then extracts included GST from the discounted line value in integer paise. Legacy invoices without allocations retain the historical proportional fallback.
- Customer order detail shows the original GST-inclusive merchandise subtotal, the coupon discount, shipping and final paid amount. Included GST is marked informational. The admin payment panel shows the applied coupon and discount.
- Customer return submission sends no calculated refund amount. A new database trigger derives the return line, quantity and coupon-adjusted refund from the immutable order item snapshot. The refund Edge Function requires a return refund to equal the persisted amount and submits the exact amount in paise.
- A new migration adds a service-role-only `reserve_razorpay_refund` RPC. It locks the order row, checks the captured payment and remaining balance, validates request/retry linkage and inserts the idempotency reservation before the Razorpay API call. Existing processing reservations can be retried with the same Razorpay idempotency key to recover uncertain responses. Gateway and database reconciliation errors return retryable responses.
- Return completion now routes through `complete_return_with_restock_safe`, which requires a positive refund to be fully reconciled before final completion and order read-only state. New return/cancellation/exchange request inserts are blocked by the database trigger only after the return and applicable refund are completed; pending requests/refunds do not meet that lock condition.
- The existing same-product/same-color/different-size exchange policy prices both sizes from the same product record, so the current supported exchange has no monetary difference to collect/refund. No alternate exchange payment path was added.
- No payment records, orders, historical migrations, Edge Functions, or production settings were removed or changed. No stale payment architecture document was confirmed obsolete, so none was deleted.

### New database migration

`supabase/migrations/20261201000001_coupon_refund_order_lifecycle.sql` adds two trigger functions and `public.reserve_razorpay_refund(...)`, plus `public.complete_return_with_restock_safe(...)`. All new privileged functions pin `search_path`; refund reservation execution is revoked from PUBLIC/anon/authenticated and granted to `service_role`. Return completion is granted to authenticated/service_role and checks the return QC permission. The migration also pins the delegated legacy restock RPC search path.

This migration has **not** been applied or executed against PostgreSQL. It depends on the already-pending `20261130000002_checkout_payment_concurrency.sql` in deployment order. SQL runtime, locking, permissions, RLS interaction and production data preservation remain unverified until a safe local restore/database is available.

For historical orders that have a coupon discount but predate per-line allocations, the database uses deterministic order-level proration from the stored order total; it does not consult current coupons/catalog prices. Old records do not contain enough information to reconstruct a product-specific coupon's eligible-item scope exactly. New purchases retain exact eligibility and unit allocations. This historical-data limitation requires finance review before any automated product-specific partial refund.

### Verification update

- Coupon allocation tests: **PASS, 4/4**, run directly with `node supabase/functions/_shared/coupon-allocation.test.mjs`.
- Payment/coordinator tests: **PASS, 17/17**, run directly with `node supabase/functions/_shared/payment-order-coordinator.test.mjs` after updating refund reservation and coupon snapshot assertions.
- Validation tests: **PASS, 2/2**, run directly with `node supabase/functions/_shared/payment-validation.test.mjs`.
- `pnpm exec tsc --noEmit`: **PASS** after the initial implementation; it must be rerun after the final edits.
- Node's `node --test <files>` runner could not spawn its child process in this Windows sandbox (`spawn EPERM`). Running each test module directly succeeded.
- PostgreSQL migration/RPC execution, complete refund gateway mocks, full lint, production build, Razorpay Test Mode and browser order-details interaction have not yet been verified in this amendment.

### Deployment and remaining blockers

- Production migration `20261130000002_checkout_payment_concurrency.sql` is still pending; the new lifecycle migration must follow it. The latest recorded production catalog check found its required objects absent.
- The prior recovery check found no listed physical snapshots and PITR disabled. A requested encrypted logical backup with a successful isolated restore was not achieved because the local Docker engine was unavailable and the configured temporary storage was not encrypted. No production migration or dependent Edge Function deployment is safe until a verified recovery checkpoint exists.
- The modified local Edge Functions are `create-razorpay-order` and `process-razorpay-refund`. No Edge Function was deployed. Previously verified remote inventory remains create v6, verify v6, webhook v7, refund v2, with `sync-razorpay-payment` absent; this turn did not re-query remote deployment state.
- The frontend changes are local only; no Vercel deployment or Razorpay Test Mode payment/refund was performed.

**Updated readiness: PARTIAL locally; BLOCKED for production deployment and end-to-end finance verification.** The coupon RPC argument mismatch is code-confirmed and corrected locally. No exact production runtime error or successful remote migration/deployment can be claimed without the recovery prerequisite and post-deployment checks.

## 15. Final Local Validation and Lifecycle Migration Review (2026-12-01)

This section supersedes the pending local verification items in Section 14. It records current local results and two additional defects found during static review of the new migration. It does not represent PostgreSQL execution or production deployment.

### Additional migration corrections

- The completed-return guard previously ran only after the trigger returned early for non-RETURN requests. It now evaluates a settled completed return before that early return, so subsequent cancellation and exchange request inserts are rejected too. Customer order updates are already denied by the established `orders` RLS policy; customer order-request updates are denied by the established staff-only update policy.
- Partial-quantity returns now include deterministic per-unit gross paise remainders instead of truncating `line_total / quantity` and under-refunding fractional-paise allocations.
- The safe return completion wrapper previously changed callback-completed requests to `INSPECTED`, a status rejected by the retained `complete_return_with_restock` RPC. It now normalizes intermediate states outside that RPC's accepted set to `APPROVED` inside the transaction before delegation.

These are static code corrections. The migration still requires execution against an isolated PostgreSQL restore before production use.

### Final local checks

| Check | Result | Evidence / limitation |
|---|---|---|
| Coupon allocation tests | **PASS, 4/4** | Direct execution of `coupon-allocation.test.mjs`; integer paise, eligibility, remainder and GST-inclusive extraction. |
| Payment coordinator tests | **PASS, 17/17** | Direct execution of `payment-order-coordinator.test.mjs`; includes source assertions for coupon persistence, refund reservation and the reviewed migration corrections. |
| Payment validation tests | **PASS, 2/2** | Direct execution of `payment-validation.test.mjs`. |
| Combined focused tests | **PASS, 23/23** | Modules run directly because Node's `--test` child-process runner is blocked by this Windows sandbox (`spawn EPERM`). |
| `pnpm exec tsc --noEmit` | **PASS** | Completed successfully on the current local implementation. |
| `pnpm run lint` | **PASS** | Full repository ESLint run completed with exit code 0. |
| `pnpm run build` | **PASS** | Initial sandbox run hit `spawn EPERM`; the same command was retried with local compiler-process permission and completed, compiling and generating 112 pages. |
| Migration/RPC execution | **NOT VERIFIED** | No local PostgreSQL service available; Docker is prohibited by the task. No remote migration was attempted. |
| Razorpay Test Mode flows | **NOT RUN** | No gateway transactions, refunds, or production runtime changes were performed. |

### Deployment gate and remaining work

- The encrypted logical backup and isolated restore checkpoint required by the preceding deployment task still do not exist. Local Docker is unavailable/prohibited, and no safe restore target has been established. The migration must not be applied remotely until this prerequisite is satisfied.
- The migration-list command was blocked before reading history because the Supabase CLI could not write its telemetry temp file under the user profile (`PermissionDenied`). Previously recorded remote migration/catalog evidence remains historical, not a fresh verification.
- A fresh read-only production Edge Function inventory confirmed the correct project and reported `create-razorpay-order` v6 ACTIVE, `verify-razorpay-payment` v6 ACTIVE, `razorpay-webhook` v7 ACTIVE, and `process-razorpay-refund` v2 ACTIVE; `sync-razorpay-payment` is absent. No function was deployed.
- `20261201000001_coupon_refund_order_lifecycle.sql` depends on the pending `20261130000002_checkout_payment_concurrency.sql`; neither migration was applied. The lifecycle migration must be reviewed and integration-tested on a verified isolated restore before production migration or dependent function deployment.
- No code, migration, database object, order, payment, refund record, secret, or Edge Function was removed. No implementation was classified as safe to delete during this task.
- Exchange remains the existing same-product/same-color/different-size policy and does not have a cash collection or refund difference flow because supported sizes share the product price. No new exchange pricing policy was introduced.

**Final disposition: local implementation and requested local checks PASS; production migration, function/frontend deployment, and Razorpay Test Mode verification BLOCKED by the missing encrypted restore-tested recovery checkpoint.**

## 16. Authorized Production Migration and Edge Function Deployment (2026-12-01)

The user explicitly authorized applying the two pending migrations and deploying the five payment Edge Functions without a backup prerequisite. This section supersedes the prior migration/function deployment blocker; it does not claim payment-flow verification.

### Database migrations

The Supabase CLI authenticated successfully and confirmed project `oiagnrfirvhvvjzlnvbo` (`ecommerce-store`, production). Immediately before application, migration history showed exactly these two pending migrations and no other pending local versions:

1. `20261130000002_checkout_payment_concurrency.sql`
2. `20261201000001_coupon_refund_order_lifecycle.sql`

`supabase db push --linked --yes` applied both in that order. A subsequent migration-list query recorded both as applied. Read-only catalog verification confirmed all 8 checkout concurrency columns, all 3 order capture columns, both payment-event processing columns, all 8 concurrency RPCs, and all 4 lifecycle functions. The processing-status check constraint exists and is valid. Payment-event deduplication and payment-attempt/refund idempotency unique indexes are present.

All listed RPCs are `SECURITY DEFINER` with `search_path=pg_catalog, public, pg_temp`. The eight concurrency RPCs and `reserve_razorpay_refund` are executable by `service_role` and not by `anon`/`authenticated`; `complete_return_with_restock_safe` is available to authenticated/service-role callers and checks QC permission. Existing RLS is enabled for orders, checkout sessions, attempts, events, order requests, and refunds. Refund ledger insert/update/delete policies deny client writes; customer request and order access remains scoped by RLS and order-request triggers.

The two trigger-only SECURITY DEFINER functions (`set_order_request_return_snapshot` and `preserve_order_request_refund_snapshot`) inherit default EXECUTE grants to `PUBLIC`. They return `trigger` and cannot be invoked as ordinary RPC functions; their intended execution is through the installed triggers. This is recorded as a privilege-hardening observation, not a demonstrated direct-call bypass.

Read-only before/after counts were unchanged: 8 orders, 31 payment attempts, 28 payment events, and 3 refund transactions. No records were deleted or modified by the migrations.

### Edge Function deployment

Each function was deployed individually through `--use-api` to the verified project. Remote status/version verification reported:

| Function | Remote status | Version | JWT verification |
|---|---:|---:|---:|
| `create-razorpay-order` | ACTIVE | 7 | false (preserved) |
| `verify-razorpay-payment` | ACTIVE | 7 | false (preserved) |
| `razorpay-webhook` | ACTIVE | 8 | false (preserved) |
| `process-razorpay-refund` | ACTIVE | 3 | true (preserved) |
| `sync-razorpay-payment` | ACTIVE | 1 | true (new function; requires JWT) |

`supabase/config.toml` now states those per-function JWT settings explicitly so future targeted deployments retain the same behavior. No `--no-verify-jwt` or prune option was used. The function versions were checked in the remote function list after deployments.

### Runtime observations and payment test gate

Recent Supabase logs after the order-creation deployment show 6 `OPTIONS` preflights with HTTP 200 and 6 `POST` checkout requests with HTTP 409. Checkout uses 409 for expected conflict states (existing pending verification, busy claim, changed session, or state conflict), but log metadata does not retain the response body, so the specific branch is unknown. These requests were not initiated by this deployment task, and their payloads were not inspected. Aggregate order/payment/refund counts remained unchanged after deployment. No runtime-level error entries were found in the queried window. The other four newly deployed functions had no invocation entries in that window. Deployment itself is not a payment-flow test.

The required remote secret names are present, without reading or printing values. The local frontend key ID has an `rzp_test_` prefix. The remote Edge Function `RAZORPAY_KEY_ID` mode cannot be determined from the Supabase secret-name listing, so no checkout order, modal, payment, refund, exchange, or sync test was initiated. This is the remaining Test Mode safety gate.

The frontend/Vercel deployment was not part of this Supabase deployment request and was not performed. Therefore live customer order-detail coupon display and the Razorpay popup's displayed amount are not verified here. The local pricing tests previously passed, but they do not prove the deployed browser display or remote gateway amount.

**Current disposition:** both migrations and all five Edge Functions are deployed and remotely verified. Production payment flows and Razorpay Test Mode remain unverified until the remote Razorpay key mode is confirmed without exposing its value. No real payment or refund was initiated.
