'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Breadcrumb, Button } from '@/components/shared';
import { ChevronDown, ChevronUp, HelpCircle, MessageCircle, ArrowRight } from 'lucide-react';

interface FAQItem {
  question: string;
  answer: string;
  category: string;
}

const FAQS: FAQItem[] = [
  {
    category: 'Orders & Payments',
    question: 'Which payment instruments are accepted on Elavin Fashion Hub?',
    answer: 'We accept all major domestic and international Visa, MasterCard, and American Express cards, UPI (Google Pay, PhonePe, Paytm), NetBanking across 50+ Indian banks, and approved EMI plans via our PCI-DSS Level 1 Razorpay gateway. We do not provide Cash on Delivery (COD) for bespoke luxury capsules.',
  },
  {
    category: 'Orders & Payments',
    question: 'How is GST calculated on apparel?',
    answer: 'In strict compliance with Indian CGST/SGST regulations, apparel items priced up to ₹1,000 carry 5% GST, while garments priced above ₹1,000 carry 12% GST. Listed prices include applicable taxes, and a detailed tax invoice with our GSTIN is delivered with your order receipt.',
  },
  {
    category: 'Shipping & Delivery',
    question: 'What are the delivery lead times across India?',
    answer: 'Ready-to-wear pieces ship within 24–48 business hours. Express air transit delivers to metropolitan cities (Delhi NCR, Mumbai, Bengaluru, Hyderabad, Chennai, Kolkata) within 2–4 days, and regional hubs within 4–7 days. Bespoke couture pieces require 10–14 days of dedicated handcrafting.',
  },
  {
    category: 'Shipping & Delivery',
    question: 'Are shipments insured against transit loss or damage?',
    answer: 'Yes, 100% of Elavin Fashion Hub parcels are fully insured throughout transit. Every box is secured with tamper-evident seals and handed over exclusively with a direct recipient OTP or physical signature.',
  },
  {
    category: 'Sizing & Customization',
    question: 'Can I request bespoke silhouette or length alterations?',
    answer: 'Yes. For our bridal and couture capsules, our master patternmakers offer complimentary hem length adjustments and customized bodice measurements. Simply contact our concierge before placing your order or select "Bespoke Fitting" in the concierge contact portal.',
  },
  {
    category: 'Size Exchanges & Cancellations',
    question: 'What is your return and size exchange policy?',
    answer: 'Elavin Fashion Hub does not accept normal product returns or return-for-refund requests. We offer size exchange only for eligible delivered orders (same product and color, subject to stock availability, unboxing video proof, and Admin approval). Orders cannot be cancelled once dispatched.',
  },
  {
    category: 'Size Exchanges & Cancellations',
    question: 'Can I cancel my order after it is shipped?',
    answer: 'No. Orders may only be cancelled prior to courier dispatch. Once an order is marked Shipped, Out for Delivery, or Delivered, cancellation is prohibited.',
  },
];

export default function FAQPage() {
  const [openIndices, setOpenIndices] = useState<Record<number, boolean>>({ 0: true, 2: true });

  const toggleIndex = (index: number) => {
    setOpenIndices((prev) => ({
      ...prev,
      [index]: !prev[index],
    }));
  };

  return (
    <div className="min-h-screen bg-[#FBFBF9] py-8 sm:py-12">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        <Breadcrumb
          items={[
            { label: 'Home', href: '/' },
            { label: 'Frequently Asked Questions' },
          ]}
          className="mb-8"
        />

        <header className="mb-12 border-b border-[#E8E5DF] pb-8">
          <div className="flex items-center gap-2 text-[#9E8975] text-[10px] font-medium tracking-[0.22em] uppercase">
            <HelpCircle className="h-3.5 w-3.5" />
            <span>Client Knowledge Base</span>
          </div>
          <h1 className="mt-2 font-serif text-3xl sm:text-4xl lg:text-5xl font-normal tracking-tight text-[#141413]">
            Frequently Asked Questions
          </h1>
          <p className="mt-3 text-xs sm:text-sm text-[#706E6B] font-light leading-relaxed">
            Essential guidelines regarding our artisan sourcing, bespoke sizing, insured transit, and size exchanges / defect returns.
          </p>
        </header>

        {/* Accordion FAQ List */}
        <div className="space-y-4 mb-16">
          {FAQS.map((faq, index) => {
            const isOpen = openIndices[index];
            return (
              <div
                key={faq.question}
                className="border border-[#E8E5DF] bg-white transition-colors"
              >
                <button
                  type="button"
                  onClick={() => toggleIndex(index)}
                  className="w-full p-5 text-left flex items-center justify-between gap-4 focus:outline-hidden"
                  aria-expanded={isOpen}
                >
                  <div className="space-y-1">
                    <span className="text-[9px] uppercase tracking-[0.16em] text-[#9E8975] font-semibold block">
                      {faq.category}
                    </span>
                    <h2 className="font-serif text-base sm:text-lg text-[#141413] font-normal">
                      {faq.question}
                    </h2>
                  </div>
                  <span className="p-1 text-[#706E6B] shrink-0">
                    {isOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  </span>
                </button>

                {isOpen && (
                  <div className="px-5 pb-5 pt-1 border-t border-[#E8E5DF]/60 text-xs sm:text-sm text-[#706E6B] font-light leading-relaxed">
                    {faq.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Concierge Assistance Card */}
        <div className="p-6 sm:p-8 bg-[#F4F1EA] border border-[#E8E5DF] flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="space-y-1 text-center sm:text-left">
            <h3 className="font-serif text-lg text-[#141413]">Did not find your question answered?</h3>
            <p className="text-xs text-[#706E6B] font-light">
              Our personal client concierge is available via live phone, email, and WhatsApp.
            </p>
          </div>
          <Link href="/contact">
            <Button variant="primary" size="md" className="whitespace-nowrap">
              <MessageCircle className="h-3.5 w-3.5 mr-1.5" />
              <span>Contact Concierge</span>
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
