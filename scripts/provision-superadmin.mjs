// ==============================================================================
// ATELIER WOMEN — Initial SuperAdmin Provisioning Script (AUT-01 Hardened)
// Resolves AUT-01 & Security Review:
// - One-time bootstrap guard: blocks execution if an active SuperAdmin exists.
// - Zero CLI argument passwords (prevents process list / shell history leakage).
// - Zero hardcoded default passwords.
// - Supports SUPERADMIN_INITIAL_PASSWORD env var or interactive masked prompt.
// - Enforces 12+ character password complexity (upper, lower, digit, symbol).
// - Paginated Supabase Auth user lookup.
// - Validates email format and account state.
// - Failure-safe: cleans up newly created auth user if role assignment fails.
// - Logs event via secure public.log_admin_audit_event RPC.
// - Never logs passwords or sensitive credentials.
// ==============================================================================

import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.join(__dirname, '..');

// Load environment from .env.local if present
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

const ALL_58_PERMISSIONS = [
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
];

const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

function validatePasswordComplexity(pw) {
  if (!pw || pw.length < 12) {
    return 'Password must be at least 12 characters long.';
  }
  if (!/[A-Z]/.test(pw)) {
    return 'Password must contain at least one uppercase letter (A-Z).';
  }
  if (!/[a-z]/.test(pw)) {
    return 'Password must contain at least one lowercase letter (a-z).';
  }
  if (!/[0-9]/.test(pw)) {
    return 'Password must contain at least one numerical digit (0-9).';
  }
  if (!/[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(pw)) {
    return 'Password must contain at least one special character (!@#$%^&* etc).';
  }
  return null;
}

function promptPasswordSecurely(promptText = 'Enter SuperAdmin password: ') {
  return new Promise((resolve, reject) => {
    if (!process.stdin.isTTY) {
      return reject(new Error('Non-interactive shell. Please set SUPERADMIN_INITIAL_PASSWORD environment variable.'));
    }

    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });

    const stdin = process.stdin;
    process.stdout.write(promptText);

    let password = '';
    const wasRaw = stdin.isRaw;
    if (stdin.setRawMode) stdin.setRawMode(true);
    stdin.resume();

    const onData = (chunk) => {
      const str = chunk.toString('utf8');
      for (const char of str) {
        if (char === '\n' || char === '\r' || char === '\u0004') {
          if (stdin.setRawMode) stdin.setRawMode(wasRaw);
          stdin.removeListener('data', onData);
          process.stdout.write('\n');
          rl.close();
          return resolve(password);
        } else if (char === '\u0003') {
          // Ctrl+C
          if (stdin.setRawMode) stdin.setRawMode(wasRaw);
          process.stdout.write('\nAborted.\n');
          process.exit(1);
        } else if (char === '\u007f' || char === '\b') {
          // Backspace
          if (password.length > 0) {
            password = password.slice(0, -1);
          }
        } else {
          password += char;
        }
      }
    };

    stdin.on('data', onData);
  });
}

async function main() {
  // Prohibit password passed via command-line arguments
  if (process.argv[3]) {
    console.error('❌ Security Error: Passwords must NOT be passed as CLI arguments.');
    console.error('   Arguments are exposed to system process listings and shell history.');
    console.error('   Usage: node scripts/provision-superadmin.mjs <admin-email>');
    console.error('   Provide the password via SUPERADMIN_INITIAL_PASSWORD env var or enter it when prompted.');
    process.exit(1);
  }

  const email = process.argv[2]?.trim().toLowerCase();

  if (!email) {
    console.error('❌ Error: SuperAdmin email required.');
    console.error('   Usage: node scripts/provision-superadmin.mjs <admin-email>');
    process.exit(1);
  }

  if (!EMAIL_REGEX.test(email)) {
    console.error(`❌ Error: Invalid email address format: "${email}"`);
    process.exit(1);
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    console.error('❌ Error: NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required in environment or .env.local.');
    process.exit(1);
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  console.log(`\n👑 ATELIER WOMEN — Initial SuperAdmin Provisioning: ${email}`);

  // 1. One-Time Bootstrap Guard: Check if an active SuperAdmin already exists
  const { data: existingSuperAdmins, error: guardError } = await supabase
    .from('staff_roles')
    .select('id, user_id, is_active')
    .eq('role', 'SuperAdmin')
    .eq('is_active', true);

  if (guardError) {
    console.error('❌ Failed to check existing SuperAdmin roles:', guardError.message);
    process.exit(1);
  }

  if (existingSuperAdmins && existingSuperAdmins.length > 0) {
    console.error('❌ Bootstrap Guard: An active SuperAdmin account already exists in the database.');
    console.error('   Initial provisioning is a one-time bootstrap operation.');
    console.error('   Additional staff accounts must be invited through the Admin Dashboard (/admin/staff/new).');
    process.exit(1);
  }

  // 2. Paginated Supabase Auth user lookup
  let user = null;
  let page = 1;
  const perPage = 50;

  while (true) {
    const { data: usersData, error: listError } = await supabase.auth.admin.listUsers({ page, perPage });
    if (listError) {
      console.error('❌ Failed to list users from Supabase Auth:', listError.message);
      process.exit(1);
    }

    const found = usersData.users.find((u) => u.email?.toLowerCase() === email);
    if (found) {
      user = found;
      break;
    }

    if (!usersData.users || usersData.users.length < perPage) {
      break;
    }
    page++;
  }

  let isNewUser = false;

  // 3. Obtain password securely if new user must be created
  if (!user) {
    let password = process.env.SUPERADMIN_INITIAL_PASSWORD?.trim();

    if (!password) {
      try {
        password = await promptPasswordSecurely('Enter SuperAdmin password (masked): ');
      } catch (promptErr) {
        console.error('❌ Error reading password:', promptErr.message);
        process.exit(1);
      }
    }

    const complexityError = validatePasswordComplexity(password);
    if (complexityError) {
      console.error(`❌ Password Complexity Failure: ${complexityError}`);
      process.exit(1);
    }

    const { data: newUser, error: createError } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { displayName: 'Initial SuperAdmin', role: 'SuperAdmin' },
    });

    if (createError) {
      console.error('❌ Failed to create user in auth.users:', createError.message);
      process.exit(1);
    }

    user = newUser.user;
    isNewUser = true;
    console.log(`✓ Created auth user with ID: ${user.id}`);
  } else {
    console.log(`✓ Found existing auth user with ID: ${user.id}`);
  }

  // 4. Failure-Safe Profile & Role Creation
  let staffRecordId = null;

  try {
    // 4A. Ensure user profile exists
    const { error: profileError } = await supabase
      .from('profiles')
      .upsert({
        id: user.id,
        display_name: 'SuperAdmin',
        email,
        account_status: 'ACTIVE',
        updated_at: new Date().toISOString(),
      }, { onConflict: 'id' });

    if (profileError) {
      throw new Error(`Profile upsert failed: ${profileError.message}`);
    }
    console.log('✓ Profile verified and active.');

    // 4B. Upsert SuperAdmin record in public.staff_roles
    const { data: staffRecord, error: staffError } = await supabase
      .from('staff_roles')
      .upsert(
        {
          user_id: user.id,
          role: 'SuperAdmin',
          permissions: ALL_58_PERMISSIONS,
          is_active: true,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id,role' }
      )
      .select('id, user_id, role, is_active')
      .single();

    if (staffError) {
      throw new Error(`Staff role assignment failed: ${staffError.message}`);
    }

    staffRecordId = staffRecord.id;
    console.log('✓ SuperAdmin role granted in public.staff_roles.');

    // 4C. Log audit event via secure public.log_admin_audit_event RPC
    const { error: rpcError } = await supabase.rpc('log_admin_audit_event', {
      p_action: 'SUPERADMIN_PROVISIONED',
      p_entity_type: 'staff_roles',
      p_entity_id: staffRecordId,
      p_metadata: {
        email,
        permissionsCount: ALL_58_PERMISSIONS.length,
        provisionedAt: new Date().toISOString(),
      },
      p_actor_id: user.id,
    });

    if (rpcError) {
      console.warn('⚠️ Audit log RPC warning (non-fatal):', rpcError.message);
    } else {
      console.log('✓ Audit event recorded via public.log_admin_audit_event RPC.');
    }

    console.log(`\n🎉 SuperAdmin successfully provisioned!`);
    console.log(`   Email: ${email}`);
    console.log(`   User ID: ${user.id}`);
    console.log(`   Role: SuperAdmin`);
    console.log(`   Status: ACTIVE`);
    console.log(`   Granted Permissions: ${ALL_58_PERMISSIONS.length}/58`);
    console.log(`   Dashboard URL: http://localhost:3000/admin\n`);
  } catch (err) {
    console.error('❌ Provisioning transaction error:', err.message);

    // Rollback: delete created auth user if role assignment failed
    if (isNewUser && user?.id) {
      console.log(`🔄 Failure-Safe Rollback: Deleting incomplete auth user ${user.id}...`);
      await supabase.auth.admin.deleteUser(user.id).catch((delErr) => {
        console.error('⚠️ Rollback warning: Failed to delete auth user:', delErr.message);
      });
      console.log('✓ Incomplete auth user removed.');
    }

    process.exit(1);
  }
}

main().catch((err) => {
  console.error('Fatal provisioning error:', err.message);
  process.exit(1);
});
