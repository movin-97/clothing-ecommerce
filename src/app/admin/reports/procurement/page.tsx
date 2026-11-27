'use client';

// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Admin Reports: Procurement & Artisan Vendor Spend Performance
// ==============================================================================

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { Truck, FileText, CheckCircle2, AlertTriangle, ArrowRight } from 'lucide-react';
import { AdminPageHeader, ErrorState } from '@/components/admin';
import { Spinner } from '@/components/shared';
import {
  PermissionGuard,
  ReportControls,
  ReportSubnav,
  MetricCard,
  DistributionMeter,
  fetchProcurementReport,
  exportReportCSV,
  type ProcurementSummaryMetrics,
  type VendorSpendItem,
} from '@/features/admin';

export default function AdminProcurementReportPage() {
  const [selectedDays, setSelectedDays] = useState<number>(30);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const [metrics, setMetrics] = useState<ProcurementSummaryMetrics | null>(null);
  const [vendorSpend, setVendorSpend] = useState<VendorSpendItem[]>([]);

  useEffect(() => {
    let isMounted = true;
    fetchProcurementReport(selectedDays)
      .then((data) => {
        if (!isMounted) return;
        setMetrics(data.metrics);
        setVendorSpend(data.vendorSpend);
        setError(null);
        setIsLoading(false);
      })
      .catch((err) => {
        if (!isMounted) return;
        console.error('[ProcurementReportPage] Error loading procurement report:', err);
        setError('Unable to load procurement and vendor spend data.');
        setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [selectedDays]);

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const data = await fetchProcurementReport(selectedDays);
      setMetrics(data.metrics);
      setVendorSpend(data.vendorSpend);
      setError(null);
    } catch (err) {
      console.error('[ProcurementReportPage] Error refreshing procurement report:', err);
      setError('Unable to refresh procurement spend.');
    } finally {
      setIsRefreshing(false);
    }
  }, [selectedDays]);

  const handleExportCSV = () => {
    if (vendorSpend.length === 0) return;

    const headers = ['Vendor Code', 'Vendor Name', 'PO Count', 'Committed Spend (INR)', 'Open PO Liability (INR)', 'Fulfillment Rate (%)'];
    const rows = vendorSpend.map((v) => [
      v.vendorCode,
      v.vendorName,
      v.poCount,
      v.totalCommittedSpend,
      v.openPOValue,
      v.fulfillmentRate,
    ]);

    exportReportCSV(
      `elavin-procurement-spend-${selectedDays > 0 ? `${selectedDays}d` : 'all'}-${new Date().toISOString().split('T')[0]}`,
      headers,
      rows
    );
  };

  const breadcrumbs = [
    { label: 'Admin', href: '/admin' },
    { label: 'Reports', href: '/admin/reports' },
    { label: 'Procurement Summary' },
  ];

  return (
    <PermissionGuard permission="REPORT_VIEW">
      <div className="space-y-6">
        <AdminPageHeader
          title="Procurement & Artisan Mill Performance"
          subtitle="Purchase orders committed spend, supplier intake volume, and fabric quality inspection metrics."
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
            <p className="text-sm text-[#706E6B]">Aggregating purchase orders and mill receipts...</p>
          </div>
        )}

        {error && !isLoading && (
          <ErrorState
            title="Failed to Load Procurement Report"
            message={error}
            onRetry={handleRefresh}
          />
        )}

        {!isLoading && !error && metrics && (
          <div className="space-y-6">
            {/* KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
              <MetricCard
                label="Committed Spend"
                value={`₹${metrics.totalProcurementSpend.toLocaleString('en-IN')}`}
                icon={Truck}
                badge="POs"
              />
              <MetricCard
                label="Purchase Orders"
                value={metrics.totalPurchaseOrders.toLocaleString('en-IN')}
                subValue="Issued in period"
                icon={FileText}
                badge="Contracts"
              />
              <MetricCard
                label="Open PO Liability"
                value={`₹${metrics.openPOValue.toLocaleString('en-IN')}`}
                subValue="Awaiting receipt"
                icon={FileText}
                badge="Pending"
              />
              <MetricCard
                label="Total Units Intake"
                value={metrics.totalUnitsReceived.toLocaleString('en-IN')}
                subValue={`${metrics.grnCount} GRNs inspected`}
                icon={CheckCircle2}
                badge="Vault Inward"
              />
              <MetricCard
                label="Damaged / Rejected"
                value={metrics.damagedOrRejectedUnits.toLocaleString('en-IN')}
                subValue="Failed QC inspection"
                icon={AlertTriangle}
                badge="QC Flag"
              />
              <MetricCard
                label="QC Acceptance Rate"
                value={`${metrics.acceptanceRate}%`}
                subValue="Quality benchmark"
                icon={CheckCircle2}
                badge="Quality"
              />
            </div>

            {/* Visual Meters: Vendor Spend Distribution & Quality Breakdown */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Vendor Spend Breakdown */}
              <DistributionMeter
                title="Artisan Mill Spend Distribution"
                subtitle="Committed procurement budget across weaving mills and suppliers"
                items={vendorSpend.map((v) => {
                  const total = metrics.totalProcurementSpend || 1;
                  const pct = Math.round((v.totalCommittedSpend / total) * 100);
                  return {
                    label: v.vendorName,
                    subLabel: `${v.poCount} POs (${v.vendorCode})`,
                    value: v.totalCommittedSpend,
                    percentage: pct,
                    displayValue: `₹${v.totalCommittedSpend.toLocaleString('en-IN')}`,
                    color: '#141413',
                  };
                })}
              />

              {/* Quality & Intake Ratio */}
              <DistributionMeter
                title="Intake Inspection Quality Ratio"
                subtitle="Acceptance vs damage rates for incoming mill shipments"
                items={[
                  {
                    label: 'Accepted Garments (Vault Ready)',
                    subLabel: `${metrics.acceptedUnits} units`,
                    value: metrics.acceptedUnits,
                    percentage: metrics.acceptanceRate,
                    color: '#141413',
                  },
                  {
                    label: 'Rejected or Damaged (QC Flagged)',
                    subLabel: `${metrics.damagedOrRejectedUnits} units`,
                    value: metrics.damagedOrRejectedUnits,
                    percentage: 100 - metrics.acceptanceRate,
                    color: '#BE123C',
                  },
                ]}
              />
            </div>

            {/* Vendor Spend Detail Table */}
            <div className="bg-white border border-[#E8E5DF] shadow-xs overflow-hidden">
              <div className="p-5 border-b border-[#E8E5DF] flex items-center justify-between">
                <div>
                  <h3 className="font-serif text-lg text-[#141413]">Artisan Mill Procurement Ledger</h3>
                  <p className="text-xs text-[#706E6B]">Summary of purchase order commitments by supplier</p>
                </div>
                <Link
                  href="/admin/procurement/vendors"
                  className="text-xs text-[#141413] hover:text-[#9E8975] font-medium flex items-center gap-1"
                >
                  <span>Vendor Directory</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {vendorSpend.length === 0 ? (
                <div className="p-8 text-center text-xs text-[#706E6B]">
                  No purchase orders recorded in selected period.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-[#FBFBF9] text-[#706E6B] border-b border-[#E8E5DF] uppercase text-[10px] tracking-wider">
                      <tr>
                        <th className="px-5 py-3 font-semibold">Vendor Code</th>
                        <th className="px-5 py-3 font-semibold">Artisan Mill / Supplier</th>
                        <th className="px-5 py-3 font-semibold text-right">PO Count</th>
                        <th className="px-5 py-3 font-semibold text-right">Committed Spend</th>
                        <th className="px-5 py-3 font-semibold text-right">Open Liability</th>
                        <th className="px-5 py-3 font-semibold text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E8E5DF]">
                      {vendorSpend.map((v) => (
                        <tr key={v.vendorId} className="hover:bg-[#F4F1EA]/50 transition-colors">
                          <td className="px-5 py-3 font-mono font-medium text-[#141413]">{v.vendorCode}</td>
                          <td className="px-5 py-3 font-medium text-[#141413]">{v.vendorName}</td>
                          <td className="px-5 py-3 text-right font-sans font-medium text-[#141413]">
                            {v.poCount}
                          </td>
                          <td className="px-5 py-3 text-right font-sans font-bold text-[#141413]">
                            ₹{v.totalCommittedSpend.toLocaleString('en-IN')}
                          </td>
                          <td className="px-5 py-3 text-right font-sans text-[#706E6B]">
                            ₹{v.openPOValue.toLocaleString('en-IN')}
                          </td>
                          <td className="px-5 py-3 text-right">
                            <Link
                              href="/admin/procurement/purchase-orders"
                              className="text-xs text-[#9E8975] hover:text-[#141413] font-medium hover:underline inline-flex items-center gap-0.5"
                            >
                              <span>View POs</span>
                              <ArrowRight className="h-3 w-3" />
                            </Link>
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
