'use client';

import React, { useState, use } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { navigateWithProgress } from '@/lib/navigation-progress';
import { ArrowLeft, Save, Trash2 } from 'lucide-react';
import { useAuth } from '@/features/authentication';
import {
  saveAddress,
  deleteAddress,
  formatAuthError,
} from '@/features/authentication/services/auth-service';
import type { AddressObject, AddressType } from '@/types';
import { INDIA_STATE_NAMES } from '@/lib/shipping/india-shipping';
import {
  Button,
  Input,
  Select,
  Checkbox,
  Radio,
  FormError,
  Label,
  ConfirmationDialog,
  ErrorState,
  Skeleton,
  toast,
} from '@/components/shared';

const INDIAN_STATES = INDIA_STATE_NAMES;

interface FormContentProps {
  address: AddressObject;
  userId: string;
}

function EditAddressFormContent({ address, userId }: FormContentProps) {
  const router = useRouter();
  const { refreshProfile, applyProfileUpdate } = useAuth();

  const [name, setName] = useState(address.name);
  const [phone, setPhone] = useState(address.phone);
  const [addressLine1, setAddressLine1] = useState(address.addressLine1);
  const [addressLine2, setAddressLine2] = useState(address.addressLine2 || '');
  const [landmark, setLandmark] = useState(address.landmark || '');
  const [city, setCity] = useState(address.city);
  const [state, setState] = useState(address.state);
  const [pincode, setPincode] = useState(address.pincode);
  const [addressType, setAddressType] = useState<AddressType>(address.addressType);
  const [isDefault, setIsDefault] = useState(address.isDefault);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const clearError = (field: string) => {
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const validate = (): boolean => {
    const newErrors: Record<string, string> = {};
    setGeneralError('');

    if (!name.trim()) newErrors.name = 'Recipient name is required.';
    if (!phone.trim()) {
      newErrors.phone = 'Mobile number is required.';
    } else if (!/^[6-9]\d{9}$/.test(phone.trim().replace(/\D/g, ''))) {
      newErrors.phone = 'Please enter a valid 10-digit Indian mobile number.';
    }

    if (!addressLine1.trim()) newErrors.addressLine1 = 'Street address is required.';
    if (!city.trim()) newErrors.city = 'City is required.';
    if (!state.trim()) newErrors.state = 'State is required.';

    if (!pincode.trim()) {
      newErrors.pincode = 'Pincode is required.';
    } else if (!/^\d{6}$/.test(pincode.trim())) {
      newErrors.pincode = 'Please enter a valid 6-digit Indian postal code.';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setIsSubmitting(true);
    setGeneralError('');

    const updatedAddress: AddressObject = {
      id: address.id,
      name: name.trim(),
      phone: phone.trim(),
      addressLine1: addressLine1.trim(),
      addressLine2: addressLine2.trim() || undefined,
      landmark: landmark.trim() || undefined,
      city: city.trim(),
      state: state.trim(),
      pincode: pincode.trim(),
      country: 'India',
      isDefault,
      addressType,
    };

    try {
      const updatedAddresses = await saveAddress(userId, updatedAddress);
      if (updatedAddresses) applyProfileUpdate(userId, { addresses: updatedAddresses });
      else await refreshProfile();
      toast.success('Address Updated', {
        description: 'Changes to this delivery destination have been saved.',
      });
      navigateWithProgress(() => router.push('/account/addresses'));
    } catch (err) {
      setGeneralError(formatAuthError(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      const updatedAddresses = await deleteAddress(userId, address.id);
      if (updatedAddresses) applyProfileUpdate(userId, { addresses: updatedAddresses });
      else await refreshProfile();
      toast.success('Address Deleted', {
        description: 'Address has been permanently removed.',
      });
      navigateWithProgress(() => router.push('/account/addresses'));
    } catch (err) {
      toast.error('Deletion Failed', {
        description: formatAuthError(err),
      });
    } finally {
      setIsDeleting(false);
      setIsDeleteDialogOpen(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-[#FFFFFF] border border-[#E8E5DF] p-6 shadow-xs flex items-center justify-between">
        <div>
          <span className="text-[10px] font-medium tracking-[0.22em] uppercase text-[#9E8975]">
            Edit Destination
          </span>
          <h1 className="mt-1 font-serif text-2xl font-normal text-[#141413]">
            Edit Delivery Address
          </h1>
          <p className="mt-1 text-xs font-light text-[#706E6B]">
            Modify address specifics or update primary dispatch status.
          </p>
        </div>

        <Link
          href="/account/addresses"
          className="inline-flex items-center gap-1.5 text-xs text-[#706E6B] hover:text-[#141413] transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Cancel</span>
        </Link>
      </div>

      {/* Form Card */}
      <div className="bg-[#FFFFFF] border border-[#E8E5DF] p-6 sm:p-8 shadow-xs">
        <form onSubmit={handleSubmit} noValidate className="space-y-6 max-w-2xl">
          {generalError && <FormError error={generalError} />}

          {/* Recipient Contact */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Recipient Full Name"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                clearError('name');
              }}
              required
              error={errors.name}
              disabled={isSubmitting}
            />

            <Input
              label="10-Digit Mobile Number"
              type="tel"
              value={phone}
              onChange={(e) => {
                setPhone(e.target.value);
                clearError('phone');
              }}
              required
              error={errors.phone}
              disabled={isSubmitting}
            />
          </div>

          {/* Street Address */}
          <Input
            label="Flat, Villa, Building & Street"
            value={addressLine1}
            onChange={(e) => {
              setAddressLine1(e.target.value);
              clearError('addressLine1');
            }}
            required
            error={errors.addressLine1}
            disabled={isSubmitting}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Area, Sector or Colony"
              value={addressLine2}
              onChange={(e) => setAddressLine2(e.target.value)}
              optional
              disabled={isSubmitting}
            />

            <Input
              label="Landmark"
              value={landmark}
              onChange={(e) => setLandmark(e.target.value)}
              optional
              disabled={isSubmitting}
            />
          </div>

          {/* Region Details */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input
              label="City / Town"
              value={city}
              onChange={(e) => {
                setCity(e.target.value);
                clearError('city');
              }}
              required
              error={errors.city}
              disabled={isSubmitting}
            />

            <Select
              label="State / Territory"
              value={state}
              onChange={(e) => {
                setState(e.target.value);
                clearError('state');
              }}
              options={INDIAN_STATES.map((st) => ({ value: st, label: st }))}
              required
              error={errors.state}
              disabled={isSubmitting}
            />

            <Input
              label="6-Digit Pincode"
              value={pincode}
              onChange={(e) => {
                setPincode(e.target.value);
                clearError('pincode');
              }}
              maxLength={6}
              required
              error={errors.pincode}
              disabled={isSubmitting}
            />
          </div>

          {/* Address Type Selection */}
          <div className="space-y-2 pt-2 border-t border-[#E8E5DF]">
            <Label>Address Category</Label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              {[
                { type: 'HOME' as AddressType, label: 'Home', desc: 'All-day delivery' },
                { type: 'WORK' as AddressType, label: 'Work', desc: '10 AM - 6 PM delivery' },
                { type: 'OTHER' as AddressType, label: 'Other', desc: 'Standard dispatch' },
              ].map((cat) => {
                const isSelected = addressType === cat.type;
                return (
                  <label
                    key={cat.type}
                    className={`relative flex items-center gap-3 p-3.5 border cursor-pointer transition-all duration-150 ${
                      isSelected
                        ? 'border-[#141413] bg-[#FAF8F5] shadow-xs'
                        : 'border-[#E8E5DF] bg-[#FFFFFF] hover:border-[#D6CEBE]'
                    } ${isSubmitting ? 'cursor-not-allowed opacity-60' : ''}`}
                  >
                    <Radio
                      name="addressType"
                      checked={isSelected}
                      onChange={() => setAddressType(cat.type)}
                      disabled={isSubmitting}
                      className="shrink-0"
                    />
                    <div className="flex flex-col">
                      <span className="text-xs font-medium text-[#141413]">{cat.label}</span>
                      <span className="text-[11px] font-light text-[#706E6B]">{cat.desc}</span>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Default Address Checkbox */}
          <div className="pt-2">
            <Checkbox
              label="Set as default shipping address for express checkout"
              checked={isDefault}
              onChange={(e) => setIsDefault(e.target.checked)}
              disabled={isSubmitting}
            />
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-4 border-t border-[#E8E5DF]">
            <div className="flex flex-col-reverse sm:flex-row sm:items-center gap-2.5 sm:gap-3">
              <Link href="/account/addresses" className="w-full sm:w-auto">
                <Button variant="ghost" size="md" mobileFullWidth disabled={isSubmitting}>
                  Cancel
                </Button>
              </Link>
              <Button
                type="submit"
                variant="primary"
                size="md"
                mobileFullWidth
                isLoading={isSubmitting}
                loadingText="Updating..."
                leftIcon={<Save className="h-4 w-4" />}
              >
                Save Changes
              </Button>
            </div>

            <Button
              variant="destructive"
              size="md"
              mobileFullWidth
              onClick={() => setIsDeleteDialogOpen(true)}
              leftIcon={<Trash2 className="h-4 w-4" />}
              disabled={isSubmitting}
            >
              Delete
            </Button>
          </div>
        </form>
      </div>

      {/* Delete Confirmation */}
      <ConfirmationDialog
        isOpen={isDeleteDialogOpen}
        onClose={() => setIsDeleteDialogOpen(false)}
        onConfirm={handleDelete}
        title="Delete Address?"
        description="Are you sure you want to permanently remove this delivery address? This action cannot be undone."
        confirmText="Yes, Delete"
        cancelText="Keep"
        variant="destructive"
        isLoading={isDeleting}
      />
    </div>
  );
}

export default function EditAddressPage({
  params,
}: {
  params: Promise<{ addressId: string }>;
}) {
  const { addressId } = use(params);
  const router = useRouter();
  const { user, customerProfile, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="space-y-6" aria-busy="true">
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-72 w-full" />
      </div>
    );
  }

  const existingAddress = customerProfile?.addresses?.find((a) => a.id === addressId);

  if (!existingAddress) {
    return (
      <div className="bg-[#FFFFFF] border border-[#E8E5DF] p-8">
        <ErrorState
          title="Address Not Found"
          description="The requested delivery address does not exist or may have been removed."
          retryLabel="Return to Address Book"
          onRetry={() => navigateWithProgress(() => router.push('/account/addresses'))}
        />
      </div>
    );
  }

  if (!user) return null;

  return <EditAddressFormContent key={existingAddress.id} address={existingAddress} userId={user.uid} />;
}
