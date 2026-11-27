'use client';

// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Admin Reports: Product Performance, Velocity & Sizing Curve Distribution
// ==============================================================================

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { Shirt, TrendingUp, AlertTriangle, Boxes, ArrowRight, Layers } from 'lucide-react';
import { AdminPageHeader, ErrorState, StatusBadge } from '@/components/admin';
import { Spinner } from '@/components/shared';
import {
  PermissionGuard,
  ReportControls,
  ReportSubnav,
  MetricCard,
  DistributionMeter,
  fetchProductsReport,
  exportReportCSV,
  type ProductPerformanceItem,
  type CategoryPerformanceItem,
  type SizeDistributionItem,
  type CriticalStockItem,
} from '@/features/admin';

export default function AdminProductsReportPage() {
  const [selectedDays, setSelectedDays] = useState<number>(30);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const [topProducts, setTopProducts] = useState<ProductPerformanceItem[]>([]);
  const [categoryPerformance, setCategoryPerformance] = useState<CategoryPerformanceItem[]>([]);
  const [sizeDistribution, setSizeDistribution] = useState<SizeDistributionItem[]>([]);
  const [lowStockAlerts, setLowStockAlerts] = useState<CriticalStockItem[]>([]);

  useEffect(() => {
    let isMounted = true;
    fetchProductsReport(selectedDays)
      .then((data) => {
        if (!isMounted) return;
        setTopProducts(data.topProducts);
        setCategoryPerformance(data.categoryPerformance);
        setSizeDistribution(data.sizeDistribution);
        setLowStockAlerts(data.lowStockAlerts);
        setError(null);
        setIsLoading(false);
      })
      .catch((err) => {
        if (!isMounted) return;
        console.error('[ProductsReportPage] Error loading product metrics:', err);
        setError('Unable to load product velocity and sales performance.');
        setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [selectedDays]);

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const data = await fetchProductsReport(selectedDays);
      setTopProducts(data.topProducts);
      setCategoryPerformance(data.categoryPerformance);
      setSizeDistribution(data.sizeDistribution);
      setLowStockAlerts(data.lowStockAlerts);
      setError(null);
    } catch (err) {
      console.error('[ProductsReportPage] Error refreshing product metrics:', err);
      setError('Unable to refresh product metrics.');
    } finally {
      setIsRefreshing(false);
    }
  }, [selectedDays]);

  const handleExportCSV = () => {
    if (topProducts.length === 0) return;

    const headers = ['SKU', 'Garment Name', 'Category', 'Base Price (INR)', 'Units Sold', 'Revenue (INR)', 'Current Stock', 'Stock Status'];
    const rows = topProducts.map((p) => [
      p.sku,
      p.name,
      p.category,
      p.basePrice,
      p.unitsSold,
      p.revenue,
      p.currentStock,
      p.stockStatus,
    ]);

    exportReportCSV(
      `elavin-product-velocity-${selectedDays > 0 ? `${selectedDays}d` : 'all'}-${new Date().toISOString().split('T')[0]}`,
      headers,
      rows
    );
  };

  const totalUnitsSold = topProducts.reduce((acc, p) => acc + p.unitsSold, 0);
  const totalRevenue = topProducts.reduce((acc, p) => acc + p.revenue, 0);
  const topProduct = topProducts[0];
  const topCategory = categoryPerformance[0];

  const breadcrumbs = [
    { label: 'Admin', href: '/admin' },
    { label: 'Reports', href: '/admin/reports' },
    { label: 'Product Performance' },
  ];

  return (
    <PermissionGuard permission="REPORT_VIEW">
      <div className="space-y-6">
        <AdminPageHeader
          title="Product Velocity & Category Performance"
          subtitle="Best-selling luxury garments, sizing curve demand distribution, and commercial merchandise yield."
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
            <p className="text-sm text-[#706E6B]">Calculating SKU velocity and sizing distributions...</p>
          </div>
        )}

        {error && !isLoading && (
          <ErrorState
            title="Failed to Load Product Performance"
            message={error}
            onRetry={handleRefresh}
          />
        )}

        {!isLoading && !error && (
          <div className="space-y-6">
            {/* KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <MetricCard
                label="Total Units Sold"
                value={totalUnitsSold.toLocaleString('en-IN')}
                subValue={`Realized Revenue: ₹${totalRevenue.toLocaleString('en-IN')}`}
                icon={Shirt}
                badge="Volume"
              />
              <MetricCard
                label="Star Performer SKU"
                value={topProduct ? topProduct.sku : 'N/A'}
                subValue={topProduct ? `${topProduct.unitsSold} units (₹${topProduct.revenue.toLocaleString('en-IN')})` : 'No sales yet'}
                icon={TrendingUp}
                badge="Top Grossing"
              />
              <MetricCard
                label="Top Category"
                value={topCategory ? topCategory.category : 'N/A'}
                subValue={topCategory ? `${topCategory.percentageOfRevenue}% of total revenue` : 'No data'}
                icon={Layers}
                badge="Category Lead"
              />
              <MetricCard
                label="Critical Stock Alarms"
                value={lowStockAlerts.length}
                subValue="Garments at or below safety stock"
                icon={AlertTriangle}
                badge="Replenish"
              />
            </div>

            {/* Visual Meters Row: Category Share & Sizing Curve */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Category Revenue Distribution */}
              <DistributionMeter
                title="Category Revenue Distribution"
                subtitle="Relative contribution of apparel collections to sales"
                items={categoryPerformance.map((c) => ({
                  label: c.category,
                  subLabel: `${c.unitsSold} units`,
                  value: c.revenue,
                  percentage: c.percentageOfRevenue,
                  displayValue: `₹${c.revenue.toLocaleString('en-IN')}`,
                  color: '#141413',
                }))}
              />

              {/* Size Curve Demand */}
              <DistributionMeter
                title="Size Curve Demand Curve"
                subtitle="Proportion of garment units sold across standard sizes"
                items={sizeDistribution.map((s) => ({
                  label: `Size ${s.size}`,
                  subLabel: `${s.unitsSold} units sold`,
                  value: s.unitsSold,
                  percentage: s.percentage,
                  displayValue: `${s.unitsSold} units`,
                  color: '#9E8975',
                }))}
              />
            </div>

            {/* Master Product Performance Ranking Table */}
            <div className="bg-white border border-[#E8E5DF] shadow-xs overflow-hidden">
              <div className="p-5 border-b border-[#E8E5DF] flex items-center justify-between">
                <div>
                  <h3 className="font-serif text-lg text-[#141413]">SKU Commercial Performance Ledger</h3>
                  <p className="text-xs text-[#706E6B]">Ranked by total realized revenue in selected period</p>
                </div>
                <Link
                  href="/admin/products"
                  className="text-xs text-[#141413] hover:text-[#9E8975] font-medium flex items-center gap-1"
                >
                  <span>Catalog Manager</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {topProducts.length === 0 ? (
                <div className="p-8 text-center text-xs text-[#706E6B]">
                  No product sales data recorded in selected date range.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-[#FBFBF9] text-[#706E6B] border-b border-[#E8E5DF] uppercase text-[10px] tracking-wider">
                      <tr>
                        <th className="px-5 py-3 font-semibold">SKU</th>
                        <th className="px-5 py-3 font-semibold">Garment Name</th>
                        <th className="px-5 py-3 font-semibold">Category</th>
                        <th className="px-5 py-3 font-semibold text-right">Unit Price</th>
                        <th className="px-5 py-3 font-semibold text-right">Units Sold</th>
                        <th className="px-5 py-3 font-semibold text-right">Total Revenue</th>
                        <th className="px-5 py-3 font-semibold text-right">Vault Stock</th>
                        <th className="px-5 py-3 font-semibold text-center">Status</th>
                        <th className="px-5 py-3 font-semibold text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E8E5DF]">
                      {topProducts.map((p) => (
                        <tr key={p.sku} className="hover:bg-[#F4F1EA]/50 transition-colors">
                          <td className="px-5 py-3 font-mono font-medium text-[#141413]">{p.sku}</td>
                          <td className="px-5 py-3 font-medium text-[#141413]">{p.name}</td>
                          <td className="px-5 py-3 text-[#706E6B]">{p.category}</td>
                          <td className="px-5 py-3 text-right font-sans text-[#706E6B]">
                            ₹{p.basePrice.toLocaleString('en-IN')}
                          </td>
                          <td className="px-5 py-3 text-right font-sans font-semibold text-[#141413]">
                            {p.unitsSold}
                          </td>
                          <td className="px-5 py-3 text-right font-sans font-bold text-[#141413]">
                            ₹{p.revenue.toLocaleString('en-IN')}
                          </td>
                          <td className="px-5 py-3 text-right font-sans text-[#706E6B]">
                            {p.currentStock}
                          </td>
                          <td className="px-5 py-3 text-center">
                            <StatusBadge
                              status={
                                p.stockStatus === 'IN_STOCK'
                                  ? 'ACTIVE'
                                  : p.stockStatus === 'LOW_STOCK'
                                  ? 'PENDING'
                                  : 'ARCHIVED'
                              }
                            />
                          </td>
                          <td className="px-5 py-3 text-right">
                            <Link
                              href={`/admin/inventory/${p.sku}/adjust`}
                              className="text-xs text-[#9E8975] hover:text-[#141413] font-medium hover:underline inline-flex items-center gap-0.5"
                            >
                              <span>Adjust</span>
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

            {/* Low Stock Depletion Warnings Card */}
            {lowStockAlerts.length > 0 && (
              <div className="bg-white border border-[#E8E5DF] p-5 shadow-xs space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 text-amber-600" />
                    <h3 className="font-serif text-base text-[#141413]">Depletion & Replenishment Warnings</h3>
                  </div>
                  <Link
                    href="/admin/inventory/low-stock"
                    className="text-xs text-[#9E8975] hover:text-[#141413] font-medium hover:underline flex items-center gap-1"
                  >
                    <span>View All Low Stock</span>
                    <ArrowRight className="h-3 w-3" />
                  </Link>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {lowStockAlerts.map((it) => (
                    <div
                      key={it.sku}
                      className="p-3 bg-[#FBFBF9] border border-[#E8E5DF] rounded-xs flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-mono text-[#141413] font-medium">{it.sku}</span>
                          <span className="text-[10px] uppercase font-semibold text-rose-700 bg-rose-50 px-1.5 py-0.5 rounded-xs">
                            {it.availableStock} left
                          </span>
                        </div>
                        <p className="text-xs text-[#706E6B] font-medium truncate mt-1">{it.productName}</p>
                      </div>
                      <div className="mt-2 pt-2 border-t border-[#E8E5DF] flex items-center justify-between text-[11px]">
                        <span className="text-[#706E6B]">Safety: {it.safetyStock}</span>
                        <Link
                          href={`/admin/inventory/${it.sku}/adjust`}
                          className="text-[#141413] font-medium hover:underline"
                        >
                          Restock
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </PermissionGuard>
  );
}
