// ==============================================================================
// ELAVIN FASHION HUB — Pure Multi-Item Return & Exchange Eligibility Engine
// Shared across customer order pages and automated regression tests.
// ==============================================================================

export interface ReturnExchangeEligibilityResult {
  eligible: boolean;
  expired: boolean;
  deadline: Date | null;
}

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export function getReturnExchangeEligibility(
  orderStatus: string,
  deliveredAt: string | null | undefined,
  nowMs: number = Date.now(),
  windowDays: number = 7
): ReturnExchangeEligibilityResult {
  if (orderStatus !== 'DELIVERED' || !deliveredAt) {
    return { eligible: false, expired: false, deadline: null };
  }
  const deliveredMs = new Date(deliveredAt).getTime();
  if (Number.isNaN(deliveredMs)) {
    return { eligible: false, expired: false, deadline: null };
  }
  const windowMs = windowDays > 0 ? windowDays * 24 * 60 * 60 * 1000 : SEVEN_DAYS_MS;
  const deadlineMs = deliveredMs + windowMs;
  const deadline = new Date(deadlineMs);
  const expired = nowMs > deadlineMs;
  return {
    eligible: !expired,
    expired,
    deadline,
  };
}

export interface EligibilityOrderItem {
  sku: string;
  selectedSize?: string;
  quantity: number;
}

export interface EligibilityRequestItem {
  sku: string;
  selectedSize?: string;
  quantity?: number;
}

export interface EligibilityOrderRequest {
  id: string;
  requestType: 'CANCELLATION' | 'RETURN' | 'EXCHANGE';
  status: string;
  refundAmount: number;
  items: EligibilityRequestItem[];
}

export interface EligibilityRefund {
  orderRequestId: string | null;
  status: string;
  amount: number;
}

export interface ItemEligibilityStatus {
  sku: string;
  selectedSize: string;
  eligibleForReturn: boolean;
  eligibleForExchange: boolean;
  reason?: string;
}

const UNRESOLVED_STATUSES = new Set([
  'PENDING',
  'REQUESTED',
  'UNDER_REVIEW',
  'APPROVED',
  'PROCESSING',
  'PICKUP_SCHEDULED',
  'IN_TRANSIT',
]);

function sameLineItem(a: { sku: string; selectedSize?: string }, b: { sku: string; selectedSize?: string }): boolean {
  return (
    a.sku.trim().toUpperCase() === b.sku.trim().toUpperCase() &&
    (a.selectedSize || '').trim().toUpperCase() === (b.selectedSize || '').trim().toUpperCase()
  );
}

function isRequestRefundSettled(
  request: EligibilityOrderRequest,
  refunds: EligibilityRefund[]
): boolean {
  if (request.refundAmount <= 0) return true;
  const settled = refunds
    .filter((r) => r.orderRequestId === request.id && r.status === 'SUCCESSFUL')
    .reduce((sum, r) => sum + r.amount, 0);
  return settled >= request.refundAmount - 0.01;
}

export function evaluateOrderItemsEligibility(params: {
  orderStatus: string;
  withinReturnWindow: boolean;
  items: EligibilityOrderItem[];
  requests: EligibilityOrderRequest[];
  refunds: EligibilityRefund[];
}): {
  items: ItemEligibilityStatus[];
  anyEligible: boolean;
  allLocked: boolean;
} {
  if (params.orderStatus === 'RETURNED') {
    return {
      items: params.items.map((item) => ({
        sku: item.sku,
        selectedSize: item.selectedSize || '',
        eligibleForReturn: false,
        eligibleForExchange: false,
        reason: 'Order already returned.',
      })),
      anyEligible: false,
      allLocked: true,
    };
  }

  const statuses: ItemEligibilityStatus[] = params.items.map((item) => {
    if (params.orderStatus !== 'DELIVERED' || !params.withinReturnWindow) {
      return {
        sku: item.sku,
        selectedSize: item.selectedSize || '',
        eligibleForReturn: false,
        eligibleForExchange: false,
        reason: 'Outside return window.',
      };
    }

    const matching = params.requests.filter((req) =>
      req.items.some((ri) => sameLineItem(ri, item))
    );

    const hasPending = matching.some(
      (req) =>
        (req.requestType === 'RETURN' || req.requestType === 'EXCHANGE') &&
        UNRESOLVED_STATUSES.has(req.status.toUpperCase())
    );
    if (hasPending) {
      return {
        sku: item.sku,
        selectedSize: item.selectedSize || '',
        eligibleForReturn: false,
        eligibleForExchange: false,
        reason: 'A return or exchange request is already in progress.',
      };
    }

    const refundedQty = matching
      .filter(
        (req) =>
          req.requestType === 'RETURN' &&
          req.status.toUpperCase() === 'COMPLETED' &&
          isRequestRefundSettled(req, params.refunds)
      )
      .reduce((sum, req) => {
        const line = req.items.find((ri) => sameLineItem(ri, item));
        return sum + (line?.quantity ?? item.quantity);
      }, 0);

    if (refundedQty >= item.quantity) {
      return {
        sku: item.sku,
        selectedSize: item.selectedSize || '',
        eligibleForReturn: false,
        eligibleForExchange: false,
        reason: 'Return completed and refund settled.',
      };
    }

    const hasCompletedExchange = matching.some(
      (req) =>
        req.requestType === 'EXCHANGE' &&
        req.status.toUpperCase() === 'COMPLETED'
    );
    if (hasCompletedExchange) {
      return {
        sku: item.sku,
        selectedSize: item.selectedSize || '',
        eligibleForReturn: false,
        eligibleForExchange: false,
        reason: 'Exchange already completed for this item.',
      };
    }

    return {
      sku: item.sku,
      selectedSize: item.selectedSize || '',
      eligibleForReturn: true,
      eligibleForExchange: true,
    };
  });

  const anyEligible = statuses.some((s) => s.eligibleForReturn || s.eligibleForExchange);
  return {
    items: statuses,
    anyEligible,
    allLocked: !anyEligible,
  };
}
