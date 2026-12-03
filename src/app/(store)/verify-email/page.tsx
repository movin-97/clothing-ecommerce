'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { navigateWithProgress } from '@/lib/navigation-progress';
import { MailCheck, RefreshCw, CheckCircle2, ArrowRight } from 'lucide-react';
import { useAuth } from '@/features/authentication';
import { resendVerificationEmail, formatAuthError } from '@/features/authentication/services/auth-service';
import {
  Button,
  FormError,
  Breadcrumb,
  toast,
} from '@/components/shared';

export default function VerifyEmailPage() {
  const router = useRouter();
  const { user, reloadUser } = useAuth();

  const [isResending, setIsResending] = useState(false);
  const [isChecking, setIsChecking] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [error, setError] = useState<string | null>(null);

  // Countdown timer for resend email
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => prev - 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleResend = async () => {
    if (!user || cooldown > 0) return;

    setIsResending(true);
    setError(null);

    try {
      await resendVerificationEmail(user);
      setCooldown(60);
      toast.success('Verification link dispatched', {
        description: 'Please inspect your inbox and spam folder for instructions.',
      });
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setIsResending(false);
    }
  };

  const handleCheckStatus = async () => {
    setIsChecking(true);
    setError(null);

    try {
      await reloadUser();
      if (user?.emailVerified) {
        toast.success('Email confirmed', {
          description: 'Your client account is now verified.',
        });
        navigateWithProgress(() => router.push('/account'));
      } else {
        toast.info('Verification pending', {
          description: 'We have not yet received confirmation. Please click the link in your email.',
        });
      }
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setIsChecking(false);
    }
  };

  // If already verified, show immediate celebration state
  if (user?.emailVerified) {
    return (
      <div className="mx-auto w-full max-w-md px-4 py-16">
        <div className="border border-[#A7F3D0] bg-[#FFFFFF] p-8 text-center space-y-5 shadow-xs">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#ECFDF5] text-[#047857] border border-[#A7F3D0]">
            <CheckCircle2 className="h-7 w-7 stroke-[1.75]" />
          </div>

          <div className="space-y-2">
            <h2 className="font-serif text-2xl font-normal text-[#141413]">
              Email Verified
            </h2>
            <p className="text-xs font-light text-[#706E6B] leading-relaxed">
              Your email address <strong className="text-[#141413]">{user.email}</strong> is confirmed. Your Elavin customer privileges are now active.
            </p>
          </div>

          <div className="pt-2">
            <Button
              variant="primary"
              size="lg"
              fullWidth
              onClick={() => navigateWithProgress(() => router.push('/account'))}
              rightIcon={<ArrowRight className="h-4 w-4" />}
            >
              Enter Client Dashboard
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-md px-4 py-12 sm:px-6 sm:py-16">
      <Breadcrumb
        items={[
          { label: 'Home', href: '/' },
          { label: 'Client Verification' },
        ]}
        className="mb-8 justify-center"
      />

      <div className="text-center space-y-2 mb-8">
        <span className="text-[10px] font-medium tracking-[0.24em] uppercase text-[#9E8975]">
          Identity Safeguard
        </span>
        <h1 className="font-serif text-3xl sm:text-4xl font-normal tracking-tight text-[#141413]">
          Verify Your Email
        </h1>
        <p className="text-xs sm:text-sm font-light text-[#706E6B] leading-relaxed">
          We have dispatched a verification link to confirm ownership of your client account.
        </p>
      </div>

      <div className="border border-[#E8E5DF] bg-[#FFFFFF] p-6 sm:p-8 shadow-xs text-center space-y-6">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#F4F1EA] text-[#9E8975] border border-[#E8E5DF]">
          <MailCheck className="h-7 w-7 stroke-[1.25]" />
        </div>

        <div className="space-y-2">
          <p className="text-xs font-light text-[#706E6B]">
            Verification link sent to:
          </p>
          <p className="text-sm font-medium text-[#141413] bg-[#FBFBF9] py-2 px-3 border border-[#E8E5DF]/60">
            {user?.email || 'your registered email'}
          </p>
        </div>

        {error && <FormError error={error} />}

        <div className="space-y-3 pt-2">
          <Button
            variant="primary"
            size="md"
            fullWidth
            isLoading={isChecking}
            loadingText="Checking Status..."
            onClick={handleCheckStatus}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          >
            I Have Verified My Email
          </Button>

          <Button
            variant="outline"
            size="md"
            fullWidth
            isLoading={isResending}
            disabled={cooldown > 0}
            onClick={handleResend}
          >
            {cooldown > 0 ? `Resend Available in ${cooldown}s` : 'Resend Verification Email'}
          </Button>
        </div>

        <div className="pt-4 border-t border-[#E8E5DF] text-[11px] font-light text-[#706E6B] leading-relaxed">
          Need to update your email or experiencing delivery difficulties?{' '}
          <Link href="/contact" className="underline hover:text-[#141413]">
            Contact Client Concierge
          </Link>
          .
        </div>
      </div>
    </div>
  );
}
