'use client';

import React, { useState } from 'react';
import { Ruler, Plus, Trash2, Eye, Edit3, Copy } from 'lucide-react';
import {
  fetchCategorySizeGuideTemplate,
  convertInchesToCmValue,
  type ProductSizeGuideInput,
  type ProductSizeGuideColumn,
  type ProductSizeGuideRow,
} from '@/features/size-guides';
import { toast } from '@/components/shared';

interface ProductSizeGuideEditorProps {
  value: ProductSizeGuideInput | null;
  onChange: (next: ProductSizeGuideInput | null) => void;
  categorySlug?: string;
  disabled?: boolean;
}

export function ProductSizeGuideEditor({
  value,
  onChange,
  categorySlug,
  disabled = false,
}: ProductSizeGuideEditorProps) {
  const [newColumnName, setNewColumnName] = useState('');
  const [isPreview, setIsPreview] = useState(false);
  const [previewUnit, setPreviewUnit] = useState<'inches' | 'cm'>('inches');
  const [isLoadingTemplate, setIsLoadingTemplate] = useState(false);

  const handleUseCategoryTemplate = async () => {
    if (!categorySlug) return;
    setIsLoadingTemplate(true);
    try {
      const tpl = await fetchCategorySizeGuideTemplate(categorySlug);
      if (!tpl) {
        toast.info('No common category template found yet. You can add columns manually.');
        onChange({ columns: [], rows: [] });
        return;
      }
      onChange({
        columns: tpl.columns.map((c) => ({ ...c })),
        rows: tpl.rows.map((r, i) => ({
          id: `row_${Date.now()}_${i}`,
          values: { ...r.values },
        })),
      });
      setIsPreview(false);
      toast.success('Loaded category Size Guide template for customization');
    } catch {
      toast.error('Failed to load category template');
    } finally {
      setIsLoadingTemplate(false);
    }
  };

  const handleEnable = () => {
    onChange({
      columns: [],
      rows: [],
    });
    setIsPreview(false);
  };

  const handleRemoveGuide = () => {
    onChange(null);
    setIsPreview(false);
  };

  const handleAddColumn = () => {
    if (!value) return;
    const label = newColumnName.trim();
    if (!label) return;
    const baseKey = label
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '') || 'col';
    let uniqueKey = baseKey;
    let counter = 2;
    while (value.columns.some((c) => c.key === uniqueKey)) {
      uniqueKey = `${baseKey}_${counter++}`;
    }

    const nextCols: ProductSizeGuideColumn[] = [
      ...value.columns,
      { key: uniqueKey, label },
    ];
    const nextRows: ProductSizeGuideRow[] = value.rows.map((r) => ({
      ...r,
      values: { ...r.values, [uniqueKey]: '' },
    }));

    onChange({ columns: nextCols, rows: nextRows });
    setNewColumnName('');
  };

  const handleRenameColumn = (key: string, label: string) => {
    if (!value) return;
    onChange({
      ...value,
      columns: value.columns.map((c) => (c.key === key ? { ...c, label } : c)),
    });
  };

  const handleRemoveColumn = (key: string) => {
    if (!value) return;
    const nextCols = value.columns.filter((c) => c.key !== key);
    const nextRows = value.rows.map((r) => {
      const nextVals = { ...r.values };
      delete nextVals[key];
      return { ...r, values: nextVals };
    });
    onChange({ columns: nextCols, rows: nextRows });
  };

  const handleAddRow = () => {
    if (!value) return;
    const rowValues: Record<string, string> = {};
    for (const col of value.columns) {
      rowValues[col.key] = '';
    }
    const newRow: ProductSizeGuideRow = {
      id: `row_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      values: rowValues,
    };
    onChange({
      ...value,
      rows: [...value.rows, newRow],
    });
  };

  const handleCellChange = (rowId: string, colKey: string, cellValue: string) => {
    if (!value) return;
    onChange({
      ...value,
      rows: value.rows.map((r) =>
        r.id === rowId ? { ...r, values: { ...r.values, [colKey]: cellValue } } : r
      ),
    });
  };

  const handleRemoveRow = (rowId: string) => {
    if (!value) return;
    onChange({
      ...value,
      rows: value.rows.filter((r) => r.id !== rowId),
    });
  };

  return (
    <div className="border border-[#E8E5DF] bg-white p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E8E5DF]">
        <div className="flex items-center gap-2">
          <Ruler className="h-4 w-4 text-[#9E8975]" />
          <h3 className="font-serif text-base text-[#141413]">Size Guide</h3>
        </div>

        {value ? (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={disabled}
              onClick={() => setIsPreview((p) => !p)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#E8E5DF] bg-[#FBFBF9] text-xs font-medium text-[#141413] hover:bg-[#F4F1EA] transition-colors cursor-pointer"
            >
              {isPreview ? (
                <>
                  <Edit3 className="h-3.5 w-3.5" />
                  <span>Edit Table</span>
                </>
              ) : (
                <>
                  <Eye className="h-3.5 w-3.5" />
                  <span>Preview Size Guide</span>
                </>
              )}
            </button>

            <button
              type="button"
              disabled={disabled}
              onClick={handleRemoveGuide}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-rose-200 bg-rose-50 text-xs font-medium text-rose-800 hover:bg-rose-100 transition-colors cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Remove Size Guide</span>
            </button>
          </div>
        ) : null}
      </div>

      {!value ? (
        <div className="p-6 border border-dashed border-[#E8E5DF] bg-[#FBFBF9] text-center space-y-3">
          <p className="text-xs font-medium uppercase tracking-[0.14em] text-[#706E6B]">
            No Size Guide Configured
          </p>
          <p className="text-xs text-[#706E6B] max-w-md mx-auto leading-relaxed">
            No product-specific override configured. This product uses its common category Size Guide unless you create a custom override below.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {categorySlug && (
              <button
                type="button"
                disabled={disabled || isLoadingTemplate}
                onClick={handleUseCategoryTemplate}
                className="inline-flex items-center gap-1.5 px-4 py-2 border border-[#141413] bg-white text-[#141413] text-xs font-medium uppercase tracking-wider hover:bg-[#F4F1EA] transition-colors cursor-pointer disabled:opacity-50"
              >
                <Copy className="h-3.5 w-3.5" />
                <span>{isLoadingTemplate ? 'Loading...' : 'Use Category Template'}</span>
              </button>
            )}
            <button
              type="button"
              disabled={disabled}
              onClick={handleEnable}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#141413] text-white text-xs font-medium uppercase tracking-wider hover:bg-[#2B2927] transition-colors cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Create Custom Size Guide</span>
            </button>
          </div>
        </div>
      ) : isPreview ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-[#706E6B]">1 inch = 2.54 cm</span>
            <div className="flex border border-[#E8E5DF] bg-white">
              <button
                type="button"
                onClick={() => setPreviewUnit('inches')}
                className={`px-2.5 py-1 text-[11px] font-medium uppercase cursor-pointer ${
                  previewUnit === 'inches' ? 'bg-[#141413] text-white' : 'text-[#55534E]'
                }`}
              >
                Inches
              </button>
              <button
                type="button"
                onClick={() => setPreviewUnit('cm')}
                className={`px-2.5 py-1 text-[11px] font-medium uppercase cursor-pointer ${
                  previewUnit === 'cm' ? 'bg-[#141413] text-white' : 'text-[#55534E]'
                }`}
              >
                CM
              </button>
            </div>
          </div>
          {value.columns.length === 0 || value.rows.length === 0 ? (
            <p className="text-xs text-[#706E6B] italic">
              Add at least one measurement column and one measurement row to preview this Size Guide.
            </p>
          ) : (
            <div className="overflow-x-auto border border-[#E8E5DF]">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-[#F4F1EA] border-b border-[#E8E5DF] text-[10.5px] uppercase tracking-[0.12em] text-[#141413]">
                  <tr>
                    {value.columns.map((col) => (
                      <th key={col.key} className="py-2.5 px-3 font-semibold whitespace-nowrap">
                        {col.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8E5DF] text-[#141413]">
                  {value.rows.map((row) => (
                    <tr key={row.id} className="hover:bg-[#FBFBF9]">
                      {value.columns.map((col) => {
                        const raw = row.values[col.key] || '';
                        const display =
                          previewUnit === 'cm' ? convertInchesToCmValue(raw) : raw;
                        return (
                          <td key={col.key} className="py-2.5 px-3 tabular-nums whitespace-nowrap">
                            {display || '—'}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          {/* A. Measurement Columns */}
          <div className="space-y-2.5">
            <label className="block text-[11px] font-medium uppercase tracking-wider text-[#141413]">
              A. Measurement Columns
            </label>
            <div className="flex flex-wrap gap-2">
              {value.columns.map((col) => (
                <div
                  key={col.key}
                  className="inline-flex items-center gap-1 border border-[#E8E5DF] bg-[#FBFBF9] px-2 py-1"
                >
                  <input
                    type="text"
                    value={col.label}
                    disabled={disabled}
                    onChange={(e) => handleRenameColumn(col.key, e.target.value)}
                    aria-label={`Column name ${col.label}`}
                    className="w-24 bg-transparent text-xs font-medium text-[#141413] focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => handleRemoveColumn(col.key)}
                    aria-label={`Remove column ${col.label}`}
                    className="text-rose-700 hover:text-rose-900 px-1 cursor-pointer"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-2 max-w-md">
              <input
                type="text"
                value={newColumnName}
                disabled={disabled}
                onChange={(e) => setNewColumnName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddColumn();
                  }
                }}
                placeholder="Enter column name (e.g. Size, Bust, Waist, Length)"
                className="flex-1 min-w-[200px] h-9 px-3 border border-[#E8E5DF] bg-white text-xs text-[#141413] focus:border-[#141413] focus:outline-none"
              />
              <button
                type="button"
                disabled={disabled || !newColumnName.trim()}
                onClick={handleAddColumn}
                className="inline-flex items-center gap-1 px-3 h-9 border border-[#141413] bg-white text-xs font-medium text-[#141413] hover:bg-[#141413] hover:text-white transition-colors disabled:opacity-40 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Column</span>
              </button>
            </div>
          </div>

          {/* B. Measurement Rows */}
          <div className="space-y-2.5 pt-3 border-t border-[#E8E5DF]">
            <div className="flex items-center justify-between gap-2">
              <label className="block text-[11px] font-medium uppercase tracking-wider text-[#141413]">
                B. Measurement Rows
              </label>
              <button
                type="button"
                disabled={disabled || value.columns.length === 0}
                onClick={handleAddRow}
                className="inline-flex items-center gap-1 px-3 py-1.5 border border-[#E8E5DF] bg-[#FBFBF9] text-xs font-medium text-[#141413] hover:bg-[#F4F1EA] transition-colors disabled:opacity-40 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Row</span>
              </button>
            </div>

            {value.columns.length === 0 ? (
              <p className="text-xs text-[#706E6B]">
                Add measurement columns above first, then add rows to enter values.
              </p>
            ) : value.rows.length === 0 ? (
              <p className="text-xs text-[#706E6B]">
                No measurement rows added yet. Click &ldquo;Add Row&rdquo; to enter measurements.
              </p>
            ) : (
              <div className="overflow-x-auto border border-[#E8E5DF]">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-[#FAF8F5] border-b border-[#E8E5DF] text-[10px] uppercase tracking-wider text-[#55534E]">
                    <tr>
                      {value.columns.map((col) => (
                        <th key={col.key} className="py-2 px-2.5 font-semibold whitespace-nowrap">
                          {col.label || '(Unnamed)'}
                        </th>
                      ))}
                      <th className="py-2 px-2 text-right w-10"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E8E5DF]">
                    {value.rows.map((row, rowIdx) => (
                      <tr key={row.id}>
                        {value.columns.map((col) => (
                          <td key={col.key} className="py-1.5 px-2">
                            <input
                              type="text"
                              disabled={disabled}
                              value={row.values[col.key] ?? ''}
                              onChange={(e) =>
                                handleCellChange(row.id, col.key, e.target.value)
                              }
                              aria-label={`Row ${rowIdx + 1} ${col.label}`}
                              placeholder="—"
                              className="w-20 min-w-[72px] h-8 px-2 border border-[#E8E5DF] bg-white text-xs text-[#141413] tabular-nums focus:border-[#141413] focus:outline-none"
                            />
                          </td>
                        ))}
                        <td className="py-1.5 px-2 text-right">
                          <button
                            type="button"
                            disabled={disabled}
                            onClick={() => handleRemoveRow(row.id)}
                            aria-label={`Remove row ${rowIdx + 1}`}
                            className="p-1 text-rose-700 hover:text-rose-900 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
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
  );
}
