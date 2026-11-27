'use client';

import React from 'react';
import Link from 'next/link';
import {
  User as UserIcon,
  MapPin,
  KeyRound,
  Package,
  ArrowRight,
  ShieldCheck,
  Plus,
} from 'lucide-react';
import { useAuth } from '@/features/authentication';
import { Button, Badge } from '@/components/shared';

export default function AccountOverviewPage() {
  const { user, customerProfile } = useAuth();

  const displayName = customerProfile?.displayName || user?.displayName || 'Valued Client';
  const email = customerProfile?.email || user?.email || 'N/A';
  const phone = customerProfile?.phoneNumber || 'Not provided';
  const addresses = customerProfile?.addresses || [];
  const defaultAddress = addresses.find((a) => a.isDefault) || addresses[0];

  return (
    <div className="space-y-8">
      {/* Welcome Banner */}
      <div className="bg-[#FFFFFF] border border-[#E8E5DF] p-6 sm:p-8 shadow-xs">
        <span className="text-[10px] font-medium tracking-[0.22em] uppercase text-[#9E8975]">
          Client Dashboard
        </span>
        <h1 className="mt-1 font-serif text-2xl sm:text-3xl font-normal text-[#141413]">
          Welcome, {displayName}
        </h1>
        <p className="mt-2 text-xs sm:text-sm font-light text-[#706E6B] leading-relaxed max-w-xl">
          Manage your personal customer identity, delivery addresses, security preferences, and order tracking from your private client portal.
        </p>
      </div>

      {/* Grid of Summary Modules */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Module 1: Personal Details */}
        <div className="bg-[#FFFFFF] border border-[#E8E5DF] p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-[#E8E5DF]">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#141413]">
                <UserIcon className="h-4 w-4 text-[#9E8975]" />
                <span>Personal Profile</span>
              </div>
              <Link
                href="/account/profile/edit"
                className="text-[11px] font-medium text-[#9E8975] hover:text-[#141413] transition-colors"
              >
                Edit
              </Link>
            </div>

            <div className="mt-4 space-y-2 text-xs font-light text-[#706E6B]">
              <p>
                <strong className="font-medium text-[#141413]">Name: </strong>
                {displayName}
              </p>
              <p>
                <strong className="font-medium text-[#141413]">Email: </strong>
                {email}
              </p>
              <p>
                <strong className="font-medium text-[#141413]">Phone: </strong>
                {phone}
              </p>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-[#E8E5DF]/70">
            <Link
              href="/account/profile"
              className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-[0.14em] text-[#141413] hover:text-[#9E8975] transition-colors"
            >
              <span>View Full Profile</span>
              <ArrowRight className="h-3.5 w-3.5 stroke-[1.5]" />
            </Link>
          </div>
        </div>

        {/* Module 2: Default Address */}
        <div className="bg-[#FFFFFF] border border-[#E8E5DF] p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-[#E8E5DF]">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#141413]">
                <MapPin className="h-4 w-4 text-[#9E8975]" />
                <span>Default Address</span>
              </div>
              <Link
                href="/account/addresses"
                className="text-[11px] font-medium text-[#9E8975] hover:text-[#141413] transition-colors"
              >
                Manage
              </Link>
            </div>

            <div className="mt-4 text-xs font-light text-[#706E6B]">
              {defaultAddress ? (
                <div className="space-y-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-medium text-[#141413]">{defaultAddress.name}</span>
                    <Badge variant="secondary" size="sm">
                      {defaultAddress.addressType}
                    </Badge>
                  </div>
                  <p>{defaultAddress.addressLine1}</p>
                  {defaultAddress.addressLine2 && <p>{defaultAddress.addressLine2}</p>}
                  <p>
                    {defaultAddress.city}, {defaultAddress.state} - {defaultAddress.pincode}
                  </p>
                  <p>Phone: {defaultAddress.phone}</p>
                </div>
              ) : (
                <div className="text-center py-4 space-y-3">
                  <p className="text-xs text-[#706E6B]">No delivery addresses saved yet.</p>
                  <Link href="/account/addresses/new">
                    <Button variant="secondary" size="sm" leftIcon={<Plus className="h-3 w-3" />}>
                      Add First Address
                    </Button>
                  </Link>
                </div>
              )}
            </div>
          </div>

          {defaultAddress && (
            <div className="mt-6 pt-4 border-t border-[#E8E5DF]/70">
              <Link
                href="/account/addresses"
                className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-[0.14em] text-[#141413] hover:text-[#9E8975] transition-colors"
              >
                <span>View Address Book ({addresses.length})</span>
                <ArrowRight className="h-3.5 w-3.5 stroke-[1.5]" />
              </Link>
            </div>
          )}
        </div>

        {/* Module 3: Orders & Tracking */}
        <div className="bg-[#FFFFFF] border border-[#E8E5DF] p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 pb-3 border-b border-[#E8E5DF] text-xs font-semibold uppercase tracking-wider text-[#141413]">
              <Package className="h-4 w-4 text-[#9E8975]" />
              <span>Orders & Dispatch</span>
            </div>

            <p className="mt-4 text-xs font-light text-[#706E6B] leading-relaxed">
              Track live shipment dispatch status, view GST invoices, and access our 7-day doorstep return and size exchange portal.
            </p>
          </div>

          <div className="mt-6 pt-4 border-t border-[#E8E5DF]/70">
            <Link
              href="/account/orders"
              className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-[0.14em] text-[#141413] hover:text-[#9E8975] transition-colors"
            >
              <span>View All Orders & Dispatches</span>
              <ArrowRight className="h-3.5 w-3.5 stroke-[1.5]" />
            </Link>
          </div>
        </div>

        {/* Module 4: Account Security */}
        <div className="bg-[#FFFFFF] border border-[#E8E5DF] p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 pb-3 border-b border-[#E8E5DF] text-xs font-semibold uppercase tracking-wider text-[#141413]">
              <ShieldCheck className="h-4 w-4 text-[#9E8975]" />
              <span>Security & Password</span>
            </div>

            <p className="mt-4 text-xs font-light text-[#706E6B] leading-relaxed">
              Maintain the integrity of your bespoke salon reservations by keeping your authentication credentials updated.
            </p>
          </div>

          <div className="mt-6 pt-4 border-t border-[#E8E5DF]/70">
            <Link
              href="/account/change-password"
              className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-[0.14em] text-[#141413] hover:text-[#9E8975] transition-colors"
            >
              <KeyRound className="h-3.5 w-3.5 stroke-[1.5]" />
              <span>Update Password</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
