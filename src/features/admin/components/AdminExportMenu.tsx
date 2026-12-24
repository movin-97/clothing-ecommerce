'use client';

// ==============================================================================
// ELAVIN FASHION HUB — Shared Admin Export Dropdown & Confirmation Dialog
// Supports CSV, genuine multi-sheet Excel (.xlsx), and multi-page PDF.
// Always shows a server-consistent filter snapshot confirmation before export.
// ==============================================================================

import React, { useState, useRef, useEffect } from 'react';
import { Download, FileSpreadsheet, FileText, FileType, ChevronDown } from 'lucide-react';
import { ConfirmationDialog } from '@/components/admin/ConfirmationDialog';
import { Spinner } from '@/components/shared';

export type ExportFormat = 'csv' | 'xlsx' | 'pdf';

interface AdminExportMenuProps {
  datasetLabel: 'Orders' | 'Payments';
  recordCount: number;
  dateRangeLabel: string;
  dateBasisLabel: string;
  activeFilterSummary: string[];
  disabled?: boolean;
  onExport: (format: ExportFormat) => Promise<void>;
}

const FORMAT_META: Record<
  ExportFormat,
  { label: string; ext: string; icon: React.ComponentType<{ className?: string }> }
> = {
  csv: { label: 'Export CSV', ext: '.csv', icon: FileType },
  xlsx: { label: 'Export Excel', ext: '.xlsx', icon: FileSpreadsheet },
  pdf: { label: 'Export PDF', ext: '.pdf', icon: FileText },
};

export function AdminExportMenu({
  datasetLabel,
  recordCount,
  dateRangeLabel,
  dateBasisLabel,
  activeFilterSummary,
  disabled = false,
  onExport,
}: AdminExportMenuProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [pendingFormat, setPendingFormat] = useState<ExportFormat | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const handleConfirmExport = async () => {
    if (!pendingFormat || isExporting) return;
    setIsExporting(true);
    try {
      await onExport(pendingFormat);
    } finally {
      setIsExporting(false);
      setPendingFormat(null);
    }
  };

  const formatInfo = pendingFormat ? FORMAT_META[pendingFormat] : null;
  const filtersLine =
    activeFilterSummary.length > 0 ? activeFilterSummary.join(' · ') : 'None (all statuses)';

  return (
    <div ref={containerRef} className="relative inline-block">
      <button
        type="button"
        disabled={disabled || isExporting}
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        onClick={() => setMenuOpen((prev) => !prev)}
        className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#141413] bg-[#141413] text-white text-xs font-medium hover:bg-[#2E2C29] transition-colors disabled:opacity-50"
      >
        {isExporting ? (
          <Spinner size="sm" className="text-white" />
        ) : (
          <Download className="h-3.5 w-3.5" />
        )}
        <span>{isExporting ? 'Exporting...' : 'Export'}</span>
        <ChevronDown className="h-3.5 w-3.5 opacity-80" />
      </button>

      {menuOpen && (
        <div
          role="menu"
          className="absolute right-0 mt-1.5 w-52 bg-white border border-[#E8E5DF] shadow-md z-40 py-1"
        >
          {(['csv', 'xlsx', 'pdf'] as const).map((fmt) => {
            const meta = FORMAT_META[fmt];
            const Icon = meta.icon;
            return (
              <button
                key={fmt}
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  setPendingFormat(fmt);
                }}
                className="w-full flex items-center justify-between px-3 py-2 text-xs text-[#141413] hover:bg-[#F4F1EA] transition-colors"
              >
                <span className="flex items-center gap-2 font-medium">
                  <Icon className="h-3.5 w-3.5 text-[#9E8975]" />
                  <span>{meta.label}</span>
                </span>
                <span className="text-[10px] font-mono text-[#706E6B]">{meta.ext}</span>
              </button>
            );
          })}
        </div>
      )}

      <ConfirmationDialog
        isOpen={Boolean(pendingFormat)}
        title={`Export ${recordCount.toLocaleString('en-IN')} Matching ${datasetLabel}?`}
        message={`Format: ${formatInfo ? `${formatInfo.label} (${formatInfo.ext})` : ''}. Date Range (${dateBasisLabel}, IST): ${dateRangeLabel}. Active Filters: ${filtersLine}. All matching records across every page will be fetched and exported from the database.`}
        confirmLabel={isExporting ? 'Generating File...' : `Download ${formatInfo?.ext.toUpperCase() ?? ''}`}
        cancelLabel="Cancel"
        isDestructive={false}
        isLoading={isExporting}
        onConfirm={handleConfirmExport}
        onClose={() => {
          if (!isExporting) setPendingFormat(null);
        }}
      />
    </div>
  );
}
