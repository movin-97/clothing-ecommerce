'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Bell, ShieldCheck, FileText, AlertTriangle, Save } from 'lucide-react';
import { useAuth } from '@/features/authentication';
import { Button, Checkbox, toast } from '@/components/shared';

export default function AccountSettingsPage() {
  const { user } = useAuth();

  const [orderSms, setOrderSms] = useState(true);
  const [marketingEmail, setMarketingEmail] = useState(false);
  const [dpdpConsented, setDpdpConsented] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const handleSavePreferences = () => {
    setIsSaving(true);
    setTimeout(() => {
      setIsSaving(false);
      toast.success('Preferences Saved', {
        description: 'Your communication and privacy preferences have been updated.',
      });
    }, 600);
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="bg-[#FFFFFF] border border-[#E8E5DF] p-6 shadow-xs">
        <span className="text-[10px] font-medium tracking-[0.22em] uppercase text-[#9E8975]">
          Client Preferences
        </span>
        <h1 className="mt-1 font-serif text-2xl font-normal text-[#141413]">
          Account Settings
        </h1>
        <p className="mt-1 text-xs font-light text-[#706E6B]">
          Configure notification channels, communication frequency, and privacy rights.
        </p>
      </div>

      {/* Notifications Module */}
      <div className="bg-[#FFFFFF] border border-[#E8E5DF] p-6 sm:p-8 shadow-xs space-y-6">
        <div className="flex items-center gap-2 pb-3 border-b border-[#E8E5DF] text-xs font-semibold uppercase tracking-wider text-[#141413]">
          <Bell className="h-4 w-4 text-[#9E8975]" />
          <span>Notification & Dispatch Alerts</span>
        </div>

        <div className="space-y-4">
          <Checkbox
            label="Order Fulfillment & Delivery SMS Alerts"
            helperText="Receive timely SMS and WhatsApp updates regarding parcel allocation, courier dispatch, out-for-delivery alerts, and doorstep OTP verification."
            checked={orderSms}
            onChange={(e) => setOrderSms(e.target.checked)}
          />

          <Checkbox
            label="Curated Lookbook & Seasonal Salon Invitations"
            helperText="Receive private previews of limited silk capsules, bespoke bridal archives, and invitation-only storefront previews via email."
            checked={marketingEmail}
            onChange={(e) => setMarketingEmail(e.target.checked)}
          />
        </div>

        <div className="pt-2">
          <Button
            variant="primary"
            size="md"
            onClick={handleSavePreferences}
            isLoading={isSaving}
            loadingText="Saving Preferences..."
            leftIcon={<Save className="h-4 w-4" />}
          >
            Save Preferences
          </Button>
        </div>
      </div>

      {/* Data Protection & Privacy Rights (DPDP Act, 2023) */}
      <div className="bg-[#FFFFFF] border border-[#E8E5DF] p-6 sm:p-8 shadow-xs space-y-6">
        <div className="flex items-center gap-2 pb-3 border-b border-[#E8E5DF] text-xs font-semibold uppercase tracking-wider text-[#141413]">
          <ShieldCheck className="h-4 w-4 text-[#9E8975]" />
          <span>Data Privacy & DPDP Act (2023) Rights</span>
        </div>

        <div className="space-y-3 text-xs font-light text-[#706E6B] leading-relaxed">
          <p>
            Under India&apos;s Digital Personal Data Protection (DPDP) Act, 2023, you maintain complete sovereignty over your digital personal data recorded with Elavin Fashion Hub.
          </p>

          <div className="p-4 bg-[#FBFBF9] border border-[#E8E5DF] space-y-2">
            <h4 className="text-xs font-medium uppercase tracking-wider text-[#141413]">
              Your Enforceable Rights:
            </h4>
            <ul className="list-disc list-inside space-y-1">
              <li>Right to access personal data and summary of processing activities</li>
              <li>Right to correction and completion of inaccurate contact or identity records</li>
              <li>Right to erasure of personal data that is no longer necessary for tax or legal retention</li>
              <li>Right to grievance redressal regarding data handling practices</li>
            </ul>
          </div>

          <Checkbox
            label="I confirm my ongoing consent for lawful transaction fulfillment and invoicing data processing"
            checked={dpdpConsented}
            onChange={(e) => setDpdpConsented(e.target.checked)}
          />

          <div className="pt-2 flex items-center gap-2 text-xs">
            <FileText className="h-3.5 w-3.5 text-[#9E8975]" />
            <span>Read our complete </span>
            <Link href="/privacy" className="text-[#141413] underline font-medium hover:text-[#9E8975]">
              DPDP Privacy Policy
            </Link>
          </div>
        </div>
      </div>

      {/* Account Deletion Request Card */}
      <div className="bg-[#FEF2F2]/60 border border-[#FECACA] p-6 sm:p-8 shadow-xs space-y-4">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#991B1B]">
          <AlertTriangle className="h-4 w-4" />
          <span>Account Deletion & Data Erasure</span>
        </div>

        <p className="text-xs font-light text-[#706E6B] leading-relaxed">
          To permanently close your Elavin account and initiate data erasure pursuant to Section 12 of the DPDP Act, submit an erasure request to our Data Protection Officer. Note that tax invoices and GST ledgers are retained for 8 years per Section 36 of the Central Goods and Services Tax (CGST) Act, 2017.
        </p>

        <div className="pt-1">
          <Link href="/contact?topic=data-erasure">
            <Button variant="outline" size="sm" className="border-[#991B1B] text-[#991B1B] hover:bg-[#991B1B] hover:text-white">
              Request Account Erasure
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
