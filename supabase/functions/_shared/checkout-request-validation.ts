export interface CheckoutValidationIssue {
  code: string;
  message: string;
}

export function validateCheckoutRequest(payload: unknown): CheckoutValidationIssue | null {
  if (!payload || typeof payload !== 'object') {
    return { code: 'INVALID_PAYLOAD', message: 'Checkout request could not be read. Please retry.' };
  }
  const body = payload as Record<string, unknown>;
  if (typeof body.checkoutSessionId !== 'string' || !body.checkoutSessionId.trim()) {
    return { code: 'MISSING_CHECKOUT_SESSION', message: 'Checkout session is missing. Refresh checkout and try again.' };
  }
  if (!body.deliveryAddress || typeof body.deliveryAddress !== 'object' || Array.isArray(body.deliveryAddress)) {
    return { code: 'MISSING_DELIVERY_ADDRESS', message: 'Choose a delivery address before placing your order.' };
  }
  if (!Array.isArray(body.items) || body.items.length === 0) {
    return { code: 'EMPTY_ORDER', message: 'Your bag is empty. Add an item before placing your order.' };
  }
  return null;
}

export function hasInsufficientStock(available: number | undefined, requested: number): boolean {
  return available !== undefined && available < requested;
}
