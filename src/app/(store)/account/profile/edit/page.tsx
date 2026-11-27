'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { User, Phone, ArrowLeft, Save } from 'lucide-react';
import { useAuth } from '@/features/authentication';
import { updateUserProfile, formatAuthError } from '@/features/authentication/services/auth-service';
import { Button, Input, FormError, toast } from '@/components/shared';

export default function EditProfilePage() {
  const router = useRouter();
  const { user, customerProfile, refreshProfile } = useAuth();

  const [displayName, setDisplayName] = useState(
    customerProfile?.displayName || user?.displayName || ''
  );
  const [phone, setPhone] = useState(customerProfile?.phoneNumber || '');

  const [nameError, setNameError] = useState('');
  const [phoneError, setPhoneError] = useState('');
  const [generalError, setGeneralError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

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
      await updateUserProfile(user.uid, {
        displayName: displayName.trim(),
        phoneNumber: phone.trim(),
      });

      await refreshProfile();
      toast.success('Profile Updated', {
        description: 'Your personal account details have been updated.',
      });
      router.push('/account/profile');
    } catch (err) {
      setGeneralError(formatAuthError(err));
    } finally {
      setIsSubmitting(false);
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

          {/* Email Address (Read-only) */}
          <Input
            label="Email Address"
            type="email"
            value={customerProfile?.email || user?.email || ''}
            disabled
            helperText="Primary email cannot be changed directly. Contact concierge for email re-assignment."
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
    </div>
  );
}
