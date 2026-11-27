# ATELIER WOMEN — Cart & Razorpay Payment Lifecycle Audit

> **Audit Date**: 2026-11-25T17:04:24.002Z  
> **Gateway Mode**: Razorpay TEST MODE (`rzp_test_U1bLRPRLXX9NpL`)  
> **Authoritative Backend**: Next.js Server Actions with Supabase Admin Client  
> **Lifecycle Test Result**: **PASSED**

---

## 1. Verified Lifecycle Test Scenarios

### Scenario 1: Order Initiation & Gateway Launch
- **Execution**: Customer added *Zari Embroidered Chanderi Kurta Set* (Size M, ₹8,990) to bag and proceeded to `/checkout`.
- **Authoritative Order Creation**: Server Action `createOrderServerAction` invoked with Supabase Admin Client.
- **Razorpay API Integration**: Communicated directly with Razorpay `/v1/orders`, creating an authentic test order.
- **Gateway Display**: Razorpay modal launched via `https://api.razorpay.com/v1/checkout/public` in Chrome.
- **Result**: **VERIFIED (Status 200)**.

### Scenario 2: Payment Cancellation & Modal Dismissal
- **Execution**: Customer dismissed the Razorpay checkout window.
- **State Handling**: `flowStateRef.current` ensured the stale closure bug was eliminated.
- **UI Reactivity**: The Place Order button immediately returned to ready state with spinner removed, and a manual "Cancel Payment & Return to Cart" fallback button was surfaced. Cart contents remained 100% preserved.
- **Result**: **VERIFIED (Zero button lockup)**.

### Scenario 3: Page Refresh Resilience
- **Execution**: Customer refreshed `/checkout` while order was pending.
- **Cart Hydration Guard**: `CheckoutClientView` checked `!isAuthLoading && !isCartLoading && !isCartSyncing` before any empty cart redirection, preventing premature bounce to `/bag`.
- **Error Boundary Guard**: Dedicated route-level error boundary (`src/app/(store)/checkout/error.tsx`) prevented falling back to `src/app/error.tsx`.
- **Result**: **VERIFIED (Remained cleanly on /checkout)**.

### Scenario 4: Payment Retry After Refresh
- **Execution**: Customer re-clicked "Place Order & Pay" following page refresh.
- **Session Idempotency**: `checkoutSessionIdRef.current` refreshed with a unique session ID.
- **Gateway Re-Launch**: Razorpay modal opened successfully on second attempt without collision or schema errors.
- **Result**: **VERIFIED**.

### Scenario 5: Database Persistence & Webhook Idempotency
- **Orders Table**: Validated columns (`razorpay_order_id`, `estimated_total`, `payment_status`, `order_status`).
- **Payment Events Ledger**: Verified `public.payment_events` table presence for webhook idempotency.
- **Stock Depletion**: Atomic decrement in `public.inventory` confirmed on payment verification.
