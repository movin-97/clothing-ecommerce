'use client';

// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Admin Categories Index (/admin/categories)
// Dedicated full-page route conforming to modal restriction policy.
// ==============================================================================

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import {
  Plus,
  Eye,
  Edit2,
  Trash2,
  ExternalLink,
  Layers,
  Percent,
  RefreshCw,
  FolderTree,
} from 'lucide-react';
import {
  AdminPageHeader,
  DataTable,
  DataTableToolbar,
  StatusBadge,
  ConfirmationDialog,
  ErrorState,
  type Column,
} from '@/components/admin';
import { useStaffAuth } from '@/features/admin/context/StaffAuthContext';
import {
  fetchAdminCategories,
  deleteAdminCategory,
  type AdminCategoryItem,
} from '@/features/admin/services/admin-catalog-service';
import { useToast } from '@/components/shared';

export default function AdminCategoriesPage() {
  const router = useRouter();
  const { toast } = useToast();
  const { hasPermission, isSuperAdmin } = useStaffAuth();

  const canManage = isSuperAdmin || hasPermission('CATEGORY_MANAGE') || hasPermission('PRODUCT_CREATE');
  const canDelete = isSuperAdmin;

  const [categories, setCategories] = useState<AdminCategoryItem[]>([]);
  const [search, setSearch] = useState<string>('');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Destructive Confirmation Dialog State
  const [targetCategory, setTargetCategory] = useState<AdminCategoryItem | null>(null);
  const [isActionPending, setIsActionPending] = useState<boolean>(false);

  const loadCategories = useCallback(async (isBackground = false) => {
    if (isBackground) setIsRefreshing(true);
    else setIsLoading(true);
    setError(null);

    try {
      const data = await fetchAdminCategories({
        search,
        status: selectedStatus,
      });
      setCategories(data);
    } catch (err: unknown) {
      console.error('[AdminCategories] Load error:', err);
      setError('Unable to load categories from database.');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [search, selectedStatus]);

  useEffect(() => {
    let isMounted = true;
    fetchAdminCategories({
      search,
      status: selectedStatus,
    })
      .then((data) => {
        if (!isMounted) return;
        setCategories(data);
        setIsLoading(false);
      })
      .catch((err) => {
        if (!isMounted) return;
        console.error('[AdminCategories] Initial load error:', err);
        setError('Unable to load categories.');
        setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [search, selectedStatus]);

  const handleConfirmDeactivate = async () => {
    if (!targetCategory) return;
    setIsActionPending(true);
    try {
      await deleteAdminCategory(targetCategory.id, false);
      toast.success(`Category "${targetCategory.name}" deactivated.`);
      setTargetCategory(null);
      loadCategories(true);
    } catch (err: unknown) {
      console.error('[AdminCategories] Deactivate error:', err);
      const msg = err instanceof Error ? err.message : 'Action failed';
      toast.error(msg);
    } finally {
      setIsActionPending(false);
    }
  };

  const handleResetFilters = () => {
    setSearch('');
    setSelectedStatus('ALL');
    setIsLoading(true);
  };

  const hasActiveFilters = search.trim() !== '' || selectedStatus !== 'ALL';

  const columns: Column<AdminCategoryItem>[] = [
    {
      header: 'Category & Identifier',
      className: 'min-w-[260px]',
      cell: (row) => (
        <div className="flex items-center gap-3">
          <div className="relative h-10 w-10 shrink-0 bg-[#F4F1EA] border border-[#E8E5DF] overflow-hidden">
            {row.image ? (
              <Image
                src={row.image}
                alt={row.name}
                fill
                sizes="40px"
                className="object-cover"
                unoptimized={row.image.includes('images.unsplash.com')}
              />
            ) : (
              <div className="h-full w-full flex items-center justify-center text-[#9E8975]">
                <FolderTree className="h-4 w-4" />
              </div>
            )}
          </div>
          <div>
            <Link
              href={`/admin/categories/${row.id}`}
              className="text-xs font-medium text-[#141413] hover:text-[#9E8975] transition-colors"
            >
              {row.name}
            </Link>
            <div className="flex items-center gap-2 mt-0.5">
              <span className="font-mono text-[10px] text-[#706E6B] bg-[#F4F1EA] px-1.5 py-0.2 border border-[#E8E5DF]">
                {row.slug}
              </span>
            </div>
          </div>
        </div>
      ),
    },
    {
      header: 'Assigned Garments',
      className: 'w-[160px]',
      cell: (row) => (
        <div className="flex items-center gap-1.5">
          <Layers className="h-3.5 w-3.5 text-[#9E8975]" />
          <span className="font-sans font-semibold text-xs text-[#141413]">
            {row.itemCount} {row.itemCount === 1 ? 'garment' : 'garments'}
          </span>
        </div>
      ),
    },
    {
      header: 'Statutory GST Rate',
      className: 'w-[160px]',
      cell: (row) => (
        <div className="flex items-center gap-1">
          <Percent className="h-3.5 w-3.5 text-[#706E6B]" />
          <span className="font-sans font-medium text-xs text-[#141413] bg-[#FBFBF9] px-2 py-0.5 border border-[#E8E5DF]">
            {row.gstRate}% GST
          </span>
        </div>
      ),
    },
    {
      header: 'Display Priority',
      className: 'w-[120px]',
      cell: (row) => (
        <span className="font-mono text-xs text-[#706E6B]">
          #{row.sortOrder}
        </span>
      ),
    },
    {
      header: 'Status',
      className: 'w-[120px]',
      cell: (row) => (
        <StatusBadge
          status={row.isActive ? 'ACTIVE' : 'INACTIVE'}
          type="general"
        />
      ),
    },
    {
      header: 'Actions',
      className: 'w-[140px] text-right',
      cell: (row) => (
        <div className="flex items-center justify-end gap-1">
          <Link
            href={`/admin/categories/${row.id}`}
            className="p-1.5 text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] transition-colors"
            title="View category details and products"
          >
            <Eye className="h-3.5 w-3.5" />
          </Link>

          {canManage && (
            <Link
              href={`/admin/categories/${row.id}/edit`}
              className="p-1.5 text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] transition-colors"
              title="Edit category specifications"
            >
              <Edit2 className="h-3.5 w-3.5" />
            </Link>
          )}

          {canManage && row.isActive && (
            <button
              type="button"
              onClick={() => setTargetCategory(row)}
              className="p-1.5 text-[#706E6B] hover:text-red-700 hover:bg-red-50 transition-colors"
              title="Deactivate category"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}

          <Link
            href={`/category/${row.slug}`}
            target="_blank"
            className="p-1.5 text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] transition-colors"
            title="View storefront page"
          >
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <AdminPageHeader
        title="Apparel Categories"
        subtitle="Hierarchy taxonomies, GST rate rules, and catalog classification branches"
        breadcrumbs={[
          { label: 'Catalog', href: '/admin/products' },
          { label: 'Categories' },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => loadCategories(true)}
              disabled={isLoading || isRefreshing}
              className="inline-flex items-center justify-center p-2 border border-[#E8E5DF] bg-white text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] transition-colors"
              title="Refresh categories"
            >
              <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            </button>

            {canManage && (
              <Link
                href="/admin/categories/new"
                className="inline-flex items-center gap-2 px-4 py-2 bg-[#141413] text-white text-xs uppercase tracking-wider font-medium hover:bg-[#9E8975] transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Create Category</span>
              </Link>
            )}
          </div>
        }
      />

      {/* Toolbar */}
      <DataTableToolbar
        searchQuery={search}
        onSearchChange={(val) => setSearch(val)}
        searchPlaceholder="Filter categories by name or slug..."
        filters={
          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="text-xs border border-[#E8E5DF] bg-white px-3 py-2 text-[#141413] focus:border-[#141413] focus:outline-none"
          >
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">Active Only</option>
            <option value="INACTIVE">Inactive Only</option>
          </select>
        }
        hasActiveFilters={hasActiveFilters}
        onClearFilters={handleResetFilters}
      />

      {error ? (
        <ErrorState
          title="Categories Load Error"
          message={error}
          onRetry={() => loadCategories()}
        />
      ) : (
        <DataTable
          columns={columns}
          data={categories}
          isLoading={isLoading}
          rowKey={(r) => r.id}
          emptyTitle="No categories found"
          emptyDescription="There are no categories configured or matching your search filter."
          emptyActionLabel={canManage ? 'Create Category' : undefined}
          onEmptyAction={canManage ? () => router.push('/admin/categories/new') : undefined}
        />
      )}

      {/* Confirmation Dialog (Modal Policy Adherence) */}
      <ConfirmationDialog
        isOpen={Boolean(targetCategory)}
        title="Deactivate Category"
        message={`Are you sure you want to deactivate "${targetCategory?.name}"? The category will be hidden from customer navigation, but existing products will preserve their category records.`}
        confirmLabel="Deactivate Category"
        isDestructive={true}
        isLoading={isActionPending}
        onConfirm={handleConfirmDeactivate}
        onClose={() => {
          if (!isActionPending) setTargetCategory(null);
        }}
      />
    </div>
  );
}
