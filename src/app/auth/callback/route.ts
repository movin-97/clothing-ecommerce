/**
 * /auth/callback – PKCE OAuth Code Exchange
 *
 * This route handles ONLY the PKCE authorization code exchange, which is used
 * by OAuth providers (Google, GitHub, etc.) and requires the original PKCE
 * code_verifier to be present in the same browser session.
 *
 * Email-based authentication (signup, recovery, email_change, magiclink) is
 * handled via /auth/verify (GET for landing page + POST for token verification),
 * which uses token_hash and is fully browser-agnostic / cross-device safe.
 *
 * Do NOT add token_hash / verifyOtp logic here — that belongs in /auth/verify.
 */
import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseServerClient } from '@/lib/supabase/server';
import { getSiteUrl, sanitizeInternalRedirectPath } from '@/lib/config/site-url';

function resolveOrigin(request: NextRequest): string {
  try {
    return getSiteUrl();
  } catch {
    return new URL(request.url).origin;
  }
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  const requestUrl = new URL(request.url);
  const origin = resolveOrigin(request);

  const code = requestUrl.searchParams.get('code');
  const rawError = requestUrl.searchParams.get('error');
  const rawErrorDescription = requestUrl.searchParams.get('error_description');
  const safeNext = sanitizeInternalRedirectPath(
    requestUrl.searchParams.get('next'),
    '/account'
  );

  // Handle provider-returned errors (e.g., user denied OAuth consent)
  if (rawError || rawErrorDescription) {
    const errorUrl = new URL('/login', origin);
    errorUrl.searchParams.set(
      'auth_error',
      rawErrorDescription ?? rawError ?? 'Authentication was cancelled or failed.'
    );
    return NextResponse.redirect(errorUrl);
  }

  // No code present — redirect to login
  if (!code) {
    const errorUrl = new URL('/login', origin);
    errorUrl.searchParams.set('auth_error', 'Invalid or incomplete authentication link.');
    return NextResponse.redirect(errorUrl);
  }

  const supabase = await getSupabaseServerClient();
  if (!supabase) {
    const errorUrl = new URL('/login', origin);
    errorUrl.searchParams.set('auth_error', 'Authentication service is temporarily unavailable.');
    return NextResponse.redirect(errorUrl);
  }

  // PKCE code exchange — requires code_verifier from same browser session.
  // This correctly handles OAuth flows where the same browser initiated the request.
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    const errorUrl = new URL('/login', origin);
    errorUrl.searchParams.set('auth_error', 'Unable to complete sign-in. Please try again.');
    return NextResponse.redirect(errorUrl);
  }

  return NextResponse.redirect(new URL(safeNext, origin));
}
