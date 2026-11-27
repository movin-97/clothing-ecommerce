'use client';

// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Admin Product Detail View (/admin/products/[productId])
// Dedicated full-page route conforming to modal restriction policy.
// ==============================================================================

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Edit2,
  Archive,
  Trash2,
  ExternalLink,
  Package,
  Sparkles,
  Layers,
  ShieldCheck,
  Tag,
  AlertTriangle,
  RefreshCw,
  Info,
} from 'lucide-react';
import {
  AdminPageHeader,
  StatusBadge,
  ConfirmationDialog,
  ErrorState,
} from '@/components/admin';
import { useStaffAuth } from '@/features/admin/context/StaffAuthContext';
import { AccessDenied } from '@/features/admin/components/AccessDenied';
import {
  fetchAdminProductById,
  deleteAdminProduct,
  type AdminProductDetail,
} from '@/features/admin/services/admin-catalog-service';
import { useToast } from '@/components/shared';

export default function AdminProductDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { toast } = useToast();
  const { hasPermission, isSuperAdmin } = useStaffAuth();
  const productId = params.productId as string;

  const canUpdate = isSuperAdmin || hasPermission('PRODUCT_UPDATE');
  const canDelete = isSuperAdmin || hasPermission('PRODUCT_DELETE');

  const [product, setProduct] = useState<AdminProductDetail | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedGalleryIdx, setSelectedGalleryIdx] = useState<number>(0);

  // Destructive modal states (Modal policy: compact confirmation dialog only)
  const [isDialogOpen, setIsDialogOpen] = useState<boolean>(false);
  const [dialogAction, setDialogAction] = useState<'archive' | 'delete'>('archive');
  const [isActionPending, setIsActionPending] = useState<boolean>(false);

  const loadProduct = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchAdminProductById(productId);
      if (!data) {
        setError(`Product with identifier "${productId}" was not found.`);
      } else {
        setProduct(data);
      }
    } catch (err: unknown) {
      console.error('[AdminProductDetail] Failed to load product:', err);
      setError('Unable to load product record from database.');
    } finally {
      setIsLoading(false);
    }
  }, [productId]);

  useEffect(() => {
    let isMounted = true;
    fetchAdminProductById(productId)
      .then((data) => {
        if (!isMounted) return;
        if (!data) {
          setError(`Product with identifier "${productId}" was not found.`);
        } else {
          setProduct(data);
        }
        setIsLoading(false);
      })
      .catch((err) => {
        if (!isMounted) return;
        console.error('[AdminProductDetail] Initial load error:', err);
        setError('Unable to load product record from database.');
        setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [productId]);

  const handleConfirmAction = async () => {
    if (!product) return;
    setIsActionPending(true);

    try {
      const isHardDelete = dialogAction === 'delete';
      await deleteAdminProduct(product.id, isHardDelete);

      toast.success(
        isHardDelete
          ? `Product "${product.name}" permanently deleted.`
          : `Product "${product.name}" archived.`
      );

      if (isHardDelete) {
        router.push('/admin/products');
      } else {
        setIsDialogOpen(false);
        loadProduct();
      }
    } catch (err: unknown) {
      console.error('[AdminProductDetail] Action error:', err);
      const msg = err instanceof Error ? err.message : 'Action failed';
      toast.error(msg);
    } finally {
      setIsActionPending(false);
    }
  };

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

  if (error || !product) {
    return (
      <ErrorState
        title="Product Not Found"
        message={error || 'Unable to locate garment record.'}
        onRetry={loadProduct}
      />
    );
  }

  const allImages = [product.primaryImage, ...product.galleryImages].filter(Boolean);
  const activeImage = allImages[selectedGalleryIdx] || product.primaryImage;
  const gstRate = product.gstRate ?? (product.basePrice > 1000 ? 12 : 5);
  const gstAmount = (product.basePrice * gstRate) / 100;
  const vaultValue = product.totalStock * product.basePrice;

  return (
    <div className="space-y-8 pb-16">
      {/* Page Header */}
      <AdminPageHeader
        title={product.name}
        subtitle={`Master SKU: ${product.sku} | Category: ${product.categorySlug === 'others' && product.customCategory ? `Others (${product.customCategory})` : (product.categorySlug || 'Unassigned')} | Registered ${new Date(product.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}`}
        breadcrumbs={[
          { label: 'Products', href: '/admin/products' },
          { label: product.name },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <Link
              href="/admin/products"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs border border-[#E8E5DF] text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to Catalog</span>
            </Link>

            <Link
              href={`/products/${product.slug}`}
              target="_blank"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs border border-[#E8E5DF] bg-white text-[#141413] hover:bg-[#F4F1EA] transition-colors"
              title="Preview on storefront"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>View Storefront</span>
            </Link>

            {canUpdate && (
              <Link
                href={`/admin/products/${product.id}/edit`}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#141413] text-white text-xs uppercase tracking-wider font-medium hover:bg-[#9E8975] transition-colors"
              >
                <Edit2 className="h-3.5 w-3.5" />
                <span>Edit Garment</span>
              </Link>
            )}

            {canUpdate && product.status !== 'ARCHIVED' && (
              <button
                type="button"
                onClick={() => {
                  setDialogAction('archive');
                  setIsDialogOpen(true);
                }}
                className="p-2 border border-[#E8E5DF] bg-white text-[#706E6B] hover:text-amber-700 hover:bg-amber-50 transition-colors"
                title="Archive product"
              >
                <Archive className="h-4 w-4" />
              </button>
            )}

            {canDelete && isSuperAdmin && (
              <button
                type="button"
                onClick={() => {
                  setDialogAction('delete');
                  setIsDialogOpen(true);
                }}
                className="p-2 border border-[#E8E5DF] bg-white text-[#706E6B] hover:text-red-700 hover:bg-red-50 transition-colors"
                title="Permanently delete product"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>
        }
      />

      {/* Main Grid: Details Left, Media & Commercial Right */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column (2 spans) */}
        <div className="lg:col-span-2 space-y-8">
          {/* Identity & Story Card */}
          <div className="border border-[#E8E5DF] bg-white p-6 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-[#E8E5DF]">
              <div className="flex items-center gap-3">
                <StatusBadge
                  status={product.status}
                  type="product"
                />
                {product.isFeatured && (
                  <span className="inline-flex items-center gap-1 text-[10px] uppercase tracking-wider font-semibold text-amber-800 bg-amber-50 px-2 py-0.5 border border-amber-200">
                    <Sparkles className="h-3 w-3" /> Featured Collection
                  </span>
                )}
                {product.isTrending && (
                  <span className="text-[10px] uppercase tracking-wider font-semibold text-purple-800 bg-purple-50 px-2 py-0.5 border border-purple-200">
                    Trending
                  </span>
                )}
              </div>
              <span className="font-mono text-xs text-[#706E6B] bg-[#F4F1EA] px-2 py-1 border border-[#E8E5DF]">
                {product.sku}
              </span>
            </div>

            {product.tagline && (
              <p className="font-serif italic text-sm text-[#9E8975]">{product.tagline}</p>
            )}

            <div>
              <h4 className="text-[11px] font-medium uppercase tracking-wider text-[#706E6B] mb-2">
                Artisan Narrative & Craftsmanship Story
              </h4>
              <p className="text-xs text-[#141413] leading-relaxed whitespace-pre-line">
                {product.description}
              </p>
            </div>

            {/* Specifications Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-[#E8E5DF]">
              <div>
                <span className="text-[10px] uppercase font-semibold text-[#706E6B] block">
                  Fabric & Weave
                </span>
                <span className="text-xs text-[#141413] mt-0.5 block">
                  {product.fabricDetails || 'Pure Handloom Silk'}
                </span>
              </div>
              <div>
                <span className="text-[10px] uppercase font-semibold text-[#706E6B] block">
                  Care Guidelines
                </span>
                <span className="text-xs text-[#141413] mt-0.5 block">
                  {product.washCare || 'Dry clean only'}
                </span>
              </div>
              <div>
                <span className="text-[10px] uppercase font-semibold text-[#706E6B] block">
                  Artisan Provenance
                </span>
                <span className="text-xs text-[#141413] mt-0.5 block">
                  {product.origin || 'Handcrafted in India'}
                </span>
              </div>
            </div>

            {/* Bullet Highlights */}
            {product.details && product.details.length > 0 && (
              <div className="pt-4 border-t border-[#E8E5DF] space-y-2">
                <h4 className="text-[11px] font-medium uppercase tracking-wider text-[#706E6B]">
                  Editorial Highlights
                </h4>
                <ul className="space-y-1">
                  {product.details.map((bullet, idx) => (
                    <li key={idx} className="flex items-start gap-2 text-xs text-[#141413]">
                      <span className="text-[#9E8975] mt-0.5">•</span>
                      <span>{bullet}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Size Variant & Inventory Vault Breakdown */}
          <div className="border border-[#E8E5DF] bg-white p-6 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-[#E8E5DF]">
              <div>
                <h3 className="font-serif text-base text-[#141413]">Variant Inventory Vault</h3>
                <p className="text-xs text-[#706E6B] mt-0.5">
                  Real-time stock balance across configured size matrix
                </p>
              </div>
              <div className="text-right">
                <span className="text-xs font-semibold text-[#141413] block">
                  {product.totalStock} Total Units
                </span>
                <span className="text-[10px] text-[#706E6B]">
                  Est. Vault Value: ₹{vaultValue.toLocaleString('en-IN')}
                </span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs divide-y divide-[#E8E5DF]">
                <thead className="bg-[#FBFBF9] text-[#706E6B] font-medium uppercase tracking-wider text-[10px]">
                  <tr>
                    <th className="px-4 py-2.5">Size Variant</th>
                    <th className="px-4 py-2.5 text-right">Available Stock</th>
                    <th className="px-4 py-2.5 text-right">Reserved Stock</th>
                    <th className="px-4 py-2.5 text-right">Safety Threshold</th>
                    <th className="px-4 py-2.5 text-right">Vault Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8E5DF] bg-white">
                  {product.sizes.map((size) => {
                    const inv = product.inventoryBreakdown.find((i) => i.size === size);
                    const available = inv ? inv.availableStock : 0;
                    const reserved = inv ? inv.reservedStock : 0;
                    const safety = inv ? inv.safetyStock : 1;

                    return (
                      <tr key={size} className="hover:bg-[#FBFBF9]/60">
                        <td className="px-4 py-3 font-medium text-[#141413]">
                          Size {size}
                        </td>
                        <td className="px-4 py-3 text-right font-sans font-semibold text-[#141413]">
                          {available}
                        </td>
                        <td className="px-4 py-3 text-right font-sans text-[#706E6B]">
                          {reserved}
                        </td>
                        <td className="px-4 py-3 text-right font-sans text-[#706E6B]">
                          {safety}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <StatusBadge
                            status={
                              available <= 0
                                ? 'OUT_OF_STOCK'
                                : available <= safety
                                ? 'LOW_STOCK'
                                : 'IN_STOCK'
                            }
                            type="stock"
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="p-3 bg-[#FBFBF9] border border-[#E8E5DF] flex items-center justify-between text-xs">
              <div className="flex items-center gap-2 text-[#706E6B]">
                <ShieldCheck className="h-4 w-4 text-[#9E8975]" />
                <span>Reserved stock is atomically locked during customer checkout (10m TTL).</span>
              </div>
              {canUpdate && (
                <Link
                  href={`/admin/products/${product.id}/edit`}
                  className="text-xs font-medium text-[#141413] hover:text-[#9E8975] underline"
                >
                  Adjust Stock Quantities &rarr;
                </Link>
              )}
            </div>
          </div>

          {/* Database System Identifiers & Auditing */}
          <div className="border border-[#E8E5DF] bg-white p-6 space-y-4">
            <h3 className="font-serif text-base text-[#141413] pb-3 border-b border-[#E8E5DF]">
              Database Records & System Audit
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <span className="text-[10px] uppercase font-semibold text-[#706E6B] block">
                  Product UUID
                </span>
                <span className="font-mono text-[11px] text-[#141413] bg-[#FBFBF9] px-2 py-1 border border-[#E8E5DF] block mt-1 select-all">
                  {product.id}
                </span>
              </div>
              <div>
                <span className="text-[10px] uppercase font-semibold text-[#706E6B] block">
                  Storefront URL Slug
                </span>
                <span className="font-mono text-[11px] text-[#141413] bg-[#FBFBF9] px-2 py-1 border border-[#E8E5DF] block mt-1 select-all">
                  {product.slug}
                </span>
              </div>
              <div>
                <span className="text-[10px] uppercase font-semibold text-[#706E6B] block">
                  Created Timestamp
                </span>
                <span className="text-xs text-[#141413] mt-1 block">
                  {new Date(product.createdAt).toLocaleString('en-IN')}
                </span>
              </div>
              <div>
                <span className="text-[10px] uppercase font-semibold text-[#706E6B] block">
                  Last Updated Timestamp
                </span>
                <span className="text-xs text-[#141413] mt-1 block">
                  {new Date(product.updatedAt).toLocaleString('en-IN')}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column (1 span) */}
        <div className="space-y-8">
          {/* Visual Gallery Showcase */}
          <div className="border border-[#E8E5DF] bg-white p-6 space-y-4">
            <h3 className="font-serif text-base text-[#141413] pb-3 border-b border-[#E8E5DF] flex items-center justify-between">
              <span>Photography Showcase</span>
              <span className="text-[10px] text-[#9E8975] uppercase">
                {allImages.length} Image(s)
              </span>
            </h3>

            {/* Active Primary View */}
            <div className="relative aspect-3/4 w-full bg-[#F4F1EA] border border-[#E8E5DF] overflow-hidden">
              {activeImage ? (
                <Image
                  src={activeImage}
                  alt={product.name}
                  fill
                  sizes="320px"
                  loading="eager"
                  className="object-cover"
                  unoptimized={true}
                />
              ) : (
                <div className="h-full w-full flex items-center justify-center text-[#9E8975]">
                  <Package className="h-8 w-8" />
                </div>
              )}
            </div>

            {/* Thumbnail Carousel */}
            {allImages.length > 1 && (
              <div className="grid grid-cols-4 gap-2 pt-2">
                {allImages.map((img, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setSelectedGalleryIdx(idx)}
                    className={`relative aspect-3/4 border overflow-hidden transition-all ${
                      selectedGalleryIdx === idx
                        ? 'border-[#141413] ring-1 ring-[#141413]'
                        : 'border-[#E8E5DF] opacity-70 hover:opacity-100'
                    }`}
                  >
                    <Image
                      src={img}
                      alt={`Thumbnail ${idx + 1}`}
                      fill
                      sizes="80px"
                      className="object-cover"
                      unoptimized={true}
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Pricing & GST Tax Breakdown */}
          <div className="border border-[#E8E5DF] bg-white p-6 space-y-4">
            <h3 className="font-serif text-base text-[#141413] pb-3 border-b border-[#E8E5DF]">
              Commercial Financials & Tax
            </h3>

            <div className="space-y-3">
              <div className="flex items-baseline justify-between">
                <span className="text-xs text-[#706E6B]">Base Retail Price</span>
                <span className="font-sans font-semibold text-lg text-[#141413]">
                  ₹{product.basePrice.toLocaleString('en-IN')}
                </span>
              </div>

              {product.originalPrice && product.originalPrice > product.basePrice && (
                <div className="flex items-baseline justify-between">
                  <span className="text-xs text-[#706E6B]">Original / Strike Price</span>
                  <div className="flex items-center gap-2">
                    <span className="font-sans text-xs text-[#706E6B] line-through">
                      ₹{product.originalPrice.toLocaleString('en-IN')}
                    </span>
                    <span className="text-[10px] font-semibold text-red-700 bg-red-50 px-1.5 py-0.5 border border-red-200">
                      -{Math.round(((product.originalPrice - product.basePrice) / product.originalPrice) * 100)}%
                    </span>
                  </div>
                </div>
              )}

              <div className="pt-3 border-t border-[#E8E5DF] space-y-1.5 text-xs">
                <div className="flex justify-between text-[#706E6B]">
                  <span>Applicable GST Rate</span>
                  <span className="font-medium text-[#141413]">{gstRate}%</span>
                </div>
                <div className="flex justify-between text-[#706E6B]">
                  <span>GST Amount / Unit</span>
                  <span className="font-medium text-[#141413]">₹{gstAmount.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-[#706E6B]">
                  <span>Net Price (Excl. Tax)</span>
                  <span className="font-medium text-[#141413]">₹{(product.basePrice - gstAmount).toFixed(2)}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Colorways */}
          {product.colors && product.colors.length > 0 && (
            <div className="border border-[#E8E5DF] bg-white p-6 space-y-4">
              <h3 className="font-serif text-base text-[#141413] pb-3 border-b border-[#E8E5DF]">
                Curated Colorways
              </h3>

              <div className="space-y-2">
                {product.colors.map((c, i) => (
                  <div key={i} className="flex items-center justify-between p-2.5 border border-[#E8E5DF] bg-[#FBFBF9]">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="h-5 w-5 rounded-full border border-[#E8E5DF] shadow-2xs"
                        style={{ backgroundColor: c.hex }}
                      />
                      <span className="text-xs font-medium text-[#141413]">{c.name}</span>
                    </div>
                    <span className="font-mono text-[11px] text-[#706E6B]">{c.hex}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Confirmation Dialog (Modal Policy Adherence) */}
      <ConfirmationDialog
        isOpen={isDialogOpen}
        title={
          dialogAction === 'delete'
            ? 'Permanently Delete Garment'
            : 'Archive Garment from Catalog'
        }
        message={
          dialogAction === 'delete'
            ? `Are you sure you want to permanently delete "${product.name}" (SKU: ${product.sku})? This operation will remove all catalog entries, image records, and inventory balances. This cannot be undone.`
            : `Are you sure you want to archive "${product.name}"? The product will be hidden from public catalog discovery.`
        }
        confirmLabel={dialogAction === 'delete' ? 'Delete Permanently' : 'Archive Product'}
        isDestructive={dialogAction === 'delete'}
        isLoading={isActionPending}
        onConfirm={handleConfirmAction}
        onClose={() => {
          if (!isActionPending) setIsDialogOpen(false);
        }}
      />
    </div>
  );
}
