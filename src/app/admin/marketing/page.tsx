'use client';

// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Admin Marketing Cockpit & Merchandising Overview (/admin/marketing)
// Dedicated full-page route conforming to modal restriction policy.
// ==============================================================================

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  Sparkles,
  Gift,
  Megaphone,
  Image as ImageIcon,
  Plus,
  RefreshCw,
  ExternalLink,
  ChevronRight,
  Tag,
  Calendar,
  Layers,
} from 'lucide-react';
import {
  AdminPageHeader,
  ErrorState,
  StatusBadge,
} from '@/components/admin';
import { PermissionGuard } from '@/features/admin';
import {
  fetchMarketingOverviewData,
  type MarketingOverviewKPIs,
} from '@/features/admin/services/admin-marketing-service';
import type { Coupon, Campaign, Banner } from '@/types';

export default function AdminMarketingOverviewPage() {
  const [kpis, setKpis] = useState<MarketingOverviewKPIs>({
    totalCoupons: 0,
    activeCoupons: 0,
    totalRedemptions: 0,
    activeCampaigns: 0,
    totalCampaigns: 0,
    activeBanners: 0,
    totalBanners: 0,
  });

  const [activeCoupons, setActiveCoupons] = useState<Coupon[]>([]);
  const [activeCampaigns, setActiveCampaigns] = useState<Campaign[]>([]);
  const [activeBanners, setActiveBanners] = useState<Banner[]>([]);

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const refreshData = useCallback(async () => {
    setIsRefreshing(true);
    setError(null);
    try {
      const res = await fetchMarketingOverviewData();
      setKpis(res.kpis);
      setActiveCoupons(res.activeCoupons);
      setActiveCampaigns(res.activeCampaigns);
      setActiveBanners(res.activeBanners);
    } catch (err: unknown) {
      console.error('[AdminMarketingOverview] Refresh error:', err);
      setError('Failed to refresh marketing cockpit metrics.');
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;
    fetchMarketingOverviewData()
      .then((res) => {
        if (!isMounted) return;
        setKpis(res.kpis);
        setActiveCoupons(res.activeCoupons);
        setActiveCampaigns(res.activeCampaigns);
        setActiveBanners(res.activeBanners);
        setIsLoading(false);
      })
      .catch((err: unknown) => {
        if (!isMounted) return;
        console.error('[AdminMarketingOverview] Load error:', err);
        setError('Failed to load marketing cockpit metrics.');
        setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  return (
    <PermissionGuard permission="MARKETING_MANAGE">
      <div className="space-y-6">
        {/* Header */}
        <AdminPageHeader
          title="Marketing & Campaigns Cockpit"
          subtitle="Promotion vouchers, lookbook campaigns, and storefront merchandising banners"
          breadcrumbs={[
            { label: 'Operations Cockpit', href: '/admin' },
            { label: 'Marketing & Promos', href: '/admin/marketing' },
            { label: 'Overview' },
          ]}
          actions={
            <div className="flex items-center gap-2">
              <Link
                href="/admin/marketing/coupons/new"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#141413] text-white hover:bg-[#262624] text-xs font-medium rounded-xs transition-colors"
              >
                <Plus className="h-3.5 w-3.5 text-[#9E8975]" />
                <span>New Coupon</span>
              </Link>
              <Link
                href="/admin/marketing/campaigns/new"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#E8E5DF] text-[#141413] bg-white hover:bg-[#F4F1EA] text-xs font-medium rounded-xs transition-colors"
              >
                <Plus className="h-3.5 w-3.5 text-[#9E8975]" />
                <span>New Campaign</span>
              </Link>
              <Link
                href="/admin/marketing/banners/new"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#E8E5DF] text-[#141413] bg-white hover:bg-[#F4F1EA] text-xs font-medium rounded-xs transition-colors"
              >
                <Plus className="h-3.5 w-3.5 text-[#9E8975]" />
                <span>New Banner</span>
              </Link>
              <button
                type="button"
                onClick={refreshData}
                disabled={isRefreshing || isLoading}
                className="inline-flex items-center gap-2 px-3 py-1.5 border border-[#E8E5DF] text-[#141413] bg-white hover:bg-[#F4F1EA] text-xs font-medium rounded-xs transition-colors disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 text-[#9E8975] ${
                    isRefreshing ? 'animate-spin' : ''
                  }`}
                />
                <span>Refresh</span>
              </button>
            </div>
          }
        />

        {/* Marketing KPI Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="bg-white p-4 rounded-xs border border-[#E8E5DF] space-y-1">
            <div className="flex items-center justify-between text-[#706E6B]">
              <span className="text-[10px] uppercase font-bold tracking-wider">Active Coupons</span>
              <Gift className="h-4 w-4 text-[#9E8975]" />
            </div>
            <div className="text-xl font-bold font-sans text-emerald-700">
              {kpis.activeCoupons}
            </div>
            <div className="text-[10px] text-[#706E6B]">
              of {kpis.totalCoupons} total coupon vouchers
            </div>
          </div>

          <div className="bg-white p-4 rounded-xs border border-[#E8E5DF] space-y-1">
            <div className="flex items-center justify-between text-[#706E6B]">
              <span className="text-[10px] uppercase font-bold tracking-wider">Total Redemptions</span>
              <Sparkles className="h-4 w-4 text-[#9E8975]" />
            </div>
            <div className="text-xl font-bold font-sans text-[#141413]">
              {kpis.totalRedemptions}
            </div>
            <div className="text-[10px] text-[#706E6B]">Times vouchers applied</div>
          </div>

          <div className="bg-white p-4 rounded-xs border border-[#E8E5DF] space-y-1">
            <div className="flex items-center justify-between text-[#706E6B]">
              <span className="text-[10px] uppercase font-bold tracking-wider">Active Campaigns</span>
              <Megaphone className="h-4 w-4 text-[#9E8975]" />
            </div>
            <div className="text-xl font-bold font-sans text-[#141413]">
              {kpis.activeCampaigns}
            </div>
            <div className="text-[10px] text-[#706E6B]">
              of {kpis.totalCampaigns} registered campaigns
            </div>
          </div>

          <div className="bg-white p-4 rounded-xs border border-[#E8E5DF] space-y-1">
            <div className="flex items-center justify-between text-[#706E6B]">
              <span className="text-[10px] uppercase font-bold tracking-wider">Storefront Banners</span>
              <ImageIcon className="h-4 w-4 text-[#9E8975]" />
            </div>
            <div className="text-xl font-bold font-sans text-[#141413]">
              {kpis.activeBanners}
            </div>
            <div className="text-[10px] text-[#706E6B]">
              of {kpis.totalBanners} banners published
            </div>
          </div>
        </div>

        {/* Error State */}
        {error && (
          <ErrorState
            title="Failed to Load Overview"
            message={error}
            onRetry={refreshData}
          />
        )}

        {/* Three Editorial Showcase Sections */}
        {!error && (
          <div className="space-y-6">
            {/* Section 1: Active Coupons */}
            <div className="bg-white rounded-xs border border-[#E8E5DF] overflow-hidden">
              <div className="p-4 bg-[#FBFBF9] border-b border-[#E8E5DF] flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Gift className="h-4 w-4 text-[#9E8975]" />
                  <h3 className="font-serif text-sm font-semibold text-[#141413]">
                    Active Coupon Vouchers
                  </h3>
                </div>
                <Link
                  href="/admin/marketing/coupons"
                  className="text-xs text-[#9E8975] hover:text-[#141413] font-medium flex items-center gap-1 transition-colors"
                >
                  <span>View All Coupons</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {isLoading ? (
                <div className="p-6 text-center text-xs text-[#706E6B]">Loading vouchers...</div>
              ) : activeCoupons.length === 0 ? (
                <div className="p-8 text-center space-y-2">
                  <Tag className="h-8 w-8 text-[#9E8975] mx-auto" />
                  <p className="text-xs text-[#706E6B]">No active coupon vouchers found.</p>
                  <Link
                    href="/admin/marketing/coupons/new"
                    className="inline-flex items-center gap-1 text-xs text-[#141413] font-semibold underline underline-offset-4"
                  >
                    Create the first coupon
                  </Link>
                </div>
              ) : (
                <div className="divide-y divide-[#E8E5DF]">
                  {activeCoupons.map((c) => (
                    <div
                      key={c.id}
                      className="p-3.5 flex items-center justify-between hover:bg-[#FBFBF9] transition-colors"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold text-[#141413] bg-[#F4F1EA] px-2 py-0.5 rounded-xs border border-[#E8E5DF]">
                            {c.code}
                          </span>
                          <span className="text-xs font-semibold text-[#141413]">
                            {c.discountType === 'PERCENTAGE'
                              ? `${c.discountValue}% OFF`
                              : `₹${c.discountValue} OFF`}
                          </span>
                        </div>
                        {c.description && (
                          <p className="text-[11px] text-[#706E6B]">{c.description}</p>
                        )}
                      </div>

                      <div className="text-right space-y-1">
                        <div className="text-xs font-sans text-[#141413]">
                          <span className="font-bold">{c.usedCount}</span> redemptions
                        </div>
                        <StatusBadge status={c.isActive ? 'ACTIVE' : 'INACTIVE'} size="sm" />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Section 2: Active Sales Campaigns */}
            <div className="bg-white rounded-xs border border-[#E8E5DF] overflow-hidden">
              <div className="p-4 bg-[#FBFBF9] border-b border-[#E8E5DF] flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Megaphone className="h-4 w-4 text-[#9E8975]" />
                  <h3 className="font-serif text-sm font-semibold text-[#141413]">
                    Featured Merchandising Campaigns
                  </h3>
                </div>
                <Link
                  href="/admin/marketing/campaigns"
                  className="text-xs text-[#9E8975] hover:text-[#141413] font-medium flex items-center gap-1 transition-colors"
                >
                  <span>View All Campaigns</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {isLoading ? (
                <div className="p-6 text-center text-xs text-[#706E6B]">Loading campaigns...</div>
              ) : activeCampaigns.length === 0 ? (
                <div className="p-8 text-center space-y-2">
                  <Calendar className="h-8 w-8 text-[#9E8975] mx-auto" />
                  <p className="text-xs text-[#706E6B]">No live merchandising campaigns currently scheduled.</p>
                  <Link
                    href="/admin/marketing/campaigns/new"
                    className="inline-flex items-center gap-1 text-xs text-[#141413] font-semibold underline underline-offset-4"
                  >
                    Launch a new campaign
                  </Link>
                </div>
              ) : (
                <div className="divide-y divide-[#E8E5DF]">
                  {activeCampaigns.map((camp) => (
                    <div
                      key={camp.id}
                      className="p-3.5 flex items-center justify-between hover:bg-[#FBFBF9] transition-colors"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-[#141413]">
                            {camp.name}
                          </span>
                          <span className="font-mono text-[10px] text-[#706E6B] bg-[#F4F1EA] px-1.5 py-0.5 rounded-xs">
                            /{camp.slug}
                          </span>
                        </div>
                        <span className="text-[11px] text-[#706E6B] block">
                          Starts: {camp.startDate} {camp.endDate ? `&middot; Ends: ${camp.endDate}` : ''}
                        </span>
                      </div>

                      <StatusBadge status={camp.isActive ? 'ACTIVE' : 'INACTIVE'} size="sm" />
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Section 3: Active Storefront Banners */}
            <div className="bg-white rounded-xs border border-[#E8E5DF] overflow-hidden">
              <div className="p-4 bg-[#FBFBF9] border-b border-[#E8E5DF] flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ImageIcon className="h-4 w-4 text-[#9E8975]" />
                  <h3 className="font-serif text-sm font-semibold text-[#141413]">
                    Active Storefront Banners
                  </h3>
                </div>
                <Link
                  href="/admin/marketing/banners"
                  className="text-xs text-[#9E8975] hover:text-[#141413] font-medium flex items-center gap-1 transition-colors"
                >
                  <span>View All Banners</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {isLoading ? (
                <div className="p-6 text-center text-xs text-[#706E6B]">Loading banners...</div>
              ) : activeBanners.length === 0 ? (
                <div className="p-8 text-center space-y-2">
                  <Layers className="h-8 w-8 text-[#9E8975] mx-auto" />
                  <p className="text-xs text-[#706E6B]">No active banners on storefront hero carousel.</p>
                  <Link
                    href="/admin/marketing/banners/new"
                    className="inline-flex items-center gap-1 text-xs text-[#141413] font-semibold underline underline-offset-4"
                  >
                    Add hero banner
                  </Link>
                </div>
              ) : (
                <div className="divide-y divide-[#E8E5DF]">
                  {activeBanners.map((b) => (
                    <div
                      key={b.id}
                      className="p-3.5 flex items-center justify-between hover:bg-[#FBFBF9] transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-16 relative bg-[#F4F1EA] rounded-xs overflow-hidden border border-[#E8E5DF] shrink-0">
                          <Image
                            src={b.imageUrl}
                            alt={b.altText || b.title}
                            fill
                            className="object-cover"
                            sizes="64px"
                          />
                        </div>
                        <div className="space-y-0.5">
                          <span className="text-xs font-semibold text-[#141413] block">
                            {b.title}
                          </span>
                          <span className="text-[10px] text-[#706E6B] font-mono flex items-center gap-1">
                            <span>Link: {b.destinationUrl}</span>
                            <ExternalLink className="h-2.5 w-2.5" />
                          </span>
                        </div>
                      </div>

                      <div className="text-right space-y-1">
                        <span className="text-[10px] text-[#706E6B] block">
                          Priority: #{b.displayOrder}
                        </span>
                        <StatusBadge status={b.isActive ? 'ACTIVE' : 'INACTIVE'} size="sm" />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </PermissionGuard>
  );
}
