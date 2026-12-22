// ==============================================================================
// ELAVIN FASHION HUB — Shared Exact-Origin CORS Helper for Edge Functions
// Strictly honors ALLOWED_ORIGIN (no wildcards, no automatic www/extra domains).
// Staging: ALLOWED_ORIGIN=https://elavinfashionhub.elavintechsolution.in
// ==============================================================================

const DEFAULT_EXACT_ORIGIN = 'https://elavinfashionhub.elavintechsolution.in';

function getAllowedOrigins(): string[] {
  const raw = Deno.env.get('ALLOWED_ORIGIN') || Deno.env.get('ALLOWED_ORIGINS') || '';
  const configured = raw
    .split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter((o) => Boolean(o) && o !== '*');

  if (configured.length > 0) {
    return configured;
  }

  return [DEFAULT_EXACT_ORIGIN];
}

export function buildCorsHeaders(
  req: Request,
  extraHeaders: Record<string, string> = {}
): Record<string, string> {
  const origin = (req.headers.get('Origin') || '').trim().replace(/\/+$/, '');
  const allowedOrigins = getAllowedOrigins();
  const matchedOrigin = origin && allowedOrigins.includes(origin) ? origin : allowedOrigins[0];

  return {
    'Access-Control-Allow-Origin': matchedOrigin,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Vary': 'Origin',
    ...extraHeaders,
  };
}
