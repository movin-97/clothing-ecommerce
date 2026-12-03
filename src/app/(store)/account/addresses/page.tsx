'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { navigateWithProgress } from '@/lib/navigation-progress';
import {
  MapPin,
  Plus,
  Trash2,
  Edit2,
  Star,
  CheckCircle2,
} from 'lucide-react';
import { useAuth } from '@/features/authentication';
import {
  deleteAddress,
  setDefaultAddress,
  formatAuthError,
} from '@/features/authentication/services/auth-service';
import type { AddressObject } from '@/types';
import {
  Button,
  Badge,
  EmptyState,
  ConfirmationDialog,
  toast,
} from '@/components/shared';

export default function AddressBookPage() {
  const router = useRouter();
  const { user, customerProfile, refreshProfile, applyProfileUpdate } = useAuth();
  const addresses = customerProfile?.addresses || [];

  const [addressToDelete, setAddressToDelete] = useState<AddressObject | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);

  const handleDelete = async () => {
    if (!user || !addressToDelete) return;

    setIsDeleting(true);
    try {
      const updatedAddresses = await deleteAddress(user.uid, addressToDelete.id);
      if (updatedAddresses) applyProfileUpdate(user.uid, { addresses: updatedAddresses });
      else await refreshProfile();
      toast.success('Address Removed', {
        description: 'The selected delivery address has been removed.',
      });
      setAddressToDelete(null);
    } catch (err) {
      toast.error('Deletion Failed', {
        description: formatAuthError(err),
      });
    } finally {
      setIsDeleting(false);
    }
  };

  const handleSetDefault = async (address: AddressObject) => {
    if (!user || address.isDefault) return;

    setActionLoadingId(address.id);
    try {
      const updatedAddresses = await setDefaultAddress(user.uid, address.id);
      if (updatedAddresses) applyProfileUpdate(user.uid, { addresses: updatedAddresses });
      else await refreshProfile();
      toast.success('Default Address Updated', {
        description: `${address.name}'s address is now your primary dispatch destination.`,
      });
    } catch (err) {
      toast.error('Update Failed', {
        description: formatAuthError(err),
      });
    } finally {
      setActionLoadingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-[#FFFFFF] border border-[#E8E5DF] p-6 shadow-xs">
        <div>
          <span className="text-[10px] font-medium tracking-[0.22em] uppercase text-[#9E8975]">
            Delivery Destinations
          </span>
          <h1 className="mt-1 font-serif text-2xl font-normal text-[#141413]">
            Address Book
          </h1>
          <p className="mt-1 text-xs font-light text-[#706E6B]">
            Manage your verified shipping locations for white-glove Elavin Fashion Hub deliveries.
          </p>
        </div>

        <Link href="/account/addresses/new">
          <Button variant="primary" size="md" leftIcon={<Plus className="h-3.5 w-3.5" />}>
            Add New Address
          </Button>
        </Link>
      </div>

      {/* Address Cards Grid or Empty State */}
      {addresses.length === 0 ? (
        <div className="bg-[#FFFFFF] border border-[#E8E5DF] p-6">
          <EmptyState
            icon={<MapPin className="h-6 w-6" />}
            title="No Saved Addresses"
            description="You have not added any delivery destinations yet. Save your primary residence or office for expedited checkout."
            actionLabel="Add First Address"
            onAction={() => {
              navigateWithProgress(() => router.push('/account/addresses/new'));
            }}
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {addresses.map((address) => (
            <div
              key={address.id}
              className={`bg-[#FFFFFF] border p-6 flex flex-col justify-between transition-all duration-200 shadow-2xs ${
                address.isDefault ? 'border-[#141413] ring-1 ring-[#141413]/10' : 'border-[#E8E5DF]'
              }`}
            >
              <div>
                {/* Card Header with Badges */}
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E8E5DF]">
                  <div className="flex items-center gap-2">
                    <span className="font-serif text-base font-normal text-[#141413]">
                      {address.name}
                    </span>
                    <Badge variant="secondary" size="sm">
                      {address.addressType}
                    </Badge>
                  </div>

                  {address.isDefault && (
                    <Badge variant="default" size="sm" className="gap-1">
                      <CheckCircle2 className="h-2.5 w-2.5" /> Primary
                    </Badge>
                  )}
                </div>

                {/* Address Details */}
                <div className="mt-4 space-y-1 text-xs font-light text-[#706E6B] leading-relaxed">
                  <p className="text-[#141413]">{address.addressLine1}</p>
                  {address.addressLine2 && <p>{address.addressLine2}</p>}
                  {address.landmark && <p className="italic text-[#706E6B]">Near: {address.landmark}</p>}
                  <p>
                    {address.city}, {address.state} —{' '}
                    <strong className="font-medium text-[#141413]">{address.pincode}</strong>
                  </p>
                  <p className="pt-1 text-[#141413]">Phone: {address.phone}</p>
                </div>
              </div>

              {/* Actions Footer */}
              <div className="mt-6 pt-4 border-t border-[#E8E5DF] flex items-center justify-between text-xs">
                <div>
                  {!address.isDefault ? (
                    <button
                      type="button"
                      onClick={() => handleSetDefault(address)}
                      disabled={actionLoadingId === address.id}
                      className="inline-flex items-center gap-1 text-[11px] font-medium uppercase tracking-wider text-[#9E8975] hover:text-[#141413] transition-colors disabled:opacity-50"
                    >
                      <Star className="h-3.5 w-3.5 stroke-[1.5]" />
                      <span>{actionLoadingId === address.id ? 'Setting...' : 'Set as Default'}</span>
                    </button>
                  ) : (
                    <span className="text-[10px] uppercase tracking-wider text-[#047857] font-medium flex items-center gap-1">
                      <CheckCircle2 className="h-3 w-3" /> Default Address
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-3">
                  <Link
                    href={`/account/addresses/${address.id}`}
                    className="p-1.5 text-[#706E6B] hover:text-[#141413] transition-colors"
                    aria-label={`Edit ${address.name}'s address`}
                  >
                    <Edit2 className="h-3.5 w-3.5 stroke-[1.5]" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => setAddressToDelete(address)}
                    className="p-1.5 text-[#991B1B] hover:text-[#7F1D1D] transition-colors"
                    aria-label={`Delete ${address.name}'s address`}
                  >
                    <Trash2 className="h-3.5 w-3.5 stroke-[1.5]" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Delete Address Confirmation Dialog */}
      <ConfirmationDialog
        isOpen={Boolean(addressToDelete)}
        onClose={() => setAddressToDelete(null)}
        onConfirm={handleDelete}
        title="Remove Delivery Address?"
        description={
          addressToDelete ? (
            <span>
              Are you sure you want to remove the address for{' '}
              <strong className="text-[#141413] font-medium">{addressToDelete.name}</strong> ({addressToDelete.city}, {addressToDelete.pincode})? This action cannot be reversed.
            </span>
          ) : (
            'Are you sure you want to remove this address?'
          )
        }
        confirmText="Yes, Remove Address"
        cancelText="Keep Address"
        variant="destructive"
        isLoading={isDeleting}
      />
    </div>
  );
}
