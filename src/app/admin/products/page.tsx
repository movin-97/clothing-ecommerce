'use client';

// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Admin Product Catalog Master Index (/admin/products)
// ==============================================================================

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import {
  Plus,
  Eye,
  Edit2,
  Archive,
  Trash2,
  Package,
  Layers,
  Sparkles,
  RefreshCw,
  ExternalLink,
} from 'lucide-react';
import {
  AdminPageHeader,
  DataTable,
  DataTableToolbar,
  SearchInput,
  Pagination,
  StatusBadge,
  ConfirmationDialog,
  ErrorState,
  type Column,
} from '@/components/admin';
import { useStaffAuth } from '@/features/admin/context/StaffAuthContext';
import {
  fetchAdminProducts,
  deleteAdminProduct,
  fetchCategoriesForSelect,
  type AdminProductListItem,
  type CategoryOption,
} from '@/features/admin/services/admin-catalog-service';
import { useToast } from '@/components/shared';
import { useRealtimeSync } from '@/hooks/useRealtimeSync';
import { useBusinessSettings } from '@/features/store-settings';
import {
  applyGlobalPriceAdjustment,
  formatGlobalAdjustmentLabel,
} from '@/lib/pricing/global-price-adjustment';

export default function AdminProductsPage() {
  const router = useRouter();
  const { toast } = useToast();
  const { hasPermission, isSuperAdmin } = useStaffAuth();
  const { globalPriceAdjustmentPercent } = useBusinessSettings();

  const canCreate = isSuperAdmin || hasPermission('PRODUCT_CREATE');
  const canUpdate = isSuperAdmin || hasPermission('PRODUCT_UPDATE');
  const canDelete = isSuperAdmin || hasPermission('PRODUCT_DELETE');

  // Filter & Pagination States
  const [products, setProducts] = useState<AdminProductListItem[]>([]);
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [page, setPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(15);
  const [search, setSearch] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [selectedStockStatus, setSelectedStockStatus] = useState<string>('ALL');

  // UI state
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Destructive Action Modal State
  const [targetProduct, setTargetProduct] = useState<AdminProductListItem | null>(null);
  const [dialogAction, setDialogAction] = useState<'archive' | 'delete' | null>(null);
  const [isActionPending, setIsActionPending] = useState<boolean>(false);

  // Load Categories for Filter Dropdown
  useEffect(() => {
    let isMounted = true;
    fetchCategoriesForSelect()
      .then((cats) => {
        if (isMounted) setCategories(cats);
      })
      .catch((err) => console.warn('[AdminProducts] Failed to load categories:', err));
    return () => {
      isMounted = false;
    };
  }, []);

  // Fetch Products Data
  const loadProducts = useCallback(
    async (targetPage = page, isBackground = false) => {
      if (isBackground) setIsRefreshing(true);
      else setIsLoading(true);
      setError(null);

      try {
        const result = await fetchAdminProducts({
          page: targetPage,
          pageSize,
          search,
          category: selectedCategory,
          status: selectedStatus,
          stockStatus: selectedStockStatus,
        });

        setProducts(result.products);
        setTotalCount(result.totalCount);
        setPage(result.page);
      } catch (err: unknown) {
        console.error('[AdminProducts] Load failed:', err);
        setError('Unable to load products from database. Please verify your connection.');
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [page, pageSize, search, selectedCategory, selectedStatus, selectedStockStatus]
  );

  useEffect(() => {
    let isMounted = true;
    fetchAdminProducts({
      page,
      pageSize,
      search,
      category: selectedCategory,
      status: selectedStatus,
      stockStatus: selectedStockStatus,
    })
      .then((result) => {
        if (!isMounted) return;
        setProducts(result.products);
        setTotalCount(result.totalCount);
        setPage(result.page);
        setIsLoading(false);
      })
      .catch((err) => {
        if (!isMounted) return;
        console.error('[AdminProducts] Initial load failed:', err);
        setError('Unable to load products from database.');
        setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [page, pageSize, search, selectedCategory, selectedStatus, selectedStockStatus]);

  // Real-time synchronization: listen for product catalog updates
  useRealtimeSync({
    table: 'products',
    onChange: () => {
      loadProducts(page, true);
    },
    channelSuffix: 'admin-products-list',
  });

  // Handle Archive / Delete Action Execution
  const handleConfirmAction = async () => {
    if (!targetProduct || !dialogAction) return;
    setIsActionPending(true);

    try {
      const isHardDelete = dialogAction === 'delete';
      await deleteAdminProduct(targetProduct.id, isHardDelete);

      toast.success(
        isHardDelete
          ? `Product "${targetProduct.name}" permanently deleted.`
          : `Product "${targetProduct.name}" archived successfully.`
      );

      setTargetProduct(null);
      setDialogAction(null);
      loadProducts(page, true);
    } catch (err: unknown) {
      console.error('[AdminProducts] Action error:', err);
      toast.error(
        err instanceof Error
          ? err.message
          : 'Failed to complete requested action on product.'
      );
    } finally {
      setIsActionPending(false);
    }
  };

  // Reset Filters
  const handleResetFilters = () => {
    setSearch('');
    setSelectedCategory('ALL');
    setSelectedStatus('ALL');
    setSelectedStockStatus('ALL');
    setPage(1);
    setIsLoading(true);
  };

  const hasActiveFilters =
    search.trim() !== '' ||
    selectedCategory !== 'ALL' ||
    selectedStatus !== 'ALL' ||
    selectedStockStatus !== 'ALL';

  // Table Columns Definition
  const columns: Column<AdminProductListItem>[] = [
    {
      header: 'Garment & Identifier',
      className: 'min-w-[280px]',
      cell: (row) => (
        <div className="flex items-center gap-3">
          <div className="relative h-12 w-9 shrink-0 bg-[#F4F1EA] border border-[#E8E5DF] overflow-hidden">
            {row.primaryImage ? (
              <Image
                src={row.primaryImage}
                alt={row.name}
                fill
                sizes="36px"
                className="object-cover"
                unoptimized={row.primaryImage.includes('images.unsplash.com')}
              />
            ) : (
              <div className="h-full w-full flex items-center justify-center text-[#9E8975]">
                <Package className="h-4 w-4" />
              </div>
            )}
          </div>
          <div className="flex flex-col min-w-0">
            <Link
              href={`/admin/products/${row.id}`}
              className="text-xs font-medium text-[#141413] hover:text-[#9E8975] transition-colors truncate max-w-[200px]"
              title={row.name}
            >
              {row.name}
            </Link>
            <div className="flex items-center gap-2 mt-0.5">
              <span className="font-mono text-[10px] text-[#706E6B] bg-[#F4F1EA] px-1.5 py-0.5 border border-[#E8E5DF]">
                {row.sku}
              </span>
              {row.isFeatured && (
                <span className="inline-flex items-center gap-0.5 text-[9px] uppercase tracking-wider text-amber-700 bg-amber-50 px-1 py-0.2 border border-amber-200">
                  <Sparkles className="h-2.5 w-2.5" /> Featured
                </span>
              )}
            </div>
          </div>
        </div>
      ),
    },
    {
      header: 'Category',
      className: 'w-[140px]',
      cell: (row) => (
        <span className="inline-block text-[11px] uppercase tracking-wider text-[#706E6B] bg-[#FBFBF9] px-2 py-1 border border-[#E8E5DF]">
          {row.categorySlug || 'Unassigned'}
        </span>
      ),
    },
    {
      header: 'Price (INR)',
      className: 'w-[170px]',
      cell: (row) => {
        const effectivePrice = applyGlobalPriceAdjustment(
          row.basePrice,
          globalPriceAdjustmentPercent
        );
        const hasGlobalAdj = globalPriceAdjustmentPercent !== 0;
        const effectiveOriginal =
          row.originalPrice && row.originalPrice > row.basePrice
            ? applyGlobalPriceAdjustment(row.originalPrice, globalPriceAdjustmentPercent)
            : null;
        return (
          <div className="flex flex-col">
            <span className="font-sans font-semibold text-xs text-[#141413]">
              ₹{effectivePrice.toLocaleString('en-IN')}
            </span>
            {effectiveOriginal && (
              <span className="font-sans text-[10px] text-[#706E6B] line-through">
                ₹{effectiveOriginal.toLocaleString('en-IN')}
              </span>
            )}
            {hasGlobalAdj && (
              <span className="font-sans text-[10px] text-[#9E8975] mt-0.5">
                Base: ₹{row.basePrice.toLocaleString('en-IN')} ({formatGlobalAdjustmentLabel(globalPriceAdjustmentPercent)})
              </span>
            )}
          </div>
        );
      },
    },
    {
      header: 'Inventory Vault',
      className: 'w-[160px]',
      cell: (row) => {
        const variantCount = row.sizes.length;
        return (
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <span className="font-sans font-semibold text-xs text-[#141413]">
                {row.totalStock} units
              </span>
              <StatusBadge status={row.stockStatus} type="stock" />
            </div>
            <span className="text-[10px] text-[#706E6B]">
              {variantCount} {variantCount === 1 ? 'size' : 'sizes'} configured
            </span>
          </div>
        );
      },
    },
    {
      header: 'Status',
      className: 'w-[120px]',
      cell: (row) => {
        return <StatusBadge status={row.status} type="product" />;
      },
    },
    {
      header: 'Actions',
      className: 'w-[160px] text-right',
      cell: (row) => (
        <div className="flex items-center justify-end gap-1">
          <Link
            href={`/admin/products/${row.id}`}
            className="p-1.5 text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] transition-colors"
            title="View garment details"
          >
            <Eye className="h-3.5 w-3.5" />
          </Link>

          {canUpdate && (
            <Link
              href={`/admin/products/${row.id}/edit`}
              className="p-1.5 text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] transition-colors"
              title="Edit garment & inventory"
            >
              <Edit2 className="h-3.5 w-3.5" />
            </Link>
          )}

          {canUpdate && row.status !== 'ARCHIVED' && (
            <button
              type="button"
              onClick={() => {
                setTargetProduct(row);
                setDialogAction('archive');
              }}
              className="p-1.5 text-[#706E6B] hover:text-amber-700 hover:bg-amber-50 transition-colors"
              title="Archive garment"
            >
              <Archive className="h-3.5 w-3.5" />
            </button>
          )}

          {canDelete && isSuperAdmin && (
            <button
              type="button"
              onClick={() => {
                setTargetProduct(row);
                setDialogAction('delete');
              }}
              className="p-1.5 text-[#706E6B] hover:text-red-700 hover:bg-red-50 transition-colors"
              title="Permanently delete product"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}

          <Link
            href={`/products/${row.slug}`}
            target="_blank"
            className="p-1.5 text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] transition-colors"
            title="Preview on live storefront"
          >
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>
        </div>
      ),
    },
  ];

  // Dynamic Context-Aware Empty State Logic (Phase 3.3)
  let emptyTitle = 'No garments found in catalog';
  let emptyDescription = 'No products match your current view configuration.';
  let emptyActionLabel: string | undefined = undefined;
  let onEmptyAction: (() => void) | undefined = undefined;

  if (search.trim() !== '') {
    emptyTitle = `No garments matching "${search}"`;
    emptyDescription =
      'We could not find any products matching your search query. Check for spelling errors or try searching by SKU, title, or slug.';
    emptyActionLabel = 'Clear Search Query';
    onEmptyAction = () => {
      setSearch('');
      setPage(1);
    };
  } else if (hasActiveFilters) {
    emptyTitle = 'No garments match selected filters';
    emptyDescription =
      'No products match the active category, publishing status, or stock level criteria. Try resetting your filter selections.';
    emptyActionLabel = 'Reset All Filters';
    onEmptyAction = handleResetFilters;
  } else {
    emptyTitle = 'Your product catalog is empty';
    emptyDescription =
      'No luxury garments have been created in the database yet. Add your first piece to begin populating the Elavin catalog.';
    emptyActionLabel = canCreate ? 'Create First Garment' : undefined;
    onEmptyAction = canCreate ? () => router.push('/admin/products/new') : undefined;
  }

  return (
    <div className="space-y-6">
      {/* Page Header with Aligned Actions */}
      <AdminPageHeader
        title="Product Vault & Catalog"
        subtitle="Luxury garment master inventory, SKU indexes, and commercial publishing states"
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => loadProducts(page, true)}
              disabled={isLoading || isRefreshing}
              className="inline-flex items-center justify-center h-9 w-9 border border-[#E8E5DF] bg-white text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] rounded-xs transition-colors"
              title="Refresh product catalog"
              aria-label="Refresh product catalog"
            >
              <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            </button>

            {canCreate && (
              <Link
                href="/admin/products/new"
                className="inline-flex items-center gap-2 h-9 px-4 bg-[#141413] text-white text-xs uppercase tracking-wider font-medium hover:bg-[#9E8975] rounded-xs transition-colors"
              >
                <Plus className="h-4 w-4 stroke-[2]" />
                <span>Create New Garment</span>
              </Link>
            )}
          </div>
        }
      />

      {/* Filter and Search Toolbar with Generous Input Width & Responsive Grid */}
      <DataTableToolbar
        searchQuery={search}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        searchPlaceholder="Search by name, SKU, slug, description, category, price, or status..."
        filters={
          <div className="flex items-center gap-2 flex-wrap">
            <select
              value={selectedCategory}
              onChange={(e) => {
                setSelectedCategory(e.target.value);
                setPage(1);
              }}
              className="h-9 text-xs border border-[#E8E5DF] bg-white px-3 text-[#141413] focus:border-[#141413] focus:ring-1 focus:ring-[#141413] focus:outline-hidden rounded-xs"
            >
              <option value="ALL">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.slug}>
                  {c.name}
                </option>
              ))}
            </select>

            <select
              value={selectedStatus}
              onChange={(e) => {
                setSelectedStatus(e.target.value);
                setPage(1);
              }}
              className="h-9 text-xs border border-[#E8E5DF] bg-white px-3 text-[#141413] focus:border-[#141413] focus:ring-1 focus:ring-[#141413] focus:outline-hidden rounded-xs"
            >
              <option value="ALL">All Publishing Statuses</option>
              <option value="PUBLISHED">Published</option>
              <option value="DRAFT">Draft</option>
              <option value="ARCHIVED">Archived</option>
            </select>

            <select
              value={selectedStockStatus}
              onChange={(e) => {
                setSelectedStockStatus(e.target.value);
                setPage(1);
              }}
              className="h-9 text-xs border border-[#E8E5DF] bg-white px-3 text-[#141413] focus:border-[#141413] focus:ring-1 focus:ring-[#141413] focus:outline-hidden rounded-xs"
            >
              <option value="ALL">All Stock Levels</option>
              <option value="IN_STOCK">In Stock</option>
              <option value="LOW_STOCK">Low Stock</option>
              <option value="OUT_OF_STOCK">Out of Stock</option>
              <option value="PRE_ORDER">Pre-Order</option>
            </select>
          </div>
        }
        hasActiveFilters={hasActiveFilters}
        onClearFilters={handleResetFilters}
      />

      {/* Error state with Clear Retry Action */}
      {error ? (
        <ErrorState
          title="Catalog Synchronization Error"
          message={error}
          onRetry={() => loadProducts(page)}
        />
      ) : (
        /* Data Table with Context-Aware Empty State */
        <div className="space-y-4">
          <DataTable
            columns={columns}
            data={products}
            isLoading={isLoading}
            rowKey={(r) => r.id}
            emptyTitle={emptyTitle}
            emptyDescription={emptyDescription}
            emptyActionLabel={emptyActionLabel}
            onEmptyAction={onEmptyAction}
          />

          {/* Pagination Controls */}
          {totalCount > 0 && (
            <Pagination
              currentPage={page}
              totalPages={Math.max(1, Math.ceil(totalCount / pageSize))}
              totalCount={totalCount}
              pageSize={pageSize}
              onPageChange={(newPage) => {
                setPage(newPage);
                setIsLoading(true);
              }}
              onPageSizeChange={(newSize) => {
                setPageSize(newSize);
                setPage(1);
                setIsLoading(true);
              }}
            />
          )}
        </div>
      )}

      {/* Confirmation Dialog for Destructive Operations (Modal Policy Adherence) */}
      <ConfirmationDialog
        isOpen={Boolean(targetProduct && dialogAction)}
        title={
          dialogAction === 'delete'
            ? 'Permanently Delete Garment'
            : 'Archive Garment from Catalog'
        }
        message={
          dialogAction === 'delete'
            ? `Are you sure you want to permanently delete "${targetProduct?.name}" (SKU: ${targetProduct?.sku})? This will delete all catalog entries, image references, and inventory allocations. This action cannot be undone.`
            : `Are you sure you want to archive "${targetProduct?.name}"? The product will be hidden from customer storefront discovery, but inventory history and order references will remain preserved.`
        }
        confirmLabel={dialogAction === 'delete' ? 'Delete Permanently' : 'Archive Product'}
        isDestructive={dialogAction === 'delete'}
        isLoading={isActionPending}
        onConfirm={handleConfirmAction}
        onClose={() => {
          if (!isActionPending) {
            setTargetProduct(null);
            setDialogAction(null);
          }
        }}
      />
    </div>
  );
}
