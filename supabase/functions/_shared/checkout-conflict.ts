export const checkoutConflictCodes = {
  ORDER_RECONCILIATION_REQUIRED: 'ORDER_RECONCILIATION_REQUIRED',
  PAYMENT_VERIFICATION_REQUIRED: 'PAYMENT_VERIFICATION_REQUIRED',
  CHECKOUT_BUSY: 'CHECKOUT_BUSY',
  CHECKOUT_SESSION_CONFLICT: 'CHECKOUT_SESSION_CONFLICT',
  CHECKOUT_CHANGED: 'CHECKOUT_CHANGED',
  GATEWAY_PAYMENT_REQUIRES_VERIFICATION: 'GATEWAY_PAYMENT_REQUIRES_VERIFICATION',
  CHECKOUT_STATE_CHANGED: 'CHECKOUT_STATE_CHANGED',
} as const;

export type CheckoutConflictCode = keyof typeof checkoutConflictCodes;

const safeConflictFields = new Set([
  'items',
  'brand_id',
  'delivery_address',
  'subtotal',
  'coupon_code',
  'discount_amount',
  'shipping_fee',
  'shipping_state',
  'shipping_pincode',
  'tax_amount',
  'tax_rate',
  'estimated_total',
  'currency',
]);

export function createCheckoutConflictResponse(
  code: CheckoutConflictCode,
  message: string,
  options: {
    verificationRequired?: boolean;
    checkoutSessionId?: string;
    razorpayOrderId?: string;
    conflictFields?: readonly string[];
    traceId?: string;
  } = {}
): Response {
  const traceId = options.traceId ?? crypto.randomUUID();
  const conflictFields = options.conflictFields?.filter((field) => safeConflictFields.has(field));
  console.warn(JSON.stringify({
    event: 'checkout.conflict',
    code,
    traceId,
    ...(conflictFields?.length ? { conflictFields } : {}),
  }));

  return new Response(JSON.stringify({
    error: message,
    code,
    traceId,
    ...(options.verificationRequired ? { verificationRequired: true } : {}),
    ...(options.checkoutSessionId ? { checkoutSessionId: options.checkoutSessionId } : {}),
    ...(options.razorpayOrderId ? { razorpayOrderId: options.razorpayOrderId } : {}),
    ...(conflictFields?.length ? { conflictFields } : {}),
  }), {
    status: 409,
    headers: { ...corsHeadersForConflict, 'Content-Type': 'application/json' },
  });
}

const corsHeadersForConflict = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};
