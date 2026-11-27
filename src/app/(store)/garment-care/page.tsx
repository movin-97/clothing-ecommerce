import React from 'react';
import type { Metadata } from 'next';
import { Breadcrumb } from '@/components/shared';
import { Sparkles, Sun, Droplets, Wind, Shield } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Garment Care & Fabric Preservation | Elavin Fashion Hub',
  description:
    'Artisan care instructions for mulberry silks, handloom Chanderi, Belgian linens, and intricate hand-embroidery to ensure lifetime garment longevity.',
};

export default function GarmentCarePage() {
  return (
    <div className="min-h-screen bg-[#FBFBF9] py-8 sm:py-12">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        <Breadcrumb
          items={[
            { label: 'Home', href: '/' },
            { label: 'Garment Care & Longevity' },
          ]}
          className="mb-8"
        />

        <header className="mb-12 border-b border-[#E8E5DF] pb-8">
          <span className="text-[10px] font-medium tracking-[0.22em] uppercase text-[#9E8975]">
            Artisan Preservation
          </span>
          <h1 className="mt-2 font-serif text-3xl sm:text-4xl lg:text-5xl font-normal tracking-tight text-[#141413]">
            Garment Care & Fabric Manual
          </h1>
          <p className="mt-3 text-xs sm:text-sm text-[#706E6B] font-light leading-relaxed">
            Elavin Fashion Hub silhouettes are crafted from pure natural yarns, organic dyes, and handwoven silks. Treating each piece with ritual care preserves its drape and luster for decades.
          </p>
        </header>

        {/* Fabric Care Grid */}
        <div className="space-y-8 mb-12">
          {/* Silk */}
          <div className="p-6 border border-[#E8E5DF] bg-white space-y-4">
            <div className="flex items-center justify-between border-b border-[#E8E5DF] pb-3">
              <h2 className="font-serif text-xl text-[#141413]">1. Mulberry Silk, Silk Crepe & Georgette</h2>
              <span className="text-[10px] font-mono uppercase tracking-wider text-[#9E8975] bg-[#F4F1EA] px-2 py-0.5 rounded-xs">
                Professional Dry Clean Only
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[#706E6B] font-light leading-relaxed">
              Pure silk fibers are naturally delicate when wet. Water spotting can alter the natural sheen of heavy crepe de chine and silk satin.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 text-xs text-[#706E6B]">
              <div className="p-3 bg-[#FAF8F5] border border-[#E8E5DF]/60 space-y-1">
                <span className="font-medium text-[#141413] block">Cleaning:</span>
                <span>Entrust solely to certified specialist dry cleaners experienced in luxury silks.</span>
              </div>
              <div className="p-3 bg-[#FAF8F5] border border-[#E8E5DF]/60 space-y-1">
                <span className="font-medium text-[#141413] block">Pressing:</span>
                <span>Steam gently from 6 inches away or iron on reverse using low heat with a damp press cloth.</span>
              </div>
              <div className="p-3 bg-[#FAF8F5] border border-[#E8E5DF]/60 space-y-1">
                <span className="font-medium text-[#141413] block">Storage:</span>
                <span>Hang on padded velvet hangers to preserve neckline structure; avoid wire hangers.</span>
              </div>
            </div>
          </div>

          {/* Handloom Chanderi & Organza */}
          <div className="p-6 border border-[#E8E5DF] bg-white space-y-4">
            <div className="flex items-center justify-between border-b border-[#E8E5DF] pb-3">
              <h2 className="font-serif text-xl text-[#141413]">2. Handwoven Chanderi, Tissue & Silk Organza</h2>
              <span className="text-[10px] font-mono uppercase tracking-wider text-[#9E8975] bg-[#F4F1EA] px-2 py-0.5 rounded-xs">
                Heritage Textile Protocol
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[#706E6B] font-light leading-relaxed">
              Chanderi weaves interlace pure silk warp with fine unbleached cotton weft. Its signature translucent stiffness requires gentle care to prevent permanent crease fractures.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 text-xs text-[#706E6B]">
              <div className="p-3 bg-[#FAF8F5] border border-[#E8E5DF]/60 space-y-1">
                <span className="font-medium text-[#141413] block">Folding:</span>
                <span>Wrap inside unbleached pure cotton muslin cloths. Periodically refold along opposite crease lines.</span>
              </div>
              <div className="p-3 bg-[#FAF8F5] border border-[#E8E5DF]/60 space-y-1">
                <span className="font-medium text-[#141413] block">Metallic Zari:</span>
                <span>Never apply perfumes, deodorants, or hairsprays directly onto gold and silver threads to prevent oxidation.</span>
              </div>
              <div className="p-3 bg-[#FAF8F5] border border-[#E8E5DF]/60 space-y-1">
                <span className="font-medium text-[#141413] block">Sunlight:</span>
                <span>Store away from direct UV sunlight to protect delicate vegetal and pastel dye shades from fading.</span>
              </div>
            </div>
          </div>

          {/* Linen & Wool */}
          <div className="p-6 border border-[#E8E5DF] bg-white space-y-4">
            <div className="flex items-center justify-between border-b border-[#E8E5DF] pb-3">
              <h2 className="font-serif text-xl text-[#141413]">3. Pure European Linen & Tailored Wools</h2>
              <span className="text-[10px] font-mono uppercase tracking-wider text-[#9E8975] bg-[#F4F1EA] px-2 py-0.5 rounded-xs">
                Gentle Cycle or Dry Clean
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[#706E6B] font-light leading-relaxed">
              Natural linen softens luxuriously with each wear. To maintain crisp tailored shirt collars and trouser pleats, gentle handling is essential.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 text-xs text-[#706E6B]">
              <div className="p-3 bg-[#FAF8F5] border border-[#E8E5DF]/60 space-y-1">
                <span className="font-medium text-[#141413] block">Washing:</span>
                <span>Hand wash in cold water with pH-neutral detergent or delicate machine cycle inside a protective wash bag.</span>
              </div>
              <div className="p-3 bg-[#FAF8F5] border border-[#E8E5DF]/60 space-y-1">
                <span className="font-medium text-[#141413] block">Drying:</span>
                <span>Dry flat in shaded ambient breeze. Never tumble dry or wring aggressively.</span>
              </div>
              <div className="p-3 bg-[#FAF8F5] border border-[#E8E5DF]/60 space-y-1">
                <span className="font-medium text-[#141413] block">Ironing:</span>
                <span>Iron while slightly damp on high heat settings to effortlessly smooth characteristic linen slubs.</span>
              </div>
            </div>
          </div>
        </div>

        {/* Golden Rules of Luxury Preservation */}
        <div className="p-6 bg-[#F4F1EA] border border-[#E8E5DF] space-y-3">
          <div className="flex items-center gap-2 text-[#9E8975]">
            <Sparkles className="h-4 w-4" />
            <h3 className="font-serif text-base text-[#141413] font-medium">The Three Golden Rules of Elavin Garment Care</h3>
          </div>
          <ul className="list-disc pl-5 space-y-1.5 text-xs text-[#706E6B] font-light leading-relaxed">
            <li><strong className="text-[#141413]">Never Use Plastic Bags for Long-Term Storage:</strong> Plastic traps atmospheric humidity and releases acidic gases. Always use breathable cotton dust covers provided with your Elavin Fashion Hub order.</li>
            <li><strong className="text-[#141413]">Natural Cedar over Mothballs:</strong> Protect natural wools and silks using natural aromatic red cedar blocks rather than chemical naphthalene balls.</li>
            <li><strong className="text-[#141413]">Prompt Stain Consultation:</strong> Never rub a liquid spill on silk with a damp cloth as this creates friction abrasions. Dab gently with a dry cotton cloth and bring to a specialist dry cleaner within 48 hours.</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
