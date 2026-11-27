import React from 'react';
import type { Metadata } from 'next';
import { Breadcrumb } from '@/components/shared';

export const metadata: Metadata = {
  title: 'Privacy Policy | Client Data & Confidentiality | Elavin Fashion Hub',
  description:
    'Our commitment to privacy, data confidentiality, and secure luxury shopping at Elavin Fashion Hub. Compliant with the Digital Personal Data Protection Act (DPDPA).',
};

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen bg-[#FBFBF9] py-8 sm:py-12">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        <Breadcrumb
          items={[
            { label: 'Home', href: '/' },
            { label: 'Privacy & Client Data' },
          ]}
          className="mb-8"
        />

        {/* Editorial Header */}
        <header className="mb-12 border-b border-[#E8E5DF] pb-8">
          <span className="text-[10px] font-medium tracking-[0.22em] uppercase text-[#9E8975]">
            Governance & Discretion
          </span>
          <h1 className="mt-2 font-serif text-3xl sm:text-4xl lg:text-5xl font-normal tracking-tight text-[#141413]">
            Client Privacy Policy
          </h1>
          <p className="mt-3 text-xs sm:text-sm text-[#706E6B] font-light leading-relaxed">
            Effective Date: November 2026 &middot; Compliant with the Digital Personal Data Protection (DPDP) Act of India.
          </p>
        </header>

        {/* Content Sections */}
        <div className="space-y-10 text-xs sm:text-sm leading-relaxed text-[#141413] font-light">
          <section className="space-y-3">
            <h2 className="font-serif text-xl sm:text-2xl font-normal text-[#141413]">
              1. Our Philosophy of Client Discretion
            </h2>
            <p className="text-[#706E6B]">
              At Elavin Fashion Hub, we hold client trust as paramount. As an independent luxury fashion house, we collect only the information necessary to tailor, dispatch, and fulfill your couture and ready-to-wear orders with uncompromising precision. We never sell, lease, or monetize personal client records with third-party advertisers or commercial brokers.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="font-serif text-xl sm:text-2xl font-normal text-[#141413]">
              2. Information We Entrust
            </h2>
            <p className="text-[#706E6B]">
              When interacting with our digital boutique or consulting our bespoke concierge, we may collect:
            </p>
            <ul className="list-disc pl-5 space-y-1.5 text-[#706E6B]">
              <li><strong className="text-[#141413] font-medium">Contact Details:</strong> Full name, verified email address, and Indian telephone number for order status alerts.</li>
              <li><strong className="text-[#141413] font-medium">Delivery Coordinates:</strong> Accurate postal address, landmark, PIN code, and recipient telephone number for insured boutique dispatch.</li>
              <li><strong className="text-[#141413] font-medium">Measurement Specifications:</strong> Optional bespoke sizing preferences, silhouette alterations, or bridal measurements provided to our Elavin Fashion Hub team.</li>
              <li><strong className="text-[#141413] font-medium">Transaction Records:</strong> Encrypted payment order identifiers, GST billing credentials, and invoice histories.</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="font-serif text-xl sm:text-2xl font-normal text-[#141413]">
              3. Payment Security & Zero Card Retention
            </h2>
            <p className="text-[#706E6B]">
              All cardholder transactions on Elavin Fashion Hub are processed directly through Razorpay, a PCI-DSS Level 1 certified payment network. Elavin Fashion Hub does not intercept, log, or store credit card numbers, debit card details, CVVs, or NetBanking credentials on our application servers or Supabase databases.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="font-serif text-xl sm:text-2xl font-normal text-[#141413]">
              4. Service Providers & Fulfillment Partners
            </h2>
            <p className="text-[#706E6B]">
              We share shipping addresses solely with verified premium logistics partners (Blue Dart, Delhivery) exclusively to deliver your parcel and verify transit custody. Every partner operates under strict confidentiality non-disclosure agreements.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="font-serif text-xl sm:text-2xl font-normal text-[#141413]">
              5. Your Rights & Data Rectification
            </h2>
            <p className="text-[#706E6B]">
              Under applicable Indian privacy regulations, you retain the unreserved right to inspect, correct, export, or request the deletion of your account history and personal records. Inquiries may be addressed to our Data Concierge at <a href="mailto:concierge@elavinfashionhub.com" className="underline text-[#141413] hover:text-[#9E8975]">concierge@elavinfashionhub.com</a>.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
