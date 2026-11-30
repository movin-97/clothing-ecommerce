import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import VerifyLandingClient from './VerifyLandingClient';
import { sanitizeInternalRedirectPath } from '@/lib/config/site-url';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Confirm Your Request – Elavin Fashion Hub',
  robots: { index: false, follow: false },
};

// Supported token types and their landing copy
const TYPE_COPY: Record<
  string,
  { heading: string; body: string; buttonLabel: string; nextDefault: string }
> = {
  signup: {
    heading: 'Confirm Your Account',
    body: 'Click the button below to verify your email address and activate your Elavin Fashion Hub account.',
    buttonLabel: 'Verify Email Address',
    nextDefault: '/account',
  },
  recovery: {
    heading: 'Reset Your Password',
    body: 'Click the button below to confirm your password reset request and proceed to set a new password.',
    buttonLabel: 'Continue to Reset Password',
    nextDefault: '/reset-password',
  },
  email_change: {
    heading: 'Confirm Email Change',
    body: 'Click the button below to confirm the change to your email address.',
    buttonLabel: 'Confirm Email Change',
    nextDefault: '/account/profile',
  },
  magiclink: {
    heading: 'Sign In to Elavin',
    body: 'Click the button below to securely sign in to your Elavin Fashion Hub account.',
    buttonLabel: 'Sign In',
    nextDefault: '/account',
  },
  invite: {
    heading: 'Accept Invitation',
    body: 'Click the button below to accept your invitation and set up your account.',
    buttonLabel: 'Accept Invitation',
    nextDefault: '/account',
  },
  email: {
    heading: 'Verify Email Address',
    body: 'Click the button below to complete your email verification.',
    buttonLabel: 'Verify Email Address',
    nextDefault: '/account',
  },
};

const SUPPORTED_TYPES = new Set(Object.keys(TYPE_COPY));

interface PageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function VerifyPage({ searchParams }: PageProps) {
  const params = await searchParams;

  const tokenHash = typeof params.token_hash === 'string' ? params.token_hash : '';
  const rawType = typeof params.type === 'string' ? params.type : '';
  const rawNext = typeof params.next === 'string' ? params.next : '';

  // If token_hash or type is missing / unsupported, redirect with an error immediately.
  if (!tokenHash || !rawType || !SUPPORTED_TYPES.has(rawType)) {
    redirect('/login?auth_error=Invalid+or+incomplete+verification+link.+Please+request+a+new+link.');
  }

  const copy = TYPE_COPY[rawType]!;
  const safeNext = sanitizeInternalRedirectPath(rawNext, copy.nextDefault);
  const isRecovery = rawType === 'recovery';

  return (
    <VerifyLandingClient
      tokenHash={tokenHash}
      type={rawType}
      next={safeNext}
      heading={copy.heading}
      body={copy.body}
      buttonLabel={copy.buttonLabel}
      isRecovery={isRecovery}
    />
  );
}
