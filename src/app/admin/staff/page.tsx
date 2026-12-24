'use client';

// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Admin Staff: Staff Accounts Directory, Roles & Authorization Allocation
// ==============================================================================

import React, { useState, useEffect, useCallback } from 'react';
import {
  UserCheck,
  ShieldCheck,
  UserX,
  Search,
  Filter,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Edit2,
  X,
  Save,
} from 'lucide-react';
import { AdminPageHeader, ErrorState, StatusBadge, ConfirmationDialog } from '@/components/admin';
import { Button, Input, Spinner, useToast } from '@/components/shared';
import {
  PermissionGuard,
  SettingsSubnav,
  fetchStaffAccounts,
  fetchCustomRoles,
  updateStaffRoleAndPermissions,
  toggleStaffActiveStatus,
  ALL_ROLES_CATALOG,
  useStaffAuth,
  type StaffAccountItem,
  type CustomRoleRecord,
} from '@/features/admin';
import { KNOWN_PERMISSIONS } from '@/lib/rbac/admin-permissions';
import type { StaffRole, Permission } from '@/types';

const ALL_PERMISSION_LIST = Array.from(KNOWN_PERMISSIONS) as Permission[];

export default function AdminStaffAccountsPage() {
  const { toast } = useToast();
  const { isSuperAdmin, hasPermission, staffUser, refreshStaffProfile } = useStaffAuth();
  const canUpdateRole = isSuperAdmin || hasPermission('STAFF_UPDATE_ROLE');
  const canManageStatus = isSuperAdmin || hasPermission('STAFF_MANAGE');
  const [staffList, setStaffList] = useState<StaffAccountItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState<string>('');
  const [roleFilter, setRoleFilter] = useState<string>('ALL');
  const [customRoles, setCustomRoles] = useState<CustomRoleRecord[]>([]);

  // Inline Role Edit Panel state
  const [editingStaff, setEditingStaff] = useState<StaffAccountItem | null>(null);
  const [selectedRole, setSelectedRole] = useState<StaffRole>('ProductManager');
  const [selectedCustomRoleId, setSelectedCustomRoleId] = useState<string | null>(null);
  const [selectedPermissions, setSelectedPermissions] = useState<Permission[]>([]);
  const [isSavingRole, setIsSavingRole] = useState<boolean>(false);

  // Deactivation confirmation dialog
  const [deactivatingStaff, setDeactivatingStaff] = useState<StaffAccountItem | null>(null);

  const loadStaff = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const data = await fetchStaffAccounts({ search, role: roleFilter });
      setStaffList(data);
      setError(null);
    } catch (err) {
      console.error('[StaffPage] Error fetching staff directory:', err);
      setError('Unable to load staff directory from database.');
    } finally {
      setIsRefreshing(false);
      setIsLoading(false);
    }
  }, [search, roleFilter]);

  useEffect(() => {
    let isMounted = true;
    fetchStaffAccounts({ search, role: roleFilter })
      .then((data) => {
        if (!isMounted) return;
        setStaffList(data);
        setError(null);
        setIsLoading(false);
      })
      .catch((err) => {
        if (!isMounted) return;
        console.error('[StaffPage] Load error:', err);
        setError('Unable to load staff directory.');
        setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [search, roleFilter]);

  useEffect(() => {
    fetchCustomRoles()
      .then((list) => setCustomRoles(list))
      .catch(() => setCustomRoles([]));
  }, []);

  const handleOpenEdit = (staff: StaffAccountItem) => {
    setEditingStaff(staff);
    setSelectedRole(staff.role);
    setSelectedCustomRoleId(staff.customRoleId ?? null);
    setSelectedPermissions(Array.isArray(staff.permissions) ? [...staff.permissions] : []);
  };

  const handleSelectRolePreset = (role: StaffRole) => {
    setSelectedCustomRoleId(null);
    setSelectedRole(role);
    const roleDef = ALL_ROLES_CATALOG.find((r) => r.role === role);
    setSelectedPermissions(roleDef ? [...roleDef.permissions] : []);
  };

  const handleSelectCustomRolePreset = (cr: CustomRoleRecord) => {
    setSelectedCustomRoleId(cr.id);
    setSelectedPermissions([...cr.permissions]);
  };

  const togglePermission = (perm: Permission) => {
    if (selectedCustomRoleId) return;
    setSelectedPermissions((prev) =>
      prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm]
    );
  };

  const handleSaveRole = async () => {
    if (!editingStaff) return;
    if (!isSuperAdmin && (selectedRole === 'SuperAdmin' || selectedCustomRoleId)) {
      toast.error('Only a Super Administrator can assign SuperAdmin or custom roles.');
      return;
    }
    setIsSavingRole(true);
    try {
      const roleDef = ALL_ROLES_CATALOG.find((r) => r.role === selectedRole);
      const permsToSave = isSuperAdmin
        ? selectedPermissions
        : roleDef
          ? roleDef.permissions
          : [];

      await updateStaffRoleAndPermissions(
        editingStaff.id,
        selectedRole,
        permsToSave,
        staffUser?.id,
        selectedCustomRoleId
      );
      toast.success(`Permissions updated for ${editingStaff.name}.`);
      setEditingStaff(null);
      await loadStaff();
      if (staffUser && editingStaff.userId === staffUser.id) {
        await refreshStaffProfile();
      }
    } catch (err) {
      console.error('[StaffPage] Failed to save staff role:', err);
      const msg = err instanceof Error ? err.message : 'Failed to update staff role.';
      setError(msg);
      toast.error(msg);
    } finally {
      setIsSavingRole(false);
    }
  };

  const handleToggleStatus = async (staff: StaffAccountItem) => {
    try {
      await toggleStaffActiveStatus(staff.id, !staff.isActive, staffUser?.id);
      toast.success(
        staff.isActive
          ? `${staff.name} has been deactivated.`
          : `${staff.name} has been reactivated.`
      );
      setDeactivatingStaff(null);
      await loadStaff();
    } catch (err) {
      console.error('[StaffPage] Failed to toggle staff active state:', err);
      const msg = err instanceof Error ? err.message : 'Failed to update staff account state.';
      setError(msg);
      toast.error(msg);
    }
  };

  const breadcrumbs = [
    { label: 'Admin', href: '/admin' },
    { label: 'Settings', href: '/admin/settings' },
    { label: 'Staff Accounts' },
  ];

  return (
    <PermissionGuard permission="STAFF_VIEW">
      <div className="space-y-6">
        <AdminPageHeader
          title="Staff Accounts Directory & Privileges"
          subtitle="Authorized personnel, role assignments, operational permissions, and active session status across Elavin Fashion Hub."
          breadcrumbs={breadcrumbs}
          actions={
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={loadStaff}
              disabled={isRefreshing}
              className="border-[#E8E5DF] text-xs h-9 px-3 flex items-center gap-1.5"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin text-[#9E8975]' : ''}`} />
              <span>Refresh Directory</span>
            </Button>
          }
        />

        <SettingsSubnav />

        {error && !isLoading && (
          <ErrorState
            title="Staff Directory Error"
            message={error}
            onRetry={loadStaff}
          />
        )}

        {/* Search & Filter Toolbar */}
        <div className="bg-white border border-[#E8E5DF] p-4 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="relative w-full sm:w-80">
            <Search className="h-4 w-4 absolute left-3 top-2.5 text-[#706E6B]" />
            <input
              type="text"
              placeholder="Search staff by name or email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full h-9 pl-9 pr-3 text-xs bg-[#FBFBF9] border border-[#E8E5DF] rounded-xs text-[#141413] focus:outline-hidden focus:border-[#141413]"
            />
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <Filter className="h-4 w-4 text-[#706E6B] shrink-0" />
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="h-9 px-3 text-xs bg-[#FBFBF9] border border-[#E8E5DF] rounded-xs font-sans text-[#141413] focus:outline-hidden focus:border-[#141413] w-full sm:w-auto"
            >
              <option value="ALL">All Roles</option>
              <optgroup label="Built-in Roles">
                {ALL_ROLES_CATALOG.map((r) => (
                  <option key={r.role} value={r.role}>
                    {r.title}
                  </option>
                ))}
              </optgroup>
              {customRoles.length > 0 && (
                <optgroup label="Custom Roles">
                  {customRoles.map((cr) => (
                    <option key={cr.id} value={`CUSTOM:${cr.id}`}>
                      {cr.name} {cr.isActive ? '' : '(Inactive)'}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </div>
        </div>

        {/* Inline Role & Privileges Edit Panel (if active) */}
        {editingStaff && (
          <div className="bg-[#141413] text-white p-6 rounded-xs shadow-md space-y-4 animate-in fade-in duration-200">
            <div className="flex items-center justify-between border-b border-[#262624] pb-3">
              <div>
                <h3 className="font-serif text-lg text-white">Modify Staff Role & Privileges</h3>
                <p className="text-xs text-[#9E8975]">
                  Updating access boundaries for <span className="text-white font-medium">{editingStaff.name}</span> ({editingStaff.email})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingStaff(null)}
                className="text-[#9E8975] hover:text-white p-1"
                aria-label="Close edit panel"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3">
              <label className="block text-xs font-semibold text-[#D4CFCA] uppercase tracking-wider">
                Select Enterprise Staff Role
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {ALL_ROLES_CATALOG.filter((r) => isSuperAdmin || r.role !== 'SuperAdmin').map((r) => {
                  const isSelected = !selectedCustomRoleId && selectedRole === r.role;
                  return (
                    <button
                      key={r.role}
                      type="button"
                      onClick={() => handleSelectRolePreset(r.role)}
                      className={`p-3 text-left border rounded-xs transition-colors ${
                        isSelected
                          ? 'bg-[#262624] border-[#9E8975] text-white shadow-xs'
                          : 'bg-[#1E1E1C] border-[#262624] text-[#D4CFCA] hover:bg-[#262624]'
                      }`}
                    >
                      <div className="font-semibold text-xs flex items-center justify-between">
                        <span>{r.title}</span>
                        {isSelected && <CheckCircle2 className="h-3.5 w-3.5 text-[#9E8975]" />}
                      </div>
                      <p className="text-[10px] text-[#706E6B] line-clamp-2 mt-1">{r.description}</p>
                    </button>
                  );
                })}
                {isSuperAdmin &&
                  customRoles
                    .filter((cr) => cr.isActive)
                    .map((cr) => {
                      const isSelected = selectedCustomRoleId === cr.id;
                      return (
                        <button
                          key={cr.id}
                          type="button"
                          onClick={() => handleSelectCustomRolePreset(cr)}
                          className={`p-3 text-left border rounded-xs transition-colors ${
                            isSelected
                              ? 'bg-[#262624] border-[#D8B46F] text-white shadow-xs'
                              : 'bg-[#1E1E1C] border-[#262624] text-[#D4CFCA] hover:bg-[#262624]'
                          }`}
                        >
                          <div className="font-semibold text-xs flex items-center justify-between gap-2">
                            <span className="truncate">{cr.name}</span>
                            <span className="text-[9px] uppercase tracking-wider px-1 py-0.5 bg-[#D8B46F]/20 text-[#E9D2A0] shrink-0">
                              Custom
                            </span>
                          </div>
                          <p className="text-[10px] text-[#A8A49D] line-clamp-2 mt-1">
                            {cr.description || `${cr.permissions.length} assigned permissions`}
                          </p>
                        </button>
                      );
                    })}
              </div>

              {isSuperAdmin && !selectedCustomRoleId && (
                <div className="pt-4 border-t border-[#262624] space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#D4CFCA] uppercase tracking-wider">
                      Granular Module Permissions ({selectedPermissions.length} Selected)
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedPermissions([])}
                      className="text-[10px] text-[#9E8975] hover:text-white underline"
                    >
                      Clear All (Default-Deny)
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5 max-h-60 overflow-y-auto pr-1">
                    {ALL_PERMISSION_LIST.map((perm) => {
                      const checked = selectedPermissions.includes(perm);
                      return (
                        <label
                          key={perm}
                          className={`flex items-center gap-2 px-2.5 py-1.5 rounded-xs border text-[11px] font-mono cursor-pointer transition-colors ${
                            checked
                              ? 'bg-[#262624] border-[#9E8975] text-white'
                              : 'bg-[#1E1E1C] border-[#262624] text-[#A8A49D] hover:bg-[#262624]'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => togglePermission(perm)}
                            className="rounded border-[#9E8975] text-[#9E8975] focus:ring-0"
                          />
                          <span className="truncate">{perm}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-[#262624] flex items-center justify-end gap-3">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setEditingStaff(null)}
                className="border-[#262624] text-white hover:bg-[#262624] text-xs h-8"
              >
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={handleSaveRole}
                disabled={isSavingRole}
                className="bg-white text-[#141413] hover:bg-[#F4F1EA] text-xs h-8 px-4 flex items-center gap-1.5"
              >
                {isSavingRole ? <Spinner size="sm" className="text-[#141413]" /> : <Save className="h-3.5 w-3.5" />}
                <span>Save Staff Role</span>
              </Button>
            </div>
          </div>
        )}

        {/* Master Staff Directory Table */}
        <div className="bg-white border border-[#E8E5DF] shadow-xs overflow-hidden">
          <div className="p-5 border-b border-[#E8E5DF] flex items-center justify-between">
            <div>
              <h3 className="font-serif text-lg text-[#141413]">Active Staff Roster</h3>
              <p className="text-xs text-[#706E6B]">Verified accounts authorized to operate the Admin Console</p>
            </div>
            <span className="text-xs text-[#706E6B] font-mono">{staffList.length} Accounts</span>
          </div>

          {isLoading ? (
            <div className="p-12 text-center space-y-3">
              <Spinner size="lg" className="mx-auto text-[#141413]" />
              <p className="text-sm text-[#706E6B]">Loading staff roster from database...</p>
            </div>
          ) : staffList.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#706E6B]">
              No staff accounts matched your filter criteria.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-[#FBFBF9] text-[#706E6B] border-b border-[#E8E5DF] uppercase text-[10px] tracking-wider">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Staff Member</th>
                    <th className="px-5 py-3 font-semibold">Assigned Role</th>
                    <th className="px-5 py-3 font-semibold">Granted Privileges</th>
                    <th className="px-5 py-3 font-semibold text-center">Status</th>
                    <th className="px-5 py-3 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8E5DF]">
                  {staffList.map((staff) => (
                    <tr key={staff.id} className="hover:bg-[#F4F1EA]/50 transition-colors">
                      <td className="px-5 py-3">
                        <div className="font-medium text-[#141413]">{staff.name}</div>
                        <div className="text-[11px] text-[#706E6B] font-mono mt-0.5">{staff.email}</div>
                      </td>

                      <td className="px-5 py-3 font-medium text-[#141413]">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#F4F1EA] text-[#141413] rounded-xs font-mono text-[11px] font-semibold">
                          <ShieldCheck className="h-3 w-3 text-[#9E8975]" />
                          {staff.customRoleName || staff.role}
                        </span>
                        {staff.customRoleName && (
                          <span className="ml-1.5 text-[9px] uppercase tracking-wider px-1.5 py-0.5 bg-[#5B0B2D]/10 text-[#5B0B2D] font-semibold rounded-xs">
                            Custom
                          </span>
                        )}
                      </td>

                      <td className="px-5 py-3 text-[#706E6B]">
                        <span className="text-xs font-sans font-medium text-[#141413]">
                          {staff.permissions.length} granular permissions
                        </span>
                        <div className="text-[10px] text-[#706E6B] truncate max-w-xs mt-0.5 font-mono">
                          {staff.permissions.slice(0, 3).join(', ')}
                          {staff.permissions.length > 3 ? ` +${staff.permissions.length - 3} more` : ''}
                        </div>
                      </td>

                      <td className="px-5 py-3 text-center">
                        <StatusBadge status={staff.isActive ? 'ACTIVE' : 'ARCHIVED'} />
                      </td>

                      <td className="px-5 py-3 text-right">
                        <div className="flex items-center justify-end gap-2">
                          {canUpdateRole && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleOpenEdit(staff)}
                            className="border-[#E8E5DF] text-xs h-7 px-2.5 flex items-center gap-1 hover:bg-[#F4F1EA]"
                          >
                            <Edit2 className="h-3 w-3 text-[#9E8975]" />
                            <span>Edit Role</span>
                          </Button>
                          )}

                          {canManageStatus && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              staff.isActive ? setDeactivatingStaff(staff) : handleToggleStatus(staff)
                            }
                            className={`border-[#E8E5DF] text-xs h-7 px-2.5 ${
                              staff.isActive
                                ? 'text-rose-700 hover:bg-rose-50 border-rose-200'
                                : 'text-emerald-700 hover:bg-emerald-50 border-emerald-200'
                            }`}
                          >
                            {staff.isActive ? 'Deactivate' : 'Reactivate'}
                          </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Deactivation Confirmation Dialog */}
        <ConfirmationDialog
          isOpen={deactivatingStaff !== null}
          onClose={() => setDeactivatingStaff(null)}
          onConfirm={() => {
            if (deactivatingStaff) {
              return handleToggleStatus(deactivatingStaff);
            }
          }}
          title="Deactivate Staff Account?"
          message={`Are you sure you want to deactivate ${deactivatingStaff?.name} (${deactivatingStaff?.email})? This staff member will immediately be revoked from accessing the Elavin Fashion Hub admin console.`}
          confirmLabel="Deactivate Account"
          isDestructive
        />
      </div>
    </PermissionGuard>
  );
}
