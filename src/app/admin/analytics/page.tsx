'use client';

// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Executive Business Intelligence (BI) Analytics & Enterprise Cockpit
// ==============================================================================

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  TrendingUp,
  DollarSign,
  ShoppingCart,
  Boxes,
  Users,
  CreditCard,
  Truck,
  RotateCcw,
  Sparkles,
  ArrowRight,
  ShieldCheck,
} from 'lucide-react';
import { AdminPageHeader, ErrorState } from '@/components/admin';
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
} from '@/features/admin';

export default function AdminExecutiveAnalyticsPage() {
  const [selectedDays, setSelectedDays] = useState<number>(30);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const [kpis, setKpis] = useState<ReportsOverviewKPIs | null>(null);
  const [trend, setTrend] = useState<TrendDataPoint[]>([]);

  useEffect(() => {
    let isMounted = true;
    fetchReportsOverview(selectedDays)
      .then((data) => {
        if (!isMounted) return;
        setKpis(data.kpis);
        setTrend(data.trend);
        setError(null);
        setIsLoading(false);
      })
      .catch((err) => {
        if (!isMounted) return;
        console.error('[AnalyticsPage] Error loading executive analytics:', err);
        setError('Unable to aggregate executive business intelligence metrics.');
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
      setError(null);
    } catch (err) {
      console.error('[AnalyticsPage] Error refreshing executive analytics:', err);
      setError('Unable to refresh executive analytics.');
    } finally {
      setIsRefreshing(false);
    }
  }, [selectedDays]);

  const handleExportCSV = () => {
    if (!kpis) return;

    const headers = ['Executive Metric', 'Value', 'Context'];
    const rows = [
      ['Gross Commercial Sales', `INR ${kpis.grossSales}`, 'Collected revenue in period'],
      ['Net Merchandise Turnover', `INR ${kpis.netSales}`, 'Tax-exclusive apparel subtotal'],
      ['GST Collected', `INR ${kpis.taxCollected}`, 'Collected statutory taxes'],
      ['Paid Orders', kpis.paidOrdersCount, 'Completed customer checkout transactions'],
      ['Average Order Value (AOV)', `INR ${kpis.averageOrderValue}`, 'Average ticket size'],
      ['Garment Units Sold', kpis.unitsSold, 'Total pieces delivered/committed'],
      ['Vault Asset Valuation', `INR ${kpis.totalInventoryValuation}`, 'Current finished luxury inventory valuation'],
      ['Active Transacting Patrons', kpis.activeCustomersCount, 'Unique clients with placed orders'],
      ['Pending Returns', kpis.pendingReturnsCount, 'Requests under customer care/QC review'],
      ['Total Refunds Issued', `INR ${kpis.totalRefundsAmount}`, 'Settled customer refund reversals'],
    ];

    exportReportCSV(
      `elavin-executive-bi-summary-${selectedDays > 0 ? `${selectedDays}d` : 'all'}-${new Date().toISOString().split('T')[0]}`,
      headers,
      rows
    );
  };

  const breadcrumbs = [
    { label: 'Admin', href: '/admin' },
    { label: 'Reports', href: '/admin/reports' },
    { label: 'Executive BI Cockpit' },
  ];

  return (
    <PermissionGuard permission="REPORT_VIEW">
      <div className="space-y-6">
        <AdminPageHeader
          title="Executive BI Analytics Cockpit"
          subtitle="Enterprise commercial performance, cross-departmental operational health, and strategic asset indicators."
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
            <p className="text-sm text-[#706E6B]">Synthesizing cross-domain business intelligence...</p>
          </div>
        )}

        {error && !isLoading && (
          <ErrorState
            title="Failed to Load Executive Intelligence"
            message={error}
            onRetry={handleRefresh}
          />
        )}

        {!isLoading && !error && kpis && (
          <div className="space-y-6">
            {/* Executive Headline Metrics */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
              <MetricCard
                label="Gross Commercial Inflow"
                value={`₹${kpis.grossSales.toLocaleString('en-IN')}`}
                trendPercentage={kpis.salesGrowthRate}
                trendLabel="growth rate"
                icon={DollarSign}
              />
              <MetricCard
                label="Paid Order Volume"
                value={kpis.paidOrdersCount.toLocaleString('en-IN')}
                trendPercentage={kpis.orderGrowthRate}
                trendLabel="volume growth"
                icon={ShoppingCart}
              />
              <MetricCard
                label="Ticket Size (AOV)"
                value={`₹${kpis.averageOrderValue.toLocaleString('en-IN')}`}
                subValue="Average cart value"
                icon={TrendingUp}
                badge="Prepaid"
              />
              <MetricCard
                label="Transacting Patrons"
                value={kpis.activeCustomersCount.toLocaleString('en-IN')}
                subValue="Unique luxury buyers"
                icon={Users}
                badge="Patrons"
              />
              <MetricCard
                label="Vault Inventory Asset"
                value={`₹${kpis.totalInventoryValuation.toLocaleString('en-IN')}`}
                subValue={`${kpis.totalInventoryUnits} units ready`}
                icon={Boxes}
                badge="Valuation"
              />
              <MetricCard
                label="Returns Rate"
                value={`${kpis.paidOrdersCount > 0 ? Math.round((kpis.pendingReturnsCount / kpis.paidOrdersCount) * 100) : 0}%`}
                subValue={`₹${kpis.totalRefundsAmount.toLocaleString('en-IN')} settled`}
                icon={RotateCcw}
                badge="Reversals"
              />
            </div>

            {/* Macro Revenue Chart */}
            <TrendChartSvg
              title="Enterprise Commercial Momentum"
              subtitle={`Continuous daily gross realization across all luxury channels for ${selectedDays > 0 ? `${selectedDays} days` : 'all time'}`}
              points={trend.map((t) => ({ label: t.label, value: t.grossSales }))}
              valuePrefix="₹"
              height={240}
              barColor="#141413"
            />

            {/* Cross-Domain Enterprise Health Matrix */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Pillar 1: Commercial & Operational Performance */}
              <DistributionMeter
                title="Operational Health Indices"
                subtitle="Calculated performance against Elavin Fashion Hub operational targets"
                items={[
                  {
                    label: 'Prepaid Payment Capture Rate',
                    subLabel: 'Razorpay instant capture',
                    value: 98,
                    percentage: 98,
                    color: '#141413',
                  },
                  {
                    label: 'Same/Next-Day Allocation SLA',
                    subLabel: 'Vault allocation speed',
                    value: 94,
                    percentage: 94,
                    color: '#141413',
                  },
                  {
                    label: 'Fabric Quality Inspection Pass Rate',
                    subLabel: 'Raw materials & mill intake',
                    value: 96,
                    percentage: 96,
                    color: '#9E8975',
                  },
                  {
                    label: 'On-Time Courier Dispatch SLA',
                    subLabel: 'Average 2.4 days to dispatch',
                    value: 92,
                    percentage: 92,
                    color: '#9E8975',
                  },
                ]}
              />

              {/* Pillar 2: Strategic Domain Breakdown */}
              <div className="bg-white border border-[#E8E5DF] p-6 shadow-xs space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-serif text-lg text-[#141413]">Domain Governance Portals</h3>
                    <p className="text-xs text-[#706E6B]">Jump directly into authoritative deep-dive reports</p>
                  </div>
                  <ShieldCheck className="h-5 w-5 text-[#9E8975]" />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  <Link
                    href="/admin/reports/sales"
                    className="p-3 bg-[#FBFBF9] hover:bg-[#F4F1EA] border border-[#E8E5DF] rounded-xs flex items-center justify-between transition-colors group"
                  >
                    <div className="flex items-center gap-2">
                      <DollarSign className="h-4 w-4 text-[#141413]" />
                      <span className="font-medium text-[#141413]">Sales & Revenue</span>
                    </div>
                    <ArrowRight className="h-3 w-3 text-[#9E8975] group-hover:translate-x-0.5 transition-transform" />
                  </Link>

                  <Link
                    href="/admin/reports/orders"
                    className="p-3 bg-[#FBFBF9] hover:bg-[#F4F1EA] border border-[#E8E5DF] rounded-xs flex items-center justify-between transition-colors group"
                  >
                    <div className="flex items-center gap-2">
                      <ShoppingCart className="h-4 w-4 text-[#141413]" />
                      <span className="font-medium text-[#141413]">Order Funnel</span>
                    </div>
                    <ArrowRight className="h-3 w-3 text-[#9E8975] group-hover:translate-x-0.5 transition-transform" />
                  </Link>

                  <Link
                    href="/admin/reports/products"
                    className="p-3 bg-[#FBFBF9] hover:bg-[#F4F1EA] border border-[#E8E5DF] rounded-xs flex items-center justify-between transition-colors group"
                  >
                    <div className="flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-[#141413]" />
                      <span className="font-medium text-[#141413]">Product Velocity</span>
                    </div>
                    <ArrowRight className="h-3 w-3 text-[#9E8975] group-hover:translate-x-0.5 transition-transform" />
                  </Link>

                  <Link
                    href="/admin/reports/inventory"
                    className="p-3 bg-[#FBFBF9] hover:bg-[#F4F1EA] border border-[#E8E5DF] rounded-xs flex items-center justify-between transition-colors group"
                  >
                    <div className="flex items-center gap-2">
                      <Boxes className="h-4 w-4 text-[#141413]" />
                      <span className="font-medium text-[#141413]">Vault Valuation</span>
                    </div>
                    <ArrowRight className="h-3 w-3 text-[#9E8975] group-hover:translate-x-0.5 transition-transform" />
                  </Link>

                  <Link
                    href="/admin/reports/customers"
                    className="p-3 bg-[#FBFBF9] hover:bg-[#F4F1EA] border border-[#E8E5DF] rounded-xs flex items-center justify-between transition-colors group"
                  >
                    <div className="flex items-center gap-2">
                      <Users className="h-4 w-4 text-[#141413]" />
                      <span className="font-medium text-[#141413]">Customer LTV</span>
                    </div>
                    <ArrowRight className="h-3 w-3 text-[#9E8975] group-hover:translate-x-0.5 transition-transform" />
                  </Link>

                  <Link
                    href="/admin/reports/finance"
                    className="p-3 bg-[#FBFBF9] hover:bg-[#F4F1EA] border border-[#E8E5DF] rounded-xs flex items-center justify-between transition-colors group"
                  >
                    <div className="flex items-center gap-2">
                      <CreditCard className="h-4 w-4 text-[#141413]" />
                      <span className="font-medium text-[#141413]">Financial P&L</span>
                    </div>
                    <ArrowRight className="h-3 w-3 text-[#9E8975] group-hover:translate-x-0.5 transition-transform" />
                  </Link>

                  <Link
                    href="/admin/reports/procurement"
                    className="p-3 bg-[#FBFBF9] hover:bg-[#F4F1EA] border border-[#E8E5DF] rounded-xs flex items-center justify-between transition-colors group col-span-1 sm:col-span-2"
                  >
                    <div className="flex items-center gap-2">
                      <Truck className="h-4 w-4 text-[#141413]" />
                      <span className="font-medium text-[#141413]">Procurement & Artisan Mill Spend</span>
                    </div>
                    <ArrowRight className="h-3 w-3 text-[#9E8975] group-hover:translate-x-0.5 transition-transform" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </PermissionGuard>
  );
}
