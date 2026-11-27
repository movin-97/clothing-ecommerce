'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Breadcrumb, Button, Spinner } from '@/components/shared';
import { Ruler, MessageCircle } from 'lucide-react';
import {
  DEFAULT_SIZE_GUIDES,
  fetchPublishedSizeGuides,
  type SizeGuideRecord,
} from '@/features/size-guides';

export default function SizeGuidePage() {
  const [guides, setGuides] = useState<SizeGuideRecord[]>(DEFAULT_SIZE_GUIDES);
  const [selectedSlug, setSelectedSlug] = useState<string>(DEFAULT_SIZE_GUIDES[0].slug);
  const [unit, setUnit] = useState<'inches' | 'cm'>('inches');
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    let active = true;
    fetchPublishedSizeGuides()
      .then((res) => {
        if (!active) return;
        if (res.length > 0) {
          setGuides(res);
          setSelectedSlug(res[0].slug);
          setUnit(res[0].defaultUnit);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const activeGuide = guides.find((g) => g.slug === selectedSlug) || guides[0];

  return (
    <div className="min-h-screen bg-[#FBFBF9] py-8 sm:py-12">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 space-y-8">
        <Breadcrumb
          items={[
            { label: 'Home', href: '/' },
            { label: 'Size Guide' },
          ]}
        />

        <header className="border-b border-[#E8E5DF] pb-8">
          <div className="flex items-center gap-2 text-[#9E8975] text-[10px] font-medium tracking-[0.22em] uppercase">
            <Ruler className="h-3.5 w-3.5" />
            <span>Fit &amp; Measurements</span>
          </div>
          <h1 className="mt-2 font-serif text-3xl sm:text-4xl lg:text-5xl font-normal tracking-tight text-[#141413]">
            Women’s Size &amp; Measurement Guide
          </h1>
          <p className="mt-3 text-xs sm:text-sm text-[#706E6B] font-light leading-relaxed">
            Published measurement standards managed by Elavin Fashion Hub across Kurtis and Kurti Sets.
          </p>
        </header>

        {isLoading ? (
          <div className="py-12 flex justify-center">
            <Spinner size="md" />
          </div>
        ) : !activeGuide ? (
          <div className="p-8 border border-[#E8E5DF] bg-white text-center text-xs text-[#706E6B]">
            No published size guides available at the moment.
          </div>
        ) : (
          <div className="space-y-6">
            {/* Guide Selector & Unit Toggle */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                {guides.map((g) => (
                  <button
                    key={g.slug}
                    type="button"
                    onClick={() => {
                      setSelectedSlug(g.slug);
                      setUnit(g.defaultUnit);
                    }}
                    className={`px-3.5 py-2 text-xs font-medium border transition-colors cursor-pointer ${
                      g.slug === activeGuide.slug
                        ? 'border-[#141413] bg-[#141413] text-white'
                        : 'border-[#E8E5DF] bg-white text-[#55534E] hover:border-[#141413]'
                    }`}
                  >
                    {g.title}
                  </button>
                ))}
              </div>

              <div className="flex items-center border border-[#E8E5DF] bg-white p-0.5 self-start sm:self-auto shrink-0">
                <button
                  type="button"
                  onClick={() => setUnit('inches')}
                  className={`px-3 py-1.5 text-xs font-medium uppercase tracking-wider transition-colors cursor-pointer ${
                    unit === 'inches' ? 'bg-[#141413] text-white' : 'text-[#706E6B] hover:text-[#141413]'
                  }`}
                >
                  Inches (&quot;)
                </button>
                <button
                  type="button"
                  onClick={() => setUnit('cm')}
                  className={`px-3 py-1.5 text-xs font-medium uppercase tracking-wider transition-colors cursor-pointer ${
                    unit === 'cm' ? 'bg-[#141413] text-white' : 'text-[#706E6B] hover:text-[#141413]'
                  }`}
                >
                  Centimeters (cm)
                </button>
              </div>
            </div>

            {activeGuide.description && (
              <p className="text-xs sm:text-sm text-[#55534E] leading-relaxed">
                {activeGuide.description}
              </p>
            )}

            {/* Measurement Table */}
            <div className="overflow-x-auto border border-[#E8E5DF] bg-white">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-[#F4F1EA] border-b border-[#E8E5DF] text-[10.5px] uppercase tracking-[0.12em] text-[#141413]">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Size</th>
                    {activeGuide.columns.map((col) => (
                      <th key={col.key} className="py-3 px-4 font-semibold whitespace-nowrap">
                        {col.label} ({unit === 'inches' ? 'in' : 'cm'})
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8E5DF] text-[#141413]">
                  {activeGuide.rows.map((row) => {
                    const values = unit === 'inches' ? row.inches : row.cm;
                    return (
                      <tr key={row.size} className="hover:bg-[#FBFBF9]">
                        <td className="py-3 px-4 font-semibold">{row.size}</td>
                        {activeGuide.columns.map((col) => (
                          <td key={col.key} className="py-3 px-4 tabular-nums">
                            {values?.[col.key] || '—'}
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Assistance CTA */}
        <div className="p-6 border border-[#E8E5DF] bg-[#F4F1EA] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-serif text-lg text-[#141413] flex items-center gap-2">
              <MessageCircle className="h-4 w-4 text-[#9E8975]" />
              <span>Need Sizing Guidance?</span>
            </h2>
            <p className="text-xs text-[#706E6B]">
              Reach our team via Contact if you are between sizes and need measurement advice.
            </p>
          </div>
          <Link href="/contact" className="w-full sm:w-auto shrink-0">
            <Button variant="primary" size="md" mobileFullWidth>
              Contact Support
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
