import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const repoRoot = path.resolve(import.meta.dirname, '../../..');
const read = (rel) => fs.readFileSync(path.join(repoRoot, rel), 'utf8');

test('src/lib/rbac/admin-permissions.ts exists and enforces default-deny', () => {
  const src = read('src/lib/rbac/admin-permissions.ts');
  assert.match(src, /export function hasStrictPermission/);
  assert.match(src, /export function hasAnyStrictPermission/);
  assert.match(src, /export function canAccessAdminRoute/);
  assert.match(src, /export function filterAdminNavigation/);
  assert.match(src, /export function getFirstPermittedAdminRoute/);
  assert.match(src, /unclassified:\s*true/);
  assert.doesNotMatch(src, /permissions\s*\?\?\s*allPermissions/);
  assert.match(src, /if \(!staff \|\| staff\.isActive !== true\) return false/);
  assert.match(src, /!KNOWN_PERMISSIONS\.has\(permission\)\) return false/);
});

test('filterAdminNavigation guarantees identical expanded and collapsed items and hides empty groups', () => {
  const sidebarSrc = read('src/components/admin/AdminSidebar.tsx');
  // Single canonical tree computed BEFORE expanded/collapsed branch
  assert.match(sidebarSrc, /const visibleNavigation = useMemo\(\(\) => \{\s*return filterAdminNavigation\(ADMIN_NAVIGATION, staffIdentity\);/);
  // Both expanded and collapsed views iterate strictly over visibleNavigation
  assert.match(sidebarSrc, /visibleNavigation\.map\(\(group\) =>/);
  assert.doesNotMatch(sidebarSrc, /ADMIN_NAVIGATION\.map\(\(group\) =>/);
  assert.doesNotMatch(sidebarSrc, /if \(!item\.permission\) return true/);
  assert.match(sidebarSrc, /data-sidebar-state=\{isCollapsed \? 'collapsed' : 'expanded'\}/);
  assert.match(sidebarSrc, /data-visible-nav-count=\{allVisibleItems\.length\}/);
});

test('src/proxy.ts enforces server-side RBAC on every /admin/* route with fresh DB lookup', () => {
  const proxySrc = read('src/proxy.ts');
  assert.match(proxySrc, /canAccessAdminRoute\(staff, pathname\)/);
  assert.match(proxySrc, /\.select\('role, permissions, is_active, custom_role_id, custom_roles \( id, name, role_key, permissions, is_active \)'\)/);
  assert.match(proxySrc, /\.eq\('is_active', true\)/);
  assert.match(proxySrc, /\/admin\/access-denied/);
  assert.match(proxySrc, /Cache-Control', 'no-store, max-age=0'/);
});

test('AdminShell layout enforces centralized default-deny route guard for all /admin/** pages', () => {
  const layoutSrc = read('src/app/admin/layout.tsx');
  assert.match(layoutSrc, /canAccessRoute\(normalizedPath\)/);
  assert.match(layoutSrc, /ADMIN_EXEMPT_PATHS/);
  assert.match(layoutSrc, /<AccessDenied/);
});

test('PermissionGuard and AccessDenied enforce default-deny and avoid redirect loops', () => {
  const guardSrc = read('src/features/admin/components/PermissionGuard.tsx');
  assert.match(guardSrc, /hasExplicitRequirement/);
  assert.match(guardSrc, /if \(!hasExplicitRequirement\)/);

  const deniedSrc = read('src/features/admin/components/AccessDenied.tsx');
  assert.match(deniedSrc, /firstPermittedRoute/);
  assert.match(deniedSrc, /firstPermittedRoute !== '\/admin\/access-denied'/);
});

test('SettingsSubnav and Dashboard cockpit filter shortcuts by permission', () => {
  const subnavSrc = read('src/features/admin/components/SettingsSubnav.tsx');
  assert.match(subnavSrc, /hasStrictPermission\(staffIdentity, tab\.permission\)/);

  const dashboardSrc = read('src/app/admin/page.tsx');
  assert.match(dashboardSrc, /<PermissionGuard permission="DASHBOARD_VIEW">/);
  assert.match(dashboardSrc, /canCreateProduct && \(/);
  assert.match(dashboardSrc, /canCreatePO && \(/);
  assert.match(dashboardSrc, /canCreateCoupon && \(/);
  assert.match(dashboardSrc, /canViewReports && \(/);
  assert.match(dashboardSrc, /canViewOrders && \(/);
  assert.match(dashboardSrc, /canViewInventory && \(/);
});

test('StaffAuthContext refreshes staff_roles on focus, visibilitychange, and route navigation', () => {
  const ctxSrc = read('src/features/admin/context/StaffAuthContext.tsx');
  assert.match(ctxSrc, /hasStrictPermission\(staffIdentity, permission\)/);
  assert.match(ctxSrc, /addEventListener\('focus'/);
  assert.match(ctxSrc, /addEventListener\('visibilitychange'/);
  assert.match(ctxSrc, /\[pathname\]/);
});

test('invite-staff-member Edge Function supports all 9 roles and prevents non-SuperAdmin escalation', () => {
  const fnSrc = read('supabase/functions/invite-staff-member/index.ts');
  for (const role of [
    'SuperAdmin',
    'ProductManager',
    'InventoryManager',
    'OrderManager',
    'FinanceManager',
    'MarketingManager',
    'ProcurementManager',
    'CustomerSupport',
    'Analyst',
  ]) {
    assert.match(fnSrc, new RegExp(`'${role}'`), `Missing valid role ${role}`);
  }
  assert.match(fnSrc, /role === 'SuperAdmin' && !isSuperAdmin/);
  assert.match(fnSrc, /isSuperAdmin && Array\.isArray\(permissions\)/);
});

test('Every /admin/**/page.tsx route is explicitly mapped in ADMIN_ROUTE_PERMISSIONS', () => {
  const rbacSrc = read('src/lib/rbac/admin-permissions.ts');
  const adminRoot = path.join(repoRoot, 'src/app/admin');
  const discovered = [];

  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name === 'page.tsx') {
        const rel = '/admin' + dir.slice(adminRoot.length).replaceAll('\\', '/');
        discovered.push(rel === '/admin' ? '/admin' : rel);
      }
    }
  }
  walk(adminRoot);

  const exempt = new Set(['/admin/login', '/admin/access-denied']);
  const missing = [];
  for (const route of discovered) {
    if (exempt.has(route)) continue;
    // Convert Next.js [param] to :param
    const pattern = route.replace(/\[([^\]]+)\]/g, ':$1');
    if (!rbacSrc.includes(`pattern: '${pattern}'`)) {
      missing.push(`${route} -> ${pattern}`);
    }
  }

  assert.deepEqual(missing, [], `Unclassified admin routes found: ${missing.join(', ')}`);
});

test('Behavioral RBAC: default-deny, SuperAdmin empty permissions, child-only groups, and direct route checks', async () => {
  const rbac = await import('../../../src/lib/rbac/admin-permissions.ts');

  // Canonical permission count is 59
  assert.equal(rbac.KNOWN_PERMISSIONS.size, 59);

  // Default-deny for null/undefined/inactive/empty/unknown
  assert.equal(rbac.hasStrictPermission(null, 'ORDER_VIEW'), false);
  assert.equal(rbac.hasStrictPermission({ role: 'OrderManager', permissions: ['ORDER_VIEW'], isActive: false }, 'ORDER_VIEW'), false);
  assert.equal(rbac.hasStrictPermission({ role: 'OrderManager', permissions: [], isActive: true }, 'ORDER_VIEW'), false);
  assert.equal(rbac.hasStrictPermission({ role: 'OrderManager', permissions: ['UNKNOWN_PERM'], isActive: true }, 'UNKNOWN_PERM'), false);

  // SuperAdmin bypasses permission checks even with empty permissions array when active, denied when inactive
  const saEmpty = { role: 'SuperAdmin', permissions: [], isActive: true };
  assert.equal(rbac.hasStrictPermission(saEmpty, 'ORDER_VIEW'), true);
  assert.equal(rbac.hasStrictPermission(saEmpty, 'ROLE_MANAGE'), true);
  assert.equal(rbac.hasStrictPermission(saEmpty, 'NOT_A_REAL_PERM'), false);
  assert.equal(rbac.canAccessAdminRoute(saEmpty, '/admin/staff').allowed, true);
  assert.equal(rbac.canAccessAdminRoute(saEmpty, '/admin/unclassified-test').allowed, true);
  assert.equal(rbac.canAccessAdminRoute({ role: 'SuperAdmin', permissions: [], isActive: false }, '/admin/staff').allowed, false);

  // Unclassified route denied to non-SuperAdmin staff
  const ordersOnly = { role: 'OrderManager', permissions: ['ORDER_VIEW'], isActive: true };
  assert.equal(rbac.canAccessAdminRoute(ordersOnly, '/admin/orders').allowed, true);
  assert.equal(rbac.canAccessAdminRoute(ordersOnly, '/admin/orders/abc-123').allowed, true);
  assert.equal(rbac.canAccessAdminRoute(ordersOnly, '/admin/orders/abc-123/ship').allowed, false);
  assert.equal(rbac.canAccessAdminRoute(ordersOnly, '/admin/reports').allowed, false);
  assert.equal(rbac.canAccessAdminRoute(ordersOnly, '/admin/analytics').allowed, false);
  assert.equal(rbac.canAccessAdminRoute(ordersOnly, '/admin/inventory').allowed, false);
  assert.equal(rbac.canAccessAdminRoute(ordersOnly, '/admin/staff').allowed, false);
  assert.equal(rbac.canAccessAdminRoute(ordersOnly, '/admin/unclassified-test').allowed, false);
  assert.equal(rbac.getFirstPermittedAdminRoute(ordersOnly), '/admin/orders');

  // Child-only permissions remain visible even when parent group's broad permission is absent
  const groups = [
    { id: 'catalog', title: 'Catalog', permission: 'PRODUCT_VIEW', items: [
      { title: 'Products', href: '/admin/products', permission: 'PRODUCT_VIEW' },
      { title: 'Categories', href: '/admin/categories', permission: 'CATEGORY_MANAGE' },
      { title: 'Reviews', href: '/admin/reviews', permission: 'REVIEW_VIEW' },
    ]},
    { id: 'administration', title: 'Admin', permission: 'STORE_SETTINGS_VIEW', items: [
      { title: 'Settings', href: '/admin/settings/general', permission: 'STORE_SETTINGS_VIEW' },
      { title: 'Staff', href: '/admin/staff', permission: 'STAFF_VIEW' },
      { title: 'Audit', href: '/admin/audit-logs', permission: 'AUDIT_LOG_VIEW' },
    ]},
  ];
  const reviewOnly = { role: 'CustomerSupport', permissions: ['REVIEW_VIEW'], isActive: true };
  const filteredReview = rbac.filterAdminNavigation(groups, reviewOnly);
  assert.equal(filteredReview.length, 1);
  assert.equal(filteredReview[0].id, 'catalog');
  assert.deepEqual(filteredReview[0].items.map((i) => i.href), ['/admin/reviews']);

  const auditOnly = { role: 'Analyst', permissions: ['AUDIT_LOG_VIEW'], isActive: true };
  const filteredAudit = rbac.filterAdminNavigation(groups, auditOnly);
  assert.equal(filteredAudit.length, 1);
  assert.equal(filteredAudit[0].id, 'administration');
  assert.deepEqual(filteredAudit[0].items.map((i) => i.href), ['/admin/audit-logs']);

  // No-permission staff gets empty navigation and /admin/access-denied (no redirect loop)
  const noPerms = { role: 'Staff', permissions: [], isActive: true };
  assert.deepEqual(rbac.filterAdminNavigation(groups, noPerms), []);
  assert.equal(rbac.getFirstPermittedAdminRoute(noPerms), '/admin/access-denied');
});

test('roles/page.tsx PERMISSION_TAXONOMY displays all 59 canonical permissions', () => {
  const rbacSrc = read('src/lib/rbac/admin-permissions.ts');
  const knownBlock = rbacSrc.match(/KNOWN_PERMISSIONS[\s\S]*?\[([\s\S]*?)\]/)[1];
  const knownPerms = [...knownBlock.matchAll(/'([A-Z_]+)'/g)].map((m) => m[1]);
  const rolesPageSrc = read('src/app/admin/roles/page.tsx');
  const taxPerms = [...rolesPageSrc.matchAll(/\{ name: '([A-Z_]+)'/g)].map((m) => m[1]);
  const missing = knownPerms.filter((p) => !taxPerms.includes(p));
  assert.deepEqual(missing, [], `Missing permissions in roles/page.tsx: ${missing.join(', ')}`);
  assert.doesNotMatch(rolesPageSrc, /of 58 Total/);
});
