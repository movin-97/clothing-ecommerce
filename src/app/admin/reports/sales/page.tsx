'use client';

// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Admin Reports: Sales & Commercial Revenue Analytics
// ==============================================================================

import React, { useState, useEffect, useCallback } from 'react';
import { DollarSign, ShoppingCart, TrendingUp, CreditCard, Receipt, Truck } from 'lucide-react';
import { AdminPageHeader, ErrorState } from '@/components/admin';
import { Spinner } from '@/components/shared';
import {
  PermissionGuard,
  ReportControls,
  ReportSubnav,
  MetricCard,
  TrendChartSvg,
  DistributionMeter,
  fetchSalesReport,
  exportReportCSV,
  type TrendDataPoint,
  type CategoryPerformanceItem,
} from '@/features/admin';

export default function AdminSalesReportPage() {
  const [selectedDays, setSelectedDays] = useState<number>(30);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const [kpis, setKpis] = useState<{
    grossSales: number;
    netSales: number;
    taxCollected: number;
    shippingRevenue: number;
    paidOrdersCount: number;
    averageOrderValue: number;
    totalDiscounts: number;
  } | null>(null);

  const [trend, setTrend] = useState<TrendDataPoint[]>([]);
  const [paymentDistribution, setPaymentDistribution] = useState<
    { status: string; count: number; volume: number; percentage: number }[]
  >([]);
  const [categories, setCategories] = useState<CategoryPerformanceItem[]>([]);

  useEffect(() => {
    let isMounted = true;
    fetchSalesReport(selectedDays)
      .then((data) => {
        if (!isMounted) return;
        setKpis(data.kpis);
        setTrend(data.trend);
        setPaymentDistribution(data.paymentDistribution);
        setCategories(data.categoryBreakdown);
        setError(null);
        setIsLoading(false);
      })
      .catch((err) => {
        if (!isMounted) return;
        console.error('[SalesReportPage] Error fetching sales report:', err);
        setError('Unable to load sales analytics from Supabase.');
        setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [selectedDays]);

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const data = await fetchSalesReport(selectedDays);
      setKpis(data.kpis);
      setTrend(data.trend);
      setPaymentDistribution(data.paymentDistribution);
      setCategories(data.categoryBreakdown);
      setError(null);
    } catch (err) {
      console.error('[SalesReportPage] Error refreshing sales report:', err);
      setError('Unable to refresh sales analytics.');
    } finally {
      setIsRefreshing(false);
    }
  }, [selectedDays]);

  const handleExportCSV = () => {
    if (!kpis) return;

    const headers = ['Date', 'Period Label', 'Gross Revenue (INR)', 'Net Merchandise (INR)', 'GST Collected (INR)', 'Paid Orders', 'Units Sold'];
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
      `elavin-sales-analytics-${selectedDays > 0 ? `${selectedDays}d` : 'all'}-${new Date().toISOString().split('T')[0]}`,
      headers,
      rows
    );
  };

  const breadcrumbs = [
    { label: 'Admin', href: '/admin' },
    { label: 'Reports', href: '/admin/reports' },
    { label: 'Sales & Revenue' },
  ];

  return (
    <PermissionGuard permission="REPORT_VIEW">
      <div className="space-y-6">
        <AdminPageHeader
          title="Sales & Revenue Analytics"
          subtitle="Commercial velocity, gross sales, merchandise subtotals, and average ticket size across Elavin Fashion Hub."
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

        <ReportSubnav />

        {isLoading && (
          <div className="bg-white border border-[#E8E5DF] p-12 text-center space-y-3">
            <Spinner size="lg" className="mx-auto text-[#141413]" />
            <p className="text-sm text-[#706E6B]">Computing authoritative commercial sales figures...</p>
          </div>
        )}

        {error && !isLoading && (
          <ErrorState
            title="Failed to Load Sales Analytics"
            message={error}
            onRetry={handleRefresh}
          />
        )}

        {!isLoading && !error && kpis && (
          <div className="space-y-6">
            {/* KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
              <MetricCard
                label="Gross Sales"
                value={`₹${kpis.grossSales.toLocaleString('en-IN')}`}
                icon={DollarSign}
                badge="Paid"
              />
              <MetricCard
                label="Net Merchandise"
                value={`₹${kpis.netSales.toLocaleString('en-IN')}`}
                icon={CreditCard}
                badge="Pre-Tax"
              />
              <MetricCard
                label="GST Collected"
                value={`₹${kpis.taxCollected.toLocaleString('en-IN')}`}
                icon={Receipt}
                badge="Tax"
              />
              <MetricCard
                label="Shipping Fee"
                value={`₹${kpis.shippingRevenue.toLocaleString('en-IN')}`}
                icon={Truck}
                badge="Courier"
              />
              <MetricCard
                label="Paid Orders"
                value={kpis.paidOrdersCount.toLocaleString('en-IN')}
                icon={ShoppingCart}
                badge="Completed"
              />
              <MetricCard
                label="Average Order Value"
                value={`₹${kpis.averageOrderValue.toLocaleString('en-IN')}`}
                icon={TrendingUp}
                badge="AOV"
              />
            </div>

            {/* Visual Charts */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2">
                <TrendChartSvg
                  title="Daily Gross Revenue Trend"
                  subtitle={`Commercial sales trajectory over selected ${selectedDays > 0 ? `${selectedDays} days` : 'period'}`}
                  points={trend.map((t) => ({ label: t.label, value: t.grossSales }))}
                  valuePrefix="₹"
                  height={240}
                />
              </div>

              <div className="space-y-6 lg:col-span-1">
                {/* Payment Status Breakdown */}
                <DistributionMeter
                  title="Payment Status Distribution"
                  subtitle="Transaction outcomes across all checkout sessions"
                  items={paymentDistribution.map((p) => ({
                    label: p.status,
                    subLabel: `${p.count} orders`,
                    value: p.volume,
                    percentage: p.percentage,
                    displayValue: `₹${p.volume.toLocaleString('en-IN')}`,
                    color: p.status === 'PAID' ? '#141413' : p.status === 'FAILED' ? '#BE123C' : '#9E8975',
                  }))}
                />

                {/* Category Contribution */}
                <DistributionMeter
                  title="Category Revenue Share"
                  subtitle="Merchandise sales by category"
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

            {/* Day-by-Day Financial Breakdown Table */}
            <div className="bg-white border border-[#E8E5DF] shadow-xs overflow-hidden">
              <div className="p-5 border-b border-[#E8E5DF] flex items-center justify-between">
                <div>
                  <h3 className="font-serif text-lg text-[#141413]">Daily Sales & Volume Ledger</h3>
                  <p className="text-xs text-[#706E6B]">Granular audit breakdown by calendar date</p>
                </div>
                <span className="text-xs text-[#706E6B] font-mono">{trend.length} Recorded Days</span>
              </div>

              {trend.length === 0 ? (
                <div className="p-8 text-center text-xs text-[#706E6B]">
                  No sales recorded in the selected date range.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-[#FBFBF9] text-[#706E6B] border-b border-[#E8E5DF] uppercase text-[10px] tracking-wider">
                      <tr>
                        <th className="px-5 py-3 font-semibold">Date</th>
                        <th className="px-5 py-3 font-semibold text-right">Paid Orders</th>
                        <th className="px-5 py-3 font-semibold text-right">Units Sold</th>
                        <th className="px-5 py-3 font-semibold text-right">Net Sales (Base)</th>
                        <th className="px-5 py-3 font-semibold text-right">GST (Tax)</th>
                        <th className="px-5 py-3 font-semibold text-right">Gross Realized Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E8E5DF]">
                      {trend.map((t) => (
                        <tr key={t.date} className="hover:bg-[#F4F1EA]/50 transition-colors">
                          <td className="px-5 py-3 font-medium text-[#141413]">
                            <span>{t.date}</span>
                            <span className="ml-2 text-[10px] text-[#706E6B] font-light">({t.label})</span>
                          </td>
                          <td className="px-5 py-3 text-right font-sans font-medium text-[#141413]">
                            {t.ordersCount}
                          </td>
                          <td className="px-5 py-3 text-right font-sans text-[#706E6B]">
                            {t.unitsSold}
                          </td>
                          <td className="px-5 py-3 text-right font-sans text-[#706E6B]">
                            ₹{t.netSales.toLocaleString('en-IN')}
                          </td>
                          <td className="px-5 py-3 text-right font-sans text-[#706E6B]">
                            ₹{t.taxCollected.toLocaleString('en-IN')}
                          </td>
                          <td className="px-5 py-3 text-right font-sans font-semibold text-[#141413]">
                            ₹{t.grossSales.toLocaleString('en-IN')}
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
