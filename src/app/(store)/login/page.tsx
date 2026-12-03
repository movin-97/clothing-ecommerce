'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { navigateWithProgress } from '@/lib/navigation-progress';
import { Eye, EyeOff, Lock, Mail, ArrowRight } from 'lucide-react';
import { useAuth } from '@/features/authentication';
import { getSafeReturnUrl } from '@/features/authentication/components/ProtectedRoute';
import { formatAuthError } from '@/features/authentication/services/auth-service';
import {
  Button,
  Input,
  Checkbox,
  FormError,
  toast,
  Breadcrumb,
  Skeleton,
} from '@/components/shared';

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, login } = useAuth();

  const rawReturnUrl = searchParams.get('returnUrl');
  const returnUrl = getSafeReturnUrl(rawReturnUrl, '/account');
  const authCallbackError = searchParams.get('auth_error');
  const isPasswordResetSuccess = searchParams.get('reset') === 'success';
  const emailChangeStatus = searchParams.get('email_change');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [generalError, setGeneralError] = useState(authCallbackError ?? '');
  const [isLoading, setIsLoading] = useState(false);

  // If already logged in, navigate to returnUrl
  useEffect(() => {
    if (user) {
      navigateWithProgress(() => router.replace(returnUrl));
    }
  }, [user, router, returnUrl]);

  const validate = (): boolean => {
    let isValid = true;
    setEmailError('');
    setPasswordError('');
    setGeneralError('');

    if (!email.trim()) {
      setEmailError('Please enter your email address.');
      isValid = false;
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setEmailError('Please enter a valid email address.');
      isValid = false;
    }

    if (!password) {
      setPasswordError('Please enter your password.');
      isValid = false;
    }

    return isValid;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setIsLoading(true);
    setGeneralError('');

    try {
      await login(email.trim(), password);
      toast.success('Welcome back to Elavin Fashion Hub', {
        description: 'Successfully signed in to your account.',
      });
      navigateWithProgress(() => router.replace(returnUrl));
    } catch (err) {
      const friendlyMessage = formatAuthError(err);
      setGeneralError(friendlyMessage);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-md px-4 py-12 sm:px-6 sm:py-16">
      {/* Breadcrumb Navigation */}
      <Breadcrumb
        items={[
          { label: 'Home', href: '/' },
          { label: 'Client Sign In' },
        ]}
        className="mb-8 justify-center"
      />

      {/* Header */}
      <div className="text-center space-y-2 mb-8">
        <span className="text-[10px] font-medium tracking-[0.24em] uppercase text-[#9E8975]">
          Client Access
        </span>
        <h1 className="font-serif text-3xl sm:text-4xl font-normal tracking-tight text-[#141413]">
          Sign In
        </h1>
        <p className="text-xs sm:text-sm font-light text-[#706E6B] leading-relaxed">
          Access your curated wardrobe, private orders, and saved preferences and order updates.
        </p>
      </div>

      {/* Form Card */}
      <div className="border border-[#E8E5DF] bg-[#FFFFFF] p-6 sm:p-8 shadow-xs">
        <form onSubmit={handleSubmit} noValidate className="space-y-5">
          {isPasswordResetSuccess && !generalError && (
            <div
              role="status"
              className="border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-3 text-xs text-[#047857]"
            >
              Your password has been updated. Please sign in with your new password.
            </div>
          )}
          {emailChangeStatus === 'pending' && !generalError && (
            <div
              role="status"
              className="border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-xs text-[#92400E]"
            >
              First email confirmation recorded. Please confirm the verification link sent to your
              other email address to complete the change, then sign in.
            </div>
          )}
          {generalError && (
            <div className="space-y-2">
              <FormError error={generalError} />
              {generalError.toLowerCase().includes('staff admin portal') && (
                <div className="border border-[#E8E5DF] bg-[#F4F1EA] p-3 text-xs text-[#141413] flex items-center justify-between gap-2">
                  <span>Signing in as Store Staff or Admin?</span>
                  <Link
                    href="/admin/login"
                    className="font-semibold underline hover:text-[#9E8975] shrink-0"
                  >
                    Go to Admin Portal →
                  </Link>
                </div>
              )}
            </div>
          )}

          {/* Email */}
          <Input
            id="login-email"
            label="Email Address"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@domain.com"
            autoComplete="email"
            required
            error={emailError}
            leftIcon={<Mail className="h-4 w-4" />}
            disabled={isLoading}
          />

          {/* Password */}
          <div>
            <Input
              id="login-password"
              label="Password"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••••"
              autoComplete="current-password"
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
              disabled={isLoading}
            />
          </div>

          {/* Options Row */}
          <div className="flex items-center justify-between text-xs">
            <Checkbox
              label="Remember me"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              disabled={isLoading}
            />

            <Link
              href="/forgot-password"
              className="text-[11px] font-light text-[#706E6B] hover:text-[#141413] hover:underline transition-colors"
            >
              Forgot password?
            </Link>
          </div>

          {/* Submit Button */}
          <Button
            type="submit"
            variant="primary"
            size="lg"
            fullWidth
            isLoading={isLoading}
            loadingText="Verifying Credentials..."
            rightIcon={<ArrowRight className="h-4 w-4" />}
          >
            Sign In to Elavin
          </Button>
        </form>
      </div>

      {/* Footer Registration Link */}
      <div className="mt-8 text-center text-xs font-light text-[#706E6B]">
        <span>New to Elavin Fashion Hub? </span>
        <Link
          href={`/register${rawReturnUrl ? `?returnUrl=${encodeURIComponent(rawReturnUrl)}` : ''}`}
          className="font-medium text-[#141413] underline hover:text-[#9E8975] transition-colors"
        >
          Create an account
        </Link>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto w-full max-w-md px-4 py-16 space-y-6">
          <Skeleton className="h-8 w-48 mx-auto" />
          <Skeleton className="h-64 w-full" />
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
