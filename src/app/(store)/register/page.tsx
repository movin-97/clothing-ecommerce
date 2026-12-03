'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { navigateWithProgress } from '@/lib/navigation-progress';
import { Eye, EyeOff, Lock, Mail, User as UserIcon, CheckCircle2, ArrowRight } from 'lucide-react';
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

function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, register } = useAuth();

  const rawReturnUrl = searchParams.get('returnUrl');
  const returnUrl = getSafeReturnUrl(rawReturnUrl, '/account');

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const [nameError, setNameError] = useState('');
  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [confirmPasswordError, setConfirmPasswordError] = useState('');
  const [termsError, setTermsError] = useState('');
  const [generalError, setGeneralError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  // If already logged in, redirect
  useEffect(() => {
    if (user) {
      navigateWithProgress(() => router.replace(returnUrl));
    }
  }, [user, router, returnUrl]);

  // Password strength computations
  const hasMinLength = password.length >= 8;
  const hasMixedCase = /[a-z]/.test(password) && /[A-Z]/.test(password);
  const hasLetter = /[a-zA-Z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasSpecial = /[^a-zA-Z0-9]/.test(password);

  const getPasswordStrength = () => {
    if (!password) return { label: '', score: 0, color: 'bg-transparent' };
    let score = 0;
    if (password.length >= 6) score++;
    if (hasMinLength) score++;
    if (hasMixedCase) score++;
    if (hasNumber) score++;
    if (hasSpecial) score++;

    if (score <= 1) return { label: 'Weak', score: 1, color: 'bg-rose-500' };
    if (score <= 3) return { label: 'Fair', score: 2, color: 'bg-amber-500' };
    if (score === 4) return { label: 'Strong', score: 3, color: 'bg-emerald-600' };
    return { label: 'Optimal', score: 4, color: 'bg-emerald-700' };
  };

  const strength = getPasswordStrength();

  const validate = (): boolean => {
    let isValid = true;
    setNameError('');
    setEmailError('');
    setPasswordError('');
    setConfirmPasswordError('');
    setTermsError('');
    setGeneralError('');

    if (!fullName.trim()) {
      setNameError('Please enter your full legal name.');
      isValid = false;
    }

    if (!email.trim()) {
      setEmailError('Please enter your email address.');
      isValid = false;
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setEmailError('Please enter a valid email address.');
      isValid = false;
    }

    if (!password) {
      setPasswordError('Please create a password.');
      isValid = false;
    } else if (password.length < 6) {
      setPasswordError('Password must be at least 6 characters.');
      isValid = false;
    }

    if (!confirmPassword) {
      setConfirmPasswordError('Please confirm your password.');
      isValid = false;
    } else if (password !== confirmPassword) {
      setConfirmPasswordError('Passwords do not match. Please re-enter.');
      isValid = false;
    }

    if (!acceptedTerms) {
      setTermsError('You must agree to the Terms of Service and Privacy Policy to continue.');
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
      await register(fullName.trim(), email.trim(), password);
      toast.success('Account created successfully', {
        description: 'A verification link has been sent to your email address.',
      });
      navigateWithProgress(() => router.replace('/verify-email'));
    } catch (err) {
      const friendlyMessage = formatAuthError(err);
      setGeneralError(friendlyMessage);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-lg px-4 py-12 sm:px-6 sm:py-16">
      {/* Breadcrumb Navigation */}
      <Breadcrumb
        items={[
          { label: 'Home', href: '/' },
          { label: 'Create Account' },
        ]}
        className="mb-8 justify-center"
      />

      {/* Header */}
      <div className="text-center space-y-2 mb-8">
        <span className="text-[10px] font-medium tracking-[0.24em] uppercase text-[#9E8975]">
          New Client Registration
        </span>
        <h1 className="font-serif text-3xl sm:text-4xl font-normal tracking-tight text-[#141413]">
          Create Your Profile
        </h1>
        <p className="text-xs sm:text-sm font-light text-[#706E6B] leading-relaxed">
          Join Elavin Fashion Hub to experience bespoke sizing, private seasonal archives, and priority delivery.
        </p>
      </div>

      {/* Form Card */}
      <div className="border border-[#E8E5DF] bg-[#FFFFFF] p-6 sm:p-8 shadow-xs">
        <form onSubmit={handleSubmit} noValidate className="space-y-5">
          {generalError && <FormError error={generalError} />}

          {/* Full Name */}
          <Input
            id="register-name"
            label="Full Name"
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="e.g. Radhika Apte"
            autoComplete="name"
            required
            error={nameError}
            leftIcon={<UserIcon className="h-4 w-4" />}
            disabled={isLoading}
          />

          {/* Email */}
          <Input
            id="register-email"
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
              id="register-password"
              label="Password"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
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
              disabled={isLoading}
            />

            {/* Password Strength Indicator */}
            {password && (
              <div className="mt-2 space-y-1" aria-live="polite">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-[#706E6B]">Password Strength</span>
                  <span className="font-medium text-[#141413]">{strength.label}</span>
                </div>
                <div className="grid grid-cols-4 gap-1 h-1 w-full bg-[#E8E5DF] overflow-hidden">
                  <div className={`h-full ${strength.score >= 1 ? strength.color : 'bg-transparent'} transition-all duration-300`} />
                  <div className={`h-full ${strength.score >= 2 ? strength.color : 'bg-transparent'} transition-all duration-300`} />
                  <div className={`h-full ${strength.score >= 3 ? strength.color : 'bg-transparent'} transition-all duration-300`} />
                  <div className={`h-full ${strength.score >= 4 ? strength.color : 'bg-transparent'} transition-all duration-300`} />
                </div>
              </div>
            )}

            {/* Password Guidance Pills */}
            <div className="mt-2.5 flex flex-wrap gap-2 text-[10.5px]">
              <span
                className={`flex items-center gap-1 transition-colors ${
                  hasMinLength ? 'text-emerald-700 font-medium' : 'text-[#706E6B]'
                }`}
              >
                <CheckCircle2 className="h-3 w-3" /> 8+ Characters
              </span>
              <span
                className={`flex items-center gap-1 transition-colors ${
                  hasMixedCase ? 'text-emerald-700 font-medium' : 'text-[#706E6B]'
                }`}
              >
                <CheckCircle2 className="h-3 w-3" /> Mixed Case
              </span>
              <span
                className={`flex items-center gap-1 transition-colors ${
                  hasLetter ? 'text-emerald-700 font-medium' : 'text-[#706E6B]'
                }`}
              >
                <CheckCircle2 className="h-3 w-3" /> Letters
              </span>
              <span
                className={`flex items-center gap-1 transition-colors ${
                  hasNumber ? 'text-emerald-700 font-medium' : 'text-[#706E6B]'
                }`}
              >
                <CheckCircle2 className="h-3 w-3" /> Number
              </span>
              <span
                className={`flex items-center gap-1 transition-colors ${
                  hasSpecial ? 'text-emerald-700 font-medium' : 'text-[#706E6B]'
                }`}
              >
                <CheckCircle2 className="h-3 w-3" /> Special (!@#$)
              </span>
            </div>
          </div>

          {/* Confirm Password */}
          <Input
            id="register-confirm-password"
            label="Confirm Password"
            type={showPassword ? 'text' : 'password'}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Re-enter password"
            autoComplete="new-password"
            required
            error={confirmPasswordError}
            leftIcon={<Lock className="h-4 w-4" />}
            disabled={isLoading}
          />

          {/* Terms Checkbox */}
          <div>
            <Checkbox
              label={
                <span>
                  I have read and accept the{' '}
                  <Link href="/terms" target="_blank" className="underline hover:text-[#9E8975]">
                    Terms of Service
                  </Link>{' '}
                  and{' '}
                  <Link href="/privacy" target="_blank" className="underline hover:text-[#9E8975]">
                    Privacy Policy
                  </Link>
                  .
                </span>
              }
              checked={acceptedTerms}
              onChange={(e) => setAcceptedTerms(e.target.checked)}
              error={termsError}
              disabled={isLoading}
            />
          </div>

          {/* Submit Button */}
          <Button
            type="submit"
            variant="primary"
            size="lg"
            fullWidth
            isLoading={isLoading}
            loadingText="Creating Account..."
            rightIcon={<ArrowRight className="h-4 w-4" />}
          >
            Create Elavin Account
          </Button>
        </form>
      </div>

      {/* Footer Sign-in Link */}
      <div className="mt-8 text-center text-xs font-light text-[#706E6B]">
        <span>Already have an account? </span>
        <Link
          href={`/login${rawReturnUrl ? `?returnUrl=${encodeURIComponent(rawReturnUrl)}` : ''}`}
          className="font-medium text-[#141413] underline hover:text-[#9E8975] transition-colors"
        >
          Sign in
        </Link>
      </div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto w-full max-w-lg px-4 py-16 space-y-6">
          <Skeleton className="h-8 w-48 mx-auto" />
          <Skeleton className="h-72 w-full" />
        </div>
      }
    >
      <RegisterForm />
    </Suspense>
  );
}
