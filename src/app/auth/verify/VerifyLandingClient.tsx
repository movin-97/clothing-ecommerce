'use client';

import React, { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ShieldCheck, AlertCircle, Loader2 } from 'lucide-react';

interface VerifyLandingClientProps {
  tokenHash: string;
  type: string;
  next: string;
  heading: string;
  body: string;
  buttonLabel: string;
  isRecovery: boolean;
}

export default function VerifyLandingClient({
  tokenHash,
  type,
  next,
  heading,
  body,
  buttonLabel,
  isRecovery,
}: VerifyLandingClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const handleVerify = () => {
    if (submitted || isPending) return;
    setSubmitted(true);
    setError(null);

    startTransition(async () => {
      try {
        const formData = new FormData();
        formData.set('token_hash', tokenHash);
        formData.set('type', type);
        formData.set('next', next);

        const res = await fetch('/auth/verify/confirm', {
          method: 'POST',
          body: formData,
          credentials: 'same-origin',
          cache: 'no-store',
          referrerPolicy: 'no-referrer',
          headers: {
            'X-Requested-With': 'XMLHttpRequest',
          },
        });

        if (res.ok) {
          try {
            const json = (await res.json()) as { redirectTo?: string; error?: string };
            if (json.error) {
              setError(json.error);
              setSubmitted(false);
              return;
            }
            const destination =
              json.redirectTo && json.redirectTo.startsWith('/') ? json.redirectTo : next;
            router.replace(destination);
            router.refresh();
          } catch {
            router.replace(next);
            router.refresh();
          }
          return;
        }

        // Error response
        try {
          const json = (await res.json()) as { error?: string };
          setError(
            json.error ??
              (isRecovery
                ? 'Unable to verify your password reset link. Please request a new reset link.'
                : 'Unable to verify your link. Please request a new confirmation email.')
          );
        } catch {
          setError(
            isRecovery
              ? 'Unable to verify your password reset link. Please request a new reset link.'
              : 'Unable to verify your link. Please request a new confirmation email.'
          );
        }
        setSubmitted(false);
      } catch {
        setError('A network error occurred. Please check your connection and try again.');
        setSubmitted(false);
      }
    });
  };

  return (
    <div
      className="min-h-screen bg-[#FBFBF9] flex items-center justify-center px-4 py-16"
      role="main"
    >
      <div className="w-full max-w-md">
        {/* Brand header */}
        <div className="text-center mb-10">
          <span className="text-[10px] font-medium tracking-[0.28em] uppercase text-[#9E8975]">
            Elavin Fashion Hub
          </span>
        </div>

        {/* Card */}
        <div className="border border-[#E8E5DF] bg-white shadow-sm p-8 md:p-10">
          {/* Icon */}
          <div className="flex justify-center mb-6">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#F4F1EA] border border-[#E8E5DF]">
              <ShieldCheck className="h-7 w-7 text-[#9E8975] stroke-[1.5]" aria-hidden="true" />
            </div>
          </div>

          {/* Heading and body */}
          <div className="text-center space-y-3 mb-8">
            <h1 className="font-serif text-2xl sm:text-3xl font-normal tracking-tight text-[#141413]">
              {heading}
            </h1>
            <p className="text-xs sm:text-sm font-light text-[#706E6B] leading-relaxed max-w-sm mx-auto">
              {body}
            </p>
          </div>

          {/* Error state */}
          {error && (
            <div
              role="alert"
              className="mb-6 flex items-start gap-3 border border-[#FECACA] bg-[#FEF2F2] px-4 py-3"
            >
              <AlertCircle
                className="h-4 w-4 text-[#DC2626] flex-shrink-0 mt-0.5 stroke-[1.75]"
                aria-hidden="true"
              />
              <div className="space-y-2 flex-1">
                <p className="text-xs text-[#DC2626] font-medium leading-relaxed">{error}</p>
                {isRecovery ? (
                  <Link
                    href="/forgot-password"
                    className="text-xs text-[#9E8975] underline underline-offset-2 hover:text-[#141413]"
                  >
                    Request a new reset link
                  </Link>
                ) : (
                  <Link
                    href="/register"
                    className="text-xs text-[#9E8975] underline underline-offset-2 hover:text-[#141413]"
                  >
                    Return to sign up
                  </Link>
                )}
              </div>
            </div>
          )}

          {/* CTA Button */}
          {!error && (
            <button
              type="button"
              onClick={handleVerify}
              disabled={isPending || submitted}
              aria-busy={isPending || submitted}
              className={[
                'w-full flex items-center justify-center gap-2 py-3 px-6',
                'bg-[#141413] text-white text-xs font-medium tracking-[0.12em] uppercase',
                'transition-colors duration-200',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] focus-visible:ring-offset-2',
                isPending || submitted
                  ? 'opacity-60 cursor-not-allowed'
                  : 'hover:bg-[#2a2a28] cursor-pointer',
              ].join(' ')}
            >
              {isPending || submitted ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Verifying…</span>
                </>
              ) : (
                buttonLabel
              )}
            </button>
          )}

          {/* Retry after error */}
          {error && (
            <button
              type="button"
              onClick={() => {
                setError(null);
                setSubmitted(false);
              }}
              className="mt-4 w-full text-center text-xs text-[#9E8975] underline underline-offset-2 hover:text-[#141413] cursor-pointer"
            >
              Try again
            </button>
          )}
        </div>

        {/* Footer note */}
        <p className="mt-6 text-center text-[11px] text-[#9E8975] font-light leading-relaxed">
          If you did not request this, you can safely ignore this page.
          <br />
          <Link
            href="/login"
            className="underline underline-offset-2 hover:text-[#141413] transition-colors"
          >
            Return to Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}
