'use client';

// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Admin Roles: Enterprise Roles & Granular Privileges Matrix (RBAC)
// ==============================================================================

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import {
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Lock,
  ArrowRight,
  Plus,
  Edit2,
  Trash2,
  Search,
  Save,
  X,
} from 'lucide-react';
import { AdminPageHeader, ConfirmationDialog } from '@/components/admin';
import { Button, Input, Spinner, toast } from '@/components/shared';
import {
  PermissionGuard,
  SettingsSubnav,
  ALL_ROLES_CATALOG,
  fetchCustomRoles,
  createCustomRole,
  updateCustomRole,
  deleteCustomRole,
  useStaffAuth,
  type CustomRoleRecord,
} from '@/features/admin';
import {
  KNOWN_PERMISSIONS,
  PROTECTED_CUSTOM_ROLE_PERMISSIONS,
} from '@/lib/rbac/admin-permissions';
import type { StaffRole, Permission } from '@/types';

interface PermissionCategory {
  category: string;
  permissions: { name: Permission; description: string }[];
}

const PERMISSION_TAXONOMY: PermissionCategory[] = [
  {
    category: 'Product & Merchandising',
    permissions: [
      { name: 'PRODUCT_VIEW', description: 'Browse all apparel products and view private drafts' },
      { name: 'PRODUCT_CREATE', description: 'Onboard new luxury garment SKUs and upload photography' },
      { name: 'PRODUCT_UPDATE', description: 'Edit existing product descriptions, prices, and fabric details' },
      { name: 'PRODUCT_DELETE', description: 'Archive or purge product records from the live catalog' },
      { name: 'PRODUCT_PUBLISH', description: 'Toggle published / draft state to make pieces live on storefront' },
      { name: 'CATEGORY_MANAGE', description: 'Create and update silhouettes, categories, and GST slabs' },
      { name: 'COLLECTION_MANAGE', description: 'Author and sequence seasonal lookbook collections' },
    ],
  },
  {
    category: 'Inventory & Vault Management',
    permissions: [
      { name: 'INVENTORY_VIEW', description: 'View real-time vault counts and available vs reserved stock' },
      { name: 'INVENTORY_ADJUST', description: 'Record manual stock adjustments with mandatory audit reason notes' },
      { name: 'INVENTORY_RECONCILE', description: 'Audit physical stock against recorded ledger balances' },
      { name: 'WAREHOUSE_MANAGE', description: 'Manage central studio warehouse vault coordinates' },
    ],
  },
  {
    category: 'Procurement & Mill Sourcing',
    permissions: [
      { name: 'PROCUREMENT_VIEW', description: 'Browse artisan weaving mill registries and purchase orders' },
      { name: 'PROCUREMENT_CREATE', description: 'Issue purchase orders with size matrices and agreed costs' },
      { name: 'PROCUREMENT_APPROVE', description: 'Authorize formal purchase order contracts and vendor commitments' },
      { name: 'PROCUREMENT_RECEIVE', description: 'Inspect and log goods receipts (GRN) with QC pass/fail breakdown' },
      { name: 'SUPPLIER_PAYMENT_RECORD', description: 'Record supplier invoice settlements and bank transfer UTRs' },
    ],
  },
  {
    category: 'Sales & Fulfillment Operations',
    permissions: [
      { name: 'ORDER_VIEW', description: 'Browse all customer orders and inspect item breakdowns' },
      { name: 'ORDER_UPDATE_STATUS', description: 'Advance order stages (CONFIRMED -> ALLOCATED -> PACKED)' },
      { name: 'ORDER_DISPATCH', description: 'Authorize courier handover and mark orders as SHIPPED' },
      { name: 'SHIPPING_VIEW', description: 'Inspect shipping manifests and delivery coordinates' },
      { name: 'SHIPPING_AWB_RECORD', description: 'Record manual Blue Dart / Delhivery courier AWB numbers' },
      { name: 'MANIFEST_GENERATE', description: 'Generate printable handover manifests for courier pickups' },
      { name: 'ORDER_CANCEL', description: 'Cancel unfulfilled orders and trigger inventory release' },
    ],
  },
  {
    category: 'Customer Relations & Concierge',
    permissions: [
      { name: 'CUSTOMER_VIEW', description: 'Search client directory and inspect purchase histories' },
      { name: 'CUSTOMER_NOTE_CREATE', description: 'Append concierge styling notes and delivery preferences' },
      { name: 'CUSTOMER_EDIT', description: 'Update customer status tiers (ACTIVE, FLAGGED_RTO, SUSPENDED)' },
      { name: 'REVIEW_VIEW', description: 'Browse all submitted customer product ratings and reviews' },
      { name: 'REVIEW_MODERATE', description: 'Approve or reject customer reviews for storefront display' },
      { name: 'REVIEW_REPLY', description: 'Post official client support responses to customer reviews' },
    ],
  },
  {
    category: 'Finance, Payments & Settlements',
    permissions: [
      { name: 'PAYMENT_VIEW', description: 'Inspect Razorpay transaction IDs, payment methods, and statuses' },
      { name: 'PAYMENT_RECONCILE', description: 'Trigger live Razorpay API synchronization to reconcile settlements' },
      { name: 'PAYMENT_REFUND_EXECUTE', description: 'Authorize and execute monetary refunds via Razorpay API' },
      { name: 'FINANCE_REPORT_VIEW', description: 'Access financial statements, revenue yields, and fee deductions' },
      { name: 'GST_EXPORT', description: 'Export statutory Rule 46 CGST/SGST tax filing reports' },
      { name: 'PNL_VIEW', description: 'View net operating cash, margins, and profit & loss statements' },
    ],
  },
  {
    category: 'Returns, Exchanges & Quality QC',
    permissions: [
      { name: 'RETURN_VIEW', description: 'Browse customer return claims, stated reasons, and proof photos' },
      { name: 'RETURN_REVIEW', description: 'Review return claim eligibility and schedule courier pickups' },
      { name: 'RETURN_APPROVE', description: 'Authorize approved customer return claims for refund processing' },
      { name: 'RETURN_QC_INSPECT', description: 'Perform vault garment inspection and record QC pass/fail decisions' },
      { name: 'EXCHANGE_MANAGE', description: 'Process garment size exchanges and re-allocate vault stock' },
    ],
  },
  {
    category: 'Marketing, Coupons & CMS',
    permissions: [
      { name: 'COUPON_VIEW', description: 'Inspect promotional voucher codes and redemption limits' },
      { name: 'COUPON_CREATE', description: 'Create new percentage or flat discount coupon codes' },
      { name: 'COUPON_UPDATE', description: 'Edit coupon terms, usage quotas, and validity dates' },
      { name: 'COUPON_DELETE', description: 'Deactivate or delete promotional coupon vouchers' },
      { name: 'MARKETING_MANAGE', description: 'Configure sales campaigns and discount calendars' },
      { name: 'CMS_VIEW', description: 'Browse storefront merchandising banners and carousel orders' },
      { name: 'CMS_EDIT', description: 'Upload and edit hero campaign banners and CTA routes' },
      { name: 'CMS_PUBLISH', description: 'Publish banner schedules to live storefront hero carousels' },
    ],
  },
  {
    category: 'Overview & Analytics Reports',
    permissions: [
      { name: 'DASHBOARD_VIEW', description: 'Access the Operations Cockpit overview metrics dashboard' },
      { name: 'REPORT_VIEW', description: 'View sales, orders, product, inventory, customer, and procurement reports' },
      { name: 'REPORT_EXPORT', description: 'Export analytical reports and sanitized CSV datasets' },
    ],
  },
  {
    category: 'Administration, Settings & Audit',
    permissions: [
      { name: 'STORE_SETTINGS_VIEW', description: 'View store identity, tax rates, shipping rules, and payments' },
      { name: 'STORE_SETTINGS_EDIT', description: 'Update corporate brand settings, tax slabs, and delivery rules' },
      { name: 'STAFF_VIEW', description: 'View staff directory, assigned roles, and active accounts' },
      { name: 'STAFF_MANAGE', description: 'Deactivate or reactivate authorized staff accounts' },
      { name: 'STAFF_INVITE', description: 'Invite new personnel and allocate initial access roles' },
      { name: 'STAFF_UPDATE_ROLE', description: 'Change staff member roles and granular permissions' },
      { name: 'ROLE_MANAGE', description: 'Configure and inspect role-based access control definitions' },
      { name: 'AUDIT_LOG_VIEW', description: 'Inspect immutable historical security and operations audit logs' },
    ],
  },
];

export default function AdminRolesMatrixPage() {
  const { isSuperAdmin, staffUser } = useStaffAuth();
  const [selectedRole, setSelectedRole] = useState<StaffRole>('SuperAdmin');

  // Dynamic Custom Roles State
  const [customRoles, setCustomRoles] = useState<CustomRoleRecord[]>([]);
  const [isLoadingCustom, setIsLoadingCustom] = useState<boolean>(true);
  const [customError, setCustomError] = useState<string | null>(null);
  const [isEditorOpen, setIsEditorOpen] = useState<boolean>(false);
  const [editingRoleId, setEditingRoleId] = useState<string | null>(null);
  const [roleName, setRoleName] = useState<string>('');
  const [roleDescription, setRoleDescription] = useState<string>('');
  const [roleIsActive, setRoleIsActive] = useState<boolean>(true);
  const [selectedPerms, setSelectedPerms] = useState<Permission[]>([]);
  const [permSearch, setPermSearch] = useState<string>('');
  const [isSavingRole, setIsSavingRole] = useState<boolean>(false);
  const [deletingRole, setDeletingRole] = useState<CustomRoleRecord | null>(null);

  const loadCustomRoles = useCallback(async () => {
    setIsLoadingCustom(true);
    try {
      const list = await fetchCustomRoles();
      setCustomRoles(list);
      setCustomError(null);
    } catch (err) {
      setCustomError(err instanceof Error ? err.message : 'Unable to load custom roles.');
    } finally {
      setIsLoadingCustom(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetchCustomRoles()
      .then((list) => {
        if (!active) return;
        setCustomRoles(list);
        setCustomError(null);
        setIsLoadingCustom(false);
      })
      .catch((err) => {
        if (!active) return;
        setCustomError(err instanceof Error ? err.message : 'Unable to load custom roles.');
        setIsLoadingCustom(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const openCreateEditor = () => {
    setEditingRoleId(null);
    setRoleName('');
    setRoleDescription('');
    setRoleIsActive(true);
    setSelectedPerms(['DASHBOARD_VIEW']);
    setPermSearch('');
    setIsEditorOpen(true);
  };

  const openEditEditor = (cr: CustomRoleRecord) => {
    setEditingRoleId(cr.id);
    setRoleName(cr.name);
    setRoleDescription(cr.description);
    setRoleIsActive(cr.isActive);
    setSelectedPerms([...cr.permissions]);
    setPermSearch('');
    setIsEditorOpen(true);
  };

  const togglePerm = (perm: Permission) => {
    if (PROTECTED_CUSTOM_ROLE_PERMISSIONS.has(perm)) return;
    setSelectedPerms((prev) =>
      prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm]
    );
  };

  const selectModuleAll = (perms: { name: Permission }[]) => {
    const assignable = perms
      .map((p) => p.name)
      .filter((p) => !PROTECTED_CUSTOM_ROLE_PERMISSIONS.has(p));
    setSelectedPerms((prev) => Array.from(new Set([...prev, ...assignable])));
  };

  const clearModuleAll = (perms: { name: Permission }[]) => {
    const removeSet = new Set(perms.map((p) => p.name));
    setSelectedPerms((prev) => prev.filter((p) => !removeSet.has(p)));
  };

  const handleSaveCustomRole = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingRole(true);
    try {
      if (editingRoleId) {
        await updateCustomRole(editingRoleId, {
          name: roleName,
          description: roleDescription,
          permissions: selectedPerms,
          isActive: roleIsActive,
        });
        toast.success(`Custom role "${roleName.trim()}" updated.`);
      } else {
        await createCustomRole(
          {
            name: roleName,
            description: roleDescription,
            permissions: selectedPerms,
            isActive: roleIsActive,
          },
          staffUser?.id
        );
        toast.success(`Custom role "${roleName.trim()}" created.`);
      }
      setIsEditorOpen(false);
      await loadCustomRoles();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save custom role.');
    } finally {
      setIsSavingRole(false);
    }
  };

  const handleDeleteCustomRole = async () => {
    if (!deletingRole) return;
    try {
      await deleteCustomRole(deletingRole.id);
      toast.success(`Custom role "${deletingRole.name}" deleted.`);
      setDeletingRole(null);
      await loadCustomRoles();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to delete custom role.');
      setDeletingRole(null);
    }
  };

  const filteredTaxonomy = useMemo(() => {
    const q = permSearch.trim().toLowerCase();
    if (!q) return PERMISSION_TAXONOMY;
    return PERMISSION_TAXONOMY.map((cat) => ({
      ...cat,
      permissions: cat.permissions.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          cat.category.toLowerCase().includes(q)
      ),
    })).filter((cat) => cat.permissions.length > 0);
  }, [permSearch]);

  const activeRoleDef = ALL_ROLES_CATALOG.find((r) => r.role === selectedRole) || ALL_ROLES_CATALOG[0];

  const breadcrumbs = [
    { label: 'Admin', href: '/admin' },
    { label: 'Settings', href: '/admin/settings' },
    { label: 'Roles & Privileges' },
  ];

  return (
    <PermissionGuard permission="ROLE_MANAGE">
      <div className="space-y-6">
        <AdminPageHeader
          title="Enterprise Roles & Privileges Matrix"
          subtitle="Role-based access control (RBAC) governance, 9 built-in roles, dynamic custom roles, and granular privilege boundaries."
          breadcrumbs={breadcrumbs}
          actions={
            <div className="flex items-center gap-2">
              {isSuperAdmin && (
                <Button
                  type="button"
                  onClick={openCreateEditor}
                  className="bg-[#141413] text-white hover:bg-[#262624] text-xs h-9 px-3.5 flex items-center gap-1.5"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Create Custom Role</span>
                </Button>
              )}
              <Link
                href="/admin/staff"
                className="inline-flex items-center gap-1.5 px-3 h-9 border border-[#E8E5DF] bg-white text-[#141413] hover:bg-[#F4F1EA] text-xs rounded-xs font-medium transition-colors"
              >
                <span>Manage Staff Directory</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          }
        />

        <SettingsSubnav />

        {/* Dynamic Custom Roles Manager */}
        <div className="bg-white border border-[#E8E5DF] p-6 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#E8E5DF]">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-[#9E8975]" />
              <div>
                <h2 className="font-serif text-lg text-[#141413]">Custom Staff Roles</h2>
                <p className="text-xs text-[#706E6B]">
                  Create tailored page-permission roles without modifying built-in system roles. Governance keys (<span className="font-mono">ROLE_MANAGE</span>, <span className="font-mono">STAFF_UPDATE_ROLE</span>) are protected.
                </p>
              </div>
            </div>
            <span className="text-xs text-[#706E6B] font-mono shrink-0">
              {customRoles.length} Custom {customRoles.length === 1 ? 'Role' : 'Roles'}
            </span>
          </div>

          {isEditorOpen && isSuperAdmin && (
            <form
              onSubmit={handleSaveCustomRole}
              className="border border-[#141413] bg-[#FBFBF9] p-5 space-y-4"
            >
              <div className="flex items-center justify-between border-b border-[#E8E5DF] pb-3">
                <h3 className="font-serif text-base font-semibold text-[#141413]">
                  {editingRoleId ? 'Edit Custom Role' : 'Create New Custom Role'}
                </h3>
                <button
                  type="button"
                  onClick={() => setIsEditorOpen(false)}
                  className="text-[#706E6B] hover:text-[#141413] p-1"
                  aria-label="Close custom role editor"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Input
                  label="Role Name"
                  placeholder="e.g. Catalog Editor"
                  value={roleName}
                  onChange={(e) => setRoleName(e.target.value)}
                  required
                />
                <Input
                  label="Description (Optional)"
                  placeholder="Brief summary of responsibilities"
                  value={roleDescription}
                  onChange={(e) => setRoleDescription(e.target.value)}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2 text-xs text-[#141413] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={roleIsActive}
                    onChange={(e) => setRoleIsActive(e.target.checked)}
                    className="rounded border-[#E8E5DF]"
                  />
                  <span>Active (assigned staff immediately lose access when unchecked)</span>
                </label>
                <span className="text-xs font-mono text-[#706E6B]">
                  {selectedPerms.length} permission(s) selected
                </span>
              </div>

              <div className="relative max-w-sm">
                <Search className="h-3.5 w-3.5 absolute left-3 top-2.5 text-[#706E6B]" />
                <input
                  type="text"
                  placeholder="Filter permissions by module or key..."
                  value={permSearch}
                  onChange={(e) => setPermSearch(e.target.value)}
                  className="w-full h-9 pl-8 pr-3 text-xs bg-white border border-[#E8E5DF] rounded-xs text-[#141413] focus:outline-hidden focus:border-[#141413]"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[420px] overflow-y-auto pr-1">
                {filteredTaxonomy.map((cat) => {
                  const selectedInCat = cat.permissions.filter((p) =>
                    selectedPerms.includes(p.name)
                  ).length;
                  return (
                    <div key={cat.category} className="bg-white border border-[#E8E5DF] rounded-xs overflow-hidden">
                      <div className="bg-[#F4F1EA] px-3 py-2 border-b border-[#E8E5DF] flex items-center justify-between gap-2">
                        <span className="font-serif text-xs font-semibold text-[#141413]">
                          {cat.category} ({selectedInCat}/{cat.permissions.length})
                        </span>
                        <div className="flex items-center gap-2 text-[10px]">
                          <button
                            type="button"
                            onClick={() => selectModuleAll(cat.permissions)}
                            className="text-[#141413] hover:underline font-medium"
                          >
                            All
                          </button>
                          <button
                            type="button"
                            onClick={() => clearModuleAll(cat.permissions)}
                            className="text-[#706E6B] hover:text-[#141413] hover:underline"
                          >
                            Clear
                          </button>
                        </div>
                      </div>
                      <div className="divide-y divide-[#F4F1EA] p-2 space-y-1">
                        {cat.permissions.map((p) => {
                          const isProtected = PROTECTED_CUSTOM_ROLE_PERMISSIONS.has(p.name);
                          const isChecked = selectedPerms.includes(p.name);
                          return (
                            <label
                              key={p.name}
                              className={`flex items-start gap-2 p-1.5 rounded-xs text-[11px] ${
                                isProtected
                                  ? 'opacity-55 cursor-not-allowed'
                                  : 'cursor-pointer hover:bg-[#FBFBF9]'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={!isProtected && isChecked}
                                disabled={isProtected}
                                onChange={() => togglePerm(p.name)}
                                className="mt-0.5 rounded border-[#E8E5DF]"
                              />
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 font-mono font-medium text-[#141413]">
                                  <span>{p.name}</span>
                                  {isProtected && (
                                    <span className="inline-flex items-center gap-0.5 px-1 py-0.5 bg-amber-50 border border-amber-200 text-amber-800 text-[9px] rounded-xs">
                                      <Lock className="h-2.5 w-2.5" />
                                      Protected
                                    </span>
                                  )}
                                </div>
                                <p className="text-[10px] text-[#706E6B] font-sans leading-tight mt-0.5">
                                  {p.description}
                                </p>
                              </div>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#E8E5DF]">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setIsEditorOpen(false)}
                  className="border-[#E8E5DF] text-xs h-8"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={isSavingRole}
                  className="bg-[#141413] text-white hover:bg-[#262624] text-xs h-8 px-4 flex items-center gap-1.5"
                >
                  {isSavingRole ? <Spinner size="sm" className="text-white" /> : <Save className="h-3.5 w-3.5" />}
                  <span>{editingRoleId ? 'Save Changes' : 'Create Custom Role'}</span>
                </Button>
              </div>
            </form>
          )}

          {isLoadingCustom ? (
            <div className="py-6 text-center text-xs text-[#706E6B] flex items-center justify-center gap-2">
              <Spinner size="sm" />
              <span>Loading custom roles...</span>
            </div>
          ) : customError ? (
            <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 px-3 py-2">
              {customError}
            </p>
          ) : customRoles.length === 0 ? (
            <div className="py-6 text-center text-xs text-[#706E6B] border border-dashed border-[#E8E5DF] bg-[#FBFBF9]">
              No custom roles created yet. Click <strong>Create Custom Role</strong> to define granular permissions.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {customRoles.map((cr) => (
                <div
                  key={cr.id}
                  className="border border-[#E8E5DF] bg-[#FBFBF9] p-4 space-y-3 flex flex-col justify-between"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-serif text-base font-semibold text-[#141413]">
                          {cr.name}
                        </h3>
                        <span className="text-[10px] font-mono text-[#706E6B]">
                          {cr.roleKey}
                        </span>
                      </div>
                      <span
                        className={`text-[10px] font-mono px-2 py-0.5 rounded-xs uppercase ${
                          cr.isActive
                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                            : 'bg-zinc-100 text-zinc-600 border border-zinc-200'
                        }`}
                      >
                        {cr.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </div>
                    {cr.description && (
                      <p className="text-xs text-[#706E6B] line-clamp-2">{cr.description}</p>
                    )}
                    <div className="flex items-center gap-3 text-[11px] text-[#55534E] pt-1">
                      <span>{cr.permissions.length} perms</span>
                      <span>•</span>
                      <span>{cr.assignedStaffCount} assigned</span>
                    </div>
                  </div>

                  {isSuperAdmin && (
                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E8E5DF]">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => openEditEditor(cr)}
                        className="border-[#E8E5DF] text-xs h-7 px-2.5 flex items-center gap-1"
                      >
                        <Edit2 className="h-3 w-3 text-[#9E8975]" />
                        <span>Edit</span>
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setDeletingRole(cr)}
                        disabled={cr.assignedStaffCount > 0}
                        title={
                          cr.assignedStaffCount > 0
                            ? 'Reassign staff accounts before deleting this role'
                            : 'Delete custom role'
                        }
                        className="border-rose-200 text-rose-700 hover:bg-rose-50 text-xs h-7 px-2.5 flex items-center gap-1 disabled:opacity-40"
                      >
                        <Trash2 className="h-3 w-3" />
                        <span>Delete</span>
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <ConfirmationDialog
          isOpen={deletingRole !== null}
          onClose={() => setDeletingRole(null)}
          onConfirm={handleDeleteCustomRole}
          title="Delete Custom Role?"
          message={`Permanently delete "${deletingRole?.name}"? This action cannot be undone.`}
          confirmLabel="Delete Role"
          isDestructive
        />

        {/* Roles Selector Matrix */}
        <div className="bg-white border border-[#E8E5DF] p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#E8E5DF]">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-[#9E8975]" />
              <h2 className="font-serif text-lg text-[#141413]">Elavin Operational Roles Catalog</h2>
            </div>
            <span className="text-xs text-[#706E6B] font-mono">9 Defined Profiles</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-3 gap-3">
            {ALL_ROLES_CATALOG.map((r) => {
              const isSelected = selectedRole === r.role;
              return (
                <button
                  key={r.role}
                  type="button"
                  onClick={() => setSelectedRole(r.role)}
                  className={`p-4 text-left border rounded-xs transition-all ${
                    isSelected
                      ? 'bg-[#141413] text-white border-[#141413] shadow-sm'
                      : 'bg-[#FBFBF9] hover:bg-[#F4F1EA] border-[#E8E5DF] text-[#141413]'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="font-serif text-base font-semibold">{r.title}</span>
                    <span
                      className={`text-[10px] font-mono px-2 py-0.5 rounded-xs uppercase tracking-wider ${
                        isSelected ? 'bg-white/20 text-white' : 'bg-[#E8E5DF] text-[#706E6B]'
                      }`}
                    >
                      {r.permissions.length} Perms
                    </span>
                  </div>
                  <p className={`text-xs line-clamp-2 ${isSelected ? 'text-[#D4CFCA]' : 'text-[#706E6B]'}`}>
                    {r.description}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Role Deep-Dive Dossier */}
        <div className="bg-white border border-[#E8E5DF] p-6 shadow-xs space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-[#E8E5DF]">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-serif text-2xl text-[#141413]">{activeRoleDef.title}</h3>
                <span className="px-2.5 py-0.5 bg-[#F4F1EA] text-[#141413] text-[11px] font-mono font-semibold rounded-xs">
                  {activeRoleDef.role}
                </span>
              </div>
              <p className="text-xs text-[#706E6B] mt-1">{activeRoleDef.description}</p>
            </div>

            <div className="flex items-center gap-2 text-xs bg-[#FBFBF9] border border-[#E8E5DF] px-3 py-2 rounded-xs">
              <span className="text-[#706E6B]">Granted Privileges:</span>
              <span className="font-bold font-sans text-[#141413]">
                {activeRoleDef.permissions.length} of {KNOWN_PERMISSIONS.size} Total
              </span>
            </div>
          </div>

          {/* Core Responsibilities */}
          <div className="space-y-2">
            <span className="text-[11px] font-semibold text-[#706E6B] uppercase tracking-wider block">
              Core Operational Responsibilities:
            </span>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
              {activeRoleDef.coreResponsibilities.map((resp, idx) => (
                <div key={idx} className="flex items-center gap-2 p-2.5 bg-[#FBFBF9] border border-[#E8E5DF] rounded-xs">
                  <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
                  <span className="text-[#141413]">{resp}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Comprehensive Privileges Checklist by Category */}
          <div className="space-y-4">
            <span className="text-[11px] font-semibold text-[#706E6B] uppercase tracking-wider block">
              Granular Privilege Entitlements:
            </span>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {PERMISSION_TAXONOMY.map((cat) => (
                <div key={cat.category} className="border border-[#E8E5DF] rounded-xs overflow-hidden">
                  <div className="bg-[#FBFBF9] p-3 border-b border-[#E8E5DF] flex items-center justify-between">
                    <span className="font-serif text-xs font-semibold text-[#141413]">{cat.category}</span>
                    <span className="text-[10px] text-[#706E6B] font-mono">
                      {cat.permissions.filter((p) => activeRoleDef.permissions.includes(p.name)).length} / {cat.permissions.length}
                    </span>
                  </div>

                  <div className="divide-y divide-[#F4F1EA] p-2 space-y-1">
                    {cat.permissions.map((p) => {
                      const isGranted = activeRoleDef.permissions.includes(p.name);
                      return (
                        <div
                          key={p.name}
                          className={`flex items-start gap-2 p-1.5 rounded-xs text-[11px] ${
                            isGranted ? 'text-[#141413]' : 'text-zinc-400 opacity-60'
                          }`}
                        >
                          {isGranted ? (
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700 shrink-0 mt-0.5" />
                          ) : (
                            <XCircle className="h-3.5 w-3.5 text-zinc-300 shrink-0 mt-0.5" />
                          )}
                          <div>
                            <div className="font-mono font-medium">{p.name}</div>
                            <div className="text-[10px] text-[#706E6B] font-sans leading-tight mt-0.5">
                              {p.description}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </PermissionGuard>
  );
}
