'use client';

import React from 'react';
import Link from 'next/link';
import { User, Mail, Phone, Calendar, ShieldCheck, Edit3 } from 'lucide-react';
import { useAuth } from '@/features/authentication';
import { Button, Badge } from '@/components/shared';

export default function MyProfilePage() {
  const { user, customerProfile } = useAuth();

  const displayName = customerProfile?.displayName || user?.displayName || 'Not provided';
  const email = customerProfile?.email || user?.email || 'Not provided';
  const phone = customerProfile?.phoneNumber || 'Not provided';
  const status = customerProfile?.accountStatus || 'ACTIVE';
  const createdAt = customerProfile?.createdAt
    ? new Date(customerProfile.createdAt).toLocaleDateString('en-IN', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : 'Active Client';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-[#FFFFFF] border border-[#E8E5DF] p-6 shadow-xs">
        <div>
          <span className="text-[10px] font-medium tracking-[0.22em] uppercase text-[#9E8975]">
            Identity & Credentials
          </span>
          <h1 className="mt-1 font-serif text-2xl font-normal text-[#141413]">
            My Profile
          </h1>
          <p className="mt-1 text-xs font-light text-[#706E6B]">
            Your personal identity records and contact preferences for Elavin Fashion Hub orders.
          </p>
        </div>

        <Link href="/account/profile/edit">
          <Button variant="primary" size="md" leftIcon={<Edit3 className="h-3.5 w-3.5" />}>
            Edit Profile
          </Button>
        </Link>
      </div>

      {/* Details Card */}
      <div className="bg-[#FFFFFF] border border-[#E8E5DF] divide-y divide-[#E8E5DF] shadow-xs">
        {/* Full Name */}
        <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-3 text-xs text-[#706E6B]">
            <User className="h-4 w-4 text-[#9E8975]" />
            <span className="font-medium uppercase tracking-wider text-[#141413]">Full Legal Name</span>
          </div>
          <span className="text-sm font-light text-[#141413]">{displayName}</span>
        </div>

        {/* Email Address */}
        <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-3 text-xs text-[#706E6B]">
            <Mail className="h-4 w-4 text-[#9E8975]" />
            <span className="font-medium uppercase tracking-wider text-[#141413]">Email Address</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm font-light text-[#141413]">{email}</span>
            {user?.emailVerified ? (
              <Badge variant="success" size="sm">Verified</Badge>
            ) : (
              <Link href="/verify-email">
                <Badge variant="warning" size="sm">Unverified</Badge>
              </Link>
            )}
          </div>
        </div>

        {/* Contact Phone */}
        <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-3 text-xs text-[#706E6B]">
            <Phone className="h-4 w-4 text-[#9E8975]" />
            <span className="font-medium uppercase tracking-wider text-[#141413]">Contact Phone</span>
          </div>
          <span className="text-sm font-light text-[#141413]">{phone}</span>
        </div>

        {/* Account Status */}
        <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-3 text-xs text-[#706E6B]">
            <ShieldCheck className="h-4 w-4 text-[#9E8975]" />
            <span className="font-medium uppercase tracking-wider text-[#141413]">Account Tier</span>
          </div>
          <Badge variant={status === 'ACTIVE' ? 'accent' : 'destructive'} size="sm">
            {status}
          </Badge>
        </div>

        {/* Member Since */}
        <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-3 text-xs text-[#706E6B]">
            <Calendar className="h-4 w-4 text-[#9E8975]" />
            <span className="font-medium uppercase tracking-wider text-[#141413]">Client Since</span>
          </div>
          <span className="text-sm font-light text-[#141413]">{createdAt}</span>
        </div>
      </div>
    </div>
  );
}
