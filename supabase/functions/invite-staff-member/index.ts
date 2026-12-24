// ==============================================================================
// ELAVIN FASHION HUB — Supabase Edge Function: invite-staff-member
// Privileged Staff Onboarding & RBAC Assignment (Resolves AUT-01)
// ==============================================================================

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { buildCorsHeaders } from '../_shared/cors.ts';

export const corsHeaders = {
  'Access-Control-Allow-Origin': 'https://elavinfashionhub.elavintechsolution.in',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Vary': 'Origin',
};

const DEFAULT_ROLE_PERMISSIONS: Record<string, string[]> = {
  SuperAdmin: [
    'DASHBOARD_VIEW', 'PRODUCT_VIEW', 'PRODUCT_CREATE', 'PRODUCT_UPDATE', 'PRODUCT_DELETE',
    'PRODUCT_PUBLISH', 'CATEGORY_MANAGE', 'COLLECTION_MANAGE', 'INVENTORY_VIEW',
    'INVENTORY_ADJUST', 'INVENTORY_RECONCILE', 'WAREHOUSE_MANAGE', 'PROCUREMENT_VIEW',
    'PROCUREMENT_CREATE', 'PROCUREMENT_APPROVE', 'PROCUREMENT_RECEIVE', 'SUPPLIER_PAYMENT_RECORD',
    'ORDER_VIEW', 'ORDER_UPDATE_STATUS', 'ORDER_CANCEL', 'ORDER_DISPATCH', 'CUSTOMER_VIEW',
    'CUSTOMER_NOTE_CREATE', 'CUSTOMER_EDIT', 'PAYMENT_VIEW', 'PAYMENT_RECONCILE',
    'PAYMENT_REFUND_EXECUTE', 'RETURN_VIEW', 'RETURN_REVIEW', 'RETURN_APPROVE',
    'RETURN_QC_INSPECT', 'EXCHANGE_MANAGE', 'COUPON_VIEW', 'COUPON_CREATE',
    'COUPON_UPDATE', 'COUPON_DELETE', 'MARKETING_MANAGE', 'REVIEW_VIEW',
    'REVIEW_MODERATE', 'REVIEW_REPLY', 'CMS_VIEW', 'CMS_EDIT', 'CMS_PUBLISH',
    'SHIPPING_VIEW', 'SHIPPING_AWB_RECORD', 'MANIFEST_GENERATE', 'REPORT_VIEW',
    'REPORT_EXPORT', 'FINANCE_REPORT_VIEW', 'GST_EXPORT', 'PNL_VIEW', 'STAFF_VIEW',
    'STAFF_MANAGE', 'STAFF_INVITE', 'STAFF_UPDATE_ROLE', 'ROLE_MANAGE',
    'STORE_SETTINGS_VIEW', 'STORE_SETTINGS_EDIT', 'AUDIT_LOG_VIEW'
  ],
  ProductManager: [
    'DASHBOARD_VIEW', 'PRODUCT_VIEW', 'PRODUCT_CREATE', 'PRODUCT_UPDATE', 'PRODUCT_DELETE',
    'PRODUCT_PUBLISH', 'CATEGORY_MANAGE', 'COLLECTION_MANAGE', 'INVENTORY_VIEW', 'CMS_VIEW', 'REPORT_VIEW'
  ],
  InventoryManager: [
    'DASHBOARD_VIEW', 'PRODUCT_VIEW', 'INVENTORY_VIEW', 'INVENTORY_ADJUST',
    'INVENTORY_RECONCILE', 'WAREHOUSE_MANAGE', 'PROCUREMENT_VIEW', 'PROCUREMENT_RECEIVE',
    'ORDER_VIEW', 'REPORT_VIEW'
  ],
  OrderManager: [
    'DASHBOARD_VIEW', 'ORDER_VIEW', 'ORDER_UPDATE_STATUS', 'ORDER_CANCEL',
    'ORDER_DISPATCH', 'SHIPPING_VIEW', 'SHIPPING_AWB_RECORD', 'MANIFEST_GENERATE',
    'CUSTOMER_VIEW', 'RETURN_VIEW', 'RETURN_REVIEW'
  ],
  FinanceManager: [
    'DASHBOARD_VIEW', 'PAYMENT_VIEW', 'PAYMENT_RECONCILE', 'PAYMENT_REFUND_EXECUTE',
    'SUPPLIER_PAYMENT_RECORD', 'REPORT_VIEW', 'REPORT_EXPORT', 'FINANCE_REPORT_VIEW',
    'GST_EXPORT', 'PNL_VIEW'
  ],
  MarketingManager: [
    'DASHBOARD_VIEW', 'COUPON_VIEW', 'COUPON_CREATE', 'COUPON_UPDATE', 'COUPON_DELETE',
    'MARKETING_MANAGE', 'CMS_VIEW', 'CMS_EDIT', 'CMS_PUBLISH', 'REPORT_VIEW'
  ],
  CustomerSupport: [
    'DASHBOARD_VIEW', 'ORDER_VIEW', 'CUSTOMER_VIEW', 'CUSTOMER_NOTE_CREATE',
    'RETURN_VIEW', 'RETURN_REVIEW', 'EXCHANGE_MANAGE', 'REVIEW_VIEW', 'REVIEW_REPLY'
  ],
  ProcurementManager: [
    'DASHBOARD_VIEW', 'PROCUREMENT_VIEW', 'PROCUREMENT_CREATE', 'PROCUREMENT_APPROVE',
    'PROCUREMENT_RECEIVE', 'SUPPLIER_PAYMENT_RECORD', 'INVENTORY_VIEW', 'REPORT_VIEW'
  ],
  Analyst: [
    'DASHBOARD_VIEW', 'REPORT_VIEW', 'REPORT_EXPORT', 'PRODUCT_VIEW',
    'INVENTORY_VIEW', 'ORDER_VIEW', 'CUSTOMER_VIEW'
  ],
};

Deno.serve(async (req: Request) => {
  const corsHeaders = buildCorsHeaders(req);
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') || '';
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';

    if (!supabaseUrl || !serviceRoleKey) {
      return new Response(
        JSON.stringify({ error: 'Server misconfiguration: missing Supabase credentials' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'Missing Authorization header' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Authenticate the caller
    const supabaseClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user }, error: authError } = await supabaseClient.auth.getUser();

    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized: invalid or expired session' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Verify caller is active staff with STAFF_INVITE or SuperAdmin
    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey);
    const { data: callerRole, error: roleError } = await supabaseAdmin
      .from('staff_roles')
      .select('role, permissions, is_active')
      .eq('user_id', user.id)
      .eq('is_active', true)
      .single();

    if (roleError || !callerRole) {
      return new Response(
        JSON.stringify({ error: 'Forbidden: caller is not active staff' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const isSuperAdmin = callerRole.role === 'SuperAdmin';
    const hasInvitePerm = Array.isArray(callerRole.permissions) && callerRole.permissions.includes('STAFF_INVITE');

    if (!isSuperAdmin && !hasInvitePerm) {
      return new Response(
        JSON.stringify({ error: 'Forbidden: caller lacks STAFF_INVITE permission' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Parse payload
    const body = await req.json();
    const { email, displayName, role, permissions, password, customRoleId } = body;

    if (!email || typeof email !== 'string' || !email.includes('@')) {
      return new Response(
        JSON.stringify({ error: 'Valid email address is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const PROTECTED_CUSTOM_PERMS = new Set(['ROLE_MANAGE', 'STAFF_UPDATE_ROLE']);
    const knownPermissions = new Set(DEFAULT_ROLE_PERMISSIONS.SuperAdmin || []);
    let resolvedRole = role as string;
    let resolvedCustomRoleId: string | null = null;
    let resolvedCustomRoleName: string | null = null;
    let assignedPermissions: string[] = [];

    if (typeof customRoleId === 'string' && customRoleId.trim().length > 0) {
      if (!isSuperAdmin) {
        return new Response(
          JSON.stringify({ error: 'Only a SuperAdmin can assign a custom role.' }),
          { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const cleanCustomRoleId = customRoleId.trim();
      const { data: customRoleRow, error: customRoleError } = await supabaseAdmin
        .from('custom_roles')
        .select('id, name, role_key, permissions, is_active')
        .eq('id', cleanCustomRoleId)
        .maybeSingle();

      if (customRoleError || !customRoleRow || customRoleRow.is_active !== true) {
        return new Response(
          JSON.stringify({ error: 'Selected custom role does not exist or is inactive.' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      resolvedRole = 'Staff';
      resolvedCustomRoleId = customRoleRow.id;
      resolvedCustomRoleName = customRoleRow.name;
      assignedPermissions = Array.isArray(customRoleRow.permissions)
        ? customRoleRow.permissions.filter(
            (p: unknown): p is string =>
              typeof p === 'string' && knownPermissions.has(p) && !PROTECTED_CUSTOM_PERMS.has(p)
          )
        : [];
    } else {
      const validRoles = [
        'SuperAdmin', 'ProductManager', 'InventoryManager', 'OrderManager',
        'FinanceManager', 'MarketingManager', 'ProcurementManager', 'CustomerSupport', 'Analyst'
      ];

      if (!role || !validRoles.includes(role)) {
        return new Response(
          JSON.stringify({ error: `Invalid role. Must be one of: ${validRoles.join(', ')}` }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // Only SuperAdmin can invite other SuperAdmins
      if (role === 'SuperAdmin' && !isSuperAdmin) {
        return new Response(
          JSON.stringify({ error: 'Only a SuperAdmin can invite or assign the SuperAdmin role' }),
          { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // Prevent privilege escalation: only SuperAdmin may assign custom permissions.
      // Non-SuperAdmin callers with STAFF_INVITE can only assign the default role permission set.
      assignedPermissions =
        isSuperAdmin && Array.isArray(permissions) && permissions.length > 0
          ? permissions.filter((p): p is string => typeof p === 'string' && knownPermissions.has(p))
          : (DEFAULT_ROLE_PERMISSIONS[role] || []);

      if (isSuperAdmin && Array.isArray(permissions) && permissions.length > 0 && assignedPermissions.length === 0) {
        return new Response(
          JSON.stringify({ error: 'No valid permissions were supplied.' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    }

    if (password !== undefined && password !== null && password !== '') {
      if (typeof password !== 'string' || password.length < 12) {
        return new Response(
          JSON.stringify({ error: 'Staff password must be at least 12 characters long.' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    }

    const cleanEmail = email.trim().toLowerCase();

    // Check if user already exists (paginated to avoid missing users beyond first page)
    let targetUser: { id: string; email?: string } | undefined;
    let page = 1;
    const perPage = 100;
    while (!targetUser && page <= 20) {
      const { data: userPage, error: listError } = await supabaseAdmin.auth.admin.listUsers({
        page,
        perPage,
      });
      if (listError || !userPage?.users?.length) break;
      targetUser = userPage.users.find((u) => u.email?.toLowerCase() === cleanEmail);
      if (userPage.users.length < perPage) break;
      page += 1;
    }

    // Protect existing SuperAdmin accounts from modification by non-SuperAdmin callers
    if (targetUser && !isSuperAdmin) {
      const { data: existingTargetRole } = await supabaseAdmin
        .from('staff_roles')
        .select('role')
        .eq('user_id', targetUser.id)
        .eq('role', 'SuperAdmin')
        .maybeSingle();

      if (existingTargetRole) {
        return new Response(
          JSON.stringify({ error: 'Forbidden: only a SuperAdmin can modify a SuperAdmin account.' }),
          { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    }

    if (!targetUser) {
      // Create user with provided password or invite
      if (password) {
        const { data: newUser, error: createError } = await supabaseAdmin.auth.admin.createUser({
          email: cleanEmail,
          password: password,
          email_confirm: true,
          user_metadata: { displayName: displayName || 'Staff Member', role },
        });

        if (createError) {
          return new Response(
            JSON.stringify({ error: `Failed to create auth user: ${createError.message}` }),
            { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }
        targetUser = newUser.user;
      } else {
        const { data: inviteData, error: inviteError } = await supabaseAdmin.auth.admin.inviteUserByEmail(cleanEmail, {
          data: { displayName: displayName || 'Staff Member', role },
        });

        if (inviteError) {
          return new Response(
            JSON.stringify({ error: `Failed to send invitation email: ${inviteError.message}` }),
            { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }
        targetUser = inviteData.user;
      }
    }

    // Upsert customer profile
    await supabaseAdmin.from('profiles').upsert({
      id: targetUser.id,
      display_name: displayName || 'Staff Member',
      email: cleanEmail,
      account_status: 'ACTIVE',
      updated_at: new Date().toISOString(),
    }, { onConflict: 'id' });

    // Upsert staff_roles record
    const { data: staffRecord, error: staffError } = await supabaseAdmin
      .from('staff_roles')
      .upsert({
        user_id: targetUser.id,
        role: resolvedRole,
        custom_role_id: resolvedCustomRoleId,
        permissions: assignedPermissions,
        is_active: true,
        updated_at: new Date().toISOString(),
      }, { onConflict: 'user_id,role' })
      .select('id, user_id, role, custom_role_id, permissions, is_active')
      .single();

    if (staffError) {
      return new Response(
        JSON.stringify({ error: `Failed to assign staff role: ${staffError.message}` }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Write audit log
    await supabaseAdmin.from('audit_logs').insert([{
      actor_id: user.id,
      actor_role: callerRole.role,
      action: 'STAFF_MEMBER_INVITED',
      entity_type: 'staff_roles',
      entity_id: staffRecord.id,
      metadata: {
        invitedEmail: cleanEmail,
        assignedRole: resolvedRole,
        customRoleId: resolvedCustomRoleId,
        customRoleName: resolvedCustomRoleName,
        permissionsCount: assignedPermissions.length,
      },
      created_at: new Date().toISOString(),
    }]);

    return new Response(
      JSON.stringify({
        success: true,
        message: `Staff member ${cleanEmail} successfully provisioned as ${resolvedCustomRoleName || resolvedRole}`,
        staffId: staffRecord.id,
        userId: targetUser.id,
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err: unknown) {
    console.error('[invite-staff-member] Unhandled error:', err);
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
