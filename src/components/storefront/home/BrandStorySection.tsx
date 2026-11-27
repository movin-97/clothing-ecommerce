import Link from 'next/link';
import { ArrowRight, Sparkles, Feather, ShieldCheck } from 'lucide-react';

export function BrandStorySection() {
  const pillars = [
    {
      number: '01',
      icon: Sparkles,
      title: 'Breathable Natural Fabrics',
      description:
        'Pure Cotton, Cotton Modal, Cambric, Viscose, and Georgette selected for Indian seasons—offering cool drape, crisp structure, and gentle skin comfort.',
    },
    {
      number: '02',
      icon: Feather,
      title: 'Form & Fluidity',
      description:
        'Pattern-drafted to celebrate natural feminine silhouettes with internal French seams, gentle structure, and comfortable weightless drape.',
    },
    {
      number: '03',
      icon: ShieldCheck,
      title: 'Heirloom Longevity',
      description:
        'We reject ephemeral hyper-trends. Every garment is constructed with generous seam allowances and timeless cuts designed to be treasured for years.',
    },
  ];

  return (
    <section className="bg-[#141413] text-[#FBFBF9] py-14 sm:py-20 lg:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Brand Philosophy Intro */}
        <div className="mx-auto max-w-3xl text-center space-y-3 sm:space-y-4">
          <span className="text-[10px] sm:text-xs font-medium tracking-[0.22em] text-[#9E8975] uppercase">
            The Elavin Ethos
          </span>
          <h2 className="font-serif text-2xl sm:text-4xl lg:text-5xl font-normal tracking-tight text-[#FBFBF9] leading-tight">
            Considered Design, Dignified Craft
          </h2>
          <p className="text-xs sm:text-base text-[#FBFBF9]/80 leading-relaxed max-w-2xl mx-auto">
            At Elavin Fashion Hub, true luxury is found in the quiet harmony between refined cut and pure natural fabric — silhouettes crafted to drape effortlessly against the skin.
          </p>
        </div>

        {/* 3 Pillars Grid */}
        <div className="mt-12 sm:mt-16 grid grid-cols-1 gap-8 sm:grid-cols-3 sm:gap-6 lg:gap-10">
          {pillars.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <div
                key={pillar.number}
                className="group relative flex flex-col border-t border-[#FBFBF9]/15 pt-6 transition-colors duration-300 hover:border-[#9E8975]"
              >
                <div className="flex items-center justify-between mb-3">
                  <span className="font-serif text-xl sm:text-2xl text-[#9E8975]">
                    {pillar.number}
                  </span>
                  <Icon className="h-4 w-4 sm:h-5 sm:w-5 text-[#FBFBF9]/40 group-hover:text-[#9E8975] transition-colors" />
                </div>
                <h3 className="font-serif text-lg sm:text-xl font-normal text-[#FBFBF9]">
                  {pillar.title}
                </h3>
                <p className="mt-2 text-xs sm:text-sm text-[#FBFBF9]/65 font-light leading-relaxed">
                  {pillar.description}
                </p>
              </div>
            );
          })}
        </div>

        {/* Manifesto Link */}
        <div className="mt-10 sm:mt-14 text-center">
          <Link
            href="/about"
            className="group inline-flex items-center gap-2 text-xs font-medium tracking-[0.2em] text-[#FBFBF9] uppercase hover:text-[#9E8975] transition"
          >
            <span>Read Our Sourcing Manifesto</span>
            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
          </Link>
        </div>
      </div>
    </section>
  );
}
