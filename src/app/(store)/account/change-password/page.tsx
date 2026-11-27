'use client';

import React, { useState } from 'react';
import { Lock, Eye, EyeOff, ShieldCheck, KeyRound } from 'lucide-react';
import { useAuth } from '@/features/authentication';
import { changeUserPassword, formatAuthError } from '@/features/authentication/services/auth-service';
import { Button, Input, FormError, toast } from '@/components/shared';

export default function ChangePasswordPage() {
  const { user } = useAuth();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);

  const [currentError, setCurrentError] = useState('');
  const [newError, setNewError] = useState('');
  const [confirmError, setConfirmError] = useState('');
  const [generalError, setGeneralError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const validate = (): boolean => {
    let isValid = true;
    setCurrentError('');
    setNewError('');
    setConfirmError('');
    setGeneralError('');

    if (!currentPassword) {
      setCurrentError('Please enter your current password.');
      isValid = false;
    }

    if (!newPassword) {
      setNewError('Please enter a new password.');
      isValid = false;
    } else if (newPassword.length < 6) {
      setNewError('New password must be at least 6 characters.');
      isValid = false;
    }

    if (!confirmPassword) {
      setConfirmError('Please confirm your new password.');
      isValid = false;
    } else if (newPassword !== confirmPassword) {
      setConfirmError('Passwords do not match.');
      isValid = false;
    }

    if (currentPassword && newPassword && currentPassword === newPassword) {
      setNewError('New password must be different from your current password.');
      isValid = false;
    }

    return isValid;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate() || !user) return;

    setIsSubmitting(true);
    setGeneralError('');

    try {
      await changeUserPassword(user, currentPassword, newPassword);
      toast.success('Password Changed', {
        description: 'Your account security credentials have been updated.',
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setGeneralError(formatAuthError(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-[#FFFFFF] border border-[#E8E5DF] p-6 shadow-xs">
        <span className="text-[10px] font-medium tracking-[0.22em] uppercase text-[#9E8975]">
          Account Security
        </span>
        <h1 className="mt-1 font-serif text-2xl font-normal text-[#141413]">
          Security & Password
        </h1>
        <p className="mt-1 text-xs font-light text-[#706E6B]">
          Update your secret credentials to safeguard your Elavin Fashion Hub orders and personal identity.
        </p>
      </div>

      {/* Form Card */}
      <div className="bg-[#FFFFFF] border border-[#E8E5DF] p-6 sm:p-8 shadow-xs max-w-lg">
        <form onSubmit={handleSubmit} noValidate className="space-y-5">
          {generalError && <FormError error={generalError} />}

          {/* Current Password */}
          <Input
            label="Current Password"
            type={showCurrent ? 'text' : 'password'}
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            placeholder="••••••••••••"
            autoComplete="current-password"
            required
            error={currentError}
            leftIcon={<Lock className="h-4 w-4" />}
            rightIcon={
              <button
                type="button"
                onClick={() => setShowCurrent(!showCurrent)}
                aria-label={showCurrent ? 'Hide password' : 'Show password'}
                className="p-1 hover:text-[#141413] transition-colors focus-visible:outline-none"
                tabIndex={-1}
              >
                {showCurrent ? (
                  <EyeOff className="h-4 w-4 stroke-[1.5]" />
                ) : (
                  <Eye className="h-4 w-4 stroke-[1.5]" />
                )}
              </button>
            }
            disabled={isSubmitting}
            helperText="Required to authorize credential modification."
          />

          {/* New Password */}
          <Input
            label="New Password"
            type={showNew ? 'text' : 'password'}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Minimum 6 characters"
            autoComplete="new-password"
            required
            error={newError}
            leftIcon={<KeyRound className="h-4 w-4" />}
            rightIcon={
              <button
                type="button"
                onClick={() => setShowNew(!showNew)}
                aria-label={showNew ? 'Hide password' : 'Show password'}
                className="p-1 hover:text-[#141413] transition-colors focus-visible:outline-none"
                tabIndex={-1}
              >
                {showNew ? (
                  <EyeOff className="h-4 w-4 stroke-[1.5]" />
                ) : (
                  <Eye className="h-4 w-4 stroke-[1.5]" />
                )}
              </button>
            }
            disabled={isSubmitting}
          />

          {/* Confirm New Password */}
          <Input
            label="Confirm New Password"
            type={showNew ? 'text' : 'password'}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Re-enter new password"
            autoComplete="new-password"
            required
            error={confirmError}
            leftIcon={<Lock className="h-4 w-4" />}
            disabled={isSubmitting}
          />

          <div className="pt-3 border-t border-[#E8E5DF]">
            <Button
              type="submit"
              variant="primary"
              size="md"
              isLoading={isSubmitting}
              loadingText="Authorizing Update..."
              leftIcon={<ShieldCheck className="h-4 w-4" />}
            >
              Update Password
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
