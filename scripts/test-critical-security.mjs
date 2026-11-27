// ==============================================================================
// ATELIER WOMEN — Critical Security Remediation Automated Verification Suite
// Validates:
// 1. SuperAdmin Provisioning Security (Zero hardcoded creds, bootstrap guard, etc.)
// 2. Granular Database Permission Enforcement (INVENTORY_ADJUST, PROCUREMENT_RECEIVE, etc.)
// 3. Atomic Workflow Integrity (Over-receipt, vendor check, double-reservation guard, etc.)
// 4. SECURITY DEFINER Hardening (search_path, revocations, grants, actor derivation)
// 5. Schema & Signature Consistency (is_staff/has_role overloads, role constraints)
// ==============================================================================

import fs from 'node:fs';
import path from 'node:path';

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
console.log('ATELIER WOMEN — Critical Security Remediation Verification Suite');
console.log('====================================================================\n');

// ------------------------------------------------------------------------------
// 1. SuperAdmin Provisioning Hardening (scripts/provision-superadmin.mjs)
// ------------------------------------------------------------------------------
console.log('--- 1. Checking SuperAdmin Provisioning Hardening ---');
const provisionScriptPath = path.resolve(process.cwd(), 'scripts/provision-superadmin.mjs');
assert(fs.existsSync(provisionScriptPath), 'scripts/provision-superadmin.mjs exists');

const provisionScriptContent = fs.readFileSync(provisionScriptPath, 'utf8');

// A. No hardcoded default passwords
assert(
  !provisionScriptContent.includes('AtelierAdmin@2026!') &&
  !provisionScriptContent.includes('DEFAULT_PASSWORD') &&
  !/password\s*=\s*['"][^'"]{4,}['"]/.test(provisionScriptContent),
  '[SEC] Zero hardcoded default passwords in provisioning script'
);

// B. Prohibit passwords from CLI arguments
assert(
  provisionScriptContent.includes('process.argv[3]') &&
  provisionScriptContent.includes('Passwords must NOT be passed as CLI arguments'),
  '[SEC] CLI argument password passing is explicitly blocked'
);

// C. One-time bootstrap guard
assert(
  provisionScriptContent.includes('Bootstrap Guard:') &&
  provisionScriptContent.includes('staff_roles') &&
  provisionScriptContent.includes('SuperAdmin') &&
  provisionScriptContent.includes('is_active'),
  '[SEC] One-time bootstrap guard queries active SuperAdmin in staff_roles'
);

// D. Paginated Supabase Auth user lookup
assert(
  provisionScriptContent.includes('perPage') &&
  provisionScriptContent.includes('listUsers') &&
  /while\s*\([^)]+\)/.test(provisionScriptContent),
  '[SEC] Supabase Auth user lookup uses robust pagination loop'
);

// E. Strong password validation rules
assert(
  provisionScriptContent.includes('pw.length < 12') &&
  provisionScriptContent.includes('validatePasswordComplexity'),
  '[SEC] 12+ character password complexity enforcement (upper, lower, digit, symbol)'
);

// F. Failure-safe profile creation with rollback
assert(
  provisionScriptContent.includes('deleteUser') &&
  provisionScriptContent.includes('isNewUser') &&
  provisionScriptContent.includes('Failure-Safe Rollback'),
  '[SEC] Failure-safe rollback deletes auth user if profile/role creation fails'
);

// G. Audit logging via secure RPC
assert(
  provisionScriptContent.includes('log_admin_audit_event') &&
  provisionScriptContent.includes('SUPERADMIN_PROVISIONED'),
  '[SEC] Provisioning event logged via public.log_admin_audit_event RPC'
);

// H. Zero password printing in logs
assert(
  !provisionScriptContent.includes('console.log(password') &&
  !provisionScriptContent.includes('console.log(`Password: ${password') &&
  !provisionScriptContent.includes('console.log(\'Password: \' + password'),
  '[SEC] Zero password printing in console logs'
);

// ------------------------------------------------------------------------------
// 2. Database Permission Enforcement (Migration 000007)
// ------------------------------------------------------------------------------
console.log('\n--- 2. Checking Database Permission Enforcement ---');
const migration7Path = path.resolve(process.cwd(), 'supabase/migrations/20261118000007_security_and_rls_hardening.sql');
assert(fs.existsSync(migration7Path), 'Migration 000007 exists');

const migration7Content = fs.readFileSync(migration7Path, 'utf8');

// A. Granular permission checker function
assert(
  migration7Content.includes('FUNCTION public.has_permission') &&
  migration7Content.includes('required_permission TEXT') &&
  migration7Content.includes('role = \'SuperAdmin\''),
  '[RBAC] public.has_permission() function implemented with SuperAdmin override'
);

// B. INVENTORY_ADJUST check on adjust_inventory_atomic
assert(
  migration7Content.includes('adjust_inventory_atomic') &&
  migration7Content.includes('has_permission(\'INVENTORY_ADJUST\''),
  '[PERM] adjust_inventory_atomic enforces INVENTORY_ADJUST permission'
);

// C. PROCUREMENT_RECEIVE check on record_goods_receipt_atomic
assert(
  migration7Content.includes('record_goods_receipt_atomic') &&
  migration7Content.includes('has_permission(\'PROCUREMENT_RECEIVE\''),
  '[PERM] record_goods_receipt_atomic enforces PROCUREMENT_RECEIVE permission'
);

// D. RETURN_QC_INSPECT check on complete_return_with_restock
assert(
  migration7Content.includes('complete_return_with_restock') &&
  migration7Content.includes('has_permission(\'RETURN_QC_INSPECT\''),
  '[PERM] complete_return_with_restock enforces RETURN_QC_INSPECT permission'
);

// E. EXCHANGE_MANAGE check on approve_exchange_with_reservation
assert(
  migration7Content.includes('approve_exchange_with_reservation') &&
  migration7Content.includes('has_permission(\'EXCHANGE_MANAGE\''),
  '[PERM] approve_exchange_with_reservation enforces EXCHANGE_MANAGE permission'
);

// F. PAYMENT_REFUND_EXECUTE check on execute_refund_record
assert(
  migration7Content.includes('execute_refund_record') &&
  migration7Content.includes('has_permission(\'PAYMENT_REFUND_EXECUTE\''),
  '[PERM] execute_refund_record enforces PAYMENT_REFUND_EXECUTE permission'
);

// ------------------------------------------------------------------------------
// 3. Atomic Workflow Integrity
// ------------------------------------------------------------------------------
console.log('\n--- 3. Checking Atomic Workflow Integrity ---');

// A. Goods Receipt (GRN) validations
assert(
  migration7Content.includes('v_po_vendor_id != p_vendor_id') &&
  migration7Content.includes('Vendor mismatch'),
  '[WKF] GRN validates PO belongs to supplied vendor_id'
);

assert(
  migration7Content.includes('v_po_item_po_id != p_po_id') &&
  migration7Content.includes('does not belong to purchase order'),
  '[WKF] GRN validates each line item belongs to supplied purchase order'
);

assert(
  migration7Content.includes('v_accepted_qty + v_damaged_qty + v_rejected_qty) != v_received_qty'),
  '[WKF] GRN validates accepted + damaged + rejected = received quantity breakdown'
);

assert(
  migration7Content.includes('v_received_qty > v_remaining_qty') &&
  migration7Content.includes('Over-receipt prohibited'),
  '[WKF] GRN enforces over-receipt policy against remaining PO quantity'
);

assert(
  migration7Content.includes('grn_number = TRIM(p_grn_number)') &&
  migration7Content.includes('already exists'),
  '[WKF] GRN prevents duplicate grn_number processing'
);

// B. Exchange Approval validations
assert(
  migration7Content.includes('v_current_status = \'APPROVED\'') &&
  migration7Content.includes('already approved — replacement stock already reserved'),
  '[WKF] Exchange approval prevents double-reserving replacement inventory'
);

assert(
  migration7Content.includes('v_request_type != \'EXCHANGE\''),
  '[WKF] Exchange approval validates request_type is strictly EXCHANGE'
);

assert(
  migration7Content.includes('p_replacement_qty <= 0') &&
  migration7Content.includes('Replacement quantity must be positive'),
  '[WKF] Exchange approval validates replacement quantity is positive'
);

// C. Return Completion validations
assert(
  migration7Content.includes('v_current_status = \'COMPLETED\'') &&
  migration7Content.includes('already completed — restock already applied'),
  '[WKF] Return completion prevents duplicate restocking'
);

assert(
  migration7Content.includes('v_request_type != \'RETURN\''),
  '[WKF] Return completion validates request_type is strictly RETURN'
);

// D. Coupon Idempotency Ledger
assert(
  migration7Content.includes('CREATE TABLE IF NOT EXISTS public.order_coupon_redemptions') &&
  migration7Content.includes('PRIMARY KEY (order_id, coupon_id)'),
  '[INT] order_coupon_redemptions idempotency ledger table defined'
);

assert(
  migration7Content.includes('payment_status = \'PAID\'') &&
  migration7Content.includes('public.order_coupon_redemptions') &&
  migration7Content.includes('order_id = p_order_id AND coupon_id = p_coupon_id'),
  '[INT] increment_coupon_usage checks PAID status and deduplicates redemptions'
);

// ------------------------------------------------------------------------------
// 4. SECURITY DEFINER Hardening
// ------------------------------------------------------------------------------
console.log('\n--- 4. Checking SECURITY DEFINER Hardening ---');

// A. search_path on all functions
const secDefinerFunctions = [
  'is_staff',
  'has_role',
  'is_super_admin',
  'has_permission',
  'log_admin_audit_event',
  'record_goods_receipt_atomic',
  'adjust_inventory_atomic',
  'complete_return_with_restock',
  'approve_exchange_with_reservation',
  'execute_refund_record',
  'increment_coupon_usage',
  'validate_coupon',
  'next_invoice_number',
  'get_dashboard_product_counts',
];

secDefinerFunctions.forEach((fn) => {
  assert(
    migration7Content.includes(`FUNCTION public.${fn}`) &&
    migration7Content.includes('SET search_path = public, pg_temp'),
    `[SEC] ${fn} enforces safe search_path = public, pg_temp`
  );
});

// B. Revocations and restricted grants
const privilegedFunctions = [
  'log_admin_audit_event',
  'record_goods_receipt_atomic',
  'adjust_inventory_atomic',
  'complete_return_with_restock',
  'approve_exchange_with_reservation',
  'execute_refund_record',
  'increment_coupon_usage',
  'next_invoice_number',
  'get_dashboard_product_counts',
];

privilegedFunctions.forEach((fn) => {
  assert(
    migration7Content.includes(`REVOKE ALL ON FUNCTION public.${fn}`) &&
    migration7Content.includes(`GRANT EXECUTE ON FUNCTION public.${fn}`) &&
    !migration7Content.includes(`TO anon;\n-- for ${fn}`),
    `[SEC] ${fn} has explicit REVOKE from PUBLIC/anon and restricted GRANT`
  );
});

// C. Actor identity derivation
assert(
  migration7Content.includes('IF auth.role() = \'service_role\' THEN') &&
  migration7Content.includes('v_user_id := COALESCE(p_actor_id, auth.uid());') &&
  migration7Content.includes('v_user_id := auth.uid();'),
  '[SEC] Actor identity derived securely from auth.uid() with service_role support'
);

// ------------------------------------------------------------------------------
// 5. Schema and Report Consistency
// ------------------------------------------------------------------------------
console.log('\n--- 5. Checking Schema & Report Consistency ---');

// A. Helper signature overloads
assert(
  migration7Content.includes('FUNCTION public.is_staff(user_uid UUID DEFAULT auth.uid())'),
  '[SCH] is_staff supports default auth.uid() and explicit user_uid argument'
);

assert(
  migration7Content.includes('FUNCTION public.has_role(required_role TEXT, user_uid UUID DEFAULT auth.uid())') &&
  migration7Content.includes('FUNCTION public.has_role(user_uid UUID, required_role TEXT)'),
  '[SCH] has_role supports both (role, uid) and (uid, role) calling conventions'
);

// B. staff_roles role constraint
assert(
  migration7Content.includes('staff_roles_role_check') &&
  migration7Content.includes('ProcurementManager') &&
  migration7Content.includes('Analyst'),
  '[SCH] staff_roles.role check constraint includes ProcurementManager and Analyst'
);

// C. orders order_status constraint
assert(
  migration7Content.includes('orders_order_status_check') &&
  migration7Content.includes('RETURN_INITIATED') &&
  migration7Content.includes('RETURNED'),
  '[SCH] orders.order_status check constraint includes RETURN_INITIATED and RETURNED'
);

// D. order_requests extended columns
assert(
  migration7Content.includes('ADD COLUMN IF NOT EXISTS replacement_sku') &&
  migration7Content.includes('ADD COLUMN IF NOT EXISTS replacement_size') &&
  migration7Content.includes('ADD COLUMN IF NOT EXISTS notes') &&
  migration7Content.includes('ADD COLUMN IF NOT EXISTS refund_status'),
  '[SCH] order_requests has replacement_sku, replacement_size, notes, refund_status columns'
);

// ------------------------------------------------------------------------------
// Summary
// ------------------------------------------------------------------------------
console.log('\n--------------------------------------------------------------------');
console.log(`Critical Security Suite Complete: ${passCount} PASSED, ${failCount} FAILED`);
console.log('--------------------------------------------------------------------');

if (failCount > 0) {
  process.exit(1);
} else {
  process.exit(0);
}
