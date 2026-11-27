import React from 'react';
import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { Breadcrumb, Button } from '@/components/shared';
import { ArrowRight, Sparkles, Compass } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Autumn / Winter 2026 Campaign: Nocturnal Silks | Elavin Fashion Hub',
  description:
    'Experience the Autumn / Winter 2026 Campaign Lookbook: An intimate study in heavy silk crepe, handloom Chanderi tissue, and architectural winter silhouettes.',
};

const CAMPAIGN_SHOTS = [
  {
    id: 'shot-1',
    title: 'The Sculpted Mulberry Gown',
    fabric: 'Heavy 40mm Mulberry Silk Crepe',
    description: 'Cut with bias drape precision, this full-length evening silhouette hugs the collarbones before falling into an uninterrupted column of nocturnal black silk.',
    image: 'https://images.unsplash.com/photo-1595777457583-95e059d581b8?q=80&w=1200&auto=format&fit=crop',
    tag: 'Look 01',
    aspect: 'aspect-[3/4]',
  },
  {
    id: 'shot-2',
    title: 'The Chanderi Tissue Ensembles',
    fabric: 'Hand-Spun Silver Tissue & Raw Silk',
    description: 'A luminous dialogue between translucent Chanderi organza and bespoke hand-embroidery. Layered over structured trousers for modern festive evenings.',
    image: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?q=80&w=1200&auto=format&fit=crop',
    tag: 'Look 02',
    aspect: 'aspect-[3/4]',
  },
  {
    id: 'shot-3',
    title: 'Architectural Pleated Separates',
    fabric: 'Fine Worsted Wool & Mulberry Silk',
    description: 'High-waisted trousers with razor-sharp pressed front creases, paired with an oversized linen blouse fastened with natural mother-of-pearl buttons.',
    image: 'https://images.unsplash.com/photo-1509631179647-0177331693ae?q=80&w=1200&auto=format&fit=crop',
    tag: 'Look 03',
    aspect: 'aspect-[3/4]',
  },
  {
    id: 'shot-4',
    title: 'The Asymmetrical Silk Tunic',
    fabric: 'Sand-Washed Silk Habotai',
    description: 'Fluid drape with a subtle high-low hem and raw edge finishing that honors the hand of the weaver.',
    image: 'https://images.unsplash.com/photo-1564257631407-4deb1f99d992?q=80&w=1200&auto=format&fit=crop',
    tag: 'Look 04',
    aspect: 'aspect-[3/4]',
  },
];

export default function AutumnWinter2026CampaignPage() {
  return (
    <div className="min-h-screen bg-[#FBFBF9] py-8 sm:py-12">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <Breadcrumb
          items={[
            { label: 'Home', href: '/' },
            { label: 'Campaigns' },
            { label: 'Autumn / Winter 2026' },
          ]}
          className="mb-8"
        />

        {/* Campaign Header */}
        <header className="mb-16 text-center max-w-3xl mx-auto space-y-4">
          <span className="text-[10px] font-medium tracking-[0.24em] uppercase text-[#9E8975] flex items-center justify-center gap-1.5">
            <Compass className="h-3.5 w-3.5" />
            <span>Campaign Lookbook</span>
          </span>
          <h1 className="font-serif text-3xl sm:text-5xl lg:text-6xl font-normal tracking-tight text-[#141413] leading-tight">
            Autumn / Winter 2026: Nocturnal Silks
          </h1>
          <p className="text-xs sm:text-base text-[#706E6B] font-light leading-relaxed pt-1">
            An intimate photographic exploration captured in ambient dusk light. Honoring the weight of winter silks, natural dye washes, and the quiet power of understated tailoring.
          </p>
        </header>

        {/* Campaign Hero Feature */}
        <div className="relative aspect-[21/9] w-full overflow-hidden border border-[#E8E5DF] mb-20 bg-[#141413]">
          <Image
            src="https://images.unsplash.com/photo-1490481651871-ab68de25d43d?q=80&w=1600&auto=format&fit=crop"
            alt="Autumn / Winter 2026 Editorial Campaign"
            fill
            sizes="100vw"
            priority
            className="object-cover object-center opacity-90"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent flex items-end p-6 sm:p-12">
            <div className="text-white max-w-xl space-y-2">
              <span className="text-[10px] font-mono uppercase tracking-widest text-[#9E8975]">
                Collection Manifesto
              </span>
              <h2 className="font-serif text-2xl sm:text-4xl font-normal text-white">
                Draped in Stillness
              </h2>
              <p className="text-xs text-white/80 font-light leading-relaxed">
                Shot on location at an 18th-century heritage haveli in Rajasthan. Every piece reflects an unhurried dialog between timeless textiles and contemporary femininity.
              </p>
            </div>
          </div>
        </div>

        {/* Lookbook Gallery */}
        <div className="space-y-20 lg:space-y-32 mb-24">
          {CAMPAIGN_SHOTS.map((shot, idx) => {
            const isReversed = idx % 2 !== 0;
            return (
              <div
                key={shot.id}
                className={`grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-16 items-center ${
                  isReversed ? 'lg:flex-row-reverse' : ''
                }`}
              >
                <div className={`lg:col-span-7 ${isReversed ? 'lg:order-2' : 'lg:order-1'}`}>
                  <div className="relative aspect-[4/5] w-full overflow-hidden border border-[#E8E5DF] bg-[#F4F1EA]">
                    <Image
                      src={shot.image}
                      alt={shot.title}
                      fill
                      sizes="(max-width: 1024px) 100vw, 60vw"
                      className="object-cover object-center"
                    />
                    <span className="absolute top-4 left-4 px-2.5 py-1 bg-white/90 backdrop-blur-xs text-[#141413] text-[10px] font-mono uppercase tracking-widest border border-[#E8E5DF]">
                      {shot.tag}
                    </span>
                  </div>
                </div>

                <div className={`lg:col-span-5 space-y-4 ${isReversed ? 'lg:order-1' : 'lg:order-2'}`}>
                  <span className="text-[10px] font-mono uppercase tracking-widest text-[#9E8975]">
                    {shot.fabric}
                  </span>
                  <h3 className="font-serif text-2xl sm:text-3xl text-[#141413] font-normal">
                    {shot.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-[#706E6B] font-light leading-relaxed">
                    {shot.description}
                  </p>
                  <div className="pt-4">
                    <Link href="/products">
                      <Button variant="outline" size="sm">
                        <span>Discover Silhouettes</span>
                        <ArrowRight className="h-3.5 w-3.5 ml-1.5" />
                      </Button>
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer CTA */}
        <div className="p-8 sm:p-12 bg-[#F4F1EA] border border-[#E8E5DF] text-center space-y-4">
          <h2 className="font-serif text-2xl sm:text-3xl text-[#141413]">
            Acquire the Collection
          </h2>
          <p className="text-xs sm:text-sm text-[#706E6B] font-light max-w-lg mx-auto leading-relaxed">
            All Autumn / Winter 2026 pieces are produced in strictly limited runs of 30 pieces per silhouette to preserve exclusivity and craftsmanship.
          </p>
          <div className="pt-2">
            <Link href="/products">
              <Button variant="primary" size="lg">
                <span>Shop Autumn / Winter 2026</span>
                <ArrowRight className="h-4 w-4 ml-2" />
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
