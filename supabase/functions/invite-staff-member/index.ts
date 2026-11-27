// ==============================================================================
// ELAVIN FASHION HUB — Supabase Edge Function: invite-staff-member
// Privileged Staff Onboarding & RBAC Assignment (Resolves AUT-01)
// ==============================================================================

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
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
};

Deno.serve(async (req: Request) => {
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
    const { email, displayName, role, permissions, password } = body;

    if (!email || typeof email !== 'string' || !email.includes('@')) {
      return new Response(
        JSON.stringify({ error: 'Valid email address is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const validRoles = [
      'SuperAdmin', 'ProductManager', 'InventoryManager', 'OrderManager',
      'FinanceManager', 'MarketingManager', 'CustomerSupport'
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

    const assignedPermissions = Array.isArray(permissions) && permissions.length > 0
      ? permissions
      : (DEFAULT_ROLE_PERMISSIONS[role] || []);

    const cleanEmail = email.trim().toLowerCase();

    // Check if user already exists
    const { data: existingUsers } = await supabaseAdmin.auth.admin.listUsers();
    let targetUser = existingUsers?.users?.find((u) => u.email?.toLowerCase() === cleanEmail);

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
        role,
        permissions: assignedPermissions,
        is_active: true,
        updated_at: new Date().toISOString(),
      }, { onConflict: 'user_id,role' })
      .select('id, user_id, role, permissions, is_active')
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
        assignedRole: role,
        permissionsCount: assignedPermissions.length,
      },
      created_at: new Date().toISOString(),
    }]);

    return new Response(
      JSON.stringify({
        success: true,
        message: `Staff member ${cleanEmail} successfully provisioned as ${role}`,
        staffId: staffRecord.id,
        userId: targetUser.id,
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Internal server error';
    return new Response(
      JSON.stringify({ error: message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
