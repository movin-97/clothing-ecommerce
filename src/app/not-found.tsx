import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center px-4 py-16 sm:px-6 text-center bg-[#FBFBF9] text-[#141413]">
      <span className="text-[10px] sm:text-xs font-medium tracking-[0.28em] text-[#9E8975] uppercase">
        Error 404
      </span>

      <h1 className="mt-3 font-serif text-3xl sm:text-4xl md:text-5xl font-normal tracking-tight text-[#141413]">
        Page Not Found
      </h1>

      <p className="mt-3 max-w-md text-xs sm:text-sm font-light leading-relaxed text-[#706E6B]">
        The silhouette or edit you are seeking has been archived, moved, or is temporarily unavailable in our salon catalog.
      </p>

      <div className="mt-8 flex flex-col sm:flex-row items-center gap-3">
        <Link
          href="/"
          className="inline-flex h-11 items-center justify-center bg-[#141413] px-7 text-xs font-medium tracking-[0.18em] text-[#FBFBF9] uppercase transition hover:bg-[#2B2927] border border-[#141413] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#141413]"
        >
          Return to Storefront
        </Link>
        <Link
          href="/collections/new-arrivals"
          className="inline-flex h-11 items-center justify-center bg-[#F4F1EA] px-7 text-xs font-medium tracking-[0.18em] text-[#141413] uppercase transition hover:bg-[#EAE5D9] border border-[#E8E5DF] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#141413]"
        >
          Explore New Arrivals
        </Link>
      </div>
    </div>
  );
}
