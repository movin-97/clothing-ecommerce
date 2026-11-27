'use client';

// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Admin Category Details View (/admin/categories/[categoryId])
// Dedicated full-page route conforming to modal restriction policy.
// ==============================================================================

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Edit2,
  Trash2,
  ExternalLink,
  Layers,
  Percent,
  FolderTree,
  Package,
} from 'lucide-react';
import {
  AdminPageHeader,
  StatusBadge,
  ConfirmationDialog,
  ErrorState,
  DataTable,
  type Column,
} from '@/components/admin';
import { useStaffAuth } from '@/features/admin/context/StaffAuthContext';
import {
  fetchAdminCategoryById,
  deleteAdminCategory,
  type AdminCategoryDetail,
} from '@/features/admin/services/admin-catalog-service';
import { useToast } from '@/components/shared';

interface CategoryProductItem {
  id: string;
  slug: string;
  sku: string;
  name: string;
  basePrice: number;
  primaryImage: string;
  stockStatus: string;
  status: string;
  totalStock: number;
}

export default function AdminCategoryDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { toast } = useToast();
  const { hasPermission, isSuperAdmin } = useStaffAuth();
  const categoryId = params.categoryId as string;

  const canManage = isSuperAdmin || hasPermission('CATEGORY_MANAGE') || hasPermission('PRODUCT_CREATE');

  const [category, setCategory] = useState<AdminCategoryDetail | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [isDialogOpen, setIsDialogOpen] = useState<boolean>(false);
  const [isActionPending, setIsActionPending] = useState<boolean>(false);

  const loadCategory = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchAdminCategoryById(categoryId);
      if (!data) {
        setError(`Category "${categoryId}" not found.`);
      } else {
        setCategory(data);
      }
    } catch (err: unknown) {
      console.error('[AdminCategoryDetail] Load error:', err);
      setError('Unable to load category details.');
    } finally {
      setIsLoading(false);
    }
  }, [categoryId]);

  useEffect(() => {
    let isMounted = true;
    fetchAdminCategoryById(categoryId)
      .then((data) => {
        if (!isMounted) return;
        if (!data) {
          setError(`Category "${categoryId}" not found.`);
        } else {
          setCategory(data);
        }
        setIsLoading(false);
      })
      .catch((err) => {
        if (!isMounted) return;
        console.error('[AdminCategoryDetail] Initial load error:', err);
        setError('Unable to load category details.');
        setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [categoryId]);

  const handleDeactivate = async () => {
    if (!category) return;
    setIsActionPending(true);
    try {
      await deleteAdminCategory(category.id, false);
      toast.success(`Category "${category.name}" deactivated.`);
      setIsDialogOpen(false);
      loadCategory();
    } catch (err: unknown) {
      console.error('[AdminCategoryDetail] Action error:', err);
      const msg = err instanceof Error ? err.message : 'Action failed';
      toast.error(msg);
    } finally {
      setIsActionPending(false);
    }
  };

  const productColumns: Column<CategoryProductItem>[] = [
    {
      header: 'Garment',
      className: 'min-w-[240px]',
      cell: (row) => (
        <div className="flex items-center gap-3">
          <div className="relative h-10 w-8 shrink-0 bg-[#F4F1EA] border border-[#E8E5DF] overflow-hidden">
            {row.primaryImage ? (
              <Image
                src={row.primaryImage}
                alt={row.name}
                fill
                sizes="32px"
                className="object-cover"
                unoptimized={row.primaryImage.includes('images.unsplash.com')}
              />
            ) : (
              <div className="h-full w-full flex items-center justify-center text-[#9E8975]">
                <Package className="h-4 w-4" />
              </div>
            )}
          </div>
          <div>
            <Link
              href={`/admin/products/${row.id}`}
              className="text-xs font-medium text-[#141413] hover:text-[#9E8975] transition-colors"
            >
              {row.name}
            </Link>
            <span className="font-mono text-[10px] text-[#706E6B] block">
              {row.sku}
            </span>
          </div>
        </div>
      ),
    },
    {
      header: 'Retail Price (INR)',
      className: 'w-[140px]',
      cell: (row) => (
        <span className="font-sans font-medium text-xs text-[#141413]">
          ₹{row.basePrice.toLocaleString('en-IN')}
        </span>
      ),
    },
    {
      header: 'Inventory Vault',
      className: 'w-[140px]',
      cell: (row) => (
        <div className="flex items-center gap-2">
          <span className="font-sans font-semibold text-xs text-[#141413]">
            {row.totalStock} units
          </span>
          <StatusBadge status={row.stockStatus} type="stock" />
        </div>
      ),
    },
    {
      header: 'Publishing',
      className: 'w-[120px]',
      cell: (row) => <StatusBadge status={row.status} type="product" />,
    },
    {
      header: 'Actions',
      className: 'w-[100px] text-right',
      cell: (row) => (
        <Link
          href={`/admin/products/${row.id}`}
          className="text-xs text-[#706E6B] hover:text-[#141413] underline"
        >
          View Details
        </Link>
      ),
    },
  ];

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-10 w-64 bg-white border border-[#E8E5DF] animate-pulse" />
        <div className="h-64 bg-white border border-[#E8E5DF] animate-pulse" />
      </div>
    );
  }

  if (error || !category) {
    return (
      <ErrorState
        title="Category Not Found"
        message={error || 'Unable to locate category.'}
        onRetry={loadCategory}
      />
    );
  }

  return (
    <div className="space-y-8 pb-16">
      {/* Header */}
      <AdminPageHeader
        title={category.name}
        subtitle={`Apparel Category | Slug: ${category.slug} | Sort Priority: #${category.sortOrder}`}
        breadcrumbs={[
          { label: 'Catalog', href: '/admin/products' },
          { label: 'Categories', href: '/admin/categories' },
          { label: category.name },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <Link
              href="/admin/categories"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs border border-[#E8E5DF] text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to Categories</span>
            </Link>

            <Link
              href={`/category/${category.slug}`}
              target="_blank"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs border border-[#E8E5DF] bg-white text-[#141413] hover:bg-[#F4F1EA] transition-colors"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>View Storefront</span>
            </Link>

            {canManage && (
              <Link
                href={`/admin/categories/${category.id}/edit`}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#141413] text-white text-xs uppercase tracking-wider font-medium hover:bg-[#9E8975] transition-colors"
              >
                <Edit2 className="h-3.5 w-3.5" />
                <span>Edit Category</span>
              </Link>
            )}

            {canManage && category.isActive && (
              <button
                type="button"
                onClick={() => setIsDialogOpen(true)}
                className="p-2 border border-[#E8E5DF] bg-white text-[#706E6B] hover:text-red-700 hover:bg-red-50 transition-colors"
                title="Deactivate category"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>
        }
      />

      {/* Main Info Card */}
      <div className="border border-[#E8E5DF] bg-white p-6 grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
        <div className="md:col-span-2 space-y-3">
          <div className="flex items-center gap-3">
            <StatusBadge
              status={category.isActive ? 'ACTIVE' : 'INACTIVE'}
              type="general"
            />
            <span className="font-sans font-medium text-xs bg-[#FBFBF9] px-2 py-0.5 border border-[#E8E5DF] text-[#141413]">
              {category.gstRate}% Statutory GST
            </span>
          </div>

          <p className="text-xs text-[#706E6B] leading-relaxed">
            {category.description || 'No editorial description configured for this category.'}
          </p>

          <div className="flex items-center gap-4 pt-2 text-xs text-[#706E6B]">
            <span>
              URL Route: <strong className="font-mono text-[#141413]">/category/{category.slug}</strong>
            </span>
            <span>
              Assigned Products: <strong className="font-semibold text-[#141413]">{category.itemCount}</strong>
            </span>
          </div>
        </div>

        {category.image && (
          <div className="relative aspect-video w-full bg-[#F4F1EA] border border-[#E8E5DF] overflow-hidden">
            <Image
              src={category.image}
              alt={category.name}
              fill
              sizes="280px"
              loading="eager"
              className="object-cover"
              unoptimized={category.image.includes('images.unsplash.com')}
            />
          </div>
        )}
      </div>

      {/* Assigned Products Data Table */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-serif text-lg text-[#141413]">
            Assigned Garments ({category.products.length})
          </h3>
          <Link
            href="/admin/products/new"
            className="text-xs font-medium text-[#141413] hover:text-[#9E8975] underline"
          >
            Add Garment to Category &rarr;
          </Link>
        </div>

        <DataTable
          columns={productColumns}
          data={category.products}
          rowKey={(r) => r.id}
          emptyTitle="No garments assigned to this category"
          emptyDescription="You can assign garments to this category by editing products or creating a new garment."
        />
      </div>

      {/* Confirmation Dialog */}
      <ConfirmationDialog
        isOpen={isDialogOpen}
        title="Deactivate Category"
        message={`Are you sure you want to deactivate "${category.name}"? It will be hidden from customer navigation.`}
        confirmLabel="Deactivate Category"
        isDestructive={true}
        isLoading={isActionPending}
        onConfirm={handleDeactivate}
        onClose={() => {
          if (!isActionPending) setIsDialogOpen(false);
        }}
      />
    </div>
  );
}
