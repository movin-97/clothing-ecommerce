import { NextRequest, NextResponse } from 'next/server';
import type { EmailOtpType } from '@supabase/supabase-js';
import { createServerClient } from '@supabase/ssr';
import {
  getSiteUrl,
  sanitizeInternalRedirectPath,
  RECOVERY_COOKIE_NAME,
} from '@/lib/config/site-url';

type SupportedVerificationType = Extract<EmailOtpType, 'email' | 'recovery' | 'email_change'>;

const SUPPORTED_OTP_TYPES: ReadonlySet<SupportedVerificationType> =
  new Set<SupportedVerificationType>(['email', 'recovery', 'email_change']);

const DEFAULT_NEXT_BY_TYPE: Readonly<Record<SupportedVerificationType, string>> = {
  email: '/account',
  recovery: '/reset-password',
  email_change: '/account/profile',
};

function resolveOrigin(request: NextRequest): string {
  try {
    return getSiteUrl();
  } catch {
    return new URL(request.url).origin;
  }
}

function applySecurityHeaders(response: NextResponse): NextResponse {
  response.headers.set(
    'Cache-Control',
    'private, no-cache, no-store, must-revalidate, max-age=0'
  );
  response.headers.set('Pragma', 'no-cache');
  response.headers.set('Expires', '0');
  response.headers.set('Referrer-Policy', 'no-referrer');
  response.headers.set('X-Robots-Tag', 'noindex, nofollow');
  return response;
}

function mapErrorMessage(rawMessage: string | null | undefined, isRecovery: boolean): string {
  const normalized = (rawMessage ?? '').toLowerCase();
  if (normalized.includes('expired') || normalized.includes('otp_expired')) {
    return isRecovery
      ? 'This password reset link has expired. Please request a new reset link.'
      : 'This verification link has expired. Please request a new confirmation email.';
  }
  if (
    normalized.includes('already') ||
    normalized.includes('used') ||
    normalized.includes('invalid')
  ) {
    return isRecovery
      ? 'This password reset link is invalid or has already been used. Please request a new one.'
      : 'This verification link is invalid or has already been used. Please sign in or request a new link.';
  }
  return isRecovery
    ? 'Unable to verify your password reset link. Please request a new reset link.'
    : 'Unable to complete email verification. Please sign in or request a new link.';
}

function isSameOriginRequest(request: NextRequest, appOrigin: string): boolean {
  const originHeader = request.headers.get('origin');
  const refererHeader = request.headers.get('referer');

  try {
    const expectedOrigin = new URL(appOrigin).origin;
    const requestOrigin = new URL(request.url).origin;

    if (originHeader) {
      const parsedOrigin = new URL(originHeader).origin;
      if (parsedOrigin !== expectedOrigin && parsedOrigin !== requestOrigin) {
        return false;
      }
    }

    if (refererHeader) {
      const parsedReferer = new URL(refererHeader).origin;
      if (parsedReferer !== expectedOrigin && parsedReferer !== requestOrigin) {
        return false;
      }
    }
  } catch {
    return false;
  }

  return true;
}

/**
 * POST /auth/verify/confirm
 *
 * Performs one-time server-side `verifyOtp({ token_hash, type })` verification
 * for `email`, `recovery`, and `email_change` flows after an intentional user click
 * on `/auth/verify`. Uses `@supabase/ssr` `getAll()` / `setAll()` cookie handling
 * so session cookies are persisted directly on the HTTP response.
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  const origin = resolveOrigin(request);

  // 1. CSRF & same-origin enforcement
  const requestedWith = request.headers.get('x-requested-with');
  const contentType = request.headers.get('content-type') ?? '';
  const isXhr = requestedWith === 'XMLHttpRequest';
  const isFormPost =
    contentType.includes('multipart/form-data') ||
    contentType.includes('application/x-www-form-urlencoded');
  const isJson = contentType.includes('application/json');

  if (!isXhr && !isFormPost && !isJson) {
    return applySecurityHeaders(
      NextResponse.json({ error: 'Invalid verification request.' }, { status: 400 })
    );
  }

  if (!isSameOriginRequest(request, origin)) {
    return applySecurityHeaders(
      NextResponse.json({ error: 'Cross-origin request rejected.' }, { status: 403 })
    );
  }

  // 2. Parse request body
  let tokenHash = '';
  let rawType = '';
  let rawNext = '';

  if (isJson) {
    try {
      const body = (await request.json()) as Record<string, unknown>;
      tokenHash = typeof body.token_hash === 'string' ? body.token_hash.trim() : '';
      rawType = typeof body.type === 'string' ? body.type.trim() : '';
      rawNext = typeof body.next === 'string' ? body.next.trim() : '';
    } catch {
      return applySecurityHeaders(
        NextResponse.json({ error: 'Invalid request body.' }, { status: 400 })
      );
    }
  } else {
    try {
      const form = await request.formData();
      tokenHash = String(form.get('token_hash') ?? '').trim();
      rawType = String(form.get('type') ?? '').trim();
      rawNext = String(form.get('next') ?? '').trim();
    } catch {
      return applySecurityHeaders(
        NextResponse.json({ error: 'Invalid form submission.' }, { status: 400 })
      );
    }
  }

  // 3. Validate token_hash and supported verification type (`email` | `recovery` | `email_change`)
  if (
    !tokenHash ||
    !rawType ||
    !SUPPORTED_OTP_TYPES.has(rawType as SupportedVerificationType)
  ) {
    return applySecurityHeaders(
      NextResponse.json({ error: 'Invalid or unsupported verification type.' }, { status: 400 })
    );
  }

  if (!/^[A-Za-z0-9_\-]{20,500}$/.test(tokenHash)) {
    return applySecurityHeaders(
      NextResponse.json({ error: 'Invalid verification token format.' }, { status: 400 })
    );
  }

  const otpType = rawType as SupportedVerificationType;
  const isRecovery = otpType === 'recovery';
  const defaultNext = DEFAULT_NEXT_BY_TYPE[otpType];
  const safeNext = sanitizeInternalRedirectPath(rawNext, defaultNext);

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    return applySecurityHeaders(
      NextResponse.json(
        { error: 'Authentication service is temporarily unavailable.' },
        { status: 503 }
      )
    );
  }

  // 4. Create response upfront and bind @supabase/ssr getAll/setAll to it
  const responseCookiesToApply: Array<{
    name: string;
    value: string;
    options?: Record<string, unknown>;
  }> = [];
  const responseHeadersToApply: Record<string, string> = {};

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        for (const cookie of cookiesToSet) {
          responseCookiesToApply.push(cookie);
        }
        if (headers) {
          for (const [key, value] of Object.entries(headers)) {
            responseHeadersToApply[key] = value;
          }
        }
      },
    },
  });

  // 5. Verify token_hash via Supabase verifyOtp (no PKCE code_verifier needed)
  const { data: verifyData, error: verifyError } = await supabase.auth.verifyOtp({
    type: otpType,
    token_hash: tokenHash,
  });

  if (verifyError) {
    return applySecurityHeaders(
      NextResponse.json(
        { error: mapErrorMessage(verifyError.message, isRecovery) },
        { status: 422 }
      )
    );
  }

  // 6. Enforce Customer / Staff isolation on storefront email verification
  if (verifyData.user?.id) {
    try {
      const { data: isStaff } = await supabase.rpc('is_staff', {
        uid: verifyData.user.id,
      });
      if (isStaff === true) {
        await supabase.auth.signOut();
        const blocked = NextResponse.json(
          {
            error:
              'Administrative and staff accounts cannot verify via the customer storefront. Please use the Staff Admin Portal.',
          },
          { status: 403 }
        );
        for (const c of responseCookiesToApply) {
          blocked.cookies.set(c.name, c.value, c.options);
        }
        return applySecurityHeaders(blocked);
      }
    } catch {
      // Non-fatal: AuthContext also enforces staff isolation on storefront load
    }
  }

  // 7. Handle Secure Email Change (1st of 2 confirmations vs final confirmation)
  let finalRedirect = safeNext;
  let emailChangePending = false;

  if (otpType === 'email_change') {
    const pendingNewEmail = verifyData.user?.new_email;
    if (pendingNewEmail) {
      // Secure Email Change is active and one address still requires confirmation.
      emailChangePending = true;
      const targetBase = verifyData.session ? safeNext : '/login';
      const url = new URL(targetBase, origin);
      url.searchParams.set('email_change', 'pending');
      finalRedirect = `${url.pathname}${url.search}`;
    } else if (verifyData.user?.id && verifyData.user.email) {
      // Email change completed — synchronize public.profiles.email
      try {
        await supabase
          .from('profiles')
          .update({
            email: verifyData.user.email,
            updated_at: new Date().toISOString(),
          })
          .eq('id', verifyData.user.id);
      } catch {
        // Non-fatal: profile read also falls back to auth user email
      }
      const url = new URL(safeNext, origin);
      url.searchParams.set('email_change', 'completed');
      finalRedirect = `${url.pathname}${url.search}`;
    }
  }

  // 8. Build final response and attach all SSR cookies + security headers
  const response = NextResponse.json(
    {
      redirectTo: finalRedirect,
      emailChangePending,
    },
    { status: 200 }
  );

  for (const c of responseCookiesToApply) {
    response.cookies.set(c.name, c.value, c.options);
  }
  for (const [key, value] of Object.entries(responseHeadersToApply)) {
    response.headers.set(key, value);
  }

  // 9. Mark genuine password recovery sessions with an HttpOnly short-lived cookie
  if (isRecovery) {
    response.cookies.set(RECOVERY_COOKIE_NAME, '1', {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 900,
      secure: process.env.NODE_ENV === 'production',
    });
  } else {
    response.cookies.set(RECOVERY_COOKIE_NAME, '', {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 0,
      secure: process.env.NODE_ENV === 'production',
    });
  }

  return applySecurityHeaders(response);
}

/**
 * DELETE /auth/verify/confirm
 *
 * Clears the short-lived recovery session marker cookie after password reset completes.
 */
export async function DELETE(request: NextRequest): Promise<NextResponse> {
  const origin = resolveOrigin(request);
  if (!isSameOriginRequest(request, origin)) {
    return applySecurityHeaders(
      NextResponse.json({ error: 'Cross-origin request rejected.' }, { status: 403 })
    );
  }

  const response = NextResponse.json({ cleared: true }, { status: 200 });
  response.cookies.set(RECOVERY_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
    secure: process.env.NODE_ENV === 'production',
  });
  return applySecurityHeaders(response);
}
