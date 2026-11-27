'use client';

// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Admin Reports: Order Trends, Fulfillment Funnel & Logistics Velocity
// ==============================================================================

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { ShoppingCart, CheckCircle2, XCircle, Clock, MapPin, ArrowRight } from 'lucide-react';
import { AdminPageHeader, ErrorState } from '@/components/admin';
import { Spinner } from '@/components/shared';
import {
  PermissionGuard,
  ReportControls,
  ReportSubnav,
  MetricCard,
  TrendChartSvg,
  DistributionMeter,
  fetchOrdersReport,
  exportReportCSV,
  type OrderStatusDistribution,
  type StateDeliveryMetric,
} from '@/features/admin';

export default function AdminOrdersReportPage() {
  const [selectedDays, setSelectedDays] = useState<number>(30);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const [kpis, setKpis] = useState<{
    totalOrders: number;
    fulfillmentRate: number;
    cancellationRate: number;
    averageTurnaroundDays: number;
  } | null>(null);

  const [statusDistribution, setStatusDistribution] = useState<OrderStatusDistribution[]>([]);
  const [topStates, setTopStates] = useState<StateDeliveryMetric[]>([]);
  const [dailyVolume, setDailyVolume] = useState<
    { date: string; label: string; total: number; delivered: number; cancelled: number }[]
  >([]);

  useEffect(() => {
    let isMounted = true;
    fetchOrdersReport(selectedDays)
      .then((data) => {
        if (!isMounted) return;
        setKpis(data.kpis);
        setStatusDistribution(data.statusDistribution);
        setTopStates(data.topStates);
        setDailyVolume(data.dailyVolume);
        setError(null);
        setIsLoading(false);
      })
      .catch((err) => {
        if (!isMounted) return;
        console.error('[OrdersReportPage] Error loading order report:', err);
        setError('Unable to load order trends and fulfillment metrics.');
        setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [selectedDays]);

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const data = await fetchOrdersReport(selectedDays);
      setKpis(data.kpis);
      setStatusDistribution(data.statusDistribution);
      setTopStates(data.topStates);
      setDailyVolume(data.dailyVolume);
      setError(null);
    } catch (err) {
      console.error('[OrdersReportPage] Error refreshing order report:', err);
      setError('Unable to refresh order trends.');
    } finally {
      setIsRefreshing(false);
    }
  }, [selectedDays]);

  const handleExportCSV = () => {
    if (!kpis) return;

    const headers = ['Order Status', 'Status Label', 'Orders Count', 'Percentage (%)', 'Total Value (INR)'];
    const rows = statusDistribution.map((s) => [
      s.status,
      s.label,
      s.count,
      s.percentage,
      s.totalValue,
    ]);

    exportReportCSV(
      `elavin-order-trends-${selectedDays > 0 ? `${selectedDays}d` : 'all'}-${new Date().toISOString().split('T')[0]}`,
      headers,
      rows
    );
  };

  const breadcrumbs = [
    { label: 'Admin', href: '/admin' },
    { label: 'Reports', href: '/admin/reports' },
    { label: 'Order Trends' },
  ];

  return (
    <PermissionGuard permission="REPORT_VIEW">
      <div className="space-y-6">
        <AdminPageHeader
          title="Order Trends & Fulfillment Funnel"
          subtitle="Order volume, state machine transition velocity, dispatch performance, and destination distribution."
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
            <p className="text-sm text-[#706E6B]">Aggregating lifecycle stages and order volume...</p>
          </div>
        )}

        {error && !isLoading && (
          <ErrorState
            title="Failed to Load Order Trends"
            message={error}
            onRetry={handleRefresh}
          />
        )}

        {!isLoading && !error && kpis && (
          <div className="space-y-6">
            {/* KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <MetricCard
                label="Total Inbound Orders"
                value={kpis.totalOrders.toLocaleString('en-IN')}
                subValue="All lifecycle stages"
                icon={ShoppingCart}
                badge="Inbound"
              />
              <MetricCard
                label="Fulfillment Success Rate"
                value={`${kpis.fulfillmentRate}%`}
                subValue="Shipped or Delivered"
                icon={CheckCircle2}
                badge="Operations"
              />
              <MetricCard
                label="Cancellation Rate"
                value={`${kpis.cancellationRate}%`}
                subValue="Pre-shipment drop-offs"
                icon={XCircle}
                badge="Risk & Drop"
              />
              <MetricCard
                label="Fulfillment Turnaround"
                value={`${kpis.averageTurnaroundDays} Days`}
                subValue="Order to dispatch average"
                icon={Clock}
                badge="Dispatch SLA"
              />
            </div>

            {/* Visual Charts */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2">
                <TrendChartSvg
                  title="Daily Order Inbound Volume"
                  subtitle="Number of client orders placed per calendar day"
                  points={dailyVolume.map((v) => ({ label: v.label, value: v.total }))}
                  valuePrefix=""
                  height={240}
                  barColor="#141413"
                />
              </div>

              <div className="space-y-6 lg:col-span-1">
                {/* Status Distribution */}
                <DistributionMeter
                  title="Lifecycle Status Breakdown"
                  subtitle="Proportion of orders currently in each state"
                  items={statusDistribution.map((s) => ({
                    label: s.label,
                    subLabel: `₹${s.totalValue.toLocaleString('en-IN')}`,
                    value: s.count,
                    percentage: s.percentage,
                    displayValue: `${s.count} orders`,
                    color: s.status === 'DELIVERED' ? '#141413' : s.status === 'CANCELLED' ? '#BE123C' : '#9E8975',
                  }))}
                />

                {/* State Demand Distribution */}
                <DistributionMeter
                  title="Geographic Demand by State"
                  subtitle="Top delivery destinations across India"
                  items={topStates.map((st) => ({
                    label: st.state,
                    subLabel: `₹${st.revenue.toLocaleString('en-IN')}`,
                    value: st.ordersCount,
                    percentage: st.percentage,
                    displayValue: `${st.ordersCount} orders`,
                    color: '#9E8975',
                  }))}
                />
              </div>
            </div>

            {/* Detailed Funnel Table */}
            <div className="bg-white border border-[#E8E5DF] shadow-xs overflow-hidden">
              <div className="p-5 border-b border-[#E8E5DF] flex items-center justify-between">
                <div>
                  <h3 className="font-serif text-lg text-[#141413]">Order Fulfillment Pipeline Ledger</h3>
                  <p className="text-xs text-[#706E6B]">Audit breakdown by active state machine status</p>
                </div>
                <Link
                  href="/admin/orders"
                  className="text-xs text-[#141413] hover:text-[#9E8975] font-medium flex items-center gap-1"
                >
                  <span>Orders Console</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-[#FBFBF9] text-[#706E6B] border-b border-[#E8E5DF] uppercase text-[10px] tracking-wider">
                    <tr>
                      <th className="px-5 py-3 font-semibold">Lifecycle State</th>
                      <th className="px-5 py-3 font-semibold text-right">Orders Count</th>
                      <th className="px-5 py-3 font-semibold text-right">Share of Volume</th>
                      <th className="px-5 py-3 font-semibold text-right">Cumulative Value</th>
                      <th className="px-5 py-3 font-semibold text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E8E5DF]">
                    {statusDistribution.map((s) => (
                      <tr key={s.status} className="hover:bg-[#F4F1EA]/50 transition-colors">
                        <td className="px-5 py-3 font-medium text-[#141413]">
                          <span className="font-mono text-[11px] bg-[#F4F1EA] px-2 py-0.5 rounded-xs mr-2">
                            {s.status}
                          </span>
                          <span>{s.label}</span>
                        </td>
                        <td className="px-5 py-3 text-right font-sans font-medium text-[#141413]">
                          {s.count.toLocaleString('en-IN')}
                        </td>
                        <td className="px-5 py-3 text-right font-mono text-[#706E6B]">
                          {s.percentage}%
                        </td>
                        <td className="px-5 py-3 text-right font-sans font-semibold text-[#141413]">
                          ₹{s.totalValue.toLocaleString('en-IN')}
                        </td>
                        <td className="px-5 py-3 text-right">
                          <Link
                            href={`/admin/orders?status=${s.status}`}
                            className="text-xs text-[#9E8975] hover:text-[#141413] font-medium hover:underline inline-flex items-center gap-0.5"
                          >
                            <span>Inspect</span>
                            <ArrowRight className="h-3 w-3" />
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>
    </PermissionGuard>
  );
}
