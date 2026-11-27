'use client';

// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Admin Reports: Customer Insights, LTV Cohorts & High-Value Patronage
// ==============================================================================

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { Users, Crown, Sparkles, Repeat, ArrowRight, Phone } from 'lucide-react';
import { AdminPageHeader, ErrorState } from '@/components/admin';
import { Spinner } from '@/components/shared';
import {
  PermissionGuard,
  ReportControls,
  ReportSubnav,
  MetricCard,
  DistributionMeter,
  fetchCustomersReport,
  exportReportCSV,
  type CustomerCohortItem,
  type TopCustomerItem,
} from '@/features/admin';

export default function AdminCustomersReportPage() {
  const [selectedDays, setSelectedDays] = useState<number>(30);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const [kpis, setKpis] = useState<{
    totalRegisteredProfiles: number;
    activePurchasingCustomers: number;
    repeatCustomersCount: number;
    repeatPurchaseRate: number;
    averageLifetimeValue: number;
  } | null>(null);

  const [cohorts, setCohorts] = useState<CustomerCohortItem[]>([]);
  const [topClients, setTopClients] = useState<TopCustomerItem[]>([]);

  useEffect(() => {
    let isMounted = true;
    fetchCustomersReport(selectedDays)
      .then((data) => {
        if (!isMounted) return;
        setKpis(data.kpis);
        setCohorts(data.cohorts);
        setTopClients(data.topClients);
        setError(null);
        setIsLoading(false);
      })
      .catch((err) => {
        if (!isMounted) return;
        console.error('[CustomersReportPage] Error loading customer report:', err);
        setError('Unable to load customer insights and lifetime values.');
        setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [selectedDays]);

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const data = await fetchCustomersReport(selectedDays);
      setKpis(data.kpis);
      setCohorts(data.cohorts);
      setTopClients(data.topClients);
      setError(null);
    } catch (err) {
      console.error('[CustomersReportPage] Error refreshing customer report:', err);
      setError('Unable to refresh customer insights.');
    } finally {
      setIsRefreshing(false);
    }
  }, [selectedDays]);

  const handleExportCSV = () => {
    if (topClients.length === 0) return;

    const headers = ['Customer ID', 'Client Name', 'Phone', 'Orders Count', 'Total Lifetime Spend (INR)', 'Last Purchase Date'];
    const rows = topClients.map((c) => [
      c.customerId,
      c.name,
      c.phone,
      c.ordersCount,
      c.totalSpend,
      c.lastOrderDate,
    ]);

    exportReportCSV(
      `elavin-customer-insights-${selectedDays > 0 ? `${selectedDays}d` : 'all'}-${new Date().toISOString().split('T')[0]}`,
      headers,
      rows
    );
  };

  const breadcrumbs = [
    { label: 'Admin', href: '/admin' },
    { label: 'Reports', href: '/admin/reports' },
    { label: 'Customer Insights' },
  ];

  return (
    <PermissionGuard permission="REPORT_VIEW">
      <div className="space-y-6">
        <AdminPageHeader
          title="Customer Insights & LTV Tiers"
          subtitle="Haute couture VIP patron cohorts, repeat purchase velocity, and customer lifetime realization."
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
            <p className="text-sm text-[#706E6B]">Aggregating patron purchase histories and spend cohorts...</p>
          </div>
        )}

        {error && !isLoading && (
          <ErrorState
            title="Failed to Load Customer Insights"
            message={error}
            onRetry={handleRefresh}
          />
        )}

        {!isLoading && !error && kpis && (
          <div className="space-y-6">
            {/* KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <MetricCard
                label="Registered Luxury Profiles"
                value={kpis.totalRegisteredProfiles.toLocaleString('en-IN')}
                subValue="All authenticated accounts"
                icon={Users}
                badge="Client Base"
              />
              <MetricCard
                label="Active Purchasing Patrons"
                value={kpis.activePurchasingCustomers.toLocaleString('en-IN')}
                subValue={`Window: ${selectedDays > 0 ? `${selectedDays} days` : 'All time'}`}
                icon={Crown}
                badge="Transacting"
              />
              <MetricCard
                label="Repeat Patronage Rate"
                value={`${kpis.repeatPurchaseRate}%`}
                subValue={`${kpis.repeatCustomersCount} multi-order patrons`}
                icon={Repeat}
                badge="Retention"
              />
              <MetricCard
                label="Average Lifetime Value"
                value={`₹${kpis.averageLifetimeValue.toLocaleString('en-IN')}`}
                subValue="Per transacting client"
                icon={Sparkles}
                badge="Patron LTV"
              />
            </div>

            {/* Visual Cohort Analysis */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Cohort Revenue Share */}
              <DistributionMeter
                title="Patron Tier Revenue Contribution"
                subtitle="Share of commercial sales generated by client spend tier"
                items={cohorts.map((c) => ({
                  label: c.tier,
                  subLabel: `${c.customerCount} patrons (Avg: ₹${c.averageSpend.toLocaleString('en-IN')})`,
                  value: c.totalSpend,
                  percentage: c.percentageOfRevenue,
                  displayValue: `₹${c.totalSpend.toLocaleString('en-IN')}`,
                  color: c.tier.includes('VIP') ? '#141413' : '#9E8975',
                }))}
              />

              {/* Patron Volume Distribution */}
              <DistributionMeter
                title="Client Cohort Headcount"
                subtitle="Distribution of transacting customers by spend bracket"
                items={cohorts.map((c) => {
                  const totalCount = kpis.activePurchasingCustomers || 1;
                  const pct = Math.round((c.customerCount / totalCount) * 100);
                  return {
                    label: c.tier,
                    subLabel: `Total spend: ₹${c.totalSpend.toLocaleString('en-IN')}`,
                    value: c.customerCount,
                    percentage: pct,
                    displayValue: `${c.customerCount} clients`,
                    color: '#141413',
                  };
                })}
              />
            </div>

            {/* Top Patrons Directory Table */}
            <div className="bg-white border border-[#E8E5DF] shadow-xs overflow-hidden">
              <div className="p-5 border-b border-[#E8E5DF] flex items-center justify-between">
                <div>
                  <h3 className="font-serif text-lg text-[#141413]">Top Luxury Patrons Ledger</h3>
                  <p className="text-xs text-[#706E6B]">Ranked by total historical spend in selected period</p>
                </div>
                <Link
                  href="/admin/customers"
                  className="text-xs text-[#141413] hover:text-[#9E8975] font-medium flex items-center gap-1"
                >
                  <span>Customer Directory</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {topClients.length === 0 ? (
                <div className="p-8 text-center text-xs text-[#706E6B]">
                  No purchasing customers recorded in selected date range.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-[#FBFBF9] text-[#706E6B] border-b border-[#E8E5DF] uppercase text-[10px] tracking-wider">
                      <tr>
                        <th className="px-5 py-3 font-semibold">Client Name</th>
                        <th className="px-5 py-3 font-semibold">Contact</th>
                        <th className="px-5 py-3 font-semibold text-right">Orders Placed</th>
                        <th className="px-5 py-3 font-semibold text-right">Total Realized Spend</th>
                        <th className="px-5 py-3 font-semibold text-right">Last Purchase</th>
                        <th className="px-5 py-3 font-semibold text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E8E5DF]">
                      {topClients.map((c) => (
                        <tr key={c.customerId} className="hover:bg-[#F4F1EA]/50 transition-colors">
                          <td className="px-5 py-3 font-medium text-[#141413]">
                            <div className="flex items-center gap-2">
                              {c.totalSpend >= 50000 && (
                                <Crown className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                              )}
                              <span>{c.name}</span>
                            </div>
                          </td>
                          <td className="px-5 py-3 text-[#706E6B]">
                            {c.phone ? (
                              <span className="flex items-center gap-1 font-mono">
                                <Phone className="h-3 w-3 text-[#9E8975]" />
                                {c.phone}
                              </span>
                            ) : (
                              <span className="italic text-zinc-400">Verified Web Account</span>
                            )}
                          </td>
                          <td className="px-5 py-3 text-right font-sans font-medium text-[#141413]">
                            {c.ordersCount}
                          </td>
                          <td className="px-5 py-3 text-right font-sans font-bold text-[#141413]">
                            ₹{c.totalSpend.toLocaleString('en-IN')}
                          </td>
                          <td className="px-5 py-3 text-right font-mono text-[#706E6B]">
                            {new Date(c.lastOrderDate).toLocaleDateString('en-IN', {
                              year: 'numeric',
                              month: 'short',
                              day: 'numeric',
                            })}
                          </td>
                          <td className="px-5 py-3 text-right">
                            {c.customerId !== 'GUEST' ? (
                              <Link
                                href={`/admin/customers/${c.customerId}`}
                                className="text-xs text-[#9E8975] hover:text-[#141413] font-medium hover:underline inline-flex items-center gap-0.5"
                              >
                                <span>Profile</span>
                                <ArrowRight className="h-3 w-3" />
                              </Link>
                            ) : (
                              <span className="text-[11px] text-[#706E6B]">Guest</span>
                            )}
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
