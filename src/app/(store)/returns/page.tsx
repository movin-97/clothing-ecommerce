import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Video, ShieldAlert } from 'lucide-react';
import { Button } from '@/components/shared';
import { CmsPageRenderer } from '@/features/cms';

export const metadata: Metadata = {
  title: 'Size Exchange & No-Return Policy | Elavin Fashion Hub',
  description:
    'Elavin Fashion Hub does not accept normal product returns. Size exchange only is offered for eligible delivered orders.',
};

export default function ReturnsPolicyPage() {
  return (
    <CmsPageRenderer slug="returns" breadcrumbLabel="Size Exchange Policy">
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
                Size Exchange Only &amp; Continuous Unboxing Video Proof
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-[#141413] leading-relaxed">
              Elavin Fashion Hub does not accept normal product returns or return-for-refund requests. We offer size exchange only for eligible delivered orders (same product and color). Customers must record a continuous, unedited unboxing video while opening the delivered package.
            </p>
          </div>
        </div>
        <div className="flex items-start gap-2 text-[11px] text-[#55534E] pt-1 border-t border-[#E8E5DF]">
          <ShieldAlert className="h-3.5 w-3.5 shrink-0 mt-0.5 text-[#9E8975]" />
          <span>
            All submitted size exchange requests undergo Admin review of the unboxing video, product condition inspection, and replacement size stock verification.
          </span>
        </div>
      </div>

      {/* Action Banner */}
      <div className="mb-8 p-5 border border-[#E8E5DF] bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h3 className="font-serif text-lg text-[#141413]">
            Submit a Size Exchange Request
          </h3>
          <p className="text-xs text-[#706E6B]">
            Select your delivered order and upload unboxing video proof directly from My Account → Orders.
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
