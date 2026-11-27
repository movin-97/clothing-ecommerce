# 07 — Admin Login, SuperAdmin Provisioning & Staff Onboarding Guide

> **Audit Document**: 07 of 09  
> **Target**: Operational Guide for Technical Leads, DevOps & Administrative Operations  
> **Scope**: Initial SuperAdmin Provisioning ("Day 0"), Staff Onboarding Workflow, Authentication Lifecycles, and Troubleshooting

---

## 1. Authentication Architecture Reality & The "Day 0" Problem

In the ATELIER WOMEN platform:
1. **Zero Public Admin Registration**:
   There is no `/admin/register` or `/admin/signup` page. This is an intentional enterprise security boundary to prevent unauthorized account creation.
2. **Strict RLS on Role Allocation**:
   Row Level Security on `public.staff_roles` enforces that **only an existing `SuperAdmin` can insert or update staff roles**:
   ```sql
   CREATE POLICY "staff_roles_insert_super_admin"
       ON public.staff_roles FOR INSERT
       WITH CHECK (public.is_super_admin());
   ```
3. **The "Day 0" Dilemma**:
   On a brand-new Supabase deployment or staging environment, `public.staff_roles` is completely empty. Because no `SuperAdmin` exists, `public.is_super_admin()` returns `FALSE` for every user. Therefore, **no user can grant themselves or anyone else a staff role through the application UI or standard client APIs**.

---

## 2. Step-by-Step: Provisioning the First SuperAdmin ("Day 0")

To initialize administrative access, the platform owner or DevOps lead must provision the primary SuperAdmin out-of-band using Supabase Service Role privileges (via the Supabase Dashboard SQL Editor or Supabase CLI).

### Step 1: Create the Supabase Auth User
Navigate to **Supabase Dashboard &rarr; Authentication &rarr; Users &rarr; Add User** (or use SQL below):

```sql
-- Create primary SuperAdmin user in auth.users if not already registered
-- Replace 'superadmin@atelierwomen.com' and password with your secure credentials
DO $$
DECLARE
    new_user_id UUID := gen_random_uuid();
    staff_email TEXT := 'superadmin@atelierwomen.com';
BEGIN
    -- Only insert if the auth user does not already exist
    IF NOT EXISTS (SELECT 1 FROM auth.users WHERE email = staff_email) THEN
        INSERT INTO auth.users (
            id,
            instance_id,
            email,
            encrypted_password,
            email_confirmed_at,
            raw_app_meta_data,
            raw_user_meta_data,
            created_at,
            updated_at,
            role,
            aud
        ) VALUES (
            new_user_id,
            '00000000-0000-0000-0000-000000000000',
            staff_email,
            crypt('AtelierSuperAdmin@2026!', gen_salt('bf')),
            now(),
            '{"provider":"email","providers":["email"]}'::jsonb,
            '{"displayName":"Managing Director","role":"SuperAdmin"}'::jsonb,
            now(),
            now(),
            'authenticated',
            'authenticated'
        );
    END IF;
END $$;
```

### Step 2: Provision SuperAdmin Role Record (Bypassing RLS)
In the Supabase SQL Editor, grant the `SuperAdmin` role to the created user:

```sql
-- Grant SuperAdmin role with unrestricted privileges in public.staff_roles
INSERT INTO public.staff_roles (
    user_id,
    role,
    permissions,
    is_active,
    created_at,
    updated_at
)
SELECT
    id,
    'SuperAdmin',
    ARRAY[
        'DASHBOARD_VIEW', 'PRODUCT_VIEW', 'PRODUCT_CREATE', 'PRODUCT_UPDATE',
        'PRODUCT_DELETE', 'PRODUCT_PRICE_EDIT', 'CATEGORY_MANAGE', 'COLLECTION_MANAGE',
        'INVENTORY_VIEW', 'INVENTORY_ADJUST', 'STOCK_MOVEMENT_VIEW', 'LOW_STOCK_MANAGE',
        'ORDER_VIEW', 'ORDER_STATUS_UPDATE', 'ORDER_DISPATCH', 'AWB_TRACKING_ENTER',
        'ORDER_INVOICE_PRINT', 'CUSTOMER_VIEW', 'CUSTOMER_EDIT', 'CUSTOMER_SUSPEND',
        'PAYMENT_VIEW', 'PAYMENT_REFUND_EXECUTE', 'PAYMENT_RECONCILE', 'RETURN_VIEW',
        'RETURN_STATUS_UPDATE', 'QC_INSPECT', 'EXCHANGE_MANAGE', 'MARKETING_MANAGE',
        'COUPON_VIEW', 'COUPON_CREATE', 'COUPON_STATUS_TOGGLE', 'CAMPAIGN_MANAGE',
        'BANNER_MANAGE', 'REPORT_VIEW', 'FINANCE_REPORT_VIEW', 'STORE_SETTINGS_VIEW',
        'STORE_SETTINGS_UPDATE', 'STAFF_VIEW', 'STAFF_INVITE', 'STAFF_ROLE_ASSIGN',
        'STAFF_DEACTIVATE', 'ROLE_MANAGE', 'AUDIT_LOG_VIEW', 'AUDIT_LOG_EXPORT',
        'PROCUREMENT_VIEW', 'VENDOR_CREATE', 'VENDOR_UPDATE', 'VENDOR_DELETE',
        'PURCHASE_ORDER_CREATE', 'PURCHASE_ORDER_UPDATE', 'PURCHASE_ORDER_ISSUE',
        'PROCUREMENT_RECEIVE', 'SUPPLIER_INVOICE_RECORD', 'SUPPLIER_PAYMENT_RECORD',
        'MEDIA_UPLOAD', 'SYSTEM_CACHE_PURGE', 'MAINTENANCE_TOGGLE'
    ],
    TRUE,
    now(),
    now()
FROM auth.users
WHERE email = 'superadmin@atelierwomen.com'
ON CONFLICT (user_id) DO UPDATE SET
    role = 'SuperAdmin',
    is_active = TRUE,
    updated_at = now();
```

---

## 3. Staff Sign-In Lifecycle (`/admin/login`)

When staff navigates to `/admin/login`:
```text
1. User enters staff email and password.
2. Supabase Auth signs in: supabase.auth.signInWithPassword({ email, password }).
3. The client queries:
   SELECT role, permissions, is_active FROM public.staff_roles WHERE user_id = auth.uid()
4. Verification Branch:
   ├── Record Exists & is_active == true:
   │   └── Set StaffUserProfile state in StaffAuthContext. Route to /admin cockpit.
   └── Record Does Not Exist OR is_active == false:
       └── Immediate supabase.auth.signOut().
       └── Display error: "Access Denied: This account is authenticated as a customer 
           but possesses no staff administrative authority."
```

---

## 4. Onboarding Subsequent Staff Members

Once the first SuperAdmin is signed into `/admin`:

### Current Operational Process:
1. **User Account Registration**:
   The new employee creates an account via the customer registration flow (`/register`) or is added by DevOps via the Supabase Auth dashboard.
2. **Role Allocation in `/admin/staff`**:
   The SuperAdmin opens `/admin/staff`, locates the new account in the directory, clicks **Edit Role**, selects the appropriate operational role (e.g. `ProductManager`, `OrderManager`, `FinanceManager`), and saves.
3. **Role Persistence**:
   `updateStaffRoleAndPermissions()` updates `public.staff_roles` with the standard permission catalog for that role profile.
4. **Immediate Access**:
   The employee signs out and signs in at `/admin/login`, gaining instant access to their authorized modules.

---

## 5. Authentication Troubleshooting Checklist

| Error Symptom | Root Cause | Resolution Action |
| :--- | :--- | :--- |
| **"Invalid administrative credentials"** | Incorrect email or password in `auth.users`. | Verify email spelling or use password reset. |
| **"Access Denied: This account is authenticated as a customer but possesses no staff administrative authority"** | User exists in `auth.users`, but has no row in `public.staff_roles`. | SuperAdmin must insert/assign a role in `public.staff_roles`. |
| **"Access Denied: Staff account deactivated"** | `staff_roles.is_active` is set to `FALSE`. | SuperAdmin must toggle account status to Active in `/admin/staff`. |
| **Redirect loop from `/admin` to `/admin/login`** | Supabase session cookie expired or localStorage auth token corrupted. | Clear browser application storage/cookies and re-authenticate at `/admin/login`. |
| **"Permission Denied" banner on module** | Logged-in staff member lacks the required granular permission. | SuperAdmin must inspect `/admin/roles` and grant permission via `/admin/staff`. |
