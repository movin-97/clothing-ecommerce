import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { getPublicSupabaseServerClient } from '@/lib/supabase/server';

interface ActiveBanner {
  id: string;
  title: string;
  imageUrl: string;
  mobileImageUrl?: string;
  altText?: string;
  destinationUrl: string;
}

async function fetchActiveBanner(): Promise<ActiveBanner | null> {
  try {
    const supabase = getPublicSupabaseServerClient();
    if (!supabase) return null;

    const now = new Date().toISOString();
    const { data, error } = await supabase
      .from('banners')
      .select('id, title, image_url, mobile_image_url, alt_text, destination_url')
      .eq('is_active', true)
      .lte('start_date', now)
      .or(`end_date.is.null,end_date.gt.${now}`)
      .order('display_order', { ascending: true })
      .limit(1)
      .maybeSingle();

    if (error || !data) return null;

    return {
      id: data.id,
      title: data.title,
      imageUrl: data.image_url,
      mobileImageUrl: data.mobile_image_url || undefined,
      altText: data.alt_text || undefined,
      destinationUrl: data.destination_url || '/collections/new-arrivals',
    };
  } catch (err) {
    console.warn('[HeroSection] Banner query fallback:', err);
    return null;
  }
}

export async function HeroSection() {
  const banner = await fetchActiveBanner();

  const heroImage =
    banner?.imageUrl ||
    'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?q=85&w=2000&auto=format&fit=crop';
  const heroAlt =
    banner?.altText || banner?.title || 'Elavin Fashion Hub Seasonal Collection';
  const heroTitle = banner?.title || 'The Poetry of Form';
  const destinationUrl = banner?.destinationUrl || '/collections/new-arrivals';

  return (
    <section className="relative w-full overflow-hidden bg-[#141413] text-[#FBFBF9]">
      <div className="absolute inset-0 z-0">
        <Image
          src={heroImage}
          alt={heroAlt}
          fill
          priority
          sizes="100vw"
          className="object-cover object-[center_25%] sm:object-center opacity-75 transition-transform duration-1000 ease-out hover:scale-102"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#141413] via-[#141413]/50 to-black/30" />
      </div>

      {/* Compact Editorial Hero so New Arrivals & Showcase are visible early */}
      <div className="relative z-10 mx-auto flex min-h-[46vh] sm:min-h-[54vh] lg:min-h-[58vh] max-w-7xl flex-col justify-end px-4 pb-8 pt-10 sm:px-6 sm:pb-12 lg:px-8 lg:pb-14">
        <div className="max-w-2xl space-y-3 sm:space-y-4">
          <div className="inline-flex items-center gap-2 border border-[#FBFBF9]/30 bg-black/40 px-3 py-1 text-[10px] sm:text-xs font-medium tracking-[0.18em] text-[#FBFBF9] uppercase backdrop-blur-xs">
            <span>New Season Edit</span>
            <span className="opacity-40">•</span>
            <span>Kurtis &amp; Kurti Sets</span>
          </div>

          <h1 className="font-serif text-3xl sm:text-5xl lg:text-6xl font-normal tracking-tight text-[#FBFBF9] leading-[1.12]">
            {heroTitle}
          </h1>

          <p className="max-w-lg text-xs sm:text-base leading-relaxed text-[#FBFBF9]/90">
            Everyday Kurtis and festive Kurti Sets crafted in breathable pure cotton, cotton modal, cambric, viscose, and lightweight georgette.
          </p>

          <div className="flex flex-col sm:flex-row gap-2.5 sm:gap-3 pt-1 w-full sm:w-auto">
            <Link
              href={destinationUrl}
              className="inline-flex w-full sm:w-auto items-center justify-center gap-2 bg-[#FBFBF9] px-7 py-3 text-xs font-medium tracking-[0.16em] text-[#141413] uppercase transition hover:bg-[#9E8975] hover:text-white"
            >
              <span>Explore Collection</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>

            <Link
              href="/collections"
              className="inline-flex w-full sm:w-auto items-center justify-center gap-2 border border-[#FBFBF9]/60 bg-black/25 px-7 py-3 text-xs font-medium tracking-[0.16em] text-[#FBFBF9] uppercase backdrop-blur-xs transition hover:border-[#FBFBF9] hover:bg-[#FBFBF9]/10"
            >
              <span>View Lookbooks</span>
            </Link>
          </div>
        </div>

        {/* Quick Category Anchors matching 4 Primary Nav Items */}
        <div className="hidden md:block mt-7 border-t border-[#FBFBF9]/20 pt-4">
          <div className="flex flex-wrap items-center gap-6 text-xs tracking-[0.16em] text-[#FBFBF9]/85 uppercase font-medium">
            <span className="text-[#FBFBF9]/50">Explore:</span>
            <Link href="/collections/new-arrivals" className="hover:text-white transition">
              New Arrivals
            </Link>
            <Link href="/category/kurtis" className="hover:text-white transition">
              Kurtis
            </Link>
            <Link href="/category/kurti-sets" className="hover:text-white transition">
              Kurti Sets
            </Link>
            <Link href="/collections" className="hover:text-white transition">
              Collections
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
