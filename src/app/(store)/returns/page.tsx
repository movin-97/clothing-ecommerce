import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Breadcrumb, Button } from '@/components/shared';
import { RefreshCw, CheckCircle2, AlertCircle, ShieldAlert } from 'lucide-react';

export const metadata: Metadata = {
  title: '7-Day Return & Exchange Policy | Elavin Fashion Hub',
  description:
    'Our transparent 7-day return, exchange, and refund policy for luxury apparel at Elavin Fashion Hub. Reverse pickup and complimentary size exchanges.',
};

export default function ReturnsPolicyPage() {
  return (
    <div className="min-h-screen bg-[#FBFBF9] py-8 sm:py-12">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        <Breadcrumb
          items={[
            { label: 'Home', href: '/' },
            { label: 'Returns & Exchanges' },
          ]}
          className="mb-8"
        />

        <header className="mb-12 border-b border-[#E8E5DF] pb-8">
          <span className="text-[10px] font-medium tracking-[0.22em] uppercase text-[#9E8975]">
            Client Assurance
          </span>
          <h1 className="mt-2 font-serif text-3xl sm:text-4xl lg:text-5xl font-normal tracking-tight text-[#141413]">
            7-Day Return & Exchange Policy
          </h1>
          <p className="mt-3 text-xs sm:text-sm text-[#706E6B] font-light leading-relaxed">
            Hassle-free reverse collection &middot; Complimentary size exchanges &middot; Direct refunds to original payment method.
          </p>
        </header>

        {/* Quick Action Banner */}
        <div className="mb-12 p-6 border border-[#E8E5DF] bg-[#F4F1EA] flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="space-y-1 text-center sm:text-left">
            <h3 className="font-serif text-lg text-[#141413]">Need to Exchange or Return a Piece?</h3>
            <p className="text-xs text-[#706E6B] font-light">
              Initiate an automated reverse collection directly from your client account portal.
            </p>
          </div>
          <Link href="/account/orders">
            <Button variant="primary" size="md">
              Initiate Return in Orders
            </Button>
          </Link>
        </div>

        <div className="space-y-10 text-xs sm:text-sm leading-relaxed text-[#141413] font-light">
          <section className="space-y-3">
            <h2 className="font-serif text-xl sm:text-2xl font-normal text-[#141413]">
              1. The 7-Day Eligibility Window
            </h2>
            <p className="text-[#706E6B]">
              You may initiate a return or exchange request within <strong className="text-[#141413] font-medium">7 calendar days</strong> from the moment the courier successfully records parcel delivery.
            </p>
            <div className="p-4 bg-white border border-[#E8E5DF] space-y-2 mt-2">
              <div className="flex items-center gap-2 text-[#059669] text-xs font-medium">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>Returnable Criteria:</span>
              </div>
              <ul className="list-disc pl-6 space-y-1 text-xs text-[#706E6B]">
                <li>Garment is completely unworn, unwashed, unaltered, and free of perfumes or marks.</li>
                <li>All original fabric composition tags, branded barcode swing tickets, and security ribbons remain fully intact.</li>
                <li>Returned in the original Elavin dust bag and protective gift box.</li>
              </ul>
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="font-serif text-xl sm:text-2xl font-normal text-[#141413]">
              2. Complimentary Size & Silhouette Exchanges
            </h2>
            <p className="text-[#706E6B]">
              To guarantee your perfect silhouette, Elavin Fashion Hub provides one complimentary size exchange per garment. If the replacement size is available in inventory, it will be dispatched immediately once the return pickup scan is recorded.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="font-serif text-xl sm:text-2xl font-normal text-[#141413]">
              3. Doorstep Reverse Pickup
            </h2>
            <p className="text-[#706E6B]">
              Once your return request is logged, our logistics partner will collect the securely sealed parcel from your address within 24–48 business hours. You do not need to print courier labels; our pickup agent will arrive with an authorized airway bill.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="font-serif text-xl sm:text-2xl font-normal text-[#141413]">
              4. Quality Inspection & Refund Timelines
            </h2>
            <p className="text-[#706E6B]">
              Upon receipt at our central studio, our textile quality control team inspects the garment within 48 hours. Following approval:
            </p>
            <ul className="list-disc pl-5 space-y-1.5 text-[#706E6B]">
              <li><strong className="text-[#141413] font-medium">Original Payment Method (Razorpay):</strong> Refund is initiated immediately and reflects in your bank/card account within 5–7 business days.</li>
              <li><strong className="text-[#141413] font-medium">Elavin Store Credit:</strong> Available instantly upon QC approval, valid for 12 months across all current and future collections.</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="font-serif text-xl sm:text-2xl font-normal text-[#141413]">
              5. Non-Returnable Articles
            </h2>
            <div className="p-4 bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-xs space-y-1">
              <div className="flex items-center gap-2 font-medium">
                <ShieldAlert className="h-4 w-4 shrink-0" />
                <span>Exclusions from Return Policy:</span>
              </div>
              <p className="font-light">
                For hygienic and artisan considerations, custom bespoke made-to-measure bridal orders, altered garments, and intimate inner slips cannot be accepted for refund unless a documented manufacturing defect is identified upon receipt.
              </p>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
