// ==============================================================================
// ELAVIN FASHION HUB — Centralized Authoritative Admin RBAC Resolver
// Pure, framework-agnostic, DEFAULT-DENY permission engine shared by:
//   1. src/proxy.ts (Next.js 16 server-side route protection)
//   2. src/app/admin/layout.tsx (client route-aware shell guard)
//   3. src/components/admin/AdminSidebar.tsx (Expanded, Collapsed & Mobile)
//   4. src/features/admin/components/SettingsSubnav.tsx
//   5. src/features/admin/context/StaffAuthContext.tsx
// ==============================================================================

import type { Permission, StaffRole } from '@/types';

export interface StaffAccessIdentity {
  role: StaffRole | string;
  permissions: readonly string[] | null | undefined;
  isActive: boolean;
}

export const KNOWN_PERMISSIONS: ReadonlySet<string> = new Set<Permission>([
  'DASHBOARD_VIEW',
  'PRODUCT_VIEW',
  'PRODUCT_CREATE',
  'PRODUCT_UPDATE',
  'PRODUCT_DELETE',
  'PRODUCT_PUBLISH',
  'CATEGORY_MANAGE',
  'COLLECTION_MANAGE',
  'INVENTORY_VIEW',
  'INVENTORY_ADJUST',
  'INVENTORY_RECONCILE',
  'WAREHOUSE_MANAGE',
  'PROCUREMENT_VIEW',
  'PROCUREMENT_CREATE',
  'PROCUREMENT_APPROVE',
  'PROCUREMENT_RECEIVE',
  'SUPPLIER_PAYMENT_RECORD',
  'ORDER_VIEW',
  'ORDER_UPDATE_STATUS',
  'ORDER_CANCEL',
  'ORDER_DISPATCH',
  'CUSTOMER_VIEW',
  'CUSTOMER_NOTE_CREATE',
  'CUSTOMER_EDIT',
  'PAYMENT_VIEW',
  'PAYMENT_RECONCILE',
  'PAYMENT_REFUND_EXECUTE',
  'RETURN_VIEW',
  'RETURN_REVIEW',
  'RETURN_APPROVE',
  'RETURN_QC_INSPECT',
  'EXCHANGE_MANAGE',
  'COUPON_VIEW',
  'COUPON_CREATE',
  'COUPON_UPDATE',
  'COUPON_DELETE',
  'MARKETING_MANAGE',
  'REVIEW_VIEW',
  'REVIEW_MODERATE',
  'REVIEW_REPLY',
  'CMS_VIEW',
  'CMS_EDIT',
  'CMS_PUBLISH',
  'SHIPPING_VIEW',
  'SHIPPING_AWB_RECORD',
  'MANIFEST_GENERATE',
  'REPORT_VIEW',
  'REPORT_EXPORT',
  'FINANCE_REPORT_VIEW',
  'GST_EXPORT',
  'PNL_VIEW',
  'STAFF_VIEW',
  'STAFF_MANAGE',
  'STAFF_INVITE',
  'STAFF_UPDATE_ROLE',
  'ROLE_MANAGE',
  'STORE_SETTINGS_VIEW',
  'STORE_SETTINGS_EDIT',
  'AUDIT_LOG_VIEW',
]);

/**
 * Permissions that are strictly reserved for SuperAdmin / built-in governance
 * and can NEVER be assigned to a dynamic custom role (defense-in-depth).
 */
export const PROTECTED_CUSTOM_ROLE_PERMISSIONS: ReadonlySet<Permission> = new Set<Permission>([
  'ROLE_MANAGE',
  'STAFF_UPDATE_ROLE',
]);

/** Reserved system role names/keys that custom roles may not reuse */
export const RESERVED_SYSTEM_ROLE_NAMES: ReadonlySet<string> = new Set<string>([
  'superadmin', 'super admin', 'super administrator',
  'productmanager', 'product manager',
  'inventorymanager', 'inventory manager',
  'ordermanager', 'order manager',
  'financemanager', 'finance manager',
  'marketingmanager', 'marketing manager',
  'procurementmanager', 'procurement manager',
  'customersupport', 'customer support',
  'analyst', 'admin', 'manager', 'staff',
]);

/**
 * Converts a display name (e.g. "Catalog Editor") into a canonical uppercase role key ("CATALOG_EDITOR").
 */
export function normalizeCustomRoleKey(name: string): string {
  return name
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 50);
}

/**
 * Filters a candidate permission list to valid canonical permissions excluding
 * protected governance permissions reserved from custom roles.
 */
export function sanitizeCustomRolePermissions(
  permissions: readonly string[] | null | undefined
): Permission[] {
  if (!Array.isArray(permissions)) return [];
  const unique = new Set<Permission>();
  for (const perm of permissions) {
    if (
      typeof perm === 'string' &&
      KNOWN_PERMISSIONS.has(perm) &&
      !PROTECTED_CUSTOM_ROLE_PERMISSIONS.has(perm as Permission)
    ) {
      unique.add(perm as Permission);
    }
  }
  return Array.from(unique);
}

export interface StaffRoleRowLike {
  role: string;
  permissions: readonly string[] | null | undefined;
  is_active?: boolean;
  custom_role_id?: string | null;
  custom_roles?:
    | {
        id?: string;
        name?: string;
        role_key?: string;
        permissions?: readonly string[] | null;
        is_active?: boolean;
      }
    | Array<{
        id?: string;
        name?: string;
        role_key?: string;
        permissions?: readonly string[] | null;
        is_active?: boolean;
      }>
    | null;
}

/**
 * Resolves the authoritative effective permissions from a `staff_roles` row
 * joined with `custom_roles`.
 * - SuperAdmin always keeps full bypass via role check.
 * - If `custom_role_id` is set, effective permissions come strictly from the
 *   linked active `custom_roles` record (with protected permissions stripped).
 *   If the linked custom role is missing or inactive, returns [] (default-deny).
 */
export function resolveEffectivePermissions(row: StaffRoleRowLike): {
  permissions: Permission[];
  customRoleId: string | null;
  customRoleName: string | null;
  customRoleKey: string | null;
} {
  if (row.custom_role_id) {
    const joined = Array.isArray(row.custom_roles) ? row.custom_roles[0] : row.custom_roles;
    if (!joined || joined.is_active !== true) {
      return {
        permissions: [],
        customRoleId: row.custom_role_id,
        customRoleName: joined?.name ?? null,
        customRoleKey: joined?.role_key ?? null,
      };
    }
    return {
      permissions: sanitizeCustomRolePermissions(joined.permissions),
      customRoleId: row.custom_role_id,
      customRoleName: joined.name ?? null,
      customRoleKey: joined.role_key ?? null,
    };
  }

  const rawPerms = Array.isArray(row.permissions) ? row.permissions : [];
  return {
    permissions: rawPerms.filter((p): p is Permission => KNOWN_PERMISSIONS.has(p)),
    customRoleId: null,
    customRoleName: null,
    customRoleKey: null,
  };
}

export const ADMIN_EXEMPT_PATHS: readonly string[] = [
  '/admin/login',
  '/admin/access-denied',
];

export interface AdminRouteRequirement {
  /** Route pattern using `:param` placeholders for dynamic segments */
  pattern: string;
  /** Caller must possess at least one of these permissions (SuperAdmin always allowed) */
  anyOf: readonly Permission[];
  /** Human-readable module name */
  label: string;
  /** True when the route was not found in the authoritative map (default-deny) */
  unclassified?: boolean;
}

export interface RouteAccessDecision {
  allowed: boolean;
  requiredPermissions: readonly Permission[];
  label: string;
  reason?: string;
}

/**
 * Exhaustive route-to-permission map covering every route in src/app/admin/**.
 * Ordered most-specific first; exact matches take precedence over dynamic patterns.
 */
export const ADMIN_ROUTE_PERMISSIONS: readonly AdminRouteRequirement[] = [
  // Overview
  { pattern: '/admin', anyOf: ['DASHBOARD_VIEW'], label: 'Dashboard' },

  // Analytics & Reports
  { pattern: '/admin/analytics', anyOf: ['REPORT_VIEW'], label: 'Analytics' },
  { pattern: '/admin/reports/finance', anyOf: ['FINANCE_REPORT_VIEW'], label: 'Financial P&L Report' },
  { pattern: '/admin/reports/sales', anyOf: ['REPORT_VIEW'], label: 'Sales Report' },
  { pattern: '/admin/reports/orders', anyOf: ['REPORT_VIEW'], label: 'Orders Report' },
  { pattern: '/admin/reports/products', anyOf: ['REPORT_VIEW'], label: 'Products Report' },
  { pattern: '/admin/reports/inventory', anyOf: ['REPORT_VIEW'], label: 'Inventory Report' },
  { pattern: '/admin/reports/customers', anyOf: ['REPORT_VIEW'], label: 'Customers Report' },
  { pattern: '/admin/reports/procurement', anyOf: ['REPORT_VIEW'], label: 'Procurement Report' },
  { pattern: '/admin/reports', anyOf: ['REPORT_VIEW'], label: 'Reports Hub' },

  // Orders & Fulfillment
  { pattern: '/admin/orders/:id/ship', anyOf: ['ORDER_DISPATCH', 'SHIPPING_AWB_RECORD'], label: 'Order Dispatch' },
  { pattern: '/admin/orders/:id/label', anyOf: ['ORDER_DISPATCH', 'ORDER_VIEW'], label: 'Shipping Label' },
  { pattern: '/admin/orders/:id/invoice', anyOf: ['ORDER_VIEW', 'PAYMENT_VIEW', 'FINANCE_REPORT_VIEW'], label: 'Order Invoice' },
  { pattern: '/admin/orders/:id', anyOf: ['ORDER_VIEW'], label: 'Order Detail' },
  { pattern: '/admin/orders', anyOf: ['ORDER_VIEW'], label: 'Orders Management' },

  // Returns, Exchanges & Refunds
  { pattern: '/admin/returns/:returnId', anyOf: ['RETURN_VIEW'], label: 'Return Detail' },
  { pattern: '/admin/returns', anyOf: ['RETURN_VIEW'], label: 'Returns Management' },
  { pattern: '/admin/exchanges', anyOf: ['EXCHANGE_MANAGE', 'RETURN_VIEW'], label: 'Exchanges Management' },
  { pattern: '/admin/refunds', anyOf: ['PAYMENT_REFUND_EXECUTE', 'PAYMENT_VIEW'], label: 'Refunds Management' },

  // Products & Catalog
  { pattern: '/admin/products/new', anyOf: ['PRODUCT_CREATE'], label: 'Create Product' },
  { pattern: '/admin/products/:productId/edit', anyOf: ['PRODUCT_UPDATE'], label: 'Edit Product' },
  { pattern: '/admin/products/:productId', anyOf: ['PRODUCT_VIEW'], label: 'Product Detail' },
  { pattern: '/admin/products', anyOf: ['PRODUCT_VIEW'], label: 'Product Catalog' },
  { pattern: '/admin/categories/new', anyOf: ['CATEGORY_MANAGE'], label: 'Create Category' },
  { pattern: '/admin/categories/:categoryId/edit', anyOf: ['CATEGORY_MANAGE'], label: 'Edit Category' },
  { pattern: '/admin/categories/:categoryId', anyOf: ['CATEGORY_MANAGE', 'PRODUCT_VIEW'], label: 'Category Detail' },
  { pattern: '/admin/categories', anyOf: ['CATEGORY_MANAGE'], label: 'Categories' },
  { pattern: '/admin/varieties', anyOf: ['CATEGORY_MANAGE'], label: 'Varieties' },
  { pattern: '/admin/collections/new', anyOf: ['COLLECTION_MANAGE'], label: 'Create Collection' },
  { pattern: '/admin/collections/:collectionId/edit', anyOf: ['COLLECTION_MANAGE'], label: 'Edit Collection' },
  { pattern: '/admin/collections/:collectionId', anyOf: ['COLLECTION_MANAGE', 'PRODUCT_VIEW'], label: 'Collection Detail' },
  { pattern: '/admin/collections', anyOf: ['COLLECTION_MANAGE'], label: 'Collections' },
  { pattern: '/admin/size-guides', anyOf: ['PRODUCT_UPDATE', 'CATEGORY_MANAGE', 'CMS_EDIT'], label: 'Size Guides' },
  { pattern: '/admin/reviews', anyOf: ['REVIEW_VIEW'], label: 'Reviews Management' },

  // Inventory
  { pattern: '/admin/inventory/:sku/adjust', anyOf: ['INVENTORY_ADJUST'], label: 'Adjust Stock' },
  { pattern: '/admin/inventory/adjustments', anyOf: ['INVENTORY_ADJUST', 'INVENTORY_VIEW'], label: 'Stock Adjustments' },
  { pattern: '/admin/inventory/movements', anyOf: ['INVENTORY_VIEW'], label: 'Stock History' },
  { pattern: '/admin/inventory/low-stock', anyOf: ['INVENTORY_VIEW'], label: 'Low Stock Alerts' },
  { pattern: '/admin/inventory', anyOf: ['INVENTORY_VIEW'], label: 'Stock Overview' },

  // Customers
  { pattern: '/admin/customers/:id/edit', anyOf: ['CUSTOMER_EDIT'], label: 'Edit Customer' },
  { pattern: '/admin/customers/:id', anyOf: ['CUSTOMER_VIEW'], label: 'Customer Detail' },
  { pattern: '/admin/customers', anyOf: ['CUSTOMER_VIEW'], label: 'Customer Directory' },

  // Finance & Payments
  { pattern: '/admin/payments', anyOf: ['PAYMENT_VIEW'], label: 'Payments Ledger' },

  // Marketing, Coupons & CMS
  { pattern: '/admin/marketing/coupons/new', anyOf: ['COUPON_CREATE'], label: 'Create Coupon' },
  { pattern: '/admin/marketing/coupons/:couponId/edit', anyOf: ['COUPON_UPDATE', 'COUPON_CREATE'], label: 'Edit Coupon' },
  { pattern: '/admin/marketing/coupons', anyOf: ['COUPON_VIEW'], label: 'Discount Vouchers' },
  { pattern: '/admin/coupons/new', anyOf: ['COUPON_CREATE'], label: 'Create Coupon' },
  { pattern: '/admin/coupons', anyOf: ['COUPON_VIEW'], label: 'Coupons' },
  { pattern: '/admin/marketing/campaigns/new', anyOf: ['MARKETING_MANAGE'], label: 'Create Campaign' },
  { pattern: '/admin/marketing/campaigns/:campaignId/edit', anyOf: ['MARKETING_MANAGE'], label: 'Edit Campaign' },
  { pattern: '/admin/marketing/campaigns', anyOf: ['MARKETING_MANAGE'], label: 'Sales Campaigns' },
  { pattern: '/admin/marketing/banners/new', anyOf: ['MARKETING_MANAGE'], label: 'Create Banner' },
  { pattern: '/admin/marketing/banners/:bannerId/edit', anyOf: ['MARKETING_MANAGE'], label: 'Edit Banner' },
  { pattern: '/admin/marketing/banners', anyOf: ['MARKETING_MANAGE'], label: 'Storefront Banners' },
  { pattern: '/admin/marketing', anyOf: ['MARKETING_MANAGE'], label: 'Marketing Hub' },
  { pattern: '/admin/cms', anyOf: ['CMS_EDIT', 'CMS_VIEW'], label: 'Content Pages' },

  // Procurement & Vendors
  { pattern: '/admin/procurement/vendors/new', anyOf: ['PROCUREMENT_CREATE'], label: 'Create Vendor' },
  { pattern: '/admin/procurement/vendors/:vendorId/edit', anyOf: ['PROCUREMENT_CREATE'], label: 'Edit Vendor' },
  { pattern: '/admin/procurement/vendors/:vendorId', anyOf: ['PROCUREMENT_VIEW'], label: 'Vendor Detail' },
  { pattern: '/admin/procurement/vendors', anyOf: ['PROCUREMENT_VIEW'], label: 'Vendors' },
  { pattern: '/admin/vendors', anyOf: ['PROCUREMENT_VIEW'], label: 'Vendors' },
  { pattern: '/admin/procurement/purchase-orders/new', anyOf: ['PROCUREMENT_CREATE'], label: 'Create Purchase Order' },
  { pattern: '/admin/procurement/purchase-orders/:poId/edit', anyOf: ['PROCUREMENT_CREATE'], label: 'Edit Purchase Order' },
  { pattern: '/admin/procurement/purchase-orders/:poId', anyOf: ['PROCUREMENT_VIEW'], label: 'Purchase Order Detail' },
  { pattern: '/admin/procurement/purchase-orders', anyOf: ['PROCUREMENT_VIEW'], label: 'Purchase Orders' },
  { pattern: '/admin/purchase-orders', anyOf: ['PROCUREMENT_VIEW'], label: 'Purchase Orders' },
  { pattern: '/admin/procurement/goods-receipts/new', anyOf: ['PROCUREMENT_RECEIVE'], label: 'Create GRN' },
  { pattern: '/admin/procurement/goods-receipts/:grnId', anyOf: ['PROCUREMENT_RECEIVE', 'PROCUREMENT_VIEW'], label: 'GRN Detail' },
  { pattern: '/admin/procurement/goods-receipts', anyOf: ['PROCUREMENT_RECEIVE', 'PROCUREMENT_VIEW'], label: 'Goods Receipts' },
  { pattern: '/admin/goods-receipts', anyOf: ['PROCUREMENT_RECEIVE', 'PROCUREMENT_VIEW'], label: 'Goods Receipts' },
  { pattern: '/admin/procurement/reports', anyOf: ['REPORT_VIEW'], label: 'Procurement Reports' },
  { pattern: '/admin/supplier-invoices/new', anyOf: ['PROCUREMENT_CREATE'], label: 'Create Supplier Invoice' },
  { pattern: '/admin/supplier-invoices/:invoiceId/edit', anyOf: ['PROCUREMENT_CREATE'], label: 'Edit Supplier Invoice' },
  { pattern: '/admin/supplier-invoices/:invoiceId', anyOf: ['PROCUREMENT_VIEW'], label: 'Supplier Invoice Detail' },
  { pattern: '/admin/supplier-invoices', anyOf: ['PROCUREMENT_VIEW'], label: 'Supplier Invoices' },
  { pattern: '/admin/supplier-payments/new', anyOf: ['SUPPLIER_PAYMENT_RECORD'], label: 'Record Supplier Payment' },
  { pattern: '/admin/supplier-payments/:paymentId', anyOf: ['SUPPLIER_PAYMENT_RECORD', 'PROCUREMENT_VIEW'], label: 'Supplier Payment Detail' },
  { pattern: '/admin/supplier-payments', anyOf: ['SUPPLIER_PAYMENT_RECORD', 'PROCUREMENT_VIEW'], label: 'Supplier Payments' },
  { pattern: '/admin/vendor-returns/new', anyOf: ['PROCUREMENT_CREATE'], label: 'Create Vendor Return' },
  { pattern: '/admin/vendor-returns/:returnId', anyOf: ['PROCUREMENT_VIEW'], label: 'Vendor Return Detail' },
  { pattern: '/admin/vendor-returns', anyOf: ['PROCUREMENT_VIEW'], label: 'Vendor Returns' },

  // Settings & Administration
  { pattern: '/admin/settings/general', anyOf: ['STORE_SETTINGS_VIEW'], label: 'General Store Settings' },
  { pattern: '/admin/settings/tax', anyOf: ['STORE_SETTINGS_VIEW'], label: 'GST & Tax Settings' },
  { pattern: '/admin/settings/shipping', anyOf: ['STORE_SETTINGS_VIEW'], label: 'Shipping Rules' },
  { pattern: '/admin/settings/payments', anyOf: ['STORE_SETTINGS_VIEW', 'PAYMENT_VIEW'], label: 'Payment Settings' },
  { pattern: '/admin/settings', anyOf: ['STORE_SETTINGS_VIEW'], label: 'Store Settings' },
  { pattern: '/admin/staff/new', anyOf: ['STAFF_INVITE'], label: 'Invite Staff Member' },
  { pattern: '/admin/staff/:staffId/edit', anyOf: ['STAFF_UPDATE_ROLE', 'STAFF_MANAGE'], label: 'Edit Staff Account' },
  { pattern: '/admin/staff', anyOf: ['STAFF_VIEW'], label: 'Staff Directory' },
  { pattern: '/admin/roles', anyOf: ['ROLE_MANAGE'], label: 'Roles & Privileges' },
  { pattern: '/admin/audit-logs', anyOf: ['AUDIT_LOG_VIEW'], label: 'Audit Logs' },
];

/**
 * Normalizes a pathname by stripping query strings, hash fragments, and trailing slashes.
 */
export function normalizeAdminPathname(pathname: string): string {
  const clean = (pathname || '').split('?')[0].split('#')[0].trim();
  if (!clean) return '/';
  if (clean.length > 1 && clean.endsWith('/')) {
    return clean.replace(/\/+$/, '');
  }
  return clean;
}

/**
 * Strictly checks whether a staff identity holds a single permission.
 * DEFAULT-DENY: missing, inactive, null, non-array, or unknown permissions return false.
 */
export function hasStrictPermission(
  staff: StaffAccessIdentity | null | undefined,
  permission: Permission | string | undefined | null
): boolean {
  if (!staff || staff.isActive !== true) return false;
  if (typeof permission !== 'string' || !KNOWN_PERMISSIONS.has(permission)) return false;
  if (staff.role === 'SuperAdmin') return true;
  if (!Array.isArray(staff.permissions) || staff.permissions.length === 0) return false;
  return staff.permissions.includes(permission);
}

/**
 * Strictly checks whether a staff identity holds ANY permission from the given list.
 * Empty list returns false (default-deny) unless staff is verified active SuperAdmin.
 */
export function hasAnyStrictPermission(
  staff: StaffAccessIdentity | null | undefined,
  permissions: readonly (Permission | string)[] | undefined | null
): boolean {
  if (!staff || staff.isActive !== true) return false;
  if (staff.role === 'SuperAdmin') return true;
  if (!Array.isArray(permissions) || permissions.length === 0) return false;
  return permissions.some((p) => hasStrictPermission(staff, p));
}

function matchRoutePattern(pathname: string, pattern: string): boolean {
  if (pattern === pathname) return true;
  const pathParts = pathname.split('/');
  const patternParts = pattern.split('/');
  if (pathParts.length !== patternParts.length) return false;
  for (let i = 0; i < patternParts.length; i += 1) {
    const pp = patternParts[i];
    if (pp.startsWith(':')) {
      if (!pathParts[i] || pathParts[i].length === 0) return false;
      continue;
    }
    if (pp !== pathParts[i]) return false;
  }
  return true;
}

/**
 * Resolves the authoritative permission requirement for any /admin/** route.
 * Returns null ONLY for explicitly exempt paths (/admin/login, /admin/access-denied).
 * Any unclassified /admin/** route returns an empty anyOf list with unclassified=true (default-deny).
 */
export function resolveAdminRouteRequirement(pathname: string): AdminRouteRequirement | null {
  const normalized = normalizeAdminPathname(pathname);
  if (ADMIN_EXEMPT_PATHS.includes(normalized)) {
    return null;
  }

  for (const entry of ADMIN_ROUTE_PERMISSIONS) {
    if (matchRoutePattern(normalized, entry.pattern)) {
      return entry;
    }
  }

  return {
    pattern: normalized,
    anyOf: [],
    label: 'Restricted Administrative Route',
    unclassified: true,
  };
}

/**
 * Authoritative access decision for an admin pathname.
 */
export function canAccessAdminRoute(
  staff: StaffAccessIdentity | null | undefined,
  pathname: string
): RouteAccessDecision {
  const normalized = normalizeAdminPathname(pathname);
  const req = resolveAdminRouteRequirement(normalized);

  if (req === null) {
    return { allowed: true, requiredPermissions: [], label: 'Public Admin Route' };
  }

  if (!staff || staff.isActive !== true) {
    return {
      allowed: false,
      requiredPermissions: req.anyOf,
      label: req.label,
      reason: 'Active staff authorization is required.',
    };
  }

  if (staff.role === 'SuperAdmin') {
    return { allowed: true, requiredPermissions: req.anyOf, label: req.label };
  }

  if (req.unclassified || req.anyOf.length === 0) {
    return {
      allowed: false,
      requiredPermissions: [],
      label: req.label,
      reason: 'This administrative route is not authorized for your role.',
    };
  }

  const allowed = hasAnyStrictPermission(staff, req.anyOf);
  return {
    allowed,
    requiredPermissions: req.anyOf,
    label: req.label,
    reason: allowed
      ? undefined
      : `Missing required permission for ${req.label}.`,
  };
}

export interface NavItemLike {
  title: string;
  href: string;
  permission?: Permission;
  anyPermissions?: readonly Permission[];
}

export interface NavGroupLike<TItem extends NavItemLike = NavItemLike> {
  id: string;
  title: string;
  permission?: Permission;
  items: TItem[];
}

/**
 * Single canonical navigation filter used by BOTH Expanded and Collapsed sidebar
 * (as well as Mobile drawer and tablet layouts).
 *
 * Security invariants:
 * - Default-deny: an item with NO declared permission is HIDDEN for non-SuperAdmin staff.
 * - Parent group visibility is derived strictly from its permitted child items
 *   (so a staff member granted REVIEW_VIEW without PRODUCT_VIEW still sees Reviews,
 *    while unauthorized groups with 0 permitted children are completely removed).
 * - Never mutates the input navigation array.
 */
export function filterAdminNavigation<
  TItem extends NavItemLike,
  TGroup extends NavGroupLike<TItem>
>(
  groups: readonly TGroup[],
  staff: StaffAccessIdentity | null | undefined
): TGroup[] {
  if (!staff || staff.isActive !== true) return [];

  const filtered: TGroup[] = [];

  for (const group of groups) {
    const visibleItems = group.items.filter((item) => {
      if (item.anyPermissions && item.anyPermissions.length > 0) {
        return hasAnyStrictPermission(staff, item.anyPermissions);
      }
      if (item.permission) {
        return hasStrictPermission(staff, item.permission);
      }
      // Default-deny: unclassified nav item is visible ONLY to verified SuperAdmin
      return staff.role === 'SuperAdmin';
    });

    if (visibleItems.length > 0) {
      filtered.push({
        ...group,
        items: visibleItems,
      });
    }
  }

  return filtered;
}

/**
 * Finds the safest permitted landing route for a staff member (never a loop).
 */
export function getFirstPermittedAdminRoute(
  staff: StaffAccessIdentity | null | undefined
): string {
  if (!staff || staff.isActive !== true) return '/admin/login';
  if (staff.role === 'SuperAdmin') return '/admin';

  const preferredRoutes: readonly { href: string; perm: Permission }[] = [
    { href: '/admin', perm: 'DASHBOARD_VIEW' },
    { href: '/admin/orders', perm: 'ORDER_VIEW' },
    { href: '/admin/reports', perm: 'REPORT_VIEW' },
    { href: '/admin/products', perm: 'PRODUCT_VIEW' },
    { href: '/admin/inventory', perm: 'INVENTORY_VIEW' },
    { href: '/admin/customers', perm: 'CUSTOMER_VIEW' },
    { href: '/admin/payments', perm: 'PAYMENT_VIEW' },
    { href: '/admin/returns', perm: 'RETURN_VIEW' },
    { href: '/admin/marketing', perm: 'MARKETING_MANAGE' },
    { href: '/admin/marketing/coupons', perm: 'COUPON_VIEW' },
    { href: '/admin/reviews', perm: 'REVIEW_VIEW' },
    { href: '/admin/cms', perm: 'CMS_EDIT' },
    { href: '/admin/procurement/vendors', perm: 'PROCUREMENT_VIEW' },
    { href: '/admin/settings/general', perm: 'STORE_SETTINGS_VIEW' },
    { href: '/admin/staff', perm: 'STAFF_VIEW' },
    { href: '/admin/roles', perm: 'ROLE_MANAGE' },
    { href: '/admin/audit-logs', perm: 'AUDIT_LOG_VIEW' },
  ];

  for (const candidate of preferredRoutes) {
    if (hasStrictPermission(staff, candidate.perm)) {
      return candidate.href;
    }
  }

  return '/admin/access-denied';
}
