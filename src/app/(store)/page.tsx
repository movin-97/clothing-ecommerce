import { HeroSection } from '@/components/storefront/home/HeroSection';
import { CategorySection } from '@/components/storefront/home/CategorySection';
import { NewArrivalsSection } from '@/components/storefront/home/NewArrivalsSection';
import { EditorialSection } from '@/components/storefront/home/EditorialSection';
import { TrendingCollections } from '@/components/storefront/home/TrendingCollections';
import { BrandStorySection } from '@/components/storefront/home/BrandStorySection';
import { NewsletterSection } from '@/components/storefront/home/NewsletterSection';

export default function StorefrontHomePage() {
  return (
    <div className="flex flex-col">
      {/* 1. Full Editorial Hero Banner */}
      <HeroSection />

      {/* 2. Featured Category Grid */}
      <CategorySection />

      {/* 3. New Arrivals Product Showcase Grid with Filter Tabs */}
      <NewArrivalsSection />

      {/* 4. Campaign Editorial Feature */}
      <EditorialSection />

      {/* 5. Trending Curated Capsule Lookbooks */}
      <TrendingCollections />

      {/* 6. Brand Ethos and Sourcing Pillars */}
      <BrandStorySection />

      {/* 7. Private Salon Newsletter Access */}
      <NewsletterSection />
    </div>
  );
}
