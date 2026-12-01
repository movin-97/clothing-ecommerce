export const RETURN_EXCHANGE_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

export interface ReturnExchangeEligibility {
  eligible: boolean;
  expired: boolean;
  deadline: number | null;
}

export function getReturnExchangeEligibility(
  orderStatus: string,
  deliveredAt: string | null | undefined,
  now = Date.now()
): ReturnExchangeEligibility {
  if (now <= 0 || orderStatus !== 'DELIVERED' || !deliveredAt) {
    return { eligible: false, expired: false, deadline: null };
  }
  const deliveredTime = Date.parse(deliveredAt);
  if (!Number.isFinite(deliveredTime)) {
    return { eligible: false, expired: false, deadline: null };
  }
  const deadline = deliveredTime + RETURN_EXCHANGE_WINDOW_MS;
  const expired = now >= deadline;
  return { eligible: !expired, expired, deadline };
}
