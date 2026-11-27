'use client';

// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Reusable Report & Analytics UI Widgets: Date Range, SVG Visualizations & Metrics
// ==============================================================================

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Download, RefreshCw, ArrowUpRight, ArrowDownRight, Minus, LucideIcon } from 'lucide-react';
import { Button } from '@/components/shared';

// ------------------------------------------------------------------------------
// 1. Report Date Range Selector
// ------------------------------------------------------------------------------

export interface DateRangeOption {
  label: string;
  value: number;
}

export const DATE_RANGE_OPTIONS: DateRangeOption[] = [
  { label: '7 Days', value: 7 },
  { label: '30 Days', value: 30 },
  { label: '90 Days', value: 90 },
  { label: '6 Months', value: 180 },
  { label: '1 Year', value: 365 },
  { label: 'All Time', value: 0 },
];

interface ReportControlsProps {
  selectedDays: number;
  onDaysChange: (days: number) => void;
  onRefresh: () => void;
  onExportCSV?: () => void;
  isRefreshing?: boolean;
}

export function ReportControls({
  selectedDays,
  onDaysChange,
  onRefresh,
  onExportCSV,
  isRefreshing = false,
}: ReportControlsProps) {
  return (
    <div className="flex flex-wrap items-center gap-2 sm:gap-3">
      {/* Date Range Tabs */}
      <div className="inline-flex items-center bg-[#F4F1EA] p-1 border border-[#E8E5DF] rounded-xs">
        {DATE_RANGE_OPTIONS.map((opt) => {
          const isActive = selectedDays === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => onDaysChange(opt.value)}
              className={`px-2.5 py-1 text-xs font-medium transition-colors rounded-xs ${
                isActive
                  ? 'bg-[#141413] text-white shadow-xs'
                  : 'text-[#706E6B] hover:text-[#141413] hover:bg-[#E8E5DF]'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {/* Refresh Button */}
      <button
        type="button"
        onClick={onRefresh}
        disabled={isRefreshing}
        aria-label="Refresh report metrics"
        className="p-1.5 border border-[#E8E5DF] bg-white hover:bg-[#F4F1EA] text-[#141413] transition-colors rounded-xs disabled:opacity-50"
      >
        <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin text-[#9E8975]' : ''}`} />
      </button>

      {/* Export to CSV Button */}
      {onExportCSV && (
        <Button
          variant="outline"
          size="sm"
          onClick={onExportCSV}
          className="flex items-center gap-1.5 border-[#E8E5DF] bg-white text-xs h-8 px-3 hover:bg-[#F4F1EA]"
        >
          <Download className="h-3.5 w-3.5 text-[#9E8975]" />
          <span>Export CSV</span>
        </Button>
      )}
    </div>
  );
}

// ------------------------------------------------------------------------------
// 2. Report Subnav Bar
// ------------------------------------------------------------------------------

const REPORT_TABS = [
  { label: 'Overview', href: '/admin/reports' },
  { label: 'Sales & Revenue', href: '/admin/reports/sales' },
  { label: 'Order Trends', href: '/admin/reports/orders' },
  { label: 'Products', href: '/admin/reports/products' },
  { label: 'Inventory', href: '/admin/reports/inventory' },
  { label: 'Customers', href: '/admin/reports/customers' },
  { label: 'Financial P&L', href: '/admin/reports/finance' },
  { label: 'Procurement', href: '/admin/reports/procurement' },
  { label: 'Executive BI', href: '/admin/analytics' },
];

export function ReportSubnav() {
  const pathname = usePathname();

  return (
    <nav className="flex items-center gap-1 overflow-x-auto border-b border-[#E8E5DF] pb-2 scrollbar-none text-xs">
      {REPORT_TABS.map((tab) => {
        const isActive = pathname === tab.href;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={`whitespace-nowrap px-3 py-1.5 rounded-xs transition-colors font-medium ${
              isActive
                ? 'bg-[#141413] text-white shadow-xs'
                : 'text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA]'
            }`}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}

// ------------------------------------------------------------------------------
// 3. Metric KPI Card
// ------------------------------------------------------------------------------

interface MetricCardProps {
  label: string;
  value: string | number;
  subValue?: string;
  trendPercentage?: number;
  trendLabel?: string;
  icon?: LucideIcon;
  badge?: string;
}

export function MetricCard({
  label,
  value,
  subValue,
  trendPercentage,
  trendLabel = 'vs prior period',
  icon: Icon,
  badge,
}: MetricCardProps) {
  return (
    <div className="bg-white border border-[#E8E5DF] p-5 shadow-xs flex flex-col justify-between">
      <div className="flex items-start justify-between gap-3">
        <span className="text-[11px] font-semibold text-[#706E6B] uppercase tracking-[0.14em]">
          {label}
        </span>
        {Icon && (
          <div className="p-1.5 bg-[#F4F1EA] text-[#141413] rounded-xs shrink-0">
            <Icon className="h-4 w-4" />
          </div>
        )}
      </div>

      <div className="my-3 space-y-1">
        <div className="text-2xl sm:text-3xl font-normal text-[#141413] font-sans tracking-tight">
          {typeof value === 'number' ? value.toLocaleString('en-IN') : value}
        </div>
        {subValue && <p className="text-xs text-[#706E6B] font-light">{subValue}</p>}
      </div>

      <div className="flex items-center justify-between text-xs pt-2 border-t border-[#F4F1EA]">
        {trendPercentage !== undefined ? (
          <div className="flex items-center gap-1 font-medium">
            {trendPercentage > 0 ? (
              <span className="text-emerald-700 flex items-center gap-0.5">
                <ArrowUpRight className="h-3.5 w-3.5" />
                +{trendPercentage}%
              </span>
            ) : trendPercentage < 0 ? (
              <span className="text-rose-700 flex items-center gap-0.5">
                <ArrowDownRight className="h-3.5 w-3.5" />
                {trendPercentage}%
              </span>
            ) : (
              <span className="text-zinc-500 flex items-center gap-0.5">
                <Minus className="h-3.5 w-3.5" />
                0%
              </span>
            )}
            <span className="text-[11px] text-[#706E6B] font-normal">{trendLabel}</span>
          </div>
        ) : badge ? (
          <span className="inline-block px-2 py-0.5 bg-[#F4F1EA] text-[#141413] text-[10px] font-medium tracking-wide uppercase">
            {badge}
          </span>
        ) : (
          <span className="text-[11px] text-[#706E6B]">Authoritative DB</span>
        )}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------------------
// 4. Native SVG Trend Area / Bar Visualizer (Zero External Dependencies)
// ------------------------------------------------------------------------------

export interface ChartPoint {
  label: string;
  value: number;
  subValue?: number;
}

interface TrendChartProps {
  title: string;
  subtitle?: string;
  points: ChartPoint[];
  valuePrefix?: string;
  height?: number;
  barColor?: string;
}

export function TrendChartSvg({
  title,
  subtitle,
  points,
  valuePrefix = '₹',
  height = 180,
  barColor = '#141413',
}: TrendChartProps) {
  if (points.length === 0) {
    return (
      <div className="bg-white border border-[#E8E5DF] p-6 shadow-xs space-y-4">
        <div>
          <h3 className="font-serif text-lg text-[#141413]">{title}</h3>
          {subtitle && <p className="text-xs text-[#706E6B]">{subtitle}</p>}
        </div>
        <div className="h-40 flex items-center justify-center text-xs text-[#706E6B] bg-[#FBFBF9] border border-dashed border-[#E8E5DF]">
          No trend data recorded in selected window
        </div>
      </div>
    );
  }

  const maxValue = Math.max(...points.map((p) => p.value), 1);
  const chartHeight = height;
  const paddingX = 30;
  const paddingY = 25;
  const usableHeight = chartHeight - paddingY * 2;

  return (
    <div className="bg-white border border-[#E8E5DF] p-6 shadow-xs space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h3 className="font-serif text-lg text-[#141413] tracking-tight">{title}</h3>
          {subtitle && <p className="text-xs text-[#706E6B]">{subtitle}</p>}
        </div>
        <div className="text-xs font-mono font-medium text-[#706E6B]">
          Peak: {valuePrefix}{maxValue.toLocaleString('en-IN')}
        </div>
      </div>

      <div className="w-full overflow-x-auto">
        <div className="min-w-[500px]">
          <svg
            viewBox={`0 0 600 ${chartHeight}`}
            className="w-full h-auto overflow-visible"
            role="img"
            aria-label={title}
          >
            {/* Horizontal Grid lines */}
            <line
              x1={paddingX}
              y1={paddingY}
              x2={600 - paddingX}
              y2={paddingY}
              stroke="#E8E5DF"
              strokeDasharray="3 3"
              strokeWidth="1"
            />
            <line
              x1={paddingX}
              y1={paddingY + usableHeight / 2}
              x2={600 - paddingX}
              y2={paddingY + usableHeight / 2}
              stroke="#E8E5DF"
              strokeDasharray="3 3"
              strokeWidth="1"
            />
            <line
              x1={paddingX}
              y1={paddingY + usableHeight}
              x2={600 - paddingX}
              y2={paddingY + usableHeight}
              stroke="#E8E5DF"
              strokeWidth="1"
            />

            {/* Bars */}
            {points.map((p, idx) => {
              const count = points.length;
              const slotWidth = (600 - paddingX * 2) / count;
              const barWidth = Math.max(Math.min(slotWidth * 0.65, 32), 6);
              const barH = (p.value / maxValue) * usableHeight;
              const x = paddingX + idx * slotWidth + (slotWidth - barWidth) / 2;
              const y = paddingY + usableHeight - barH;

              return (
                <g key={idx} className="group cursor-pointer">
                  {/* Subtle bar background for hover */}
                  <rect
                    x={paddingX + idx * slotWidth}
                    y={paddingY}
                    width={slotWidth}
                    height={usableHeight}
                    fill="transparent"
                    className="hover:fill-[#F4F1EA]/60 transition-colors"
                  />

                  {/* Active Data Bar */}
                  <rect
                    x={x}
                    y={y}
                    width={barWidth}
                    height={Math.max(barH, 2)}
                    fill={barColor}
                    rx="1"
                    className="transition-all hover:opacity-80"
                  />

                  {/* Top value tooltip on hover */}
                  <title>{`${p.label}: ${valuePrefix}${p.value.toLocaleString('en-IN')}`}</title>

                  {/* X Axis Label */}
                  {(count <= 14 || idx % Math.ceil(count / 10) === 0 || idx === count - 1) && (
                    <text
                      x={x + barWidth / 2}
                      y={chartHeight - 6}
                      textAnchor="middle"
                      fill="#706E6B"
                      fontSize="9"
                      fontFamily="system-ui"
                    >
                      {p.label}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------------------
// 5. Horizontal Progress Meter List (Category Share / Distribution)
// ------------------------------------------------------------------------------

export interface MeterItem {
  label: string;
  subLabel?: string;
  value: number;
  percentage: number;
  displayValue?: string;
  color?: string;
}

interface DistributionMeterProps {
  title: string;
  subtitle?: string;
  items: MeterItem[];
  emptyText?: string;
}

export function DistributionMeter({
  title,
  subtitle,
  items,
  emptyText = 'No distribution metrics available in this period.',
}: DistributionMeterProps) {
  return (
    <div className="bg-white border border-[#E8E5DF] p-6 shadow-xs space-y-4">
      <div>
        <h3 className="font-serif text-lg text-[#141413] tracking-tight">{title}</h3>
        {subtitle && <p className="text-xs text-[#706E6B]">{subtitle}</p>}
      </div>

      {items.length === 0 ? (
        <p className="text-xs text-[#706E6B] italic py-4">{emptyText}</p>
      ) : (
        <div className="space-y-3.5">
          {items.map((it, idx) => (
            <div key={idx} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <div className="font-medium text-[#141413] truncate max-w-[200px] sm:max-w-[280px]">
                  {it.label}
                  {it.subLabel && <span className="ml-1.5 text-[#706E6B] font-light">({it.subLabel})</span>}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-sans font-medium text-[#141413]">
                    {it.displayValue || it.value.toLocaleString('en-IN')}
                  </span>
                  <span className="text-[11px] text-[#706E6B] w-8 text-right font-mono">
                    {it.percentage}%
                  </span>
                </div>
              </div>

              {/* Progress track */}
              <div className="h-2 w-full bg-[#F4F1EA] rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${Math.min(Math.max(it.percentage, 0), 100)}%`,
                    backgroundColor: it.color || '#141413',
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
