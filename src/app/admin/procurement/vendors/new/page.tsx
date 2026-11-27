'use client';

// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Admin Onboard Supplier (/admin/procurement/vendors/new)
// Dedicated full-page route conforming to modal restriction policy.
// ==============================================================================

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Truck, Save, Building2, CreditCard, MapPin, FileText } from 'lucide-react';
import { AdminPageHeader, InlineAlert } from '@/components/admin';
import { useStaffAuth } from '@/features/admin/context/StaffAuthContext';
import { AccessDenied } from '@/features/admin/components/AccessDenied';
import {
  createAdminVendor,
  type AdminVendorFormData,
} from '@/features/admin/services/admin-procurement-service';
import { useToast } from '@/components/shared';

const INDIAN_STATES = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa',
  'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala',
  'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland',
  'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura',
  'Uttar Pradesh', 'Uttarakhand', 'West Bengal', 'Delhi', 'Jammu and Kashmir', 'Ladakh'
];

export default function AdminNewVendorPage() {
  const router = useRouter();
  const { toast } = useToast();
  const { hasPermission, isSuperAdmin } = useStaffAuth();

  const canManage = isSuperAdmin || hasPermission('PROCUREMENT_CREATE');

  const [code, setCode] = useState<string>('');
  const [name, setName] = useState<string>('');
  const [contactPerson, setContactPerson] = useState<string>('');
  const [phone, setPhone] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [gstin, setGstin] = useState<string>('');
  const [pan, setPan] = useState<string>('');
  const [address, setAddress] = useState<string>('');
  const [state, setState] = useState<string>('Maharashtra');
  const [pincode, setPincode] = useState<string>('');
  const [paymentTerms, setPaymentTerms] = useState<string>('Net 30');
  const [notes, setNotes] = useState<string>('');
  const [status, setStatus] = useState<'ACTIVE' | 'INACTIVE'>('ACTIVE');

  // Bank details
  const [bankName, setBankName] = useState<string>('');
  const [accountNumber, setAccountNumber] = useState<string>('');
  const [accountHolder, setAccountHolder] = useState<string>('');
  const [ifsc, setIfsc] = useState<string>('');

  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  if (!canManage) {
    return (
      <AccessDenied
        requiredPermission="PROCUREMENT_CREATE"
        message="You do not possess administrative clearance to register new artisan suppliers."
      />
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError('Supplier business name is required.');
      return;
    }

    if (gstin.trim() && !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(gstin.trim().toUpperCase())) {
      setError('Invalid Indian GSTIN format. Expected 15-character statutory format (e.g., 27AAAAA0000A1Z5).');
      return;
    }

    if (pincode.trim() && !/^\d{6}$/.test(pincode.trim())) {
      setError('Indian postal code must be exactly 6 digits.');
      return;
    }

    setIsSubmitting(true);

    try {
      const payload: AdminVendorFormData = {
        code: code.trim() || `VND-${Math.floor(100 + Math.random() * 900)}`,
        name: name.trim(),
        contactPerson: contactPerson.trim() || undefined,
        phone: phone.trim() || undefined,
        email: email.trim() || undefined,
        gstin: gstin.trim().toUpperCase() || undefined,
        pan: pan.trim().toUpperCase() || undefined,
        address: address.trim() || undefined,
        state: state.trim() || undefined,
        pincode: pincode.trim() || undefined,
        paymentTerms,
        notes: notes.trim() || undefined,
        status,
        bankDetails: {
          bankName: bankName.trim(),
          accountHolder: accountHolder.trim(),
          accountNumber: accountNumber.trim(),
          ifsc: ifsc.trim().toUpperCase(),
        },
      };

      const result = await createAdminVendor(payload);

      toast.success('Supplier Onboarded', {
        description: `Vendor ${name} (${result.code}) registered successfully in procurement directory.`,
      });

      router.push('/admin/procurement/vendors');
    } catch (err: unknown) {
      console.error('[AdminNewVendor] Onboard error:', err);
      setError(err instanceof Error ? err.message : 'Failed to register supplier in Supabase.');
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <AdminPageHeader
        title="Onboard Artisan Supplier"
        subtitle="Register verified fabric mills, dyeing masters, and tailoring workshops into the procurement directory"
        breadcrumbs={[
          { label: 'Procurement' },
          { label: 'Vendors', href: '/admin/procurement/vendors' },
          { label: 'Onboard Supplier' },
        ]}
        actions={
          <Link
            href="/admin/procurement/vendors"
            className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#E8E5DF] bg-white text-xs text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Cancel</span>
          </Link>
        }
      />

      {error && (
        <InlineAlert variant="error" title="Onboarding Error">
          {error}
        </InlineAlert>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Basic Business Details */}
        <div className="bg-white border border-[#E8E5DF] p-6 space-y-6">
          <div className="flex items-center gap-2 pb-4 border-b border-[#E8E5DF]">
            <Building2 className="h-4 w-4 text-[#9E8975]" />
            <h2 className="text-sm uppercase tracking-wider font-semibold text-[#141413]">
              1. Supplier Identity & Contact
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs uppercase tracking-wider font-medium text-[#706E6B] mb-1.5">
                Supplier Business Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Chanderi Heritage Weaves Pvt Ltd"
                className="w-full text-sm border border-[#E8E5DF] bg-white px-3 py-2.5 text-[#141413] focus:border-[#141413] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs uppercase tracking-wider font-medium text-[#706E6B] mb-1.5">
                Vendor Code (Optional, auto-generated if blank)
              </label>
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="e.g. VND-CHAND-01"
                className="w-full text-sm font-mono border border-[#E8E5DF] bg-white px-3 py-2.5 text-[#141413] focus:border-[#141413] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs uppercase tracking-wider font-medium text-[#706E6B] mb-1.5">
                Principal Contact Person
              </label>
              <input
                type="text"
                value={contactPerson}
                onChange={(e) => setContactPerson(e.target.value)}
                placeholder="e.g. Raghuvir Sharma (Master Weaver)"
                className="w-full text-sm border border-[#E8E5DF] bg-white px-3 py-2.5 text-[#141413] focus:border-[#141413] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs uppercase tracking-wider font-medium text-[#706E6B] mb-1.5">
                Operational Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as 'ACTIVE' | 'INACTIVE')}
                className="w-full text-sm border border-[#E8E5DF] bg-white px-3 py-2.5 text-[#141413] focus:border-[#141413] focus:outline-none"
              >
                <option value="ACTIVE">ACTIVE (Authorized for Purchase Orders)</option>
                <option value="INACTIVE">INACTIVE (Temporarily Suspended)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs uppercase tracking-wider font-medium text-[#706E6B] mb-1.5">
                Direct Phone / WhatsApp
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98765 43210"
                className="w-full text-sm border border-[#E8E5DF] bg-white px-3 py-2.5 text-[#141413] focus:border-[#141413] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs uppercase tracking-wider font-medium text-[#706E6B] mb-1.5">
                Procurement Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="procurement@chanderiheritage.com"
                className="w-full text-sm border border-[#E8E5DF] bg-white px-3 py-2.5 text-[#141413] focus:border-[#141413] focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Statutory & Sourcing Address */}
        <div className="bg-white border border-[#E8E5DF] p-6 space-y-6">
          <div className="flex items-center gap-2 pb-4 border-b border-[#E8E5DF]">
            <MapPin className="h-4 w-4 text-[#9E8975]" />
            <h2 className="text-sm uppercase tracking-wider font-semibold text-[#141413]">
              2. Statutory GSTIN & Business Location
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs uppercase tracking-wider font-medium text-[#706E6B] mb-1.5">
                Indian GSTIN (15 Alphanumeric)
              </label>
              <input
                type="text"
                value={gstin}
                onChange={(e) => setGstin(e.target.value.toUpperCase())}
                placeholder="27AAAAA0000A1Z5"
                maxLength={15}
                className="w-full text-sm font-mono uppercase border border-[#E8E5DF] bg-white px-3 py-2.5 text-[#141413] focus:border-[#141413] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs uppercase tracking-wider font-medium text-[#706E6B] mb-1.5">
                Permanent Account Number (PAN)
              </label>
              <input
                type="text"
                value={pan}
                onChange={(e) => setPan(e.target.value.toUpperCase())}
                placeholder="AAAAA0000A"
                maxLength={10}
                className="w-full text-sm font-mono uppercase border border-[#E8E5DF] bg-white px-3 py-2.5 text-[#141413] focus:border-[#141413] focus:outline-none"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs uppercase tracking-wider font-medium text-[#706E6B] mb-1.5">
                Workshop / Warehouse Address
              </label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Plot 42, Handloom Craft Cluster, Weaver Colony"
                className="w-full text-sm border border-[#E8E5DF] bg-white px-3 py-2.5 text-[#141413] focus:border-[#141413] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs uppercase tracking-wider font-medium text-[#706E6B] mb-1.5">
                State / Territory
              </label>
              <select
                value={state}
                onChange={(e) => setState(e.target.value)}
                className="w-full text-sm border border-[#E8E5DF] bg-white px-3 py-2.5 text-[#141413] focus:border-[#141413] focus:outline-none"
              >
                {INDIAN_STATES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs uppercase tracking-wider font-medium text-[#706E6B] mb-1.5">
                Postal Code (PIN)
              </label>
              <input
                type="text"
                value={pincode}
                onChange={(e) => setPincode(e.target.value)}
                placeholder="400001"
                maxLength={6}
                className="w-full text-sm font-mono border border-[#E8E5DF] bg-white px-3 py-2.5 text-[#141413] focus:border-[#141413] focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Commercial Terms & Banking Details */}
        <div className="bg-white border border-[#E8E5DF] p-6 space-y-6">
          <div className="flex items-center gap-2 pb-4 border-b border-[#E8E5DF]">
            <CreditCard className="h-4 w-4 text-[#9E8975]" />
            <h2 className="text-sm uppercase tracking-wider font-semibold text-[#141413]">
              3. Commercial Settlement & Banking Coordinates
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs uppercase tracking-wider font-medium text-[#706E6B] mb-1.5">
                Default Payment Settlement Terms
              </label>
              <select
                value={paymentTerms}
                onChange={(e) => setPaymentTerms(e.target.value)}
                className="w-full text-sm border border-[#E8E5DF] bg-white px-3 py-2.5 text-[#141413] focus:border-[#141413] focus:outline-none"
              >
                <option value="Immediate / Advance">Immediate / Advance</option>
                <option value="50% Advance, 50% on GRN">50% Advance, 50% on GRN</option>
                <option value="Net 15">Net 15 Days</option>
                <option value="Net 30">Net 30 Days (Standard Standard Terms)</option>
                <option value="Net 45">Net 45 Days</option>
                <option value="Net 60">Net 60 Days</option>
              </select>
            </div>

            <div>
              <label className="block text-xs uppercase tracking-wider font-medium text-[#706E6B] mb-1.5">
                Bank Name
              </label>
              <input
                type="text"
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                placeholder="e.g. HDFC Bank, Fort Branch"
                className="w-full text-sm border border-[#E8E5DF] bg-white px-3 py-2.5 text-[#141413] focus:border-[#141413] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs uppercase tracking-wider font-medium text-[#706E6B] mb-1.5">
                Account Holder Name
              </label>
              <input
                type="text"
                value={accountHolder}
                onChange={(e) => setAccountHolder(e.target.value)}
                placeholder="e.g. Chanderi Heritage Weaves"
                className="w-full text-sm border border-[#E8E5DF] bg-white px-3 py-2.5 text-[#141413] focus:border-[#141413] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs uppercase tracking-wider font-medium text-[#706E6B] mb-1.5">
                Bank Account Number
              </label>
              <input
                type="text"
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
                placeholder="50200012345678"
                className="w-full text-sm font-mono border border-[#E8E5DF] bg-white px-3 py-2.5 text-[#141413] focus:border-[#141413] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs uppercase tracking-wider font-medium text-[#706E6B] mb-1.5">
                RTGS / NEFT IFSC Code
              </label>
              <input
                type="text"
                value={ifsc}
                onChange={(e) => setIfsc(e.target.value.toUpperCase())}
                placeholder="HDFC0000060"
                maxLength={11}
                className="w-full text-sm font-mono uppercase border border-[#E8E5DF] bg-white px-3 py-2.5 text-[#141413] focus:border-[#141413] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs uppercase tracking-wider font-medium text-[#706E6B] mb-1.5">
                Quality & Sourcing Audit Notes
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Specializes in Hand-spun Zari and pure mulberry silk"
                className="w-full text-sm border border-[#E8E5DF] bg-white px-3 py-2.5 text-[#141413] focus:border-[#141413] focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center justify-end gap-3 pt-2">
          <Link
            href="/admin/procurement/vendors"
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
            <span>{isSubmitting ? 'Registering Supplier...' : 'Complete Onboarding'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
