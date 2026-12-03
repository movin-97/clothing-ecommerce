// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM
// Authentication & Customer Profile Service (Elavin Fashion Hub)
// Supabase Auth & PostgreSQL Data Access Layer
// ==============================================================================

import type { User } from '@supabase/supabase-js';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { buildAuthVerifyUrl } from '@/lib/config/site-url';
import type { CustomerUser, AddressObject, CustomerAccountStatus, AddressType } from '@/types';

export type AuthUser = User & {
  uid: string;
  displayName?: string;
  emailVerified: boolean;
};

export class AdminAccountStorefrontBlockedError extends Error {
  readonly code = 'ADMIN_STOREFRONT_BLOCKED';
  constructor(
    message = 'Administrative and staff accounts cannot access the customer storefront. Please sign in at the Staff Admin Portal (/admin/login).'
  ) {
    super(message);
    this.name = 'AdminAccountStorefrontBlockedError';
  }
}

/**
 * Checks whether the currently authenticated Supabase user holds an active Staff/Admin role.
 */
const STAFF_CHECK_CACHE_MS = 5_000;
const recentStaffChecks = new Map<string, { result: boolean; checkedAt: number }>();
const pendingStaffChecks = new Map<string, Promise<boolean>>();

async function performStaffCheck(authenticatedUserId?: string): Promise<boolean> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) return false;

  try {
    const { data, error } = await supabase.rpc('is_current_user_staff');
    if (!error && typeof data === 'boolean') {
      return data;
    }
  } catch {
    // Fallback to table check below
  }

  try {
    let userId = authenticatedUserId;
    if (!userId) {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      userId = user?.id;
    }
    if (!userId) return false;

    const { data: staffRow } = await supabase
      .from('staff_roles')
      .select('id, is_active')
      .eq('user_id', userId)
      .maybeSingle();

    return Boolean(staffRow && staffRow.is_active !== false);
  } catch {
    return false;
  }
}

export async function checkIsCurrentUserStaff(authenticatedUserId?: string): Promise<boolean> {
  if (!authenticatedUserId) return performStaffCheck();

  const cached = recentStaffChecks.get(authenticatedUserId);
  if (cached && Date.now() - cached.checkedAt < STAFF_CHECK_CACHE_MS) return cached.result;

  const pending = pendingStaffChecks.get(authenticatedUserId);
  if (pending) return pending;

  const request = performStaffCheck(authenticatedUserId);
  pendingStaffChecks.set(authenticatedUserId, request);
  try {
    const result = await request;
    recentStaffChecks.set(authenticatedUserId, { result, checkedAt: Date.now() });
    return result;
  } finally {
    pendingStaffChecks.delete(authenticatedUserId);
  }
}

/**
 * Attaches backward-compatible properties (uid, displayName, emailVerified) to a Supabase User object.
 */
export function formatAuthUser(user: User | null): AuthUser | null {
  if (!user) return null;
  return {
    ...user,
    uid: user.id,
    displayName:
    (user.user_metadata?.full_name as string) ||
    (user.user_metadata?.name as string) ||
    user.email?.split('@')[0] ||
    '',
    emailVerified: Boolean(user.email_confirmed_at),
  };
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * Transforms raw Supabase Auth and database errors into elegant, customer-friendly error messages.
 * Prevents leaking backend stack traces or internal implementation details.
 */
export function formatAuthError(error: unknown): string {
  if (typeof error === 'object' && error !== null) {
    const err = error as { message?: string; code?: string; status?: number };
    const msg = (err.message ?? '').toLowerCase();

    if (msg.includes('invalid login credentials') || msg.includes('invalid credentials')) {
      return 'Invalid email address or password. Please verify your credentials and try again.';
    }
    if (msg.includes('already registered') || msg.includes('user already exists')) {
      return 'An account with this email address already exists. Please sign in or reset your password.';
    }
    if (msg.includes('password') && (msg.includes('short') || msg.includes('weak') || msg.includes('characters'))) {
      return 'Password is too weak. Please ensure it is at least 6 characters with a combination of letters and numbers.';
    }
    if (msg.includes('valid email') || msg.includes('invalid email')) {
      return 'Please enter a valid email address.';
    }
    if (msg.includes('rate limit') || msg.includes('too many requests')) {
      return 'Access to this account has been temporarily disabled due to many failed attempts. Please try again later.';
    }
    if (msg.includes('network') || msg.includes('failed to fetch')) {
      return 'Network connection interrupted. Please check your internet connectivity and try again.';
    }
    if (msg.includes('expired') || msg.includes('token has expired')) {
      return 'This verification link has expired. Please request a fresh link.';
    }
    if (msg.includes('invalid input syntax for type uuid') || msg.includes('type uuid')) {
      return 'Unable to process address identifier. Please refresh the page and try again.';
    }
    if (msg.includes('check constraint') || msg.includes('pincode')) {
      return 'Please verify that all fields, including a valid 6-digit postal code, are correctly entered.';
    }
    if (msg.includes('row-level security') || msg.includes('permission denied')) {
      return 'You do not have authorization to modify this address record.';
    }
    if (msg.includes('foreign key') || msg.includes('profiles')) {
      return 'User profile could not be verified. Please sign in again.';
    }
    if (err.message) {
      return err.message;
    }
  }

  if (error instanceof Error) {
    const msg = error.message.toLowerCase();
    if (msg.includes('invalid input syntax for type uuid') || msg.includes('type uuid')) {
      return 'Unable to process address identifier. Please refresh the page and try again.';
    }
    return error.message;
  }

  return 'An unexpected error occurred while processing your request. Please try again.';
}

export async function loginUser(email: string, password: string): Promise<AuthUser> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) throw new Error('Authentication service is currently unavailable.');

  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  });

  if (error || !data.user) {
    throw error || new Error('Authentication failed.');
  }

  // Strictly block staff/admin accounts from logging into the Customer Storefront
  const isStaffAccount = await checkIsCurrentUserStaff(data.user.id);
  if (isStaffAccount) {
    await supabase.auth.signOut();
    throw new AdminAccountStorefrontBlockedError();
  }

  return formatAuthUser(data.user)!;
}

export async function registerUser(name: string, email: string, password: string): Promise<AuthUser> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) throw new Error('Authentication service is currently unavailable.');

  const trimmedName = name.trim();
  const trimmedEmail = email.trim();

  const { data, error } = await supabase.auth.signUp({
    email: trimmedEmail,
    password,
    options: {
      // Use /auth/verify (token_hash landing page) for cross-browser signup confirmation.
      // Confirm Signup template uses TokenHash and type=email.
      emailRedirectTo: buildAuthVerifyUrl('/account', 'email'),
      data: {
        full_name: trimmedName,
        display_name: trimmedName,
      },
    },
  });

  if (error || !data.user) {
    throw error || new Error('Registration failed.');
  }

  // Prevent registering/using an existing staff account on the storefront
  const isStaffAccount = await checkIsCurrentUserStaff(data.user.id);
  if (isStaffAccount) {
    await supabase.auth.signOut();
    throw new AdminAccountStorefrontBlockedError();
  }

  // Create or update customer profile row in public.profiles table
  try {
    await supabase.from('profiles').upsert({
      id: data.user.id,
      display_name: trimmedName,
      email: trimmedEmail,
      phone_number: '',
      account_status: 'ACTIVE',
      updated_at: new Date().toISOString(),
    });
  } catch (err) {
    console.warn('[registerUser] Profile creation error (non-fatal):', err);
  }

  return formatAuthUser(data.user)!;
}

export async function sendPasswordReset(email: string): Promise<void> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) throw new Error('Authentication service is currently unavailable.');

  const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
    // Use /auth/verify (token_hash landing page) for cross-browser recovery.
    // Supabase appends token_hash and type=recovery to this URL in the email.
    redirectTo: buildAuthVerifyUrl('/reset-password', 'recovery'),
  });

  if (error) throw error;
}

function hasRecoveryAmrClaim(accessToken: string | undefined): boolean {
  if (!accessToken) return false;
  try {
    const parts = accessToken.split('.');
    if (parts.length < 2 || !parts[1]) return false;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const jsonStr =
      typeof atob === 'function'
        ? atob(base64)
        : Buffer.from(base64, 'base64').toString('utf8');
    const payload = JSON.parse(jsonStr) as {
      amr?: Array<{ method?: string } | string>;
    };
    if (!Array.isArray(payload.amr)) return false;
    return payload.amr.some((entry) =>
      typeof entry === 'string'
        ? entry === 'recovery'
        : entry?.method === 'recovery'
    );
  } catch {
    return false;
  }
}

export async function verifyResetCode(
  _code: string,
  hasRecoveryCookie = false
): Promise<string> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) throw new Error('Authentication service is currently unavailable.');

  const [{ data: userData, error: userError }, { data: sessionData }] = await Promise.all([
    supabase.auth.getUser(),
    supabase.auth.getSession(),
  ]);

  if (userError || !userData.user) {
    throw new Error('Invalid or expired password reset session.');
  }

  const isStaff = await checkIsCurrentUserStaff(userData.user.id);
  if (isStaff) {
    await supabase.auth.signOut();
    throw new AdminAccountStorefrontBlockedError();
  }

  const hasAmrRecovery = hasRecoveryAmrClaim(sessionData.session?.access_token);
  if (!hasRecoveryCookie && !hasAmrRecovery) {
    throw new Error(
      'No active password recovery session found. Please request a new password reset link.'
    );
  }

  return userData.user.email ?? 'verified';
}

export async function confirmResetPassword(_code: string, newPassword: string): Promise<void> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) throw new Error('Authentication service is currently unavailable.');

  const { error } = await supabase.auth.updateUser({
    password: newPassword,
  });

  if (error) throw error;

  // Clear short-lived recovery cookie and sign out temporary recovery session
  // so the customer cleanly signs in with their new password.
  if (typeof fetch === 'function') {
    try {
      await fetch('/auth/verify/confirm', {
        method: 'DELETE',
        credentials: 'same-origin',
      });
    } catch {
      // Non-fatal
    }
  }
  await supabase.auth.signOut();
}

export async function resendVerificationEmail(user: AuthUser | User): Promise<void> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) throw new Error('Authentication service is currently unavailable.');
  if (!user.email) return;

  const { error } = await supabase.auth.resend({
    type: 'signup',
    email: user.email,
    options: {
      // Use /auth/verify (token_hash landing page) for cross-browser signup confirmation.
      emailRedirectTo: buildAuthVerifyUrl('/account', 'email'),
    },
  });

  if (error) throw error;
}

export async function updateCustomerEmail(newEmail: string): Promise<void> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) throw new Error('Authentication service is currently unavailable.');

  const { error } = await supabase.auth.updateUser(
    { email: newEmail.trim() },
    // Use /auth/verify (token_hash landing page) for cross-browser email change confirmation.
    { emailRedirectTo: buildAuthVerifyUrl('/account/profile', 'email_change') }
  );

  if (error) throw error;
}

export async function logoutUser(): Promise<void> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) return;
  await supabase.auth.signOut();
  recentStaffChecks.clear();
}

export async function getUserProfile(uid: string): Promise<CustomerUser | null> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) return null;

  try {
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', uid)
      .maybeSingle();

    if (profileError) {
      console.warn('[getUserProfile] Error fetching profile:', profileError.message);
      return null;
    }

    if (!profile) return null;

    // Fetch user addresses
    const { data: addressRows } = await supabase
      .from('user_addresses')
      .select('*')
      .eq('user_id', uid)
      .order('is_default', { ascending: false })
      .order('created_at', { ascending: false });

    const addresses: AddressObject[] = (addressRows ?? []).map((row) =>
      mapAddressRow(row as Record<string, unknown>)
    );

    return {
      id: profile.id,
      displayName: profile.display_name ?? '',
      phoneNumber: profile.phone_number ?? '',
      email: profile.email ?? null,
      accountStatus: (profile.account_status ?? 'ACTIVE') as CustomerAccountStatus,
      addresses,
      dpdpConsent: profile.dpdp_consent ?? undefined,
      createdAt: profile.created_at,
      updatedAt: profile.updated_at,
    };
  } catch (err) {
    console.warn('[getUserProfile] Failed to fetch customer profile:', err);
    return null;
  }
}

function mapAddressRow(row: Record<string, unknown>): AddressObject {
  return {
    id: String(row.id),
    name: String(row.name ?? ''),
    phone: String(row.phone ?? ''),
    addressLine1: String(row.address_line1 ?? ''),
    addressLine2: typeof row.address_line2 === 'string' ? row.address_line2 : undefined,
    landmark: typeof row.landmark === 'string' ? row.landmark : undefined,
    city: String(row.city ?? ''),
    state: String(row.state ?? ''),
    stateCode: typeof row.state_code === 'string' ? row.state_code : undefined,
    pincode: String(row.pincode ?? ''),
    country: (row.country === 'India' ? row.country : 'India') as 'India',
    isDefault: Boolean(row.is_default),
    addressType: (row.address_type === 'WORK' || row.address_type === 'OTHER'
      ? row.address_type
      : 'HOME') as AddressType,
  };
}

async function fetchCustomerAddresses(uid: string): Promise<AddressObject[] | null> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from('user_addresses')
    .select('*')
    .eq('user_id', uid)
    .order('is_default', { ascending: false })
    .order('created_at', { ascending: false });

  if (error) return null;
  return (data ?? []).map((row) => mapAddressRow(row as Record<string, unknown>));
}

export async function updateUserProfile(
  uid: string,
  data: Partial<Pick<CustomerUser, 'displayName' | 'phoneNumber'>>
): Promise<Partial<Pick<CustomerUser, 'displayName' | 'phoneNumber' | 'updatedAt'>>> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) throw new Error('Database service is currently unavailable.');

  const updatedAt = new Date().toISOString();
  const updates: Record<string, unknown> = {
    updated_at: updatedAt,
  };

  if (data.displayName !== undefined) {
    updates.display_name = data.displayName.trim();
  }
  if (data.phoneNumber !== undefined) {
    updates.phone_number = data.phoneNumber.trim();
  }

  const { error } = await supabase
    .from('profiles')
    .update(updates)
    .eq('id', uid);

  if (error) {
    throw new Error(error.message);
  }

  if (data.displayName) {
    try {
      await supabase.auth.updateUser({
        data: { full_name: data.displayName.trim() },
      });
    } catch {
      // Non-blocking
    }
  }

  return {
    ...(data.displayName !== undefined ? { displayName: data.displayName.trim() } : {}),
    ...(data.phoneNumber !== undefined ? { phoneNumber: data.phoneNumber.trim() } : {}),
    updatedAt,
  };
}

export async function saveAddress(uid: string, address: AddressObject): Promise<AddressObject[] | null> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) throw new Error('Database service is currently unavailable.');
  if (!uid || !UUID_REGEX.test(uid)) {
    throw new Error('User profile could not be verified. Please sign in again.');
  }

  // If new address is marked default, unset is_default on existing addresses
  if (address.isDefault) {
    await supabase
      .from('user_addresses')
      .update({ is_default: false, updated_at: new Date().toISOString() })
      .eq('user_id', uid);
  } else {
    // If user has zero existing addresses, automatically make this one default
    const { count } = await supabase
      .from('user_addresses')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', uid);

    if (count === 0) {
      address.isDefault = true;
    }
  }

  // Check if target address already exists for this user (UPDATE path vs INSERT path)
  let isExistingRecord = false;
  if (address.id && UUID_REGEX.test(address.id)) {
    const { data: existingRow } = await supabase
      .from('user_addresses')
      .select('id')
      .eq('id', address.id)
      .eq('user_id', uid)
      .maybeSingle();

    if (existingRow?.id) {
      isExistingRecord = true;
    }
  }

  if (isExistingRecord) {
    // Update existing address belonging to this user
    const { error: updateError } = await supabase
      .from('user_addresses')
      .update({
        name: address.name.trim(),
        phone: address.phone.trim(),
        address_line1: address.addressLine1.trim(),
        address_line2: address.addressLine2?.trim() || null,
        landmark: address.landmark?.trim() || null,
        city: address.city.trim(),
        state: address.state.trim(),
        state_code: address.stateCode?.trim() || null,
        pincode: address.pincode.trim(),
        country: address.country || 'India',
        is_default: address.isDefault,
        address_type: address.addressType || 'HOME',
        updated_at: new Date().toISOString(),
      })
      .eq('id', address.id)
      .eq('user_id', uid);

    if (updateError) throw new Error(updateError.message);
  } else {
    // Insert new address with guaranteed valid UUID
    const targetAddressId =
      address.id && UUID_REGEX.test(address.id) ? address.id : crypto.randomUUID();

    const { error: insertError } = await supabase
      .from('user_addresses')
      .insert({
        id: targetAddressId,
        user_id: uid,
        name: address.name.trim(),
        phone: address.phone.trim(),
        address_line1: address.addressLine1.trim(),
        address_line2: address.addressLine2?.trim() || null,
        landmark: address.landmark?.trim() || null,
        city: address.city.trim(),
        state: address.state.trim(),
        state_code: address.stateCode?.trim() || null,
        pincode: address.pincode.trim(),
        country: address.country || 'India',
        is_default: address.isDefault,
        address_type: address.addressType || 'HOME',
        updated_at: new Date().toISOString(),
      });

    if (insertError) throw new Error(insertError.message);
  }

  return fetchCustomerAddresses(uid);
}

export async function deleteAddress(uid: string, addressId: string): Promise<AddressObject[] | null> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) throw new Error('Database service is currently unavailable.');
  if (!uid || !UUID_REGEX.test(uid)) {
    throw new Error('User profile could not be verified. Please sign in again.');
  }

  // Guard against non-UUID addressId
  if (!addressId || !UUID_REGEX.test(addressId)) {
    return fetchCustomerAddresses(uid);
  }

  // Check if deleting default
  const { data: addressRow } = await supabase
    .from('user_addresses')
    .select('is_default')
    .eq('id', addressId)
    .eq('user_id', uid)
    .maybeSingle();

  const wasDefault = addressRow?.is_default ?? false;

  const { error } = await supabase
    .from('user_addresses')
    .delete()
    .eq('id', addressId)
    .eq('user_id', uid);

  if (error) throw new Error(error.message);

  // If deleted address was default, promote the first remaining address to default
  if (wasDefault) {
    const { data: remaining } = await supabase
      .from('user_addresses')
      .select('id')
      .eq('user_id', uid)
      .order('created_at', { ascending: false })
      .limit(1);

    if (remaining && remaining.length > 0 && remaining[0]) {
      await supabase
        .from('user_addresses')
        .update({ is_default: true, updated_at: new Date().toISOString() })
        .eq('id', remaining[0].id)
        .eq('user_id', uid);
    }
  }

  return fetchCustomerAddresses(uid);
}

export async function setDefaultAddress(uid: string, addressId: string): Promise<AddressObject[] | null> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) throw new Error('Database service is currently unavailable.');
  if (!uid || !UUID_REGEX.test(uid)) {
    throw new Error('User profile could not be verified. Please sign in again.');
  }

  // Guard against non-UUID addressId
  if (!addressId || !UUID_REGEX.test(addressId)) {
    return fetchCustomerAddresses(uid);
  }

  // Unset all defaults
  await supabase
    .from('user_addresses')
    .update({ is_default: false, updated_at: new Date().toISOString() })
    .eq('user_id', uid);

  // Set selected as default
  const { error } = await supabase
    .from('user_addresses')
    .update({ is_default: true, updated_at: new Date().toISOString() })
    .eq('id', addressId)
    .eq('user_id', uid);

  if (error) throw new Error(error.message);

  return fetchCustomerAddresses(uid);
}

export async function changeUserPassword(
  user: AuthUser | User,
  currentPassword: string,
  newPassword: string
): Promise<void> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) throw new Error('Authentication service is currently unavailable.');
  if (!user.email) throw new Error('User email not found.');

  // Re-authenticate
  const { error: reauthError } = await supabase.auth.signInWithPassword({
    email: user.email,
    password: currentPassword,
  });

  if (reauthError) {
    throw new Error('Current password is incorrect. Please verify and try again.');
  }

  // Update password
  const { error: updateError } = await supabase.auth.updateUser({
    password: newPassword,
  });

  if (updateError) {
    throw new Error(updateError.message);
  }
}
