'use client';

import React, { useState, useRef, useEffect } from 'react';
import Image from 'next/image';
import {
  UploadCloud,
  Trash2,
  Star,
  ArrowLeft,
  ArrowRight,
  ImageIcon,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import { Spinner, toast } from '@/components/shared';
import { uploadProductMedia } from '@/features/admin/services/admin-catalog-service';
import {
  promotePrimaryImage,
  removeGalleryImage,
  reorderGalleryImage,
} from '@/features/products/utils/color-gallery';

// Shared configurable gallery capacity (1 Primary + up to 5 Additional = 6 total)
export const MAX_ADDITIONAL_IMAGES_PER_COLOR = 5;
export const MAX_TOTAL_IMAGES_PER_COLOR = 1 + MAX_ADDITIONAL_IMAGES_PER_COLOR;

export interface EditableProductColor {
  id?: string;
  name: string;
  hex: string;
  sku?: string;
  sizes?: string[];
  images?: string[];
  inStock?: boolean;
}

interface ColorWiseGalleryEditorProps {
  colors: EditableProductColor[];
  onColorsChange: (nextColors: EditableProductColor[]) => void;
  onDefaultPrimaryImageChange?: (primaryUrl: string) => void;
  expandedColorKey?: string | null;
  onExpandedColorKeyChange?: (key: string | null) => void;
  legacyImagesCount?: number;
}

function getColorKey(color: EditableProductColor, index: number): string {
  return color.id && color.id.trim() ? color.id : `color-slot-${index}`;
}

function isSafeImageSrc(url: string | undefined | null): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  return (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('/') ||
    trimmed.startsWith('data:image/')
  );
}

/**
 * Compact Accordion Color-Based Product Photography Gallery Manager.
 * - One color gallery expanded at a time (keeps Add/Edit form compact).
 * - Lifted persistent state: collapsing never cancels uploads or loses images.
 * - 1 Primary Image + up to 5 Additional Images (6 total, configurable).
 * - Safe URL guards & per-color error isolation prevent blank-screen crashes.
 */
export function ColorWiseGalleryEditor({
  colors,
  onColorsChange,
  onDefaultPrimaryImageChange,
  expandedColorKey,
  onExpandedColorKeyChange,
  legacyImagesCount = 0,
}: ColorWiseGalleryEditorProps) {
  const [internalExpandedKey, setInternalExpandedKey] = useState<string | null>(() =>
    colors[0] ? getColorKey(colors[0], 0) : null
  );
  const [uploadingByKey, setUploadingByKey] = useState<Record<string, boolean>>({});
  const [errorByKey, setErrorByKey] = useState<Record<string, string | null>>({});
  const [brokenUrls, setBrokenUrls] = useState<Record<string, boolean>>({});

  // Keep latest colors ref so concurrent uploads finishing after collapsing
  // or switching to another color never overwrite sibling color galleries.
  const latestColorsRef = useRef<EditableProductColor[]>(colors);
  useEffect(() => {
    latestColorsRef.current = colors;
  }, [colors]);

  const activeExpandedKey =
    expandedColorKey !== undefined ? expandedColorKey : internalExpandedKey;

  const setExpanded = (key: string | null) => {
    if (onExpandedColorKeyChange) {
      onExpandedColorKeyChange(key);
    } else {
      setInternalExpandedKey(key);
    }
  };

  if (colors.length === 0) {
    return (
      <div className="border border-dashed border-[#E8E5DF] bg-[#FBFBF9] p-4 text-center text-xs text-[#706E6B]">
        Add one or more product colors above to configure color-wise photography galleries.
      </div>
    );
  }

  const anyColorHasImages = colors.some((c) => Array.isArray(c.images) && c.images.length > 0);

  const syncDefaultPrimary = (updatedColors: EditableProductColor[]) => {
    const firstWithImages = updatedColors.find(
      (c) => Array.isArray(c.images) && c.images.length > 0
    );
    if (firstWithImages?.images?.[0] && onDefaultPrimaryImageChange) {
      onDefaultPrimaryImageChange(firstWithImages.images[0]);
    }
  };

  const updateImagesByKey = (colorKey: string, nextImages: string[]) => {
    const current = latestColorsRef.current;
    const updated = current.map((c, idx) =>
      getColorKey(c, idx) === colorKey ? { ...c, images: nextImages } : c
    );
    latestColorsRef.current = updated;
    onColorsChange(updated);
    syncDefaultPrimary(updated);
  };

  const handleSetDefaultColor = (colorIndex: number) => {
    if (colorIndex <= 0 || colorIndex >= colors.length) return;
    const next = [...colors];
    const [chosen] = next.splice(colorIndex, 1);
    if (!chosen) return;
    next.unshift(chosen);
    latestColorsRef.current = next;
    onColorsChange(next);
    if (chosen.images?.[0] && onDefaultPrimaryImageChange) {
      onDefaultPrimaryImageChange(chosen.images[0]);
    }
    toast.success('Default Color Updated', {
      description: `${chosen.name} is now the default storefront cover color.`,
    });
  };

  const uploadSinglePrimary = async (
    colorKey: string,
    colorName: string,
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setErrorByKey((prev) => ({ ...prev, [colorKey]: null }));
    setUploadingByKey((prev) => ({ ...prev, [colorKey]: true }));

    try {
      const url = await uploadProductMedia(file);
      if (!isSafeImageSrc(url)) {
        throw new Error('Uploaded image returned an invalid URL.');
      }
      const latestColor = latestColorsRef.current.find(
        (c, idx) => getColorKey(c, idx) === colorKey
      );
      const existing = Array.isArray(latestColor?.images) ? latestColor.images : [];
      const additional = existing.slice(1, MAX_TOTAL_IMAGES_PER_COLOR);
      updateImagesByKey(colorKey, [url, ...additional]);
      toast.success('Primary Image Uploaded', {
        description: `Updated primary photo for ${colorName}.`,
      });
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Unable to upload primary image. Please retry.';
      setErrorByKey((prev) => ({ ...prev, [colorKey]: message }));
      toast.error('Upload Failed', { description: message });
    } finally {
      setUploadingByKey((prev) => ({ ...prev, [colorKey]: false }));
    }
  };

  const uploadAdditionalImages = async (
    colorKey: string,
    colorName: string,
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (files.length === 0) return;

    const latestColor = latestColorsRef.current.find(
      (c, idx) => getColorKey(c, idx) === colorKey
    );
    const existing = Array.isArray(latestColor?.images) ? latestColor.images : [];
    const remainingSlots = Math.max(0, MAX_TOTAL_IMAGES_PER_COLOR - existing.length);
    if (remainingSlots === 0) {
      setErrorByKey((prev) => ({
        ...prev,
        [colorKey]: `Maximum ${MAX_TOTAL_IMAGES_PER_COLOR} images (1 primary + ${MAX_ADDITIONAL_IMAGES_PER_COLOR} additional) reached for ${colorName}.`,
      }));
      return;
    }

    const toUpload = files.slice(0, remainingSlots);
    setErrorByKey((prev) => ({ ...prev, [colorKey]: null }));
    setUploadingByKey((prev) => ({ ...prev, [colorKey]: true }));

    try {
      const uploadedUrls: string[] = [];
      for (const file of toUpload) {
        const url = await uploadProductMedia(file);
        if (!isSafeImageSrc(url)) {
          throw new Error('Uploaded image returned an invalid URL.');
        }
        uploadedUrls.push(url);
      }
      const freshColor = latestColorsRef.current.find(
        (c, idx) => getColorKey(c, idx) === colorKey
      );
      const freshExisting = Array.isArray(freshColor?.images) ? freshColor.images : [];
      updateImagesByKey(colorKey, [...freshExisting, ...uploadedUrls].slice(0, MAX_TOTAL_IMAGES_PER_COLOR));
      toast.success('Images Uploaded', {
        description: `Added ${uploadedUrls.length} photo(s) to ${colorName}.`,
      });
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Unable to upload images. Please retry.';
      setErrorByKey((prev) => ({ ...prev, [colorKey]: message }));
      toast.error('Upload Failed', { description: message });
    } finally {
      setUploadingByKey((prev) => ({ ...prev, [colorKey]: false }));
    }
  };

  return (
    <div className="space-y-3">
      <div className="pb-2 border-b border-[#E8E5DF]">
        <h4 className="font-serif text-base text-[#141413]">
          Product Photography – Color Galleries
        </h4>
        <p className="text-[11px] text-[#706E6B] mt-0.5">
          Click a color to expand its gallery. Each color supports 1 primary image and up to{' '}
          {MAX_ADDITIONAL_IMAGES_PER_COLOR} additional images ({MAX_TOTAL_IMAGES_PER_COLOR} total).
        </p>
      </div>

      {!anyColorHasImages && legacyImagesCount > 0 && (
        <div className="border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-900">
          This product has <strong>{legacyImagesCount} legacy photo(s)</strong> preserved safely.
          Upload color-specific galleries below to migrate this product to color-based switching.
        </div>
      )}

      <div className="space-y-2">
        {colors.map((color, colorIndex) => {
          const colorKey = getColorKey(color, colorIndex);
          const panelId = `color-gallery-panel-${colorKey}`;
          const isExpanded = activeExpandedKey === colorKey;
          const images = Array.isArray(color.images) ? color.images : [];
          const primaryUrl = images[0] ?? null;
          const additionalImages = images.slice(1);
          const isUploading = Boolean(uploadingByKey[colorKey]);
          const colorError = errorByKey[colorKey] ?? null;
          const isDefaultColor = colorIndex === 0;

          let statusLabel = 'No images';
          let statusClass = 'bg-[#F4F1EA] text-[#706E6B] border-[#E8E5DF]';
          if (isUploading) {
            statusLabel = 'Uploading';
            statusClass = 'bg-blue-50 text-blue-800 border-blue-200';
          } else if (colorError) {
            statusLabel = 'Upload failed';
            statusClass = 'bg-red-50 text-red-700 border-red-200';
          } else if (primaryUrl && images.length >= MAX_TOTAL_IMAGES_PER_COLOR) {
            statusLabel = `${images.length} / ${MAX_TOTAL_IMAGES_PER_COLOR} images`;
            statusClass = 'bg-emerald-50 text-emerald-800 border-emerald-200';
          } else if (primaryUrl) {
            statusLabel = 'Primary Set';
            statusClass = 'bg-emerald-50 text-emerald-800 border-emerald-200';
          }

          return (
            <div
              key={colorKey}
              className="border border-[#E8E5DF] bg-white overflow-hidden"
            >
              {/* Compact Accordion Header */}
              <button
                type="button"
                aria-expanded={isExpanded}
                aria-controls={panelId}
                onClick={() => setExpanded(isExpanded ? null : colorKey)}
                className="w-full flex items-center justify-between gap-2 px-3 py-2.5 text-left hover:bg-[#FBFBF9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#141413] transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="h-4 w-4 rounded-full border border-black/15 shrink-0"
                    style={{ backgroundColor: color.hex }}
                    aria-hidden="true"
                  />
                  {primaryUrl && isSafeImageSrc(primaryUrl) && !brokenUrls[primaryUrl] ? (
                    <div className="relative h-7 w-6 shrink-0 border border-[#E8E5DF] bg-[#F4F1EA] overflow-hidden">
                      <Image
                        src={primaryUrl}
                        alt=""
                        fill
                        sizes="24px"
                        unoptimized
                        className="object-cover"
                        onError={() =>
                          setBrokenUrls((prev) => ({ ...prev, [primaryUrl]: true }))
                        }
                      />
                    </div>
                  ) : null}
                  <div className="min-w-0">
                    <span className="text-xs font-semibold text-[#141413] truncate block">
                      {color.name || `Color ${colorIndex + 1}`}
                      {isDefaultColor ? ' (Default)' : ''}
                    </span>
                    <span className="text-[10px] text-[#706E6B] font-mono">
                      {images.length} / {MAX_TOTAL_IMAGES_PER_COLOR} images
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`hidden sm:inline-flex items-center px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider border ${statusClass}`}
                  >
                    {statusLabel}
                  </span>
                  {isUploading && <Spinner size="sm" />}
                  {isExpanded ? (
                    <ChevronUp className="h-4 w-4 text-[#706E6B]" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-[#706E6B]" />
                  )}
                </div>
              </button>

              {/* Expanded Gallery Body */}
              {isExpanded && (
                <div
                  id={panelId}
                  className="border-t border-[#E8E5DF] bg-[#FBFBF9] p-4 space-y-4"
                >
                  {colorError && (
                    <div
                      role="alert"
                      className="flex items-start justify-between gap-2 border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
                    >
                      <div className="flex items-start gap-2">
                        <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                        <span>{colorError}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setErrorByKey((prev) => ({ ...prev, [colorKey]: null }))
                        }
                        className="inline-flex items-center gap-1 underline text-[11px] shrink-0 cursor-pointer"
                      >
                        <RefreshCw className="h-3 w-3" />
                        Dismiss
                      </button>
                    </div>
                  )}

                  {!isDefaultColor && (
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => handleSetDefaultColor(colorIndex)}
                        className="text-[11px] text-[#55534E] hover:text-[#141413] underline cursor-pointer"
                      >
                        Set as Default Storefront Color
                      </button>
                    </div>
                  )}

                  {/* A. Primary Image Slot */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <h5 className="text-[11px] font-semibold uppercase tracking-wider text-[#141413]">
                        Primary Image
                      </h5>
                      <label className="relative overflow-hidden inline-flex items-center gap-1.5 px-2.5 py-1 bg-white border border-[#141413] text-[#141413] text-[10px] font-medium uppercase tracking-wider hover:bg-[#141413] hover:text-white transition-colors cursor-pointer">
                        {isUploading ? (
                          <Spinner size="sm" />
                        ) : (
                          <UploadCloud className="h-3 w-3" />
                        )}
                        <span>{primaryUrl ? 'Replace Primary' : 'Upload Primary'}</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,image/avif"
                          disabled={isUploading}
                          onChange={(e) => uploadSinglePrimary(colorKey, color.name, e)}
                          className="hidden"
                        />
                      </label>
                    </div>

                    {primaryUrl && isSafeImageSrc(primaryUrl) && !brokenUrls[primaryUrl] ? (
                      <div className="flex items-start gap-3 border border-[#141413] bg-white p-2">
                        <div className="relative h-24 w-[72px] shrink-0 bg-[#F4F1EA] overflow-hidden">
                          <Image
                            src={primaryUrl}
                            alt={`${color.name} primary image`}
                            fill
                            sizes="72px"
                            unoptimized
                            className="object-cover object-top"
                            onError={() =>
                              setBrokenUrls((prev) => ({ ...prev, [primaryUrl]: true }))
                            }
                          />
                        </div>
                        <div className="flex-1 min-w-0 space-y-1.5">
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider bg-[#141413] text-white">
                            <Star className="h-2.5 w-2.5 fill-current" />
                            Primary Cover
                          </span>
                          <p className="text-[11px] text-[#706E6B]">
                            Displayed as the main image when {color.name} is selected.
                          </p>
                          <button
                            type="button"
                            onClick={() =>
                              updateImagesByKey(colorKey, removeGalleryImage(images, 0))
                            }
                            className="inline-flex items-center gap-1 text-[11px] text-red-700 hover:underline cursor-pointer"
                          >
                            <Trash2 className="h-3 w-3" />
                            Remove
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="border border-dashed border-[#E8E5DF] bg-white p-4 text-center text-xs text-[#706E6B]">
                        <ImageIcon className="h-4 w-4 text-[#9E8975] mx-auto mb-1" />
                        <span>No primary image set for {color.name}.</span>
                      </div>
                    )}
                  </div>

                  {/* B. Additional Product Images */}
                  <div className="space-y-2 pt-3 border-t border-[#E8E5DF]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h5 className="text-[11px] font-semibold uppercase tracking-wider text-[#141413]">
                          Additional Product Images ({additionalImages.length}/{MAX_ADDITIONAL_IMAGES_PER_COLOR})
                        </h5>
                        <p className="text-[10px] text-[#706E6B]">
                          Upload up to {MAX_ADDITIONAL_IMAGES_PER_COLOR} additional images for this color.
                        </p>
                      </div>
                      <label className="relative overflow-hidden inline-flex items-center gap-1.5 px-2.5 py-1 bg-white border border-[#E8E5DF] text-[#141413] text-[10px] font-medium uppercase tracking-wider hover:border-[#141413] transition-colors cursor-pointer">
                        <UploadCloud className="h-3 w-3" />
                        <span>Add Images</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,image/avif"
                          multiple
                          disabled={isUploading || images.length >= MAX_TOTAL_IMAGES_PER_COLOR}
                          onChange={(e) => uploadAdditionalImages(colorKey, color.name, e)}
                          className="hidden"
                        />
                      </label>
                    </div>

                    {additionalImages.length > 0 && (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {additionalImages.map((imgUrl, relIdx) => {
                          const absIdx = relIdx + 1;
                          return (
                            <div
                              key={`${imgUrl}-${absIdx}`}
                              className="border border-[#E8E5DF] bg-white p-1 space-y-1"
                            >
                              <div className="relative aspect-[3/4] w-full bg-[#F4F1EA] overflow-hidden">
                                {isSafeImageSrc(imgUrl) && !brokenUrls[imgUrl] ? (
                                  <Image
                                    src={imgUrl}
                                    alt={`${color.name} additional view ${absIdx}`}
                                    fill
                                    sizes="120px"
                                    unoptimized
                                    className="object-cover object-top"
                                    onError={() =>
                                      setBrokenUrls((prev) => ({ ...prev, [imgUrl]: true }))
                                    }
                                  />
                                ) : (
                                  <div className="flex h-full w-full items-center justify-center text-[10px] text-[#706E6B] p-2 text-center">
                                    Image unavailable
                                  </div>
                                )}
                              </div>
                              <div className="flex items-center justify-between gap-0.5">
                                <div className="flex items-center">
                                  <button
                                    type="button"
                                    disabled={absIdx <= 1}
                                    onClick={() =>
                                      updateImagesByKey(
                                        colorKey,
                                        reorderGalleryImage(images, absIdx, absIdx - 1)
                                      )
                                    }
                                    aria-label={`Move ${color.name} image ${absIdx} left`}
                                    className="p-0.5 text-[#706E6B] hover:text-[#141413] disabled:opacity-30 cursor-pointer"
                                  >
                                    <ArrowLeft className="h-3 w-3" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={absIdx >= images.length - 1}
                                    onClick={() =>
                                      updateImagesByKey(
                                        colorKey,
                                        reorderGalleryImage(images, absIdx, absIdx + 1)
                                      )
                                    }
                                    aria-label={`Move ${color.name} image ${absIdx} right`}
                                    className="p-0.5 text-[#706E6B] hover:text-[#141413] disabled:opacity-30 cursor-pointer"
                                  >
                                    <ArrowRight className="h-3 w-3" />
                                  </button>
                                </div>
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateImagesByKey(
                                      colorKey,
                                      promotePrimaryImage(images, absIdx)
                                    )
                                  }
                                  className="text-[9px] font-semibold uppercase text-[#9E8975] hover:text-[#141413] cursor-pointer"
                                  title="Set as Primary Image"
                                >
                                  Primary
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateImagesByKey(
                                      colorKey,
                                      removeGalleryImage(images, absIdx)
                                    )
                                  }
                                  aria-label={`Remove ${color.name} image ${absIdx}`}
                                  className="p-0.5 text-[#706E6B] hover:text-red-700 cursor-pointer"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {primaryUrl && !colorError && !isUploading && (
                    <div className="flex items-center gap-1.5 text-[10px] text-emerald-700 pt-1">
                      <CheckCircle2 className="h-3 w-3" />
                      <span>Gallery ready for {color.name}.</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
