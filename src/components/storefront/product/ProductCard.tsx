'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Heart, Check } from 'lucide-react';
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

  const fallbackImg =
    'https://oiagnrfirvhvvjzlnvbo.supabase.co/storage/v1/object/public/product-media/catalog/editorial/cat-kurtis.jpg';

  const colorImgs = activeColor?.images && activeColor.images.length > 0 ? activeColor.images : null;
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

  const categoryLabel =
    'categoryName' in product && product.categoryName
      ? product.categoryName
      : 'category' in product && product.category
      ? product.category
      : '';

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
    'stockStatus' in product && product.stockStatus === 'OUT_OF_STOCK';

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

  const formatPrice = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(amount);
  };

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
      originalPrice: product.originalPrice,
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
      originalPrice: product.originalPrice,
      image: primaryImage,
      categoryName: categoryLabel,
      stockStatus: isOutOfStock ? 'OUT_OF_STOCK' : 'IN_STOCK',
    });
  };

  return (
    <div className="group relative flex flex-col">
      {/* Compact 3:4 Editorial Portrait Container */}
      <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#F4F1EA]">
        <Link
          href={`/products/${productSlug}`}
          className="relative block h-full w-full"
          tabIndex={-1}
          aria-hidden="true"
        >
          <Image
            src={primaryImage}
            alt={product.name}
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
            priority={priority}
            className="object-cover object-top transition-all duration-700 ease-out group-hover:scale-105 group-hover:opacity-0"
          />

          <Image
            src={hoverImage}
            alt={`${product.name} - alternate view`}
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
            className="object-cover object-top opacity-0 transition-all duration-700 ease-out group-hover:scale-105 group-hover:opacity-100"
          />
        </Link>

        {/* Top Badges */}
        <div className="pointer-events-none absolute left-2 top-2 sm:left-3 sm:top-3 flex flex-col gap-1 z-10">
          {isOutOfStock ? (
            <span className="bg-[#141413]/90 backdrop-blur-xs px-2 py-0.5 sm:px-2.5 sm:py-1 text-[8px] sm:text-[9px] font-medium tracking-[0.16em] text-[#FBFBF9] uppercase">
              Sold Out
            </span>
          ) : (
            <>
              {product.isNew && (
                <span className="bg-[#141413]/90 backdrop-blur-xs px-2 py-0.5 sm:px-2.5 sm:py-1 text-[8px] sm:text-[9px] font-medium tracking-[0.16em] text-[#FBFBF9] uppercase">
                  New
                </span>
              )}
              {product.discountBadge && (
                <span className="bg-[#9E8975] px-2 py-0.5 sm:px-2.5 sm:py-1 text-[8px] sm:text-[9px] font-medium tracking-[0.16em] text-white uppercase">
                  {product.discountBadge}
                </span>
              )}
            </>
          )}
        </div>

        {/* Wishlist Heart Button */}
        <button
          type="button"
          onClick={handleToggleWishlist}
          aria-label={
            isWishlisted
              ? `Remove ${product.name} from wishlist`
              : `Save ${product.name} to wishlist`
          }
          className="absolute right-2 top-2 sm:right-3 sm:top-3 z-10 flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-full bg-[#FBFBF9]/85 backdrop-blur-xs text-[#141413] shadow-xs transition hover:bg-[#FBFBF9] hover:text-[#9E8975]"
        >
          <Heart
            className={`h-3.5 w-3.5 sm:h-4 sm:w-4 stroke-[1.5] transition-colors ${
              isWishlisted ? 'fill-[#141413] text-[#141413]' : 'text-[#141413]'
            }`}
          />
        </button>

        {/* Desktop Quick Add Overlay */}
        {!isOutOfStock && availableSizes.length > 0 && (
          <div className="hidden sm:block absolute inset-x-0 bottom-0 z-10 p-2.5 lg:p-3 opacity-0 transition-all duration-300 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0">
            <div className="bg-[#FBFBF9]/95 backdrop-blur-md p-2 shadow-xs border border-[#E8E5DF]/60">
              {isAdded ? (
                <div className="flex items-center justify-center gap-1.5 py-1 text-xs font-medium tracking-wider text-[#141413] uppercase">
                  <Check className="h-3.5 w-3.5 text-emerald-700" />
                  Added ({selectedSize})
                </div>
              ) : (
                <div>
                  <p className="mb-1.5 text-center text-[9px] tracking-[0.18em] text-[#706E6B] uppercase font-medium">
                    Quick Select Size
                  </p>
                  <div className="flex items-center justify-center gap-1 flex-wrap">
                    {availableSizes.map((size) => (
                      <button
                        key={size}
                        type="button"
                        onClick={(e) => handleQuickAdd(size, e)}
                        className="min-w-[26px] px-1.5 py-0.5 text-[10px] font-medium text-[#141413] border border-[#E8E5DF] hover:border-[#141413] hover:bg-[#141413] hover:text-white transition duration-150"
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

      {/* Product Details */}
      <div className="pt-2.5 pb-1 flex flex-col">
        <div className="flex items-center justify-between gap-2 text-xs mb-0.5">
          <span className="text-[9px] sm:text-[10px] tracking-[0.14em] text-[#706E6B] uppercase font-medium truncate">
            {categoryLabel}
            {fabricLabel ? ` • ${fabricLabel}` : ''}
          </span>
        </div>

        {/* Product Title */}
        <Link
          href={`/products/${productSlug}`}
          className="group/link text-xs sm:text-sm font-normal text-[#141413] transition hover:text-[#9E8975] leading-snug line-clamp-1"
        >
          {product.name}
        </Link>

        {/* Interactive Color Swatches */}
        {colorOptions.length > 0 && (
          <div className="mt-1.5 flex items-center gap-1.5">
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
                  className={`h-3 w-3 rounded-full border transition-transform cursor-pointer ${
                    isSelected
                      ? 'ring-1 ring-[#141413] ring-offset-1 border-black/30 scale-110'
                      : 'border-black/20 hover:scale-110'
                  }`}
                  style={{ backgroundColor: col.hex || '#141413' }}
                />
              );
            })}
            {colorOptions.length > 5 && (
              <span className="text-[10px] text-[#706E6B]">
                +{colorOptions.length - 5}
              </span>
            )}
          </div>
        )}

        {/* Price Row */}
        <div className="mt-1 sm:mt-1.5 flex items-baseline gap-1.5 sm:gap-2">
          <span className="font-sans text-xs sm:text-sm font-medium tracking-tight tabular-nums text-[#141413]">
            {formatPrice(currentPrice)}
          </span>
          {product.originalPrice && product.originalPrice > currentPrice && (
            <span className="font-sans text-[10px] sm:text-xs text-[#706E6B] line-through font-light tabular-nums">
              {formatPrice(product.originalPrice)}
            </span>
          )}
        </div>

        {/* Rating */}
        {rating !== null && (
          <div className="flex items-center gap-1 mt-1 text-[11px] text-[#706E6B]">
            <span className="text-amber-500 text-xs">★</span>
            <span className="font-medium text-[#141413]">{rating.toFixed(1)}</span>
            {reviewCount !== null && <span className="text-[10px]">({reviewCount})</span>}
          </div>
        )}
      </div>
    </div>
  );
}
