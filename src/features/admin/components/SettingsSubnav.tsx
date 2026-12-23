'use client';

// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Settings & Administration Subnavigation Pill Bar (Permission-Filtered)
// ==============================================================================

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Settings, Receipt, Truck, UserCheck, ShieldCheck, ScrollText } from 'lucide-react';
import { hasStrictPermission } from '@/lib/rbac/admin-permissions';
import { useStaffAuth } from '../context/StaffAuthContext';
import type { Permission } from '@/types';

interface SettingsTab {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  permission: Permission;
}

const SETTINGS_TABS: readonly SettingsTab[] = [
  { label: 'General Brand', href: '/admin/settings/general', icon: Settings, permission: 'STORE_SETTINGS_VIEW' },
  { label: 'GST & Tax (Rule 46)', href: '/admin/settings/tax', icon: Receipt, permission: 'STORE_SETTINGS_VIEW' },
  { label: 'Shipping Rules', href: '/admin/settings/shipping', icon: Truck, permission: 'STORE_SETTINGS_VIEW' },
  { label: 'Staff Accounts', href: '/admin/staff', icon: UserCheck, permission: 'STAFF_VIEW' },
  { label: 'Roles & Privileges', href: '/admin/roles', icon: ShieldCheck, permission: 'ROLE_MANAGE' },
  { label: 'Security Audit Logs', href: '/admin/audit-logs', icon: ScrollText, permission: 'AUDIT_LOG_VIEW' },
];

export function SettingsSubnav() {
  const pathname = usePathname();
  const { staffIdentity } = useStaffAuth();

  const visibleTabs = SETTINGS_TABS.filter((tab) =>
    hasStrictPermission(staffIdentity, tab.permission)
  );

  if (visibleTabs.length === 0) return null;

  return (
    <nav className="flex items-center gap-1 overflow-x-auto border-b border-[#E8E5DF] pb-2 scrollbar-none text-xs">
      {visibleTabs.map((tab) => {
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
