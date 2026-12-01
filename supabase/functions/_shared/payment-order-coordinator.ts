export interface GatewayOrderRecord {
  id: string;
  receipt: string;
  amount: number;
  currency: string;
}

import { rupeesToPaise } from './checkout-money.ts';

export type CheckoutOrderClaim =
  | { state: 'BUSY' | 'SESSION_CONFLICT' }
  | { state: 'CHECKOUT_CHANGED'; conflict_fields?: string[] }
  | { state: 'VERIFY'; session_id: string; razorpay_order_id: string; payment_status: string }
  | { state: 'PAID'; order_id: string | null; session_id: string }
  | {
      state: 'CLAIMED';
      mode: 'CREATE' | 'REUSE';
      session_id: string;
      claim_token: string;
      attempt_number: number;
      receipt: string | null;
      current_razorpay_order_id: string | null;
      amount: number;
      currency: string;
      finalized_order_id: string | null;
    };

export interface PaymentOrderCoordinatorDependencies {
  findByReceipt(receipt: string): Promise<GatewayOrderRecord | null>;
  createOrder(input: { receipt: string; amount: number; currency: string }): Promise<GatewayOrderRecord>;
  persistAttempt(input: {
    sessionId: string;
    claimToken: string;
    attemptNumber: number;
    orderId: string;
    amount: number;
    currency: string;
  }): Promise<boolean>;
}

export type PaymentOrderResult =
  | { state: 'BUSY' | 'SESSION_CONFLICT' | 'CHECKOUT_CHANGED' | 'VERIFY' }
  | { state: 'PAID'; orderId: string | null }
  | { state: 'READY'; order: GatewayOrderRecord; attemptNumber: number };

function assertGatewayOrder(
  order: GatewayOrderRecord,
  expected: { receipt: string | null; amount: number; currency: string }
): void {
  if (!order.id || order.amount !== expected.amount) {
    throw new Error('Razorpay order does not match the checkout amount.');
  }
  if (order.currency.toUpperCase() !== expected.currency.toUpperCase()) {
    throw new Error('Razorpay order does not match the checkout currency.');
  }
  if (expected.receipt && order.receipt !== expected.receipt) {
    throw new Error('Razorpay order does not match the checkout receipt.');
  }
}

/** Returns a gateway order only after its payment_attempts row is durably persisted. */
export async function obtainPersistedPaymentOrder(
  claim: CheckoutOrderClaim,
  dependencies: PaymentOrderCoordinatorDependencies,
  existingOrder?: GatewayOrderRecord
): Promise<PaymentOrderResult> {
  if (claim.state === 'BUSY' || claim.state === 'SESSION_CONFLICT' || claim.state === 'CHECKOUT_CHANGED' || claim.state === 'VERIFY') {
    return claim;
  }
  if (claim.state === 'PAID') return { state: 'PAID', orderId: claim.order_id };

  let order: GatewayOrderRecord | null = null;
  if (claim.mode === 'REUSE') {
    if (!existingOrder || existingOrder.id !== claim.current_razorpay_order_id) {
      throw new Error('Existing Razorpay order could not be verified.');
    }
    order = existingOrder;
  } else {
    if (!claim.receipt) throw new Error('Checkout receipt reservation is missing.');
    order = await dependencies.findByReceipt(claim.receipt);
    if (!order) {
      try {
        order = await dependencies.createOrder({
          receipt: claim.receipt,
          amount: rupeesToPaise(claim.amount),
          currency: claim.currency,
        });
      } catch (createError) {
        // A network/duplicate-receipt response can mean Razorpay created the
        // order but the caller did not receive its ID. Resolve by receipt.
        order = await dependencies.findByReceipt(claim.receipt);
        if (!order) throw createError;
      }
    }
  }

  if (!order) throw new Error('Razorpay order could not be confirmed.');

  assertGatewayOrder(order, {
    receipt: claim.mode === 'CREATE' ? claim.receipt : null,
    amount: rupeesToPaise(claim.amount),
    currency: claim.currency,
  });

  const persisted = await dependencies.persistAttempt({
    sessionId: claim.session_id,
    claimToken: claim.claim_token,
    attemptNumber: claim.attempt_number,
    orderId: order.id,
    amount: claim.amount,
    currency: claim.currency,
  });
  if (!persisted) throw new Error('Payment attempt could not be saved. Please retry checkout.');

  return { state: 'READY', order, attemptNumber: claim.attempt_number };
}
