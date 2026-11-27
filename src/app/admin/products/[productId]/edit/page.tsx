'use client';

// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Admin Product Edit Portal (/admin/products/[productId]/edit)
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
  Plus,
  Trash2,
  CheckCircle2,
  HelpCircle,
  RefreshCw,
} from 'lucide-react';
import { AdminPageHeader, InlineAlert, ErrorState } from '@/components/admin';
import { ProductSizeGuideEditor } from '@/components/admin/ProductSizeGuideEditor';
import {
  fetchProductSizeGuideAdmin,
  saveProductSizeGuideAdmin,
  removeProductSizeGuideAdmin,
  type ProductSizeGuideInput,
} from '@/features/size-guides';
import { useStaffAuth } from '@/features/admin/context/StaffAuthContext';
import { AccessDenied } from '@/features/admin/components/AccessDenied';
import {
  fetchAdminProductById,
  updateAdminProduct,
  uploadProductMedia,
  fetchCategoriesForSelect,
  fetchCollectionsForSelect,
  fetchVarietiesForSelect,
  type CategoryOption,
  type CollectionOption,
  type AdminVarietyItem,
  type AdminProductFormData,
  type AdminProductDetail,
} from '@/features/admin/services/admin-catalog-service';
import { useToast } from '@/components/shared';
import { APPROVED_FABRICS, isApprovedFabric, normalizeApprovedFabric } from '@/features/products';

const STANDARD_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];

interface SizeVariantRow {
  size: string;
  selected: boolean;
  availableStock: number;
  safetyStock: number;
}

export default function AdminEditProductPage() {
  const params = useParams();
  const router = useRouter();
  const { toast } = useToast();
  const { hasPermission, isSuperAdmin } = useStaffAuth();
  const productId = params.productId as string;
  const fileInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  const canUpdate = isSuperAdmin || hasPermission('PRODUCT_UPDATE');

  // Page Load State
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Lookups
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [collections, setCollections] = useState<CollectionOption[]>([]);
  const [varieties, setVarieties] = useState<AdminVarietyItem[]>([]);

  // Form State
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [sku, setSku] = useState('');
  const [tagline, setTagline] = useState('');
  const [description, setDescription] = useState('');
  const [categorySlug, setCategorySlug] = useState('');
  const [varietySlug, setVarietySlug] = useState('');
  const [varietyName, setVarietyName] = useState('');
  const [collectionSlug, setCollectionSlug] = useState('');
  const [collectionSlugs, setCollectionSlugs] = useState<string[]>([]);
  const [tags, setTags] = useState<string[]>([]);
  const [newTagInput, setNewTagInput] = useState('');
  const [weightGrams, setWeightGrams] = useState<number>(500);

  // Financials
  const [basePrice, setBasePrice] = useState<string>('');
  const [originalPrice, setOriginalPrice] = useState<string>('');
  const [gstRate, setGstRate] = useState<number>(12);

  // Category Specification
  const [customCategory, setCustomCategory] = useState<string>('');

  // Specs
  const [fabricDetails, setFabricDetails] = useState('');
  const [washCare, setWashCare] = useState('');
  const [origin, setOrigin] = useState('Handcrafted in India');
  const [details, setDetails] = useState<string[]>([]);
  const [newDetailText, setNewDetailText] = useState('');
  const [sizeGuide, setSizeGuide] = useState<ProductSizeGuideInput | null>(null);

  // Visual Assets
  const [primaryImage, setPrimaryImage] = useState('');
  const [primaryImageError, setPrimaryImageError] = useState(false);
  const [galleryImages, setGalleryImages] = useState<string[]>([]);
  const [newGalleryUrl, setNewGalleryUrl] = useState('');
  const [isUploadingPrimary, setIsUploadingPrimary] = useState(false);
  const [isUploadingGallery, setIsUploadingGallery] = useState(false);

  // Colors
  const [colors, setColors] = useState<Array<{ name: string; hex: string; inStock?: boolean }>>([]);
  const [newColorName, setNewColorName] = useState('');
  const [newColorHex, setNewColorHex] = useState('#141413');

  // Size Variants Matrix
  const [variants, setVariants] = useState<SizeVariantRow[]>(
    STANDARD_SIZES.map((size) => ({
      size,
      selected: false,
      availableStock: 0,
      safetyStock: 1,
    }))
  );

  // Flags & Status
  const [status, setStatus] = useState<'DRAFT' | 'PUBLISHED' | 'ARCHIVED'>('PUBLISHED');
  const [isFeatured, setIsFeatured] = useState(false);
  const [isTrending, setIsTrending] = useState(false);

  // Submission State
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Prepopulate Product & Lookups
  const populateData = useCallback(
    (
      productData: AdminProductDetail,
      cats: CategoryOption[],
      cols: CollectionOption[],
      vars: AdminVarietyItem[] = []
    ) => {
      setCategories(cats);
      setCollections(cols);
      setVarieties(vars);

      // Populate form fields
      setName(productData.name);
      setSlug(productData.slug);
      setSku(productData.sku);
      setTagline(productData.tagline || '');
      setDescription(productData.description);
      setCategorySlug(productData.categorySlug || (cats[0]?.slug ?? ''));
      setVarietySlug(productData.varietySlug || '');
      setVarietyName(productData.varietyName || '');
      setCollectionSlug(productData.collectionSlug || '');
      setCollectionSlugs(
        productData.collectionSlugs && productData.collectionSlugs.length > 0
          ? productData.collectionSlugs
          : productData.collectionSlug
          ? [productData.collectionSlug]
          : []
      );
      setTags(productData.tags || []);
      setWeightGrams(productData.weightGrams ?? 500);
      setBasePrice(productData.basePrice.toString());
      setOriginalPrice(productData.originalPrice ? productData.originalPrice.toString() : '');
      setGstRate(productData.gstRate ?? 12);
      setCustomCategory(productData.customCategory || '');
      setFabricDetails(productData.fabricDetails || '');
      setWashCare(productData.washCare || '');
      setOrigin(productData.origin || 'Handcrafted in India');
      setDetails(productData.details || []);
      setPrimaryImage(productData.primaryImage);
      setPrimaryImageError(false);
      setGalleryImages(productData.galleryImages || []);
      setColors(
        productData.colors && productData.colors.length > 0
          ? productData.colors
          : [{ name: 'Ivory', hex: '#F4F1EA', inStock: true }]
      );
      setStatus(productData.status);
      setIsFeatured(productData.isFeatured);
      setIsTrending(productData.isTrending);

      // Populate variant inventory (aggregating across color SKUs when present)
      const existingSizes = new Set(productData.sizes);
      const updatedVariants = STANDARD_SIZES.map((size) => {
        const sizeRows = productData.inventoryBreakdown.filter((i) => i.size === size);
        const totalAvail = sizeRows.reduce((s, r) => s + r.availableStock, 0);
        const firstSafety = sizeRows[0]?.safetyStock ?? 1;
        return {
          size,
          selected: existingSizes.has(size) || sizeRows.length > 0,
          availableStock: sizeRows.length > 0 ? totalAvail : 0,
          safetyStock: firstSafety,
        };
      });
      setVariants(updatedVariants);
    },
    []
  );

  const handleRetry = () => {
    setIsLoading(true);
    setLoadError(null);
    Promise.all([
      fetchAdminProductById(productId),
      fetchCategoriesForSelect(),
      fetchCollectionsForSelect(),
      fetchVarietiesForSelect().catch(() => []),
      fetchProductSizeGuideAdmin(productId).catch(() => null),
    ])
      .then(([productData, cats, cols, vars, sg]) => {
        if (!productData) {
          setLoadError(`Product "${productId}" was not found.`);
        } else {
          populateData(productData, cats, cols, vars);
          setSizeGuide(sg ? { columns: sg.columns, rows: sg.rows } : null);
        }
        setIsLoading(false);
      })
      .catch((err) => {
        console.error('[AdminEditProduct] Retry failed:', err);
        setLoadError('Failed to load product details from database.');
        setIsLoading(false);
      });
  };

  useEffect(() => {
    let isMounted = true;
    Promise.all([
      fetchAdminProductById(productId),
      fetchCategoriesForSelect(),
      fetchCollectionsForSelect(),
      fetchVarietiesForSelect().catch(() => []),
      fetchProductSizeGuideAdmin(productId).catch(() => null),
    ])
      .then(([productData, cats, cols, vars, sg]) => {
        if (!isMounted) return;
        if (!productData) {
          setLoadError(`Product "${productId}" was not found.`);
        } else {
          populateData(productData, cats, cols, vars);
          setSizeGuide(sg ? { columns: sg.columns, rows: sg.rows } : null);
        }
        setIsLoading(false);
      })
      .catch((err) => {
        if (!isMounted) return;
        console.error('[AdminEditProduct] Initial load failed:', err);
        setLoadError('Failed to load product details from database.');
        setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [productId, populateData]);

  // Primary Image Upload
  const handlePrimaryImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploadingPrimary(true);
    setFormError(null);
    setPrimaryImageError(false);
    try {
      const publicUrl = await uploadProductMedia(file);
      setPrimaryImage(publicUrl);
      toast.success('Updated primary product photo.');
    } catch (err: unknown) {
      console.error('[AdminEditProduct] Image upload error:', err);
      const msg = err instanceof Error ? err.message : 'Upload failed';
      setFormError(`Image upload error: ${msg}`);
      toast.error(msg);
    } finally {
      setIsUploadingPrimary(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleAddGalleryUrl = () => {
    const trimmed = newGalleryUrl.trim();
    if (!trimmed) return;
    setGalleryImages((prev) => [...prev, trimmed]);
    setNewGalleryUrl('');
    toast.success('Gallery photo URL added.');
  };

  // Gallery Images Upload
  const handleGalleryUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    setIsUploadingGallery(true);
    setFormError(null);
    try {
      const uploadPromises = files.map((f) => uploadProductMedia(f));
      const urls = await Promise.all(uploadPromises);
      setGalleryImages((prev) => [...prev, ...urls]);
      toast.success(`${urls.length} gallery image(s) uploaded.`);
    } catch (err: unknown) {
      console.error('[AdminEditProduct] Gallery upload error:', err);
      const msg = err instanceof Error ? err.message : 'Gallery upload failed';
      setFormError(`Gallery upload error: ${msg}`);
      toast.error(msg);
    } finally {
      setIsUploadingGallery(false);
      if (galleryInputRef.current) galleryInputRef.current.value = '';
    }
  };

  const handleRemoveGalleryImage = (index: number) => {
    setGalleryImages((prev) => prev.filter((_, i) => i !== index));
  };

  const handleAddDetail = () => {
    if (newDetailText.trim()) {
      setDetails((prev) => [...prev, newDetailText.trim()]);
      setNewDetailText('');
    }
  };

  const handleRemoveDetail = (index: number) => {
    setDetails((prev) => prev.filter((_, i) => i !== index));
  };

  const handleAddColor = () => {
    if (newColorName.trim()) {
      setColors((prev) => [
        ...prev,
        { name: newColorName.trim(), hex: newColorHex, inStock: true },
      ]);
      setNewColorName('');
      setNewColorHex('#141413');
    }
  };

  const handleRemoveColor = (index: number) => {
    setColors((prev) => prev.filter((_, i) => i !== index));
  };

  const handleToggleVariant = (size: string) => {
    setVariants((prev) =>
      prev.map((v) => (v.size === size ? { ...v, selected: !v.selected } : v))
    );
  };

  const handleVariantStockChange = (size: string, field: 'availableStock' | 'safetyStock', val: number) => {
    setVariants((prev) =>
      prev.map((v) => (v.size === size ? { ...v, [field]: Math.max(0, val) } : v))
    );
  };

  const totalStockCount = variants
    .filter((v) => v.selected)
    .reduce((sum, v) => sum + (v.availableStock || 0), 0);

  // Submit Changes
  const handleSubmit = async (submitStatus: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED') => {
    setFormError(null);

    if (!name.trim()) {
      setFormError('Product Name is required.');
      return;
    }
    if (!slug.trim()) {
      setFormError('URL Slug is required.');
      return;
    }
    if (!sku.trim()) {
      setFormError('Master SKU is required.');
      return;
    }
    if (!description.trim()) {
      setFormError('Garment description is required.');
      return;
    }
    if (!primaryImage.trim()) {
      setFormError('Primary garment photograph is required.');
      return;
    }
    const numBasePrice = Number(basePrice);
    if (!numBasePrice || numBasePrice <= 0) {
      setFormError('Valid base price in INR is required.');
      return;
    }

    const selectedVariants = variants.filter((v) => v.selected);
    if (selectedVariants.length === 0) {
      setFormError('At least one size variant must remain active.');
      return;
    }

    const selectedSizes = selectedVariants.map((v) => v.size);

    const formData: AdminProductFormData = {
      name: name.trim(),
      slug: slug.trim().toLowerCase(),
      sku: sku.trim().toUpperCase(),
      tagline: tagline.trim() || undefined,
      description: description.trim(),
      details,
      fabric: fabricDetails.trim() || undefined,
      fabricDetails: fabricDetails.trim() || undefined,
      washCare: washCare.trim() || undefined,
      origin: origin.trim() || 'Handcrafted in India',
      categorySlug,
      varietySlug: varietySlug || undefined,
      varietyName: varietyName || undefined,
      customCategory: categorySlug === 'others' ? customCategory.trim() || undefined : undefined,
      collectionSlug: collectionSlugs[0] || collectionSlug || undefined,
      collectionSlugs,
      tags,
      isNew: tags.includes('new-arrivals'),
      weightGrams,
      basePrice: numBasePrice,
      originalPrice: originalPrice ? Number(originalPrice) : undefined,
      gstRate,
      primaryImage: primaryImage.trim(),
      galleryImages,
      colors,
      sizes: selectedSizes,
      status: submitStatus,
      isFeatured,
      isTrending,
      variants: selectedVariants.map((v) => ({
        size: v.size,
        availableStock: v.availableStock,
        safetyStock: v.safetyStock,
      })),
    };

    setIsSubmitting(true);
    try {
      await updateAdminProduct(productId, formData);
      if (sizeGuide && sizeGuide.columns.length > 0 && sizeGuide.rows.length > 0) {
        await saveProductSizeGuideAdmin(productId, name, sizeGuide);
      } else if (sizeGuide === null) {
        await removeProductSizeGuideAdmin(productId);
      }
      toast.success(`Garment "${name}" updated successfully.`);
      router.push(`/admin/products/${productId}`);
    } catch (err: unknown) {
      console.error('[AdminEditProduct] Update error:', err);
      const msg = err instanceof Error ? err.message : 'Failed to update product';
      setFormError(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!canUpdate) {
    return <AccessDenied message="You do not have permission to modify catalog products." />;
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-10 w-64 bg-white border border-[#E8E5DF] animate-pulse" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 h-96 bg-white border border-[#E8E5DF] animate-pulse" />
          <div className="h-96 bg-white border border-[#E8E5DF] animate-pulse" />
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <ErrorState
        title="Unable to Load Product"
        message={loadError}
        onRetry={handleRetry}
      />
    );
  }

  return (
    <div className="space-y-8 pb-16">
      {/* Page Header */}
      <AdminPageHeader
        title={`Edit Garment: ${name}`}
        subtitle={`Master SKU: ${sku} | URL Path: /products/${slug}`}
        breadcrumbs={[
          { label: 'Products', href: '/admin/products' },
          { label: name, href: `/admin/products/${productId}` },
          { label: 'Edit' },
        ]}
        actions={
          <div className="flex items-center gap-3">
            <Link
              href={`/admin/products/${productId}`}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs border border-[#E8E5DF] text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to Details</span>
            </Link>

            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => handleSubmit('DRAFT')}
              className="px-4 py-2 border border-[#E8E5DF] text-[#141413] text-xs uppercase tracking-wider font-medium hover:bg-[#F4F1EA] transition-colors disabled:opacity-50"
            >
              Save as Draft
            </button>

            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => handleSubmit('PUBLISHED')}
              className="px-5 py-2 bg-[#141413] text-white text-xs uppercase tracking-wider font-medium hover:bg-[#9E8975] transition-colors disabled:opacity-50 inline-flex items-center gap-2"
            >
              {isSubmitting ? (
                <span>Saving Changes...</span>
              ) : (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>Update & Publish</span>
                </>
              )}
            </button>
          </div>
        }
      />

      {formError && (
        <InlineAlert
          variant="error"
          title="Validation & Update Error"
        >
          {formError}
        </InlineAlert>
      )}

      {/* Main Grid: Form Left (2 cols), Summaries/Media Right (1 col) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column: 2 Spans */}
        <div className="lg:col-span-2 space-y-8">
          {/* Identity & Content */}
          <div className="border border-[#E8E5DF] bg-white p-6 space-y-5">
            <h3 className="font-serif text-base text-[#141413] pb-3 border-b border-[#E8E5DF] flex items-center justify-between">
              <span>1. Garment Identity & Naming</span>
              <span className="text-[10px] uppercase font-sans tracking-wider text-[#9E8975]">
                Primary Identification
              </span>
            </h3>

            <div className="space-y-4">
              <div>
                <label className="block text-[11px] font-medium uppercase tracking-wider text-[#141413] mb-1.5">
                  Garment Name <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full text-xs border border-[#E8E5DF] bg-white px-3 py-2.5 text-[#141413] focus:border-[#141413] focus:outline-none"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-medium uppercase tracking-wider text-[#141413] mb-1.5">
                    URL Slug <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="text"
                    value={slug}
                    onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/\s+/g, '-'))}
                    className="w-full font-mono text-xs border border-[#E8E5DF] bg-[#FBFBF9] px-3 py-2.5 text-[#141413] focus:border-[#141413] focus:outline-none"
                    required
                  />
                  <p className="text-[10px] text-[#706E6B] mt-1">Direct storefront routing path: /products/{slug}</p>
                </div>

                <div>
                  <label className="block text-[11px] font-medium uppercase tracking-wider text-[#141413] mb-1.5">
                    Master SKU <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="text"
                    value={sku}
                    onChange={(e) => setSku(e.target.value.toUpperCase())}
                    className="w-full font-mono text-xs border border-[#E8E5DF] bg-[#FBFBF9] px-3 py-2.5 text-[#141413] focus:border-[#141413] focus:outline-none"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium uppercase tracking-wider text-[#141413] mb-1.5">
                  Editorial Tagline
                </label>
                <input
                  type="text"
                  value={tagline}
                  onChange={(e) => setTagline(e.target.value)}
                  className="w-full text-xs border border-[#E8E5DF] bg-white px-3 py-2.5 text-[#141413] focus:border-[#141413] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium uppercase tracking-wider text-[#141413] mb-1.5">
                  Artisan Narrative & Description <span className="text-red-600">*</span>
                </label>
                <textarea
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full text-xs border border-[#E8E5DF] bg-white px-3 py-2.5 text-[#141413] focus:border-[#141413] focus:outline-none resize-y"
                  required
                />
              </div>
            </div>
          </div>

          {/* Pricing & GST Tax */}
          <div className="border border-[#E8E5DF] bg-white p-6 space-y-5">
            <h3 className="font-serif text-base text-[#141413] pb-3 border-b border-[#E8E5DF] flex items-center justify-between">
              <span>2. Commercial Pricing & Tax Classification</span>
              <span className="text-[10px] uppercase font-sans tracking-wider text-[#9E8975]">
                INR Currency (₹)
              </span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-[11px] font-medium uppercase tracking-wider text-[#141413] mb-1.5">
                  Base Retail Price (₹ INR) <span className="text-red-600">*</span>
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-2.5 text-xs text-[#706E6B]">₹</span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={basePrice}
                    onChange={(e) => setBasePrice(e.target.value)}
                    className="w-full text-xs border border-[#E8E5DF] bg-white pl-7 pr-3 py-2.5 text-[#141413] font-medium focus:border-[#141413] focus:outline-none"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium uppercase tracking-wider text-[#141413] mb-1.5">
                  Compare-at / Original Price (₹)
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-2.5 text-xs text-[#706E6B]">₹</span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={originalPrice}
                    onChange={(e) => setOriginalPrice(e.target.value)}
                    className="w-full text-xs border border-[#E8E5DF] bg-white pl-7 pr-3 py-2.5 text-[#141413] focus:border-[#141413] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium uppercase tracking-wider text-[#141413] mb-1.5">
                  Applicable GST Rate (%) <span className="text-red-600">*</span>
                </label>
                <div className="relative">
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="1"
                    value={gstRate}
                    onChange={(e) => setGstRate(Number(e.target.value) || 0)}
                    className="w-full text-xs border border-[#E8E5DF] bg-white px-3 py-2.5 text-[#141413] font-medium focus:border-[#141413] focus:outline-none pr-8"
                    required
                  />
                  <span className="absolute right-3 top-2.5 text-xs text-[#706E6B] font-medium">%</span>
                </div>
              </div>
            </div>

            {/* Live GST-Inclusive Pricing Breakdown Card */}
            <div className="p-4 bg-[#FBFBF9] border border-[#E8E5DF]">
              <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-[#E8E5DF] text-xs font-medium text-[#141413]">
                <span>GST-Inclusive Pricing Breakdown (Final Customer Price)</span>
                <span className="text-[10px] text-[#9E8975] uppercase tracking-wider">GST Included in Price</span>
              </div>
              {(() => {
                const inclusive = Number(basePrice) > 0 ? Number(basePrice) : 0;
                const rateDecimal = Math.max(0, gstRate) / 100;
                const taxable = rateDecimal > 0 ? inclusive / (1 + rateDecimal) : inclusive;
                const includedGst = inclusive - taxable;
                return (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <div>
                      <span className="text-[#706E6B] block text-[10px] uppercase">Taxable Value (Excl. GST):</span>
                      <span className="font-semibold text-[#141413] text-sm tabular-nums">
                        ₹{taxable.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#706E6B] block text-[10px] uppercase">Included GST ({gstRate}%):</span>
                      <span className="font-semibold text-[#141413] text-sm tabular-nums">
                        ₹{includedGst.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#706E6B] block text-[10px] uppercase">Storefront Final Price (Incl. GST):</span>
                      <span className="font-serif text-base text-[#141413] font-medium tabular-nums">
                        ₹{inclusive.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                      </span>
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>

          {/* Variant Inventory Vault */}
          <div className="border border-[#E8E5DF] bg-white p-6 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-[#E8E5DF]">
              <div>
                <h3 className="font-serif text-base text-[#141413]">3. Variant Inventory Vault</h3>
                <p className="text-xs text-[#706E6B] mt-0.5">
                  Total available stock across sizes: <span className="font-semibold text-[#141413]">{totalStockCount} units</span>
                </p>
              </div>
              <span className="text-[10px] uppercase font-sans tracking-wider text-[#9E8975]">
                Size Breakdown
              </span>
            </div>

            <div className="space-y-3">
              <div className="grid grid-cols-12 gap-2 text-[10px] uppercase font-semibold text-[#706E6B] px-3 py-1.5 bg-[#FBFBF9] border border-[#E8E5DF]">
                <div className="col-span-3">Size Variant</div>
                <div className="col-span-3">Status</div>
                <div className="col-span-3 text-right">Available Stock</div>
                <div className="col-span-3 text-right">Safety Threshold</div>
              </div>

              {variants.map((v) => (
                <div
                  key={v.size}
                  className={`grid grid-cols-12 gap-2 items-center p-3 border transition-colors ${
                    v.selected ? 'border-[#E8E5DF] bg-white' : 'border-[#E8E5DF]/50 bg-[#FBFBF9]/40 opacity-60'
                  }`}
                >
                  <div className="col-span-3 flex items-center gap-2">
                    <input
                      type="checkbox"
                      id={`edit-size-${v.size}`}
                      checked={v.selected}
                      onChange={() => handleToggleVariant(v.size)}
                      className="h-3.5 w-3.5 accent-[#141413] border-[#E8E5DF]"
                    />
                    <label htmlFor={`edit-size-${v.size}`} className="font-medium text-xs text-[#141413] cursor-pointer">
                      Size {v.size}
                    </label>
                  </div>

                  <div className="col-span-3">
                    <span
                      className={`text-[10px] uppercase px-1.5 py-0.5 font-medium ${
                        !v.selected
                          ? 'bg-[#E8E5DF] text-[#706E6B]'
                          : v.availableStock > 0
                          ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                          : 'bg-red-50 text-red-800 border border-red-200'
                      }`}
                    >
                      {!v.selected ? 'Disabled' : v.availableStock > 0 ? 'In Vault' : 'Sold Out'}
                    </span>
                  </div>

                  <div className="col-span-3 text-right">
                    <input
                      type="number"
                      min="0"
                      disabled={!v.selected}
                      value={v.availableStock}
                      onChange={(e) =>
                        handleVariantStockChange(v.size, 'availableStock', parseInt(e.target.value) || 0)
                      }
                      className="w-20 text-xs text-right border border-[#E8E5DF] bg-white px-2 py-1 text-[#141413] disabled:bg-[#F4F1EA]"
                    />
                  </div>

                  <div className="col-span-3 text-right">
                    <input
                      type="number"
                      min="0"
                      disabled={!v.selected}
                      value={v.safetyStock}
                      onChange={(e) =>
                        handleVariantStockChange(v.size, 'safetyStock', parseInt(e.target.value) || 0)
                      }
                      className="w-20 text-xs text-right border border-[#E8E5DF] bg-white px-2 py-1 text-[#141413] disabled:bg-[#F4F1EA]"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Specifications & Craftsmanship */}
          <div className="border border-[#E8E5DF] bg-white p-6 space-y-5">
            <h3 className="font-serif text-base text-[#141413] pb-3 border-b border-[#E8E5DF] flex items-center justify-between">
              <span>4. Artisan Craftsmanship & Care</span>
              <span className="text-[10px] uppercase font-sans tracking-wider text-[#9E8975]">
                Luxury Specifications
              </span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="edit-product-fabric-select" className="block text-[11px] font-medium uppercase tracking-wider text-[#141413] mb-1.5">
                  Primary Approved Fabric <span className="text-red-600">*</span>
                </label>
                <select
                  id="edit-product-fabric-select"
                  value={normalizeApprovedFabric(fabricDetails) ?? ''}
                  onChange={(e) => setFabricDetails(e.target.value)}
                  className="w-full text-xs border border-[#E8E5DF] bg-white px-3 py-2 text-[#141413] focus:border-[#141413] focus:outline-none"
                  required
                >
                  <option value="">Select approved fabric...</option>
                  {APPROVED_FABRICS.map((fab) => (
                    <option key={fab} value={fab}>
                      {fab}
                    </option>
                  ))}
                </select>
                {fabricDetails && !isApprovedFabric(fabricDetails) && (
                  <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-1.5 mt-1.5">
                    Legacy fabric flagged (&ldquo;{fabricDetails}&rdquo;). Please select an approved primary fabric before publishing.
                  </p>
                )}
              </div>

              <div>
                <label className="block text-[11px] font-medium uppercase tracking-wider text-[#141413] mb-1.5">
                  Wash & Garment Care
                </label>
                <input
                  type="text"
                  value={washCare}
                  onChange={(e) => setWashCare(e.target.value)}
                  className="w-full text-xs border border-[#E8E5DF] bg-white px-3 py-2 text-[#141413] focus:border-[#141413] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-medium uppercase tracking-wider text-[#141413] mb-1.5">
                Place of Origin
              </label>
              <input
                type="text"
                value={origin}
                onChange={(e) => setOrigin(e.target.value)}
                className="w-full text-xs border border-[#E8E5DF] bg-white px-3 py-2 text-[#141413] focus:border-[#141413] focus:outline-none"
              />
            </div>

            {/* Highlights */}
            <div className="space-y-2 pt-2">
              <label className="block text-[11px] font-medium uppercase tracking-wider text-[#141413]">
                Editorial Highlights
              </label>

              <div className="space-y-1.5">
                {details.map((detail, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <span className="text-xs text-[#9E8975]">•</span>
                    <span className="text-xs text-[#141413] flex-1">{detail}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveDetail(idx)}
                      className="p-1 text-[#706E6B] hover:text-red-700 transition-colors"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex gap-2 pt-2">
                <input
                  type="text"
                  value={newDetailText}
                  onChange={(e) => setNewDetailText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddDetail();
                    }
                  }}
                  placeholder="Add bullet..."
                  className="flex-1 text-xs border border-[#E8E5DF] bg-white px-3 py-1.5 text-[#141413]"
                />
                <button
                  type="button"
                  onClick={handleAddDetail}
                  className="px-3 py-1.5 border border-[#E8E5DF] bg-[#FBFBF9] text-xs text-[#141413] hover:bg-[#F4F1EA]"
                >
                  Add Bullet
                </button>
              </div>
            </div>
          </div>

          {/* Section 5: Product-Specific Size Guide */}
          <ProductSizeGuideEditor
            value={sizeGuide}
            onChange={setSizeGuide}
            categorySlug={categorySlug}
            disabled={isSubmitting}
          />
        </div>

        {/* Right Column: 1 Span */}
        <div className="space-y-8">
          {/* Categorization */}
          <div className="border border-[#E8E5DF] bg-white p-6 space-y-4">
            <h3 className="font-serif text-base text-[#141413] pb-3 border-b border-[#E8E5DF]">
              Catalog Categorization
            </h3>

            <div className="space-y-3">
              <div>
                <label htmlFor="edit-product-category" className="block text-[11px] font-medium uppercase tracking-wider text-[#141413] mb-1.5">
                  Category <span className="text-red-600">*</span>
                </label>
                <select
                  id="edit-product-category"
                  name="categorySlug"
                  value={categorySlug}
                  onChange={(e) => {
                    setCategorySlug(e.target.value);
                    setVarietySlug('');
                    setVarietyName('');
                  }}
                  className="w-full text-xs border border-[#E8E5DF] bg-white px-3 py-2 text-[#141413] focus:border-[#141413] focus:outline-none"
                  required
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.slug}>
                      {c.name}
                    </option>
                  ))}
                </select>

                {/* Variety Selector */}
                <div className="mt-3">
                  <label htmlFor="edit-product-variety" className="block text-[11px] font-medium uppercase tracking-wider text-[#141413] mb-1.5">
                    Variety (Optional)
                  </label>
                  <select
                    id="edit-product-variety"
                    name="varietySlug"
                    value={varietySlug}
                    onChange={(e) => {
                      const val = e.target.value;
                      setVarietySlug(val);
                      const found = varieties.find((v) => v.slug === val);
                      setVarietyName(found?.name || '');
                      if (found?.primaryFabric && !fabricDetails) {
                        setFabricDetails(found.primaryFabric);
                      }
                    }}
                    className="w-full text-xs border border-[#E8E5DF] bg-white px-3 py-2 text-[#141413] focus:border-[#141413] focus:outline-none"
                  >
                    <option value="">Select variety...</option>
                    {varieties
                      .filter((v) => !categorySlug || v.categorySlug === categorySlug)
                      .map((v) => (
                        <option key={v.id} value={v.slug}>
                          {v.name} ({v.primaryFabric})
                        </option>
                      ))}
                  </select>
                </div>

                {categorySlug === 'others' && (
                  <div className="mt-2.5 pt-2 border-t border-[#E8E5DF]/60">
                    <label htmlFor="edit-product-custom-category" className="block text-[10px] uppercase font-semibold text-[#706E6B] mb-1">
                      Specify Custom Category / Classification (Optional):
                    </label>
                    <input
                      id="edit-product-custom-category"
                      name="customCategory"
                      type="text"
                      value={customCategory}
                      onChange={(e) => setCustomCategory(e.target.value)}
                      placeholder="e.g., Banarasi Dupattas, Cashmere Stoles"
                      className="w-full text-xs border border-[#E8E5DF] bg-white px-2.5 py-1.5 text-[#141413] focus:border-[#141413] focus:outline-none"
                    />
                  </div>
                )}
              </div>

              <div>
                <label className="block text-[11px] font-medium uppercase tracking-wider text-[#141413] mb-1.5">
                  Collections (Multi-Select)
                </label>
                <div className="border border-[#E8E5DF] bg-white max-h-40 overflow-y-auto divide-y divide-[#E8E5DF]">
                  {collections.map((col) => {
                    const checked = collectionSlugs.includes(col.slug);
                    return (
                      <label key={col.id} className="flex items-center gap-2 px-3 py-2 text-xs hover:bg-[#FAF8F5] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            setCollectionSlugs((prev) => {
                              const exists = prev.includes(col.slug);
                              const next = exists ? prev.filter((s) => s !== col.slug) : [...prev, col.slug];
                              setCollectionSlug(next[0] || '');
                              return next;
                            });
                          }}
                          className="accent-[#141413]"
                        />
                        <span className="truncate">{col.title}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium uppercase tracking-wider text-[#141413] mb-1.5">
                  Placement Tags
                </label>
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {['new-arrivals', 'kurtis', 'kurti-sets', 'featured', 'best-seller'].map((tag) => {
                    const active = tags.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() =>
                          setTags((prev) =>
                            prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
                          )
                        }
                        className={`px-2 py-1 text-[10px] font-mono border cursor-pointer ${
                          active
                            ? 'border-[#141413] bg-[#141413] text-white'
                            : 'border-[#E8E5DF] bg-[#FBFBF9] text-[#55534E]'
                        }`}
                      >
                        {tag}
                      </button>
                    );
                  })}
                </div>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={newTagInput}
                    onChange={(e) => setNewTagInput(e.target.value)}
                    placeholder="Add custom tag..."
                    className="flex-1 text-xs border border-[#E8E5DF] px-2.5 py-1.5"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const clean = newTagInput.toLowerCase().trim().replace(/\s+/g, '-');
                      if (clean && !tags.includes(clean)) {
                        setTags((prev) => [...prev, clean]);
                      }
                      setNewTagInput('');
                    }}
                    className="px-2.5 py-1.5 border border-[#E8E5DF] text-xs font-medium bg-[#F4F1EA] cursor-pointer"
                  >
                    Add
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium uppercase tracking-wider text-[#141413] mb-1.5">
                  Parcel Weight (Grams)
                </label>
                <input
                  type="number"
                  min={50}
                  step={50}
                  value={weightGrams}
                  onChange={(e) => setWeightGrams(Math.max(50, Number(e.target.value) || 500))}
                  className="w-full text-xs border border-[#E8E5DF] bg-white px-3 py-2 text-[#141413]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium uppercase tracking-wider text-[#141413] mb-1.5">
                  Publishing Status
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as 'DRAFT' | 'PUBLISHED' | 'ARCHIVED')}
                  className="w-full text-xs border border-[#E8E5DF] bg-white px-3 py-2 text-[#141413] focus:border-[#141413] focus:outline-none"
                >
                  <option value="PUBLISHED">Published</option>
                  <option value="DRAFT">Draft</option>
                  <option value="ARCHIVED">Archived</option>
                </select>
              </div>
            </div>
          </div>

          {/* Primary Visual Asset */}
          <div className="border border-[#E8E5DF] bg-white p-6 space-y-4">
            <h3 className="font-serif text-base text-[#141413] pb-3 border-b border-[#E8E5DF] flex items-center justify-between">
              <span>Primary Photography</span>
              <span className="text-[10px] text-[#9E8975] uppercase">3:4 Ratio</span>
            </h3>

            {primaryImage && !primaryImageError ? (
              <div className="relative aspect-3/4 w-full bg-[#F4F1EA] border border-[#E8E5DF] overflow-hidden group">
                <Image
                  src={primaryImage}
                  alt="Primary product view"
                  fill
                  sizes="320px"
                  className="object-cover"
                  unoptimized={true}
                  onError={() => setPrimaryImageError(true)}
                />
                <button
                  type="button"
                  onClick={() => { setPrimaryImage(''); setPrimaryImageError(false); }}
                  className="absolute top-2 right-2 p-1.5 bg-white/90 text-[#141413] hover:bg-white shadow-xs cursor-pointer z-10"
                  title="Remove image"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : primaryImage && primaryImageError ? (
              <div className="aspect-3/4 w-full border border-dashed border-[#E8E5DF] bg-[#FBFBF9] flex flex-col items-center justify-center p-4 text-center relative">
                <p className="text-xs text-amber-700 font-medium">Image could not be loaded from URL</p>
                <p className="text-[10px] text-[#706E6B] mt-0.5">Please check the image URL or upload a replacement photo</p>
                <button
                  type="button"
                  onClick={() => { setPrimaryImage(''); setPrimaryImageError(false); }}
                  className="mt-2 text-xs text-red-600 underline cursor-pointer"
                >
                  Clear URL
                </button>
              </div>
            ) : (
              <div
                onClick={() => fileInputRef.current?.click()}
                className="aspect-3/4 w-full border-2 border-dashed border-[#E8E5DF] hover:border-[#9E8975] bg-[#FBFBF9] hover:bg-[#F4F1EA]/50 flex flex-col items-center justify-center p-6 text-center cursor-pointer transition-colors"
              >
                <UploadCloud className={`h-8 w-8 text-[#9E8975] mb-2 ${isUploadingPrimary ? 'animate-bounce' : ''}`} />
                <p className="text-xs font-medium text-[#141413]">
                  {isUploadingPrimary ? 'Uploading to Storage...' : 'Upload Replacement Photo'}
                </p>
                <p className="text-[10px] text-[#706E6B] mt-1">JPEG, PNG, WebP up to 10MB</p>
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif"
              onChange={handlePrimaryImageUpload}
              className="hidden"
            />

            <div>
              <label htmlFor="edit-product-primary-image" className="block text-[10px] uppercase font-semibold text-[#706E6B] mb-1">
                Or Paste Image URL directly:
              </label>
              <input
                id="edit-product-primary-image"
                type="url"
                value={primaryImage}
                onChange={(e) => {
                  setPrimaryImage(e.target.value);
                  setPrimaryImageError(false);
                }}
                placeholder="https://..."
                className="w-full text-xs border border-[#E8E5DF] bg-white px-2.5 py-1.5 text-[#141413]"
              />
            </div>
          </div>

          {/* Gallery Media */}
          <div className="border border-[#E8E5DF] bg-white p-6 space-y-4">
            <h3 className="font-serif text-base text-[#141413] pb-3 border-b border-[#E8E5DF] flex items-center justify-between">
              <span>Editorial Gallery</span>
              <span className="text-[10px] text-[#706E6B]">{galleryImages.length} images</span>
            </h3>

            <div className="grid grid-cols-3 gap-2">
              {galleryImages.map((img, idx) => (
                <div key={idx} className="relative aspect-3/4 bg-[#F4F1EA] border border-[#E8E5DF] overflow-hidden group">
                  <Image
                    src={img}
                    alt={`Gallery ${idx + 1}`}
                    fill
                    sizes="120px"
                    className="object-cover"
                    unoptimized={true}
                  />
                  <button
                    type="button"
                    onClick={() => handleRemoveGalleryImage(idx)}
                    className="absolute top-1 right-1 p-1 bg-white/90 text-[#141413] hover:bg-white shadow-xs opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer z-10"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}

              <div
                onClick={() => galleryInputRef.current?.click()}
                className="aspect-3/4 border-2 border-dashed border-[#E8E5DF] hover:border-[#9E8975] bg-[#FBFBF9] hover:bg-[#F4F1EA]/50 flex flex-col items-center justify-center cursor-pointer transition-colors"
              >
                <Plus className="h-5 w-5 text-[#9E8975]" />
                <span className="text-[9px] uppercase font-medium text-[#706E6B] mt-1">
                  {isUploadingGallery ? 'Uploading...' : 'Upload File'}
                </span>
              </div>
            </div>

            {/* Add Gallery Photo by URL */}
            <div className="pt-2 border-t border-[#E8E5DF]/60">
              <label className="block text-[10px] uppercase font-semibold text-[#706E6B] mb-1">
                Add Gallery Photo via URL:
              </label>
              <div className="flex gap-2">
                <input
                  type="url"
                  value={newGalleryUrl}
                  onChange={(e) => setNewGalleryUrl(e.target.value)}
                  placeholder="https://..."
                  className="flex-1 text-xs border border-[#E8E5DF] bg-white px-2.5 py-1.5 text-[#141413]"
                />
                <button
                  type="button"
                  onClick={handleAddGalleryUrl}
                  disabled={!newGalleryUrl.trim()}
                  className="px-3 py-1.5 bg-[#141413] text-white text-[10px] uppercase tracking-wider font-medium hover:bg-[#9E8975] disabled:opacity-40 transition-colors cursor-pointer"
                >
                  Add
                </button>
              </div>
            </div>

            <input
              ref={galleryInputRef}
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp,image/avif"
              onChange={handleGalleryUpload}
              className="hidden"
            />
          </div>

          {/* Colorways */}
          <div className="border border-[#E8E5DF] bg-white p-6 space-y-4">
            <h3 className="font-serif text-base text-[#141413] pb-3 border-b border-[#E8E5DF]">
              Garment Colorways
            </h3>

            <div className="space-y-2">
              {colors.map((c, i) => (
                <div key={i} className="flex items-center justify-between p-2 border border-[#E8E5DF] bg-[#FBFBF9]">
                  <div className="flex items-center gap-2">
                    <span
                      className="h-4 w-4 rounded-full border border-[#E8E5DF]"
                      style={{ backgroundColor: c.hex }}
                    />
                    <span className="text-xs font-medium text-[#141413]">{c.name}</span>
                    <span className="font-mono text-[10px] text-[#706E6B]">{c.hex}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveColor(i)}
                    className="p-1 text-[#706E6B] hover:text-red-700 transition-colors"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ))}

              <div className="flex gap-2 pt-2">
                <input
                  type="text"
                  value={newColorName}
                  onChange={(e) => setNewColorName(e.target.value)}
                  placeholder="Color name"
                  className="flex-1 text-xs border border-[#E8E5DF] bg-white px-2.5 py-1.5 text-[#141413]"
                />
                <input
                  type="color"
                  value={newColorHex}
                  onChange={(e) => setNewColorHex(e.target.value)}
                  className="h-8 w-8 border border-[#E8E5DF] p-0.5 cursor-pointer bg-white"
                />
                <button
                  type="button"
                  onClick={handleAddColor}
                  className="px-2.5 py-1.5 border border-[#E8E5DF] bg-[#FBFBF9] text-xs text-[#141413] hover:bg-[#F4F1EA]"
                >
                  Add
                </button>
              </div>
            </div>
          </div>

          {/* Badges */}
          <div className="border border-[#E8E5DF] bg-white p-6 space-y-4">
            <h3 className="font-serif text-base text-[#141413] pb-3 border-b border-[#E8E5DF]">
              Badging & Discovery
            </h3>

            <div className="space-y-3">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isFeatured}
                  onChange={(e) => setIsFeatured(e.target.checked)}
                  className="h-4 w-4 accent-[#141413]"
                />
                <div>
                  <span className="text-xs font-medium text-[#141413]">Feature on Homepage Curations</span>
                </div>
              </label>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isTrending}
                  onChange={(e) => setIsTrending(e.target.checked)}
                  className="h-4 w-4 accent-[#141413]"
                />
                <div>
                  <span className="text-xs font-medium text-[#141413]">Trending Badge</span>
                </div>
              </label>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
