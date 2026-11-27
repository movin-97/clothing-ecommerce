'use client';

import React, { useState, useEffect } from 'react';
import { Modal, Spinner } from '@/components/shared';
import {
  resolveProductSizeGuide,
  convertInchesToCmValue,
  type ProductSizeGuide,
} from '@/features/size-guides';

interface SizeGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
  productId: string;
  categorySlug?: string;
  productName?: string;
  initialGuide?: ProductSizeGuide | null;
}

export function SizeGuideModal({
  isOpen,
  onClose,
  productId,
  categorySlug,
  productName,
  initialGuide = null,
}: SizeGuideModalProps) {
  const [fetchedGuide, setFetchedGuide] = useState<ProductSizeGuide | null>(null);
  const [unit, setUnit] = useState<'inches' | 'cm'>('inches');
  const [isLoading, setIsLoading] = useState<boolean>(false);

  const guide =
    fetchedGuide &&
    (fetchedGuide.productId === productId ||
      (fetchedGuide.productId === null &&
        categorySlug &&
        fetchedGuide.categorySlug === categorySlug))
      ? fetchedGuide
      : initialGuide;

  useEffect(() => {
    if (!isOpen || !productId) return;
    let active = true;
    queueMicrotask(() => {
      if (active) setIsLoading(true);
    });

    resolveProductSizeGuide({ productId, categorySlug })
      .then((res) => {
        if (active) setFetchedGuide(res?.guide ?? null);
      })
      .catch(() => {
        if (active) setFetchedGuide(null);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isOpen, productId, categorySlug]);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={guide?.title || (productName ? `${productName} — Size Guide` : 'Size Guide')}
      size="lg"
    >
      <div className="space-y-4 pt-1">
        {isLoading ? (
          <div className="py-10 flex flex-col items-center justify-center gap-2.5 text-xs text-[#706E6B]">
            <Spinner size="md" />
            <span>Loading measurements...</span>
          </div>
        ) : !guide || guide.columns.length === 0 || guide.rows.length === 0 ? (
          <div className="p-6 border border-[#E8E5DF] bg-[#FBFBF9] text-center space-y-2">
            <p className="font-serif text-base text-[#141413]">
              Size Guide Unavailable
            </p>
            <p className="text-xs text-[#706E6B] font-light leading-relaxed max-w-md mx-auto">
              No measurement chart is currently published for this garment.
            </p>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8E5DF] pb-3">
              <span className="text-[11px] text-[#706E6B]">
                {unit === 'inches' ? 'Measurements in Inches (in)' : 'Measurements in Centimeters (1 in = 2.54 cm)'}
              </span>
              <div className="flex border border-[#E8E5DF] bg-white p-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setUnit('inches')}
                  className={`px-3 py-1 text-[11px] font-medium uppercase tracking-wider transition-colors cursor-pointer ${
                    unit === 'inches'
                      ? 'bg-[#141413] text-white'
                      : 'text-[#55534E] hover:text-[#141413]'
                  }`}
                >
                  Inches (in)
                </button>
                <button
                  type="button"
                  onClick={() => setUnit('cm')}
                  className={`px-3 py-1 text-[11px] font-medium uppercase tracking-wider transition-colors cursor-pointer ${
                    unit === 'cm'
                      ? 'bg-[#141413] text-white'
                      : 'text-[#55534E] hover:text-[#141413]'
                  }`}
                >
                  Centimeters (cm)
                </button>
              </div>
            </div>

            <div className="overflow-x-auto border border-[#E8E5DF] max-w-full">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-[#F4F1EA] border-b border-[#E8E5DF] text-[10.5px] uppercase tracking-[0.12em] text-[#141413]">
                  <tr>
                    {guide.columns.map((col) => (
                      <th key={col.key} className="py-2.5 px-3 font-semibold whitespace-nowrap">
                        {col.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8E5DF] text-[#141413]">
                  {guide.rows.map((row) => (
                    <tr key={row.id} className="hover:bg-[#FBFBF9] transition-colors">
                      {guide.columns.map((col, idx) => {
                        const rawVal = row.values[col.key] || '';
                        const displayVal =
                          unit === 'cm' && col.key.toLowerCase() !== 'size'
                            ? convertInchesToCmValue(rawVal)
                            : rawVal;
                        return (
                          <td
                            key={col.key}
                            className={`py-2.5 px-3 tabular-nums whitespace-nowrap ${
                              idx === 0 ? 'font-medium' : 'font-light'
                            }`}
                          >
                            {displayVal || '—'}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
