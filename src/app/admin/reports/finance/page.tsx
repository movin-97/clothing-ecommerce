'use client';

// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Admin Reports: Financial P&L, Statutory GST Liabilities & Net Cash Realization
// ==============================================================================

import React, { useState, useEffect, useCallback } from 'react';
import { DollarSign, Receipt, CreditCard, RotateCcw, Wallet, TrendingUp } from 'lucide-react';
import { AdminPageHeader, ErrorState } from '@/components/admin';
import { Spinner } from '@/components/shared';
import {
  PermissionGuard,
  ReportControls,
  ReportSubnav,
  MetricCard,
  TrendChartSvg,
  fetchFinanceReport,
  exportReportCSV,
  type FinancePLMetrics,
  type TrendDataPoint,
} from '@/features/admin';

export default function AdminFinanceReportPage() {
  const [selectedDays, setSelectedDays] = useState<number>(30);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const [metrics, setMetrics] = useState<FinancePLMetrics | null>(null);
  const [trend, setTrend] = useState<TrendDataPoint[]>([]);
  const [taxBreakdown, setTaxBreakdown] = useState<
    { taxRate: string; taxableBase: number; cgst: number; sgst: number; totalTax: number }[]
  >([]);

  useEffect(() => {
    let isMounted = true;
    fetchFinanceReport(selectedDays)
      .then((data) => {
        if (!isMounted) return;
        setMetrics(data.metrics);
        setTrend(data.trend);
        setTaxBreakdown(data.taxBreakdown);
        setError(null);
        setIsLoading(false);
      })
      .catch((err) => {
        if (!isMounted) return;
        console.error('[FinanceReportPage] Error fetching financial P&L report:', err);
        setError('Unable to load financial statements and tax liabilities.');
        setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [selectedDays]);

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const data = await fetchFinanceReport(selectedDays);
      setMetrics(data.metrics);
      setTrend(data.trend);
      setTaxBreakdown(data.taxBreakdown);
      setError(null);
    } catch (err) {
      console.error('[FinanceReportPage] Error refreshing financial report:', err);
      setError('Unable to refresh financial statements.');
    } finally {
      setIsRefreshing(false);
    }
  }, [selectedDays]);

  const handleExportCSV = () => {
    if (!metrics) return;

    const headers = ['Financial Line Item', 'Amount (INR)', 'Category / Notes'];
    const rows = [
      ['Gross Customer Inflow', metrics.grossRevenue, 'Total collected via Razorpay payment gateway'],
      ['Net Merchandise Sales (Base)', metrics.netMerchandiseSales, 'Tax-exclusive apparel turnover'],
      ['Shipping & Handling Fees', metrics.shippingRevenue, 'Collected delivery surcharges'],
      ['Total Statutory GST Liability', metrics.totalGstLiability, 'CGST + SGST collective payable'],
      ['Central GST (CGST Share 50%)', metrics.cgstShare, 'Payable to Government of India'],
      ['State GST (SGST Share 50%)', metrics.sgstShare, 'Payable to State tax authorities'],
      ['Estimated Gateway Fees (2% + GST)', metrics.estimatedPaymentGatewayFees, 'Razorpay MDR estimate'],
      ['Customer Refunds & Chargebacks', metrics.refundsAndReversals, 'Approved customer returns payouts'],
      ['Net Realized Operating Cash', metrics.netRealizedOperatingIncome, 'Net operating cash retained'],
    ];

    exportReportCSV(
      `elavin-financial-pl-${selectedDays > 0 ? `${selectedDays}d` : 'all'}-${new Date().toISOString().split('T')[0]}`,
      headers,
      rows
    );
  };

  const breadcrumbs = [
    { label: 'Admin', href: '/admin' },
    { label: 'Reports', href: '/admin/reports' },
    { label: 'Financial P&L' },
  ];

  return (
    <PermissionGuard permission="FINANCE_REPORT_VIEW">
      <div className="space-y-6">
        <AdminPageHeader
          title="Financial P&L & Statutory Tax Liabilities"
          subtitle="Enterprise financial realization, CGST/SGST tax distribution, gateway fees, and operating income."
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
            <p className="text-sm text-[#706E6B]">Computing financial ledger, tax reconciliations and fee deductions...</p>
          </div>
        )}

        {error && !isLoading && (
          <ErrorState
            title="Failed to Load Financial P&L"
            message={error}
            onRetry={handleRefresh}
          />
        )}

        {!isLoading && !error && metrics && (
          <div className="space-y-6">
            {/* Primary Financial KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
              <MetricCard
                label="Gross Inbound Cash"
                value={`₹${metrics.grossRevenue.toLocaleString('en-IN')}`}
                icon={DollarSign}
                badge="Razorpay"
              />
              <MetricCard
                label="Net Merchandise"
                value={`₹${metrics.netMerchandiseSales.toLocaleString('en-IN')}`}
                icon={TrendingUp}
                badge="Pre-Tax"
              />
              <MetricCard
                label="Total GST Liability"
                value={`₹${metrics.totalGstLiability.toLocaleString('en-IN')}`}
                subValue={`CGST ₹${metrics.cgstShare.toLocaleString('en-IN')} | SGST ₹${metrics.sgstShare.toLocaleString('en-IN')}`}
                icon={Receipt}
                badge="Payable"
              />
              <MetricCard
                label="Gateway Fee (MDR)"
                value={`₹${metrics.estimatedPaymentGatewayFees.toLocaleString('en-IN')}`}
                subValue="2% MDR + 18% GST"
                icon={CreditCard}
                badge="Est. Fee"
              />
              <MetricCard
                label="Customer Refunds"
                value={`₹${metrics.refundsAndReversals.toLocaleString('en-IN')}`}
                subValue="Reversals settled"
                icon={RotateCcw}
                badge="Payouts"
              />
              <MetricCard
                label="Net Operating Cash"
                value={`₹${metrics.netRealizedOperatingIncome.toLocaleString('en-IN')}`}
                subValue={`~${metrics.averageMarginEstimate}% Benchmark Margin`}
                icon={Wallet}
                badge="Realized"
              />
            </div>

            {/* Inflow Trend Visual */}
            <TrendChartSvg
              title="Daily Cash Inflow Trajectory"
              subtitle={`Gross daily collected payments over selected ${selectedDays > 0 ? `${selectedDays} days` : 'period'}`}
              points={trend.map((t) => ({ label: t.label, value: t.grossSales }))}
              valuePrefix="₹"
              height={220}
              barColor="#141413"
            />

            {/* Income Statement & GST Slabs Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Executive P&L Statement */}
              <div className="bg-white border border-[#E8E5DF] p-6 shadow-xs space-y-4">
                <div>
                  <h3 className="font-serif text-lg text-[#141413]">Executive Profit & Loss Statement</h3>
                  <p className="text-xs text-[#706E6B]">
                    Authoritative cash reconciliation for {selectedDays > 0 ? `the past ${selectedDays} days` : 'all time'}
                  </p>
                </div>

                <div className="space-y-3 text-xs divide-y divide-[#F4F1EA]">
                  <div className="flex items-center justify-between pt-2">
                    <span className="font-medium text-[#141413]">Gross Customer Inflows</span>
                    <span className="font-sans font-semibold text-[#141413]">
                      ₹{metrics.grossRevenue.toLocaleString('en-IN')}
                    </span>
                  </div>

                  <div className="flex items-center justify-between pt-2 text-[#706E6B]">
                    <span>Less: Output GST Liability (CGST + SGST)</span>
                    <span className="font-sans text-rose-700">
                      -₹{metrics.totalGstLiability.toLocaleString('en-IN')}
                    </span>
                  </div>

                  <div className="flex items-center justify-between pt-2 text-[#706E6B]">
                    <span>Less: Estimated Payment Gateway Fees (MDR)</span>
                    <span className="font-sans text-rose-700">
                      -₹{metrics.estimatedPaymentGatewayFees.toLocaleString('en-IN')}
                    </span>
                  </div>

                  <div className="flex items-center justify-between pt-2 text-[#706E6B]">
                    <span>Less: Customer Returns & Refund Reversals</span>
                    <span className="font-sans text-rose-700">
                      -₹{metrics.refundsAndReversals.toLocaleString('en-IN')}
                    </span>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t-2 border-[#141413] text-sm">
                    <span className="font-serif font-bold text-[#141413]">Net Realized Operating Cash</span>
                    <span className="font-sans font-bold text-[#141413]">
                      ₹{metrics.netRealizedOperatingIncome.toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>
              </div>

              {/* Statutory GST Tax Slabs Breakdown */}
              <div className="bg-white border border-[#E8E5DF] p-6 shadow-xs space-y-4">
                <div>
                  <h3 className="font-serif text-lg text-[#141413]">Statutory GST Tax Slabs (Rule 46)</h3>
                  <p className="text-xs text-[#706E6B]">
                    Equal split between Central GST (CGST) and State GST (SGST)
                  </p>
                </div>

                {taxBreakdown.length === 0 ? (
                  <p className="text-xs text-[#706E6B] italic py-6">No taxable turnover recorded in period.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-[#FBFBF9] text-[#706E6B] border-b border-[#E8E5DF] uppercase text-[10px]">
                        <tr>
                          <th className="py-2.5 px-3">Tax Slab</th>
                          <th className="py-2.5 px-3 text-right">Taxable Base</th>
                          <th className="py-2.5 px-3 text-right">CGST (50%)</th>
                          <th className="py-2.5 px-3 text-right">SGST (50%)</th>
                          <th className="py-2.5 px-3 text-right">Total GST</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E8E5DF]">
                        {taxBreakdown.map((t) => (
                          <tr key={t.taxRate}>
                            <td className="py-2.5 px-3 font-semibold text-[#141413]">{t.taxRate}</td>
                            <td className="py-2.5 px-3 text-right font-sans text-[#706E6B]">
                              ₹{t.taxableBase.toLocaleString('en-IN')}
                            </td>
                            <td className="py-2.5 px-3 text-right font-sans text-[#706E6B]">
                              ₹{t.cgst.toLocaleString('en-IN')}
                            </td>
                            <td className="py-2.5 px-3 text-right font-sans text-[#706E6B]">
                              ₹{t.sgst.toLocaleString('en-IN')}
                            </td>
                            <td className="py-2.5 px-3 text-right font-sans font-bold text-[#141413]">
                              ₹{t.totalTax.toLocaleString('en-IN')}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </PermissionGuard>
  );
}
