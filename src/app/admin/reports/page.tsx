'use client';

// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Admin Reports & Analytics: Central Business Intelligence Overview Cockpit
// ==============================================================================

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  DollarSign,
  ShoppingCart,
  TrendingUp,
  Boxes,
  Users,
  CreditCard,
  Truck,
  Shirt,
  ArrowRight,
} from 'lucide-react';
import {
  AdminPageHeader,
  ErrorState,
} from '@/components/admin';
import { Spinner } from '@/components/shared';
import {
  PermissionGuard,
  ReportControls,
  ReportSubnav,
  MetricCard,
  TrendChartSvg,
  DistributionMeter,
  fetchReportsOverview,
  exportReportCSV,
  type ReportsOverviewKPIs,
  type TrendDataPoint,
  type CategoryPerformanceItem,
  type ProductPerformanceItem,
} from '@/features/admin';

export default function AdminReportsOverviewPage() {
  const [selectedDays, setSelectedDays] = useState<number>(30);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const [kpis, setKpis] = useState<ReportsOverviewKPIs | null>(null);
  const [trend, setTrend] = useState<TrendDataPoint[]>([]);
  const [categories, setCategories] = useState<CategoryPerformanceItem[]>([]);
  const [topProducts, setTopProducts] = useState<ProductPerformanceItem[]>([]);

  useEffect(() => {
    let isMounted = true;
    fetchReportsOverview(selectedDays)
      .then((data) => {
        if (!isMounted) return;
        setKpis(data.kpis);
        setTrend(data.trend);
        setCategories(data.categories);
        setTopProducts(data.recentTopProducts);
        setError(null);
        setIsLoading(false);
      })
      .catch((err) => {
        if (!isMounted) return;
        console.error('[ReportsOverviewPage] Failed to load reports data:', err);
        setError('Unable to load reporting data from Supabase backend.');
        setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [selectedDays]);

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const data = await fetchReportsOverview(selectedDays);
      setKpis(data.kpis);
      setTrend(data.trend);
      setCategories(data.categories);
      setTopProducts(data.recentTopProducts);
      setError(null);
    } catch (err) {
      console.error('[ReportsOverviewPage] Refresh error:', err);
      setError('Unable to refresh reports data.');
    } finally {
      setIsRefreshing(false);
    }
  }, [selectedDays]);

  const handleExportCSV = () => {
    if (!kpis) return;

    const headers = ['Date', 'Period Label', 'Gross Sales (INR)', 'Net Sales (INR)', 'GST Collected (INR)', 'Orders Count', 'Units Sold'];
    const rows = trend.map((t) => [
      t.date,
      t.label,
      t.grossSales,
      t.netSales,
      t.taxCollected,
      t.ordersCount,
      t.unitsSold,
    ]);

    exportReportCSV(
      `elavin-reports-overview-${selectedDays > 0 ? `${selectedDays}d` : 'all'}-${new Date().toISOString().split('T')[0]}`,
      headers,
      rows
    );
  };

  const breadcrumbs = [
    { label: 'Admin', href: '/admin' },
    { label: 'Reports & Analytics' },
  ];

  return (
    <PermissionGuard permission="REPORT_VIEW">
      <div className="space-y-6">
        {/* Header with Date Controls & CSV Export */}
        <AdminPageHeader
          title="Reports & Analytics Cockpit"
          subtitle="Authoritative business intelligence, commercial sales velocity, and inventory valuation across Elavin Fashion Hub."
          breadcrumbs={breadcrumbs}
          actions={
            <ReportControls
              selectedDays={selectedDays}
              onDaysChange={setSelectedDays}
              onRefresh={handleRefresh}
              onExportCSV={handleExportCSV}
              isRefreshing={isRefreshing}
            />
          }
        />

        {/* Unified Reports Subnavigation */}
        <ReportSubnav />

        {/* Loading State */}
        {isLoading && (
          <div className="bg-white border border-[#E8E5DF] p-12 text-center space-y-3">
            <Spinner size="lg" className="mx-auto text-[#141413]" />
            <p className="text-sm text-[#706E6B]">Aggregating financial and operational metrics from database...</p>
          </div>
        )}

        {/* Error State */}
        {error && !isLoading && (
          <ErrorState
            title="Failed to Load Reporting Intelligence"
            message={error}
            onRetry={handleRefresh}
          />
        )}

        {/* Main Content */}
        {!isLoading && !error && kpis && (
          <div className="space-y-6">
            {/* Primary KPI Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <MetricCard
                label="Gross Realized Revenue"
                value={`₹${kpis.grossSales.toLocaleString('en-IN')}`}
                subValue={`Net Sales: ₹${kpis.netSales.toLocaleString('en-IN')}`}
                trendPercentage={kpis.salesGrowthRate}
                trendLabel="vs prior period"
                icon={DollarSign}
              />
              <MetricCard
                label="Paid Customer Orders"
                value={kpis.paidOrdersCount.toLocaleString('en-IN')}
                subValue={`Total Inbound: ${kpis.totalOrders} orders`}
                trendPercentage={kpis.orderGrowthRate}
                trendLabel="vs prior period"
                icon={ShoppingCart}
              />
              <MetricCard
                label="Average Order Value (AOV)"
                value={`₹${kpis.averageOrderValue.toLocaleString('en-IN')}`}
                subValue={`${kpis.unitsSold} total garment units sold`}
                icon={TrendingUp}
                badge="Prepaid Luxury"
              />
              <MetricCard
                label="Vault Inventory Valuation"
                value={`₹${kpis.totalInventoryValuation.toLocaleString('en-IN')}`}
                subValue={`${kpis.totalInventoryUnits.toLocaleString('en-IN')} units ready in vault`}
                icon={Boxes}
                badge="Asset Value"
              />
            </div>

            {/* Visual Analytics Row: Revenue Trend & Category Distribution */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Sales Revenue Trend */}
              <div className="lg:col-span-2">
                <TrendChartSvg
                  title="Commercial Revenue Velocity"
                  subtitle={`Daily gross revenue realized in selected ${selectedDays > 0 ? `${selectedDays} days` : 'period'}`}
                  points={trend.map((t) => ({ label: t.label, value: t.grossSales }))}
                  valuePrefix="₹"
                  height={220}
                />
              </div>

              {/* Category Share Distribution */}
              <div className="lg:col-span-1">
                <DistributionMeter
                  title="Category Revenue Share"
                  subtitle="Contribution by apparel silhouette"
                  items={categories.map((c) => ({
                    label: c.category,
                    subLabel: `${c.unitsSold} units`,
                    value: c.revenue,
                    percentage: c.percentageOfRevenue,
                    displayValue: `₹${c.revenue.toLocaleString('en-IN')}`,
                    color: '#9E8975',
                  }))}
                />
              </div>
            </div>

            {/* Deep-Dive Route Navigation Matrix */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-xl text-[#141413]">Dedicated Reporting Modules</h2>
                <span className="text-xs text-[#706E6B]">8 Specialized Audit & Analytics Portals</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <Link
                  href="/admin/reports/sales"
                  className="bg-white border border-[#E8E5DF] p-5 shadow-xs hover:border-[#141413] transition-colors group flex flex-col justify-between"
                >
                  <div className="space-y-2">
                    <div className="p-2 bg-[#F4F1EA] text-[#141413] w-fit rounded-xs">
                      <DollarSign className="h-4 w-4" />
                    </div>
                    <h3 className="font-serif text-base text-[#141413] group-hover:text-[#9E8975] transition-colors">
                      Sales & Revenue
                    </h3>
                    <p className="text-xs text-[#706E6B] leading-relaxed">
                      Revenue breakdowns, time-series velocity, payment methods, and average ticket size.
                    </p>
                  </div>
                  <div className="flex items-center gap-1 text-xs text-[#141413] font-medium pt-3 mt-3 border-t border-[#F4F1EA]">
                    <span>View Analytics</span>
                    <ArrowRight className="h-3.5 w-3.5 group-hover:translate-x-1 transition-transform" />
                  </div>
                </Link>

                <Link
                  href="/admin/reports/orders"
                  className="bg-white border border-[#E8E5DF] p-5 shadow-xs hover:border-[#141413] transition-colors group flex flex-col justify-between"
                >
                  <div className="space-y-2">
                    <div className="p-2 bg-[#F4F1EA] text-[#141413] w-fit rounded-xs">
                      <ShoppingCart className="h-4 w-4" />
                    </div>
                    <h3 className="font-serif text-base text-[#141413] group-hover:text-[#9E8975] transition-colors">
                      Order Trends & Funnel
                    </h3>
                    <p className="text-xs text-[#706E6B] leading-relaxed">
                      Status distribution, fulfillment turnaround times, dispatch velocity, and state breakdown.
                    </p>
                  </div>
                  <div className="flex items-center gap-1 text-xs text-[#141413] font-medium pt-3 mt-3 border-t border-[#F4F1EA]">
                    <span>View Funnel</span>
                    <ArrowRight className="h-3.5 w-3.5 group-hover:translate-x-1 transition-transform" />
                  </div>
                </Link>

                <Link
                  href="/admin/reports/products"
                  className="bg-white border border-[#E8E5DF] p-5 shadow-xs hover:border-[#141413] transition-colors group flex flex-col justify-between"
                >
                  <div className="space-y-2">
                    <div className="p-2 bg-[#F4F1EA] text-[#141413] w-fit rounded-xs">
                      <Shirt className="h-4 w-4" />
                    </div>
                    <h3 className="font-serif text-base text-[#141413] group-hover:text-[#9E8975] transition-colors">
                      Product Velocity
                    </h3>
                    <p className="text-xs text-[#706E6B] leading-relaxed">
                      Top grossing garments, size curves (XS-XL), category velocity, and low-stock alarms.
                    </p>
                  </div>
                  <div className="flex items-center gap-1 text-xs text-[#141413] font-medium pt-3 mt-3 border-t border-[#F4F1EA]">
                    <span>View Velocity</span>
                    <ArrowRight className="h-3.5 w-3.5 group-hover:translate-x-1 transition-transform" />
                  </div>
                </Link>

                <Link
                  href="/admin/reports/inventory"
                  className="bg-white border border-[#E8E5DF] p-5 shadow-xs hover:border-[#141413] transition-colors group flex flex-col justify-between"
                >
                  <div className="space-y-2">
                    <div className="p-2 bg-[#F4F1EA] text-[#141413] w-fit rounded-xs">
                      <Boxes className="h-4 w-4" />
                    </div>
                    <h3 className="font-serif text-base text-[#141413] group-hover:text-[#9E8975] transition-colors">
                      Inventory & Valuation
                    </h3>
                    <p className="text-xs text-[#706E6B] leading-relaxed">
                      Vault valuation in INR, safety stock depletion alerts, and aging SKU analysis.
                    </p>
                  </div>
                  <div className="flex items-center gap-1 text-xs text-[#141413] font-medium pt-3 mt-3 border-t border-[#F4F1EA]">
                    <span>View Vault</span>
                    <ArrowRight className="h-3.5 w-3.5 group-hover:translate-x-1 transition-transform" />
                  </div>
                </Link>

                <Link
                  href="/admin/reports/customers"
                  className="bg-white border border-[#E8E5DF] p-5 shadow-xs hover:border-[#141413] transition-colors group flex flex-col justify-between"
                >
                  <div className="space-y-2">
                    <div className="p-2 bg-[#F4F1EA] text-[#141413] w-fit rounded-xs">
                      <Users className="h-4 w-4" />
                    </div>
                    <h3 className="font-serif text-base text-[#141413] group-hover:text-[#9E8975] transition-colors">
                      Customer Insights & LTV
                    </h3>
                    <p className="text-xs text-[#706E6B] leading-relaxed">
                      Haute VIP cohorts, repeat buying rates, client retention, and top patrons ledger.
                    </p>
                  </div>
                  <div className="flex items-center gap-1 text-xs text-[#141413] font-medium pt-3 mt-3 border-t border-[#F4F1EA]">
                    <span>View Patrons</span>
                    <ArrowRight className="h-3.5 w-3.5 group-hover:translate-x-1 transition-transform" />
                  </div>
                </Link>

                <Link
                  href="/admin/reports/finance"
                  className="bg-white border border-[#E8E5DF] p-5 shadow-xs hover:border-[#141413] transition-colors group flex flex-col justify-between"
                >
                  <div className="space-y-2">
                    <div className="p-2 bg-[#F4F1EA] text-[#141413] w-fit rounded-xs">
                      <CreditCard className="h-4 w-4" />
                    </div>
                    <h3 className="font-serif text-base text-[#141413] group-hover:text-[#9E8975] transition-colors">
                      Financial P&L & Taxes
                    </h3>
                    <p className="text-xs text-[#706E6B] leading-relaxed">
                      Statutory GST breakdowns (CGST/SGST), gateway fee deductions, and net cash realization.
                    </p>
                  </div>
                  <div className="flex items-center gap-1 text-xs text-[#141413] font-medium pt-3 mt-3 border-t border-[#F4F1EA]">
                    <span>View P&L</span>
                    <ArrowRight className="h-3.5 w-3.5 group-hover:translate-x-1 transition-transform" />
                  </div>
                </Link>

                <Link
                  href="/admin/reports/procurement"
                  className="bg-white border border-[#E8E5DF] p-5 shadow-xs hover:border-[#141413] transition-colors group flex flex-col justify-between"
                >
                  <div className="space-y-2">
                    <div className="p-2 bg-[#F4F1EA] text-[#141413] w-fit rounded-xs">
                      <Truck className="h-4 w-4" />
                    </div>
                    <h3 className="font-serif text-base text-[#141413] group-hover:text-[#9E8975] transition-colors">
                      Procurement & Spend
                    </h3>
                    <p className="text-xs text-[#706E6B] leading-relaxed">
                      Artisan mill purchase order spend, open liabilities, and GRN inspection acceptance rates.
                    </p>
                  </div>
                  <div className="flex items-center gap-1 text-xs text-[#141413] font-medium pt-3 mt-3 border-t border-[#F4F1EA]">
                    <span>View Spend</span>
                    <ArrowRight className="h-3.5 w-3.5 group-hover:translate-x-1 transition-transform" />
                  </div>
                </Link>

                <Link
                  href="/admin/analytics"
                  className="bg-white border border-[#E8E5DF] p-5 shadow-xs hover:border-[#141413] transition-colors group flex flex-col justify-between"
                >
                  <div className="space-y-2">
                    <div className="p-2 bg-[#F4F1EA] text-[#141413] w-fit rounded-xs">
                      <TrendingUp className="h-4 w-4" />
                    </div>
                    <h3 className="font-serif text-base text-[#141413] group-hover:text-[#9E8975] transition-colors">
                      Executive BI Cockpit
                    </h3>
                    <p className="text-xs text-[#706E6B] leading-relaxed">
                      High-level executive metrics, macro-trend visualizations, and cross-domain health.
                    </p>
                  </div>
                  <div className="flex items-center gap-1 text-xs text-[#141413] font-medium pt-3 mt-3 border-t border-[#F4F1EA]">
                    <span>Open Cockpit</span>
                    <ArrowRight className="h-3.5 w-3.5 group-hover:translate-x-1 transition-transform" />
                  </div>
                </Link>
              </div>
            </div>

            {/* Top Revenue Garments Summary Table */}
            <div className="bg-white border border-[#E8E5DF] shadow-xs overflow-hidden">
              <div className="p-5 border-b border-[#E8E5DF] flex items-center justify-between">
                <div>
                  <h3 className="font-serif text-lg text-[#141413]">Top Performing Garments</h3>
                  <p className="text-xs text-[#706E6B]">Highest revenue generating pieces in selected window</p>
                </div>
                <Link
                  href="/admin/reports/products"
                  className="text-xs text-[#141413] hover:text-[#9E8975] font-medium flex items-center gap-1"
                >
                  <span>All Products</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {topProducts.length === 0 ? (
                <div className="p-8 text-center text-xs text-[#706E6B]">
                  No sales recorded for individual products in selected window.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-[#FBFBF9] text-[#706E6B] border-b border-[#E8E5DF] uppercase text-[10px] tracking-wider">
                      <tr>
                        <th className="px-5 py-3 font-semibold">SKU</th>
                        <th className="px-5 py-3 font-semibold">Garment Name</th>
                        <th className="px-5 py-3 font-semibold">Category</th>
                        <th className="px-5 py-3 font-semibold text-right">Units Sold</th>
                        <th className="px-5 py-3 font-semibold text-right">Unit Price</th>
                        <th className="px-5 py-3 font-semibold text-right">Total Revenue</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E8E5DF]">
                      {topProducts.map((p) => (
                        <tr key={p.sku} className="hover:bg-[#F4F1EA]/50 transition-colors">
                          <td className="px-5 py-3 font-mono font-medium text-[#141413]">{p.sku}</td>
                          <td className="px-5 py-3 font-medium text-[#141413]">{p.name}</td>
                          <td className="px-5 py-3 text-[#706E6B]">{p.category}</td>
                          <td className="px-5 py-3 text-right font-sans font-medium text-[#141413]">
                            {p.unitsSold}
                          </td>
                          <td className="px-5 py-3 text-right font-sans text-[#706E6B]">
                            ₹{p.basePrice.toLocaleString('en-IN')}
                          </td>
                          <td className="px-5 py-3 text-right font-sans font-semibold text-[#141413]">
                            ₹{p.revenue.toLocaleString('en-IN')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </PermissionGuard>
  );
}
