'use client';

// ==============================================================================
// ELAVIN FASHION HUB — Administrative Operations Cockpit (Overview Dashboard)
// Real Supabase Database Metrics, Date-Range Filters & Operational Queues
// ==============================================================================

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  TrendingUp,
  ShoppingCart,
  Boxes,
  Users,
  AlertTriangle,
  RefreshCw,
  Plus,
  ArrowRight,
  Clock,
  CheckCircle2,
  Package,
  RotateCcw,
  Truck,
} from 'lucide-react';
import {
  AdminPageHeader,
  StatusBadge,
  DataTable,
  EmptyState,
  ErrorState,
} from '@/components/admin';
import {
  fetchDashboardOverviewData,
  type DashboardMetrics,
  type RecentOrderSummary,
  type LowStockAlertItem,
  PermissionGuard,
  useStaffAuth,
} from '@/features/admin';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { Button, Spinner } from '@/components/shared';

function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatDate(dateStr: string): string {
  try {
    const d = new Date(dateStr);
    return new Intl.DateTimeFormat('en-IN', {
      day: 'numeric',
      month: 'short',
      hour: 'numeric',
      minute: '2-digit',
    }).format(d);
  } catch {
    return dateStr;
  }
}

export default function AdminOverviewPage() {
  const { hasPermission, isSuperAdmin } = useStaffAuth();
  const [dateRange, setDateRange] = useState<number>(30);
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [recentOrders, setRecentOrders] = useState<RecentOrderSummary[]>([]);
  const [lowStockItems, setLowStockItems] = useState<LowStockAlertItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [isRealtimeActive, setIsRealtimeActive] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const canViewFinancials = isSuperAdmin || hasPermission('FINANCE_REPORT_VIEW');
  const canViewOrders = isSuperAdmin || hasPermission('ORDER_VIEW');
  const canViewInventory = isSuperAdmin || hasPermission('INVENTORY_VIEW');
  const canCreateProduct = isSuperAdmin || hasPermission('PRODUCT_CREATE');
  const canCreatePO = isSuperAdmin || hasPermission('PROCUREMENT_CREATE');
  const canCreateCoupon = isSuperAdmin || hasPermission('COUPON_CREATE');
  const canViewReports = isSuperAdmin || hasPermission('REPORT_VIEW');
  const hasQuickActions =
    canCreateProduct || canViewInventory || canCreatePO || canCreateCoupon || canViewReports;

  const fetchData = useCallback(async (days: number) => {
    try {
      const data = await fetchDashboardOverviewData(days);
      return { success: true as const, data };
    } catch (err: unknown) {
      console.error('[AdminOverview] Failed to load dashboard metrics:', err);
      return { success: false as const, error: 'Unable to aggregate operational metrics from Supabase database.' };
    }
  }, []);

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    setError(null);
    const res = await fetchData(dateRange);
    if (res.success) {
      setMetrics(res.data.metrics);
      setRecentOrders(res.data.recentOrders);
      setLowStockItems(res.data.lowStockItems);
    } else {
      setError(res.error);
    }
    setIsRefreshing(false);
  }, [dateRange, fetchData]);

  const handleRetry = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    const res = await fetchData(dateRange);
    if (res.success) {
      setMetrics(res.data.metrics);
      setRecentOrders(res.data.recentOrders);
      setLowStockItems(res.data.lowStockItems);
    } else {
      setError(res.error);
    }
    setIsLoading(false);
  }, [dateRange, fetchData]);

  useEffect(() => {
    let isMounted = true;
    fetchData(dateRange).then((res) => {
      if (!isMounted) return;
      if (res.success) {
        setMetrics(res.data.metrics);
        setRecentOrders(res.data.recentOrders);
        setLowStockItems(res.data.lowStockItems);
      } else {
        setError(res.error);
      }
      setIsLoading(false);
    });

    return () => {
      isMounted = false;
    };
  }, [dateRange, fetchData]);

  // Supabase Realtime Postgres Changes Subscription (UI-02)
  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    let debounceTimer: ReturnType<typeof setTimeout> | null = null;
    const triggerDebouncedRefresh = () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        handleRefresh();
      }, 500);
    };

    const channel = supabase
      .channel('admin-cockpit-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'orders' },
        () => {
          triggerDebouncedRefresh();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'inventory' },
        () => {
          triggerDebouncedRefresh();
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          setIsRealtimeActive(true);
        } else if (status === 'CLOSED' || status === 'CHANNEL_ERROR') {
          setIsRealtimeActive(false);
        }
      });

    return () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      supabase.removeChannel(channel);
    };
  }, [handleRefresh]);

  return (
    <PermissionGuard permission="DASHBOARD_VIEW">
    <div className="space-y-8">
      {/* Page Header with Date Filter Controls */}
      <AdminPageHeader
        title="Operations Cockpit"
        subtitle="Real-time commercial volume, inventory vault status, and dispatch queues"
        actions={
          <div className="flex items-center gap-2">
            {isRealtimeActive && (
              <span className="inline-flex items-center gap-1.5 px-2 py-1 text-[10px] font-medium tracking-wider uppercase bg-[#E8F5E9] text-[#2E7D32] border border-[#C8E6C9]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#2E7D32] animate-pulse" />
                Live Sync
              </span>
            )}

            <select
              value={dateRange}
              onChange={(e) => {
                setDateRange(Number(e.target.value));
                setIsLoading(true);
              }}
              disabled={isLoading || isRefreshing}
              className="text-xs border border-[#E8E5DF] bg-white px-3 py-1.5 text-[#141413] focus:border-[#141413] focus:outline-none"
            >
              <option value={7}>Last 7 Days</option>
              <option value={30}>Last 30 Days</option>
              <option value={90}>Last 90 Days</option>
              <option value={0}>All Time</option>
            </select>

            <button
              type="button"
              onClick={handleRefresh}
              disabled={isLoading || isRefreshing}
              className="inline-flex items-center justify-center p-1.5 border border-[#E8E5DF] bg-white text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] transition-colors"
              title="Refresh live metrics"
            >
              <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            </button>
          </div>
        }
      />

      {error ? (
        <ErrorState
          title="Overview Data Load Error"
          message={error}
          onRetry={handleRetry}
        />
      ) : isLoading ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="h-28 bg-white border border-[#E8E5DF] p-5 animate-pulse" />
            ))}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="h-64 bg-white border border-[#E8E5DF] animate-pulse" />
            <div className="h-64 bg-white border border-[#E8E5DF] animate-pulse" />
          </div>
        </div>
      ) : metrics ? (
        <>
          {/* Primary KPI Metric Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* KPI 1: Gross Sales (Permission guarded) */}
            <div className="p-5 bg-white border border-[#E8E5DF] shadow-2xs space-y-2">
              <div className="flex items-center justify-between text-[#9E8975]">
                <span className="text-[10px] uppercase tracking-[0.18em] font-medium">
                  {canViewFinancials ? 'Gross Revenue' : 'Commercial Volume'}
                </span>
                <TrendingUp className="h-4 w-4" />
              </div>
              <p className="font-sans text-2xl font-bold tabular-nums text-[#141413]">
                {canViewFinancials ? formatINR(metrics.grossSales) : `${metrics.totalOrders} Placed`}
              </p>
              <p className="text-[11px] text-[#706E6B]">
                {canViewFinancials
                  ? `GST Collected: ${formatINR(metrics.taxCollected)}`
                  : 'Financial figures restricted by RBAC'}
              </p>
            </div>

            {/* KPI 2: Total Orders */}
            <div className="p-5 bg-white border border-[#E8E5DF] shadow-2xs space-y-2">
              <div className="flex items-center justify-between text-[#9E8975]">
                <span className="text-[10px] uppercase tracking-[0.18em] font-medium">
                  Total Orders
                </span>
                <ShoppingCart className="h-4 w-4" />
              </div>
              <p className="font-sans text-2xl font-bold tabular-nums text-[#141413]">
                {metrics.totalOrders}
              </p>
              <p className="text-[11px] text-[#706E6B]">
                <span className="text-[#059669] font-medium">{metrics.ordersDelivered} delivered</span> &middot;{' '}
                <span className="text-[#D97706] font-medium">{metrics.ordersConfirmed + metrics.ordersDispatched} in flight</span>
              </p>
            </div>

            {/* KPI 3: Luxury Catalog Scope */}
            <div className="p-5 bg-white border border-[#E8E5DF] shadow-2xs space-y-2">
              <div className="flex items-center justify-between text-[#9E8975]">
                <span className="text-[10px] uppercase tracking-[0.18em] font-medium">
                  Published Styles
                </span>
                <Boxes className="h-4 w-4" />
              </div>
              <p className="font-sans text-2xl font-bold tabular-nums text-[#141413]">
                {metrics.publishedProducts}
              </p>
              <p className="text-[11px] text-[#706E6B]">
                <span>{metrics.totalProducts} total styles in vault</span>
              </p>
            </div>

            {/* KPI 4: Customers Directory */}
            <div className="p-5 bg-white border border-[#E8E5DF] shadow-2xs space-y-2">
              <div className="flex items-center justify-between text-[#9E8975]">
                <span className="text-[10px] uppercase tracking-[0.18em] font-medium">
                  Client Base
                </span>
                <Users className="h-4 w-4" />
              </div>
              <p className="font-sans text-2xl font-bold tabular-nums text-[#141413]">
                {metrics.totalCustomers}
              </p>
              <p className="text-[11px] text-[#706E6B]">
                <span>Registered patron profiles</span>
              </p>
            </div>
          </div>

          {/* Operational Pipeline Summary (Permission-Filtered Status Cards) */}
          {(canViewOrders || canViewInventory) && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {canViewOrders && (
            <Link
              href="/admin/orders?status=CONFIRMED"
              className="p-3.5 bg-[#FBFBF9] border border-[#E8E5DF] hover:border-[#141413] transition group"
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] uppercase font-semibold text-[#854D0E] tracking-wider">
                  Needs Packing
                </span>
                <Package className="h-3.5 w-3.5 text-[#854D0E]" />
              </div>
              <p className="text-xl font-sans font-bold tabular-nums text-[#141413] mt-1">
                {metrics.ordersConfirmed}
              </p>
              <span className="text-[10px] text-[#706E6B] flex items-center gap-1 mt-1 group-hover:text-[#141413]">
                <span>View fulfillment queue</span>
                <ArrowRight className="h-2.5 w-2.5" />
              </span>
            </Link>
            )}

            {canViewOrders && (
            <Link
              href="/admin/orders?status=SHIPPED"
              className="p-3.5 bg-[#FBFBF9] border border-[#E8E5DF] hover:border-[#141413] transition group"
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] uppercase font-semibold text-[#047857] tracking-wider">
                  Dispatched
                </span>
                <Truck className="h-3.5 w-3.5 text-[#047857]" />
              </div>
              <p className="text-xl font-sans font-bold tabular-nums text-[#141413] mt-1">
                {metrics.ordersDispatched}
              </p>
              <span className="text-[10px] text-[#706E6B] flex items-center gap-1 mt-1 group-hover:text-[#141413]">
                <span>Track active couriers</span>
                <ArrowRight className="h-2.5 w-2.5" />
              </span>
            </Link>
            )}

            {canViewInventory && (
            <Link
              href="/admin/inventory/low-stock"
              className="p-3.5 bg-[#FBFBF9] border border-[#E8E5DF] hover:border-[#141413] transition group"
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] uppercase font-semibold text-[#B91C1C] tracking-wider">
                  Stock Alerts
                </span>
                <AlertTriangle className="h-3.5 w-3.5 text-[#B91C1C]" />
              </div>
              <p className="text-xl font-sans font-bold tabular-nums text-[#141413] mt-1">
                {metrics.lowStockCount + metrics.outOfStockCount}
              </p>
              <span className="text-[10px] text-[#706E6B] flex items-center gap-1 mt-1 group-hover:text-[#141413]">
                <span>Inspect inventory balances</span>
                <ArrowRight className="h-2.5 w-2.5" />
              </span>
            </Link>
            )}

            {canViewOrders && (
            <Link
              href="/admin/orders"
              className="p-3.5 bg-[#FBFBF9] border border-[#E8E5DF] hover:border-[#141413] transition group"
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] uppercase font-semibold text-[#6B21A8] tracking-wider">
                  Order Requests
                </span>
                <RotateCcw className="h-3.5 w-3.5 text-[#6B21A8]" />
              </div>
              <p className="text-xl font-sans font-bold tabular-nums text-[#141413] mt-1">
                {metrics.pendingReturnsCount}
              </p>
              <span className="text-[10px] text-[#706E6B] flex items-center gap-1 mt-1 group-hover:text-[#141413]">
                <span>Review customer claims</span>
                <ArrowRight className="h-2.5 w-2.5" />
              </span>
            </Link>
            )}
          </div>
          )}

          {/* Side-by-Side Operational Panels (Permission-Filtered) */}
          {(canViewOrders || canViewInventory) && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Left: Recent Customer Orders */}
            {canViewOrders && (
            <div className="bg-white border border-[#E8E5DF] overflow-hidden">
              <div className="px-5 py-4 border-b border-[#E8E5DF] flex items-center justify-between bg-[#FBFBF9]">
                <div>
                  <h3 className="font-serif text-base text-[#141413] font-medium">Recent Customer Orders</h3>
                  <p className="text-[11px] text-[#706E6B]">Latest commerce transactions from storefront</p>
                </div>
                <Link
                  href="/admin/orders"
                  className="text-xs text-[#141413] hover:text-[#9E8975] font-medium flex items-center gap-1"
                >
                  <span>View All</span>
                  <ArrowRight className="h-3 w-3" />
                </Link>
              </div>

              {recentOrders.length === 0 ? (
                <EmptyState
                  title="No Orders Recorded"
                  description="When clients place orders on the storefront, they will stream into this operational ledger."
                />
              ) : (
                <div className="divide-y divide-[#E8E5DF]">
                  {recentOrders.map((ord) => (
                    <div
                      key={ord.id}
                      className="p-4 flex items-center justify-between gap-3 hover:bg-[#FBFBF9] transition"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-semibold text-[#141413]">
                            {ord.orderNumber}
                          </span>
                          <StatusBadge status={ord.orderStatus} type="order" size="sm" />
                          <StatusBadge status={ord.paymentStatus} type="payment" size="sm" />
                        </div>
                        <p className="text-xs text-[#706E6B] truncate">
                          {ord.customerName} &middot; {ord.itemsCount} {ord.itemsCount === 1 ? 'garment' : 'garments'}
                        </p>
                      </div>

                      <div className="text-right shrink-0 space-y-1">
                        <p className="font-sans text-xs font-bold tabular-nums text-[#141413]">
                          {formatINR(ord.totalAmount)}
                        </p>
                        <p className="text-[10px] text-[#9E8975] font-mono">
                          {formatDate(ord.createdAt)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            )}

            {/* Right: Low Stock & Inventory Critical Items */}
            {canViewInventory && (
            <div className="bg-white border border-[#E8E5DF] overflow-hidden">
              <div className="px-5 py-4 border-b border-[#E8E5DF] flex items-center justify-between bg-[#FBFBF9]">
                <div>
                  <h3 className="font-serif text-base text-[#141413] font-medium">Critical Stock Thresholds</h3>
                  <p className="text-[11px] text-[#706E6B]">SKUs at or below warehouse safety levels</p>
                </div>
                <Link
                  href="/admin/inventory"
                  className="text-xs text-[#141413] hover:text-[#9E8975] font-medium flex items-center gap-1"
                >
                  <span>Inventory Desk</span>
                  <ArrowRight className="h-3 w-3" />
                </Link>
              </div>

              {lowStockItems.length === 0 ? (
                <EmptyState
                  title="Inventory Vault Healthy"
                  description="All garment SKUs are currently above configured safety replenishment thresholds."
                />
              ) : (
                <div className="divide-y divide-[#E8E5DF]">
                  {lowStockItems.map((item, idx) => (
                    <div
                      key={`${item.sku}-${idx}`}
                      className="p-4 flex items-center justify-between gap-3 hover:bg-[#FBFBF9] transition"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-semibold text-[#141413]">
                            {item.sku}
                          </span>
                          <span className="text-[10px] px-1.5 py-0.2 bg-[#F4F1EA] text-[#141413] font-medium border border-[#E8E5DF]">
                            Size: {item.size}
                          </span>
                          <StatusBadge status={item.status} type="stock" size="sm" />
                        </div>
                        <p className="text-xs text-[#706E6B] truncate">
                          {item.productName}
                        </p>
                      </div>

                      <div className="text-right shrink-0 space-y-0.5">
                        <p className="font-sans text-xs font-bold tabular-nums text-[#B91C1C]">
                          {item.availableStock} in stock
                        </p>
                        <p className="text-[10px] text-[#9E8975]">
                          Safety Level: {item.safetyStock}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            )}
          </div>
          )}

          {/* Quick Action Dock (Permission-Filtered) */}
          {hasQuickActions && (
          <div className="border border-[#E8E5DF] bg-[#FBFBF9] p-5">
            <span className="text-[10px] uppercase font-semibold text-[#9E8975] tracking-widest block mb-3">
              Frequent Operational Actions
            </span>
            <div className="flex items-center gap-3 flex-wrap">
              {canCreateProduct && (
              <Link href="/admin/products/new">
                <Button
                  variant="primary"
                  size="sm"
                  leftIcon={<Plus className="h-3.5 w-3.5" />}
                >
                  Create Product
                </Button>
              </Link>
              )}
              {canViewInventory && (
              <Link href="/admin/inventory">
                <Button variant="outline" size="sm">
                  Stock Overview
                </Button>
              </Link>
              )}
              {canCreatePO && (
              <Link href="/admin/procurement/purchase-orders/new">
                <Button variant="outline" size="sm">
                  New Purchase Order
                </Button>
              </Link>
              )}
              {canCreateCoupon && (
              <Link href="/admin/coupons/new">
                <Button variant="outline" size="sm">
                  Issue Promo Coupon
                </Button>
              </Link>
              )}
              {canViewReports && (
              <Link href="/admin/reports/sales">
                <Button variant="outline" size="sm">
                  Sales Reports
                </Button>
              </Link>
              )}
            </div>
          </div>
          )}
        </>
      ) : null}
    </div>
    </PermissionGuard>
  );
}
