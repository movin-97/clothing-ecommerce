'use client';

import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Modal, Spinner } from '@/components/shared';
import {
  resolveProductSizeGuide,
  convertInchesToCmValue,
  type ProductSizeGuide,
} from '@/features/size-guides';
import { storefrontQueryKeys } from '../hooks/storefront-query-keys';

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
  const [unit, setUnit] = useState<'inches' | 'cm'>('inches');

  const hasUsableInitialGuide = Boolean(
    initialGuide?.isPublished &&
      initialGuide.columns.length > 0 &&
      initialGuide.rows.length > 0 &&
      (initialGuide.productId === productId ||
        (initialGuide.productId === null &&
          Boolean(categorySlug) &&
          initialGuide.categorySlug === categorySlug))
  );
  const guideQuery = useQuery({
    queryKey: storefrontQueryKeys.sizeGuide(productId, categorySlug),
    queryFn: () => resolveProductSizeGuide({ productId, categorySlug }),
    enabled: isOpen && Boolean(productId) && !hasUsableInitialGuide,
    staleTime: 5 * 60_000,
    gcTime: 30 * 60_000,
  });
  const fetchedGuide = guideQuery.data?.guide ?? null;
  const hasCompatibleFetchedGuide = Boolean(
    fetchedGuide?.isPublished &&
      fetchedGuide.columns.length > 0 &&
      fetchedGuide.rows.length > 0 &&
      (fetchedGuide.productId === productId ||
        (fetchedGuide.productId === null &&
          Boolean(categorySlug) &&
          fetchedGuide.categorySlug === categorySlug))
  );
  const guide = hasUsableInitialGuide
    ? initialGuide
    : hasCompatibleFetchedGuide
      ? fetchedGuide
      : null;

  const isGuideLoading = guideQuery.isPending && !hasUsableInitialGuide;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={guide?.title || (productName ? `${productName} — Size Guide` : 'Size Guide')}
      size="lg"
    >
      <div className="space-y-4 pt-1">
        {isGuideLoading ? (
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
