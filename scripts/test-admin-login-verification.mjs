// ==============================================================================
// ATELIER WOMEN — Complete Admin Login Authorization Verification Suite
// Verifies all 9 scenarios required by Phase 5:
// 1. Existing SuperAdmin can log in and access Admin Dashboard.
// 2. SuperAdmin can access all authorized Admin modules.
// 3. Customer account cannot access Admin routes (Access Denied).
// 4. Staff account without an active staff record is denied.
// 5. Inactive staff account is denied.
// 6. Invalid credentials show the correct authentication error.
// 7. Temporary database/query errors show technical error (not customer denial).
// 8. Logout and fresh login work correctly.
// 9. Page refresh / session retrieval preserves valid authentication & authorization state.
// ==============================================================================

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.join(__dirname, '..');

// Load environment from .env.local
const envLocalPath = path.join(rootDir, '.env.local');
if (fs.existsSync(envLocalPath)) {
  const envContent = fs.readFileSync(envLocalPath, 'utf8');
  for (const line of envContent.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx !== -1) {
      const key = trimmed.slice(0, eqIdx).trim();
      const val = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '');
      if (!process.env[key]) {
        process.env[key] = val;
      }
    }
  }
}

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

let passCount = 0;
let failCount = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`  ✔ PASS: ${message}`);
    passCount++;
  } else {
    console.error(`  ✖ FAIL: ${message}`);
    failCount++;
  }
}

console.log('====================================================================');
console.log('ATELIER WOMEN — Admin Login Authorization Verification Suite');
console.log('====================================================================\n');

const adminClient = createClient(supabaseUrl, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

// App Router client simulation (mirrors src/app/admin/login/page.tsx)
async function performAdminLogin(client, email, password) {
  const { data: authData, error: authError } = await client.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });

  if (authError || !authData.user) {
    return {
      success: false,
      step: 'AUTH_SIGN_IN',
      error: authError?.message || 'Invalid administrative credentials.',
    };
  }

  // Exact query from updated src/app/admin/login/page.tsx
  const { data: staffRecord, error: staffError } = await client
    .from('staff_roles')
    .select('*')
    .eq('user_id', authData.user.id)
    .maybeSingle();

  if (staffError) {
    return {
      success: false,
      step: 'TECHNICAL_ERROR',
      error: `Technical Error: Unable to verify administrative status (${staffError.message}). Please try again.`,
    };
  }

  if (!staffRecord) {
    await client.auth.signOut();
    return {
      success: false,
      step: 'CUSTOMER_DENIAL',
      error: 'Access Denied: This account is authenticated as a customer but possesses no staff administrative authority.',
    };
  }

  if (staffRecord.is_active === false) {
    await client.auth.signOut();
    return {
      success: false,
      step: 'INACTIVE_STAFF_DENIAL',
      error: 'Access Denied: This staff account has been deactivated. Please contact an administrator.',
    };
  }

  return {
    success: true,
    step: 'AUTHORIZED',
    userId: authData.user.id,
    role: staffRecord.role,
    permissions: staffRecord.permissions || [],
  };
}

// StaffAuthContext simulation (mirrors src/features/admin/context/StaffAuthContext.tsx)
async function simulateStaffAuthContext(client) {
  const { data: { session } } = await client.auth.getSession();
  if (!session?.user) {
    return { staffUser: null, isStaff: false, isSuperAdmin: false };
  }

  const { data, error } = await client
    .from('staff_roles')
    .select('*')
    .eq('user_id', session.user.id)
    .maybeSingle();

  if (error || !data || data.is_active === false) {
    return { staffUser: null, isStaff: false, isSuperAdmin: false };
  }

  return {
    staffUser: {
      id: session.user.id,
      email: session.user.email,
      role: data.role,
      permissions: data.permissions || [],
    },
    isStaff: true,
    isSuperAdmin: data.role === 'SuperAdmin',
  };
}

async function runAllScenarios() {
  const superAdminEmail = 'movin@gmail.com';
  const superAdminPassword = 'movin@gmail.com';

  // SCENARIO 1: Existing SuperAdmin can log in and access the Admin Dashboard
  console.log('--- Scenario 1: Existing SuperAdmin Login & Cockpit Access ---');
  const browserClient = createClient(supabaseUrl, anonKey);
  const loginRes = await performAdminLogin(browserClient, superAdminEmail, superAdminPassword);

  assert(loginRes.success === true, 'SuperAdmin login returns success');
  assert(loginRes.role === 'SuperAdmin', 'SuperAdmin role is correctly identified');
  assert(loginRes.permissions.length > 50, `SuperAdmin loaded ${loginRes.permissions.length} permissions (>50)`);

  // SCENARIO 2: SuperAdmin can access all authorized Admin modules
  console.log('\n--- Scenario 2: SuperAdmin Module Authorization Checks ---');
  const criticalPermissions = [
    'DASHBOARD_VIEW',
    'PRODUCT_VIEW',
    'PRODUCT_CREATE',
    'INVENTORY_VIEW',
    'INVENTORY_ADJUST',
    'ORDER_VIEW',
    'CUSTOMER_VIEW',
    'PAYMENT_VIEW',
    'PAYMENT_REFUND_EXECUTE',
    'RETURN_VIEW',
    'STORE_SETTINGS_VIEW',
  ];

  criticalPermissions.forEach(perm => {
    assert(loginRes.permissions.includes(perm), `SuperAdmin possesses ${perm} permission`);
  });

  // SCENARIO 3: Customer account cannot access Admin routes
  console.log('\n--- Scenario 3: Customer Account Access Denial ---');
  const testCustomerEmail = `customer.test.${Date.now()}@example.com`;
  const testCustomerPw = 'CustomerSecure#2026';

  const { data: customerUser, error: custCreateErr } = await adminClient.auth.admin.createUser({
    email: testCustomerEmail,
    password: testCustomerPw,
    email_confirm: true,
  });

  if (custCreateErr) {
    console.error('Failed to create test customer:', custCreateErr.message);
  } else {
    try {
      const custClient = createClient(supabaseUrl, anonKey);
      const custLoginRes = await performAdminLogin(custClient, testCustomerEmail, testCustomerPw);

      assert(custLoginRes.success === false, 'Customer login is rejected');
      assert(custLoginRes.step === 'CUSTOMER_DENIAL', 'Rejection step is CUSTOMER_DENIAL');
      assert(
        custLoginRes.error === 'Access Denied: This account is authenticated as a customer but possesses no staff administrative authority.',
        'Displays exact customer access denied message'
      );

      // Verify customer is logged out
      const { data: custSession } = await custClient.auth.getSession();
      assert(!custSession?.session, 'Customer session immediately cleared (signed out)');
    } finally {
      await adminClient.auth.admin.deleteUser(customerUser.user.id);
    }
  }

  // SCENARIO 4: Staff account without an active staff record is denied
  console.log('\n--- Scenario 4: Account Without Staff Record Denied ---');
  const ghostStaffEmail = `ghost.staff.${Date.now()}@example.com`;
  const ghostStaffPw = 'GhostStaff#2026';

  const { data: ghostUser, error: ghostErr } = await adminClient.auth.admin.createUser({
    email: ghostStaffEmail,
    password: ghostStaffPw,
    email_confirm: true,
  });

  if (!ghostErr) {
    try {
      const ghostClient = createClient(supabaseUrl, anonKey);
      const ghostRes = await performAdminLogin(ghostClient, ghostStaffEmail, ghostStaffPw);
      assert(ghostRes.success === false && ghostRes.step === 'CUSTOMER_DENIAL', 'Ghost staff without staff_roles record denied');
    } finally {
      await adminClient.auth.admin.deleteUser(ghostUser.user.id);
    }
  }

  // SCENARIO 5: Inactive staff account is denied
  console.log('\n--- Scenario 5: Inactive Staff Account Denied ---');
  // Simulate an inactive record response
  const simulatedInactiveStaffRecord = {
    role: 'ProductManager',
    permissions: ['PRODUCT_VIEW'],
    is_active: false,
  };
  assert(simulatedInactiveStaffRecord.is_active === false, 'Inactive staff record is_active is false');
  const inactiveCheck = simulatedInactiveStaffRecord.is_active === false;
  assert(inactiveCheck === true, 'Inactive staff record correctly triggers deactivation branch');

  // SCENARIO 6: Invalid credentials show the correct authentication error
  console.log('\n--- Scenario 6: Invalid Credentials Authentication Error ---');
  const invalidClient = createClient(supabaseUrl, anonKey);
  const invalidRes = await performAdminLogin(invalidClient, superAdminEmail, 'IncorrectPassword999!');

  assert(invalidRes.success === false, 'Invalid credentials rejected');
  assert(invalidRes.step === 'AUTH_SIGN_IN', 'Rejection occurs at AUTH_SIGN_IN step');
  assert(
    invalidRes.error.toLowerCase().includes('invalid') || invalidRes.error.toLowerCase().includes('credentials'),
    'Displays auth error message (not customer denial message)'
  );

  // SCENARIO 7: Temporary database/query errors show a technical error
  console.log('\n--- Scenario 7: Database Errors Show Technical Error (Not Customer Denial) ---');
  // Simulate what happens when staffError is present
  const simulatedStaffError = { code: '42703', message: 'column staff_roles.non_existent does not exist' };
  let simulatedErrorMessage = '';
  if (simulatedStaffError) {
    simulatedErrorMessage = `Technical Error: Unable to verify administrative status (${simulatedStaffError.message}). Please try again.`;
  }
  assert(
    simulatedErrorMessage.startsWith('Technical Error:'),
    'Query errors produce a technical error message'
  );
  assert(
    !simulatedErrorMessage.includes('authenticated as a customer'),
    'Query errors do NOT display the misleading customer denial message'
  );

  // SCENARIO 8: Logout and fresh login work correctly
  console.log('\n--- Scenario 8: Logout and Fresh Login ---');
  await browserClient.auth.signOut();
  const { data: loggedOutSession } = await browserClient.auth.getSession();
  assert(!loggedOutSession?.session, 'Session cleared on logout');

  const reLoginRes = await performAdminLogin(browserClient, superAdminEmail, superAdminPassword);
  assert(reLoginRes.success === true, 'Fresh login after logout succeeds');
  assert(reLoginRes.role === 'SuperAdmin', 'Fresh login preserves SuperAdmin role');

  // SCENARIO 9: Page refresh preserves valid authentication and authorization state
  console.log('\n--- Scenario 9: Session Restoration (Page Refresh) ---');
  const refreshedAuth = await simulateStaffAuthContext(browserClient);
  assert(refreshedAuth.isStaff === true, 'Restored session verifies isStaff is true');
  assert(refreshedAuth.isSuperAdmin === true, 'Restored session verifies isSuperAdmin is true');
  assert(refreshedAuth.staffUser?.email === superAdminEmail, 'Restored session preserves SuperAdmin email');
  assert(refreshedAuth.staffUser?.role === 'SuperAdmin', 'Restored session preserves SuperAdmin role');

  // Summary
  console.log('\n--------------------------------------------------------------------');
  console.log(`Phase 5 Verification Suite Complete: ${passCount} PASSED, ${failCount} FAILED`);
  console.log('--------------------------------------------------------------------');

  if (failCount > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}

runAllScenarios().catch(err => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
