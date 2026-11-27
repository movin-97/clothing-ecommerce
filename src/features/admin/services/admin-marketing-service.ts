// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Admin Marketing & CMS Service: Coupons, Sales Campaigns, and Storefront Banners
// ==============================================================================

import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import type { Coupon, Campaign, Banner } from '@/types';
import { writeAuditLog } from './admin-audit-helper';
import { logSupabaseError, getSupabaseErrorMessage } from '@/lib/supabase/error-helper';

function getClient() {
  const client = getSupabaseBrowserClient();
  if (!client) {
    throw new Error('Supabase client is not available in current environment.');
  }
  return client;
}

// ------------------------------------------------------------------------------
// Domain Interfaces & Form Payloads
// ------------------------------------------------------------------------------

export interface CreateCouponPayload {
  code: string;
  description?: string;
  discountType: 'PERCENTAGE' | 'FIXED_AMOUNT';
  discountValue: number;
  minOrderValue?: number;
  maxDiscount?: number;
  usageLimit?: number;
  perCustomerLimit?: number;
  eligibleProductIds?: string[];
  eligibleCategorySlugs?: string[];
  validFrom?: string;
  validUntil?: string;
  isActive?: boolean;
}

export interface CreateCampaignPayload {
  name: string;
  slug?: string;
  subtitle?: string;
  description?: string;
  heroImage?: string;
  provenanceTitle?: string;
  provenanceDesc?: string;
  ctaLabel?: string;
  ctaHref?: string;
  featuredProductIds?: string[];
  featuredCollectionSlugs?: string[];
  startDate: string;
  endDate?: string;
  isActive?: boolean;
}

export interface CreateBannerPayload {
  title: string;
  imageUrl: string;
  mobileImageUrl?: string;
  altText?: string;
  destinationUrl?: string;
  displayOrder?: number;
  startDate?: string;
  endDate?: string;
  isActive?: boolean;
}

export interface MarketingOverviewKPIs {
  totalCoupons: number;
  activeCoupons: number;
  totalRedemptions: number;
  activeCampaigns: number;
  totalCampaigns: number;
  activeBanners: number;
  totalBanners: number;
}

export interface AdminCouponsKPIs {
  totalCoupons: number;
  activeCoupons: number;
  totalRedemptions: number;
  percentageCount: number;
  fixedCount: number;
}

export interface AdminCampaignsKPIs {
  totalCampaigns: number;
  activeCampaigns: number;
  upcomingCampaigns: number;
  endedCampaigns: number;
}

export interface AdminBannersKPIs {
  totalBanners: number;
  activeBanners: number;
  inactiveBanners: number;
}

export type AdminCouponItem = Coupon;
export type AdminCampaignItem = Campaign;
export type AdminBannerItem = Banner;

// ------------------------------------------------------------------------------
// Marketing Overview
// ------------------------------------------------------------------------------

export async function fetchMarketingOverviewData(): Promise<{
  kpis: MarketingOverviewKPIs;
  activeCoupons: Coupon[];
  activeCampaigns: Campaign[];
  activeBanners: Banner[];
}> {
  const supabase = getClient();

  // Fetch Coupons
  const { data: rawCoupons, error: couponsErr } = await supabase
    .from('coupons')
    .select('*')
    .order('created_at', { ascending: false });

  if (couponsErr) {
    logSupabaseError('AdminMarketingService.fetchMarketingOverviewData.coupons', couponsErr);
  }

  // Fetch Campaigns
  const { data: rawCampaigns, error: campaignsErr } = await supabase
    .from('campaigns')
    .select('*')
    .order('created_at', { ascending: false });

  if (campaignsErr) {
    logSupabaseError('AdminMarketingService.fetchMarketingOverviewData.campaigns', campaignsErr);
  }

  // Fetch Banners
  const { data: rawBanners, error: bannersErr } = await supabase
    .from('banners')
    .select('*')
    .order('display_order', { ascending: true });

  if (bannersErr) {
    logSupabaseError('AdminMarketingService.fetchMarketingOverviewData.banners', bannersErr);
  }

  const coupons: Coupon[] = (rawCoupons || []).map((c) => ({
    id: c.id,
    code: c.code,
    description: c.description || undefined,
    discountType: c.discount_type as 'PERCENTAGE' | 'FIXED_AMOUNT',
    discountValue: Number(c.discount_value),
    minOrderValue: Number(c.min_order_value || 0),
    maxDiscount: c.max_discount ? Number(c.max_discount) : undefined,
    usageLimit: c.usage_limit ? Number(c.usage_limit) : undefined,
    usedCount: Number(c.used_count || 0),
    validFrom: c.valid_from,
    validUntil: c.valid_until || undefined,
    isActive: Boolean(c.is_active),
    createdAt: c.created_at,
    updatedAt: c.updated_at,
  }));

  const campaigns: Campaign[] = (rawCampaigns || []).map((camp) => ({
    id: camp.id,
    name: camp.name,
    slug: camp.slug,
    description: camp.description || undefined,
    startDate: camp.start_date,
    endDate: camp.end_date || undefined,
    isActive: Boolean(camp.is_active),
    createdAt: camp.created_at,
    updatedAt: camp.updated_at,
  }));

  const banners: Banner[] = (rawBanners || []).map((b) => ({
    id: b.id,
    title: b.title,
    imageUrl: b.image_url,
    mobileImageUrl: b.mobile_image_url || undefined,
    altText: b.alt_text || undefined,
    destinationUrl: b.destination_url || '/',
    displayOrder: Number(b.display_order || 0),
    isActive: Boolean(b.is_active),
    startDate: b.start_date,
    endDate: b.end_date || undefined,
    createdAt: b.created_at,
    updatedAt: b.updated_at,
  }));

  let totalRedemptions = 0;
  let activeCouponsCount = 0;
  for (const c of coupons) {
    totalRedemptions += c.usedCount;
    if (c.isActive) activeCouponsCount++;
  }

  let activeCampaignsCount = 0;
  for (const camp of campaigns) {
    if (camp.isActive) activeCampaignsCount++;
  }

  let activeBannersCount = 0;
  for (const b of banners) {
    if (b.isActive) activeBannersCount++;
  }

  return {
    kpis: {
      totalCoupons: coupons.length,
      activeCoupons: activeCouponsCount,
      totalRedemptions,
      activeCampaigns: activeCampaignsCount,
      totalCampaigns: campaigns.length,
      activeBanners: activeBannersCount,
      totalBanners: banners.length,
    },
    activeCoupons: coupons.filter((c) => c.isActive).slice(0, 5),
    activeCampaigns: campaigns.filter((camp) => camp.isActive).slice(0, 5),
    activeBanners: banners.filter((b) => b.isActive).slice(0, 5),
  };
}

// ------------------------------------------------------------------------------
// Coupons Operations
// ------------------------------------------------------------------------------

export async function fetchAdminCoupons(options: {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: string;
}): Promise<{
  coupons: Coupon[];
  totalCount: number;
  kpis: AdminCouponsKPIs;
}> {
  const supabase = getClient();
  const page = options.page || 1;
  const pageSize = options.pageSize || 20;

  const { data: rawCoupons, error } = await supabase
    .from('coupons')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    if (error.code === 'PGRST205' || error.code === '42P01') {
      console.warn('[AdminMarketingService] coupons table not yet present in schema, returning empty ledger');
      return {
        coupons: [],
        totalCount: 0,
        kpis: {
          totalCoupons: 0,
          activeCoupons: 0,
          totalRedemptions: 0,
          percentageCount: 0,
          fixedCount: 0,
        },
      };
    }
    logSupabaseError('AdminMarketingService.fetchAdminCoupons', error, { options });
    throw new Error(getSupabaseErrorMessage(error, 'Failed to load coupons.'));
  }

  const all: Coupon[] = (rawCoupons || []).map((c) => ({
    id: c.id,
    code: c.code,
    description: c.description || undefined,
    discountType: c.discount_type as 'PERCENTAGE' | 'FIXED_AMOUNT',
    discountValue: Number(c.discount_value),
    minOrderValue: Number(c.min_order_value || 0),
    maxDiscount: c.max_discount ? Number(c.max_discount) : undefined,
    usageLimit: c.usage_limit ? Number(c.usage_limit) : undefined,
    usedCount: Number(c.used_count || 0),
    validFrom: c.valid_from,
    validUntil: c.valid_until || undefined,
    isActive: Boolean(c.is_active),
    createdAt: c.created_at,
    updatedAt: c.updated_at,
  }));

  // KPI Calculations
  let activeCoupons = 0;
  let totalRedemptions = 0;
  let percentageCount = 0;
  let fixedCount = 0;

  for (const c of all) {
    if (c.isActive) activeCoupons++;
    totalRedemptions += c.usedCount;
    if (c.discountType === 'PERCENTAGE') percentageCount++;
    else fixedCount++;
  }

  const kpis: AdminCouponsKPIs = {
    totalCoupons: all.length,
    activeCoupons,
    totalRedemptions,
    percentageCount,
    fixedCount,
  };

  // Filter by status
  let filtered = all;
  if (options.status && options.status !== 'ALL') {
    if (options.status === 'ACTIVE') {
      filtered = filtered.filter((c) => c.isActive);
    } else if (options.status === 'INACTIVE') {
      filtered = filtered.filter((c) => !c.isActive);
    } else if (options.status === 'PERCENTAGE') {
      filtered = filtered.filter((c) => c.discountType === 'PERCENTAGE');
    } else if (options.status === 'FIXED_AMOUNT') {
      filtered = filtered.filter((c) => c.discountType === 'FIXED_AMOUNT');
    }
  }

  // Filter by search
  if (options.search && options.search.trim() !== '') {
    const q = options.search.trim().toLowerCase();
    filtered = filtered.filter(
      (c) =>
        c.code.toLowerCase().includes(q) ||
        (c.description && c.description.toLowerCase().includes(q))
    );
  }

  const totalCount = filtered.length;
  const startIndex = (page - 1) * pageSize;
  const paginated = filtered.slice(startIndex, startIndex + pageSize);

  return {
    coupons: paginated,
    totalCount,
    kpis,
  };
}

export async function createAdminCoupon(
  payload: CreateCouponPayload,
  staffEmail?: string
): Promise<{ success: boolean; couponId: string }> {
  const supabase = getClient();

  const code = payload.code.trim().toUpperCase();
  if (code.length < 3) {
    throw new Error('Coupon code must contain at least 3 characters.');
  }

  if (payload.discountValue <= 0) {
    throw new Error('Discount value must be greater than zero.');
  }

  if (payload.discountType === 'PERCENTAGE' && payload.discountValue > 100) {
    throw new Error('Percentage discount cannot exceed 100%.');
  }

  const minOrderValue = payload.minOrderValue !== undefined ? payload.minOrderValue : 0;
  if (minOrderValue < 0) {
    throw new Error('Minimum order value cannot be negative.');
  }

  const insertData = {
    code,
    description: payload.description ? payload.description.trim() : null,
    discount_type: payload.discountType,
    discount_value: payload.discountValue,
    min_order_value: minOrderValue,
    max_discount: payload.maxDiscount !== undefined && payload.maxDiscount > 0 ? payload.maxDiscount : null,
    usage_limit: payload.usageLimit !== undefined && payload.usageLimit > 0 ? payload.usageLimit : null,
    per_customer_limit:
      payload.perCustomerLimit !== undefined && payload.perCustomerLimit > 0
        ? payload.perCustomerLimit
        : null,
    eligible_product_ids: payload.eligibleProductIds ?? [],
    eligible_category_slugs: payload.eligibleCategorySlugs ?? [],
    valid_from: payload.validFrom || new Date().toISOString(),
    valid_until: payload.validUntil || null,
    is_active: payload.isActive !== undefined ? payload.isActive : true,
    updated_at: new Date().toISOString(),
  };

  const { data, error } = await supabase
    .from('coupons')
    .insert([insertData])
    .select('id')
    .single();

  if (error) {
    logSupabaseError('AdminMarketingService.createAdminCoupon', error, { code, payload });
    if (error.code === 'PGRST205' || error.code === '42P01') {
      throw new Error('Database schema blocker: Table "public.coupons" is not provisioned on remote Supabase.');
    }
    if (error.code === '23505') {
      throw new Error(`A coupon with code "${code}" already exists.`);
    }
    throw new Error(getSupabaseErrorMessage(error, `Failed to create coupon: ${error.message}`));
  }

  // Audit Log
  await writeAuditLog(
    supabase,
    'COUPON_CREATE',
    'COUPON',
    data.id,
    {
      code,
      discountType: payload.discountType,
      discountValue: payload.discountValue,
      staffEmail,
    }
  );

  return { success: true, couponId: data.id };
}

export async function updateAdminCouponStatus(
  id: string,
  isActive: boolean,
  staffEmail?: string
): Promise<{ success: boolean }> {
  const supabase = getClient();

  const { error } = await supabase
    .from('coupons')
    .update({ is_active: isActive, updated_at: new Date().toISOString() })
    .eq('id', id);

  if (error) {
    logSupabaseError('AdminMarketingService.updateAdminCouponStatus', error, { id, isActive });
    throw new Error(getSupabaseErrorMessage(error, `Failed to update coupon status: ${error.message}`));
  }

  // Audit Log
  await writeAuditLog(
    supabase,
    'COUPON_TOGGLE_STATUS',
    'COUPON',
    id,
    {
      isActive,
      staffEmail,
    }
  );

  return { success: true };
}

export async function deleteAdminCoupon(
  id: string,
  staffEmail?: string
): Promise<{ success: boolean }> {
  const supabase = getClient();

  const { error } = await supabase.from('coupons').delete().eq('id', id);

  if (error) {
    logSupabaseError('AdminMarketingService.deleteAdminCoupon', error, { id });
    throw new Error(getSupabaseErrorMessage(error, `Failed to delete coupon: ${error.message}`));
  }

  // Audit Log
  await writeAuditLog(
    supabase,
    'COUPON_DELETE',
    'COUPON',
    id,
    {
      staffEmail,
    }
  );

  return { success: true };
}

// ------------------------------------------------------------------------------
// Campaigns Operations
// ------------------------------------------------------------------------------

export async function fetchAdminCampaigns(options: {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: string;
}): Promise<{
  campaigns: Campaign[];
  totalCount: number;
  kpis: AdminCampaignsKPIs;
}> {
  const supabase = getClient();
  const page = options.page || 1;
  const pageSize = options.pageSize || 20;

  const { data: rawCampaigns, error } = await supabase
    .from('campaigns')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    if (error.code === 'PGRST205' || error.code === '42P01') {
      console.warn('[AdminMarketingService] campaigns table not yet present in schema, returning empty ledger');
      return {
        campaigns: [],
        totalCount: 0,
        kpis: {
          totalCampaigns: 0,
          activeCampaigns: 0,
          upcomingCampaigns: 0,
          endedCampaigns: 0,
        },
      };
    }
    logSupabaseError('AdminMarketingService.fetchAdminCampaigns', error, { options });
    throw new Error(getSupabaseErrorMessage(error, 'Failed to load campaigns.'));
  }

  const all: Campaign[] = (rawCampaigns || []).map((camp) => ({
    id: camp.id,
    name: camp.name,
    slug: camp.slug,
    description: camp.description || undefined,
    startDate: camp.start_date,
    endDate: camp.end_date || undefined,
    isActive: Boolean(camp.is_active),
    createdAt: camp.created_at,
    updatedAt: camp.updated_at,
  }));

  const today = new Date().toISOString().slice(0, 10);
  let activeCount = 0;
  let upcomingCount = 0;
  let endedCount = 0;

  for (const c of all) {
    if (!c.isActive) {
      endedCount++;
    } else if (c.startDate > today) {
      upcomingCount++;
    } else if (c.endDate && c.endDate < today) {
      endedCount++;
    } else {
      activeCount++;
    }
  }

  const kpis: AdminCampaignsKPIs = {
    totalCampaigns: all.length,
    activeCampaigns: activeCount,
    upcomingCampaigns: upcomingCount,
    endedCampaigns: endedCount,
  };

  let filtered = all;
  if (options.status && options.status !== 'ALL') {
    if (options.status === 'ACTIVE') {
      filtered = filtered.filter((c) => c.isActive && c.startDate <= today && (!c.endDate || c.endDate >= today));
    } else if (options.status === 'UPCOMING') {
      filtered = filtered.filter((c) => c.isActive && c.startDate > today);
    } else if (options.status === 'ENDED') {
      filtered = filtered.filter((c) => !c.isActive || (c.endDate && c.endDate < today));
    }
  }

  if (options.search && options.search.trim() !== '') {
    const q = options.search.trim().toLowerCase();
    filtered = filtered.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.slug.toLowerCase().includes(q) ||
        (c.description && c.description.toLowerCase().includes(q))
    );
  }

  const totalCount = filtered.length;
  const startIndex = (page - 1) * pageSize;
  const paginated = filtered.slice(startIndex, startIndex + pageSize);

  return {
    campaigns: paginated,
    totalCount,
    kpis,
  };
}

export async function createAdminCampaign(
  payload: CreateCampaignPayload,
  staffEmail?: string
): Promise<{ success: boolean; campaignId: string }> {
  const supabase = getClient();

  const name = payload.name.trim();
  if (!name) {
    throw new Error('Campaign name is required.');
  }

  const slug = payload.slug
    ? payload.slug.trim().toLowerCase().replace(/[^a-z0-9-]/g, '-')
    : name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

  if (!payload.startDate) {
    throw new Error('Start date is required for the campaign.');
  }

  if (payload.endDate && payload.endDate < payload.startDate) {
    throw new Error('Campaign end date cannot be earlier than start date.');
  }

  const insertData = {
    name,
    slug,
    subtitle: payload.subtitle?.trim() || null,
    description: payload.description ? payload.description.trim() : null,
    hero_image: payload.heroImage?.trim() || null,
    provenance_title: payload.provenanceTitle?.trim() || null,
    provenance_desc: payload.provenanceDesc?.trim() || null,
    cta_label: payload.ctaLabel?.trim() || null,
    cta_href: payload.ctaHref?.trim() || null,
    featured_product_ids: payload.featuredProductIds ?? [],
    featured_collection_slugs: payload.featuredCollectionSlugs ?? [],
    start_date: payload.startDate,
    end_date: payload.endDate || null,
    is_active: payload.isActive !== undefined ? payload.isActive : true,
    updated_at: new Date().toISOString(),
  };

  const { data, error } = await supabase
    .from('campaigns')
    .insert([insertData])
    .select('id')
    .single();

  if (error) {
    logSupabaseError('AdminMarketingService.createAdminCampaign', error, { name, slug });
    if (error.code === 'PGRST205' || error.code === '42P01') {
      throw new Error('Database schema blocker: Table "public.campaigns" is not provisioned on remote Supabase.');
    }
    if (error.code === '23505') {
      throw new Error(`A campaign with slug "${slug}" already exists.`);
    }
    throw new Error(getSupabaseErrorMessage(error, `Failed to create campaign: ${error.message}`));
  }

  // Audit Log
  await writeAuditLog(
    supabase,
    'CAMPAIGN_CREATE',
    'CAMPAIGN',
    data.id,
    {
      name,
      slug,
      staffEmail,
    }
  );

  return { success: true, campaignId: data.id };
}

export async function updateAdminCampaignStatus(
  id: string,
  isActive: boolean,
  staffEmail?: string
): Promise<{ success: boolean }> {
  const supabase = getClient();

  const { error } = await supabase
    .from('campaigns')
    .update({ is_active: isActive, updated_at: new Date().toISOString() })
    .eq('id', id);

  if (error) {
    logSupabaseError('AdminMarketingService.updateAdminCampaignStatus', error, { id, isActive });
    throw new Error(getSupabaseErrorMessage(error, `Failed to update campaign status: ${error.message}`));
  }

  await writeAuditLog(
    supabase,
    'CAMPAIGN_TOGGLE_STATUS',
    'CAMPAIGN',
    id,
    {
      isActive,
      staffEmail,
    }
  );

  return { success: true };
}

export async function deleteAdminCampaign(
  id: string,
  staffEmail?: string
): Promise<{ success: boolean }> {
  const supabase = getClient();

  const { error } = await supabase.from('campaigns').delete().eq('id', id);

  if (error) {
    logSupabaseError('AdminMarketingService.deleteAdminCampaign', error, { id });
    throw new Error(getSupabaseErrorMessage(error, `Failed to delete campaign: ${error.message}`));
  }

  await writeAuditLog(
    supabase,
    'CAMPAIGN_DELETE',
    'CAMPAIGN',
    id,
    {
      staffEmail,
    }
  );

  return { success: true };
}

// ------------------------------------------------------------------------------
// Storefront Banners Operations
// ------------------------------------------------------------------------------

export async function fetchAdminBanners(options: {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: string;
}): Promise<{
  banners: Banner[];
  totalCount: number;
  kpis: AdminBannersKPIs;
}> {
  const supabase = getClient();
  const page = options.page || 1;
  const pageSize = options.pageSize || 20;

  const { data: rawBanners, error } = await supabase
    .from('banners')
    .select('*')
    .order('display_order', { ascending: true })
    .order('created_at', { ascending: false });

  if (error) {
    if (error.code === 'PGRST205' || error.code === '42P01') {
      console.warn('[AdminMarketingService] banners table not yet present in schema, returning empty ledger');
      return {
        banners: [],
        totalCount: 0,
        kpis: {
          totalBanners: 0,
          activeBanners: 0,
          inactiveBanners: 0,
        },
      };
    }
    logSupabaseError('AdminMarketingService.fetchAdminBanners', error, { options });
    throw new Error(getSupabaseErrorMessage(error, 'Failed to load banners.'));
  }

  const all: Banner[] = (rawBanners || []).map((b) => ({
    id: b.id,
    title: b.title,
    imageUrl: b.image_url,
    mobileImageUrl: b.mobile_image_url || undefined,
    altText: b.alt_text || undefined,
    destinationUrl: b.destination_url || '/',
    displayOrder: Number(b.display_order || 0),
    isActive: Boolean(b.is_active),
    startDate: b.start_date,
    endDate: b.end_date || undefined,
    createdAt: b.created_at,
    updatedAt: b.updated_at,
  }));

  let activeBanners = 0;
  let inactiveBanners = 0;
  for (const b of all) {
    if (b.isActive) activeBanners++;
    else inactiveBanners++;
  }

  const kpis: AdminBannersKPIs = {
    totalBanners: all.length,
    activeBanners,
    inactiveBanners,
  };

  let filtered = all;
  if (options.status && options.status !== 'ALL') {
    if (options.status === 'ACTIVE') {
      filtered = filtered.filter((b) => b.isActive);
    } else if (options.status === 'INACTIVE') {
      filtered = filtered.filter((b) => !b.isActive);
    }
  }

  if (options.search && options.search.trim() !== '') {
    const q = options.search.trim().toLowerCase();
    filtered = filtered.filter(
      (b) =>
        b.title.toLowerCase().includes(q) ||
        b.destinationUrl.toLowerCase().includes(q) ||
        (b.altText && b.altText.toLowerCase().includes(q))
    );
  }

  const totalCount = filtered.length;
  const startIndex = (page - 1) * pageSize;
  const paginated = filtered.slice(startIndex, startIndex + pageSize);

  return {
    banners: paginated,
    totalCount,
    kpis,
  };
}

export async function createAdminBanner(
  payload: CreateBannerPayload,
  staffEmail?: string
): Promise<{ success: boolean; bannerId: string }> {
  const supabase = getClient();

  const title = payload.title.trim();
  if (!title) {
    throw new Error('Banner title is required.');
  }

  if (!payload.imageUrl || !payload.imageUrl.trim()) {
    throw new Error('Banner hero image URL is required.');
  }

  const insertData = {
    title,
    image_url: payload.imageUrl.trim(),
    mobile_image_url: payload.mobileImageUrl ? payload.mobileImageUrl.trim() : null,
    alt_text: payload.altText ? payload.altText.trim() : title,
    destination_url: payload.destinationUrl ? payload.destinationUrl.trim() : '/',
    display_order: payload.displayOrder !== undefined ? payload.displayOrder : 0,
    start_date: payload.startDate || new Date().toISOString(),
    end_date: payload.endDate || null,
    is_active: payload.isActive !== undefined ? payload.isActive : true,
    updated_at: new Date().toISOString(),
  };

  const { data, error } = await supabase
    .from('banners')
    .insert([insertData])
    .select('id')
    .single();

  if (error) {
    logSupabaseError('AdminMarketingService.createAdminBanner', error, { title, payload });
    if (error.code === 'PGRST205' || error.code === '42P01') {
      throw new Error('Database schema blocker: Table "public.banners" is not provisioned on remote Supabase.');
    }
    throw new Error(getSupabaseErrorMessage(error, `Failed to create banner: ${error.message}`));
  }

  // Audit Log
  await writeAuditLog(
    supabase,
    'BANNER_CREATE',
    'BANNER',
    data.id,
    {
      title,
      destinationUrl: insertData.destination_url,
      staffEmail,
    }
  );

  return { success: true, bannerId: data.id };
}

export async function updateAdminBannerStatus(
  id: string,
  isActive: boolean,
  staffEmail?: string
): Promise<{ success: boolean }> {
  const supabase = getClient();

  const { error } = await supabase
    .from('banners')
    .update({ is_active: isActive, updated_at: new Date().toISOString() })
    .eq('id', id);

  if (error) {
    logSupabaseError('AdminMarketingService.updateAdminBannerStatus', error, { id, isActive });
    throw new Error(getSupabaseErrorMessage(error, `Failed to update banner status: ${error.message}`));
  }

  await writeAuditLog(
    supabase,
    'BANNER_TOGGLE_STATUS',
    'BANNER',
    id,
    {
      isActive,
      staffEmail,
    }
  );

  return { success: true };
}

export async function deleteAdminBanner(
  id: string,
  staffEmail?: string
): Promise<{ success: boolean }> {
  const supabase = getClient();

  const { error } = await supabase.from('banners').delete().eq('id', id);

  if (error) {
    logSupabaseError('AdminMarketingService.deleteAdminBanner', error, { id });
    throw new Error(getSupabaseErrorMessage(error, `Failed to delete banner: ${error.message}`));
  }

  await writeAuditLog(
    supabase,
    'BANNER_DELETE',
    'BANNER',
    id,
    {
      staffEmail,
    }
  );

  return { success: true };
}


// ==============================================================================
// Operations: Get by ID & Update Details for Edit Pages (Resolves ROU-02)
// ==============================================================================

export async function fetchAdminCouponById(id: string): Promise<AdminCouponItem | null> {
  const supabase = getClient();
  const { data, error } = await supabase.from('coupons').select('*').eq('id', id).maybeSingle();
  if (error || !data) return null;

  return {
    id: data.id,
    code: data.code,
    description: data.description || undefined,
    discountType: data.discount_type,
    discountValue: Number(data.discount_value || 0),
    minOrderValue: Number(data.min_order_value || 0),
    maxDiscount: data.max_discount ? Number(data.max_discount) : undefined,
    usageLimit: data.usage_limit ? Number(data.usage_limit) : undefined,
    perCustomerLimit: data.per_customer_limit ? Number(data.per_customer_limit) : undefined,
    eligibleProductIds: Array.isArray(data.eligible_product_ids) ? data.eligible_product_ids : [],
    eligibleCategorySlugs: Array.isArray(data.eligible_category_slugs) ? data.eligible_category_slugs : [],
    usedCount: Number(data.used_count || 0),
    validFrom: data.valid_from,
    validUntil: data.valid_until || undefined,
    isActive: Boolean(data.is_active),
    createdAt: data.created_at,
    updatedAt: data.updated_at,
  };
}

export async function updateAdminCoupon(
  id: string,
  payload: Partial<CreateCouponPayload>
): Promise<{ success: boolean }> {
  const supabase = getClient();

  const updateData: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (payload.code) updateData.code = payload.code.trim().toUpperCase();
  if (payload.description !== undefined) updateData.description = payload.description?.trim() || null;
  if (payload.discountType) updateData.discount_type = payload.discountType;
  if (payload.discountValue !== undefined) updateData.discount_value = payload.discountValue;
  if (payload.minOrderValue !== undefined) updateData.min_order_value = payload.minOrderValue;
  if (payload.maxDiscount !== undefined) updateData.max_discount = payload.maxDiscount || null;
  if (payload.usageLimit !== undefined) updateData.usage_limit = payload.usageLimit || null;
  if (payload.perCustomerLimit !== undefined) updateData.per_customer_limit = payload.perCustomerLimit || null;
  if (payload.eligibleProductIds !== undefined) updateData.eligible_product_ids = payload.eligibleProductIds;
  if (payload.eligibleCategorySlugs !== undefined) updateData.eligible_category_slugs = payload.eligibleCategorySlugs;
  if (payload.validFrom) updateData.valid_from = payload.validFrom;
  if (payload.validUntil !== undefined) updateData.valid_until = payload.validUntil || null;
  if (payload.isActive !== undefined) updateData.is_active = payload.isActive;

  const { error } = await supabase.from('coupons').update(updateData).eq('id', id);
  if (error) {
    logSupabaseError('AdminMarketingService.updateAdminCoupon', error, { id });
    throw new Error(getSupabaseErrorMessage(error, `Failed to update coupon: ${error.message}`));
  }

  await writeAuditLog(supabase, 'COUPON_UPDATE', 'coupons', id, { updatedFields: Object.keys(updateData) });

  return { success: true };
}

export async function fetchAdminCampaignById(id: string): Promise<AdminCampaignItem | null> {
  const supabase = getClient();
  const { data, error } = await supabase.from('campaigns').select('*').eq('id', id).maybeSingle();
  if (error || !data) return null;

  return {
    id: data.id,
    name: data.name,
    slug: data.slug,
    subtitle: data.subtitle || undefined,
    description: data.description || undefined,
    heroImage: data.hero_image || undefined,
    provenanceTitle: data.provenance_title || undefined,
    provenanceDesc: data.provenance_desc || undefined,
    ctaLabel: data.cta_label || undefined,
    ctaHref: data.cta_href || undefined,
    featuredProductIds: Array.isArray(data.featured_product_ids) ? data.featured_product_ids : [],
    featuredCollectionSlugs: Array.isArray(data.featured_collection_slugs) ? data.featured_collection_slugs : [],
    startDate: data.start_date,
    endDate: data.end_date || undefined,
    isActive: Boolean(data.is_active),
    createdAt: data.created_at,
    updatedAt: data.updated_at,
  };
}

export async function updateAdminCampaign(
  id: string,
  payload: Partial<CreateCampaignPayload>
): Promise<{ success: boolean }> {
  const supabase = getClient();

  const updateData: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (payload.name) updateData.name = payload.name.trim();
  if (payload.slug) updateData.slug = payload.slug.trim().toLowerCase();
  if (payload.subtitle !== undefined) updateData.subtitle = payload.subtitle?.trim() || null;
  if (payload.description !== undefined) updateData.description = payload.description?.trim() || null;
  if (payload.heroImage !== undefined) updateData.hero_image = payload.heroImage?.trim() || null;
  if (payload.provenanceTitle !== undefined) updateData.provenance_title = payload.provenanceTitle?.trim() || null;
  if (payload.provenanceDesc !== undefined) updateData.provenance_desc = payload.provenanceDesc?.trim() || null;
  if (payload.ctaLabel !== undefined) updateData.cta_label = payload.ctaLabel?.trim() || null;
  if (payload.ctaHref !== undefined) updateData.cta_href = payload.ctaHref?.trim() || null;
  if (payload.featuredProductIds !== undefined) updateData.featured_product_ids = payload.featuredProductIds;
  if (payload.featuredCollectionSlugs !== undefined) updateData.featured_collection_slugs = payload.featuredCollectionSlugs;
  if (payload.startDate) updateData.start_date = payload.startDate;
  if (payload.endDate !== undefined) updateData.end_date = payload.endDate || null;
  if (payload.isActive !== undefined) updateData.is_active = payload.isActive;

  const { error } = await supabase.from('campaigns').update(updateData).eq('id', id);
  if (error) {
    logSupabaseError('AdminMarketingService.updateAdminCampaign', error, { id });
    throw new Error(getSupabaseErrorMessage(error, `Failed to update campaign: ${error.message}`));
  }

  await writeAuditLog(supabase, 'CAMPAIGN_UPDATE', 'campaigns', id, { updatedFields: Object.keys(updateData) });

  return { success: true };
}

export async function fetchAdminBannerById(id: string): Promise<AdminBannerItem | null> {
  const supabase = getClient();
  const { data, error } = await supabase.from('banners').select('*').eq('id', id).maybeSingle();
  if (error || !data) return null;

  return {
    id: data.id,
    title: data.title,
    imageUrl: data.image_url,
    mobileImageUrl: data.mobile_image_url || undefined,
    altText: data.alt_text || undefined,
    destinationUrl: data.destination_url,
    displayOrder: Number(data.display_order || 0),
    isActive: Boolean(data.is_active),
    startDate: data.start_date,
    endDate: data.end_date || undefined,
    createdAt: data.created_at,
    updatedAt: data.updated_at,
  };
}

export async function updateAdminBanner(
  id: string,
  payload: Partial<CreateBannerPayload>
): Promise<{ success: boolean }> {
  const supabase = getClient();

  const updateData: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (payload.title) updateData.title = payload.title.trim();
  if (payload.imageUrl) updateData.image_url = payload.imageUrl.trim();
  if (payload.mobileImageUrl !== undefined) updateData.mobile_image_url = payload.mobileImageUrl?.trim() || null;
  if (payload.altText !== undefined) updateData.alt_text = payload.altText?.trim() || null;
  if (payload.destinationUrl) updateData.destination_url = payload.destinationUrl.trim();
  if (payload.displayOrder !== undefined) updateData.display_order = payload.displayOrder;
  if (payload.isActive !== undefined) updateData.is_active = payload.isActive;
  if (payload.startDate) updateData.start_date = payload.startDate;
  if (payload.endDate !== undefined) updateData.end_date = payload.endDate || null;

  const { error } = await supabase.from('banners').update(updateData).eq('id', id);
  if (error) {
    logSupabaseError('AdminMarketingService.updateAdminBanner', error, { id });
    throw new Error(getSupabaseErrorMessage(error, `Failed to update banner: ${error.message}`));
  }

  await writeAuditLog(supabase, 'BANNER_UPDATE', 'banners', id, { updatedFields: Object.keys(updateData) });

  return { success: true };
}
