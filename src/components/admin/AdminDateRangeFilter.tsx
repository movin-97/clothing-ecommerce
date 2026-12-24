'use client';

// ==============================================================================
// ELAVIN FASHION HUB — Shared Admin Date-Range Filter Component
// Used identically by Admin Orders and Admin Payments pages.
// Authoritative timezone: Asia/Kolkata (IST) with half-open [startUtc, endUtc).
// ==============================================================================

import React, { useState } from 'react';
import { Calendar, RotateCcw } from 'lucide-react';
import {
  ADMIN_DATE_PRESET_OPTIONS,
  computeOrderDateBounds,
  validateCustomDateRange,
  type AdminDatePreset,
} from '@/features/admin/utils/order-date-range';

interface AdminDateRangeFilterProps {
  preset: AdminDatePreset;
  startDate: string;
  endDate: string;
  /** Displayed hint explaining which timestamp is filtered (e.g. "Order Date" or "Payment Date") */
  dateBasisLabel: string;
  isLoading?: boolean;
  onChange: (next: { preset: AdminDatePreset; startDate: string; endDate: string }) => void;
}

export function AdminDateRangeFilter({
  preset,
  startDate,
  endDate,
  dateBasisLabel,
  isLoading = false,
  onChange,
}: AdminDateRangeFilterProps) {
  const [draftStart, setDraftStart] = useState(startDate);
  const [draftEnd, setDraftEnd] = useState(endDate);
  const [prevDates, setPrevDates] = useState({ startDate, endDate });
  const [validationError, setValidationError] = useState<string | null>(null);

  if (prevDates.startDate !== startDate || prevDates.endDate !== endDate) {
    setPrevDates({ startDate, endDate });
    setDraftStart(startDate);
    setDraftEnd(endDate);
  }

  const activeBounds = computeOrderDateBounds(preset, { startDate, endDate });

  const handlePresetChange = (nextPreset: AdminDatePreset) => {
    setValidationError(null);
    if (nextPreset === 'CUSTOM') {
      onChange({ preset: 'CUSTOM', startDate: draftStart, endDate: draftEnd });
      return;
    }
    setDraftStart('');
    setDraftEnd('');
    onChange({ preset: nextPreset, startDate: '', endDate: '' });
  };

  const handleApplyCustom = () => {
    const check = validateCustomDateRange(draftStart, draftEnd);
    if (!check.valid) {
      setValidationError(check.error || 'Invalid date range.');
      return;
    }
    setValidationError(null);
    onChange({ preset: 'CUSTOM', startDate: draftStart, endDate: draftEnd });
  };

  const handleReset = () => {
    setDraftStart('');
    setDraftEnd('');
    setValidationError(null);
    onChange({ preset: 'ALL', startDate: '', endDate: '' });
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="inline-flex items-center gap-1.5 border border-[#E8E5DF] bg-[#FBFBF9] px-2.5 py-2 text-[11px] text-[#706E6B]">
        <Calendar className="h-3.5 w-3.5 text-[#9E8975]" />
        <span className="font-medium text-[#141413]">{dateBasisLabel}</span>
        <span className="hidden sm:inline text-[#9E8975]">(IST)</span>
      </div>

      <select
        aria-label={`${dateBasisLabel} filter preset`}
        value={preset}
        disabled={isLoading}
        onChange={(e) => handlePresetChange(e.target.value as AdminDatePreset)}
        className="text-xs border border-[#E8E5DF] bg-white px-3 py-2 text-[#141413] focus:border-[#141413] focus:outline-none disabled:opacity-60"
      >
        {ADMIN_DATE_PRESET_OPTIONS.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>

      {preset === 'CUSTOM' && (
        <div className="flex flex-wrap items-center gap-1.5">
          <input
            type="date"
            aria-label="Start date"
            value={draftStart}
            disabled={isLoading}
            onChange={(e) => {
              setDraftStart(e.target.value);
              setValidationError(null);
            }}
            className="text-xs border border-[#E8E5DF] bg-white px-2.5 py-2 text-[#141413] focus:border-[#141413] focus:outline-none disabled:opacity-60"
          />
          <span className="text-[11px] text-[#706E6B]">to</span>
          <input
            type="date"
            aria-label="End date"
            value={draftEnd}
            disabled={isLoading}
            onChange={(e) => {
              setDraftEnd(e.target.value);
              setValidationError(null);
            }}
            className="text-xs border border-[#E8E5DF] bg-white px-2.5 py-2 text-[#141413] focus:border-[#141413] focus:outline-none disabled:opacity-60"
          />
          <button
            type="button"
            disabled={isLoading}
            onClick={handleApplyCustom}
            className="px-3 py-2 bg-[#141413] text-white text-xs font-medium hover:bg-[#2E2C29] transition-colors disabled:opacity-60"
          >
            Apply Filter
          </button>
        </div>
      )}

      {preset !== 'ALL' && (
        <button
          type="button"
          disabled={isLoading}
          onClick={handleReset}
          className="inline-flex items-center gap-1 px-2.5 py-2 border border-[#E8E5DF] bg-white text-[11px] text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] transition-colors disabled:opacity-60"
          title="Reset date filter"
        >
          <RotateCcw className="h-3 w-3" />
          <span>Reset</span>
        </button>
      )}

      {activeBounds && (
        <span className="text-[11px] font-mono text-[#706E6B] px-1">
          {activeBounds.label}
        </span>
      )}

      {validationError && (
        <span role="alert" className="w-full text-[11px] text-[#991B1B]">
          {validationError}
        </span>
      )}
    </div>
  );
}
