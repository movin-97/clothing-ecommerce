'use client';

// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Admin Settings: Store Operations Overview & Navigation Hub
// ==============================================================================

import React from 'react';
import Link from 'next/link';
import {
  Settings,
  Receipt,
  Truck,
  CreditCard,
  UserCheck,
  ShieldCheck,
  ScrollText,
  ArrowRight,
  Shield,
  Building,
} from 'lucide-react';
import { AdminPageHeader } from '@/components/admin';
import { PermissionGuard, SettingsSubnav } from '@/features/admin';

const SETTINGS_SECTIONS = [
  {
    title: 'General Brand Identity',
    description: 'Corporate house name, concierge hotline, registered address, operating hours, and DPDP compliance officers.',
    href: '/admin/settings/general',
    icon: Building,
    tag: 'Identity & Legal',
  },
  {
    title: 'GST & Statutory Taxes (Rule 46)',
    description: 'Corporate GSTIN, jurisdictional state codes, sequential invoice numbering, and apparel tax slabs (5% / 12%).',
    href: '/admin/settings/tax',
    icon: Receipt,
    tag: 'Compliance',
  },
  {
    title: 'Shipping Rules & Couriers',
    description: 'Complimentary delivery thresholds, express priority fees, 7-day return lifecycles, and approved courier partners.',
    href: '/admin/settings/shipping',
    icon: Truck,
    tag: 'Fulfillment',
  },
  {
    title: 'Razorpay Payment Gateway',
    description: 'Test/Live environment toggles, Key IDs, 10-minute stock reservation TTLs, and HMAC webhook endpoints.',
    href: '/admin/settings/payments',
    icon: CreditCard,
    tag: 'Settlements',
  },
  {
    title: 'Staff Accounts Directory',
    description: 'Authorized team members, email credentials, active duty statuses, and individual role allocations.',
    href: '/admin/staff',
    icon: UserCheck,
    tag: 'Security & Team',
  },
  {
    title: 'Roles & Privileges Matrix',
    description: '9 distinct enterprise role profiles and comprehensive granular permission dictionaries.',
    href: '/admin/roles',
    icon: ShieldCheck,
    tag: 'RBAC Access',
  },
  {
    title: 'Security Audit Trail',
    description: 'Immutable historical event ledger recording all staff mutations, adjustments, and administrative approvals.',
    href: '/admin/audit-logs',
    icon: ScrollText,
    tag: 'Governance',
  },
];

export default function AdminSettingsOverviewPage() {
  const breadcrumbs = [
    { label: 'Admin', href: '/admin' },
    { label: 'Settings' },
  ];

  return (
    <PermissionGuard permission="STORE_SETTINGS_VIEW">
      <div className="space-y-6">
        <AdminPageHeader
          title="Administrative Store Settings"
          subtitle="Enterprise governance, legal compliance, fiscal configurations, and access security across Elavin Fashion Hub."
          breadcrumbs={breadcrumbs}
        />

        <SettingsSubnav />

        {/* Overview Notice */}
        <div className="bg-[#141413] text-white p-6 rounded-xs shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Shield className="h-5 w-5 text-[#9E8975]" />
              <h2 className="font-serif text-lg text-white">Central Operations & Security Governance</h2>
            </div>
            <p className="text-xs text-[#D4CFCA] leading-relaxed max-w-2xl font-light">
              All settings configured in this console govern server-side business rules, tax invoices under Rule 46 of CGST Rules 2017, Razorpay order validations, and staff authorization boundaries.
            </p>
          </div>
          <span className="px-3 py-1 bg-[#262624] text-[#9E8975] text-xs font-mono font-medium rounded-xs shrink-0">
            PostgreSQL 15+ &middot; RLS Enforced
          </span>
        </div>

        {/* Settings Navigation Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {SETTINGS_SECTIONS.map((sec) => {
            const Icon = sec.icon;
            return (
              <Link
                key={sec.href}
                href={sec.href}
                className="bg-white border border-[#E8E5DF] p-6 shadow-xs hover:border-[#141413] transition-colors group flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="p-2 bg-[#F4F1EA] text-[#141413] rounded-xs group-hover:bg-[#141413] group-hover:text-white transition-colors">
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="text-[10px] uppercase font-semibold tracking-wider text-[#706E6B] bg-[#FBFBF9] border border-[#E8E5DF] px-2 py-0.5 rounded-xs">
                      {sec.tag}
                    </span>
                  </div>

                  <h3 className="font-serif text-lg text-[#141413] group-hover:text-[#9E8975] transition-colors">
                    {sec.title}
                  </h3>

                  <p className="text-xs text-[#706E6B] leading-relaxed">
                    {sec.description}
                  </p>
                </div>

                <div className="pt-4 mt-4 border-t border-[#F4F1EA] flex items-center justify-between text-xs font-medium text-[#141413]">
                  <span>Configure Section</span>
                  <ArrowRight className="h-4 w-4 text-[#9E8975] group-hover:translate-x-1 transition-transform" />
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </PermissionGuard>
  );
}
