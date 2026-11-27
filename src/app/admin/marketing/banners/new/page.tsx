'use client';

// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Dedicated Full-Page Banner Creation Portal (/admin/marketing/banners/new)
// Conforms strictly to modal restriction policy.
// ==============================================================================

import React, { useState, useRef } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import {
  Image as ImageIcon,
  ArrowLeft,
  Save,
  UploadCloud,
  X,
  Layers,
  Link2,
} from 'lucide-react';
import { AdminPageHeader, InlineAlert } from '@/components/admin';
import { PermissionGuard } from '@/features/admin';
import { useStaffAuth } from '@/features/admin/context/StaffAuthContext';
import { uploadProductMedia } from '@/features/admin/services/admin-catalog-service';
import {
  createAdminBanner,
  type CreateBannerPayload,
} from '@/features/admin/services/admin-marketing-service';
import { Button, Input, Select, toast } from '@/components/shared';

function isValidImageUrl(stringUrl: string): boolean {
  if (!stringUrl || typeof stringUrl !== 'string') return false;
  const trimmed = stringUrl.trim();
  if (trimmed.startsWith('/') || trimmed.startsWith('data:image/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export default function AdminNewBannerPage() {
  const router = useRouter();
  const { staffUser } = useStaffAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [title, setTitle] = useState<string>('');
  const [imageUrl, setImageUrl] = useState<string>('');
  const [imageError, setImageError] = useState<boolean>(false);
  const [mobileImageUrl, setMobileImageUrl] = useState<string>('');
  const [altText, setAltText] = useState<string>('');
  const [destinationUrl, setDestinationUrl] = useState<string>('/');
  const [displayOrder, setDisplayOrder] = useState<string>('0');
  const [isActive, setIsActive] = useState<boolean>(true);

  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const handleImageUrlChange = (val: string) => {
    setImageUrl(val);
    setImageError(false);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    setError(null);
    setImageError(false);

    try {
      const publicUrl = await uploadProductMedia(file);
      setImageUrl(publicUrl);
      toast.success('Hero banner uploaded to Supabase Storage.');
    } catch (err: unknown) {
      console.error('[AdminNewBanner] Upload error:', err);
      const msg = err instanceof Error ? err.message : 'Failed to upload creative asset.';
      setError(msg);
      toast.error('Upload Failed', { description: msg });
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError('Banner title is required.');
      return;
    }

    const cleanImage = imageUrl.trim();
    if (!cleanImage) {
      setError('Hero banner image is required. Please upload an image or provide a valid URL.');
      return;
    }

    if (!isValidImageUrl(cleanImage)) {
      setError('Invalid Image URL format. Please provide a valid HTTP or HTTPS URL (e.g. https://.../image.webp) or upload an image file.');
      return;
    }

    const cleanDest = destinationUrl.trim() || '/';
    const numOrder = Number(displayOrder || '0');

    setIsSubmitting(true);

    try {
      const payload: CreateBannerPayload = {
        title: cleanTitle,
        imageUrl: cleanImage,
        mobileImageUrl: mobileImageUrl.trim() || undefined,
        altText: altText.trim() || cleanTitle,
        destinationUrl: cleanDest,
        displayOrder: isNaN(numOrder) ? 0 : numOrder,
        isActive,
      };

      await createAdminBanner(payload, staffUser?.email);
      toast.success('Banner Published Successfully', {
        description: `Banner "${cleanTitle}" has been saved.`,
      });

      router.push('/admin/marketing/banners');
    } catch (err: unknown) {
      console.error('[AdminNewBanner] Submit error:', err);
      const msg = err instanceof Error ? err.message : 'Failed to create storefront banner.';
      setError(msg);
      toast.error('Creation Failed', { description: msg });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <PermissionGuard permission="MARKETING_MANAGE">
      <div className="space-y-6 max-w-3xl">
        {/* Header */}
        <AdminPageHeader
          title="Create Storefront Merchandising Banner"
          subtitle="Upload high-resolution campaign banner, configure destination URL and carousel order"
          breadcrumbs={[
            { label: 'Operations Cockpit', href: '/admin' },
            { label: 'Marketing & Promos', href: '/admin/marketing' },
            { label: 'Storefront Banners', href: '/admin/marketing/banners' },
            { label: 'New Banner' },
          ]}
          actions={
            <Link
              href="/admin/marketing/banners"
              className="inline-flex items-center gap-2 px-3 py-1.5 border border-[#E8E5DF] text-[#141413] bg-white hover:bg-[#F4F1EA] text-xs font-medium rounded-xs transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5 text-[#9E8975]" />
              <span>Back to Banners</span>
            </Link>
          }
        />

        {error && (
          <InlineAlert variant="error" title="Submission Error">
            {error}
          </InlineAlert>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Card 1: Creative Asset Upload */}
          <div className="bg-white p-6 rounded-xs border border-[#E8E5DF] space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-[#E8E5DF]">
              <ImageIcon className="h-4 w-4 text-[#9E8975]" />
              <h3 className="font-serif text-sm font-semibold text-[#141413]">
                Banner Creative Visual
              </h3>
            </div>

            {imageUrl.trim().length > 0 ? (
              isValidImageUrl(imageUrl) ? (
                imageError ? (
                  <div className="aspect-[21/9] w-full border border-dashed border-[#E8E5DF] bg-[#FBFBF9] rounded-xs flex flex-col items-center justify-center p-4 text-center">
                    <ImageIcon className="h-6 w-6 text-[#9E8975] mb-1.5" />
                    <p className="text-xs text-amber-800 font-medium">Image could not be loaded from this URL</p>
                    <p className="text-[11px] text-[#706E6B] mt-0.5">Please check the image link, CORS policy, or upload an image file instead</p>
                    <button
                      type="button"
                      onClick={() => handleImageUrlChange('')}
                      className="mt-2 text-xs text-red-600 hover:text-red-800 underline cursor-pointer"
                    >
                      Clear URL
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="relative aspect-[21/9] w-full rounded-xs overflow-hidden border border-[#E8E5DF] bg-[#F4F1EA]">
                      <Image
                        src={imageUrl.trim()}
                        alt={altText || title || 'Banner preview'}
                        fill
                        unoptimized
                        className="object-cover"
                        sizes="100vw"
                        onError={() => setImageError(true)}
                      />
                      <button
                        type="button"
                        onClick={() => handleImageUrlChange('')}
                        className="absolute top-2 right-2 bg-[#141413]/80 hover:bg-[#141413] text-white p-1.5 rounded-xs transition-colors z-10"
                        title="Remove Image"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                    <p className="text-[11px] text-[#706E6B] font-mono break-all">
                      Source: {imageUrl.trim()}
                    </p>
                  </div>
                )
              ) : (
                <div className="aspect-[21/9] w-full border border-dashed border-amber-300 bg-amber-50/50 rounded-xs flex flex-col items-center justify-center p-4 text-center">
                  <ImageIcon className="h-6 w-6 text-amber-600 mb-1.5" />
                  <p className="text-xs text-amber-800 font-medium">Incomplete or Invalid Image URL</p>
                  <p className="text-[11px] text-amber-600 mt-0.5">Please provide a valid HTTP or HTTPS URL (e.g. https://.../banner.webp)</p>
                  <button
                    type="button"
                    onClick={() => handleImageUrlChange('')}
                    className="mt-2 text-xs text-red-600 hover:text-red-800 underline cursor-pointer"
                  >
                    Clear Input
                  </button>
                </div>
              )
            ) : (
              <div
                onClick={() => fileInputRef.current?.click()}
                className={`border-2 border-dashed rounded-xs p-8 text-center cursor-pointer transition-colors ${
                  isUploading
                    ? 'border-[#9E8975] bg-[#F4F1EA]'
                    : 'border-[#E8E5DF] hover:border-[#141413] bg-[#FBFBF9]'
                }`}
              >
                <UploadCloud
                  className={`h-8 w-8 text-[#9E8975] mx-auto mb-2 ${
                    isUploading ? 'animate-bounce' : ''
                  }`}
                />
                <p className="text-xs font-medium text-[#141413]">
                  {isUploading ? 'Uploading to Supabase Storage...' : 'Click to Upload Hero Banner Creative'}
                </p>
                <p className="text-[10px] text-[#706E6B] mt-1">
                  Optimal format: 21:9 ratio (e.g. 1920x820px), JPEG or WebP up to 10MB
                </p>
              </div>
            )}

            <input
              type="file"
              ref={fileInputRef}
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileUpload}
              className="hidden"
            />

            <div>
              <label className="block text-xs font-bold text-[#141413] uppercase tracking-wider mb-1.5">
                Direct Image CDN URL (or Upload Above) *
              </label>
              <Input
                value={imageUrl}
                onChange={(e) => handleImageUrlChange(e.target.value)}
                placeholder="https://.../banner-campaign.webp"
                required
              />
              <span className="text-[10px] text-[#706E6B] mt-1 block">
                You can enter or paste any valid HTTP/HTTPS image URL or use the upload box above.
              </span>
            </div>
          </div>

          {/* Card 2: Merchandising Details */}
          <div className="bg-white p-6 rounded-xs border border-[#E8E5DF] space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-[#E8E5DF]">
              <Link2 className="h-4 w-4 text-[#9E8975]" />
              <h3 className="font-serif text-sm font-semibold text-[#141413]">
                Merchandising &amp; Routing
              </h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#141413] uppercase tracking-wider mb-1.5">
                  Banner Title *
                </label>
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Royal Chanderi Festive Drop"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#141413] uppercase tracking-wider mb-1.5">
                  Destination URL *
                </label>
                <Input
                  value={destinationUrl}
                  onChange={(e) => setDestinationUrl(e.target.value)}
                  placeholder="/category/dresses or /collections/festive"
                  required
                />
                <span className="text-[10px] text-[#706E6B] mt-1 block">
                  Relative route on storefront where users land upon clicking.
                </span>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#141413] uppercase tracking-wider mb-1.5">
                  Display Order Priority
                </label>
                <Input
                  type="number"
                  value={displayOrder}
                  onChange={(e) => setDisplayOrder(e.target.value)}
                  placeholder="0"
                  min={0}
                />
                <span className="text-[10px] text-[#706E6B] mt-1 block">
                  Lower numbers display first (e.g. 0 is primary hero banner).
                </span>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#141413] uppercase tracking-wider mb-1.5">
                  Accessibility Alt Text
                </label>
                <Input
                  value={altText}
                  onChange={(e) => setAltText(e.target.value)}
                  placeholder="Model wearing pure mulberry silk Anarkali gown"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#141413] uppercase tracking-wider mb-1.5">
                  Publishing Status
                </label>
                <Select
                  value={isActive ? 'ACTIVE' : 'INACTIVE'}
                  onChange={(e) => setIsActive(e.target.value === 'ACTIVE')}
                >
                  <option value="ACTIVE">Active (Live on Storefront)</option>
                  <option value="INACTIVE">Draft / Staged</option>
                </Select>
              </div>
            </div>
          </div>

          {/* Form Actions */}
          <div className="flex items-center justify-between p-4 bg-[#F4F1EA] rounded-xs border border-[#E8E5DF]">
            <span className="text-xs text-[#706E6B]">
              * Mandatory fields for storefront merchandising banner
            </span>

            <div className="flex items-center gap-3">
              <Button
                variant="outline"
                type="button"
                onClick={() => router.push('/admin/marketing/banners')}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                type="submit"
                disabled={isSubmitting || isUploading}
                className="gap-2"
              >
                <Save className="h-3.5 w-3.5" />
                <span>{isSubmitting ? 'Publishing Banner...' : 'Publish Banner'}</span>
              </Button>
            </div>
          </div>
        </form>
      </div>
    </PermissionGuard>
  );
}
