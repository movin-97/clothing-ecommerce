'use client';

// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Admin Category Edit Portal (/admin/categories/[categoryId]/edit)
// Dedicated full-page route conforming to modal restriction policy.
// ==============================================================================

import React, { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  UploadCloud,
  X,
  CheckCircle2,
} from 'lucide-react';
import { AdminPageHeader, InlineAlert, ErrorState } from '@/components/admin';
import { useStaffAuth } from '@/features/admin/context/StaffAuthContext';
import { AccessDenied } from '@/features/admin/components/AccessDenied';
import {
  fetchAdminCategoryById,
  updateAdminCategory,
  uploadProductMedia,
  type AdminCategoryFormData,
} from '@/features/admin/services/admin-catalog-service';
import { useToast } from '@/components/shared';

export default function AdminEditCategoryPage() {
  const params = useParams();
  const router = useRouter();
  const { toast } = useToast();
  const { hasPermission, isSuperAdmin } = useStaffAuth();
  const categoryId = params.categoryId as string;
  const fileInputRef = useRef<HTMLInputElement>(null);

  const canManage = isSuperAdmin || hasPermission('CATEGORY_MANAGE') || hasPermission('PRODUCT_CREATE');

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [image, setImage] = useState('');
  const [imageError, setImageError] = useState(false);
  const [sortOrder, setSortOrder] = useState<number>(0);
  const [isActive, setIsActive] = useState<boolean>(true);

  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [formError, setFormError] = useState<string | null>(null);

  const handleRetry = () => {
    setIsLoading(true);
    setLoadError(null);
    fetchAdminCategoryById(categoryId)
      .then((data) => {
        if (!data) {
          setLoadError(`Category "${categoryId}" not found.`);
        } else {
          setName(data.name);
          setSlug(data.slug);
          setDescription(data.description || '');
          setImage(data.image || '');
          setImageError(false);
          setSortOrder(data.sortOrder);
          setIsActive(data.isActive);
        }
        setIsLoading(false);
      })
      .catch((err) => {
        console.error('[AdminEditCategory] Retry load error:', err);
        setLoadError('Failed to load category.');
        setIsLoading(false);
      });
  };

  useEffect(() => {
    let isMounted = true;
    fetchAdminCategoryById(categoryId)
      .then((data) => {
        if (!isMounted) return;
        if (!data) {
          setLoadError(`Category "${categoryId}" not found.`);
        } else {
          setName(data.name);
          setSlug(data.slug);
          setDescription(data.description || '');
          setImage(data.image || '');
          setImageError(false);
          setSortOrder(data.sortOrder);
          setIsActive(data.isActive);
        }
        setIsLoading(false);
      })
      .catch((err) => {
        if (!isMounted) return;
        console.error('[AdminEditCategory] Initial load error:', err);
        setLoadError('Failed to load category from database.');
        setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [categoryId]);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    setFormError(null);
    setImageError(false);
    try {
      const publicUrl = await uploadProductMedia(file);
      setImage(publicUrl);
      toast.success('Category banner updated.');
    } catch (err: unknown) {
      console.error('[AdminEditCategory] Upload error:', err);
      const msg = err instanceof Error ? err.message : 'Upload failed';
      setFormError(msg);
      toast.error(msg);
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!name.trim()) {
      setFormError('Category Name is required.');
      return;
    }
    if (!slug.trim()) {
      setFormError('Category Slug is required.');
      return;
    }

    const payload: AdminCategoryFormData = {
      name: name.trim(),
      slug: slug.trim().toLowerCase(),
      description: description.trim() || undefined,
      image: image.trim() || undefined,
      sortOrder,
      isActive,
    };

    setIsSubmitting(true);
    try {
      await updateAdminCategory(categoryId, payload);
      toast.success(`Category "${name}" updated successfully.`);
      router.push(`/admin/categories/${categoryId}`);
    } catch (err: unknown) {
      console.error('[AdminEditCategory] Update error:', err);
      const msg = err instanceof Error ? err.message : 'Failed to update category';
      setFormError(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!canManage) {
    return <AccessDenied message="You do not have permission to modify categories." />;
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-10 w-64 bg-white border border-[#E8E5DF] animate-pulse" />
        <div className="h-64 bg-white border border-[#E8E5DF] animate-pulse" />
      </div>
    );
  }

  if (loadError) {
    return (
      <ErrorState
        title="Unable to Load Category"
        message={loadError}
        onRetry={handleRetry}
      />
    );
  }

  return (
    <div className="space-y-8 pb-16">
      {/* Page Header */}
      <AdminPageHeader
        title={`Edit Category: ${name}`}
        subtitle={`URL Path: /category/${slug} | Identifier: ${categoryId}`}
        breadcrumbs={[
          { label: 'Catalog', href: '/admin/products' },
          { label: 'Categories', href: '/admin/categories' },
          { label: name, href: `/admin/categories/${categoryId}` },
          { label: 'Edit' },
        ]}
        actions={
          <div className="flex items-center gap-3">
            <Link
              href={`/admin/categories/${categoryId}`}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs border border-[#E8E5DF] text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to Details</span>
            </Link>

            <button
              type="button"
              disabled={isSubmitting}
              onClick={handleSubmit}
              data-testid="edit-category-btn"
              aria-label="Update Category"
              className="px-5 py-2 bg-[#141413] text-white text-xs uppercase tracking-wider font-medium hover:bg-[#9E8975] transition-colors disabled:opacity-50 inline-flex items-center gap-2"
            >
              {isSubmitting ? (
                <span>Saving...</span>
              ) : (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>Update Category</span>
                </>
              )}
            </button>
          </div>
        }
      />

      {formError && (
        <InlineAlert variant="error" title="Validation Error">
          {formError}
        </InlineAlert>
      )}

      {/* Main Grid: Form Left, Media Right */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Form: 2 cols */}
        <div className="lg:col-span-2 space-y-6">
          <div className="border border-[#E8E5DF] bg-white p-6 space-y-5">
            <h3 className="font-serif text-base text-[#141413] pb-3 border-b border-[#E8E5DF]">
              Category Specifications
            </h3>

            <div className="space-y-4">
              <div>
                <label htmlFor="edit-category-name" className="block text-[11px] font-medium uppercase tracking-wider text-[#141413] mb-1.5">
                  Category Name <span className="text-red-600">*</span>
                </label>
                <input
                  id="edit-category-name"
                  name="name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full text-xs border border-[#E8E5DF] bg-white px-3 py-2.5 text-[#141413] focus:border-[#141413] focus:outline-none"
                  required
                />
              </div>

              <div>
                <label htmlFor="edit-category-slug" className="block text-[11px] font-medium uppercase tracking-wider text-[#141413] mb-1.5">
                  URL Slug <span className="text-red-600">*</span>
                </label>
                <input
                  id="edit-category-slug"
                  name="slug"
                  type="text"
                  value={slug}
                  onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/\s+/g, '-'))}
                  className="w-full font-mono text-xs border border-[#E8E5DF] bg-[#FBFBF9] px-3 py-2.5 text-[#141413] focus:border-[#141413] focus:outline-none"
                  required
                />
                <p className="text-[10px] text-[#706E6B] mt-1">Storefront routing path: /category/{slug}</p>
              </div>

              <div>
                <label htmlFor="edit-category-description" className="block text-[11px] font-medium uppercase tracking-wider text-[#141413] mb-1.5">
                  Editorial Description
                </label>
                <textarea
                  id="edit-category-description"
                  name="description"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full text-xs border border-[#E8E5DF] bg-white px-3 py-2.5 text-[#141413] focus:border-[#141413] focus:outline-none resize-y"
                />
              </div>

              <div className="pt-2">
                <div>
                  <label htmlFor="edit-category-sort-order" className="block text-[11px] font-medium uppercase tracking-wider text-[#141413] mb-1.5">
                    Sort Display Priority
                  </label>
                  <input
                    id="edit-category-sort-order"
                    name="sortOrder"
                    type="number"
                    value={sortOrder}
                    onChange={(e) => setSortOrder(parseInt(e.target.value) || 0)}
                    className="w-full text-xs border border-[#E8E5DF] bg-white px-3 py-2 text-[#141413] focus:border-[#141413] focus:outline-none"
                  />
                  <p className="text-[10px] text-[#706E6B] mt-1">Lower numbers display first in header navigation.</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Form: 1 col (Media & Active) */}
        <div className="space-y-6">
          {/* Category Banner Image */}
          <div className="border border-[#E8E5DF] bg-white p-6 space-y-4">
            <h3 className="font-serif text-base text-[#141413] pb-3 border-b border-[#E8E5DF] flex items-center justify-between">
              <span>Category Hero Banner</span>
              <span className="text-[10px] text-[#9E8975] uppercase">16:9 or 3:4</span>
            </h3>

            {image && !imageError ? (
              <div className="relative aspect-video w-full bg-[#F4F1EA] border border-[#E8E5DF] overflow-hidden group">
                <Image
                  src={image}
                  alt="Category Hero"
                  fill
                  sizes="320px"
                  loading="eager"
                  className="object-cover"
                  unoptimized={true}
                  onError={() => setImageError(true)}
                />
                <button
                  type="button"
                  aria-label="Remove category image"
                  onClick={() => { setImage(''); setImageError(false); }}
                  className="absolute top-2 right-2 p-1.5 bg-white/90 text-[#141413] hover:bg-white shadow-xs cursor-pointer z-10"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : image && imageError ? (
              <div className="aspect-video w-full border border-dashed border-[#E8E5DF] bg-[#FBFBF9] flex flex-col items-center justify-center p-4 text-center relative">
                <p className="text-xs text-amber-700 font-medium">Image could not be loaded from URL</p>
                <p className="text-[10px] text-[#706E6B] mt-0.5">Please verify the URL or upload an image file</p>
                <button
                  type="button"
                  onClick={() => { setImage(''); setImageError(false); }}
                  className="mt-2 text-xs text-red-600 underline cursor-pointer"
                >
                  Clear URL
                </button>
              </div>
            ) : (
              <div
                onClick={() => fileInputRef.current?.click()}
                className="aspect-video w-full border-2 border-dashed border-[#E8E5DF] hover:border-[#9E8975] bg-[#FBFBF9] hover:bg-[#F4F1EA]/50 flex flex-col items-center justify-center p-6 text-center cursor-pointer transition-colors"
              >
                <UploadCloud className={`h-8 w-8 text-[#9E8975] mb-2 ${isUploading ? 'animate-bounce' : ''}`} />
                <p className="text-xs font-medium text-[#141413]">
                  {isUploading ? 'Uploading to storage...' : 'Upload Replacement Image'}
                </p>
                <p className="text-[10px] text-[#706E6B] mt-1">JPEG, PNG, WebP up to 10MB</p>
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              aria-label="Upload category banner image"
              accept="image/jpeg,image/png,image/webp,image/avif"
              onChange={handleImageUpload}
              className="hidden"
            />

            <div>
              <label htmlFor="edit-category-image-url" className="block text-[10px] uppercase font-semibold text-[#706E6B] mb-1">
                Image URL:
              </label>
              <input
                id="edit-category-image-url"
                name="image"
                type="url"
                value={image}
                onChange={(e) => {
                  setImage(e.target.value);
                  setImageError(false);
                }}
                className="w-full text-xs border border-[#E8E5DF] bg-white px-2.5 py-1.5 text-[#141413]"
              />
            </div>
          </div>

          {/* Status Settings */}
          <div className="border border-[#E8E5DF] bg-white p-6 space-y-4">
            <h3 className="font-serif text-base text-[#141413] pb-3 border-b border-[#E8E5DF]">
              Publishing State
            </h3>

            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                aria-label="Active Category"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="h-4 w-4 accent-[#141413]"
              />
              <div>
                <span className="text-xs font-medium text-[#141413]">Active Category</span>
                <p className="text-[10px] text-[#706E6B]">Visible in customer storefront navigation</p>
              </div>
            </label>
          </div>
        </div>
      </div>
    </div>
  );
}
