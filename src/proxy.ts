// ==============================================================================
// ELAVIN FASHION HUB — Next.js 16 Server-Side Proxy
//   1. Refreshes Supabase SSR auth cookies.
//   2. Enforces strict server-side staff RBAC on every /admin/* route
//      (fresh DB lookup of role, permissions, is_active — zero stale caching).
//   3. Enforces global Maintenance Mode across public storefront routes while
//      preserving authorized Admin access, /auth/* callbacks, and static assets.
// ==============================================================================

import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import {
  ADMIN_EXEMPT_PATHS,
  canAccessAdminRoute,
  normalizeAdminPathname,
  resolveEffectivePermissions,
  type StaffAccessIdentity,
  type StaffRoleRowLike,
} from '@/lib/rbac/admin-permissions';

const MAINTENANCE_EXEMPT_PREFIXES = ['/admin', '/auth', '/maintenance'];

function isMaintenanceExemptPath(pathname: string): boolean {
  return MAINTENANCE_EXEMPT_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

async function isMaintenanceModeEnabled(
  supabaseUrl: string,
  supabaseAnonKey: string
): Promise<boolean> {
  try {
    const res = await fetch(
      `${supabaseUrl}/rest/v1/store_settings?select=value&key=eq.general`,
      {
        headers: {
          apikey: supabaseAnonKey,
          Authorization: `Bearer ${supabaseAnonKey}`,
        },
        cache: 'no-store',
      }
    );
    if (!res.ok) return false;
    const rows = (await res.json()) as Array<{ value?: Record<string, unknown> }>;
    return Boolean(rows?.[0]?.value?.maintenanceMode === true);
  } catch {
    return false;
  }
}

export async function proxy(request: NextRequest): Promise<NextResponse> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    return NextResponse.next({ request: { headers: request.headers } });
  }

  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        response = NextResponse.next({
          request: {
            headers: request.headers,
          },
        });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
        if (headers) {
          for (const [key, value] of Object.entries(headers)) {
            response.headers.set(key, value);
          }
        }
      },
    },
  });

  const pathname = normalizeAdminPathname(request.nextUrl.pathname);
  const isAdminRoute = pathname === '/admin' || pathname.startsWith('/admin/');
  const isAdminExempt = isAdminRoute && ADMIN_EXEMPT_PATHS.includes(pathname);
  const needsAdminGuard = isAdminRoute && !isAdminExempt;
  const needsAccountGuard = pathname === '/account' || pathname.startsWith('/account/');
  const checkMaintenance = !isMaintenanceExemptPath(pathname);

  const [maintenanceEnabled, authResult] = await Promise.all([
    checkMaintenance
      ? isMaintenanceModeEnabled(supabaseUrl, supabaseAnonKey)
      : Promise.resolve(false),
    needsAdminGuard || needsAccountGuard || checkMaintenance
      ? supabase.auth.getUser()
      : Promise.resolve({ data: { user: null } }),
  ]);

  const user = authResult.data.user;

  // Helper to fetch fresh staff_roles record once per request (never cached)
  let staffIdentityLoaded = false;
  let staffIdentity: StaffAccessIdentity | null = null;

  async function loadFreshStaffIdentity(): Promise<StaffAccessIdentity | null> {
    if (staffIdentityLoaded) return staffIdentity;
    staffIdentityLoaded = true;
    if (!user) return null;

    const { data: staffRole, error } = await supabase
      .from('staff_roles')
      .select('role, permissions, is_active, custom_role_id, custom_roles ( id, name, role_key, permissions, is_active )')
      .eq('user_id', user.id)
      .eq('is_active', true)
      .maybeSingle();

    if (error || !staffRole || staffRole.is_active !== true) {
      staffIdentity = null;
      return null;
    }

    const resolved = resolveEffectivePermissions(staffRole as StaffRoleRowLike);

    staffIdentity = {
      role: String(staffRole.role || ''),
      permissions: resolved.permissions,
      isActive: true,
    };
    return staffIdentity;
  }

  // Server-side global Maintenance Mode enforcement (instant ON/OFF, no-store)
  if (checkMaintenance && maintenanceEnabled) {
    const staff = await loadFreshStaffIdentity();
    if (!staff) {
      const maintenanceUrl = new URL('/maintenance', request.url);
      const redirect = NextResponse.redirect(maintenanceUrl, 307);
      redirect.headers.set('Cache-Control', 'no-store, max-age=0');
      return redirect;
    }
  }

  // Server-side strict RBAC guard for ALL /admin/* routes (except exempt login/access-denied)
  if (needsAdminGuard) {
    if (!user) {
      const loginUrl = new URL('/admin/login', request.url);
      const redirect = NextResponse.redirect(loginUrl, 307);
      redirect.headers.set('Cache-Control', 'no-store, max-age=0');
      return redirect;
    }

    const staff = await loadFreshStaffIdentity();
    if (!staff) {
      const loginUrl = new URL('/admin/login', request.url);
      loginUrl.searchParams.set('error', 'unauthorized');
      const redirect = NextResponse.redirect(loginUrl, 307);
      redirect.headers.set('Cache-Control', 'no-store, max-age=0');
      return redirect;
    }

    const decision = canAccessAdminRoute(staff, pathname);
    if (!decision.allowed) {
      const deniedUrl = new URL('/admin/access-denied', request.url);
      deniedUrl.searchParams.set('from', pathname);
      if (decision.requiredPermissions.length > 0) {
        deniedUrl.searchParams.set('required', decision.requiredPermissions.join(','));
      }
      const redirect = NextResponse.redirect(deniedUrl, 307);
      redirect.headers.set('Cache-Control', 'no-store, max-age=0');
      return redirect;
    }

    response.headers.set('Cache-Control', 'private, no-store, max-age=0');
  }

  // Server-side guard for /account/*
  if (needsAccountGuard && !user) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('returnUrl', `${pathname}${request.nextUrl.search}`);
    return NextResponse.redirect(loginUrl);
  }

  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon\\.ico|icon\\.png|icon\\.svg|apple-icon\\.png|.*\\.(?:svg|png|jpg|jpeg|webp|gif|ico|woff2?|css|js)$).*)',
  ],
};
