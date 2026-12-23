// ==============================================================================
// ELAVIN FASHION HUB — Color-Wise Product Image Gallery Pure Helpers
// Single source of truth for:
//   - Independent per-color gallery resolution (never leaks another color's photos)
//   - Default color & storefront product card image selection (same-color hover)
//   - Primary image promotion, reordering, and safe deletion with reassignment
// ==============================================================================

import type { ProductColorOption } from '../types';

function cleanImageUrls(urls: readonly string[] | undefined): string[] {
  if (!Array.isArray(urls)) return [];
  return urls.filter((u): u is string => typeof u === 'string' && u.trim().length > 0);
}

/**
 * Returns the first color that has a non-empty dedicated gallery,
 * or the first available color if none have dedicated galleries yet.
 */
export function resolveDefaultColor(
  colors: readonly ProductColorOption[] | undefined
): ProductColorOption | null {
  if (!Array.isArray(colors) || colors.length === 0) return null;
  const withGallery = colors.find((c) => cleanImageUrls(c.images).length > 0);
  return withGallery ?? colors[0] ?? null;
}

/**
 * Resolves the ordered gallery images for the currently selected color.
 * - If the selected color has its own images -> return them exclusively.
 * - If OTHER colors on the product already have dedicated galleries -> return []
 *   (strict isolation: never silently show Black photos when Red is selected).
 * - Otherwise (legacy product with zero color-specific galleries) -> return legacy images.
 */
export function resolveColorGalleryImages(
  selectedColor: ProductColorOption | null | undefined,
  allColors: readonly ProductColorOption[] | undefined,
  legacyProductImages: readonly string[] | undefined
): string[] {
  const colorImages = cleanImageUrls(selectedColor?.images);
  if (colorImages.length > 0) return colorImages;

  const anyColorHasDedicatedGallery = Array.isArray(allColors)
    ? allColors.some((c) => cleanImageUrls(c.images).length > 0)
    : false;

  if (anyColorHasDedicatedGallery) {
    return [];
  }

  return cleanImageUrls(legacyProductImages);
}

/**
 * Resolves the storefront product card's primary image and optional hover image.
 * Both ALWAYS come from the same color gallery (default color first, legacy fallback).
 */
export function resolveProductCardImages(product: {
  colors?: readonly ProductColorOption[];
  images?: readonly string[];
}): { primary: string | null; secondary: string | null } {
  const defaultColor = resolveDefaultColor(product.colors);
  const colorImgs = cleanImageUrls(defaultColor?.images);
  const source = colorImgs.length > 0 ? colorImgs : cleanImageUrls(product.images);
  return {
    primary: source[0] ?? null,
    secondary: source[1] ?? null,
  };
}

/**
 * Moves the image at `targetIndex` to index 0 so it becomes the Primary/Cover image.
 */
export function promotePrimaryImage(images: readonly string[], targetIndex: number): string[] {
  if (targetIndex <= 0 || targetIndex >= images.length) return [...images];
  const next = [...images];
  const [chosen] = next.splice(targetIndex, 1);
  if (chosen === undefined) return [...images];
  next.unshift(chosen);
  return next;
}

/**
 * Reorders an image within a color gallery immutably.
 */
export function reorderGalleryImage(
  images: readonly string[],
  fromIndex: number,
  toIndex: number
): string[] {
  if (
    fromIndex === toIndex ||
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= images.length ||
    toIndex >= images.length
  ) {
    return [...images];
  }
  const next = [...images];
  const [moved] = next.splice(fromIndex, 1);
  if (moved === undefined) return [...images];
  next.splice(toIndex, 0, moved);
  return next;
}

/**
 * Removes an image from a color gallery. When index 0 (primary) is removed,
 * the next remaining image automatically becomes index 0 (primary).
 */
export function removeGalleryImage(images: readonly string[], index: number): string[] {
  if (index < 0 || index >= images.length) return [...images];
  return images.filter((_, i) => i !== index);
}
