import React from 'react';
import type { Metadata } from 'next';
import { Breadcrumb } from '@/components/shared';

export const metadata: Metadata = {
  title: 'Terms & Conditions of Sale | Elavin Fashion Hub',
  description:
    'Legal terms, intellectual property protections, order fulfillment guidelines, and client agreements for purchasing from Elavin Fashion Hub.',
};

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-[#FBFBF9] py-8 sm:py-12">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        <Breadcrumb
          items={[
            { label: 'Home', href: '/' },
            { label: 'Terms & Conditions' },
          ]}
          className="mb-8"
        />

        <header className="mb-12 border-b border-[#E8E5DF] pb-8">
          <span className="text-[10px] font-medium tracking-[0.22em] uppercase text-[#9E8975]">
            Contractual Terms
          </span>
          <h1 className="mt-2 font-serif text-3xl sm:text-4xl lg:text-5xl font-normal tracking-tight text-[#141413]">
            Terms & Conditions of Sale
          </h1>
          <p className="mt-3 text-xs sm:text-sm text-[#706E6B] font-light leading-relaxed">
            Effective Date: November 2026 &middot; Governing Digital Orders on elavinfashionhub.com
          </p>
        </header>

        <div className="space-y-10 text-xs sm:text-sm leading-relaxed text-[#141413] font-light">
          <section className="space-y-3">
            <h2 className="font-serif text-xl sm:text-2xl font-normal text-[#141413]">
              1. Acceptance of Terms
            </h2>
            <p className="text-[#706E6B]">
              By accessing, browsing, or executing a transaction on the Elavin Fashion Hub store, you explicitly agree to be bound by these Terms and Conditions, our Privacy Policy, and our 7-Day Return Policy. If you do not consent to these stipulations, please refrain from transacting on this site.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="font-serif text-xl sm:text-2xl font-normal text-[#141413]">
              2. Intellectual Property & Artisan Attribution
            </h2>
            <p className="text-[#706E6B]">
              All textile designs, garment silhouettes, editorial lookbook photography, styling sequences, brand marks, and digital assets published on this website are the proprietary intellectual property of Elavin Fashion Hub. Unauthorized reproduction, digital scraping, commercial replication, or distribution is strictly prohibited and subject to legal recourse under the Indian Copyright Act, 1957.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="font-serif text-xl sm:text-2xl font-normal text-[#141413]">
              3. Pricing, Invoicing & GST Fashion Compliance
            </h2>
            <p className="text-[#706E6B]">
              All listed prices are denominated in Indian National Rupees (INR, ₹). In strict accordance with the Central Goods and Services Tax (CGST) Act, 2017:
            </p>
            <ul className="list-disc pl-5 space-y-1.5 text-[#706E6B]">
              <li>Apparel items with a sale price up to ₹1,000 attract 5% GST.</li>
              <li>Apparel items with a sale price exceeding ₹1,000 attract 12% GST.</li>
            </ul>
            <p className="text-[#706E6B]">
              A tax-compliant invoice bearing our GSTIN and state tax breakdowns is generated and dispatched with every completed order.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="font-serif text-xl sm:text-2xl font-normal text-[#141413]">
              4. Order Confirmation & Stock Allocation
            </h2>
            <p className="text-[#706E6B]">
              Upon successful payment authorization via Razorpay, you will receive an immediate electronic order receipt with a unique Order Identifier. Stock is atomically reserved upon payment. In the rare circumstance of a stock anomaly during high-volume capsule releases, our concierge will issue an immediate 100% refund to the original payment source.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="font-serif text-xl sm:text-2xl font-normal text-[#141413]">
              5. Governing Law & Dispute Resolution
            </h2>
            <p className="text-[#706E6B]">
              These terms are construed in accordance with the laws of the Republic of India. Any claims, disagreements, or legal proceedings arising out of transactions with Elavin Fashion Hub shall fall under the exclusive jurisdiction of the competent courts in New Delhi, India.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
