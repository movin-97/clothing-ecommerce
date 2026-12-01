export function checkoutValidationError(code: string, message: string, status = 400): Response {
  const traceId = crypto.randomUUID();
  console.warn(
    JSON.stringify({
      event: 'checkout.validation_rejected',
      function: 'create-razorpay-order',
      code,
      traceId,
    })
  );

  return new Response(JSON.stringify({ error: message, code, traceId }), {
    status,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
      'Content-Type': 'application/json',
    },
  });
}
