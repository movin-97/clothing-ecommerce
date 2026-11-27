'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Breadcrumb, Button } from '@/components/shared';
import { Ruler, Sparkles, MessageCircle } from 'lucide-react';

interface SizeRow {
  size: string;
  uk: string;
  us: string;
  it: string;
  bustIn: string;
  bustCm: string;
  waistIn: string;
  waistCm: string;
  hipIn: string;
  hipCm: string;
}

const SIZE_CHART: SizeRow[] = [
  { size: 'XS', uk: 'UK 6', us: 'US 2', it: 'IT 38', bustIn: '32', bustCm: '81', waistIn: '25', waistCm: '63.5', hipIn: '35', hipCm: '89' },
  { size: 'S', uk: 'UK 8', us: 'US 4', it: 'IT 40', bustIn: '34', bustCm: '86', waistIn: '27', waistCm: '68.5', hipIn: '37', hipCm: '94' },
  { size: 'M', uk: 'UK 10', us: 'US 6', it: 'IT 42', bustIn: '36', bustCm: '91', waistIn: '29', waistCm: '73.5', hipIn: '39', hipCm: '99' },
  { size: 'L', uk: 'UK 12', us: 'US 8', it: 'IT 44', bustIn: '38', bustCm: '96.5', waistIn: '31', waistCm: '79', hipIn: '41', hipCm: '104' },
  { size: 'XL', uk: 'UK 14', us: 'US 10', it: 'IT 46', bustIn: '40.5', bustCm: '103', waistIn: '33.5', waistCm: '85', hipIn: '43.5', hipCm: '110.5' },
  { size: 'XXL', uk: 'UK 16', us: 'US 12', it: 'IT 48', bustIn: '43', bustCm: '109', waistIn: '36', waistCm: '91.5', hipIn: '46', hipCm: '117' },
];

export default function SizeGuidePage() {
  const [unit, setUnit] = useState<'inches' | 'cm'>('inches');

  return (
    <div className="min-h-screen bg-[#FBFBF9] py-8 sm:py-12">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        <Breadcrumb
          items={[
            { label: 'Home', href: '/' },
            { label: 'Size & Silhouette Guide' },
          ]}
          className="mb-8"
        />

        <header className="mb-10 border-b border-[#E8E5DF] pb-8">
          <div className="flex items-center gap-2 text-[#9E8975] text-[10px] font-medium tracking-[0.22em] uppercase">
            <Ruler className="h-3.5 w-3.5" />
            <span>Precision Fit Architecture</span>
          </div>
          <h1 className="mt-2 font-serif text-3xl sm:text-4xl lg:text-5xl font-normal tracking-tight text-[#141413]">
            Women’s Sizing & Measurement Guide
          </h1>
          <p className="mt-3 text-xs sm:text-sm text-[#706E6B] font-light leading-relaxed">
            Elavin Fashion Hub garments are cut to standard European and Indian couture silhouettes. Use our detailed measurement matrix to determine your exact proportion.
          </p>
        </header>

        {/* Unit Selector Toggle */}
        <div className="flex items-center justify-between mb-6">
          <h2 className="font-serif text-lg sm:text-xl text-[#141413]">Body Dimensions Matrix</h2>
          <div className="flex items-center border border-[#E8E5DF] bg-white p-0.5 rounded-xs">
            <button
              type="button"
              onClick={() => setUnit('inches')}
              className={`px-3 py-1 text-xs font-medium uppercase tracking-wider transition-colors ${
                unit === 'inches' ? 'bg-[#141413] text-white' : 'text-[#706E6B] hover:text-[#141413]'
              }`}
            >
              Inches (&quot;)
            </button>
            <button
              type="button"
              onClick={() => setUnit('cm')}
              className={`px-3 py-1 text-xs font-medium uppercase tracking-wider transition-colors ${
                unit === 'cm' ? 'bg-[#141413] text-white' : 'text-[#706E6B] hover:text-[#141413]'
              }`}
            >
              Centimeters (cm)
            </button>
          </div>
        </div>

        {/* Responsive Table */}
        <div className="overflow-x-auto border border-[#E8E5DF] bg-white mb-12 shadow-2xs">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[#F4F1EA] text-[#141413] font-medium border-b border-[#E8E5DF]">
                <th className="py-3 px-4">Size</th>
                <th className="py-3 px-4">UK</th>
                <th className="py-3 px-4">US</th>
                <th className="py-3 px-4">IT / EU</th>
                <th className="py-3 px-4">Bust ({unit === 'inches' ? 'in' : 'cm'})</th>
                <th className="py-3 px-4">Waist ({unit === 'inches' ? 'in' : 'cm'})</th>
                <th className="py-3 px-4">Hip ({unit === 'inches' ? 'in' : 'cm'})</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8E5DF] text-[#706E6B]">
              {SIZE_CHART.map((item) => (
                <tr key={item.size} className="hover:bg-[#FAF8F5] transition-colors">
                  <td className="py-3 px-4 font-semibold text-[#141413]">{item.size}</td>
                  <td className="py-3 px-4">{item.uk}</td>
                  <td className="py-3 px-4">{item.us}</td>
                  <td className="py-3 px-4">{item.it}</td>
                  <td className="py-3 px-4 font-medium text-[#141413]">{unit === 'inches' ? item.bustIn : item.bustCm}</td>
                  <td className="py-3 px-4 font-medium text-[#141413]">{unit === 'inches' ? item.waistIn : item.waistCm}</td>
                  <td className="py-3 px-4 font-medium text-[#141413]">{unit === 'inches' ? item.hipIn : item.hipCm}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* How to Measure Section */}
        <section className="space-y-6 border-t border-[#E8E5DF] pt-10 mb-12">
          <h2 className="font-serif text-xl sm:text-2xl font-normal text-[#141413]">
            How to Measure Your Proportions
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-xs text-[#706E6B] font-light leading-relaxed">
            <div className="p-5 border border-[#E8E5DF] bg-white space-y-2">
              <h3 className="font-serif text-sm font-semibold text-[#141413]">1. The Bust</h3>
              <p>Place the tape measure under your arms and measure around the fullest circumference of your bust line, keeping the tape horizontal and relaxed.</p>
            </div>
            <div className="p-5 border border-[#E8E5DF] bg-white space-y-2">
              <h3 className="font-serif text-sm font-semibold text-[#141413]">2. The Natural Waist</h3>
              <p>Measure across the narrowest indentation of your torso, typically 1 to 2 inches above your navel. Maintain a natural, comfortable posture.</p>
            </div>
            <div className="p-5 border border-[#E8E5DF] bg-white space-y-2">
              <h3 className="font-serif text-sm font-semibold text-[#141413]">3. The Full Hip</h3>
              <p>Stand with your feet together and measure around the fullest projection of your hips and seat, approximately 8 inches below your natural waist.</p>
            </div>
          </div>
        </section>

        {/* Bespoke Concierge Callout */}
        <div className="p-6 border border-[#E8E5DF] bg-[#F4F1EA] flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="space-y-1 text-center sm:text-left">
            <div className="flex items-center gap-1.5 text-[#9E8975] text-[10px] uppercase font-semibold tracking-wider justify-center sm:justify-start">
              <Sparkles className="h-3 w-3" />
              <span>Bespoke Fit Service</span>
            </div>
            <h3 className="font-serif text-lg text-[#141413]">Between Sizes or Need Made-to-Measure?</h3>
            <p className="text-xs text-[#706E6B] font-light">
              Our master patternmakers provide custom proportion adjustments for bridal and couture pieces.
            </p>
          </div>
          <Link href="/contact">
            <Button variant="outline" size="sm" className="whitespace-nowrap">
              <MessageCircle className="h-3.5 w-3.5 mr-1.5" />
              Consult Concierge
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
