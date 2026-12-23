// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Admin Customer Relations Service: Client Profiles, LTV Metrics & Account Status
// ==============================================================================

import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { writeAuditLog } from './admin-audit-helper';
import {
  buildPostgrestOrClause,
  isUuid,
  tokenizeSearchTerms,
} from '../utils/admin-table-search';

function getClient() {
  const client = getSupabaseBrowserClient();
  if (!client) {
    throw new Error('Supabase client is not available in current environment.');
  }
  return client;
}

// ------------------------------------------------------------------------------
// Domain Interfaces
// ------------------------------------------------------------------------------

export interface AdminCustomerListItem {
  id: string;
  displayName: string;
  email: string;
  phoneNumber: string;
  accountStatus: 'ACTIVE' | 'FLAGGED_RTO' | 'SUSPENDED';
  totalOrdersCount: number;
  totalSpent: number;
  lastOrderDate: string | null;
  primaryCity: string;
  primaryState: string;
  createdAt: string;
}

export interface AdminCustomerAddress {
  id: string;
  name: string;
  phone: string;
  addressLine1: string;
  addressLine2?: string;
  landmark?: string;
  city: string;
  state: string;
  pincode: string;
  country: string;
  isDefault: boolean;
  addressType: 'HOME' | 'WORK' | 'OTHER';
}

export interface AdminCustomerOrderSummary {
  id: string;
  orderNumber: string;
  createdAt: string;
  estimatedTotal: number;
  paymentStatus: string;
  orderStatus: string;
  itemsCount: number;
}

export interface AdminCustomerDetail {
  id: string;
  displayName: string;
  email: string;
  phoneNumber: string;
  accountStatus: 'ACTIVE' | 'FLAGGED_RTO' | 'SUSPENDED';
  createdAt: string;
  updatedAt: string;
  addresses: AdminCustomerAddress[];
  orders: AdminCustomerOrderSummary[];
  kpis: {
    lifetimeSpend: number;
    totalOrders: number;
    averageOrderValue: number;
    deliveredOrders: number;
    cancelledOrders: number;
    rtoOrders: number;
  };
}

export interface AdminCustomerUpdatePayload {
  displayName?: string;
  phoneNumber?: string;
  accountStatus?: 'ACTIVE' | 'FLAGGED_RTO' | 'SUSPENDED';
  notes?: string;
}

// ------------------------------------------------------------------------------
// Service API Implementations
// ------------------------------------------------------------------------------

export async function fetchAdminCustomers(filters: {
  search?: string;
  status?: string;
  page?: number;
  pageSize?: number;
} = {}): Promise<{
  customers: AdminCustomerListItem[];
  totalCount: number;
  kpis: {
    totalCustomers: number;
    activeCount: number;
    flaggedRtoCount: number;
    suspendedCount: number;
  };
}> {
  const supabase = getClient();
  const page = Math.max(1, filters.page || 1);
  const pageSize = Math.max(1, filters.pageSize || 20);
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  // Exclude any staff/admin user IDs so staff accounts never appear in Customer Management
  const { data: staffRows } = await supabase.from('staff_roles').select('user_id');
  const staffUserIds = (staffRows || [])
    .map((r: { user_id: string }) => r.user_id)
    .filter(Boolean);
  const staffIdSet = new Set(staffUserIds);

  let query = supabase
    .from('profiles')
    .select('*', { count: 'exact' })
    .order('created_at', { ascending: false });

  if (staffUserIds.length > 0) {
    query = query.not('id', 'in', `(${staffUserIds.join(',')})`);
  }

  if (filters.status && filters.status !== 'ALL') {
    query = query.eq('account_status', filters.status);
  }

  if (filters.search && filters.search.trim() !== '') {
    const tokens = tokenizeSearchTerms(filters.search);
    const textFields = ['display_name', 'email', 'phone_number', 'account_status'];
    for (const token of tokens) {
      if (isUuid(token)) {
        query = query.or(`id.eq.${token},${buildPostgrestOrClause(textFields, token)}`);
      } else {
        const clause = buildPostgrestOrClause(textFields, token);
        if (clause) query = query.or(clause);
      }
    }
  }

  query = query.order('id', { ascending: false });

  const { data: profiles, count, error } = await query.range(from, to);

  if (error) {
    console.error('[AdminCustomerService] fetchAdminCustomers error:', error);
    throw new Error(`Failed to load customer profiles: ${error.message}`);
  }

  const profileRows = (profiles || []).filter((p) => !staffIdSet.has(p.id));
  const customerIds = profileRows.map((p) => p.id);

  // Fetch orders and primary addresses for these customers to calculate metrics
  let customerOrdersMap = new Map<string, { totalSpent: number; orderCount: number; lastOrderDate: string | null }>();
  let customerAddressMap = new Map<string, { city: string; state: string }>();

  if (customerIds.length > 0) {
    const { data: rawOrders } = await supabase
      .from('orders')
      .select('customer_id, estimated_total, payment_status, created_at')
      .in('customer_id', customerIds);

    (rawOrders || []).forEach((o: any) => {
      const cid = o.customer_id;
      if (!cid) return;
      const prev = customerOrdersMap.get(cid) || { totalSpent: 0, orderCount: 0, lastOrderDate: null };
      const amount = o.payment_status === 'PAID' ? Number(o.estimated_total || 0) : 0;
      prev.totalSpent += amount;
      prev.orderCount += 1;
      if (!prev.lastOrderDate || new Date(o.created_at) > new Date(prev.lastOrderDate)) {
        prev.lastOrderDate = o.created_at;
      }
      customerOrdersMap.set(cid, prev);
    });

    const { data: rawAddrs } = await supabase
      .from('user_addresses')
      .select('user_id, city, state, is_default')
      .in('user_id', customerIds);

    (rawAddrs || []).forEach((a: any) => {
      const uid = a.user_id;
      if (!customerAddressMap.has(uid) || a.is_default) {
        customerAddressMap.set(uid, { city: a.city, state: a.state });
      }
    });
  }

  const customers: AdminCustomerListItem[] = profileRows.map((p: any) => {
    const metrics = customerOrdersMap.get(p.id) || { totalSpent: 0, orderCount: 0, lastOrderDate: null };
    const loc = customerAddressMap.get(p.id) || { city: 'Mumbai', state: 'Maharashtra' };

    return {
      id: p.id,
      displayName: p.display_name || 'Valued Patron',
      email: p.email || '—',
      phoneNumber: p.phone_number || '—',
      accountStatus: p.account_status || 'ACTIVE',
      totalOrdersCount: metrics.orderCount,
      totalSpent: metrics.totalSpent,
      lastOrderDate: metrics.lastOrderDate,
      primaryCity: loc.city,
      primaryState: loc.state,
      createdAt: p.created_at,
    };
  });

  // Fetch KPI totals (excluding staff identities)
  let statusQuery = supabase.from('profiles').select('id, account_status');
  if (staffUserIds.length > 0) {
    statusQuery = statusQuery.not('id', 'in', `(${staffUserIds.join(',')})`);
  }
  const { data: allStatuses } = await statusQuery;
  const allRows = (allStatuses || []).filter((row) => !staffIdSet.has(row.id));
  const totalCustomers = allRows.length;
  let activeCount = 0;
  let flaggedRtoCount = 0;
  let suspendedCount = 0;

  for (const row of allRows) {
    if (row.account_status === 'ACTIVE') activeCount++;
    else if (row.account_status === 'FLAGGED_RTO') flaggedRtoCount++;
    else if (row.account_status === 'SUSPENDED') suspendedCount++;
  }

  return {
    customers,
    totalCount: count || customers.length,
    kpis: {
      totalCustomers,
      activeCount,
      flaggedRtoCount,
      suspendedCount,
    },
  };
}

export async function fetchAdminCustomerById(customerId: string): Promise<AdminCustomerDetail | null> {
  const supabase = getClient();

  // Strictly block staff profiles from customer inspection
  const { data: staffCheck } = await supabase
    .from('staff_roles')
    .select('id')
    .eq('user_id', customerId)
    .maybeSingle();
  if (staffCheck) {
    return null;
  }

  // 1. Fetch Profile
  const { data: p, error: profileErr } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', customerId)
    .maybeSingle();

  if (profileErr || !p) {
    console.warn('[AdminCustomerService] Customer profile not found:', customerId, profileErr);
    return null;
  }

  // 2. Fetch Addresses
  const { data: rawAddrs } = await supabase
    .from('user_addresses')
    .select('*')
    .eq('user_id', customerId)
    .order('is_default', { ascending: false });

  const addresses: AdminCustomerAddress[] = (rawAddrs || []).map((a: any) => ({
    id: a.id,
    name: a.name,
    phone: a.phone,
    addressLine1: a.address_line1,
    addressLine2: a.address_line2,
    landmark: a.landmark,
    city: a.city,
    state: a.state,
    pincode: a.pincode,
    country: a.country || 'India',
    isDefault: Boolean(a.is_default),
    addressType: a.address_type || 'HOME',
  }));

  // 3. Fetch Orders placed by this customer
  const { data: rawOrders } = await supabase
    .from('orders')
    .select('id, items, estimated_total, payment_status, order_status, created_at')
    .eq('customer_id', customerId)
    .order('created_at', { ascending: false });

  let lifetimeSpend = 0;
  let deliveredOrders = 0;
  let cancelledOrders = 0;
  let rtoOrders = 0;

  const orders: AdminCustomerOrderSummary[] = (rawOrders || []).map((o: any) => {
    const rawItems = Array.isArray(o.items) ? o.items : [];
    const itemsCount = rawItems.reduce((acc: number, it: any) => acc + (Number(it.quantity) || 1), 0);
    const total = Number(o.estimated_total) || 0;

    if (o.payment_status === 'PAID') {
      lifetimeSpend += total;
    }

    if (o.order_status === 'DELIVERED') deliveredOrders++;
    else if (o.order_status === 'CANCELLED') cancelledOrders++;
    else if (o.order_status === 'RTO_INITIATED' || o.order_status === 'RTO_DELIVERED') rtoOrders++;

    return {
      id: o.id,
      orderNumber: `ORD-${o.id.slice(0, 8).toUpperCase()}`,
      createdAt: o.created_at,
      estimatedTotal: total,
      paymentStatus: o.payment_status || 'PENDING',
      orderStatus: o.order_status || 'PENDING_PAYMENT',
      itemsCount,
    };
  });

  const totalOrders = orders.length;
  const averageOrderValue = totalOrders > 0 ? Math.round(lifetimeSpend / totalOrders) : 0;

  return {
    id: p.id,
    displayName: p.display_name || 'Valued Patron',
    email: p.email || '—',
    phoneNumber: p.phone_number || '—',
    accountStatus: p.account_status || 'ACTIVE',
    createdAt: p.created_at,
    updatedAt: p.updated_at,
    addresses,
    orders,
    kpis: {
      lifetimeSpend,
      totalOrders,
      averageOrderValue,
      deliveredOrders,
      cancelledOrders,
      rtoOrders,
    },
  };
}

export async function updateAdminCustomer(
  customerId: string,
  payload: AdminCustomerUpdatePayload
): Promise<{ success: boolean; customerId: string }> {
  const supabase = getClient();

  const updateFields: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (payload.displayName !== undefined) {
    updateFields.display_name = payload.displayName.trim();
  }

  if (payload.phoneNumber !== undefined) {
    updateFields.phone_number = payload.phoneNumber.trim();
  }

  if (payload.accountStatus !== undefined) {
    updateFields.account_status = payload.accountStatus;
  }

  const { data, error: updateErr } = await supabase
    .from('profiles')
    .update(updateFields)
    .eq('id', customerId)
    .select('id');

  if (updateErr) {
    console.error('[AdminCustomerService] updateAdminCustomer error:', updateErr);
    throw new Error(`Failed to update customer profile: ${updateErr.message}`);
  }

  if (!data || data.length === 0) {
    throw new Error('RLS Permission Policy Blocker: The current PostgreSQL Row Level Security policy "profiles_update_own" allows users to edit only their own profile. Please apply migration 20261124000002 to grant staff permission to update customer profiles.');
  }

  // Audit log
  await writeAuditLog(
    supabase,
    'CUSTOMER_EDIT',
    'CUSTOMER',
    customerId,
    {
      updatedFields: Object.keys(updateFields),
      accountStatus: payload.accountStatus,
      notes: payload.notes,
    }
  );

  return { success: true, customerId };
}
