'use client';

// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Invite / Provision Staff Member (/admin/staff/new)
// Resolves AUT-01 & ROU-03: Secure staff onboarding with RBAC role assignment.
// ==============================================================================

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, UserPlus, ShieldCheck } from 'lucide-react';
import { AdminPageHeader } from '@/components/admin';
import { useStaffAuth } from '@/features/admin/context/StaffAuthContext';
import {
  inviteStaffMember,
  ALL_ROLES_CATALOG,
} from '@/features/admin';
import type { StaffRole, Permission } from '@/types';
import { useToast } from '@/components/shared';

export default function InviteStaffMemberPage() {
  const router = useRouter();
  const { toast } = useToast();
  const { hasPermission, isSuperAdmin } = useStaffAuth();
  const canInvite = isSuperAdmin || hasPermission('STAFF_INVITE');

  const [email, setEmail] = useState<string>('');
  const [displayName, setDisplayName] = useState<string>('');
  const [role, setRole] = useState<StaffRole>('ProductManager');
  const [temporaryPassword, setTemporaryPassword] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const selectedRoleDef = ALL_ROLES_CATALOG.find((r) => r.role === role);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !email.includes('@')) {
      toast.error('Valid corporate email address is required.');
      return;
    }
    if (!displayName.trim()) {
      toast.error('Full name is required.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await inviteStaffMember({
        email: email.trim().toLowerCase(),
        displayName: displayName.trim(),
        role,
        permissions: selectedRoleDef ? selectedRoleDef.permissions : undefined,
        password: temporaryPassword.trim() || undefined,
      });

      toast.success(res.message);
      router.push('/admin/staff');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to invite staff member';
      toast.error(msg);
      setIsSubmitting(false);
    }
  };

  if (!canInvite) {
    return (
      <div className="p-8 text-center text-[#706E6B]">
        You do not have permission to invite new staff members.
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      <AdminPageHeader
        title="Invite Staff Member"
        subtitle="Provision internal team access with granular role-based authorization."
        breadcrumbs={[
          { label: 'Admin', href: '/admin' },
          { label: 'Administration', href: '/admin/settings/general' },
          { label: 'Staff Accounts', href: '/admin/staff' },
          { label: 'Invite', href: '/admin/staff/new' },
        ]}
        actions={
          <Link
            href="/admin/staff"
            className="inline-flex items-center gap-2 px-3 py-1.5 border border-[#E8E5DF] rounded text-sm text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Directory
          </Link>
        }
      />

      <form onSubmit={handleSubmit} className="bg-white border border-[#E8E5DF] rounded-lg p-6 shadow-sm space-y-6">
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#706E6B] mb-2">
              Corporate Email Address *
            </label>
            <input
              type="email"
              required
              placeholder="e.g. colleague@elavinfashionhub.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2 border border-[#E8E5DF] rounded text-sm text-[#141413] focus:outline-none focus:border-[#141413]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#706E6B] mb-2">
              Full Legal Name *
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Priya Sharma"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3 py-2 border border-[#E8E5DF] rounded text-sm text-[#141413] focus:outline-none focus:border-[#141413]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#706E6B] mb-2">
              Assigned Operational Role *
            </label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as StaffRole)}
              className="w-full px-3 py-2 border border-[#E8E5DF] rounded text-sm text-[#141413] focus:outline-none focus:border-[#141413]"
            >
              {ALL_ROLES_CATALOG.filter((r) => isSuperAdmin || r.role !== 'SuperAdmin').map((r) => (
                <option key={r.role} value={r.role}>
                  {r.role} — {r.description}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#706E6B] mb-2">
              Temporary Password (Optional)
            </label>
            <input
              type="password"
              placeholder="Leave empty to send email invite link"
              value={temporaryPassword}
              onChange={(e) => setTemporaryPassword(e.target.value)}
              className="w-full px-3 py-2 border border-[#E8E5DF] rounded text-sm text-[#141413] focus:outline-none focus:border-[#141413]"
            />
            <span className="text-[11px] text-[#706E6B] mt-1 block">
              If left blank, Supabase Auth sends an invitation email for user-created password.
            </span>
          </div>

          {selectedRoleDef && (
            <div className="p-4 bg-[#F4F1EA] rounded border border-[#E8E5DF] space-y-2">
              <span className="text-xs font-semibold text-[#141413] flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#9E8975]" />
                Included Permissions ({selectedRoleDef.permissions.length}):
              </span>
              <div className="flex flex-wrap gap-1.5">
                {selectedRoleDef.permissions.map((p) => (
                  <span
                    key={p}
                    className="inline-block px-2 py-0.5 text-[10px] font-mono bg-white border border-[#E8E5DF] rounded text-[#706E6B]"
                  >
                    {p}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#E8E5DF]">
          <Link
            href="/admin/staff"
            className="px-4 py-2 border border-[#E8E5DF] rounded text-sm text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] transition-colors"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex items-center gap-2 px-5 py-2 bg-[#141413] text-white text-sm font-medium rounded hover:bg-[#2A2927] transition-colors disabled:opacity-50"
          >
            <UserPlus className="w-4 h-4" />
            {isSubmitting ? 'Provisioning...' : 'Invite Staff Member'}
          </button>
        </div>
      </form>
    </div>
  );
}
