'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Mail, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { sendPasswordReset } from '@/features/authentication';
import {
  Button,
  Input,
  FormError,
  Breadcrumb,
} from '@/components/shared';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState('');
  const [generalError, setGeneralError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);

  const validate = (): boolean => {
    setEmailError('');
    setGeneralError('');

    if (!email.trim()) {
      setEmailError('Please enter your email address.');
      return false;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setEmailError('Please enter a valid email address.');
      return false;
    }

    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setIsLoading(true);
    setGeneralError('');

    try {
      await sendPasswordReset(email.trim());
      // Always show success to prevent account enumeration
      setIsSubmitted(true);
    } catch {
      // Even if user not found, treat gracefully to prevent user enumeration
      setIsSubmitted(true);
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
          { label: 'Sign In', href: '/login' },
          { label: 'Password Recovery' },
        ]}
        className="mb-8 justify-center"
      />

      {/* Header */}
      <div className="text-center space-y-2 mb-8">
        <span className="text-[10px] font-medium tracking-[0.24em] uppercase text-[#9E8975]">
          Account Recovery
        </span>
        <h1 className="font-serif text-3xl sm:text-4xl font-normal tracking-tight text-[#141413]">
          Reset Password
        </h1>
        <p className="text-xs sm:text-sm font-light text-[#706E6B] leading-relaxed">
          Enter the email associated with your client account and we will send you secure reset instructions.
        </p>
      </div>

      {/* Form Card or Success Confirmation */}
      <div className="border border-[#E8E5DF] bg-[#FFFFFF] p-6 sm:p-8 shadow-xs">
        {isSubmitted ? (
          <div className="text-center space-y-4">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#ECFDF5] text-[#047857] border border-[#A7F3D0]">
              <CheckCircle2 className="h-6 w-6 stroke-[1.75]" />
            </div>

            <div className="space-y-2">
              <h3 className="font-serif text-lg font-normal text-[#141413]">
                Check Your Inbox
              </h3>
              <p className="text-xs font-light text-[#706E6B] leading-relaxed">
                If an account exists for <strong className="text-[#141413] font-medium">{email}</strong>, you will receive an email shortly with a secure link to reset your password.
              </p>
            </div>

            <div className="pt-4 border-t border-[#E8E5DF] space-y-3">
              <p className="text-[11px] font-light text-[#706E6B]">
                Didn&apos;t receive an email? Check your spam folder or try again in a few minutes.
              </p>
              <Button
                variant="outline"
                size="md"
                fullWidth
                onClick={() => {
                  setIsSubmitted(false);
                  setEmail('');
                }}
              >
                Send to Another Email
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="space-y-5">
            {generalError && <FormError error={generalError} />}

            <Input
              id="forgot-email"
              label="Account Email Address"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@domain.com"
              autoComplete="email"
              required
              error={emailError}
              leftIcon={<Mail className="h-4 w-4" />}
              disabled={isLoading}
              helperText="We will send an encrypted one-time password reset link to this address."
            />

            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              isLoading={isLoading}
              loadingText="Sending Reset Link..."
            >
              Send Password Reset Link
            </Button>
          </form>
        )}
      </div>

      {/* Back to Login */}
      <div className="mt-8 text-center">
        <Link
          href="/login"
          className="inline-flex items-center gap-1.5 text-xs font-light text-[#706E6B] hover:text-[#141413] transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5 stroke-[1.5]" />
          <span>Return to Client Sign In</span>
        </Link>
      </div>
    </div>
  );
}
