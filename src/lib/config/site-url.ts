const LOCAL_DEV_FALLBACK_URL = 'http://localhost:3000';

function isLocalhostHostname(hostname: string): boolean {
  const normalized = hostname.toLowerCase();
  return (
    normalized === 'localhost' ||
    normalized === '127.0.0.1' ||
    normalized === '[::1]' ||
    normalized.endsWith('.localhost')
  );
}

function normalizeHttpUrl(rawUrl: string, allowLocalhost: boolean): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  const candidate =
    trimmed.startsWith('http://') || trimmed.startsWith('https://')
      ? trimmed
      : `https://${trimmed}`;

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    if (!allowLocalhost && isLocalhostHostname(parsed.hostname)) {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

/**
 * Validates and sanitizes an internal relative redirect path to prevent open-redirect attacks.
 * Rejects external origins, protocol-relative URLs (`//`), backslashes, and non-path strings.
 */
export function sanitizeInternalRedirectPath(
  rawNext: string | null | undefined,
  fallback = '/account'
): string {
  const safeFallback =
    fallback.startsWith('/') && !fallback.startsWith('//') && !fallback.includes('\\')
      ? fallback
      : '/account';

  if (!rawNext) return safeFallback;

  const trimmed = rawNext.trim();
  if (!trimmed) return safeFallback;
  if (!trimmed.startsWith('/')) return safeFallback;
  if (trimmed.startsWith('//') || trimmed.startsWith('/\\')) return safeFallback;
  if (trimmed.includes('\\')) return safeFallback;

  // Reject ASCII control characters or embedded schemes
  for (let i = 0; i < trimmed.length; i += 1) {
    if (trimmed.charCodeAt(i) < 32) {
      return safeFallback;
    }
  }

  try {
    const base = 'https://internal.invalid';
    const resolved = new URL(trimmed, base);
    if (resolved.origin !== base) {
      return safeFallback;
    }
    return `${resolved.pathname}${resolved.search}${resolved.hash}`;
  } catch {
    return safeFallback;
  }
}

/**
 * Resolves the canonical application origin without hardcoding any deployment domain.
 *
 * Resolution priority:
 * 1. `NEXT_PUBLIC_SITE_URL` (primary canonical domain configured per environment)
 * 2. Vercel Preview URL (`NEXT_PUBLIC_VERCEL_URL` / `VERCEL_URL`) when `VERCEL_ENV === 'preview'`
 * 3. Browser `window.location.origin` (non-localhost in production; any origin in development)
 * 4. `http://localhost:3000` strictly in non-production environments
 */
export function getSiteUrl(): string {
  const isProduction = process.env.NODE_ENV === 'production';

  const configuredSiteUrl = process.env.NEXT_PUBLIC_SITE_URL;
  if (configuredSiteUrl) {
    const normalized = normalizeHttpUrl(configuredSiteUrl, !isProduction);
    if (normalized) {
      return normalized;
    }
    throw new Error(
      'Invalid NEXT_PUBLIC_SITE_URL configuration. Expected a valid http(s) URL (non-localhost in production).'
    );
  }

  const vercelEnv = process.env.NEXT_PUBLIC_VERCEL_ENV || process.env.VERCEL_ENV;
  const vercelUrl = process.env.NEXT_PUBLIC_VERCEL_URL || process.env.VERCEL_URL;
  if (vercelEnv === 'preview' && vercelUrl) {
    const normalizedPreview = normalizeHttpUrl(vercelUrl, false);
    if (normalizedPreview) {
      return normalizedPreview;
    }
  }

  if (typeof window !== 'undefined' && window.location?.origin) {
    const normalizedBrowserOrigin = normalizeHttpUrl(window.location.origin, !isProduction);
    if (normalizedBrowserOrigin) {
      return normalizedBrowserOrigin;
    }
  }

  if (!isProduction) {
    return LOCAL_DEV_FALLBACK_URL;
  }

  throw new Error(
    'NEXT_PUBLIC_SITE_URL is required in production to construct authentication redirect URLs.'
  );
}

/**
 * Builds the canonical Supabase Auth callback URL (`/auth/callback`) with a sanitized internal `next` path.
 */
export function buildAuthCallbackUrl(nextPath = '/account'): string {
  const siteUrl = getSiteUrl();
  const safeNext = sanitizeInternalRedirectPath(nextPath, '/account');
  const callbackUrl = new URL('/auth/callback', siteUrl);
  callbackUrl.searchParams.set('next', safeNext);
  return callbackUrl.toString();
}
