import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(process.cwd());
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

describe('Feature 1: Admin-Controlled Storefront Promotion Bar', () => {
  it('defines strict URL and HEX color sanitization helpers with empty defaults', () => {
    const src = read('src/lib/storefront/promo-bar.ts');
    assert.match(src, /startsWith\('\/'\)/);
    assert.match(src, /startsWith\('\/\/'\)/);
    assert.match(src, /parsed\.protocol === 'https:' \|\| parsed\.protocol === 'http:'/);
    assert.match(src, /HEX_COLOR_RE/);
    assert.match(src, /enabled: input\.promoBarEnabled === true/);
  });

  it('AnnouncementBar renders dynamically from BusinessSettings with no hardcoded promo text', () => {
    const src = read('src/components/storefront/layout/AnnouncementBar.tsx');
    assert.match(src, /useBusinessSettings/);
    assert.match(src, /if \(!promoBarEnabled \|\| !message \|\| dismissedSignature === signature\)/);
    assert.match(src, /sanitizePromoBarUrl/);
    assert.doesNotMatch(src, /Free Shipping on Orders ₹1,500 and Above/);
    assert.match(src, /rel="noopener noreferrer"/);
  });

  it('store settings types default promoBarEnabled to false and promoBarMessage to empty string', () => {
    const types = read('src/features/store-settings/types.ts');
    assert.match(types, /promoBarEnabled: false/);
    assert.match(types, /promoBarMessage: ''/);
    const server = read('src/features/store-settings/server.ts');
    assert.match(server, /normalizePromoBarSettings/);
  });

  it('admin general settings exposes promotion bar controls and live preview', () => {
    const page = read('src/app/admin/settings/general/page.tsx');
    assert.match(page, /Storefront Promotion \/ Announcement Bar/);
    assert.match(page, /Live Storefront Preview/);
    assert.match(page, /promoBarEnabled/);
    assert.match(page, /promoBarMessage/);
    assert.match(page, /sanitizePromoBarUrl/);
  });
});

describe('Feature 2: Transparent PNG/SVG Brand Logo Rendering', () => {
  it('Footer logo wrapper has no opaque white background or box border', () => {
    const footer = read('src/components/storefront/layout/Footer.tsx');
    const match = footer.match(/\{logoUrl \? \([\s\S]*?<Image/);
    assert.ok(match, 'Expected logoUrl Image wrapper in Footer.tsx');
    assert.doesNotMatch(match[0], /bg-white/);
    assert.doesNotMatch(match[0], /border-\[#E8E5DF\]/);
  });

  it('Header, AdminSidebar, BrandedLoader, and MaintenanceClientView keep transparent wrappers', () => {
    for (const rel of [
      'src/components/storefront/layout/Header.tsx',
      'src/components/admin/AdminSidebar.tsx',
      'src/components/shared/feedback/BrandedLoader.tsx',
      'src/app/maintenance/MaintenanceClientView.tsx',
    ]) {
      const src = read(rel);
      assert.doesNotMatch(src, /bg-white border border-\[#E8E5DF\] px-1\.5 py-1/);
    }
  });
});

describe('Feature 3: Dynamic Custom Staff Roles & Granular Permissions', () => {
  it('migration defines public.custom_roles with RLS, reserved checks, protected perms check, and ON DELETE RESTRICT FK', () => {
    const sql = read('supabase/migrations/20261224000001_custom_staff_roles.sql');
    assert.match(sql, /CREATE TABLE IF NOT EXISTS public\.custom_roles/);
    assert.match(sql, /ENABLE ROW LEVEL SECURITY/);
    assert.match(sql, /public\.is_super_admin\(auth\.uid\(\)\)/);
    assert.match(sql, /custom_roles_no_protected_perms_chk/);
    assert.match(sql, /'ROLE_MANAGE', 'STAFF_UPDATE_ROLE'/);
    assert.match(sql, /ADD COLUMN IF NOT EXISTS custom_role_id UUID REFERENCES public\.custom_roles\(id\) ON DELETE RESTRICT/);
    assert.match(sql, /cr\.is_active = TRUE/);
    assert.match(sql, /NOTIFY pgrst, 'reload schema'/);
  });

  it('shared RBAC resolver enforces protected permissions and inactive custom role default-deny', () => {
    const rbac = read('src/lib/rbac/admin-permissions.ts');
    assert.match(rbac, /PROTECTED_CUSTOM_ROLE_PERMISSIONS/);
    assert.match(rbac, /export function sanitizeCustomRolePermissions/);
    assert.match(rbac, /export function resolveEffectivePermissions/);
    assert.match(rbac, /if \(!joined \|\| joined\.is_active !== true\)/);
  });

  it('proxy, StaffAuthContext, and invite-staff-member resolve custom_roles live', () => {
    const proxy = read('src/proxy.ts');
    assert.match(proxy, /custom_roles \( id, name, role_key, permissions, is_active \)/);
    assert.match(proxy, /resolveEffectivePermissions/);

    const ctx = read('src/features/admin/context/StaffAuthContext.tsx');
    assert.match(ctx, /custom_roles \( id, name, role_key, permissions, is_active \)/);
    assert.match(ctx, /resolveEffectivePermissions/);

    const fn = read('supabase/functions/invite-staff-member/index.ts');
    assert.match(fn, /customRoleId/);
    assert.match(fn, /PROTECTED_CUSTOM_PERMS/);
    assert.match(fn, /custom_role_id: resolvedCustomRoleId/);
  });

  it('roles and staff admin pages support creating, editing, and assigning custom roles', () => {
    assert.match(read('src/app/admin/roles/page.tsx'), /Create Custom Role/);
    assert.match(read('src/app/admin/staff/page.tsx'), /CUSTOM:/);
    assert.match(read('src/app/admin/staff/new/page.tsx'), /customRoleId:/);
    assert.match(read('src/app/admin/staff/[staffId]/edit/page.tsx'), /customRoleId/);
  });
});
