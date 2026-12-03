'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { navigateWithProgress } from '@/lib/navigation-progress';
import { Lock, Eye, EyeOff, CheckCircle2, ArrowRight } from 'lucide-react';
import {
  verifyResetCode,
  confirmResetPassword,
  formatAuthError,
} from '@/features/authentication/services/auth-service';
import {
  Button,
  Input,
  FormError,
  ErrorState,
  Breadcrumb,
  Skeleton,
  toast,
} from '@/components/shared';

interface ResetPasswordClientProps {
  hasRecoveryCookie: boolean;
}

function ResetPasswordForm({ hasRecoveryCookie }: ResetPasswordClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const oobCode = searchParams.get('oobCode');
  const callbackError = searchParams.get('error');

  const [verifiedEmail, setVerifiedEmail] = useState<string | null>(null);
  const [isVerifyingCode, setIsVerifyingCode] = useState(true);
  const [codeError, setCodeError] = useState<string | null>(null);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [passwordError, setPasswordError] = useState('');
  const [confirmPasswordError, setConfirmPasswordError] = useState('');
  const [generalError, setGeneralError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  // Verify genuine Supabase recovery session (HttpOnly cookie or JWT amr=recovery)
  useEffect(() => {
    let isCancelled = false;

    async function checkCode() {
      if (callbackError) {
        setCodeError(callbackError);
        setIsVerifyingCode(false);
        return;
      }

      try {
        const userEmail = await verifyResetCode(oobCode ?? '', hasRecoveryCookie);
        if (!isCancelled) {
          setVerifiedEmail(userEmail);
          setIsVerifyingCode(false);
        }
      } catch (err) {
        if (!isCancelled) {
          setCodeError(formatAuthError(err));
          setIsVerifyingCode(false);
        }
      }
    }

    checkCode();

    return () => {
      isCancelled = true;
    };
  }, [oobCode, callbackError, hasRecoveryCookie]);

  // Redirect to Login shortly after password reset completes
  useEffect(() => {
    if (!isSuccess) return;
    const timer = setTimeout(() => {
      navigateWithProgress(() => router.replace('/login?reset=success'));
    }, 2000);
    return () => clearTimeout(timer);
  }, [isSuccess, router]);

  const validate = (): boolean => {
    let isValid = true;
    setPasswordError('');
    setConfirmPasswordError('');
    setGeneralError('');

    if (!newPassword) {
      setPasswordError('Please enter a new password.');
      isValid = false;
    } else if (newPassword.length < 6) {
      setPasswordError('Password must be at least 6 characters.');
      isValid = false;
    }

    if (!confirmPassword) {
      setConfirmPasswordError('Please confirm your new password.');
      isValid = false;
    } else if (newPassword !== confirmPassword) {
      setConfirmPasswordError('Passwords do not match.');
      isValid = false;
    }

    return isValid;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setIsSubmitting(true);
    setGeneralError('');

    try {
      await confirmResetPassword(oobCode ?? '', newPassword);
      setIsSuccess(true);
      toast.success('Password updated successfully', {
        description: 'Redirecting you to sign in with your new credentials.',
      });
    } catch (err) {
      setGeneralError(formatAuthError(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isVerifyingCode) {
    return (
      <div className="mx-auto w-full max-w-md px-4 py-16 space-y-6 text-center" aria-busy="true">
        <Skeleton className="h-8 w-44 mx-auto" />
        <Skeleton className="h-4 w-64 mx-auto" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (codeError) {
    return (
      <div className="mx-auto w-full max-w-md px-4 py-16">
        <ErrorState
          title="Invalid or Expired Link"
          description={codeError}
          retryLabel="Request New Reset Link"
          onRetry={() => navigateWithProgress(() => router.push('/forgot-password'))}
          secondaryActionLabel="Return to Sign In"
          onSecondaryAction={() => navigateWithProgress(() => router.push('/login'))}
        />
      </div>
    );
  }

  if (isSuccess) {
    return (
      <div className="mx-auto w-full max-w-md px-4 py-16">
        <div className="border border-[#A7F3D0] bg-[#FFFFFF] p-8 text-center space-y-5 shadow-xs">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#ECFDF5] text-[#047857] border border-[#A7F3D0]">
            <CheckCircle2 className="h-7 w-7 stroke-[1.75]" />
          </div>

          <div className="space-y-2">
            <h2 className="font-serif text-2xl font-normal text-[#141413]">
              Password Updated
            </h2>
            <p className="text-xs font-light text-[#706E6B] leading-relaxed">
              Your password has been securely updated. Redirecting you to Sign In...
            </p>
          </div>

          <div className="pt-2">
            <Button
              variant="primary"
              size="lg"
              fullWidth
              onClick={() => navigateWithProgress(() => router.replace('/login?reset=success'))}
              rightIcon={<ArrowRight className="h-4 w-4" />}
            >
              Sign In to Your Account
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
          { label: 'Sign In', href: '/login' },
          { label: 'Set New Password' },
        ]}
        className="mb-8 justify-center"
      />

      <div className="text-center space-y-2 mb-8">
        <span className="text-[10px] font-medium tracking-[0.24em] uppercase text-[#9E8975]">
          Security Credential
        </span>
        <h1 className="font-serif text-3xl sm:text-4xl font-normal tracking-tight text-[#141413]">
          Create New Password
        </h1>
        {verifiedEmail && (
          <p className="text-xs sm:text-sm font-light text-[#706E6B]">
            Resetting password for: <strong className="text-[#141413]">{verifiedEmail}</strong>
          </p>
        )}
      </div>

      <div className="border border-[#E8E5DF] bg-[#FFFFFF] p-6 sm:p-8 shadow-xs">
        <form onSubmit={handleSubmit} noValidate className="space-y-5">
          {generalError && <FormError error={generalError} />}

          {/* New Password */}
          <Input
            label="New Password"
            type={showPassword ? 'text' : 'password'}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Minimum 6 characters"
            autoComplete="new-password"
            required
            error={passwordError}
            leftIcon={<Lock className="h-4 w-4" />}
            rightIcon={
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="p-1 hover:text-[#141413] transition-colors focus-visible:outline-none"
                tabIndex={-1}
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4 stroke-[1.5]" />
                ) : (
                  <Eye className="h-4 w-4 stroke-[1.5]" />
                )}
              </button>
            }
            disabled={isSubmitting}
          />

          {/* Confirm Password */}
          <Input
            label="Confirm New Password"
            type={showPassword ? 'text' : 'password'}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Re-enter new password"
            autoComplete="new-password"
            required
            error={confirmPasswordError}
            leftIcon={<Lock className="h-4 w-4" />}
            disabled={isSubmitting}
          />

          <Button
            type="submit"
            variant="primary"
            size="lg"
            fullWidth
            isLoading={isSubmitting}
            loadingText="Securing New Password..."
          >
            Update Password
          </Button>
        </form>
      </div>

      <div className="mt-8 text-center text-xs font-light text-[#706E6B]">
        <Link href="/login" className="hover:text-[#141413] underline transition-colors">
          Return to Sign In
        </Link>
      </div>
    </div>
  );
}

export default function ResetPasswordClient({ hasRecoveryCookie }: ResetPasswordClientProps) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto w-full max-w-md px-4 py-16 space-y-6">
          <Skeleton className="h-8 w-44 mx-auto" />
          <Skeleton className="h-56 w-full" />
        </div>
      }
    >
      <ResetPasswordForm hasRecoveryCookie={hasRecoveryCookie} />
    </Suspense>
  );
}
