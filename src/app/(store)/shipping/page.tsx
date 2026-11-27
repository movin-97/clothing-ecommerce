import React from 'react';
import type { Metadata } from 'next';
import { Breadcrumb } from '@/components/shared';
import { Truck, ShieldCheck, Clock, MapPin } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Shipping & Delivery Policy | Insured Boutique Transit | Elavin Fashion Hub',
  description:
    'Information regarding insured transit, dispatch timelines, metropolitan delivery schedules, and boutique packaging for Elavin Fashion Hub orders across India.',
};

export default function ShippingPolicyPage() {
  return (
    <div className="min-h-screen bg-[#FBFBF9] py-8 sm:py-12">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        <Breadcrumb
          items={[
            { label: 'Home', href: '/' },
            { label: 'Shipping & Delivery' },
          ]}
          className="mb-8"
        />

        <header className="mb-12 border-b border-[#E8E5DF] pb-8">
          <span className="text-[10px] font-medium tracking-[0.22em] uppercase text-[#9E8975]">
            Boutique Logistics
          </span>
          <h1 className="mt-2 font-serif text-3xl sm:text-4xl lg:text-5xl font-normal tracking-tight text-[#141413]">
            Shipping & Dispatch Policy
          </h1>
          <p className="mt-3 text-xs sm:text-sm text-[#706E6B] font-light leading-relaxed">
            White-glove insured delivery across India &middot; Standard complimentary transit on orders exceeding ₹5,000.
          </p>
        </header>

        {/* Feature Highlights Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-12">
          <div className="p-5 border border-[#E8E5DF] bg-white space-y-2">
            <div className="flex items-center gap-2 text-[#9E8975]">
              <Truck className="h-4 w-4" />
              <span className="text-xs font-semibold uppercase tracking-wider text-[#141413]">Insured Air Freight</span>
            </div>
            <p className="text-xs text-[#706E6B] font-light leading-relaxed">
              Dispatched exclusively via specialized express air couriers with 100% loss and transit damage coverage.
            </p>
          </div>

          <div className="p-5 border border-[#E8E5DF] bg-white space-y-2">
            <div className="flex items-center gap-2 text-[#9E8975]">
              <Clock className="h-4 w-4" />
              <span className="text-xs font-semibold uppercase tracking-wider text-[#141413]">2–4 Days Metro Transit</span>
            </div>
            <p className="text-xs text-[#706E6B] font-light leading-relaxed">
              Express delivery to Delhi NCR, Mumbai, Bengaluru, Hyderabad, Chennai, and Kolkata.
            </p>
          </div>

          <div className="p-5 border border-[#E8E5DF] bg-white space-y-2">
            <div className="flex items-center gap-2 text-[#9E8975]">
              <ShieldCheck className="h-4 w-4" />
              <span className="text-xs font-semibold uppercase tracking-wider text-[#141413]">Tamper-Evident Seal</span>
            </div>
            <p className="text-xs text-[#706E6B] font-light leading-relaxed">
              Delivered in custom rigid gift boxes, linen garment dust covers, and unbroken security seals.
            </p>
          </div>

          <div className="p-5 border border-[#E8E5DF] bg-white space-y-2">
            <div className="flex items-center gap-2 text-[#9E8975]">
              <MapPin className="h-4 w-4" />
              <span className="text-xs font-semibold uppercase tracking-wider text-[#141413]">Real-Time AWB Tracking</span>
            </div>
            <p className="text-xs text-[#706E6B] font-light leading-relaxed">
              Continuous SMS and email dispatch updates containing live Air Waybill tracking coordinates.
            </p>
          </div>
        </div>

        <div className="space-y-10 text-xs sm:text-sm leading-relaxed text-[#141413] font-light">
          <section className="space-y-3">
            <h2 className="font-serif text-xl sm:text-2xl font-normal text-[#141413]">
              1. Delivery Timelines & Lead Times
            </h2>
            <div className="overflow-x-auto border border-[#E8E5DF]">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-[#F4F1EA] text-[#141413] font-medium border-b border-[#E8E5DF]">
                    <th className="py-2.5 px-4">Garment Type</th>
                    <th className="py-2.5 px-4">Dispatch Readiness</th>
                    <th className="py-2.5 px-4">Estimated Transit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8E5DF] text-[#706E6B]">
                  <tr>
                    <td className="py-2.5 px-4 font-medium text-[#141413]">Ready-to-Wear (Dresses, Tops, Trousers)</td>
                    <td className="py-2.5 px-4">Within 24–48 Business Hours</td>
                    <td className="py-2.5 px-4">2–4 Days (Metro) / 4–7 Days (Regional)</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 font-medium text-[#141413]">Artisan Handloom & Kurta Sets</td>
                    <td className="py-2.5 px-4">3–5 Business Days (Final Pressing)</td>
                    <td className="py-2.5 px-4">3–5 Days (Metro) / 5–8 Days (Regional)</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 font-medium text-[#141413]">Bespoke Made-to-Order Gowns</td>
                    <td className="py-2.5 px-4">10–14 Business Days (Crafting)</td>
                    <td className="py-2.5 px-4">Express Priority (2 Days)</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="font-serif text-xl sm:text-2xl font-normal text-[#141413]">
              2. Shipping Charges & Rates
            </h2>
            <p className="text-[#706E6B]">
              Standard domestic delivery is complimentary for all orders totaling ₹5,000 or above. For orders under ₹5,000, a flat shipping and handling charge of ₹250 is applied at checkout to cover premium insured transit.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="font-serif text-xl sm:text-2xl font-normal text-[#141413]">
              3. Unsuccessful Delivery & Secure Handover
            </h2>
            <p className="text-[#706E6B]">
              Our logistics carriers will make up to three attempts to complete delivery. Because every Elavin Fashion Hub parcel contains luxury garments, an OTP or direct recipient signature is required upon handover. Parcels will not be left unattended at doorsteps.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
