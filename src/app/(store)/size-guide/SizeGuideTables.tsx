'use client';

import React, { useState } from 'react';
import type { SizeGuideRecord } from '@/features/size-guides';

interface SizeGuideTablesProps {
  guides: SizeGuideRecord[];
}

export function SizeGuideTables({ guides }: SizeGuideTablesProps) {
  const [selectedSlug, setSelectedSlug] = useState(guides[0]?.slug ?? '');
  const activeGuide = guides.find((guide) => guide.slug === selectedSlug) ?? guides[0];
  const [unit, setUnit] = useState<'inches' | 'cm'>(activeGuide?.defaultUnit ?? 'inches');

  if (!activeGuide) {
    return (
      <section className="border border-[#E8E5DF] bg-white p-6 text-sm text-[#706E6B]" aria-live="polite">
        Published Kurtis and Kurta Sets size charts are temporarily unavailable. Please contact us before ordering if you need help choosing a size.
      </section>
    );
  }

  const valuesByUnit = unit === 'inches' ? 'inches' : 'cm';

  return (
    <section aria-label="Published women’s size charts" className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <label className="flex flex-col gap-1.5 text-xs font-medium text-[#141413]">
          Select a size chart
          <select
            value={activeGuide.slug}
            onChange={(event) => {
              const nextGuide = guides.find((guide) => guide.slug === event.target.value);
              if (!nextGuide) return;
              setSelectedSlug(nextGuide.slug);
              setUnit(nextGuide.defaultUnit);
            }}
            className="min-h-11 min-w-56 border border-[#E8E5DF] bg-white px-3 text-sm focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            {guides.map((guide) => <option key={guide.slug} value={guide.slug}>{guide.title}</option>)}
          </select>
        </label>

        <div role="group" aria-label="Measurement unit" className="flex items-center gap-1 border border-[#E8E5DF] bg-white p-1">
          <button
            type="button"
            aria-pressed={unit === 'inches'}
            onClick={() => setUnit('inches')}
            className={`min-h-10 px-3 text-xs font-medium uppercase tracking-wide focus-visible:outline-2 focus-visible:outline-offset-2 ${unit === 'inches' ? 'bg-[#141413] text-white' : 'text-[#55534E] hover:text-[#141413]'}`}
          >
            Inches
          </button>
          <button
            type="button"
            aria-pressed={unit === 'cm'}
            onClick={() => setUnit('cm')}
            className={`min-h-10 px-3 text-xs font-medium uppercase tracking-wide focus-visible:outline-2 focus-visible:outline-offset-2 ${unit === 'cm' ? 'bg-[#141413] text-white' : 'text-[#55534E] hover:text-[#141413]'}`}
          >
            Centimeters
          </button>
        </div>
      </div>

      {activeGuide.description && <p className="text-sm leading-relaxed text-[#55534E]">{activeGuide.description}</p>}

      <div className="overflow-x-auto border border-[#E8E5DF] bg-white">
        <table className="w-full min-w-max border-collapse text-left text-xs" aria-label={`${activeGuide.title} measurements in ${unit}`}>
          <thead className="border-b border-[#E8E5DF] bg-[#F4F1EA] text-[10px] uppercase tracking-[0.12em] text-[#141413]">
            <tr>
              <th scope="col" className="whitespace-nowrap px-4 py-3 font-semibold">Size</th>
              {activeGuide.columns.map((column) => (
                <th key={column.key} scope="col" className="whitespace-nowrap px-4 py-3 font-semibold">
                  {column.label} ({unit === 'inches' ? 'in' : 'cm'})
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E8E5DF] text-[#141413]">
            {activeGuide.rows.map((row) => (
              <tr key={row.size} className="hover:bg-[#FBFBF9]">
                <th scope="row" className="px-4 py-3 font-semibold">{row.size}</th>
                {activeGuide.columns.map((column) => (
                  <td key={column.key} className="px-4 py-3 tabular-nums">
                    {row[valuesByUnit][column.key] || '—'}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs leading-relaxed text-[#706E6B]">
        Measurements are shown exactly as maintained in the published size chart. Compare body measurements only with the chart’s stated measurement type; garment fit can vary by product and silhouette.
      </p>
    </section>
  );
}
