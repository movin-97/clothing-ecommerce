'use client';

// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Settings & Administration Subnavigation Pill Bar
// ==============================================================================

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Settings, Receipt, Truck, CreditCard, UserCheck, ShieldCheck, ScrollText } from 'lucide-react';

const SETTINGS_TABS = [
  { label: 'General Brand', href: '/admin/settings/general', icon: Settings },
  { label: 'GST & Tax (Rule 46)', href: '/admin/settings/tax', icon: Receipt },
  { label: 'Shipping Rules', href: '/admin/settings/shipping', icon: Truck },
  { label: 'Staff Accounts', href: '/admin/staff', icon: UserCheck },
  { label: 'Roles & Privileges', href: '/admin/roles', icon: ShieldCheck },
  { label: 'Security Audit Logs', href: '/admin/audit-logs', icon: ScrollText },
];

export function SettingsSubnav() {
  const pathname = usePathname();

  return (
    <nav className="flex items-center gap-1 overflow-x-auto border-b border-[#E8E5DF] pb-2 scrollbar-none text-xs">
      {SETTINGS_TABS.map((tab) => {
        const isActive = pathname === tab.href;
        const Icon = tab.icon;

        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={`whitespace-nowrap flex items-center gap-1.5 px-3 py-1.5 rounded-xs transition-colors font-medium ${
              isActive
                ? 'bg-[#141413] text-white shadow-xs'
                : 'text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA]'
            }`}
          >
            <Icon className="h-3.5 w-3.5 stroke-[1.75]" />
            <span>{tab.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
