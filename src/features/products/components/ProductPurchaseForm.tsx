'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Heart,
  ShoppingBag,
  Ruler,
  Check,
  AlertCircle,
  Truck,
  MapPin,
} from 'lucide-react';
import { Button, toast } from '@/components/shared';
import { SizeGuideModal } from './SizeGuideModal';
import { ProductShare } from './ProductShare';
import { resolveProductSizeGuide } from '@/features/size-guides';
import { useCart } from '@/features/cart';
import { useWishlist } from '@/features/wishlist';
import { useRealtimeSync } from '@/hooks/useRealtimeSync';
import { useBusinessSettings } from '@/features/store-settings';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import {
  calculateShippingEstimate,
  isValidIndianPincode,
  type ShippingQuoteResult,
} from '@/lib/shipping/india-shipping';
import {
  getProductVariantStock,
  type ProductVariantStockRow,
} from '../services/product-service';
import type {
  CatalogProduct,
  ProductColorOption,
  ProductSize,
} from '../types';
import { storefrontQueryKeys } from '../hooks/storefront-query-keys';

interface ProductPurchaseFormProps {
  product: CatalogProduct;
  selectedColorOption?: ProductColorOption | null;
  onColorChange?: (color: ProductColorOption) => void;
}

export function ProductPurchaseForm({
  product,
  selectedColorOption,
  onColorChange,
}: ProductPurchaseFormProps) {
  const { addItem } = useCart();
  const { isInWishlist, toggleWishlist } = useWishlist();
  const { freeShippingThreshold, maxShippingCap, returnWindowDays } =
    useBusinessSettings();

  const availableColors: ProductColorOption[] = useMemo(() => {
    if (product.colors && product.colors.length > 0) return product.colors;
    if (product.colorName) {
      return [
        {
          name: product.colorName,
          hex: product.colorHex || '#141413',
          sku: product.sku,
          sizes: product.availableSizes,
          images: product.images,
        },
      ];
    }
    return [];
  }, [product]);

  const [internalColor, setInternalColor] = useState<ProductColorOption | null>(
    availableColors[0] ?? null
  );
  const activeColor =
    selectedColorOption !== undefined ? selectedColorOption : internalColor;

  const [colorError, setColorError] = useState(false);

  const colorSizes: ProductSize[] = useMemo(() => {
    if (activeColor?.sizes && activeColor.sizes.length > 0) {
      return activeColor.sizes;
    }
    return product.availableSizes || [];
  }, [activeColor, product.availableSizes]);

  const [selectedSize, setSelectedSize] = useState<ProductSize | null>(
    colorSizes.length === 1 ? colorSizes[0] : null
  );
  const [sizeError, setSizeError] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [isAdding, setIsAdding] = useState(false);
  const [isSizeGuideOpen, setIsSizeGuideOpen] = useState(false);

  const isWishlisted = isInWishlist(product.id);
  const [liveStock, setLiveStock] = useState<number>(product.totalStock ?? 10);
  const [liveStatus, setLiveStatus] = useState<string>(
    product.stockStatus ?? 'IN_STOCK'
  );
  const [variantRows, setVariantRows] = useState<ProductVariantStockRow[]>([]);
  const [hasInventoryRows, setHasInventoryRows] = useState(false);

  const [pincode, setPincode] = useState('');
  const [shippingQuote, setShippingQuote] = useState<ShippingQuoteResult | null>(
    null
  );
  const [isCheckingPincode, setIsCheckingPincode] = useState(false);

  // The purchase form and modal share this public guide query/cache entry.
  const productSizeGuideQuery = useQuery({
    queryKey: storefrontQueryKeys.sizeGuide(product.id, product.categoryId),
    queryFn: () => resolveProductSizeGuide({ productId: product.id, categorySlug: product.categoryId }),
    staleTime: 5 * 60_000,
    gcTime: 30 * 60_000,
  });
  const productSizeGuide = productSizeGuideQuery.data?.guide ?? null;

  // Fetch per-color & per-size variant stock via SECURITY DEFINER RPC
  useEffect(() => {
    let isMounted = true;
    async function loadVariantInventory() {
      const rows = await getProductVariantStock(product.id);
      if (!isMounted) return;
      if (rows.length > 0) {
        setVariantRows(rows);
        setHasInventoryRows(true);
        const total = rows.reduce(
          (sum, r) => sum + Math.max(0, Number(r.available_stock ?? 0)),
          0
        );
        setLiveStock(total);
      }
    }
    loadVariantInventory();
    return () => {
      isMounted = false;
    };
  }, [product.id]);

  useRealtimeSync({
    table: 'products',
    filter: `id=eq.${product.id}`,
    channelSuffix: `pdp-prod-${product.id}`,
    onUpdate: (updatedRow: Record<string, unknown>) => {
      if (updatedRow.total_stock !== undefined) {
        setLiveStock(Number(updatedRow.total_stock) || 0);
      }
      if (typeof updatedRow.stock_status === 'string') {
        setLiveStatus(updatedRow.stock_status);
      }
    },
  });

  useRealtimeSync({
    table: 'inventory',
    filter: `product_id=eq.${product.id}`,
    channelSuffix: `pdp-inv-${product.id}`,
    onUpdate: (updatedRow: Record<string, unknown>) => {
      const skuKey = String(updatedRow.sku || '').trim();
      const sizeKey = String(updatedRow.size || '').trim();
      const avail = Math.max(0, Number(updatedRow.available_stock ?? 0));
      if (!sizeKey) return;
      setVariantRows((prev) => {
        const next = prev.map((r) =>
          (r.sku === skuKey || !skuKey) && r.size === sizeKey
            ? { ...r, available_stock: avail }
            : r
        );
        const total = next.reduce((sum, r) => sum + r.available_stock, 0);
        setLiveStock(total);
        return next;
      });
    },
  });

  // Compute stock map specifically for the currently active color
  const colorSizeStockMap = useMemo(() => {
    const map: Record<string, number> = {};
    if (!hasInventoryRows || variantRows.length === 0) return map;

    const activeSku = activeColor?.sku?.trim();
    const activeColorName = activeColor?.name.trim().toLowerCase();

    const matchedRows = variantRows.filter((r) => {
      if (activeSku && r.sku === activeSku) return true;
      if (activeColorName && r.color_name.trim().toLowerCase() === activeColorName) {
        return true;
      }
      return false;
    });

    const rowsToUse = matchedRows.length > 0 ? matchedRows : variantRows;
    for (const r of rowsToUse) {
      const sz = r.size.trim().toUpperCase();
      map[sz] = (map[sz] ?? 0) + Math.max(0, r.available_stock);
    }
    return map;
  }, [hasInventoryRows, variantRows, activeColor]);

  const activeColorTotalStock = useMemo(() => {
    if (!hasInventoryRows) return liveStock;
    return Object.values(colorSizeStockMap).reduce((sum, q) => sum + q, 0);
  }, [hasInventoryRows, colorSizeStockMap, liveStock]);

  const getSizeStock = (size: ProductSize): number => {
    if (hasInventoryRows) {
      return colorSizeStockMap[size] ?? 0;
    }
    return liveStock;
  };

  const activeSelectedSize: ProductSize | null =
    selectedSize && (!hasInventoryRows || getSizeStock(selectedSize) > 0)
      ? selectedSize
      : null;

  const selectedSizeStock = activeSelectedSize
    ? getSizeStock(activeSelectedSize)
    : activeColorTotalStock;
  const isSelectedSizeSoldOut =
    activeSelectedSize !== null && selectedSizeStock <= 0;
  const isOutOfStock =
    liveStatus === 'OUT_OF_STOCK' ||
    activeColorTotalStock <= 0 ||
    isSelectedSizeSoldOut;
  const isLowStock =
    !isOutOfStock &&
    (liveStatus === 'LOW_STOCK' ||
      (selectedSizeStock > 0 && selectedSizeStock <= 5));

  const requiresColor = availableColors.length > 1;
  const requiresSize = colorSizes.length > 0;
  const isSelectionValid =
    (!requiresColor || activeColor !== null) &&
    (!requiresSize || activeSelectedSize !== null) &&
    !isSelectedSizeSoldOut;

  const maxAllowedQty = Math.max(1, Math.min(5, selectedSizeStock || 5));

  const handleSelectColor = (color: ProductColorOption) => {
    if (onColorChange) {
      onColorChange(color);
    } else {
      setInternalColor(color);
    }
    if (colorError) setColorError(false);
  };

  const handleSelectSize = (size: ProductSize) => {
    if (getSizeStock(size) <= 0) return;
    setSelectedSize(size);
    const maxForSize = Math.max(1, Math.min(5, getSizeStock(size)));
    if (quantity > maxForSize) setQuantity(maxForSize);
    if (sizeError) setSizeError(false);
  };

  const incrementQty = () => {
    if (quantity < maxAllowedQty) {
      setQuantity((prev) => prev + 1);
    }
  };

  const decrementQty = () => {
    if (quantity > 1) {
      setQuantity((prev) => prev - 1);
    }
  };

  const handleCheckPincode = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPin = pincode.trim();
    if (!isValidIndianPincode(cleanPin)) {
      setShippingQuote(
        calculateShippingEstimate({
          pincode: cleanPin,
          merchandiseSubtotalAfterDiscount: product.basePrice * quantity,
          weightGrams: (product.weightGrams || 450) * quantity,
          freeShippingThreshold,
          maxShippingCap,
        })
      );
      return;
    }

    setIsCheckingPincode(true);
    try {
      const supabase = getSupabaseBrowserClient();
      if (supabase) {
        const { data, error } = await supabase.rpc('calculate_shipping_quote', {
          p_pincode: cleanPin,
          p_merchandise_subtotal: product.basePrice * quantity,
          p_weight_grams: (product.weightGrams || 450) * quantity,
        });
        if (!error && data && typeof data === 'object') {
          setShippingQuote(data as ShippingQuoteResult);
          return;
        }
      }
      setShippingQuote(
        calculateShippingEstimate({
          pincode: cleanPin,
          merchandiseSubtotalAfterDiscount: product.basePrice * quantity,
          weightGrams: (product.weightGrams || 450) * quantity,
          freeShippingThreshold,
          maxShippingCap,
        })
      );
    } finally {
      setIsCheckingPincode(false);
    }
  };

  const handleAddToCart = async () => {
    if (isOutOfStock) return;

    if (requiresColor && !activeColor) {
      setColorError(true);
      toast.error('Color Selection Required', {
        description: 'Please select a shade before adding to your bag.',
      });
      return;
    }

    if (requiresSize && !activeSelectedSize) {
      setSizeError(true);
      toast.error('Size Selection Required', {
        description: 'Please select a size before adding to your bag.',
      });
      return;
    }

    if (activeSelectedSize && getSizeStock(activeSelectedSize) <= 0) {
      toast.error('Size Out of Stock', {
        description: `Size ${activeSelectedSize} is currently out of stock.`,
      });
      return;
    }

    const activeImage =
      activeColor?.images?.[0] || product.images[0] || '';
    const activeGst =
      product.gstRate ?? (product.basePrice > 1000 ? 12 : 5);

    setIsAdding(true);
    try {
      addItem({
        productId: product.id,
        productSlug: product.slug,
        name: product.name,
        sku: activeColor?.sku || product.sku || product.id,
        price: product.basePrice,
        originalPrice: product.originalPrice,
        gstRate: activeGst,
        image: activeImage,
        selectedSize: activeSelectedSize || (colorSizes[0] ?? 'M'),
        selectedColor: activeColor?.name || product.colorName || 'Classic',
        colorHex: activeColor?.hex || product.colorHex || '#141413',
        quantity,
        maxStock: selectedSizeStock || activeColorTotalStock || 5,
      });
    } finally {
      setIsAdding(false);
    }
  };

  const handleToggleWishlist = () => {
    const activeImage =
      activeColor?.images?.[0] || product.images[0] || '';
    toggleWishlist({
      id: product.id,
      productId: product.id,
      name: product.name,
      slug: product.slug,
      basePrice: product.basePrice,
      originalPrice: product.originalPrice,
      images: activeColor?.images?.length ? activeColor.images : product.images,
      image: activeImage,
      categoryName: product.categoryName,
      stockStatus: product.stockStatus,
    });
  };

  const formattedThreshold = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(freeShippingThreshold || 1500);

  return (
    <div className="space-y-6">
      {/* Stock Availability Status */}
      <div className="flex items-center gap-2 text-xs">
        {isOutOfStock ? (
          <span className="inline-flex items-center gap-1.5 font-medium text-rose-700 bg-rose-50 px-2.5 py-1 border border-rose-200">
            <span className="h-1.5 w-1.5 rounded-full bg-rose-600" />
            {isSelectedSizeSoldOut
              ? `Size ${activeSelectedSize} Currently Out of Stock`
              : 'Currently Out of Stock'}
          </span>
        ) : isLowStock ? (
          <span className="inline-flex items-center gap-1.5 font-medium text-amber-800 bg-amber-50 px-2.5 py-1 border border-amber-200">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-600 animate-pulse" />
            Only {selectedSizeStock} left
            {activeSelectedSize ? ` in size ${activeSelectedSize}` : ''}
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 font-medium text-emerald-800 bg-emerald-50 px-2.5 py-1 border border-emerald-200">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
            In Stock ({activeSelectedSize ? `${selectedSizeStock} available` : 'Ready to Ship'})
          </span>
        )} 
      </div>

      {/* Color Selection Section */}
      {availableColors.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <label className="text-[11px] font-semibold tracking-[0.14em] uppercase text-[#141413]">
              Color{' '}
              {activeColor && (
                <span className="text-[#9E8975] ml-1">({activeColor.name})</span>
              )}
            </label>
            {requiresColor && !activeColor && (
              <span className="text-[11px] text-amber-700 font-medium">
                Select a shade
              </span>
            )}
          </div>

          <div
            role="radiogroup"
            aria-label="Available colors"
            className="flex flex-wrap gap-2"
          >
            {availableColors.map((color) => {
              const isSelected = activeColor?.name === color.name;
              return (
                <button
                  key={color.name}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => handleSelectColor(color)}
                  className={`group flex items-center gap-2 px-3 py-2 min-h-[40px] border text-xs font-medium transition-all duration-150 cursor-pointer ${isSelected
                    ? 'border-[#141413] text-[#141413]  shadow-xs'
                    : 'border-[#E8E5DF] text-[#141413] hover:border-[#141413]'
                    }`}
                >
                  <span
                    className="h-3.5 w-3.5 rounded-full border border-black/20 shrink-0"
                    style={{ backgroundColor: color.hex }}
                    aria-hidden="true"
                  />
                  <span>{color.name}</span>
                </button>
              );
            })}
          </div>

          {colorError && (
            <div
              role="alert"
              className="flex items-center gap-1.5 text-xs text-rose-600 font-normal pt-1"
            >
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              <span>Please select a color before adding to bag.</span>
            </div>
          )}
        </div>
      )}

      {/* Size Selection Section */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <label className="text-[11px] font-semibold tracking-[0.14em] uppercase text-[#141413]">
            Select Size{' '}
            {activeSelectedSize && (
              <span className="text-[#9E8975] ml-1">({activeSelectedSize})</span>
            )}
          </label>
          {productSizeGuide && (
            <button
              type="button"
              onClick={() => setIsSizeGuideOpen(true)}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#55534E] hover:text-[#141413] underline transition-colors cursor-pointer"
            >
              <Ruler className="h-3.5 w-3.5 stroke-[1.5]" />
              <span>Size Guide</span>
            </button>
          )}
        </div>

        <div
          role="radiogroup"
          aria-label="Available sizes"
          className="flex flex-wrap gap-2"
        >
          {colorSizes.map((size) => {
            const isSelected = activeSelectedSize === size;
            const sizeQty = getSizeStock(size);
            const sizeDisabled = activeColorTotalStock <= 0 || sizeQty <= 0;
            return (
              <button
                key={size}
                type="button"
                role="radio"
                aria-checked={isSelected}
                disabled={sizeDisabled}
                onClick={() => handleSelectSize(size)}
                title={
                  sizeDisabled
                    ? `${size} Out of stock`
                    : `${size} (${sizeQty} in stock)`
                }
                className={`min-w-[50px] h-11 px-3 text-xs font-medium uppercase border transition-all duration-150 ${isSelected
                  ? 'border-[#141413] bg-[#141413] text-[#FBFBF9] shadow-xs'
                  : 'border-[#E8E5DF] bg-[#FFFFFF] text-[#141413] hover:border-[#141413]'
                  } ${sizeDisabled
                    ? 'opacity-40 cursor-not-allowed line-through bg-[#F4F1EA]'
                    : 'cursor-pointer'
                  }`}
              >
                {size}
              </button>
            );
          })}
        </div>

        {sizeError && (
          <div
            role="alert"
            className="flex items-center gap-1.5 text-xs text-rose-600 font-normal pt-1"
          >
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            <span>Please select your size before adding to bag.</span>
          </div>
        )}
      </div>

      {/* Quantity & Actions Row */}
      <div className="space-y-4 pt-2">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="grid min-w-0 grid-cols-[7rem_minmax(0,1fr)_minmax(0,1fr)] items-center gap-1.5 sm:contents">
            <div className="flex h-12 w-28 shrink-0 items-center border border-[#E8E5DF] bg-[#FFFFFF] sm:w-auto">
              <button
                type="button"
                onClick={decrementQty}
                disabled={quantity <= 1 || isOutOfStock}
                aria-label="Decrease quantity"
                className="h-full w-11 shrink-0 cursor-pointer text-base text-[#55534E] transition-colors hover:text-[#141413] disabled:cursor-not-allowed disabled:opacity-30 sm:w-10"
              >
                −
              </button>
              <span
                className="w-6 shrink-0 text-center text-xs font-semibold text-[#141413] sm:w-9"
                aria-live="polite"
              >
                {quantity}
              </span>
              <button
                type="button"
                onClick={incrementQty}
                disabled={quantity >= maxAllowedQty || isOutOfStock}
                aria-label="Increase quantity"
                className="h-full w-11 shrink-0 cursor-pointer text-base text-[#55534E] transition-colors hover:text-[#141413] disabled:cursor-not-allowed disabled:opacity-30 sm:w-10"
              >
                +
              </button>
            </div>

            <button
              type="button"
              onClick={handleToggleWishlist}
              aria-label={
                isWishlisted ? 'Remove from Wishlist' : 'Add to Wishlist'
              }
              className={`sm:hidden flex h-12 min-w-0 items-center justify-center gap-1 border px-1 text-[10px] transition-colors sm:flex-1 sm:gap-2 sm:px-4 sm:text-xs ${isWishlisted
                ? 'border-[#141413] bg-[#141413] text-white'
                : 'border-[#E8E5DF] bg-[#FFFFFF] text-[#141413] hover:border-[#141413]'
                }`}
            >
              <Heart
                className={`h-3.5 w-3.5 shrink-0 stroke-[1.5] sm:h-4 sm:w-4 ${isWishlisted ? 'fill-current' : ''
                  }`}
              />
              <span className="truncate text-[9px] font-medium uppercase tracking-[0.08em] sm:text-[11px] sm:tracking-[0.14em]">
                {isWishlisted ? 'Wishlisted' : 'Wishlist'}
              </span>
            </button>
            <ProductShare
              productName={product.name}
              productSlug={product.slug}
              description={product.description}
              className="sm:hidden flex h-12 min-w-0 items-center justify-center gap-1 border border-[#E8E5DF] bg-[#FFFFFF] px-1 text-[10px] text-[#141413] transition-colors hover:border-[#141413] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] sm:flex-1 sm:gap-2 sm:px-4 sm:text-xs"
            />
          </div>

          <div className="w-full sm:flex-1">
            <Button
              type="button"
              variant="primary"
              size="lg"
              fullWidth
              disabled={isOutOfStock || !isSelectionValid}
              isLoading={isAdding}
              loadingText="Adding to Bag..."
              onClick={handleAddToCart}
              leftIcon={<ShoppingBag className="h-4 w-4 stroke-[1.5]" />}
            >
              {isOutOfStock
                ? 'Currently Out of Stock'
                : !isSelectionValid
                  ? 'Select Color & Size'
                  : 'Add to Bag'}
            </Button>
          </div>

          <button
            type="button"
            onClick={handleToggleWishlist}
            aria-label={isWishlisted ? 'Remove from Wishlist' : 'Add to Wishlist'}
            className={`hidden sm:flex h-12 w-12 shrink-0 items-center justify-center border transition-colors cursor-pointer ${isWishlisted
              ? 'border-[#141413] bg-[#141413] text-white'
              : 'border-[#E8E5DF] bg-[#FFFFFF] text-[#141413] hover:border-[#141413]'
              }`}
          >
            <Heart
              className={`h-4 w-4 stroke-[1.5] ${isWishlisted ? 'fill-current' : ''}`}
            />
          </button>
          <ProductShare
            productName={product.name}
            productSlug={product.slug}
            description={product.description}
            compact
            className="hidden sm:flex h-12 w-12 shrink-0 items-center justify-center border border-[#E8E5DF] bg-[#FFFFFF] text-[#141413] transition-colors hover:border-[#141413] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413]"
          />
        </div>

        {/* Live Delivery & Pincode Shipping Estimator */}
        {/* <div className="border border-[#E8E5DF] bg-[#FAF8F5] p-4 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-medium text-[#141413]">
            <Truck className="h-4 w-4 text-[#9E8975]" />
            <span>Check Delivery &amp; Shipping Rate by PIN Code</span>
          </div>
          <form onSubmit={handleCheckPincode} className="flex gap-2">
            <div className="relative flex-1">
              <MapPin className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#706E6B]" />
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={pincode}
                onChange={(e) => {
                  setPincode(e.target.value.replace(/\D/g, '').slice(0, 6));
                  if (shippingQuote) setShippingQuote(null);
                }}
                placeholder="Enter 6-digit PIN code (e.g. 400013)"
                aria-label="Delivery PIN code"
                className="w-full h-10 pl-8 pr-3 border border-[#E8E5DF] bg-white text-xs text-[#141413] placeholder-[#706E6B] focus:border-[#141413] focus:outline-hidden"
              />
            </div>
            <button
              type="submit"
              disabled={isCheckingPincode || pincode.length === 0}
              className="px-4 h-10 bg-[#141413] text-white text-xs font-medium tracking-wider uppercase hover:bg-[#2E2C29] disabled:opacity-40 transition-colors cursor-pointer shrink-0"
            >
              {isCheckingPincode ? 'Checking...' : 'Check'}
            </button>
          </form>

          {shippingQuote && (
            <div
              className={`text-xs pt-1 ${
                shippingQuote.valid && shippingQuote.isServiceable
                  ? 'text-[#141413]'
                  : 'text-rose-700'
              }`}
            >
              {shippingQuote.valid && shippingQuote.isServiceable ? (
                <p>
                  Delivery to <strong>{shippingQuote.stateName}</strong> ({shippingQuote.pincode}):{' '}
                  {shippingQuote.qualifiesForFreeShipping ? (
                    <span className="font-semibold text-emerald-700">
                      FREE Shipping (Order ≥ {formattedThreshold})
                    </span>
                  ) : (
                    <span>
                      <strong>₹{shippingQuote.shippingFee}</strong>{' '}
                      <span className="text-[#706E6B]">
                        (Free shipping on orders {formattedThreshold} &amp; above)
                      </span>
                    </span>
                  )}
                </p>
              ) : (
                <p>{shippingQuote.error || 'Delivery unavailable for this PIN code.'}</p>
              )}
            </div>
          )}
        </div> */}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#E8E5DF] text-xs text-[#55534E]">
          <div className="flex items-center gap-1.5">
            <Check className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
            <span>Free Shipping on Orders ≥ {formattedThreshold}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Check className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
            <span>Size Exchange &amp; Defect-Only Return Policy</span>
          </div>
        </div>
      </div>

      <SizeGuideModal
        isOpen={isSizeGuideOpen}
        onClose={() => setIsSizeGuideOpen(false)}
        productId={product.id}
        categorySlug={product.categoryId}
        productName={product.name}
        initialGuide={productSizeGuide}
      />
    </div>
  );
}
