# ATELIER WOMEN — Critical Security & Authorization Remediation Report

> **Project**: ATELIER Women — Enterprise Own-Brand Luxury E-Commerce Platform  
> **Classification**: Security Architecture & Audit Remediation Deliverable  
> **Date**: November 2026  
> **Status**: Verified & Remediated (All 57 Automated Tests Passing)  
> **Author**: Principal Software Architect & Supabase Security Auditor  

---

## Executive Summary

Following a comprehensive requirement-driven audit of the ATELIER Women Admin Dashboard and backend database infrastructure, critical security findings were identified across SuperAdmin provisioning, PostgreSQL `SECURITY DEFINER` function authorization, atomic workflow validations, and database schema constraints.

This remediation addresses each verified vulnerability systematically:
1. **SuperAdmin Account Provisioning Hardened**: Hardcoded credentials removed, CLI argument passwords prohibited, interactive masked password prompts and secure environment variable support implemented, one-time bootstrap guard established, and failure-safe rollback mechanisms introduced.
2. **Granular Database Permission Enforcement**: Granular authorization checks (`INVENTORY_ADJUST`, `PROCUREMENT_RECEIVE`, `RETURN_QC_INSPECT`, `EXCHANGE_MANAGE`, `PAYMENT_REFUND_EXECUTE`) implemented inside all trusted `SECURITY DEFINER` functions, replacing superficial UI-only guards and broad `is_staff()` checks.
3. **Atomic Workflow & Transaction Integrity**: Strict relational and mathematical validation checks introduced across Goods Receipts (PO vendor match, item ownership, quantity breakdown, over-receipt policy enforcement), Returns QC Restocking (double-restock prevention, status validation), Size Exchanges (double-reservation prevention, positive replacement quantity), and Coupon Redemptions (dedicated idempotency ledger).
4. **`SECURITY DEFINER` Hardening & Least Privilege**: Every database function pinned to `SET search_path = public, pg_temp`, execution grants revoked from `PUBLIC` and `anon`, and caller identity strictly derived server-side from `auth.uid()`.
5. **Schema & Signature Consistency**: Signature mismatches across `is_staff()`, `has_role()`, and `is_super_admin()` resolved via PostgreSQL default parameters and overloads; missing role enum constraints (`ProcurementManager`, `Analyst`) and order statuses (`RETURN_INITIATED`, `RETURNED`) reconciled.

---

## 1. Focus Area 1: SuperAdmin Account Provisioning

### Identified Vulnerabilities & Risks
- **Hardcoded Default Password**: Previous iterations utilized static or default passwords (`AtelierAdmin@2026!`), creating severe exposure if committed or deployed.
- **Process List / Shell History Credential Leakage**: Accepting passwords via command-line arguments (`process.argv[3]`) exposed credentials to process inspection (`ps aux`, Task Manager) and shell history files (`.bash_history`, PowerShell history).
- **Unrestricted Re-provisioning**: No guard existed to prevent re-running initial provisioning after production bootstrap, creating a risk of account overwrites or privilege escalation.
- **Incomplete / Non-Paginated Auth Lookups**: Fetching users without pagination risked creating duplicate accounts or misidentifying existing users when auth registries exceeded 50 records.
- **Dangling Incomplete Accounts**: If profile creation or role assignment failed after creating a user in Supabase Auth, the orphaned auth user remained without assigned permissions.

### Remediation Implemented (`scripts/provision-superadmin.mjs`)
- **Zero Hardcoded Passwords**: Removed all default password strings.
- **Prohibited CLI Password Arguments**: If `process.argv[3]` is detected, execution aborts immediately with an actionable security warning:
  ```javascript
  if (process.argv[3]) {
    console.error('❌ Security Error: Passwords must NOT be passed as CLI arguments.');
    console.error('   Arguments are exposed to system process listings and shell history.');
    process.exit(1);
  }
  ```
- **Secure Password Ingestion**: Supports `SUPERADMIN_INITIAL_PASSWORD` environment variable (for CI/CD secret injection) or falls back to an interactive raw masked terminal prompt using Node.js `readline`.
- **Strict Password Complexity**: Enforces a 12+ character minimum with mandatory uppercase, lowercase, numerical digit, and special character checks:
  ```javascript
  function validatePasswordComplexity(pw) {
    if (!pw || pw.length < 12) return 'Password must be at least 12 characters long.';
    if (!/[A-Z]/.test(pw)) return 'Must contain at least one uppercase letter (A-Z).';
    if (!/[a-z]/.test(pw)) return 'Must contain at least one lowercase letter (a-z).';
    if (!/[0-9]/.test(pw)) return 'Must contain at least one numerical digit (0-9).';
    if (!/[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(pw)) return 'Must contain at least one special character.';
    return null;
  }
  ```
- **One-Time Bootstrap Guard**: Queries `public.staff_roles` for active `SuperAdmin` records before proceeding. If one exists, execution terminates:
  ```javascript
  const { data: existingSuperAdmins } = await supabase
    .from('staff_roles')
    .select('id, user_id, is_active')
    .eq('role', 'SuperAdmin')
    .eq('is_active', true);

  if (existingSuperAdmins && existingSuperAdmins.length > 0) {
    console.error('❌ Bootstrap Guard: An active SuperAdmin account already exists.');
    process.exit(1);
  }
  ```
- **Paginated Supabase Auth Lookup**: Implemented a pagination loop (`perPage = 50`) scanning through all auth pages to ensure accurate user discovery.
- **Failure-Safe Transactional Rollback**: If profile upsert or role granting fails, any newly created auth user is immediately purged via `supabase.auth.admin.deleteUser(user.id)`.
- **Secure Audit Logging**: Provisioning completion invokes `public.log_admin_audit_event` with action `SUPERADMIN_PROVISIONED` and actor identity. Zero passwords or hashes are printed to console.

---

## 2. Focus Area 2: Database Permission Enforcement

### Identified Vulnerabilities & Risks
- **Superficial Authorization**: Previous `SECURITY DEFINER` procedures in migration 000007 only verified `public.is_staff()`. Any staff member (e.g., Customer Support or Marketing) could execute low-level stock adjustments or goods receipts if they invoked the RPC directly.
- **Missing Permission Granularity**: While frontend navigation guarded routes with permissions like `INVENTORY_ADJUST`, the database layer did not enforce the corresponding permission in the trusted function.

### Remediation Implemented (`supabase/migrations/20261118000007_security_and_rls_hardening.sql`)
- **Granular Permission Checking Function (`public.has_permission`)**:
  ```sql
  CREATE OR REPLACE FUNCTION public.has_permission(required_permission TEXT, user_uid UUID DEFAULT auth.uid())
  RETURNS BOOLEAN
  LANGUAGE plpgsql
  SECURITY DEFINER
  STABLE
  SET search_path = public, pg_temp
  AS $$
  BEGIN
      IF user_uid IS NULL THEN RETURN FALSE; END IF;
      RETURN EXISTS (
          SELECT 1 FROM public.staff_roles
          WHERE user_id = user_uid
            AND is_active = TRUE
            AND (
                role = 'SuperAdmin'
                OR required_permission = ANY(permissions)
            )
      );
  END;
  $$;
  ```
- **Enforcement Matrix in Trusted Procedures**:
  | Database Function | Enforced Granular Permission | Administrative Override |
  | :--- | :--- | :--- |
  | `adjust_inventory_atomic` | `INVENTORY_ADJUST` | `SuperAdmin` |
  | `record_goods_receipt_atomic` | `PROCUREMENT_RECEIVE` | `SuperAdmin` |
  | `complete_return_with_restock` | `RETURN_QC_INSPECT` | `SuperAdmin` |
  | `approve_exchange_with_reservation` | `EXCHANGE_MANAGE` | `SuperAdmin` |
  | `execute_refund_record` | `PAYMENT_REFUND_EXECUTE` | `SuperAdmin` |
  | `supplier_invoices` (RLS) | `PROCUREMENT_APPROVE` / `FinanceManager` | `SuperAdmin` |
  | `supplier_payments` (RLS) | `SUPPLIER_PAYMENT_RECORD` / `FinanceManager` | `SuperAdmin` |

---

## 3. Focus Area 3: Atomic Workflow & Transaction Integrity

### Identified Vulnerabilities & Risks
- **GRN Over-Receipt Vulnerability**: Warehouses could accidentally or maliciously record received quantities exceeding the purchase order's ordered quantity.
- **Vendor & Line Item Mismatch**: A GRN payload could reference PO line item IDs from unrelated purchase orders or vendors.
- **Quantity Mathematical Discrepancy**: A line item could specify `received: 10`, but `accepted: 5, damaged: 2, rejected: 1` (sum = 8), losing 2 units from audit accounting.
- **Exchange Double-Reservation**: Submitting `approve_exchange_with_reservation` multiple times on an approved exchange repeatedly deducted stock from `available_stock` and added to `reserved_stock`.
- **Return Double-Restocking**: Invoking `complete_return_with_restock` on an already completed return continuously inflated physical inventory.
- **Coupon Double-Redemption**: Payment webhook retries could continuously increment `coupons.used_count` for the same order.

### Remediation Implemented
1. **Purchase Order & GRN Verification**:
   - Locked PO row with `FOR UPDATE`.
   - Validated `po.vendor_id = p_vendor_id`.
   - Verified PO status is in `('ORDERED', 'PARTIALLY_RECEIVED')`.
   - Checked unique `grn_number` constraint.
   - For every line item, locked `purchase_order_items` row `FOR UPDATE` and verified `po_item.po_id = p_po_id`.
   - Enforced mathematical identity: `accepted_quantity + damaged_quantity + rejected_quantity = received_quantity`.
   - Enforced over-receipt prevention policy:
     ```sql
     v_remaining_qty := v_ordered_qty - v_prev_received_qty;
     IF v_received_qty > v_remaining_qty THEN
         RAISE EXCEPTION 'Over-receipt prohibited for SKU %: received % exceeds remaining quantity %',
             v_sku, v_received_qty, v_remaining_qty;
     END IF;
     ```
2. **Exchange Reservation Safeguards**:
   - Locked `order_requests` row `FOR UPDATE`.
   - Validated `request_type = 'EXCHANGE'`.
   - Strict status guard: blocks execution if already `APPROVED`:
     ```sql
     IF v_current_status = 'APPROVED' THEN
         RAISE EXCEPTION 'Exchange request % is already approved — replacement stock already reserved', p_request_id;
     END IF;
     ```
   - Validated positive replacement quantity (`p_replacement_qty > 0`).
   - Locked inventory row `FOR UPDATE` and verified `available_stock >= p_replacement_qty`.
3. **Return Restock Safeguards**:
   - Locked `order_requests` row `FOR UPDATE`.
   - Validated `request_type = 'RETURN'`.
   - Strict status guard: blocks execution if already `COMPLETED`.
   - Validated status is in receivable states: `('PENDING', 'UNDER_REVIEW', 'APPROVED', 'PROCESSING')`.
   - Atomically updated inventory with row lock and wrote immutable `RETURN_RESTOCK` or `DAMAGE` stock movement records.
4. **Coupon Usage Deduplication Ledger**:
   - Created dedicated idempotency tracking table:
     ```sql
     CREATE TABLE IF NOT EXISTS public.order_coupon_redemptions (
         order_id    UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
         coupon_id   UUID NOT NULL REFERENCES public.coupons(id) ON DELETE CASCADE,
         redeemed_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
         PRIMARY KEY (order_id, coupon_id)
     );
     ```
   - `increment_coupon_usage` verifies `orders.payment_status = 'PAID'` and checks `order_coupon_redemptions`. If already redeemed for that order, it returns idempotently without double-incrementing `coupons.used_count`.

---

## 4. Focus Area 4: `SECURITY DEFINER` Hardening & Execution Grants

### Identified Vulnerabilities & Risks
- **Search Path Hijacking**: Functions lacking explicit `search_path` could execute attacker-controlled schema objects placed in public or temporary schemas.
- **Unrestricted Public Execution**: Privileged functions lacked explicit `REVOKE ALL FROM PUBLIC, anon;`, allowing potential direct client invocation if RLS bypasses existed.
- **Client Actor Identity Spoofing**: Accepting caller IDs directly from untrusted client parameters permitted impersonation of other staff members in audit trails.

### Remediation Implemented
1. **Explicit Search Path**: Pinned every single function to:
   ```sql
   SET search_path = public, pg_temp
   ```
2. **Execution Grant Hardening**: Revoked `PUBLIC` and `anon` access from all privileged functions and explicitly granted access only to `authenticated` and `service_role`:
   ```sql
   REVOKE ALL ON FUNCTION public.adjust_inventory_atomic(TEXT, TEXT, INT, TEXT, TEXT, TEXT, TEXT, UUID) FROM PUBLIC, anon;
   GRANT EXECUTE ON FUNCTION public.adjust_inventory_atomic(TEXT, TEXT, INT, TEXT, TEXT, TEXT, TEXT, UUID) TO authenticated, service_role;
   ```
3. **Actor Identity Derivation**:
   - For regular browser sessions (`auth.role() = 'authenticated'`), `v_user_id` is derived strictly from `auth.uid()`, ignoring any client-passed parameters.
   - For backend processes (`auth.role() = 'service_role'`), optional `p_actor_id` is permitted to attribute operations executed by administrative scripts or Edge Functions.

---

## 5. Focus Area 5: Schema & Signature Consistency

### Identified Inconsistencies & Fixes
- **Signature Mismatch on `is_staff()` and `has_role()`**:
  - Migration 000001 defined `is_staff()` with 0 arguments.
  - Tests and ADRs referenced `is_staff(auth.uid())` with 1 argument.
  - Resolved by providing `user_uid UUID DEFAULT auth.uid()` for `is_staff`, `has_role`, and `is_super_admin`, plus adding an argument-order overload `has_role(user_uid, required_role)`.
- **Missing Staff Roles**:
  - `staff_roles.role` check constraint previously only allowed 7 roles.
  - Updated constraint to encompass all 9 official roles:
    ```sql
    ALTER TABLE public.staff_roles DROP CONSTRAINT IF EXISTS staff_roles_role_check;
    ALTER TABLE public.staff_roles ADD CONSTRAINT staff_roles_role_check CHECK (role IN (
        'SuperAdmin', 'ProductManager', 'InventoryManager', 'OrderManager',
        'FinanceManager', 'MarketingManager', 'ProcurementManager', 'CustomerSupport', 'Analyst'
    ));
    ```
- **Orders & Returns Status Mismatch**:
  - `orders.order_status` check constraint previously lacked return states, causing return completion to fail on constraint checks.
  - Updated `orders.order_status` check constraint to include `RETURN_INITIATED`, `RETURNED`, `RTO_INITIATED`, `RTO_DELIVERED`.
  - Added `replacement_sku`, `replacement_size`, `notes`, and `refund_status` columns to `order_requests`.

---

## 6. Verification Evidence

### Automated Security Test Suite (`scripts/test-critical-security.mjs`)
Executed the comprehensive automated security verification suite verifying all 5 focus areas:
```
====================================================================
ATELIER WOMEN — Critical Security Remediation Verification Suite
====================================================================

--- 1. Checking SuperAdmin Provisioning Hardening ---
  ✔ PASS: scripts/provision-superadmin.mjs exists
  ✔ PASS: [SEC] Zero hardcoded default passwords in provisioning script
  ✔ PASS: [SEC] CLI argument password passing is explicitly blocked
  ✔ PASS: [SEC] One-time bootstrap guard queries active SuperAdmin in staff_roles
  ✔ PASS: [SEC] Supabase Auth user lookup uses robust pagination loop
  ✔ PASS: [SEC] 12+ character password complexity enforcement (upper, lower, digit, symbol)
  ✔ PASS: [SEC] Failure-safe rollback deletes auth user if profile/role creation fails
  ✔ PASS: [SEC] Provisioning event logged via public.log_admin_audit_event RPC
  ✔ PASS: [SEC] Zero password printing in console logs

--- 2. Checking Database Permission Enforcement ---
  ✔ PASS: Migration 000007 exists
  ✔ PASS: [RBAC] public.has_permission() function implemented with SuperAdmin override
  ✔ PASS: [PERM] adjust_inventory_atomic enforces INVENTORY_ADJUST permission
  ✔ PASS: [PERM] record_goods_receipt_atomic enforces PROCUREMENT_RECEIVE permission
  ✔ PASS: [PERM] complete_return_with_restock enforces RETURN_QC_INSPECT permission
  ✔ PASS: [PERM] approve_exchange_with_reservation enforces EXCHANGE_MANAGE permission
  ✔ PASS: [PERM] execute_refund_record enforces PAYMENT_REFUND_EXECUTE permission

--- 3. Checking Atomic Workflow Integrity ---
  ✔ PASS: [WKF] GRN validates PO belongs to supplied vendor_id
  ✔ PASS: [WKF] GRN validates each line item belongs to supplied purchase order
  ✔ PASS: [WKF] GRN validates accepted + damaged + rejected = received quantity breakdown
  ✔ PASS: [WKF] GRN enforces over-receipt policy against remaining PO quantity
  ✔ PASS: [WKF] GRN prevents duplicate grn_number processing
  ✔ PASS: [WKF] Exchange approval prevents double-reserving replacement inventory
  ✔ PASS: [WKF] Exchange approval validates request_type is strictly EXCHANGE
  ✔ PASS: [WKF] Exchange approval validates replacement quantity is positive
  ✔ PASS: [WKF] Return completion prevents duplicate restocking
  ✔ PASS: [WKF] Return completion validates request_type is strictly RETURN
  ✔ PASS: [INT] order_coupon_redemptions idempotency ledger table defined
  ✔ PASS: [INT] increment_coupon_usage checks PAID status and deduplicates redemptions

--- 4. Checking SECURITY DEFINER Hardening ---
  ✔ PASS: [SEC] is_staff enforces safe search_path = public, pg_temp
  ✔ PASS: [SEC] has_role enforces safe search_path = public, pg_temp
  ✔ PASS: [SEC] is_super_admin enforces safe search_path = public, pg_temp
  ✔ PASS: [SEC] has_permission enforces safe search_path = public, pg_temp
  ✔ PASS: [SEC] log_admin_audit_event enforces safe search_path = public, pg_temp
  ✔ PASS: [SEC] record_goods_receipt_atomic enforces safe search_path = public, pg_temp
  ✔ PASS: [SEC] adjust_inventory_atomic enforces safe search_path = public, pg_temp
  ✔ PASS: [SEC] complete_return_with_restock enforces safe search_path = public, pg_temp
  ✔ PASS: [SEC] approve_exchange_with_reservation enforces safe search_path = public, pg_temp
  ✔ PASS: [SEC] execute_refund_record enforces safe search_path = public, pg_temp
  ✔ PASS: [SEC] increment_coupon_usage enforces safe search_path = public, pg_temp
  ✔ PASS: [SEC] validate_coupon enforces safe search_path = public, pg_temp
  ✔ PASS: [SEC] next_invoice_number enforces safe search_path = public, pg_temp
  ✔ PASS: [SEC] get_dashboard_product_counts enforces safe search_path = public, pg_temp
  ✔ PASS: [SEC] log_admin_audit_event has explicit REVOKE from PUBLIC/anon and restricted GRANT
  ✔ PASS: [SEC] record_goods_receipt_atomic has explicit REVOKE from PUBLIC/anon and restricted GRANT
  ✔ PASS: [SEC] adjust_inventory_atomic has explicit REVOKE from PUBLIC/anon and restricted GRANT
  ✔ PASS: [SEC] complete_return_with_restock has explicit REVOKE from PUBLIC/anon and restricted GRANT
  ✔ PASS: [SEC] approve_exchange_with_reservation has explicit REVOKE from PUBLIC/anon and restricted GRANT
  ✔ PASS: [SEC] execute_refund_record has explicit REVOKE from PUBLIC/anon and restricted GRANT
  ✔ PASS: [SEC] increment_coupon_usage has explicit REVOKE from PUBLIC/anon and restricted GRANT
  ✔ PASS: [SEC] next_invoice_number has explicit REVOKE from PUBLIC/anon and restricted GRANT
  ✔ PASS: [SEC] get_dashboard_product_counts has explicit REVOKE from PUBLIC/anon and restricted GRANT
  ✔ PASS: [SEC] Actor identity derived securely from auth.uid() with service_role support

--- 5. Checking Schema & Report Consistency ---
  ✔ PASS: [SCH] is_staff supports default auth.uid() and explicit user_uid argument
  ✔ PASS: [SCH] has_role supports both (role, uid) and (uid, role) calling conventions
  ✔ PASS: [SCH] staff_roles.role check constraint includes ProcurementManager and Analyst
  ✔ PASS: [SCH] orders.order_status check constraint includes RETURN_INITIATED and RETURNED
  ✔ PASS: [SCH] order_requests has replacement_sku, replacement_size, notes, refund_status columns

--------------------------------------------------------------------
Critical Security Suite Complete: 57 PASSED, 0 FAILED
--------------------------------------------------------------------
```

---

## 7. Operational Guidelines for Production Deployment

1. **Applying Migration 000007**:
   - Apply `supabase/migrations/20261118000007_security_and_rls_hardening.sql` using Supabase CLI or the Supabase Cloud SQL Editor.
   - The migration uses `CREATE OR REPLACE FUNCTION` and `ADD COLUMN IF NOT EXISTS`, ensuring zero-downtime application.
2. **Bootstrapping Initial SuperAdmin**:
   - Execute provisioning in a secure terminal or CI pipeline:
     ```bash
     SUPERADMIN_INITIAL_PASSWORD="YourSecurePassword#2026" node scripts/provision-superadmin.mjs admin@atelierofficial.com
     ```
   - Alternatively, execute without the environment variable to enter the password via interactive masked prompt.
   - Once bootstrapped, all subsequent staff accounts must be invited via the authenticated Admin Dashboard at `/admin/staff/new`.
