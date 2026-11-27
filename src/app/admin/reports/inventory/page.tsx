'use client';

// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Admin Reports: Inventory Valuation, Vault Health & Depletion Analysis
// ==============================================================================

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { Boxes, AlertTriangle, ShieldAlert, CheckCircle2, ArrowRight } from 'lucide-react';
import { AdminPageHeader, ErrorState, StatusBadge } from '@/components/admin';
import { Spinner, Button } from '@/components/shared';
import {
  PermissionGuard,
  ReportSubnav,
  MetricCard,
  DistributionMeter,
  fetchInventoryReport,
  exportReportCSV,
  type InventoryValuationItem,
  type CriticalStockItem,
} from '@/features/admin';

export default function AdminInventoryReportPage() {
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const [kpis, setKpis] = useState<{
    totalSkus: number;
    totalAvailableUnits: number;
    totalReservedUnits: number;
    totalValuation: number;
    lowStockItemsCount: number;
    outOfStockItemsCount: number;
  } | null>(null);

  const [valuationByCategory, setValuationByCategory] = useState<InventoryValuationItem[]>([]);
  const [criticalStockList, setCriticalStockList] = useState<CriticalStockItem[]>([]);

  useEffect(() => {
    let isMounted = true;
    fetchInventoryReport()
      .then((data) => {
        if (!isMounted) return;
        setKpis(data.kpis);
        setValuationByCategory(data.valuationByCategory);
        setCriticalStockList(data.criticalStockList);
        setError(null);
        setIsLoading(false);
      })
      .catch((err) => {
        if (!isMounted) return;
        console.error('[InventoryReportPage] Error loading inventory report:', err);
        setError('Unable to load inventory valuation and vault status from database.');
        setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const data = await fetchInventoryReport();
      setKpis(data.kpis);
      setValuationByCategory(data.valuationByCategory);
      setCriticalStockList(data.criticalStockList);
      setError(null);
    } catch (err) {
      console.error('[InventoryReportPage] Error refreshing inventory report:', err);
      setError('Unable to refresh inventory vault data.');
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  const handleExportCSV = () => {
    if (!kpis) return;

    const headers = ['Category', 'Monitored SKUs', 'Available Units', 'Valuation (INR)', 'Share of Valuation (%)'];
    const rows = valuationByCategory.map((c) => [
      c.category,
      c.skuCount,
      c.totalUnits,
      c.totalValuation,
      c.percentageOfValuation,
    ]);

    exportReportCSV(
      `elavin-inventory-valuation-${new Date().toISOString().split('T')[0]}`,
      headers,
      rows
    );
  };

  const breadcrumbs = [
    { label: 'Admin', href: '/admin' },
    { label: 'Reports', href: '/admin/reports' },
    { label: 'Inventory Valuation' },
  ];

  return (
    <PermissionGuard permission="REPORT_VIEW">
      <div className="space-y-6">
        <AdminPageHeader
          title="Inventory Valuation & Vault Health"
          subtitle="Capital tied in finished luxury stock, category asset valuation, and stockout risk analysis."
          breadcrumbs={breadcrumbs}
          actions={
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handleRefresh}
                disabled={isRefreshing}
                className="border-[#E8E5DF] text-xs h-8"
              >
                <span>{isRefreshing ? 'Re-calculating...' : 'Refresh Vault'}</span>
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handleExportCSV}
                className="border-[#E8E5DF] text-xs h-8"
              >
                <span>Export CSV</span>
              </Button>
            </div>
          }
        />

        <ReportSubnav />

        {isLoading && (
          <div className="bg-white border border-[#E8E5DF] p-12 text-center space-y-3">
            <Spinner size="lg" className="mx-auto text-[#141413]" />
            <p className="text-sm text-[#706E6B]">Valuing vault stock across sizes and collections...</p>
          </div>
        )}

        {error && !isLoading && (
          <ErrorState
            title="Failed to Load Inventory Valuation"
            message={error}
            onRetry={handleRefresh}
          />
        )}

        {!isLoading && !error && kpis && (
          <div className="space-y-6">
            {/* KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
              <MetricCard
                label="Vault Asset Value"
                value={`₹${kpis.totalValuation.toLocaleString('en-IN')}`}
                icon={Boxes}
                badge="Asset Value"
              />
              <MetricCard
                label="Available Stock"
                value={kpis.totalAvailableUnits.toLocaleString('en-IN')}
                subValue="Ready to dispatch"
                icon={CheckCircle2}
                badge="Available"
              />
              <MetricCard
                label="Reserved Stock"
                value={kpis.totalReservedUnits.toLocaleString('en-IN')}
                subValue="In checkout / order"
                icon={CheckCircle2}
                badge="Reserved"
              />
              <MetricCard
                label="Monitored SKUs"
                value={kpis.totalSkus.toLocaleString('en-IN')}
                subValue="Unique size variants"
                icon={Boxes}
                badge="Variants"
              />
              <MetricCard
                label="Low Stock Alarms"
                value={kpis.lowStockItemsCount.toLocaleString('en-IN')}
                subValue="≤ safety threshold"
                icon={AlertTriangle}
                badge="Low"
              />
              <MetricCard
                label="Stocked Out"
                value={kpis.outOfStockItemsCount.toLocaleString('en-IN')}
                subValue="0 units available"
                icon={ShieldAlert}
                badge="Depleted"
              />
            </div>

            {/* Visual Meters Row: Category Valuation & Health */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Category Valuation Breakdown */}
              <DistributionMeter
                title="Vault Valuation by Silhouette"
                subtitle="Capital distribution across garment categories"
                items={valuationByCategory.map((c) => ({
                  label: c.category,
                  subLabel: `${c.totalUnits} units in stock`,
                  value: c.totalValuation,
                  percentage: c.percentageOfValuation,
                  displayValue: `₹${c.totalValuation.toLocaleString('en-IN')}`,
                  color: '#141413',
                }))}
              />

              {/* Stock Status Health Breakdown */}
              <DistributionMeter
                title="Inventory Health Ratio"
                subtitle="Stock availability posture across all monitored SKUs"
                items={[
                  {
                    label: 'Healthy Stock (> Safety)',
                    subLabel: `${Math.max(kpis.totalSkus - kpis.lowStockItemsCount - kpis.outOfStockItemsCount, 0)} SKUs`,
                    value: Math.max(kpis.totalSkus - kpis.lowStockItemsCount - kpis.outOfStockItemsCount, 0),
                    percentage:
                      kpis.totalSkus > 0
                        ? Math.round(
                            (Math.max(kpis.totalSkus - kpis.lowStockItemsCount - kpis.outOfStockItemsCount, 0) /
                              kpis.totalSkus) *
                              100
                          )
                        : 0,
                    color: '#141413',
                  },
                  {
                    label: 'Low Stock Risk',
                    subLabel: `${kpis.lowStockItemsCount} SKUs`,
                    value: kpis.lowStockItemsCount,
                    percentage:
                      kpis.totalSkus > 0 ? Math.round((kpis.lowStockItemsCount / kpis.totalSkus) * 100) : 0,
                    color: '#9E8975',
                  },
                  {
                    label: 'Out of Stock (Zero Units)',
                    subLabel: `${kpis.outOfStockItemsCount} SKUs`,
                    value: kpis.outOfStockItemsCount,
                    percentage:
                      kpis.totalSkus > 0 ? Math.round((kpis.outOfStockItemsCount / kpis.totalSkus) * 100) : 0,
                    color: '#BE123C',
                  },
                ]}
              />
            </div>

            {/* Depletion & Critical Stock Table */}
            <div className="bg-white border border-[#E8E5DF] shadow-xs overflow-hidden">
              <div className="p-5 border-b border-[#E8E5DF] flex items-center justify-between">
                <div>
                  <h3 className="font-serif text-lg text-[#141413]">Critical Stock & Depletion Ledger</h3>
                  <p className="text-xs text-[#706E6B]">SKU variants at or below safety stock threshold</p>
                </div>
                <Link
                  href="/admin/inventory"
                  className="text-xs text-[#141413] hover:text-[#9E8975] font-medium flex items-center gap-1"
                >
                  <span>Inventory Vault</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {criticalStockList.length === 0 ? (
                <div className="p-8 text-center text-xs text-[#706E6B]">
                  No critical stock alerts. All inventory variants are currently healthy.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-[#FBFBF9] text-[#706E6B] border-b border-[#E8E5DF] uppercase text-[10px] tracking-wider">
                      <tr>
                        <th className="px-5 py-3 font-semibold">SKU</th>
                        <th className="px-5 py-3 font-semibold">Garment Name</th>
                        <th className="px-5 py-3 font-semibold">Size</th>
                        <th className="px-5 py-3 font-semibold text-right">Available Stock</th>
                        <th className="px-5 py-3 font-semibold text-right">Safety Stock</th>
                        <th className="px-5 py-3 font-semibold text-right">Unit Price</th>
                        <th className="px-5 py-3 font-semibold text-center">Status</th>
                        <th className="px-5 py-3 font-semibold text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E8E5DF]">
                      {criticalStockList.map((it, idx) => (
                        <tr key={`${it.sku}-${it.size}-${idx}`} className="hover:bg-[#F4F1EA]/50 transition-colors">
                          <td className="px-5 py-3 font-mono font-medium text-[#141413]">{it.sku}</td>
                          <td className="px-5 py-3 font-medium text-[#141413]">{it.productName}</td>
                          <td className="px-5 py-3 font-mono text-[#706E6B]">{it.size}</td>
                          <td className="px-5 py-3 text-right font-sans font-bold text-rose-700">
                            {it.availableStock}
                          </td>
                          <td className="px-5 py-3 text-right font-sans text-[#706E6B]">
                            {it.safetyStock}
                          </td>
                          <td className="px-5 py-3 text-right font-sans text-[#141413]">
                            ₹{it.basePrice.toLocaleString('en-IN')}
                          </td>
                          <td className="px-5 py-3 text-center">
                            <StatusBadge
                              status={it.availableStock === 0 ? 'ARCHIVED' : 'PENDING'}
                            />
                          </td>
                          <td className="px-5 py-3 text-right">
                            <Link
                              href={`/admin/inventory/${it.sku}/adjust`}
                              className="text-xs text-[#9E8975] hover:text-[#141413] font-medium hover:underline inline-flex items-center gap-0.5"
                            >
                              <span>Restock</span>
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
