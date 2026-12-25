// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Admin Settings, Staff Administration, RBAC & Security Audit Trail Service
// ==============================================================================

import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import type { StaffRole, Permission } from '@/types';
import {
  INDIA_STATES_AND_UTS,
  type IndiaStateShippingRate,
} from '@/lib/shipping/india-shipping';
import { validateGlobalPriceAdjustment } from '@/lib/pricing/global-price-adjustment';
import {
  DEFAULT_PROMO_BAR_BG,
  DEFAULT_PROMO_BAR_TEXT,
  isValidHexColor,
  normalizePromoBarSettings,
  sanitizePromoBarUrl,
} from '@/lib/storefront/promo-bar';
import {
  RESERVED_SYSTEM_ROLE_NAMES,
  normalizeCustomRoleKey,
  resolveEffectivePermissions,
  sanitizeCustomRolePermissions,
  type StaffRoleRowLike,
} from '@/lib/rbac/admin-permissions';
import {
  getGstStateByCode,
  validateGstStatePair,
  validateGstin,
  type GstRegistrationType,
} from '@/lib/gst/gst-engine';
import { writeAuditLog } from './admin-audit-helper';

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

export interface GeneralSettings {
  storeName: string;
  tagline: string;
  logoUrl?: string;
  supportEmail: string;
  supportPhone: string;
  whatsappSupportNumber?: string;
  address: string;
  operatingHours: string;
  currency: 'INR';
  timezone: string;
  maintenanceMode: boolean;
  dpoName: string;
  dpoEmail: string;
  globalPriceAdjustmentPercent?: number;
  promoBarEnabled?: boolean;
  promoBarMessage?: string;
  promoBarCtaLabel?: string;
  promoBarCtaUrl?: string;
  promoBarBgColor?: string;
  promoBarTextColor?: string;
}

export interface TaxSettings {
  gstin: string;
  legalBusinessName: string;
  registeredState: string;
  stateCode: string;
  registrationType?: GstRegistrationType;
  financialYear?: string;
  invoicePrefix: string;
  invoiceNumberFormat?: string;
  invoiceDisplayName?: string;
  invoiceBusinessAddress?: string;
  nextInvoiceNumber: number;
  defaultGstRate: number; // e.g. 0.12
  apparelLowThreshold: number; // e.g. 1000
  apparelLowRate: number; // e.g. 0.05
  apparelStandardRate: number; // e.g. 0.12
  pricesIncludeTax: boolean;
  authorizedSignatoryName?: string;
  signatureImageUrl?: string;
  hsnSummary: { category: string; hsn: string; rate: number }[];
}

export interface ShippingSettings {
  freeShippingThreshold: number; // e.g. 1500
  standardShippingFee: number;
  maxShippingCap: number; // e.g. 250
  weightSlabGrams: number; // e.g. 500
  expressDeliverySurcharge: number;
  standardDeliveryTimeline: string;
  expressDeliveryTimeline: string;
  returnWindowDays: number;
  qcWindowDays: number;
  courierPartners: string[];
  primaryVaultAddress: string;
}

export interface PaymentSettings {
  gatewayProvider: string;
  environmentMode: 'TEST' | 'LIVE';
  keyId: string;
  autoCapture: boolean;
  captureTimeoutMinutes: number;
  webhookEndpoint: string;
  acceptedMethods: string[];
  refundSla: string;
  codEnabled: boolean;
}

export interface CustomRoleRecord {
  id: string;
  roleKey: string;
  name: string;
  description: string;
  permissions: Permission[];
  isActive: boolean;
  assignedStaffCount: number;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface StaffAccountItem {
  id: string;
  userId: string;
  email: string;
  name: string;
  role: StaffRole;
  customRoleId?: string | null;
  customRoleName?: string | null;
  customRoleKey?: string | null;
  permissions: Permission[];
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLogItem {
  id: string;
  userId: string | null;
  actorRole?: string;
  staffEmail: string;
  action: string;
  entityType: string;
  entityId: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}

export interface RoleDefinition {
  role: StaffRole;
  title: string;
  description: string;
  badgeColor: string;
  permissions: Permission[];
  coreResponsibilities: string[];
}

// ------------------------------------------------------------------------------
// Default Fallbacks
// ------------------------------------------------------------------------------

export const DEFAULT_GENERAL_SETTINGS: GeneralSettings = {
  storeName: 'Elavin Fashion Hub',
  tagline: 'Refined Women’s Couture & Contemporary Silhouettes',
  logoUrl: '',
  supportEmail: 'concierge@elavinfashionhub.com',
  supportPhone: '+91 22 6900 4800',
  whatsappSupportNumber: '',
  address: 'Elavin House, 42 Altamount Road, Cumballa Hill, Mumbai, MH 400026, India',
  operatingHours: 'Monday – Saturday, 10:00 AM – 7:00 PM IST',
  currency: 'INR',
  timezone: 'Asia/Kolkata',
  maintenanceMode: false,
  dpoName: 'Priya V. Sharma, Head of Governance',
  dpoEmail: 'privacy@elavinfashionhub.com',
  globalPriceAdjustmentPercent: 0,
  promoBarEnabled: false,
  promoBarMessage: '',
  promoBarCtaLabel: '',
  promoBarCtaUrl: '',
  promoBarBgColor: DEFAULT_PROMO_BAR_BG,
  promoBarTextColor: DEFAULT_PROMO_BAR_TEXT,
};

export const DEFAULT_TAX_SETTINGS: TaxSettings = {
  gstin: '27AADCE1234F1Z5',
  legalBusinessName: 'ELAVIN FASHION HUB PRIVATE LIMITED',
  registeredState: 'Maharashtra',
  stateCode: '27',
  registrationType: 'REGULAR',
  financialYear: '2026-27',
  invoicePrefix: 'ELAVIN/2026-27/',
  invoiceNumberFormat: '{PREFIX}{SEQ:6}',
  invoiceDisplayName: '',
  invoiceBusinessAddress: '',
  nextInvoiceNumber: 1042,
  defaultGstRate: 0.12,
  apparelLowThreshold: 1000,
  apparelLowRate: 0.05,
  apparelStandardRate: 0.12,
  pricesIncludeTax: true,
  hsnSummary: [
    { category: 'Dresses & Gowns', hsn: '6204', rate: 0.12 },
    { category: 'Kurtas & Ethnic Sets', hsn: '6211', rate: 0.12 },
    { category: 'Tops & Silk Shirts', hsn: '6206', rate: 0.12 },
    { category: 'Trousers & Skirts', hsn: '6204', rate: 0.12 },
    { category: 'Accessories & Belts', hsn: '4203', rate: 0.18 },
  ],
};

export const DEFAULT_SHIPPING_SETTINGS: ShippingSettings = {
  freeShippingThreshold: 1500,
  standardShippingFee: 0,
  maxShippingCap: 250,
  weightSlabGrams: 500,
  expressDeliverySurcharge: 500,
  standardDeliveryTimeline: '3 – 5 Business Days Pan-India',
  expressDeliveryTimeline: '1 – 2 Business Days (Metro Express)',
  returnWindowDays: 7,
  qcWindowDays: 2,
  courierPartners: ['Blue Dart Apex', 'Delhivery Surface & Express', 'Speed Post India (Remote)'],
  primaryVaultAddress: 'Elavin Fashion Hub Central Vault, Unit 4B, Peninsula Business Park, Lower Parel, Mumbai 400013',
};

export const DEFAULT_PAYMENT_SETTINGS: PaymentSettings = {
  gatewayProvider: 'Razorpay Enterprise',
  environmentMode: 'TEST',
  keyId: 'rzp_test_ElavinLive2026',
  autoCapture: true,
  captureTimeoutMinutes: 10,
  webhookEndpoint: 'https://oiagnrfirvhvvjzlnvbo.supabase.co/functions/v1/razorpay-webhook',
  acceptedMethods: [
    'UPI (Google Pay, PhonePe, Paytm, BHIM)',
    'Credit Cards (Visa, Mastercard, RuPay, Amex)',
    'Debit Cards (All Major Indian Banks)',
    'Net Banking (50+ Banks)',
    'Concierge Bank Transfer',
  ],
  refundSla: '5 – 7 Business Days to Original Payment Source',
  codEnabled: false,
};

// ------------------------------------------------------------------------------
// Authoritative Pre-defined Role Definitions & Permissions Dictionary
// ------------------------------------------------------------------------------

export const ALL_ROLES_CATALOG: RoleDefinition[] = [
  {
    role: 'SuperAdmin',
    title: 'Super Administrator',
    description: 'Unrestricted enterprise administrative authority across all modules, finances, staff accounts, and infrastructure.',
    badgeColor: '#141413',
    permissions: [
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
    ],
    coreResponsibilities: [
      'Complete operational, financial, and security governance',
      'Staff account invitations and role allocations',
      'Statutory GST and corporate store configuration overrides',
      'Privileged refunds execution and financial settlements'
    ],
  },
  {
    role: 'ProductManager',
    title: 'Product & Merchandising Manager',
    description: 'Oversees luxury apparel catalog, silhouettes, lookbook collections, categories, and published merchandising.',
    badgeColor: '#706E6B',
    permissions: [
      'DASHBOARD_VIEW', 'PRODUCT_VIEW', 'PRODUCT_CREATE', 'PRODUCT_UPDATE', 'PRODUCT_PUBLISH',
      'CATEGORY_MANAGE', 'COLLECTION_MANAGE', 'REVIEW_VIEW', 'REVIEW_MODERATE', 'REPORT_VIEW'
    ],
    coreResponsibilities: [
      'New garment SKU onboarding and editorial asset management',
      'Lookbook collection seasonal launches and category hierarchies',
      'Luxury customer review moderation and publishing'
    ],
  },
  {
    role: 'InventoryManager',
    title: 'Vault & Inventory Manager',
    description: 'Manages physical warehouse vault stock, size breakdown allocations, safety stock, and stock adjustments.',
    badgeColor: '#9E8975',
    permissions: [
      'DASHBOARD_VIEW', 'INVENTORY_VIEW', 'INVENTORY_ADJUST', 'INVENTORY_RECONCILE',
      'WAREHOUSE_MANAGE', 'PRODUCT_VIEW', 'REPORT_VIEW'
    ],
    coreResponsibilities: [
      'Daily vault counts, safety stock threshold maintenance',
      'Stock adjustments with mandatory audit reason logging',
      'Size matrix allocation and stock movement reconciliation'
    ],
  },
  {
    role: 'OrderManager',
    title: 'Sales Operations & Fulfillment Manager',
    description: 'Controls order pipeline from confirmation through allocation, hand-packing, and manual courier AWB recording.',
    badgeColor: '#141413',
    permissions: [
      'DASHBOARD_VIEW', 'ORDER_VIEW', 'ORDER_UPDATE_STATUS', 'ORDER_DISPATCH',
      'SHIPPING_VIEW', 'SHIPPING_AWB_RECORD', 'MANIFEST_GENERATE', 'CUSTOMER_VIEW'
    ],
    coreResponsibilities: [
      'Order fulfillment progression (CONFIRMED -> ALLOCATED -> PACKED -> SHIPPED)',
      'Blue Dart / Delhivery courier AWB manual entry and manifest generation',
      'Customer delivery coordination and dispatch SLA adherence'
    ],
  },
  {
    role: 'FinanceManager',
    title: 'Finance & Accounts Manager',
    description: 'Audits gateway settlements, Rule 46 GST tax invoice compliance, refund authorizations, and financial P&L.',
    badgeColor: '#141413',
    permissions: [
      'DASHBOARD_VIEW', 'PAYMENT_VIEW', 'PAYMENT_RECONCILE', 'PAYMENT_REFUND_EXECUTE',
      'FINANCE_REPORT_VIEW', 'GST_EXPORT', 'PNL_VIEW', 'REPORT_VIEW', 'REPORT_EXPORT'
    ],
    coreResponsibilities: [
      'Razorpay payment gateway daily reconciliation',
      'Customer refund payout execution after QC approval',
      'Monthly CGST & SGST tax return compilation and P&L audit'
    ],
  },
  {
    role: 'MarketingManager',
    title: 'Marketing & Campaigns Manager',
    description: 'Manages promotional coupon issuance, sales discount campaigns, and storefront banner merchandising.',
    badgeColor: '#9E8975',
    permissions: [
      'DASHBOARD_VIEW', 'COUPON_VIEW', 'COUPON_CREATE', 'COUPON_UPDATE', 'COUPON_DELETE',
      'MARKETING_MANAGE', 'CMS_VIEW', 'CMS_EDIT', 'CMS_PUBLISH', 'REPORT_VIEW'
    ],
    coreResponsibilities: [
      'Promotional voucher codes, percentage caps, and usage quotas',
      'Seasonal sale campaigns and storefront hero banners',
      'Marketing conversion telemetry and campaign attribution'
    ],
  },
  {
    role: 'ProcurementManager',
    title: 'Procurement & Mill Sourcing Manager',
    description: 'Oversees artisan fabric suppliers, purchase order issuance, and incoming goods receipt (GRN) inspections.',
    badgeColor: '#706E6B',
    permissions: [
      'DASHBOARD_VIEW', 'PROCUREMENT_VIEW', 'PROCUREMENT_CREATE', 'PROCUREMENT_APPROVE',
      'PROCUREMENT_RECEIVE', 'SUPPLIER_PAYMENT_RECORD', 'INVENTORY_VIEW', 'REPORT_VIEW'
    ],
    coreResponsibilities: [
      'Artisan weaving mill vendor registry and payment terms',
      'Purchase order creation and delivery milestone tracking',
      'Goods receipt notes (GRN) and incoming fabric QC intake'
    ],
  },
  {
    role: 'CustomerSupport',
    title: 'Concierge & Client Relations Officer',
    description: 'Supports luxury shoppers, inspects return requests, facilitates size exchanges, and adds patron care notes.',
    badgeColor: '#9E8975',
    permissions: [
      'DASHBOARD_VIEW', 'CUSTOMER_VIEW', 'CUSTOMER_NOTE_CREATE', 'ORDER_VIEW',
      'RETURN_VIEW', 'RETURN_REVIEW', 'RETURN_QC_INSPECT', 'EXCHANGE_MANAGE',
      'REVIEW_VIEW', 'REVIEW_REPLY'
    ],
    coreResponsibilities: [
      'Patron inquiries and concierge telephone assistance',
      'Return request initial review and customer stated defect verification',
      'Size exchange swaps and customer profile notes'
    ],
  },
  {
    role: 'Analyst',
    title: 'Business Intelligence Analyst',
    description: 'Read-only business intelligence access across sales, orders, products, inventory valuation, and patrons.',
    badgeColor: '#706E6B',
    permissions: [
      'DASHBOARD_VIEW', 'REPORT_VIEW', 'REPORT_EXPORT', 'PRODUCT_VIEW',
      'INVENTORY_VIEW', 'ORDER_VIEW', 'CUSTOMER_VIEW'
    ],
    coreResponsibilities: [
      'Commercial sales velocity analysis and sizing demand trends',
      'Vault inventory aging and depletion telemetry',
      'Exporting sanitized CSV datasets for executive reviews'
    ],
  },
];

// ------------------------------------------------------------------------------
// 1. Store Settings Service Functions
// ------------------------------------------------------------------------------

export async function fetchStoreSettings<T>(key: 'general' | 'tax' | 'shipping' | 'payments'): Promise<T> {
  const supabase = getClient();

  const { data, error } = await supabase
    .from('store_settings')
    .select('key, value, updated_at')
    .eq('key', key)
    .maybeSingle();

  if (error) {
    console.warn(`[AdminSettings] Failed to fetch settings for '${key}', using defaults:`, error);
  }

  let defaults: any;
  if (key === 'general') defaults = DEFAULT_GENERAL_SETTINGS;
  else if (key === 'tax') defaults = DEFAULT_TAX_SETTINGS;
  else if (key === 'shipping') defaults = DEFAULT_SHIPPING_SETTINGS;
  else defaults = DEFAULT_PAYMENT_SETTINGS;

  if (data?.value && typeof data.value === 'object') {
    const val = data.value as Record<string, unknown>;
    return {
      ...defaults,
      ...val,
      ...(key === 'tax' ? {
        hsnSummary: Array.isArray(val.hsnSummary) && val.hsnSummary.length > 0
          ? val.hsnSummary
          : DEFAULT_TAX_SETTINGS.hsnSummary,
      } : {}),
      ...(key === 'shipping' ? {
        courierPartners: Array.isArray(val.courierPartners) && val.courierPartners.length > 0
          ? val.courierPartners
          : DEFAULT_SHIPPING_SETTINGS.courierPartners,
      } : {}),
      ...(key === 'payments' ? {
        acceptedMethods: Array.isArray(val.acceptedMethods) && val.acceptedMethods.length > 0
          ? val.acceptedMethods
          : DEFAULT_PAYMENT_SETTINGS.acceptedMethods,
      } : {}),
    } as T;
  }

  // Return authoritative defaults
  return defaults as T;
}

export async function updateStoreSettings<T>(
  key: 'general' | 'tax' | 'shipping' | 'payments',
  value: T,
  staffUserId?: string
): Promise<void> {
  const supabase = getClient();

  let sanitizedValue = value as Record<string, unknown>;
  if (key === 'general') {
    if ('globalPriceAdjustmentPercent' in sanitizedValue) {
      const check = validateGlobalPriceAdjustment(sanitizedValue.globalPriceAdjustmentPercent);
      if (!check.valid) {
        throw new Error(check.error || 'Invalid global price adjustment percentage.');
      }
      sanitizedValue = {
        ...sanitizedValue,
        globalPriceAdjustmentPercent: check.value,
      };
    }

    const rawCtaUrl =
      typeof sanitizedValue.promoBarCtaUrl === 'string' ? sanitizedValue.promoBarCtaUrl.trim() : '';
    if (rawCtaUrl && !sanitizePromoBarUrl(rawCtaUrl)) {
      throw new Error(
        'Promotion bar link URL must be a relative path (e.g. /collections/new-arrivals) or an https:// / http:// URL.'
      );
    }

    const rawBg =
      typeof sanitizedValue.promoBarBgColor === 'string' ? sanitizedValue.promoBarBgColor.trim() : '';
    if (rawBg && !isValidHexColor(rawBg)) {
      throw new Error('Promotion bar background color must be a valid HEX color (e.g. #141413).');
    }

    const rawText =
      typeof sanitizedValue.promoBarTextColor === 'string' ? sanitizedValue.promoBarTextColor.trim() : '';
    if (rawText && !isValidHexColor(rawText)) {
      throw new Error('Promotion bar text color must be a valid HEX color (e.g. #FBFBF9).');
    }

    const promo = normalizePromoBarSettings(sanitizedValue);
    sanitizedValue = {
      ...sanitizedValue,
      promoBarEnabled: promo.enabled,
      promoBarMessage: promo.message,
      promoBarCtaLabel: promo.ctaLabel,
      promoBarCtaUrl: promo.ctaUrl,
      promoBarBgColor: promo.bgColor,
      promoBarTextColor: promo.textColor,
    };
  }

  if (key === 'tax') {
    const gstinRaw = typeof sanitizedValue.gstin === 'string' ? sanitizedValue.gstin.trim().toUpperCase() : '';
    const stateCodeRaw = typeof sanitizedValue.stateCode === 'string' ? sanitizedValue.stateCode.trim().padStart(2, '0') : '';
    const stateNameRaw = typeof sanitizedValue.registeredState === 'string' ? sanitizedValue.registeredState.trim() : '';

    const gstinCheck = validateGstin(gstinRaw, stateCodeRaw || undefined);
    if (!gstinCheck.valid) {
      throw new Error(gstinCheck.error || 'Invalid GSTIN.');
    }
    const stateCheck = validateGstStatePair(stateNameRaw, stateCodeRaw);
    if (!stateCheck.valid) {
      throw new Error(stateCheck.error || 'Registered state does not match state code.');
    }
    const officialState = getGstStateByCode(stateCodeRaw);
    sanitizedValue = {
      ...sanitizedValue,
      gstin: gstinRaw,
      stateCode: officialState ? officialState.code : stateCodeRaw,
      registeredState: officialState ? officialState.name : stateNameRaw,
    };
  }

  const payload = {
    key,
    value: sanitizedValue,
    updated_at: new Date().toISOString(),
    updated_by: staffUserId || null,
  };

  const { error } = await supabase
    .from('store_settings')
    .upsert(payload, { onConflict: 'key' });

  if (error) {
    console.error(`[AdminSettings] Failed to update settings for '${key}':`, error);
    if (error.code === 'PGRST205' || error.code === '42P01') {
      throw new Error(`Database schema blocker: Table "public.store_settings" is not provisioned on remote Supabase. Please apply pending migration 20261124000002.`);
    }
    throw new Error(`Unable to save ${key} settings: ${error.message}`);
  }

  // Record Audit Log (via secure RPC — SEC-01 fix)
  await writeAuditLog(
    supabase,
    `STORE_SETTINGS_UPDATE_${key.toUpperCase()}`,
    'store_settings',
    key,
    {
      updatedKey: key,
      ...(key === 'general' && 'globalPriceAdjustmentPercent' in sanitizedValue
        ? { globalPriceAdjustmentPercent: sanitizedValue.globalPriceAdjustmentPercent }
        : {}),
      timestamp: new Date().toISOString(),
    }
  );
}

// ------------------------------------------------------------------------------
// 2. Staff Accounts Management Functions
// ------------------------------------------------------------------------------

export async function fetchStaffAccounts(filters?: {
  search?: string;
  role?: string;
  isActive?: boolean;
}): Promise<StaffAccountItem[]> {
  const supabase = getClient();

  let query = supabase
    .from('staff_roles')
    .select('id, user_id, role, permissions, is_active, custom_role_id, created_at, updated_at, custom_roles ( id, name, role_key, permissions, is_active )');

  if (filters?.role && filters.role !== 'ALL') {
    if (filters.role.startsWith('CUSTOM:')) {
      query = query.eq('custom_role_id', filters.role.slice('CUSTOM:'.length));
    } else {
      query = query.eq('role', filters.role).is('custom_role_id', null);
    }
  }

  if (filters?.isActive !== undefined) {
    query = query.eq('is_active', filters.isActive);
  }

  const { data: rolesData, error: rolesError } = await query.order('created_at', { ascending: false });

  if (rolesError) {
    console.error('[AdminSettings] Error fetching staff accounts:', rolesError);
    throw new Error('Unable to load staff directory.');
  }

  const staffRoles = rolesData || [];
  if (staffRoles.length === 0) return [];

  // Fetch profiles for users
  const userIds = staffRoles.map((r) => r.user_id).filter(Boolean);
  const { data: profilesData } = await supabase
    .from('profiles')
    .select('id, display_name, phone_number, email')
    .in('id', userIds);

  const profileMap = new Map<string, { name: string; phone: string; email: string }>();
  if (profilesData) {
    for (const p of profilesData) {
      profileMap.set(p.id, {
        name: p.display_name || '',
        phone: p.phone_number || '',
        email: p.email || '',
      });
    }
  }

  // Construct staff list
  let items: StaffAccountItem[] = staffRoles.map((r) => {
    const p = profileMap.get(r.user_id);
    const resolved = resolveEffectivePermissions(r as unknown as StaffRoleRowLike);
    const resolvedEmail = p?.email || `staff.${r.role.toLowerCase()}@elavinfashionhub.com`;
    return {
      id: r.id,
      userId: r.user_id,
      email: resolvedEmail,
      name: p?.name || `Elavin ${resolved.customRoleName || r.role}`,
      role: r.role as StaffRole,
      customRoleId: resolved.customRoleId,
      customRoleName: resolved.customRoleName,
      customRoleKey: resolved.customRoleKey,
      permissions: resolved.permissions,
      isActive: r.is_active !== false,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    };
  });

  if (filters?.search && filters.search.trim().length > 0) {
    const s = filters.search.toLowerCase().trim();
    items = items.filter(
      (it) =>
        it.name.toLowerCase().includes(s) ||
        it.email.toLowerCase().includes(s) ||
        it.role.toLowerCase().includes(s) ||
        (it.customRoleName ?? '').toLowerCase().includes(s)
    );
  }

  return items;
}

export async function updateStaffRoleAndPermissions(
  staffId: string,
  role: StaffRole,
  permissions: Permission[],
  _staffUserId?: string,
  customRoleId?: string | null
): Promise<void> {
  const supabase = getClient();

  let updatePayload: Record<string, unknown>;
  if (customRoleId) {
    const { data: cr, error: crError } = await supabase
      .from('custom_roles')
      .select('id, name, permissions, is_active')
      .eq('id', customRoleId)
      .maybeSingle();

    if (crError || !cr || cr.is_active !== true) {
      throw new Error('Selected custom role does not exist or is inactive.');
    }

    const safePerms = sanitizeCustomRolePermissions(
      Array.isArray(cr.permissions) ? (cr.permissions as string[]) : []
    );

    updatePayload = {
      role: 'Staff',
      custom_role_id: cr.id,
      permissions: safePerms,
      updated_at: new Date().toISOString(),
    };
  } else {
    updatePayload = {
      role,
      custom_role_id: null,
      permissions,
      updated_at: new Date().toISOString(),
    };
  }

  const { error } = await supabase
    .from('staff_roles')
    .update(updatePayload)
    .eq('id', staffId);

  if (error) {
    console.error('[AdminSettings] Failed to update staff role:', error);
    throw new Error(`Unable to update staff privileges: ${error.message}`);
  }

  // Audit Log (via secure RPC — SEC-01 fix)
  await writeAuditLog(
    supabase,
    'STAFF_ROLE_UPDATE',
    'staff_roles',
    staffId,
    {
      newRole: customRoleId ? 'Staff' : role,
      customRoleId: customRoleId ?? null,
      permissionsCount: Array.isArray(updatePayload.permissions)
        ? updatePayload.permissions.length
        : permissions.length,
    }
  );
}

// ------------------------------------------------------------------------------
// 2b. Custom Staff Roles CRUD (SuperAdmin only at RLS level)
// ------------------------------------------------------------------------------

function mapCustomRoleRow(row: Record<string, unknown>, assignedCount: number): CustomRoleRecord {
  return {
    id: String(row.id),
    roleKey: String(row.role_key ?? ''),
    name: String(row.name ?? ''),
    description: typeof row.description === 'string' ? row.description : '',
    permissions: sanitizeCustomRolePermissions(
      Array.isArray(row.permissions) ? (row.permissions as string[]) : []
    ),
    isActive: row.is_active === true,
    assignedStaffCount: assignedCount,
    createdBy: typeof row.created_by === 'string' ? row.created_by : null,
    createdAt: String(row.created_at ?? ''),
    updatedAt: String(row.updated_at ?? ''),
  };
}

export async function fetchCustomRoles(): Promise<CustomRoleRecord[]> {
  const supabase = getClient();

  const [{ data: roles, error }, { data: staffRows }] = await Promise.all([
    supabase
      .from('custom_roles')
      .select('id, role_key, name, description, permissions, is_active, created_by, created_at, updated_at')
      .order('created_at', { ascending: false }),
    supabase
      .from('staff_roles')
      .select('custom_role_id')
      .not('custom_role_id', 'is', null),
  ]);

  if (error) {
    console.error('[AdminSettings] Failed to fetch custom roles:', error);
    throw new Error('Unable to load custom roles from database.');
  }

  const counts = new Map<string, number>();
  for (const row of staffRows ?? []) {
    const cid = row.custom_role_id ? String(row.custom_role_id) : '';
    if (cid) counts.set(cid, (counts.get(cid) ?? 0) + 1);
  }

  return (roles ?? []).map((row) =>
    mapCustomRoleRow(row as Record<string, unknown>, counts.get(String(row.id)) ?? 0)
  );
}

export interface CustomRoleInput {
  name: string;
  description?: string;
  permissions: Permission[];
  isActive?: boolean;
}

export async function createCustomRole(
  input: CustomRoleInput,
  actorUserId?: string
): Promise<CustomRoleRecord> {
  const supabase = getClient();
  const cleanName = input.name.trim();
  if (cleanName.length < 2 || cleanName.length > 60) {
    throw new Error('Role name must be between 2 and 60 characters.');
  }

  const roleKey = normalizeCustomRoleKey(cleanName);
  if (!/^[A-Z][A-Z0-9_]{1,49}$/.test(roleKey)) {
    throw new Error('Role name must start with a letter and contain valid alphanumeric characters.');
  }

  if (
    RESERVED_SYSTEM_ROLE_NAMES.has(cleanName.toLowerCase()) ||
    RESERVED_SYSTEM_ROLE_NAMES.has(roleKey.toLowerCase())
  ) {
    throw new Error(`"${cleanName}" conflicts with a reserved system role name.`);
  }

  const safePermissions = sanitizeCustomRolePermissions(input.permissions);
  if (safePermissions.length === 0) {
    throw new Error('Select at least one valid permission for this custom role.');
  }

  const { data, error } = await supabase
    .from('custom_roles')
    .insert([
      {
        role_key: roleKey,
        name: cleanName,
        description: (input.description ?? '').trim().slice(0, 280),
        permissions: safePermissions,
        is_active: input.isActive !== false,
        created_by: actorUserId ?? null,
      },
    ])
    .select('id, role_key, name, description, permissions, is_active, created_by, created_at, updated_at')
    .single();

  if (error) {
    if (error.code === '23505') {
      throw new Error(`A custom role named "${cleanName}" already exists.`);
    }
    throw new Error(`Unable to create custom role: ${error.message}`);
  }

  await writeAuditLog(supabase, 'CUSTOM_ROLE_CREATE', 'custom_roles', String(data.id), {
    roleKey,
    name: cleanName,
    permissionsCount: safePermissions.length,
  });

  return mapCustomRoleRow(data as Record<string, unknown>, 0);
}

export async function updateCustomRole(
  roleId: string,
  input: CustomRoleInput
): Promise<CustomRoleRecord> {
  const supabase = getClient();
  const cleanName = input.name.trim();
  if (cleanName.length < 2 || cleanName.length > 60) {
    throw new Error('Role name must be between 2 and 60 characters.');
  }

  if (RESERVED_SYSTEM_ROLE_NAMES.has(cleanName.toLowerCase())) {
    throw new Error(`"${cleanName}" conflicts with a reserved system role name.`);
  }

  const safePermissions = sanitizeCustomRolePermissions(input.permissions);
  if (safePermissions.length === 0) {
    throw new Error('Select at least one valid permission for this custom role.');
  }

  const { data, error } = await supabase
    .from('custom_roles')
    .update({
      name: cleanName,
      description: (input.description ?? '').trim().slice(0, 280),
      permissions: safePermissions,
      is_active: input.isActive !== false,
      updated_at: new Date().toISOString(),
    })
    .eq('id', roleId)
    .select('id, role_key, name, description, permissions, is_active, created_by, created_at, updated_at')
    .single();

  if (error) {
    if (error.code === '23505') {
      throw new Error(`A custom role named "${cleanName}" already exists.`);
    }
    throw new Error(`Unable to update custom role: ${error.message}`);
  }

  // Keep snapshot column in sync for assigned staff rows (authoritative check still joins custom_roles)
  await supabase
    .from('staff_roles')
    .update({
      permissions: input.isActive === false ? [] : safePermissions,
      updated_at: new Date().toISOString(),
    })
    .eq('custom_role_id', roleId);

  await writeAuditLog(supabase, 'CUSTOM_ROLE_UPDATE', 'custom_roles', roleId, {
    name: cleanName,
    isActive: input.isActive !== false,
    permissionsCount: safePermissions.length,
  });

  const { count } = await supabase
    .from('staff_roles')
    .select('id', { count: 'exact', head: true })
    .eq('custom_role_id', roleId);

  return mapCustomRoleRow(data as Record<string, unknown>, count ?? 0);
}

export async function deleteCustomRole(roleId: string): Promise<void> {
  const supabase = getClient();

  const { count } = await supabase
    .from('staff_roles')
    .select('id', { count: 'exact', head: true })
    .eq('custom_role_id', roleId);

  if ((count ?? 0) > 0) {
    throw new Error(
      `Cannot delete this role because it is assigned to ${count} staff account(s). Reassign or deactivate instead.`
    );
  }

  const { error } = await supabase.from('custom_roles').delete().eq('id', roleId);
  if (error) {
    throw new Error(`Unable to delete custom role: ${error.message}`);
  }

  await writeAuditLog(supabase, 'CUSTOM_ROLE_DELETE', 'custom_roles', roleId, {
    deletedRoleId: roleId,
  });
}

export async function toggleStaffActiveStatus(
  staffId: string,
  isActive: boolean,
  staffUserId?: string
): Promise<void> {
  const supabase = getClient();

  const { error } = await supabase
    .from('staff_roles')
    .update({
      is_active: isActive,
      updated_at: new Date().toISOString(),
    })
    .eq('id', staffId);

  if (error) {
    console.error('[AdminSettings] Failed to toggle staff active status:', error);
    throw new Error(`Unable to change staff account state: ${error.message}`);
  }

  // Audit Log (via secure RPC — SEC-01 fix)
  await writeAuditLog(
    supabase,
    isActive ? 'STAFF_ACCOUNT_ACTIVATE' : 'STAFF_ACCOUNT_DEACTIVATE',
    'staff_roles',
    staffId,
    { isActive }
  );
}

export interface InviteStaffPayload {
  email: string;
  displayName: string;
  role: StaffRole;
  customRoleId?: string;
  permissions?: Permission[];
  password?: string;
}

/**
 * Invite/provision a new staff member via the invite-staff-member Edge Function.
 * Validates RBAC permissions on the server.
 */
export async function inviteStaffMember(payload: InviteStaffPayload): Promise<{
  success: boolean;
  message: string;
  staffId?: string;
}> {
  const supabase = getClient();

  const { data, error } = await supabase.functions.invoke('invite-staff-member', {
    body: payload,
  });

  if (error) {
    console.error('[AdminSettings] inviteStaffMember error:', error);
    const isEdgeFuncNotFound = error.message?.includes('FunctionsFetchError') || error.message?.includes('404') || error.message?.includes('Failed to send');
    if (isEdgeFuncNotFound) {
      throw new Error('The Supabase Edge Function "invite-staff-member" is not deployed on the remote project. Please deploy the edge function or provision staff directly in Supabase Auth & public.staff_roles.');
    }
    throw new Error(error.message || 'Failed to invite staff member');
  }

  if (data?.error) {
    throw new Error(data.error);
  }

  return {
    success: true,
    message: data?.message || 'Staff member invited successfully',
    staffId: data?.staffId,
  };
}

// ------------------------------------------------------------------------------
// 3. Security Audit Logs Query Function
// ------------------------------------------------------------------------------

export async function fetchAuditLogs(params: {
  page?: number;
  pageSize?: number;
  action?: string;
  entityType?: string;
  search?: string;
  startDate?: string;
  endDate?: string;
}): Promise<{ logs: AuditLogItem[]; totalCount: number }> {
  const supabase = getClient();
  const page = params.page || 1;
  const pageSize = params.pageSize || 25;
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = supabase
    .from('audit_logs')
    .select('id, user_id, actor_id, actor_role, action, entity_type, entity_id, metadata, created_at', { count: 'exact' });

  if (params.action && params.action !== 'ALL') {
    query = query.eq('action', params.action);
  }

  if (params.entityType && params.entityType !== 'ALL') {
    query = query.eq('entity_type', params.entityType);
  }

  if (params.startDate) {
    query = query.gte('created_at', params.startDate);
  }

  if (params.endDate) {
    query = query.lte('created_at', params.endDate);
  }

  if (params.search && params.search.trim().length > 0) {
    const s = params.search.trim();
    query = query.or(`action.ilike.%${s}%,entity_type.ilike.%${s}%,entity_id.ilike.%${s}%`);
  }

  const { data, count, error } = await query
    .order('created_at', { ascending: false })
    .range(from, to);

  if (error) {
    console.error('[AdminSettings] Failed to fetch audit logs:', error);
    throw new Error('Unable to query security audit trail.');
  }

  const logs: AuditLogItem[] = (data || []).map((row: any) => {
    const meta = row.metadata as Record<string, unknown> | null;
    const effectiveUserId = row.actor_id || row.user_id;
    const staffEmail =
      (meta?.staff_email as string) ||
      (meta?.staffEmail as string) ||
      (meta?.email as string) ||
      (row.actor_role && row.actor_role !== 'Unknown' ? `${row.actor_role}` : '') ||
      (effectiveUserId ? `staff-${String(effectiveUserId).slice(0, 8)}` : 'System Concierge');

    return {
      id: row.id,
      userId: effectiveUserId,
      actorRole: row.actor_role || undefined,
      staffEmail,
      action: row.action,
      entityType: row.entity_type,
      entityId: row.entity_id,
      metadata: meta,
      createdAt: row.created_at,
    };
  });

  return {
    logs,
    totalCount: count || 0,
  };
}

// ------------------------------------------------------------------------------
// 5. State & Union Territory Shipping Rates (All 36 Regions)
// ------------------------------------------------------------------------------

export async function fetchShippingStateRates(): Promise<IndiaStateShippingRate[]> {
  const supabase = getClient();
  const { data, error } = await supabase
    .from('shipping_state_rates')
    .select('state_code, state_name, is_ut, base_weight_grams, rate_per_slab, is_enabled, updated_at')
    .order('is_ut', { ascending: true })
    .order('state_name', { ascending: true });

  if (error || !data || data.length === 0) {
    return INDIA_STATES_AND_UTS;
  }

  return data.map((row: Record<string, unknown>) => ({
    stateCode: String(row.state_code),
    stateName: String(row.state_name),
    isUt: Boolean(row.is_ut),
    baseWeightGrams: Number(row.base_weight_grams ?? 500),
    ratePerSlab: Number(row.rate_per_slab ?? 85),
    isEnabled: Boolean(row.is_enabled),
    updatedAt: typeof row.updated_at === 'string' ? row.updated_at : undefined,
  }));
}

export async function updateShippingStateRates(
  rates: IndiaStateShippingRate[]
): Promise<void> {
  const supabase = getClient();
  const payload = rates.map((r) => ({
    state_code: r.stateCode,
    state_name: r.stateName,
    is_ut: r.isUt,
    base_weight_grams: Math.max(100, Math.round(r.baseWeightGrams || 500)),
    rate_per_slab: Math.max(0, Math.round(r.ratePerSlab)),
    is_enabled: Boolean(r.isEnabled),
    updated_at: new Date().toISOString(),
  }));

  const { error } = await supabase
    .from('shipping_state_rates')
    .upsert(payload, { onConflict: 'state_code' });

  if (error) {
    throw new Error(`Unable to update state shipping rates: ${error.message}`);
  }

  await writeAuditLog(
    supabase,
    'SHIPPING_STATE_RATES_UPDATE',
    'shipping_state_rates',
    'ALL_36_REGIONS',
    { count: payload.length }
  );
}
