import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Video, ShieldAlert } from 'lucide-react';
import { Button } from '@/components/shared';
import { CmsPageRenderer } from '@/features/cms';

export const metadata: Metadata = {
  title: 'Return & Exchange Policy | Elavin Fashion Hub',
  description:
    'Read Elavin Fashion Hub return and exchange policy, including the mandatory continuous unboxing video proof requirement.',
};

export default function ReturnsPolicyPage() {
  return (
    <CmsPageRenderer slug="returns" breadcrumbLabel="Returns & Exchanges">
      {/* Mandatory Unboxing Video Proof Callout */}
      <div className="mb-8 p-5 sm:p-6 border border-[#141413] bg-[#F4F1EA] space-y-3">
        <div className="flex items-start gap-3">
          <Video className="h-5 w-5 text-[#141413] shrink-0 mt-0.5" />
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] font-semibold tracking-[0.18em] uppercase bg-[#141413] text-white px-2 py-0.5">
                Mandatory Requirement
              </span>
              <h2 className="font-serif text-lg sm:text-xl text-[#141413]">
                Continuous Unboxing Video Proof Required
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-[#141413] leading-relaxed">
              Customers must record a continuous, unedited unboxing video while opening the delivered package, clearly showing the sealed parcel and the product received. Return and exchange requests without valid unboxing video proof are not eligible for acceptance.
            </p>
          </div>
        </div>
        <div className="flex items-start gap-2 text-[11px] text-[#55534E] pt-1 border-t border-[#E8E5DF]">
          <ShieldAlert className="h-3.5 w-3.5 shrink-0 mt-0.5 text-[#9E8975]" />
          <span>
            All submitted requests undergo Admin review of the unboxing video, product receipt, and quality inspection before a refund or exchange is approved.
          </span>
        </div>
      </div>

      {/* Action Banner */}
      <div className="mb-8 p-5 border border-[#E8E5DF] bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h3 className="font-serif text-lg text-[#141413]">
            Submit a Return or Exchange Request
          </h3>
          <p className="text-xs text-[#706E6B]">
            Upload your unboxing video proof directly from your delivered order details.
          </p>
        </div>
        <Link href="/account/orders" className="w-full sm:w-auto shrink-0">
          <Button variant="primary" size="md" mobileFullWidth>
            Go to My Orders
          </Button>
        </Link>
      </div>
    </CmsPageRenderer>
  );
}
