import { getHomepageData } from '@/features/products/services/homepage-server';
import { HeroSection } from '@/components/storefront/home/HeroSection';
import { ShopByCategorySection } from '@/components/storefront/home/ShopByCategorySection';
import { NewArrivalsShowcase } from '@/components/storefront/home/NewArrivalsShowcase';
import { VarietyShowcaseSection } from '@/components/storefront/home/VarietyShowcaseSection';
import { CuratedCollectionsSection } from '@/components/storefront/home/CuratedCollectionsSection';
import { SelectedProductShowcase } from '@/components/storefront/home/SelectedProductShowcase';
import { CraftQualityStory } from '@/components/storefront/home/CraftQualityStory';
import { FinalShoppingCTA } from '@/components/storefront/home/FinalShoppingCTA';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const { banner, categories, collections, varieties, products, campaign } =
    await getHomepageData();

  const kurtiVarieties = varieties.filter(
    (v) => v.categorySlug.toLowerCase() === 'kurtis'
  );
  const kurtiSetVarieties = varieties.filter(
    (v) => v.categorySlug.toLowerCase() === 'kurti-sets'
  );

  return (
    <div className="flex flex-col w-full bg-[#FBFBF9]">
      {/* 1. Premium Editorial Campaign Hero (Admin-managed banners only) */}
      <HeroSection banner={banner} />

      {/* 2. Shop by Category (hidden automatically when empty) */}
      <ShopByCategorySection categories={categories} products={products} />

      {/* 3. New Arrivals (hidden automatically when empty) */}
      <NewArrivalsShowcase products={products} />

      {/* 4. Featured Kurti Varieties (hidden automatically when empty) */}
      <VarietyShowcaseSection
        eyebrow="Kurtis Collection"
        title="Featured Kurti Varieties"
        subtitle="Explore our published Kurti silhouettes directly from the catalog."
        exploreHref="/category/kurtis"
        exploreLabel="Explore All Kurtis"
        varieties={kurtiVarieties}
        products={products}
        surfaceTone="sand"
      />

      {/* 5. Featured Kurta Sets Varieties (hidden automatically when empty) */}
      <VarietyShowcaseSection
        eyebrow="Coordinated Ensembles"
        title="Featured Kurta Sets Varieties"
        subtitle="Explore our published coordinated Kurta Set ensembles directly from the catalog."
        exploreHref="/category/kurta-sets"
        exploreLabel="Explore All Kurta Sets"
        varieties={kurtiSetVarieties}
        products={products}
        surfaceTone="ivory"
      />

      {/* 6. Curated Collections & Live Campaign (hidden automatically when empty) */}
      <CuratedCollectionsSection collections={collections} campaign={campaign} />

      {/* 7. Selected Product Showcase (hidden automatically when empty) */}
      <SelectedProductShowcase products={products} />

      {/* 8. Brand & Quality Story */}
      <CraftQualityStory />

      {/* 9. Final Shopping Call-to-Action */}
      <FinalShoppingCTA />
    </div>
  );
}
