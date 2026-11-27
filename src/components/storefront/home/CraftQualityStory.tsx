import Link from 'next/link';
import { ArrowRight, Feather, Sparkles, ShieldCheck, Layers } from 'lucide-react';

const CRAFT_PILLARS = [
  {
    icon: Feather,
    title: 'Pure Natural Cotton & Modal',
    desc: 'Every Kurti and Kurta Set uses breathable Pure Cotton, Combed Cotton, Cambric, Viscose, and Georgette suited for Indian climates.',
  },
  {
    icon: Sparkles,
    title: 'Precision Silhouettes',
    desc: 'Pattern-graded across XS to XXL with french-finished seams, pocket utility, and balanced hems designed for all-day movement.',
  },
  {
    icon: Layers,
    title: 'Multi-Shade Colorways',
    desc: 'Each variety is offered in coordinated dye palettes across 4 to 5 distinct studio-matched colorways.',
  },
  {
    icon: ShieldCheck,
    title: 'Transparent GST & Direct Delivery',
    desc: 'Straightforward INR pricing inclusive of applicable GST, protected by server-verified Razorpay checkout and 7-day exchanges.',
  },
];

export function CraftQualityStory() {
  return (
    <section className="bg-[#F4F1EA] py-10 sm:py-12 lg:py-14 border-b border-[#E8E5DF]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl">
            <span className="text-[10px] sm:text-[11px] font-medium tracking-[0.2em] text-[#9E8975] uppercase">
              Elavin Quality Promise
            </span>
            <h2 className="mt-1 font-serif text-2xl sm:text-3xl lg:text-4xl font-normal tracking-tight text-[#141413]">
              Crafted for Everyday Confidence
            </h2>
          </div>
          <Link
            href="/about"
            className="inline-flex items-center gap-1.5 text-xs font-medium tracking-[0.14em] text-[#141413] uppercase hover:text-[#9E8975] transition py-1"
          >
            <span>Read Our Story</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
          {CRAFT_PILLARS.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <div
                key={pillar.title}
                className="flex flex-col justify-between bg-[#FBFBF9] border border-[#E8E5DF] p-5 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <Icon className="h-5 w-5 text-[#9E8975] stroke-[1.5]" />
                  <span className="h-px w-8 bg-[#E8E5DF]" aria-hidden="true" />
                </div>
                <div className="space-y-1.5">
                  <h3 className="font-serif text-lg font-medium text-[#141413]">
                    {pillar.title}
                  </h3>
                  <p className="text-xs leading-relaxed text-[#55534E]">
                    {pillar.desc}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
