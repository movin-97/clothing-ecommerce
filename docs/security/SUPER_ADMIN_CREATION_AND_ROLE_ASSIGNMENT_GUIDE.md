# Super Admin Account Creation & Role Assignment Guide — Elavin Fashion Hub

> **Project:** `ecommerce-store` (`oiagnrfirvhvvjzlnvbo`, `production`)
> **Status:** Documentation & ready-to-run SQL scripts only — **no database changes have been executed.**
> **Audience:** Store owners and administrators with basic Supabase Dashboard knowledge.

---

## Section 1: Overview

To keep Elavin Fashion Hub secure, authentication (who you are) is separated from authorization (what you are allowed to do):

| Concept | Where It Lives | Simple Meaning |
| :--- | :--- | :--- |
| **Supabase Auth account** | `auth.users` | Your login email, encrypted password, and unique User UUID. Created only through Supabase Dashboard or Auth Admin API. |
| **Application staff record** | `public.staff_roles` | The row that tells Elavin Fashion Hub a login account belongs to the Admin Console (`user_id`, `is_active`). |
| **Application role** | `public.staff_roles.role` | Your job title inside the Admin Console (e.g., `ProductManager`, `OrderManager`, `SuperAdmin`). |
| **Permissions** | `public.staff_roles.permissions` (`TEXT[]`) | The explicit list of 59 module/action keys granted to the account. |
| **SuperAdmin authorization** | `role = 'SuperAdmin' AND is_active = true` | Grants full access across all Admin Console modules, sidebar states, direct routes, RLS policies, and staff management. |

### Verified Live Database Schema & Constraints (`public.staff_roles`)
Confirmed directly against project `oiagnrfirvhvvjzlnvbo`:

- **Columns:** `id` (`uuid`, PK, auto), `user_id` (`uuid`, FK → `auth.users.id`), `role` (`text`, NOT NULL), `permissions` (`text[]`, default `'{}'::text[]`), `is_active` (`boolean`, default `true`), `created_at` (`timestamptz`), `updated_at` (`timestamptz`).
- **Constraints:**
  - `staff_roles_pkey` — `PRIMARY KEY (id)`
  - `staff_roles_user_id_fkey` — `FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE`
  - `staff_roles_user_id_role_key` — `UNIQUE (user_id, role)`
  - `staff_roles_role_check` — allows `'SuperAdmin'`, `'Admin'`, `'Manager'`, `'Staff'`, `'ProductManager'`, `'InventoryManager'`, `'OrderManager'`, `'FinanceManager'`, `'MarketingManager'`, `'ProcurementManager'`, `'CustomerSupport'`, `'Analyst'`.
- **Indexes:**
  - `idx_staff_roles_user_id` (non-unique)
  - `idx_staff_roles_active` on `(user_id, is_active)` (**non-unique** — there is **no** partial unique index enforcing one active row per user at the DB level).
- **Important One-Active-Row Rule:** Because `src/proxy.ts`, `StaffAuthContext.tsx`, and Edge Functions call `.maybeSingle()` on `public.staff_roles` (`user_id = ... AND is_active = true`), **every staff user must have at most ONE active row**. All scripts below enforce this rule and abort safely if duplicates exist.
- **No `user_metadata` trust:** Authorization never trusts `user_metadata`. Only `public.staff_roles` is authoritative.
- **Canonical SuperAdmin Permissions (`59` keys):** Active `SuperAdmin` bypasses permission checks even if `permissions = '{}'` (`public.has_permission()`, `hasStrictPermission()`, `canAccessAdminRoute()`, `invite-staff-member`). However, the SQL scripts below explicitly store all **59 canonical permission keys** for full visibility and consistency in Staff Management UI tables and audit records.

---

## Section 2: Scenario 1 — Brand-New Auth Account → SuperAdmin

Use this when you want a **brand-new, dedicated Super Admin login account**.

### Step 1: Create the New Auth User in Supabase Dashboard
Do **not** insert directly into `auth.users` using SQL.

1. Open **Supabase Dashboard** → select project **`ecommerce-store` (`oiagnrfirvhvvjzlnvbo`)**.
2. In the left menu, click **Authentication → Users**.
3. Click **Add user → Create new user**.
4. Fill in:
   - **Email:** Your dedicated Super Admin email (e.g., `superadmin@yourdomain.com`).
   - **Password:** A strong, unique password (12+ characters; store in a password manager).
   - **Auto Confirm User:** **Turn ON** (checked). This immediately sets `email_confirmed_at`, which our scripts verify before granting `SuperAdmin`.
5. Click **Create user**.
6. *(Optional)* Note the new user's UUID in the **UID** column — the SQL below resolves it automatically from the email so you do not have to copy/paste UUIDs manually.

### Step 2: Preview the New Auth Account (Read-Only)
Open **Supabase Dashboard → SQL Editor → New query**, replace `YOUR_NEW_SUPERADMIN_EMAIL@example.com`, and run:

```sql
SELECT
  u.id AS user_id,
  u.email,
  COALESCE(u.is_anonymous, false) AS is_anonymous,
  u.email_confirmed_at IS NOT NULL AS email_confirmed,
  sr.id AS staff_role_id,
  sr.role AS current_role,
  sr.is_active
FROM auth.users u
LEFT JOIN public.staff_roles sr ON sr.user_id = u.id
WHERE lower(u.email) = lower(trim('YOUR_NEW_SUPERADMIN_EMAIL@example.com'));
```

Expected: 1 row with `is_anonymous = false`, `email_confirmed = true`, and `staff_role_id = null`.

### Step 3: Assign the `SuperAdmin` Role (Transactional SQL)
Replace **only** `'YOUR_NEW_SUPERADMIN_EMAIL@example.com'` with your new email address and run:

```sql
BEGIN;

DO $$
DECLARE
  v_target_email CONSTANT TEXT := 'YOUR_NEW_SUPERADMIN_EMAIL@example.com';
  v_match_count INTEGER;
  v_user_id UUID;
  v_email_confirmed TIMESTAMPTZ;
  v_is_anonymous BOOLEAN;
  v_existing_count INTEGER;
  v_superadmin_perms CONSTANT TEXT[] := ARRAY[
    'DASHBOARD_VIEW', 'PRODUCT_VIEW', 'PRODUCT_CREATE', 'PRODUCT_UPDATE', 'PRODUCT_DELETE', 'PRODUCT_PUBLISH',
    'CATEGORY_MANAGE', 'COLLECTION_MANAGE', 'INVENTORY_VIEW', 'INVENTORY_ADJUST', 'INVENTORY_RECONCILE',
    'WAREHOUSE_MANAGE', 'PROCUREMENT_VIEW', 'PROCUREMENT_CREATE', 'PROCUREMENT_APPROVE', 'PROCUREMENT_RECEIVE',
    'SUPPLIER_PAYMENT_RECORD', 'ORDER_VIEW', 'ORDER_UPDATE_STATUS', 'ORDER_CANCEL', 'ORDER_DISPATCH',
    'CUSTOMER_VIEW', 'CUSTOMER_NOTE_CREATE', 'CUSTOMER_EDIT', 'PAYMENT_VIEW', 'PAYMENT_RECONCILE',
    'PAYMENT_REFUND_EXECUTE', 'RETURN_VIEW', 'RETURN_REVIEW', 'RETURN_APPROVE', 'RETURN_QC_INSPECT',
    'EXCHANGE_MANAGE', 'COUPON_VIEW', 'COUPON_CREATE', 'COUPON_UPDATE', 'COUPON_DELETE', 'MARKETING_MANAGE',
    'REVIEW_VIEW', 'REVIEW_MODERATE', 'REVIEW_REPLY', 'CMS_VIEW', 'CMS_EDIT', 'CMS_PUBLISH',
    'SHIPPING_VIEW', 'SHIPPING_AWB_RECORD', 'MANIFEST_GENERATE', 'REPORT_VIEW', 'REPORT_EXPORT',
    'FINANCE_REPORT_VIEW', 'GST_EXPORT', 'PNL_VIEW', 'STAFF_VIEW', 'STAFF_MANAGE', 'STAFF_INVITE',
    'STAFF_UPDATE_ROLE', 'ROLE_MANAGE', 'STORE_SETTINGS_VIEW', 'STORE_SETTINGS_EDIT', 'AUDIT_LOG_VIEW'
  ]::text[];
BEGIN
  SELECT COUNT(*) INTO v_match_count
  FROM auth.users
  WHERE lower(email) = lower(trim(v_target_email));

  IF v_match_count = 0 THEN
    RAISE EXCEPTION 'Auth user not found for email: %. Create the user in Authentication -> Users first.', v_target_email;
  ELSIF v_match_count > 1 THEN
    RAISE EXCEPTION 'Aborting: multiple (%) auth.users matched email: %.', v_match_count, v_target_email;
  END IF;

  SELECT id, email_confirmed_at, COALESCE(is_anonymous, false)
    INTO v_user_id, v_email_confirmed, v_is_anonymous
  FROM auth.users
  WHERE lower(email) = lower(trim(v_target_email));

  IF v_is_anonymous THEN
    RAISE EXCEPTION 'Aborting: % is an anonymous guest session, not a permanent account.', v_target_email;
  END IF;

  IF v_email_confirmed IS NULL THEN
    RAISE EXCEPTION 'Aborting: email is not confirmed yet for %. Confirm the user in Authentication -> Users first.', v_target_email;
  END IF;

  SELECT COUNT(*) INTO v_existing_count
  FROM public.staff_roles
  WHERE user_id = v_user_id;

  IF v_existing_count > 0 THEN
    RAISE EXCEPTION 'Aborting: % already has % row(s) in public.staff_roles. Use Scenario 2 to upgrade an existing staff account.',
      v_target_email, v_existing_count;
  END IF;

  INSERT INTO public.staff_roles (user_id, role, permissions, is_active, updated_at)
  VALUES (v_user_id, 'SuperAdmin', v_superadmin_perms, true, now());

  RAISE NOTICE 'SUCCESS: Created SuperAdmin staff_roles record for % (user_id=%).', v_target_email, v_user_id;
END;
$$;

COMMIT;
```

### Step 4: Verification
Run the **Common Verification SQL** in Section 5 using the same email.

---

## Section 3: Scenario 2 — Existing Admin/Staff Role → SuperAdmin

Use this when an account **already logs in** to the Admin Dashboard (e.g., `ProductManager`, `OrderManager`, `InventoryManager`, `FinanceManager`, `MarketingManager`, `ProcurementManager`, `CustomerSupport`, `Analyst`) and you want to upgrade it to `SuperAdmin` **without creating a second row**.

### Step 1: Identify the Existing Staff Account (Read-Only)
Replace `'EXISTING_STAFF_EMAIL@example.com'` and run:

```sql
SELECT
  u.id AS user_id,
  u.email,
  u.email_confirmed_at IS NOT NULL AS email_confirmed,
  sr.id AS staff_role_id,
  sr.role AS current_role,
  sr.is_active,
  COALESCE(array_length(sr.permissions, 1), 0) AS perm_count,
  sr.permissions
FROM auth.users u
INNER JOIN public.staff_roles sr ON sr.user_id = u.id
WHERE lower(u.email) = lower(trim('EXISTING_STAFF_EMAIL@example.com'));
```

Verify this returns **1 row** with the exact email and current role you intend to upgrade.

### Step 2: Upgrade the Existing Role to `SuperAdmin` (Transactional SQL)
Replace **only** `'EXISTING_STAFF_EMAIL@example.com'` and run:

```sql
BEGIN;

DO $$
DECLARE
  v_target_email CONSTANT TEXT := 'EXISTING_STAFF_EMAIL@example.com';
  v_match_count INTEGER;
  v_user_id UUID;
  v_email_confirmed TIMESTAMPTZ;
  v_is_anonymous BOOLEAN;
  v_existing_count INTEGER;
  v_existing_id UUID;
  v_old_role TEXT;
  v_superadmin_perms CONSTANT TEXT[] := ARRAY[
    'DASHBOARD_VIEW', 'PRODUCT_VIEW', 'PRODUCT_CREATE', 'PRODUCT_UPDATE', 'PRODUCT_DELETE', 'PRODUCT_PUBLISH',
    'CATEGORY_MANAGE', 'COLLECTION_MANAGE', 'INVENTORY_VIEW', 'INVENTORY_ADJUST', 'INVENTORY_RECONCILE',
    'WAREHOUSE_MANAGE', 'PROCUREMENT_VIEW', 'PROCUREMENT_CREATE', 'PROCUREMENT_APPROVE', 'PROCUREMENT_RECEIVE',
    'SUPPLIER_PAYMENT_RECORD', 'ORDER_VIEW', 'ORDER_UPDATE_STATUS', 'ORDER_CANCEL', 'ORDER_DISPATCH',
    'CUSTOMER_VIEW', 'CUSTOMER_NOTE_CREATE', 'CUSTOMER_EDIT', 'PAYMENT_VIEW', 'PAYMENT_RECONCILE',
    'PAYMENT_REFUND_EXECUTE', 'RETURN_VIEW', 'RETURN_REVIEW', 'RETURN_APPROVE', 'RETURN_QC_INSPECT',
    'EXCHANGE_MANAGE', 'COUPON_VIEW', 'COUPON_CREATE', 'COUPON_UPDATE', 'COUPON_DELETE', 'MARKETING_MANAGE',
    'REVIEW_VIEW', 'REVIEW_MODERATE', 'REVIEW_REPLY', 'CMS_VIEW', 'CMS_EDIT', 'CMS_PUBLISH',
    'SHIPPING_VIEW', 'SHIPPING_AWB_RECORD', 'MANIFEST_GENERATE', 'REPORT_VIEW', 'REPORT_EXPORT',
    'FINANCE_REPORT_VIEW', 'GST_EXPORT', 'PNL_VIEW', 'STAFF_VIEW', 'STAFF_MANAGE', 'STAFF_INVITE',
    'STAFF_UPDATE_ROLE', 'ROLE_MANAGE', 'STORE_SETTINGS_VIEW', 'STORE_SETTINGS_EDIT', 'AUDIT_LOG_VIEW'
  ]::text[];
BEGIN
  SELECT COUNT(*) INTO v_match_count
  FROM auth.users
  WHERE lower(email) = lower(trim(v_target_email));

  IF v_match_count <> 1 THEN
    RAISE EXCEPTION 'Aborting: expected 1 auth.users row for %, found %.', v_target_email, v_match_count;
  END IF;

  SELECT id, email_confirmed_at, COALESCE(is_anonymous, false)
    INTO v_user_id, v_email_confirmed, v_is_anonymous
  FROM auth.users
  WHERE lower(email) = lower(trim(v_target_email));

  IF v_is_anonymous THEN
    RAISE EXCEPTION 'Aborting: % is an anonymous account.', v_target_email;
  END IF;

  IF v_email_confirmed IS NULL THEN
    RAISE EXCEPTION 'Aborting: email is not confirmed yet for %.', v_target_email;
  END IF;

  SELECT COUNT(*) INTO v_existing_count
  FROM public.staff_roles
  WHERE user_id = v_user_id;

  IF v_existing_count = 0 THEN
    RAISE EXCEPTION 'Aborting: no existing public.staff_roles row found for %. Use Scenario 1 or Scenario 3 instead.', v_target_email;
  ELSIF v_existing_count > 1 THEN
    RAISE EXCEPTION 'Aborting: % duplicate staff_roles rows found for %. Clean up duplicates manually first.',
      v_existing_count, v_target_email;
  END IF;

  SELECT id, role INTO v_existing_id, v_old_role
  FROM public.staff_roles
  WHERE user_id = v_user_id
  LIMIT 1;

  UPDATE public.staff_roles
  SET
    role = 'SuperAdmin',
    permissions = v_superadmin_perms,
    is_active = true,
    updated_at = now()
  WHERE id = v_existing_id
    AND user_id = v_user_id;

  RAISE NOTICE 'SUCCESS: Upgraded % (row %) from % to SuperAdmin.', v_target_email, v_existing_id, v_old_role;
END;
$$;

COMMIT;
```

### Step 3: Verification
Run the **Common Verification SQL** in Section 5 using the same email.

---

## Section 4: Scenario 3 — Existing Normal Customer → SuperAdmin

Use this when you already registered a normal customer account on the storefront and want to promote **that exact login account** to `SuperAdmin`. Your existing email, password, profile, and customer history are preserved.

### Step 1: Identify & Verify the Customer Account (Read-Only)
Replace `'EXISTING_CUSTOMER_EMAIL@example.com'` and run:

```sql
SELECT
  u.id AS user_id,
  u.email,
  COALESCE(u.is_anonymous, false) AS is_anonymous,
  u.email_confirmed_at IS NOT NULL AS email_confirmed,
  sr.id AS staff_role_id,
  sr.role AS current_role,
  sr.is_active
FROM auth.users u
LEFT JOIN public.staff_roles sr ON sr.user_id = u.id
WHERE lower(u.email) = lower(trim('EXISTING_CUSTOMER_EMAIL@example.com'));
```

Confirm:
- `is_anonymous` is **`false`** (reject anonymous guest checkout accounts).
- `email_confirmed` is **`true`**.

### Step 2: Promote the Customer Account to `SuperAdmin` (Transactional SQL)
Replace **only** `'EXISTING_CUSTOMER_EMAIL@example.com'` and run:

```sql
BEGIN;

DO $$
DECLARE
  v_target_email CONSTANT TEXT := 'EXISTING_CUSTOMER_EMAIL@example.com';
  v_match_count INTEGER;
  v_user_id UUID;
  v_email_confirmed TIMESTAMPTZ;
  v_is_anonymous BOOLEAN;
  v_existing_count INTEGER;
  v_existing_id UUID;
  v_superadmin_perms CONSTANT TEXT[] := ARRAY[
    'DASHBOARD_VIEW', 'PRODUCT_VIEW', 'PRODUCT_CREATE', 'PRODUCT_UPDATE', 'PRODUCT_DELETE', 'PRODUCT_PUBLISH',
    'CATEGORY_MANAGE', 'COLLECTION_MANAGE', 'INVENTORY_VIEW', 'INVENTORY_ADJUST', 'INVENTORY_RECONCILE',
    'WAREHOUSE_MANAGE', 'PROCUREMENT_VIEW', 'PROCUREMENT_CREATE', 'PROCUREMENT_APPROVE', 'PROCUREMENT_RECEIVE',
    'SUPPLIER_PAYMENT_RECORD', 'ORDER_VIEW', 'ORDER_UPDATE_STATUS', 'ORDER_CANCEL', 'ORDER_DISPATCH',
    'CUSTOMER_VIEW', 'CUSTOMER_NOTE_CREATE', 'CUSTOMER_EDIT', 'PAYMENT_VIEW', 'PAYMENT_RECONCILE',
    'PAYMENT_REFUND_EXECUTE', 'RETURN_VIEW', 'RETURN_REVIEW', 'RETURN_APPROVE', 'RETURN_QC_INSPECT',
    'EXCHANGE_MANAGE', 'COUPON_VIEW', 'COUPON_CREATE', 'COUPON_UPDATE', 'COUPON_DELETE', 'MARKETING_MANAGE',
    'REVIEW_VIEW', 'REVIEW_MODERATE', 'REVIEW_REPLY', 'CMS_VIEW', 'CMS_EDIT', 'CMS_PUBLISH',
    'SHIPPING_VIEW', 'SHIPPING_AWB_RECORD', 'MANIFEST_GENERATE', 'REPORT_VIEW', 'REPORT_EXPORT',
    'FINANCE_REPORT_VIEW', 'GST_EXPORT', 'PNL_VIEW', 'STAFF_VIEW', 'STAFF_MANAGE', 'STAFF_INVITE',
    'STAFF_UPDATE_ROLE', 'ROLE_MANAGE', 'STORE_SETTINGS_VIEW', 'STORE_SETTINGS_EDIT', 'AUDIT_LOG_VIEW'
  ]::text[];
BEGIN
  SELECT COUNT(*) INTO v_match_count
  FROM auth.users
  WHERE lower(email) = lower(trim(v_target_email));

  IF v_match_count <> 1 THEN
    RAISE EXCEPTION 'Aborting: expected 1 permanent auth.users row for %, found %.', v_target_email, v_match_count;
  END IF;

  SELECT id, email_confirmed_at, COALESCE(is_anonymous, false)
    INTO v_user_id, v_email_confirmed, v_is_anonymous
  FROM auth.users
  WHERE lower(email) = lower(trim(v_target_email));

  IF v_is_anonymous THEN
    RAISE EXCEPTION 'Aborting: % is an anonymous guest session and cannot be promoted to SuperAdmin.', v_target_email;
  END IF;

  IF v_email_confirmed IS NULL THEN
    RAISE EXCEPTION 'Aborting: email is not confirmed yet for %. Confirm the user first in Authentication -> Users.', v_target_email;
  END IF;

  SELECT COUNT(*) INTO v_existing_count
  FROM public.staff_roles
  WHERE user_id = v_user_id;

  IF v_existing_count > 1 THEN
    RAISE EXCEPTION 'Aborting: % duplicate staff_roles rows found for %. Clean up duplicates manually first.',
      v_existing_count, v_target_email;
  ELSIF v_existing_count = 1 THEN
    SELECT id INTO v_existing_id
    FROM public.staff_roles
    WHERE user_id = v_user_id
    LIMIT 1;

    UPDATE public.staff_roles
    SET
      role = 'SuperAdmin',
      permissions = v_superadmin_perms,
      is_active = true,
      updated_at = now()
    WHERE id = v_existing_id
      AND user_id = v_user_id;

    RAISE NOTICE 'SUCCESS: Updated existing staff_roles row (%) to SuperAdmin for %.', v_existing_id, v_target_email;
  ELSE
    INSERT INTO public.staff_roles (user_id, role, permissions, is_active, updated_at)
    VALUES (v_user_id, 'SuperAdmin', v_superadmin_perms, true, now());

    RAISE NOTICE 'SUCCESS: Promoted customer % (user_id=%) to SuperAdmin.', v_target_email, v_user_id;
  END IF;
END;
$$;

COMMIT;
```

You will keep using the **exact same email and password** to sign in.

### Step 3: Verification
Run the **Common Verification SQL** in Section 5 using the same email.

---

## Section 5: Common Verification (All Scenarios)

Run both read-only queries in **Supabase Dashboard → SQL Editor**:

```sql
-- 1. Verify Auth account, single active SuperAdmin row, 59 permissions, and DB helpers
SELECT
  u.id AS user_id,
  u.email,
  COALESCE(u.is_anonymous, false) AS is_anonymous,
  u.email_confirmed_at IS NOT NULL AS email_confirmed,
  sr.id AS staff_role_id,
  sr.role,
  sr.is_active,
  COALESCE(array_length(sr.permissions, 1), 0) AS perm_count,
  public.is_staff(u.id) AS is_staff_ok,
  public.is_super_admin(u.id) AS is_super_admin_ok,
  public.has_permission('ROLE_MANAGE', u.id) AS has_role_manage_ok
FROM auth.users u
LEFT JOIN public.staff_roles sr ON sr.user_id = u.id
WHERE lower(u.email) = lower(trim('REPLACE_WITH_TARGET_EMAIL@example.com'));

-- 2. Confirm zero duplicate active rows exist anywhere in public.staff_roles
SELECT user_id, COUNT(*) AS active_row_count
FROM public.staff_roles
WHERE is_active = true
GROUP BY user_id
HAVING COUNT(*) > 1;
```

**Expected output:**
- Query 1: **1 row**, `is_anonymous = false`, `email_confirmed = true`, `role = 'SuperAdmin'`, `is_active = true`, `perm_count = 59`, and `is_staff_ok = true`, `is_super_admin_ok = true`, `has_role_manage_ok = true`.
- Query 2: **0 rows** (no duplicate active staff records).

---

## Section 6: Dashboard Login Verification

1. **Sign out** of any existing session in the browser (or open an incognito window).
2. Navigate to **`/admin/login`**.
3. Sign in using the target email and password.
4. Confirm the top-right header badge displays **`SUPERADMIN`**.
5. Confirm the **expanded sidebar** displays all 10 authorized module groups (Overview, Sales and Orders, Marketing and Promotions, Customer, Stock Management, Catalog, Finance, Reports and Analysis, Vendor Purchasing, Settings and Administrator).
6. Click the **collapse sidebar** button and verify the **collapsed icon rail** shows icons for the exact same authorized modules.
7. Open **`/admin/staff`** and confirm **Edit Role**, **Deactivate**, and the **Granular Module Permissions (59)** checkboxes are visible.
8. Open **`/admin/roles`** and confirm the dossier reads **`59 of 59 Total`** for `SuperAdmin`.
9. Open **`/admin/settings/general`** and **`/admin/audit-logs`** directly via URL — both must load cleanly (no redirect to `/admin/access-denied`).
10. Test assigning and revoking a permission on a **separate test staff account** (never revoke your own sole SuperAdmin access).

---

## Section 7: Troubleshooting

| Error / Symptom | Cause | Safe Resolution |
| :--- | :--- | :--- |
| `Auth user not found for email` | Account does not exist yet or email has a typo. | Check exact spelling in **Authentication → Users**, or create the account via Scenario 1 Step 1. |
| `email is not confirmed yet` | `email_confirmed_at` is `NULL`. | In **Authentication → Users**, open the user and confirm email (or check **Auto Confirm User** when creating). |
| `anonymous guest session` | Target user has `is_anonymous = true` from guest checkout. | Do **not** promote anonymous users. Use a real email/password permanent account. |
| `no existing public.staff_roles row found` | Used Scenario 2 on a customer who is not yet staff. | Run **Scenario 3** instead. |
| `duplicate staff_roles rows found` | More than 1 row exists in `public.staff_roles` for the same `user_id`. | Inspect all rows for that `user_id` in SQL Editor; keep only the intended single row active (`is_active = true`) and delete or deactivate extras before re-running. |
| `unique constraint "staff_roles_user_id_role_key"` | Tried to insert a `(user_id, 'SuperAdmin')` row that already exists. | Use **Scenario 2** to `UPDATE` the existing row. |
| `check constraint "staff_roles_role_check"` | Role string typo (e.g., `'superadmin'` or `'SUPER_ADMIN'`). | Use exact case-sensitive string `'SuperAdmin'`. |
| Login succeeds, but Admin Dashboard rejects access | Either `is_active = false`, duplicate active rows caused `.maybeSingle()` to fail, or stale browser session. | Run Section 5 verification SQL, fix `is_active = true` / duplicates, then sign out and sign back in. |
| SuperAdmin navigation looks incomplete | Outdated frontend deployed on Netlify, or browser cached old session. | Verify `role = 'SuperAdmin'`, hard-refresh / sign out & back in, and confirm the latest RBAC build is deployed to `https://elavinfashionhub.elavintechsolution.in`. |
