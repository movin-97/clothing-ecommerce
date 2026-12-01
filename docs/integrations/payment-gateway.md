# Razorpay Payment Gateway Integration

This document describes the current Supabase Edge Function implementation in this repository. Historical Firebase, Cloud Functions, Node SDK adapter, and Next.js Server Action descriptions are not the active payment architecture.

## Active customer checkout

1. `src/app/(store)/checkout/CheckoutClientView.tsx` calls `createRazorpayOrder` when the customer chooses **Place Order & Pay**.
2. `src/features/checkout/services/checkout-service.ts` invokes `create-razorpay-order` through the Supabase browser client.
3. `supabase/functions/create-razorpay-order/index.ts` authenticates the customer, validates catalog and inventory data, computes the authoritative amount, creates or reuses a `checkout_sessions` row, calls the Razorpay Orders REST API, and records a `payment_attempts` row.
4. The browser initializes Razorpay Checkout with the returned gateway order ID, amount, currency, and public key ID.
5. The success handler invokes `verify-razorpay-payment`. That function validates the HMAC signature, verifies the payment and amount with Razorpay, and only finalizes a captured payment.
6. `finalize_checkout_order` in `supabase/migrations/20261128000007_harden_finalize_checkout_order.sql` requires a matching captured payment attempt and finalizes the order/session idempotently.
7. `razorpay-webhook` verifies the raw body signature and uses `payment_events` to deduplicate events. Capture webhooks provide an asynchronous reconciliation path if the browser flow does not complete.

Dismissed or failed Checkout attempts are sent to `verify-razorpay-payment` in reconciliation mode. Razorpay is queried before an attempt is recorded as cancelled or failed.

## Additional payment operations

- `process-razorpay-refund` is invoked by admin finance services to create or retry authorized refunds. It records `refund_transactions` and updates order/request records. Refund webhooks are handled by `razorpay-webhook`.
- `sync-razorpay-payment` is invoked by admin finance services for legacy order reconciliation. It remains separate from checkout-session verification because it accepts a legacy `orderId` and updates the corresponding `orders` row.

## Database records and idempotency

- `checkout_sessions` stores the customer checkout snapshot, current Razorpay order, and finalization status.
- `payment_attempts` stores each gateway attempt and its Razorpay order/payment IDs.
- `orders` is created by `finalize_checkout_order` after capture is confirmed in the current checkout-session flow. Legacy reconciliation paths can update pre-existing orders directly.
- `payment_events` is the webhook event ledger.
- `refund_transactions` stores refund attempts and results.

The finalization RPC is idempotent for an already-finalized checkout session and checks that the captured attempt matches the session, order, payment, amount, and currency. Webhook events are recorded before event processing so duplicate deliveries can be suppressed; if order finalization fails, the webhook releases the event ledger row and returns a retryable server error.

## Function environment

Edge Functions use `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` for trusted database access. Razorpay API calls use `RAZORPAY_KEY_ID` (with `NEXT_PUBLIC_RAZORPAY_KEY_ID` as a compatible key-ID fallback) and `RAZORPAY_KEY_SECRET`. The webhook additionally requires `RAZORPAY_WEBHOOK_SECRET` for raw-body HMAC verification. Key ID is an identifier; key and webhook secrets must remain server-side. No secret values belong in this document or browser code.

The browser Supabase client uses `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`. The browser Razorpay Checkout key ID is public and may use `NEXT_PUBLIC_RAZORPAY_KEY_ID`.

## Operational boundaries

- Razorpay is the sole payment gateway.
- Do not create payments or set paid status in the browser.
- Do not deploy functions, change production secrets, or mutate production data as part of local code review.
- The repository records local function source. Deployment presence and deployed secret configuration must be checked against the intended Supabase project separately.
