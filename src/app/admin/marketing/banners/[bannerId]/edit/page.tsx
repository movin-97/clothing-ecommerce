'use client';

// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Edit Storefront Banner (/admin/marketing/banners/[bannerId]/edit)
// ==============================================================================

import React, { useState, useEffect, useRef, use } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Save, Image as ImageIcon, X, UploadCloud } from 'lucide-react';
import { AdminPageHeader, ErrorState } from '@/components/admin';
import { useStaffAuth } from '@/features/admin/context/StaffAuthContext';
import { uploadProductMedia } from '@/features/admin/services/admin-catalog-service';
import {
  fetchAdminBannerById,
  updateAdminBanner,
  type AdminBannerItem,
} from '@/features/admin/services/admin-marketing-service';
import { useToast } from '@/components/shared';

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

interface PageProps {
  params: Promise<{ bannerId: string }>;
}

export default function EditBannerPage({ params }: PageProps) {
  const resolvedParams = use(params);
  const bannerId = resolvedParams.bannerId;

  const router = useRouter();
  const { toast } = useToast();
  const { hasPermission, isSuperAdmin } = useStaffAuth();
  const canManage = isSuperAdmin || hasPermission('MARKETING_MANAGE');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [banner, setBanner] = useState<AdminBannerItem | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Form State
  const [title, setTitle] = useState<string>('');
  const [imageUrl, setImageUrl] = useState<string>('');
  const [imageError, setImageError] = useState<boolean>(false);
  const [mobileImageUrl, setMobileImageUrl] = useState<string>('');
  const [altText, setAltText] = useState<string>('');
  const [destinationUrl, setDestinationUrl] = useState<string>('/');
  const [displayOrder, setDisplayOrder] = useState<number>(0);
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [isActive, setIsActive] = useState<boolean>(true);

  useEffect(() => {
    fetchAdminBannerById(bannerId)
      .then((b) => {
        if (!b) {
          setError('Banner not found.');
        } else {
          setBanner(b);
          setTitle(b.title);
          setImageUrl(b.imageUrl);
          setMobileImageUrl(b.mobileImageUrl || '');
          setAltText(b.altText || '');
          setDestinationUrl(b.destinationUrl);
          setDisplayOrder(b.displayOrder);
          setStartDate(b.startDate ? b.startDate.slice(0, 10) : '');
          setEndDate(b.endDate ? b.endDate.slice(0, 10) : '');
          setIsActive(b.isActive);
        }
        setIsLoading(false);
      })
      .catch((err) => {
        console.error('Failed to load banner:', err);
        setError('Failed to load banner details.');
        setIsLoading(false);
      });
  }, [bannerId]);

  const handleImageUrlChange = (val: string) => {
    setImageUrl(val);
    setImageError(false);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    setImageError(false);

    try {
      const publicUrl = await uploadProductMedia(file);
      setImageUrl(publicUrl);
      toast.success('Hero banner uploaded to Supabase Storage.');
    } catch (err: unknown) {
      console.error('[AdminEditBanner] Upload error:', err);
      const msg = err instanceof Error ? err.message : 'Failed to upload creative asset.';
      toast.error('Upload Failed', { description: msg });
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      toast.error('Banner title is required.');
      return;
    }
    if (!imageUrl.trim()) {
      toast.error('Desktop image URL is required.');
      return;
    }
    if (!isValidImageUrl(imageUrl.trim())) {
      toast.error('Please enter a valid HTTP or HTTPS image URL or upload an image.');
      return;
    }

    setIsSubmitting(true);
    try {
      await updateAdminBanner(bannerId, {
        title: title.trim(),
        imageUrl: imageUrl.trim(),
        mobileImageUrl: mobileImageUrl.trim() || undefined,
        altText: altText.trim() || undefined,
        destinationUrl: destinationUrl.trim() || '/',
        displayOrder,
        startDate: startDate || new Date().toISOString(),
        endDate: endDate || undefined,
        isActive,
      });

      toast.success(`Banner "${title}" updated successfully.`);
      router.push('/admin/marketing/banners');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to update banner';
      toast.error(msg);
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return <div className="p-8 text-center text-[#706E6B]">Loading banner...</div>;
  }

  if (error || !banner) {
    return (
      <ErrorState
        title="Banner Not Found"
        message={error || 'The requested banner does not exist.'}
        onRetry={() => router.push('/admin/marketing/banners')}
      />
    );
  }

  if (!canManage) {
    return (
      <div className="p-8 text-center text-[#706E6B]">
        You do not have permission to edit banners.
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <AdminPageHeader
        title={`Edit Banner: ${banner.title}`}
        subtitle="Manage hero imagery, destination link, and activation schedule."
        breadcrumbs={[
          { label: 'Admin', href: '/admin' },
          { label: 'Marketing', href: '/admin/marketing' },
          { label: 'Banners', href: '/admin/marketing/banners' },
          { label: banner.title, href: `/admin/marketing/banners/${banner.id}/edit` },
        ]}
        actions={
          <Link
            href="/admin/marketing/banners"
            className="inline-flex items-center gap-2 px-3 py-1.5 border border-[#E8E5DF] rounded text-sm text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Banners
          </Link>
        }
      />

      <form onSubmit={handleSubmit} className="bg-white border border-[#E8E5DF] rounded-lg p-6 shadow-sm space-y-6">
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#706E6B] mb-2">
              Banner Title / Headline *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 border border-[#E8E5DF] rounded text-sm text-[#141413] focus:outline-none focus:border-[#141413]"
            />
          </div>

          {/* Visual Banner Preview & Upload */}
          <div className="space-y-3 pt-2">
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#706E6B]">
              Hero Banner Visual *
            </label>

            {imageUrl.trim().length > 0 ? (
              isValidImageUrl(imageUrl) ? (
                imageError ? (
                  <div className="aspect-[21/9] w-full border border-dashed border-[#E8E5DF] bg-[#FBFBF9] rounded flex flex-col items-center justify-center p-4 text-center">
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
                    <div className="relative aspect-[21/9] w-full rounded overflow-hidden border border-[#E8E5DF] bg-[#F4F1EA]">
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
                        className="absolute top-2 right-2 bg-[#141413]/80 hover:bg-[#141413] text-white p-1.5 rounded transition-colors z-10"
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
                <div className="aspect-[21/9] w-full border border-dashed border-amber-300 bg-amber-50/50 rounded flex flex-col items-center justify-center p-4 text-center">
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
                className={`border-2 border-dashed rounded p-6 text-center cursor-pointer transition-colors ${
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
                  {isUploading ? 'Uploading to Supabase Storage...' : 'Click to Upload Replacement Banner'}
                </p>
                <p className="text-[10px] text-[#706E6B] mt-1">
                  Optimal format: 21:9 ratio (e.g. 1920x820px), JPEG, PNG or WebP up to 10MB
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
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#706E6B] mb-1">
                Desktop Image URL (21:9 or landscape) *
              </label>
              <input
                type="text"
                required
                placeholder="https://..."
                value={imageUrl}
                onChange={(e) => handleImageUrlChange(e.target.value)}
                className="w-full px-3 py-2 border border-[#E8E5DF] rounded text-sm text-[#141413] focus:outline-none focus:border-[#141413]"
              />
              <span className="text-[10px] text-[#706E6B] mt-1 block">
                Enter or edit a full HTTP/HTTPS image URL or use the upload button above.
              </span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#706E6B] mb-2">
              Mobile Image URL (Optional portrait 4:5 or 3:4)
            </label>
            <input
              type="url"
              placeholder="https://..."
              value={mobileImageUrl}
              onChange={(e) => setMobileImageUrl(e.target.value)}
              className="w-full px-3 py-2 border border-[#E8E5DF] rounded text-sm text-[#141413] focus:outline-none focus:border-[#141413]"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#706E6B] mb-2">
                Click Destination URL *
              </label>
              <input
                type="text"
                required
                value={destinationUrl}
                onChange={(e) => setDestinationUrl(e.target.value)}
                className="w-full px-3 py-2 border border-[#E8E5DF] rounded text-sm text-[#141413] focus:outline-none focus:border-[#141413]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#706E6B] mb-2">
                Display Order Priority
              </label>
              <input
                type="number"
                min="0"
                value={displayOrder}
                onChange={(e) => setDisplayOrder(parseInt(e.target.value, 10) || 0)}
                className="w-full px-3 py-2 border border-[#E8E5DF] rounded text-sm text-[#141413] focus:outline-none focus:border-[#141413]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#706E6B] mb-2">
                Start Date
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2 border border-[#E8E5DF] rounded text-sm text-[#141413] focus:outline-none focus:border-[#141413]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#706E6B] mb-2">
                End Date (Optional)
              </label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3 py-2 border border-[#E8E5DF] rounded text-sm text-[#141413] focus:outline-none focus:border-[#141413]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#706E6B] mb-2">
              Accessibility Alt Text
            </label>
            <input
              type="text"
              value={altText}
              onChange={(e) => setAltText(e.target.value)}
              className="w-full px-3 py-2 border border-[#E8E5DF] rounded text-sm text-[#141413] focus:outline-none focus:border-[#141413]"
            />
          </div>

          <div className="flex items-center gap-2 pt-2">
            <input
              type="checkbox"
              id="isActive"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="rounded border-[#E8E5DF] text-[#141413] focus:ring-0"
            />
            <label htmlFor="isActive" className="text-sm font-medium text-[#141413] cursor-pointer">
              Banner is Active on Storefront
            </label>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#E8E5DF]">
          <Link
            href="/admin/marketing/banners"
            className="px-4 py-2 border border-[#E8E5DF] rounded text-sm text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] transition-colors"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex items-center gap-2 px-5 py-2 bg-[#141413] text-white text-sm font-medium rounded hover:bg-[#2A2927] transition-colors disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {isSubmitting ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>
    </div>
  );
}
