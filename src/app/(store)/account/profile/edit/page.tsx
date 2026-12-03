'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { navigateWithProgress } from '@/lib/navigation-progress';
import { User, Phone, Mail, ArrowLeft, Save, CheckCircle2 } from 'lucide-react';
import { useAuth } from '@/features/authentication';
import {
  updateUserProfile,
  updateCustomerEmail,
  formatAuthError,
} from '@/features/authentication/services/auth-service';
import { Button, Input, FormError, toast } from '@/components/shared';

export default function EditProfilePage() {
  const router = useRouter();
  const { user, customerProfile, applyProfileUpdate } = useAuth();

  const [displayName, setDisplayName] = useState(
    customerProfile?.displayName || user?.displayName || ''
  );
  const [phone, setPhone] = useState(customerProfile?.phoneNumber || '');

  const [nameError, setNameError] = useState('');
  const [phoneError, setPhoneError] = useState('');
  const [generalError, setGeneralError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Email change state (Secure Email Change flow)
  const [newEmail, setNewEmail] = useState('');
  const [emailChangeError, setEmailChangeError] = useState('');
  const [isChangingEmail, setIsChangingEmail] = useState(false);
  const [emailChangeSent, setEmailChangeSent] = useState(false);

  const validate = (): boolean => {
    let isValid = true;
    setNameError('');
    setPhoneError('');
    setGeneralError('');

    if (!displayName.trim()) {
      setNameError('Full name cannot be empty.');
      isValid = false;
    }

    if (phone.trim() && !/^[6-9]\d{9}$/.test(phone.trim().replace(/\D/g, ''))) {
      setPhoneError('Please enter a valid 10-digit Indian mobile number.');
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
      const updatedProfile = await updateUserProfile(user.uid, {
        displayName: displayName.trim(),
        phoneNumber: phone.trim(),
      });
      applyProfileUpdate(user.uid, updatedProfile);
      toast.success('Profile Updated', {
        description: 'Your personal account details have been updated.',
      });
      navigateWithProgress(() => router.push('/account/profile'));
    } catch (err) {
      setGeneralError(formatAuthError(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEmailChangeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setEmailChangeError('');
    setEmailChangeSent(false);

    const trimmed = newEmail.trim();
    const currentEmail = (customerProfile?.email || user?.email || '').trim().toLowerCase();

    if (!trimmed) {
      setEmailChangeError('Please enter your new email address.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setEmailChangeError('Please enter a valid email address.');
      return;
    }
    if (trimmed.toLowerCase() === currentEmail) {
      setEmailChangeError('The new email address must differ from your current email.');
      return;
    }

    setIsChangingEmail(true);
    try {
      await updateCustomerEmail(trimmed);
      setEmailChangeSent(true);
      setNewEmail('');
      toast.success('Email Change Confirmation Sent', {
        description:
          'Please check both your current and new email inboxes to confirm the change.',
      });
    } catch (err) {
      setEmailChangeError(formatAuthError(err));
    } finally {
      setIsChangingEmail(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-[#FFFFFF] border border-[#E8E5DF] p-6 shadow-xs flex items-center justify-between">
        <div>
          <span className="text-[10px] font-medium tracking-[0.22em] uppercase text-[#9E8975]">
            Edit Identity
          </span>
          <h1 className="mt-1 font-serif text-2xl font-normal text-[#141413]">
            Edit Personal Profile
          </h1>
          <p className="mt-1 text-xs font-light text-[#706E6B]">
            Modify your display name and contact phone number.
          </p>
        </div>

        <Link
          href="/account/profile"
          className="inline-flex items-center gap-1.5 text-xs text-[#706E6B] hover:text-[#141413] transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Cancel</span>
        </Link>
      </div>

      {/* Form Card */}
      <div className="bg-[#FFFFFF] border border-[#E8E5DF] p-6 sm:p-8 shadow-xs">
        <form onSubmit={handleSubmit} noValidate className="space-y-6 max-w-lg">
          {generalError && <FormError error={generalError} />}

          {/* Full Name */}
          <Input
            label="Full Legal Name"
            type="text"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            required
            error={nameError}
            leftIcon={<User className="h-4 w-4" />}
            disabled={isSubmitting}
            helperText="Appears on bespoke order invoices and courier packing slips."
          />

          {/* Email Address (Read-only display) */}
          <Input
            label="Current Email Address"
            type="email"
            value={customerProfile?.email || user?.email || ''}
            disabled
            helperText="To update your email address, use the Secure Email Change section below."
          />

          {/* Contact Phone */}
          <Input
            label="Contact Mobile Number"
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="98765 43210"
            error={phoneError}
            leftIcon={<Phone className="h-4 w-4" />}
            disabled={isSubmitting}
            helperText="Used for courier delivery notifications and OTP verification."
          />

          {/* Action Buttons */}
          <div className="flex items-center gap-3 pt-4 border-t border-[#E8E5DF]">
            <Button
              type="submit"
              variant="primary"
              size="md"
              isLoading={isSubmitting}
              loadingText="Saving Changes..."
              leftIcon={<Save className="h-4 w-4" />}
            >
              Save Profile Changes
            </Button>
            <Link href="/account/profile">
              <Button variant="ghost" size="md" disabled={isSubmitting}>
                Discard
              </Button>
            </Link>
          </div>
        </form>
      </div>

      {/* Secure Email Change Card */}
      <div className="bg-[#FFFFFF] border border-[#E8E5DF] p-6 sm:p-8 shadow-xs">
        <div className="max-w-lg space-y-4">
          <div>
            <span className="text-[10px] font-medium tracking-[0.22em] uppercase text-[#9E8975]">
              Account Security
            </span>
            <h2 className="mt-1 font-serif text-xl font-normal text-[#141413]">
              Change Email Address
            </h2>
            <p className="mt-1 text-xs font-light text-[#706E6B] leading-relaxed">
              Your email updates only after confirming the verification links sent to your
              current and new email addresses.
            </p>
          </div>

          {emailChangeSent && (
            <div
              role="status"
              className="flex items-start gap-2.5 border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-3 text-xs text-[#047857]"
            >
              <CheckCircle2 className="h-4 w-4 flex-shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                Confirmation email dispatched. Open the verification link(s) to complete your
                email change.
              </span>
            </div>
          )}

          {emailChangeError && <FormError error={emailChangeError} />}

          <form onSubmit={handleEmailChangeSubmit} noValidate className="space-y-4">
            <Input
              label="New Email Address"
              type="email"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="new.email@example.com"
              autoComplete="email"
              leftIcon={<Mail className="h-4 w-4" />}
              disabled={isChangingEmail}
            />
            <Button
              type="submit"
              variant="secondary"
              size="md"
              isLoading={isChangingEmail}
              loadingText="Sending Confirmation..."
            >
              Request Email Change
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
