'use client';

// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Edit Staff Account & Privileges (/admin/staff/[staffId]/edit)
// Resolves ROU-03: Dedicated full-page route conforming to modal restriction policy.
// ==============================================================================

import React, { useState, useEffect, use } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Save, ShieldCheck, User, UserX, UserCheck } from 'lucide-react';
import { AdminPageHeader, ErrorState, StatusBadge } from '@/components/admin';
import { useStaffAuth } from '@/features/admin/context/StaffAuthContext';
import {
  fetchStaffAccounts,
  updateStaffRoleAndPermissions,
  toggleStaffActiveStatus,
  ALL_ROLES_CATALOG,
  type StaffAccountItem,
} from '@/features/admin';
import type { StaffRole, Permission } from '@/types';
import { useToast } from '@/components/shared';

interface PageProps {
  params: Promise<{ staffId: string }>;
}

export default function EditStaffAccountPage({ params }: PageProps) {
  const resolvedParams = use(params);
  const staffId = resolvedParams.staffId;

  const router = useRouter();
  const { toast } = useToast();
  const { hasPermission, isSuperAdmin, staffUser } = useStaffAuth();
  const canManage = isSuperAdmin || hasPermission('STAFF_UPDATE_ROLE');

  const [staff, setStaff] = useState<StaffAccountItem | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Form State
  const [role, setRole] = useState<StaffRole>('ProductManager');
  const [isActive, setIsActive] = useState<boolean>(true);

  useEffect(() => {
    fetchStaffAccounts()
      .then((list) => {
        const found = list.find((s) => s.id === staffId || s.userId === staffId);
        if (!found) {
          setError('Staff account not found.');
        } else {
          setStaff(found);
          setRole(found.role);
          setIsActive(found.isActive);
        }
        setIsLoading(false);
      })
      .catch((err) => {
        console.error('Failed to load staff account:', err);
        setError('Failed to load staff account.');
        setIsLoading(false);
      });
  }, [staffId]);

  const selectedRoleDef = ALL_ROLES_CATALOG.find((r) => r.role === role);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!staff) return;

    setIsSubmitting(true);
    try {
      const defaultPerms = selectedRoleDef ? selectedRoleDef.permissions : [];

      await updateStaffRoleAndPermissions(staff.id, role, defaultPerms, staffUser?.id);

      if (isActive !== staff.isActive) {
        await toggleStaffActiveStatus(staff.id, isActive, staffUser?.id);
      }

      toast.success(`Staff privileges for ${staff.name} successfully updated.`);
      router.push('/admin/staff');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to update privileges';
      toast.error(msg);
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return <div className="p-8 text-center text-[#706E6B]">Loading staff account...</div>;
  }

  if (error || !staff) {
    return (
      <ErrorState
        title="Account Not Found"
        message={error || 'The requested staff member does not exist.'}
        onRetry={() => router.push('/admin/staff')}
      />
    );
  }

  if (!canManage) {
    return (
      <div className="p-8 text-center text-[#706E6B]">
        You do not have permission to modify staff privileges.
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      <AdminPageHeader
        title={`Staff: ${staff.name}`}
        subtitle={`Configure RBAC permissions and operational role for ${staff.email}`}
        breadcrumbs={[
          { label: 'Admin', href: '/admin' },
          { label: 'Administration', href: '/admin/settings/general' },
          { label: 'Staff Accounts', href: '/admin/staff' },
          { label: staff.name, href: `/admin/staff/${staff.id}/edit` },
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
        <div className="p-4 bg-[#F4F1EA] rounded border border-[#E8E5DF] flex items-center justify-between">
          <div>
            <span className="text-xs uppercase font-semibold text-[#706E6B] block">Staff Identity</span>
            <div className="text-base font-bold text-[#141413] mt-0.5">{staff.name}</div>
            <div className="text-xs font-mono text-[#706E6B]">{staff.email}</div>
          </div>
          <StatusBadge status={staff.isActive ? 'ACTIVE' : 'INACTIVE'} />
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#706E6B] mb-2">
              Operational Role *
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

          <div className="flex items-center gap-2 pt-2">
            <input
              type="checkbox"
              id="isActive"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="rounded border-[#E8E5DF] text-[#141413] focus:ring-0"
            />
            <label htmlFor="isActive" className="text-sm font-medium text-[#141413] cursor-pointer">
              Account is Active (Uncheck to revoke login and database access)
            </label>
          </div>

          {selectedRoleDef && (
            <div className="p-4 bg-[#F4F1EA] rounded border border-[#E8E5DF] space-y-2">
              <span className="text-xs font-semibold text-[#141413] flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#9E8975]" />
                Role Permissions ({selectedRoleDef.permissions.length}):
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
            <Save className="w-4 h-4" />
            {isSubmitting ? 'Saving...' : 'Save Privileges'}
          </button>
        </div>
      </form>
    </div>
  );
}
