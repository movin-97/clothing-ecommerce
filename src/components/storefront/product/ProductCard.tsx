'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Heart, Check, ShoppingBag } from 'lucide-react';
import { ProductShare } from '@/features/products/components/ProductShare';
import { useCart } from '@/features/cart';
import { useWishlist } from '@/features/wishlist';
import type {
  CatalogProduct,
  ProductColorOption,
  ProductSize,
} from '@/features/products/types';

export interface LegacyProductItem {
  id: string;
  name: string;
  title?: string;
  slug?: string;
  sku?: string;
  category?: string;
  categoryName?: string;
  varietyName?: string;
  price?: number;
  basePrice?: number;
  originalPrice?: number;
  gstRate?: number;
  image?: string;
  hoverImage?: string;
  images?: string[];
  fabric?: string;
  craft?: string;
  badge?: string;
  discountBadge?: string;
  isNew?: boolean;
  isTrending?: boolean;
  colorName?: string;
  colorHex?: string;
  colors?: ProductColorOption[];
  availableSizes?: ProductSize[] | string[];
  sizes?: string[];
  inStock?: boolean;
  stockStatus?: string;
  totalStock?: number;
  rating?: number;
  reviewCount?: number;
}

export type ProductCardData = CatalogProduct | LegacyProductItem;

interface ProductCardProps {
  product: ProductCardData;
  priority?: boolean;
}

export function ProductCard({ product, priority = false }: ProductCardProps) {
  const { addItem } = useCart();
  const { isInWishlist, toggleWishlist } = useWishlist();

  const colorOptions: ProductColorOption[] =
    'colors' in product && Array.isArray(product.colors) && product.colors.length > 0
      ? product.colors
      : [];

  const [activeColorIdx, setActiveColorIdx] = useState(0);
  const [selectedSize, setSelectedSize] = useState<string | null>(null);
  const [isAdded, setIsAdded] = useState(false);

  const activeColor = colorOptions[activeColorIdx] ?? null;
  const productSlug = 'slug' in product && product.slug ? product.slug : product.id;
  const isWishlisted = isInWishlist(product.id);

  const fallbackImg = '';

  const colorImgs =
    activeColor?.images && activeColor.images.length > 0 ? activeColor.images : null;
  const primaryImage =
    colorImgs?.[0] ||
    ('image' in product && product.image
      ? product.image
      : 'images' in product && product.images && product.images[0]
        ? product.images[0]
        : fallbackImg);

  const hoverImage =
    colorImgs?.[1] ||
    ('hoverImage' in product && product.hoverImage
      ? product.hoverImage
      : 'images' in product && product.images && product.images[1]
        ? product.images[1]
        : primaryImage);

  const currentPrice =
    'price' in product && typeof product.price === 'number'
      ? product.price
      : 'basePrice' in product && typeof product.basePrice === 'number'
        ? product.basePrice
        : 0;

  const originalPrice =
    typeof product.originalPrice === 'number' && product.originalPrice > currentPrice
      ? product.originalPrice
      : null;

  const computedDiscount =
    product.discountBadge ||
    (originalPrice && currentPrice > 0
      ? `-${Math.round(((originalPrice - currentPrice) / originalPrice) * 100)}%`
      : null);

  const varietyOrCategoryLabel =
    ('varietyName' in product && product.varietyName) ||
    ('categoryName' in product && product.categoryName) ||
    ('category' in product && product.category) ||
    '';

  const fabricLabel =
    ('fabric' in product && product.fabric) ||
    ('details' in product && product.details?.fabric) ||
    '';

  const availableSizes =
    activeColor?.sizes && activeColor.sizes.length > 0
      ? activeColor.sizes
      : 'sizes' in product && product.sizes
        ? product.sizes
        : 'availableSizes' in product && product.availableSizes
          ? product.availableSizes
          : [];

  const isOutOfStock =
    ('stockStatus' in product && product.stockStatus === 'OUT_OF_STOCK') ||
    (activeColor && activeColor.inStock === false);

  const rating =
    'rating' in product && typeof product.rating === 'number' && product.rating > 0
      ? product.rating
      : null;
  const reviewCount =
    'reviewCount' in product &&
      typeof product.reviewCount === 'number' &&
      product.reviewCount > 0
      ? product.reviewCount
      : null;

  const activeColorName = activeColor?.name || product.colorName;
  const activeColorHex = activeColor?.hex || product.colorHex || '#141413';

  const formatPrice = (amount: number) =>
    new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(amount);

  const handleQuickAdd = (size: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (isOutOfStock) return;

    setSelectedSize(size);
    addItem({
      productId: product.id,
      productSlug,
      name: product.name,
      sku: activeColor?.sku || ('sku' in product ? product.sku : undefined),
      price: currentPrice,
      originalPrice: originalPrice ?? undefined,
      gstRate:
        'gstRate' in product && typeof product.gstRate === 'number'
          ? product.gstRate
          : currentPrice > 1000
            ? 12
            : 5,
      image: primaryImage,
      selectedSize: size as ProductSize,
      selectedColor: activeColorName || 'Classic',
      colorHex: activeColorHex,
      quantity: 1,
      maxStock:
        'totalStock' in product && typeof product.totalStock === 'number'
          ? product.totalStock
          : 5,
    });

    setIsAdded(true);
    setTimeout(() => {
      setIsAdded(false);
    }, 1800);
  };

  const handleToggleWishlist = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    toggleWishlist({
      id: product.id,
      productId: product.id,
      name: product.name,
      slug: productSlug,
      basePrice: currentPrice,
      originalPrice: originalPrice ?? undefined,
      image: primaryImage,
      categoryName: varietyOrCategoryLabel,
      stockStatus: isOutOfStock ? 'OUT_OF_STOCK' : 'IN_STOCK',
    });
  };

  const defaultQuickSize = String(availableSizes[1] || availableSizes[0] || 'M');

  return (
    <article className="group flex flex-col bg-[#FBFBF9] min-w-0 overflow-hidden">
      {/* Studio Portrait 3:4 Image Frame */}
      <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#F4F1EA] border border-[#E8E5DF]">
        <Link
          href={`/products/${productSlug}`}
          className="relative block h-full w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#141413]"
          aria-label={`View ${product.name}`}
        >
          {primaryImage ? (
            <>
              <Image
                src={primaryImage}
                alt={`${product.name}${activeColorName ? ` in ${activeColorName}` : ''}`}
                fill
                sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                priority={priority}
                className="object-contain object-center p-1.5 transition-opacity duration-500 ease-out group-hover:opacity-0"
              />

              <Image
                src={hoverImage || primaryImage}
                alt={`${product.name} alternate view`}
                fill
                sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                className="object-contain object-center p-1.5 opacity-0 transition-opacity duration-500 ease-out group-hover:opacity-100"
              />
            </>
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-[#F4F1EA] px-3 text-center text-[10px] uppercase tracking-widest text-[#9E8975]">
              {product.name}
            </div>
          )}
        </Link>

        <div className="absolute inset-x-2 top-2 z-10 flex items-start justify-between gap-1 sm:inset-x-2.5 sm:top-2.5">
          {/* Promotional labels get their own space so they cannot sit under the action targets. */}
          <div className="pointer-events-none flex min-w-0 max-w-[calc(100%-5.75rem)] flex-wrap gap-1 sm:max-w-[calc(100%-5.5rem)]">
            {isOutOfStock ? (
              <span className="bg-[#141413]/90 px-2 py-0.5 text-[9px] font-medium tracking-[0.14em] text-[#FBFBF9] uppercase">
                Sold Out
              </span>
            ) : (
              <>
                {product.isNew && (
                  <span className="bg-[#141413]/90 px-2 py-0.5 text-[9px] font-medium tracking-[0.14em] text-[#FBFBF9] uppercase">
                    New
                  </span>
                )}
                {computedDiscount && (
                  <span className="bg-[#9E8975] px-2 py-0.5 text-[9px] font-medium tracking-[0.12em] text-white uppercase">
                    {computedDiscount}
                  </span>
                )}
              </>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-0 md:gap-1.5">
          <ProductShare
            productName={product.name}
            productSlug={productSlug}
            description={'description' in product ? product.description : undefined}
            compact
            className="relative flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#141413] before:absolute before:inset-[7px] before:rounded-full before:bg-[#FBFBF9]/90 before:shadow-xs before:content-[''] hover:before:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] sm:h-10 sm:w-10 sm:before:inset-0"
          />
          <button
            type="button"
            onClick={handleToggleWishlist}
            aria-label={
              isWishlisted
                ? `Remove ${product.name} from wishlist`
                : `Save ${product.name} to wishlist`
            }
            className="relative flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#141413] before:absolute before:inset-[7px] before:rounded-full before:bg-[#FBFBF9]/90 before:shadow-xs before:content-[''] hover:before:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] sm:h-10 sm:w-10 sm:before:inset-0"
          >
            <Heart
              className={`relative z-[1] h-3.5 w-3.5 stroke-[1.6] transition-colors sm:h-4 sm:w-4 ${isWishlisted ? 'fill-[#141413] text-[#141413]' : 'text-[#141413]'
                }`}
            />
          </button>
          </div>
        </div>

        {/* Desktop Quick Select Size Overlay */}
        {!isOutOfStock && availableSizes.length > 0 && (
          <div className="hidden lg:block absolute inset-x-0 bottom-0 z-10 p-2 opacity-0 translate-y-2 transition-all duration-200 group-hover:opacity-100 group-hover:translate-y-0 group-focus-within:opacity-100 group-focus-within:translate-y-0">
            <div className="bg-[#FBFBF9]/95 backdrop-blur-sm px-2 py-2 border border-[#E8E5DF] shadow-sm">
              {isAdded ? (
                <div className="flex items-center justify-center gap-1.5 py-1 text-[11px] font-medium tracking-wider text-[#141413] uppercase">
                  <Check className="h-3.5 w-3.5 text-emerald-700" />
                  <span>Added ({selectedSize})</span>
                </div>
              ) : (
                <div>
                  <p className="mb-1.5 text-center text-[9px] tracking-[0.16em] text-[#706E6B] uppercase font-medium">
                    Quick Add Size
                  </p>
                  <div className="flex items-center justify-center gap-1 flex-wrap">
                    {availableSizes.map((size) => (
                      <button
                        key={size}
                        type="button"
                        onClick={(e) => handleQuickAdd(size, e)}
                        className="min-w-[28px] min-h-[28px] px-1.5 text-[10px] font-medium text-[#141413] border border-[#E8E5DF] bg-white hover:border-[#141413] hover:bg-[#141413] hover:text-white transition cursor-pointer"
                        aria-label={`Quick add size ${size} to bag`}
                      >
                        {size}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Product Info */}
      <div className="pt-2.5 flex flex-1 flex-col justify-between gap-1.5">
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] tracking-[0.14em] text-[#706E6B] uppercase font-medium truncate">
              {varietyOrCategoryLabel}
              {fabricLabel ? ` • ${fabricLabel}` : ''}
            </span>
          </div>

          <Link
            href={`/products/${productSlug}`}
            className="block text-xs sm:text-[13px] font-medium text-[#141413] hover:text-[#9E8975] transition leading-snug line-clamp-1"
          >
            {product.name}
          </Link>

          {/* Interactive Color Swatches & Active Shade Name */}
          {colorOptions.length > 0 && (
            <div className="pt-0.5 space-y-1 min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                {colorOptions.slice(0, 5).map((col, idx) => {
                  const isSelected = idx === activeColorIdx;
                  return (
                    <button
                      key={col.name}
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setActiveColorIdx(idx);
                      }}
                      title={col.name}
                      aria-label={`Select color ${col.name}`}
                      aria-pressed={isSelected}
                      className={`box-border relative inline-flex items-center justify-center h-4 w-4 p-[2px] shrink-0 rounded-full border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#141413] ${
                        isSelected
                          ? 'border-[#141413] bg-white'
                          : 'border-black/20 bg-transparent [@media(hover:hover)]:hover:border-[#141413]/60'
                      }`}
                    >
                      <span
                        className="block h-full w-full rounded-full border border-black/10"
                        style={{ backgroundColor: col.hex || '#141413' }}
                      />
                    </button>
                  );
                })}
              </div>
              {activeColorName && (
                <p className="text-[10px] text-[#706E6B] truncate leading-tight">
                  {activeColorName}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Bottom Price, Rating & Mobile Quick Bag Row */}
        <div className="pt-1.5 flex flex-wrap items-center justify-between gap-1.5 border-t border-[#E8E5DF]/70 min-w-0">
          <div className="flex flex-col min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 min-w-0">
              <span className="font-sans text-xs sm:text-sm font-semibold tabular-nums text-[#141413]">
                {formatPrice(currentPrice)}
              </span>
              {originalPrice && (
                <span className="font-sans text-[10px] sm:text-xs text-[#706E6B] line-through tabular-nums">
                  {formatPrice(originalPrice)}
                </span>
              )}
            </div>
            {rating !== null && (
              <div className="flex items-center gap-1 text-[10px] text-[#706E6B]">
                <span className="text-amber-600" aria-hidden="true">★</span>
                <span className="font-medium text-[#141413]">{rating.toFixed(1)}</span>
                {reviewCount !== null && <span>({reviewCount})</span>}
              </div>
            )}
          </div>

          {!isOutOfStock && availableSizes.length > 0 && (
            <button
              type="button"
              onClick={(e) => handleQuickAdd(defaultQuickSize, e)}
              aria-label={`Add ${product.name} (${defaultQuickSize}) to bag`}
              className="lg:hidden shrink-0 inline-flex items-center justify-center gap-1 border border-[#E8E5DF] bg-[#F4F1EA] px-2 py-1 min-h-[30px] text-[10px] font-medium tracking-[0.06em] text-[#141413] uppercase hover:border-[#141413] hover:bg-[#141413] hover:text-white transition cursor-pointer max-w-full"
            >
              {isAdded ? (
                <Check className="h-3 w-3 shrink-0 text-emerald-700" />
              ) : (
                <ShoppingBag className="h-3 w-3 shrink-0" />
              )}
              <span>{isAdded ? 'Added' : 'Bag'}</span>
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
