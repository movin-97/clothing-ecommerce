'use client';

// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Admin Product Creation Portal (/admin/products/new)
// Dedicated full-page route conforming to modal restriction policy.
// ==============================================================================

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  UploadCloud,
  X,
  Plus,
  Trash2,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
} from 'lucide-react';
import { AdminPageHeader, InlineAlert } from '@/components/admin';
import { ProductSizeGuideEditor } from '@/components/admin/ProductSizeGuideEditor';
import {
  saveProductSizeGuideAdmin,
  type ProductSizeGuideInput,
} from '@/features/size-guides';
import { useStaffAuth } from '@/features/admin/context/StaffAuthContext';
import { AccessDenied } from '@/features/admin/components/AccessDenied';
import {
  createAdminProduct,
  uploadProductMedia,
  fetchCategoriesForSelect,
  fetchCollectionsForSelect,
  fetchVarietiesForSelect,
  type CategoryOption,
  type CollectionOption,
  type AdminVarietyItem,
  type AdminProductFormData,
} from '@/features/admin/services/admin-catalog-service';
import { useToast } from '@/components/shared';
import { APPROVED_FABRICS } from '@/features/products';
import {
  ColorWiseGalleryEditor,
  type EditableProductColor,
} from '@/features/admin/components/ColorWiseGalleryEditor';
import { PlacementTagSelector } from '@/features/admin/components/PlacementTagSelector';
import { SectionErrorBoundary } from '@/components/admin/SectionErrorBoundary';

const STANDARD_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];

interface SizeVariantRow {
  size: string;
  selected: boolean;
  availableStock: number;
  safetyStock: number;
}

export default function AdminNewProductPage() {
  const router = useRouter();
  const { toast } = useToast();
  const { hasPermission, isSuperAdmin } = useStaffAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  const canCreate = isSuperAdmin || hasPermission('PRODUCT_CREATE');

  // Lookup data
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [collections, setCollections] = useState<CollectionOption[]>([]);
  const [varieties, setVarieties] = useState<AdminVarietyItem[]>([]);
  const [isLookupsLoading, setIsLookupsLoading] = useState<boolean>(true);

  // Form States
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
  const [weightGrams, setWeightGrams] = useState<number>(500);

  // Financials
  const [basePrice, setBasePrice] = useState<string>('');
  const [originalPrice, setOriginalPrice] = useState<string>('');
  const [gstRate, setGstRate] = useState<number>(12);
  const [hsnCode, setHsnCode] = useState<string>('');
  const [gstDescription, setGstDescription] = useState<string>('');
  const [uqc, setUqc] = useState<string>('PCS');
  const [cessRate, setCessRate] = useState<number>(0);

  // Category Specification
  const [customCategory, setCustomCategory] = useState<string>('');

  // Specs
  const [fabricDetails, setFabricDetails] = useState('');
  const [washCare, setWashCare] = useState('');
  const [origin, setOrigin] = useState('Handcrafted in India');
  const [details, setDetails] = useState<string[]>(['100% artisan handcrafted garment']);
  const [newDetailText, setNewDetailText] = useState('');
  const [sizeGuide, setSizeGuide] = useState<ProductSizeGuideInput | null>(null);

  // Visual Assets
  const [primaryImage, setPrimaryImage] = useState('');
  const [primaryImageError, setPrimaryImageError] = useState(false);
  const [galleryImages, setGalleryImages] = useState<string[]>([]);
  const [newGalleryUrl, setNewGalleryUrl] = useState('');
  const [isUploadingPrimary, setIsUploadingPrimary] = useState(false);
  const [isUploadingGallery, setIsUploadingGallery] = useState(false);

  // Colors (each color owns its own independent ordered images[] gallery)
  const [colors, setColors] = useState<EditableProductColor[]>([
    { id: 'color-initial-1', name: 'Ivory Sand', hex: '#F4F1EA', inStock: true, images: [] },
  ]);
  const [expandedColorKey, setExpandedColorKey] = useState<string | null>('color-initial-1');
  const [newColorName, setNewColorName] = useState('');
  const [newColorHex, setNewColorHex] = useState('#141413');

  // Size Variants Matrix
  const [variants, setVariants] = useState<SizeVariantRow[]>(
    STANDARD_SIZES.map((size) => ({
      size,
      selected: size === 'S' || size === 'M' || size === 'L',
      availableStock: 5,
      safetyStock: 1,
    }))
  );

  // Flags & Status
  const [status, setStatus] = useState<'DRAFT' | 'PUBLISHED'>('PUBLISHED');
  const [isFeatured, setIsFeatured] = useState(false);
  const [isTrending, setIsTrending] = useState(false);

  // Submission State
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Auto-generate slug and SKU hint from product name
  const handleNameChange = (val: string) => {
    setName(val);
    const generatedSlug = val
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9\s-]/g, '')
      .replace(/\s+/g, '-');
    setSlug(generatedSlug);

    if (!sku) {
      const initials = val
        .split(' ')
        .filter(Boolean)
        .slice(0, 3)
        .map((w) => w[0].toUpperCase())
        .join('');
      setSku(`AT-${initials || 'GAR'}-${Math.floor(100 + Math.random() * 900)}`);
    }
  };

  // Load Categories, Varieties & Collections
  useEffect(() => {
    let isMounted = true;
    Promise.all([
      fetchCategoriesForSelect(),
      fetchCollectionsForSelect(),
      fetchVarietiesForSelect().catch(() => []),
    ])
      .then(([cats, cols, vars]) => {
        if (!isMounted) return;
        setCategories(cats);
        setCollections(cols);
        setVarieties(vars);
        if (cats.length > 0 && !categorySlug) {
          setCategorySlug(cats[0].slug);
        }
        setIsLookupsLoading(false);
      })
      .catch((err) => {
        if (!isMounted) return;
        console.error('[AdminNewProduct] Lookups load failed:', err);
        setIsLookupsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [categorySlug]);

  // Primary Image Upload Handler
  const handlePrimaryImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploadingPrimary(true);
    setFormError(null);
    setPrimaryImageError(false);
    try {
      const publicUrl = await uploadProductMedia(file);
      setPrimaryImage(publicUrl);
      toast.success('Primary garment image uploaded to storage.');
    } catch (err: unknown) {
      console.error('[AdminNewProduct] Image upload error:', err);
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

  // Gallery Images Upload Handler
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
      console.error('[AdminNewProduct] Gallery upload error:', err);
      const msg = err instanceof Error ? err.message : 'Gallery upload failed';
      setFormError(`Gallery upload error: ${msg}`);
      toast.error(msg);
    } finally {
      setIsUploadingGallery(false);
      if (galleryInputRef.current) galleryInputRef.current.value = '';
    }
  };

  // Remove Gallery Image
  const handleRemoveGalleryImage = (index: number) => {
    setGalleryImages((prev) => prev.filter((_, i) => i !== index));
  };

  // Add Detail Bullet
  const handleAddDetail = () => {
    if (newDetailText.trim()) {
      setDetails((prev) => [...prev, newDetailText.trim()]);
      setNewDetailText('');
    }
  };

  const handleRemoveDetail = (index: number) => {
    setDetails((prev) => prev.filter((_, i) => i !== index));
  };

  // Add Colorway
  const handleAddColor = () => {
    if (newColorName.trim()) {
      const stableId = `color-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setColors((prev) => [
        ...prev,
        { id: stableId, name: newColorName.trim(), hex: newColorHex, inStock: true, images: [] },
      ]);
      setExpandedColorKey(stableId);
      setNewColorName('');
      setNewColorHex('#141413');
    }
  };

  const handleRemoveColor = (index: number) => {
    setColors((prev) => prev.filter((_, i) => i !== index));
  };

  // Toggle Variant Selection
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

  // Aggregate Total Stock
  const totalStockCount = variants
    .filter((v) => v.selected)
    .reduce((sum, v) => sum + (v.availableStock || 0), 0);

  // Submit Handler
  const handleSubmit = async (submitStatus: 'DRAFT' | 'PUBLISHED') => {
    setFormError(null);

    // Basic Validation
    if (!name.trim()) {
      setFormError('Product Name is required.');
      return;
    }
    if (!slug.trim()) {
      setFormError('Unique URL Slug is required.');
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
      setFormError('At least one size variant must be enabled for inventory management.');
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
      hsnCode: hsnCode.trim() || undefined,
      gstDescription: gstDescription.trim() || undefined,
      uqc: uqc.trim() || 'PCS',
      cessRate: Number.isFinite(cessRate) ? cessRate : 0,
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
      const res = await createAdminProduct(formData);
      if (sizeGuide && sizeGuide.columns.length > 0 && sizeGuide.rows.length > 0) {
        await saveProductSizeGuideAdmin(res.id, name, sizeGuide);
      }
      toast.success(
        submitStatus === 'PUBLISHED'
          ? `Product "${name}" successfully registered and published.`
          : `Draft product "${name}" saved.`
      );
      router.push(`/admin/products/${res.id}`);
    } catch (err: unknown) {
      console.error('[AdminNewProduct] Creation error:', err);
      const msg = err instanceof Error ? err.message : 'Failed to register product';
      setFormError(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!canCreate) {
    return <AccessDenied message="You do not have permission to create products in the catalog." />;
  }

  return (
    <div className="space-y-8 pb-16">
      {/* Page Header */}
      <AdminPageHeader
        title="Register New Luxury Garment"
        subtitle="Catalog onboarding with artisan attributes, tax compliance, and multi-size stock vaults"
        breadcrumbs={[
          { label: 'Products', href: '/admin/products' },
          { label: 'New Garment' },
        ]}
        actions={
          <div className="flex items-center gap-3">
            <Link
              href="/admin/products"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs border border-[#E8E5DF] text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to Products</span>
            </Link>

            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => handleSubmit('DRAFT')}
              data-testid="draft-product-btn"
              aria-label="Save as Draft"
              className="px-4 py-2 border border-[#E8E5DF] text-[#141413] text-xs uppercase tracking-wider font-medium hover:bg-[#F4F1EA] transition-colors disabled:opacity-50"
            >
              Save as Draft
            </button>

            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => handleSubmit('PUBLISHED')}
              data-testid="publish-product-btn"
              aria-label="Publish to Catalog"
              className="px-5 py-2 bg-[#141413] text-white text-xs uppercase tracking-wider font-medium hover:bg-[#9E8975] transition-colors disabled:opacity-50 inline-flex items-center gap-2"
            >
              {isSubmitting ? (
                <span>Registering...</span>
              ) : (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>Publish to Catalog</span>
                </>
              )}
            </button>
          </div>
        }
      />

      {formError && (
        <InlineAlert
          variant="error"
          title="Validation & Submission Error"
        >
          {formError}
        </InlineAlert>
      )}

      {/* Main Grid: Form Left (2 cols), Summaries/Media Right (1 col) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column: 2 Spans */}
        <div className="lg:col-span-2 space-y-8">
          {/* Section 1: Core Garment Identity */}
          <div className="border border-[#E8E5DF] bg-white p-6 space-y-5">
            <h3 className="font-serif text-base text-[#141413] pb-3 border-b border-[#E8E5DF] flex items-center justify-between">
              <span>1. Garment Identity & Naming</span>
              <span className="text-[10px] uppercase font-sans tracking-wider text-[#9E8975]">
                Primary Identification
              </span>
            </h3>

            <div className="space-y-4">
              <div>
                <label htmlFor="product-name" className="block text-[11px] font-medium uppercase tracking-wider text-[#141413] mb-1.5">
                  Garment Name <span className="text-red-600">*</span>
                </label>
                <input
                  id="product-name"
                  name="name"
                  type="text"
                  value={name}
                  onChange={(e) => handleNameChange(e.target.value)}
                  placeholder="e.g. Chanderi Silk Zardozi Anarkali"
                  className="w-full text-xs border border-[#E8E5DF] bg-white px-3 py-2.5 text-[#141413] focus:border-[#141413] focus:outline-none"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="product-slug" className="block text-[11px] font-medium uppercase tracking-wider text-[#141413] mb-1.5">
                    URL Slug <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="product-slug"
                    name="slug"
                    type="text"
                    value={slug}
                    onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/\s+/g, '-'))}
                    placeholder="chanderi-silk-anarkali"
                    className="w-full font-mono text-xs border border-[#E8E5DF] bg-[#FBFBF9] px-3 py-2.5 text-[#141413] focus:border-[#141413] focus:outline-none"
                    required
                  />
                  <p className="text-[10px] text-[#706E6B] mt-1">Direct storefront routing path: /products/{slug || '...'}</p>
                </div>

                <div>
                  <label htmlFor="product-sku" className="block text-[11px] font-medium uppercase tracking-wider text-[#141413] mb-1.5">
                    Master SKU <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="product-sku"
                    name="sku"
                    type="text"
                    value={sku}
                    onChange={(e) => setSku(e.target.value.toUpperCase())}
                    placeholder="AT-CS-001"
                    className="w-full font-mono text-xs border border-[#E8E5DF] bg-[#FBFBF9] px-3 py-2.5 text-[#141413] focus:border-[#141413] focus:outline-none"
                    required
                  />
                  <p className="text-[10px] text-[#706E6B] mt-1">Unique root barcode for inventory and procurement tracking.</p>
                </div>
              </div>

              <div>
                <label htmlFor="product-tagline" className="block text-[11px] font-medium uppercase tracking-wider text-[#141413] mb-1.5">
                  Editorial Tagline
                </label>
                <input
                  id="product-tagline"
                  name="tagline"
                  type="text"
                  value={tagline}
                  onChange={(e) => setTagline(e.target.value)}
                  placeholder="e.g. Pure mulberry silk adorned with hand-carved heritage motifs"
                  className="w-full text-xs border border-[#E8E5DF] bg-white px-3 py-2.5 text-[#141413] focus:border-[#141413] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="product-description" className="block text-[11px] font-medium uppercase tracking-wider text-[#141413] mb-1.5">
                  Artisan Narrative & Description <span className="text-red-600">*</span>
                </label>
                <textarea
                  id="product-description"
                  name="description"
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Detailed description outlining weave technique, craftsmanship story, drape, and silhouette..."
                  className="w-full text-xs border border-[#E8E5DF] bg-white px-3 py-2.5 text-[#141413] focus:border-[#141413] focus:outline-none resize-y"
                  required
                />
              </div>
            </div>
          </div>

          {/* Section 2: Financials & Tax Classification */}
          <div className="border border-[#E8E5DF] bg-white p-6 space-y-5">
            <h3 className="font-serif text-base text-[#141413] pb-3 border-b border-[#E8E5DF] flex items-center justify-between">
              <span>2. Commercial Pricing & Tax Classification</span>
              <span className="text-[10px] uppercase font-sans tracking-wider text-[#9E8975]">
                INR Currency (₹)
              </span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label htmlFor="product-base-price" className="block text-[11px] font-medium uppercase tracking-wider text-[#141413] mb-1.5">
                  Base Retail Price (₹ INR) <span className="text-red-600">*</span>
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-2.5 text-xs text-[#706E6B]">₹</span>
                  <input
                    id="product-base-price"
                    name="basePrice"
                    type="number"
                    min="0"
                    step="0.01"
                    value={basePrice}
                    onChange={(e) => setBasePrice(e.target.value)}
                    placeholder="18500"
                    className="w-full text-xs border border-[#E8E5DF] bg-white pl-7 pr-3 py-2.5 text-[#141413] font-medium focus:border-[#141413] focus:outline-none"
                    required
                  />
                </div>
              </div>

              <div>
                <label htmlFor="product-original-price" className="block text-[11px] font-medium uppercase tracking-wider text-[#141413] mb-1.5">
                  Compare-at / Original Price (₹)
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-2.5 text-xs text-[#706E6B]">₹</span>
                  <input
                    id="product-original-price"
                    name="originalPrice"
                    type="number"
                    min="0"
                    step="0.01"
                    value={originalPrice}
                    onChange={(e) => setOriginalPrice(e.target.value)}
                    placeholder="22000"
                    className="w-full text-xs border border-[#E8E5DF] bg-white pl-7 pr-3 py-2.5 text-[#141413] focus:border-[#141413] focus:outline-none"
                  />
                </div>
                <p className="text-[10px] text-[#706E6B] mt-1">Rendered crossed-out on storefront.</p>
              </div>

              <div>
                <label htmlFor="product-gst-rate" className="block text-[11px] font-medium uppercase tracking-wider text-[#141413] mb-1.5">
                  Applicable GST Rate (%) <span className="text-red-600">*</span>
                </label>
                <div className="relative">
                  <input
                    id="product-gst-rate"
                    name="gstRate"
                    type="number"
                    min="0"
                    max="100"
                    step="1"
                    value={gstRate}
                    onChange={(e) => setGstRate(Number(e.target.value) || 0)}
                    placeholder="12"
                    className="w-full text-xs border border-[#E8E5DF] bg-white px-3 py-2.5 text-[#141413] font-medium focus:border-[#141413] focus:outline-none pr-8"
                    required
                  />
                  <span className="absolute right-3 top-2.5 text-xs text-[#706E6B] font-medium">%</span>
                </div>
                <p className="text-[10px] text-[#706E6B] mt-1">Configured per garment.</p>
              </div>
            </div>

            {/* GST Invoice Classification Fields (HSN / UQC / Description / Cess) */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 pt-2 border-t border-[#E8E5DF]">
              <div>
                <label htmlFor="product-hsn-code" className="block text-[11px] font-medium uppercase tracking-wider text-[#141413] mb-1.5">
                  HSN Code (4/6/8 digits)
                </label>
                <input
                  id="product-hsn-code"
                  type="text"
                  inputMode="numeric"
                  maxLength={8}
                  value={hsnCode}
                  onChange={(e) => setHsnCode(e.target.value.replace(/\D/g, '').slice(0, 8))}
                  placeholder="e.g. 6211"
                  className="w-full text-xs border border-[#E8E5DF] bg-white px-3 py-2.5 text-[#141413] font-mono focus:border-[#141413] focus:outline-none"
                />
                <p className="text-[10px] text-[#706E6B] mt-1">Required for final GST tax invoice.</p>
              </div>
              <div>
                <label htmlFor="product-uqc" className="block text-[11px] font-medium uppercase tracking-wider text-[#141413] mb-1.5">
                  Unit / UQC
                </label>
                <select
                  id="product-uqc"
                  value={uqc}
                  onChange={(e) => setUqc(e.target.value)}
                  className="w-full text-xs border border-[#E8E5DF] bg-white px-3 py-2.5 text-[#141413] focus:border-[#141413] focus:outline-none"
                >
                  <option value="PCS">PCS — Pieces</option>
                  <option value="NOS">NOS — Numbers</option>
                  <option value="SET">SET — Sets</option>
                  <option value="PRS">PRS — Pairs</option>
                  <option value="MTR">MTR — Metres</option>
                  <option value="BOX">BOX — Boxes</option>
                  <option value="OTH">OTH — Others</option>
                </select>
              </div>
              <div>
                <label htmlFor="product-cess-rate" className="block text-[11px] font-medium uppercase tracking-wider text-[#141413] mb-1.5">
                  Cess Rate (%)
                </label>
                <input
                  id="product-cess-rate"
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  value={cessRate}
                  onChange={(e) => setCessRate(Number(e.target.value) || 0)}
                  placeholder="0"
                  className="w-full text-xs border border-[#E8E5DF] bg-white px-3 py-2.5 text-[#141413] focus:border-[#141413] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="product-gst-desc" className="block text-[11px] font-medium uppercase tracking-wider text-[#141413] mb-1.5">
                  GST Invoice Description
                </label>
                <input
                  id="product-gst-desc"
                  type="text"
                  value={gstDescription}
                  onChange={(e) => setGstDescription(e.target.value)}
                  placeholder="Optional override for invoice"
                  className="w-full text-xs border border-[#E8E5DF] bg-white px-3 py-2.5 text-[#141413] focus:border-[#141413] focus:outline-none"
                />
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

          {/* Section 3: Variant Inventory Vault */}
          <div className="border border-[#E8E5DF] bg-white p-6 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-[#E8E5DF]">
              <div>
                <h3 className="font-serif text-base text-[#141413]">3. Variant Inventory Vault</h3>
                <p className="text-xs text-[#706E6B] mt-0.5">
                  Allocate stock across luxury sizes. Total inventory: <span className="font-semibold text-[#141413]">{totalStockCount} units</span>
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
                      id={`size-${v.size}`}
                      checked={v.selected}
                      onChange={() => handleToggleVariant(v.size)}
                      className="h-3.5 w-3.5 accent-[#141413] border-[#E8E5DF]"
                    />
                    <label htmlFor={`size-${v.size}`} className="font-medium text-xs text-[#141413] cursor-pointer">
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

          {/* Section 4: Specifications & Artisan Craftsmanship */}
          <div className="border border-[#E8E5DF] bg-white p-6 space-y-5">
            <h3 className="font-serif text-base text-[#141413] pb-3 border-b border-[#E8E5DF] flex items-center justify-between">
              <span>4. Artisan Craftsmanship & Care</span>
              <span className="text-[10px] uppercase font-sans tracking-wider text-[#9E8975]">
                Luxury Specifications
              </span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="product-fabric-select" className="block text-[11px] font-medium uppercase tracking-wider text-[#141413] mb-1.5">
                  Primary Approved Fabric <span className="text-red-600">*</span>
                </label>
                <select
                  id="product-fabric-select"
                  value={fabricDetails}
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
                <p className="text-[10px] text-[#706E6B] mt-1">
                  Only approved primary fabrics are permitted in the active catalog.
                </p>
              </div>

              <div>
                <label className="block text-[11px] font-medium uppercase tracking-wider text-[#141413] mb-1.5">
                  Wash & Garment Care
                </label>
                <input
                  type="text"
                  value={washCare}
                  onChange={(e) => setWashCare(e.target.value)}
                  placeholder="e.g. Dry clean only. Store wrapped in pure muslin cloth."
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
                placeholder="Handcrafted in India"
                className="w-full text-xs border border-[#E8E5DF] bg-white px-3 py-2 text-[#141413] focus:border-[#141413] focus:outline-none"
              />
            </div>

            {/* Bullet Points */}
            <div className="space-y-2 pt-2">
              <label className="block text-[11px] font-medium uppercase tracking-wider text-[#141413]">
                Editorial Highlights (Bullet Points)
              </label>

              <div className="space-y-1.5">
                {details.map((detail, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <span className="text-xs text-[#9E8975]">•</span>
                    <span className="text-xs text-[#141413] flex-1">{detail}</span>
                    <button
                      type="button"
                      aria-label="Remove editorial detail"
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
                  placeholder="Add editorial detail (e.g. 'Concealed side zipper with hook closure')..."
                  className="flex-1 text-xs border border-[#E8E5DF] bg-white px-3 py-1.5 text-[#141413] focus:border-[#141413] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleAddDetail}
                  className="px-3 py-1.5 border border-[#E8E5DF] bg-[#FBFBF9] text-xs text-[#141413] hover:bg-[#F4F1EA] transition-colors"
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

        {/* Right Column: 1 Span (Media, Categorization, Badges) */}
        <div className="space-y-8">
          {/* Categorization & Lookbook Card */}
          <div className="border border-[#E8E5DF] bg-white p-6 space-y-4">
            <h3 className="font-serif text-base text-[#141413] pb-3 border-b border-[#E8E5DF]">
              Catalog Categorization
            </h3>

            <div className="space-y-3">
              <div>
                <label htmlFor="product-category" className="block text-[11px] font-medium uppercase tracking-wider text-[#141413] mb-1.5">
                  Category <span className="text-red-600">*</span>
                </label>
                <select
                  id="product-category"
                  name="categorySlug"
                  value={categorySlug}
                  onChange={(e) => {
                    setCategorySlug(e.target.value);
                    setVarietySlug('');
                    setVarietyName('');
                  }}
                  disabled={isLookupsLoading}
                  className="w-full text-xs border border-[#E8E5DF] bg-white px-3 py-2 text-[#141413] focus:border-[#141413] focus:outline-none"
                  required
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.slug}>
                      {c.name}
                    </option>
                  ))}
                </select>

                {/* Variety Selector filtered by Category */}
                <div className="mt-3">
                  <label htmlFor="product-variety" className="block text-[11px] font-medium uppercase tracking-wider text-[#141413] mb-1.5">
                    Variety (Optional)
                  </label>
                  <select
                    id="product-variety"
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
                    disabled={isLookupsLoading}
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
                    <label htmlFor="product-custom-category" className="block text-[10px] uppercase font-semibold text-[#706E6B] mb-1">
                      Specify Custom Category / Classification (Optional):
                    </label>
                    <input
                      id="product-custom-category"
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
                    const checked = collectionSlugs.includes(col.slug) || collectionSlug === col.slug;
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

              <PlacementTagSelector selectedTags={tags} onChange={setTags} />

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
            </div>
          </div>

          {/* Colorways & Color-Based Product Photography */}
          <div className="border border-[#E8E5DF] bg-white p-6 space-y-4">
            <h3 className="font-serif text-base text-[#141413] pb-3 border-b border-[#E8E5DF]">
              Garment Colorways
            </h3>

            <div className="space-y-2">
              {colors.map((c, i) => (
                <div key={i} className="flex items-center justify-between p-2 border border-[#E8E5DF] bg-[#FBFBF9]">
                  <div className="flex items-center gap-2">
                    <span
                      className="h-4 w-4 rounded-full border border-[#E8E5DF] shadow-2xs"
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
                  placeholder="Color name (e.g. Sage Green)"
                  className="flex-1 text-xs border border-[#E8E5DF] bg-white px-2.5 py-1.5 text-[#141413]"
                />
                <input
                  type="color"
                  value={newColorHex}
                  onChange={(e) => setNewColorHex(e.target.value)}
                  className="h-8 w-8 border border-[#E8E5DF] p-0.5 cursor-pointer bg-white"
                  title="Pick color"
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

            <div className="pt-3 border-t border-[#E8E5DF]">
              <SectionErrorBoundary title="Product Photography – Color Galleries">
                <ColorWiseGalleryEditor
                  colors={colors}
                  onColorsChange={setColors}
                  onDefaultPrimaryImageChange={(url) => setPrimaryImage(url)}
                  expandedColorKey={expandedColorKey}
                  onExpandedColorKeyChange={setExpandedColorKey}
                  legacyImagesCount={galleryImages.length + (primaryImage ? 1 : 0)}
                />
              </SectionErrorBoundary>
            </div>
          </div>

          {/* Editorial Badging & Commercial Visibility */}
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
                  <p className="text-[10px] text-[#706E6B]">Highlight in the primary editorial grid</p>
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
                  <p className="text-[10px] text-[#706E6B]">Attach trending ribbon on catalog thumbnails</p>
                </div>
              </label>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
