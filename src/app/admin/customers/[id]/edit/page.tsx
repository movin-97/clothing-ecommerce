'use client';

// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Admin Edit Patron Profile & Status (/admin/customers/[id]/edit)
// Dedicated full-page route conforming to modal restriction policy.
// ==============================================================================

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Users,
  Save,
  Building2,
  Phone,
  Mail,
  ShieldAlert,
  FileText,
} from 'lucide-react';
import { AdminPageHeader, InlineAlert, ErrorState } from '@/components/admin';
import { useStaffAuth } from '@/features/admin/context/StaffAuthContext';
import { AccessDenied } from '@/features/admin/components/AccessDenied';
import {
  fetchAdminCustomerById,
  updateAdminCustomer,
  type AdminCustomerDetail,
  type AdminCustomerUpdatePayload,
} from '@/features/admin/services/admin-customer-service';
import { toast } from '@/components/shared';

export default function AdminCustomerEditPage() {
  const params = useParams();
  const router = useRouter();
  const { hasPermission, isSuperAdmin } = useStaffAuth();

  const customerId = params.id as string;
  const canEdit = isSuperAdmin || hasPermission('CUSTOMER_EDIT');

  const [customer, setCustomer] = useState<AdminCustomerDetail | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Form State
  const [displayName, setDisplayName] = useState<string>('');
  const [phoneNumber, setPhoneNumber] = useState<string>('');
  const [accountStatus, setAccountStatus] = useState<'ACTIVE' | 'FLAGGED_RTO' | 'SUSPENDED'>('ACTIVE');
  const [notes, setNotes] = useState<string>('');

  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    fetchAdminCustomerById(customerId)
      .then((data) => {
        if (!isMounted) return;
        if (!data) {
          setLoadError('Customer record not found.');
        } else {
          setCustomer(data);
          setDisplayName(data.displayName);
          setPhoneNumber(data.phoneNumber || '');
          setAccountStatus(data.accountStatus);
        }
        setIsLoading(false);
      })
      .catch((err) => {
        if (!isMounted) return;
        console.error('[AdminCustomerEdit] Fetch error:', err);
        setLoadError('Failed to load patron records.');
        setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [customerId]);

  if (!canEdit) {
    return (
      <AccessDenied
        requiredPermission="CUSTOMER_EDIT"
        message="You do not possess administrative clearance to edit customer accounts."
      />
    );
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-8 bg-[#E8E5DF]/50 animate-pulse w-1/3" />
        <div className="h-96 bg-white border border-[#E8E5DF] animate-pulse" />
      </div>
    );
  }

  if (loadError || !customer) {
    return (
      <ErrorState
        title="Customer Load Error"
        message={loadError || 'The requested customer profile could not be located.'}
        onRetry={() => router.push('/admin/customers')}
      />
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!displayName.trim()) {
      setFormError('Customer name cannot be empty.');
      return;
    }

    setIsSubmitting(true);

    try {
      const payload: AdminCustomerUpdatePayload = {
        displayName: displayName.trim(),
        phoneNumber: phoneNumber.trim() || undefined,
        accountStatus,
        notes: notes.trim() || undefined,
      };

      await updateAdminCustomer(customer.id, payload);

      toast.success('Patron Profile Updated', {
        description: `Profile for ${displayName} has been saved successfully.`,
      });

      router.push(`/admin/customers/${customer.id}`);
    } catch (err: unknown) {
      console.error('[AdminCustomerEdit] Submit error:', err);
      setFormError(err instanceof Error ? err.message : 'Failed to update customer in Supabase.');
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <AdminPageHeader
        title={`Edit Patron Profile: ${customer.displayName}`}
        subtitle={`Registered email: ${customer.email} • Manage VIP classification and delivery risk status`}
        breadcrumbs={[
          { label: 'Customers', href: '/admin/customers' },
          { label: 'Client Directory', href: '/admin/customers' },
          { label: customer.displayName, href: `/admin/customers/${customer.id}` },
          { label: 'Edit' },
        ]}
        actions={
          <Link
            href={`/admin/customers/${customer.id}`}
            className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#E8E5DF] bg-white text-xs text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Cancel</span>
          </Link>
        }
      />

      {formError && (
        <InlineAlert variant="error" title="Update Error">
          {formError}
        </InlineAlert>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Profile Coordinates */}
        <div className="bg-white border border-[#E8E5DF] p-6 space-y-6">
          <div className="flex items-center gap-2 pb-4 border-b border-[#E8E5DF]">
            <Users className="h-4 w-4 text-[#9E8975]" />
            <h2 className="text-sm uppercase tracking-wider font-semibold text-[#141413]">
              1. Patron Personal Coordinates
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs uppercase tracking-wider font-medium text-[#706E6B] mb-1.5">
                Full Display Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full text-sm border border-[#E8E5DF] bg-white px-3 py-2.5 text-[#141413] focus:border-[#141413] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs uppercase tracking-wider font-medium text-[#706E6B] mb-1.5">
                Primary Phone Number (+91 format)
              </label>
              <input
                type="tel"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder="+91 98200 12345"
                className="w-full text-sm font-mono border border-[#E8E5DF] bg-white px-3 py-2.5 text-[#141413] focus:border-[#141413] focus:outline-none"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs uppercase tracking-wider font-medium text-[#706E6B] mb-1.5">
                Verified Email Address (Managed via Supabase Auth)
              </label>
              <input
                type="email"
                disabled
                value={customer.email}
                className="w-full text-sm border border-[#E8E5DF] bg-[#F4F1EA] px-3 py-2.5 text-[#706E6B] cursor-not-allowed font-mono"
              />
            </div>
          </div>
        </div>

        {/* Account Status & Risk Tier */}
        <div className="bg-white border border-[#E8E5DF] p-6 space-y-6">
          <div className="flex items-center gap-2 pb-4 border-b border-[#E8E5DF]">
            <ShieldAlert className="h-4 w-4 text-[#9E8975]" />
            <h2 className="text-sm uppercase tracking-wider font-semibold text-[#141413]">
              2. Account Status & Delivery Risk Classification
            </h2>
          </div>

          <div className="space-y-4 text-xs">
            <div>
              <label className="block text-xs uppercase tracking-wider font-medium text-[#706E6B] mb-1.5">
                Account Classification Tier
              </label>
              <select
                value={accountStatus}
                onChange={(e) =>
                  setAccountStatus(e.target.value as 'ACTIVE' | 'FLAGGED_RTO' | 'SUSPENDED')
                }
                className="w-full text-sm border border-[#E8E5DF] bg-white px-3 py-2.5 text-[#141413] focus:border-[#141413] focus:outline-none"
              >
                <option value="ACTIVE">ACTIVE — Standard / VIP Ordering Privileges</option>
                <option value="FLAGGED_RTO">
                  FLAGGED_RTO — High Risk of Courier Rejection / Delivery Refusal
                </option>
                <option value="SUSPENDED">SUSPENDED — Blocked from Placing New Orders</option>
              </select>
            </div>

            <div className="p-4 bg-[#FBFBF9] border border-[#E8E5DF] text-[#706E6B] leading-relaxed">
              <strong className="text-[#141413] block mb-1">Classification Guidelines:</strong>
              <p>
                <strong>ACTIVE:</strong> Patron in good standing. Eligible for standard and express fulfillment.
              </p>
              <p className="mt-1">
                <strong>FLAGGED_RTO:</strong> Flags delivery risk. Dispatches require manual phone verification before courier handover.
              </p>
              <p className="mt-1">
                <strong>SUSPENDED:</strong> Suspends checkout for this account ID across the storefront.
              </p>
            </div>

            <div>
              <label className="block text-xs uppercase tracking-wider font-medium text-[#706E6B] mb-1.5">
                Internal Concierge Audit Note / Reason
              </label>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. VIP client requesting pre-order priority for Seasonal lookbook drop..."
                className="w-full text-xs border border-[#E8E5DF] bg-white p-3 text-[#141413] focus:border-[#141413] focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center justify-end gap-3 pt-2">
          <Link
            href={`/admin/customers/${customer.id}`}
            className="px-5 py-2.5 border border-[#E8E5DF] bg-white text-xs uppercase tracking-wider font-medium text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] transition-colors"
          >
            Discard
          </Link>

          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex items-center gap-2 px-6 py-2.5 bg-[#141413] text-white text-xs uppercase tracking-wider font-medium hover:bg-[#9E8975] disabled:opacity-50 transition-colors"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{isSubmitting ? 'Saving Profile...' : 'Save Changes'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
