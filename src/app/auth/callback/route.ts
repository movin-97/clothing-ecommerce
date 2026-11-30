import { NextRequest, NextResponse } from 'next/server';
import type { EmailOtpType } from '@supabase/supabase-js';
import { getSupabaseServerClient } from '@/lib/supabase/server';
import { getSiteUrl, sanitizeInternalRedirectPath } from '@/lib/config/site-url';

const SUPPORTED_OTP_TYPES: ReadonlySet<EmailOtpType> = new Set<EmailOtpType>([
  'signup',
  'recovery',
  'email_change',
  'magiclink',
  'invite',
  'email',
]);

function resolveRedirectOrigin(request: NextRequest): string {
  try {
    return getSiteUrl();
  } catch {
    return new URL(request.url).origin;
  }
}

function buildErrorRedirect(
  origin: string,
  targetPath: string,
  errorMessage: string
): NextResponse {
  const isRecovery = targetPath.startsWith('/reset-password');
  const destination = new URL(isRecovery ? '/reset-password' : '/login', origin);
  destination.searchParams.set(isRecovery ? 'error' : 'auth_error', errorMessage);
  return NextResponse.redirect(destination);
}

function mapAuthFailureMessage(rawMessage: string | null | undefined, isRecovery: boolean): string {
  const normalized = (rawMessage ?? '').toLowerCase();
  if (normalized.includes('expired') || normalized.includes('otp_expired')) {
    return isRecovery
      ? 'This password reset link has expired. Please request a new reset link.'
      : 'This verification link has expired. Please request a new confirmation email.';
  }
  if (normalized.includes('already') || normalized.includes('used') || normalized.includes('invalid')) {
    return isRecovery
      ? 'This password reset link is invalid or has already been used. Please request a new one.'
      : 'This verification link is invalid or has already been used. Please sign in or request a new link.';
  }
  return isRecovery
    ? 'Unable to verify your password reset link. Please request a new reset link.'
    : 'Unable to complete email verification. Please sign in or request a new verification link.';
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  const requestUrl = new URL(request.url);
  const origin = resolveRedirectOrigin(request);

  const code = requestUrl.searchParams.get('code');
  const tokenHash = requestUrl.searchParams.get('token_hash');
  const rawType = requestUrl.searchParams.get('type');
  const rawError = requestUrl.searchParams.get('error');
  const rawErrorDescription = requestUrl.searchParams.get('error_description');

  const otpType =
    rawType && SUPPORTED_OTP_TYPES.has(rawType as EmailOtpType)
      ? (rawType as EmailOtpType)
      : null;

  const defaultNext = otpType === 'recovery' ? '/reset-password' : '/account';
  const safeNext = sanitizeInternalRedirectPath(requestUrl.searchParams.get('next'), defaultNext);
  const isRecovery = otpType === 'recovery' || safeNext.startsWith('/reset-password');

  if (rawError || rawErrorDescription) {
    return buildErrorRedirect(
      origin,
      safeNext,
      mapAuthFailureMessage(rawErrorDescription ?? rawError, isRecovery)
    );
  }

  const supabase = await getSupabaseServerClient();
  if (!supabase) {
    return buildErrorRedirect(
      origin,
      safeNext,
      'Authentication service is temporarily unavailable. Please try again.'
    );
  }

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      return buildErrorRedirect(
        origin,
        safeNext,
        mapAuthFailureMessage(error.message, isRecovery)
      );
    }
    return NextResponse.redirect(new URL(safeNext, origin));
  }

  if (tokenHash && otpType) {
    const { error } = await supabase.auth.verifyOtp({
      type: otpType,
      token_hash: tokenHash,
    });
    if (error) {
      return buildErrorRedirect(
        origin,
        safeNext,
        mapAuthFailureMessage(error.message, isRecovery)
      );
    }
    return NextResponse.redirect(new URL(safeNext, origin));
  }

  return buildErrorRedirect(
    origin,
    safeNext,
    isRecovery
      ? 'Invalid or incomplete password reset link. Please request a new reset link.'
      : 'Invalid or incomplete verification link. Please sign in or request a new link.'
  );
}
