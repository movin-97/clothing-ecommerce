import Link from 'next/link';
import { ArrowRight, Sparkles } from 'lucide-react';

interface EmptyCollectionStateProps {
  label: string;
  secondaryHref?: string;
  secondaryLabel?: string;
}

export function EmptyCollectionState({
  label,
  secondaryHref = '/collections',
  secondaryLabel = 'Explore Other Collections',
}: EmptyCollectionStateProps) {
  return (
    <div className="mx-auto max-w-2xl border border-[#E5DDD2] bg-[#F6F2EB] px-6 py-14 sm:px-10 sm:py-16 text-center space-y-6">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-[#5A1E2B]/25 bg-[#FBFBF9] text-[#5A1E2B]">
        <Sparkles className="h-5 w-5 stroke-[1.5]" />
      </div>

      <div className="space-y-2.5">
        <span className="block text-[10px] sm:text-[11px] font-medium tracking-[0.24em] text-[#5A1E2B] uppercase">
          {label}
        </span>
        <h2 className="font-serif text-2xl sm:text-4xl font-normal tracking-tight text-[#141413]">
          We&apos;re Refreshing This Collection
        </h2>
        <p className="mx-auto max-w-md text-xs sm:text-sm font-light leading-relaxed text-[#55534E]">
          Our latest designs are currently being updated. New styles are coming soon. Stay tuned for something beautiful!
        </p>
      </div>

      <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
        <Link
          href="/products"
          className="inline-flex w-full sm:w-auto items-center justify-center gap-2 bg-[#5A1E2B] px-7 py-3 text-xs font-medium uppercase tracking-[0.16em] text-[#FBFBF9] transition hover:bg-[#141413] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5A1E2B] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F6F2EB]"
        >
          <span>Continue Shopping</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>

        <Link
          href={secondaryHref}
          className="inline-flex w-full sm:w-auto items-center justify-center gap-2 border border-[#141413]/70 bg-transparent px-7 py-3 text-xs font-medium uppercase tracking-[0.16em] text-[#141413] transition hover:border-[#141413] hover:bg-[#141413] hover:text-[#FBFBF9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F6F2EB]"
        >
          <span>{secondaryLabel}</span>
        </Link>
      </div>
    </div>
  );
}
