'use client';

// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Admin Collections Master Index (/admin/collections)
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
  Sparkles,
  RefreshCw,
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
  fetchAdminCollections,
  deleteAdminCollection,
  type AdminCollectionItem,
} from '@/features/admin/services/admin-catalog-service';
import { useToast } from '@/components/shared';

export default function AdminCollectionsPage() {
  const router = useRouter();
  const { toast } = useToast();
  const { hasPermission, isSuperAdmin } = useStaffAuth();

  const canManage = isSuperAdmin || hasPermission('COLLECTION_MANAGE') || hasPermission('PRODUCT_CREATE');
  const canDelete = isSuperAdmin;

  const [collections, setCollections] = useState<AdminCollectionItem[]>([]);
  const [search, setSearch] = useState<string>('');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Destructive Confirmation Dialog State
  const [targetCollection, setTargetCollection] = useState<AdminCollectionItem | null>(null);
  const [isActionPending, setIsActionPending] = useState<boolean>(false);

  const loadCollections = useCallback(async (isBackground = false) => {
    if (isBackground) setIsRefreshing(true);
    else setIsLoading(true);
    setError(null);

    try {
      const data = await fetchAdminCollections({
        search,
        status: selectedStatus,
      });
      setCollections(data);
    } catch (err: unknown) {
      console.error('[AdminCollections] Load error:', err);
      setError('Unable to load collections from database.');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [search, selectedStatus]);

  useEffect(() => {
    let isMounted = true;
    fetchAdminCollections({
      search,
      status: selectedStatus,
    })
      .then((data) => {
        if (!isMounted) return;
        setCollections(data);
        setIsLoading(false);
      })
      .catch((err) => {
        if (!isMounted) return;
        console.error('[AdminCollections] Initial load error:', err);
        setError('Unable to load collections.');
        setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [search, selectedStatus]);

  const handleConfirmDeactivate = async () => {
    if (!targetCollection) return;
    setIsActionPending(true);
    try {
      await deleteAdminCollection(targetCollection.id, false);
      toast.success(`Collection "${targetCollection.title}" deactivated.`);
      setTargetCollection(null);
      loadCollections(true);
    } catch (err: unknown) {
      console.error('[AdminCollections] Deactivate error:', err);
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

  const columns: Column<AdminCollectionItem>[] = [
    {
      header: 'Collection & Campaign',
      className: 'min-w-[280px]',
      cell: (row) => (
        <div className="flex items-center gap-3">
          <div className="relative h-12 w-16 shrink-0 bg-[#F4F1EA] border border-[#E8E5DF] overflow-hidden">
            {row.heroImage ? (
              <Image
                src={row.heroImage}
                alt={row.title}
                fill
                sizes="64px"
                className="object-cover"
                unoptimized={row.heroImage.includes('images.unsplash.com')}
              />
            ) : (
              <div className="h-full w-full flex items-center justify-center text-[#9E8975]">
                <Sparkles className="h-4 w-4" />
              </div>
            )}
          </div>
          <div>
            <Link
              href={`/admin/collections/${row.id}`}
              className="text-xs font-medium text-[#141413] hover:text-[#9E8975] transition-colors"
            >
              {row.title}
            </Link>
            {row.subtitle && (
              <p className="text-[10px] text-[#706E6B] truncate max-w-[200px]">{row.subtitle}</p>
            )}
            <div className="flex items-center gap-2 mt-0.5">
              <span className="font-mono text-[10px] text-[#706E6B] bg-[#F4F1EA] px-1.5 py-0.2 border border-[#E8E5DF]">
                {row.slug}
              </span>
              {row.accentTag && (
                <span className="text-[9px] uppercase font-semibold text-[#9E8975] bg-[#FBFBF9] px-1.5 py-0.2 border border-[#E8E5DF]">
                  {row.accentTag}
                </span>
              )}
            </div>
          </div>
        </div>
      ),
    },
    {
      header: 'Curated Garments',
      className: 'w-[160px]',
      cell: (row) => (
        <div className="flex items-center gap-1.5">
          <Layers className="h-3.5 w-3.5 text-[#9E8975]" />
          <span className="font-sans font-semibold text-xs text-[#141413]">
            {row.productCount} {row.productCount === 1 ? 'garment' : 'garments'}
          </span>
        </div>
      ),
    },
    {
      header: 'Registered Date',
      className: 'w-[140px]',
      cell: (row) => (
        <span className="text-xs text-[#706E6B]">
          {new Date(row.createdAt).toLocaleDateString('en-IN', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          })}
        </span>
      ),
    },
    {
      header: 'Publishing',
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
            href={`/admin/collections/${row.id}`}
            className="p-1.5 text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] transition-colors"
            title="View collection details and products"
          >
            <Eye className="h-3.5 w-3.5" />
          </Link>

          {canManage && (
            <Link
              href={`/admin/collections/${row.id}/edit`}
              className="p-1.5 text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] transition-colors"
              title="Edit lookbook narrative and imagery"
            >
              <Edit2 className="h-3.5 w-3.5" />
            </Link>
          )}

          {canManage && row.isActive && (
            <button
              type="button"
              onClick={() => setTargetCollection(row)}
              className="p-1.5 text-[#706E6B] hover:text-red-700 hover:bg-red-50 transition-colors"
              title="Deactivate collection"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}

          <Link
            href={`/collections/${row.slug}`}
            target="_blank"
            className="p-1.5 text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] transition-colors"
            title="View live storefront collection"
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
        title="Seasonal Collections & Lookbooks"
        subtitle="Curated fashion campaigns, capsule lookbooks, and high-editorial garment stories"
        breadcrumbs={[
          { label: 'Catalog', href: '/admin/products' },
          { label: 'Collections' },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => loadCollections(true)}
              disabled={isLoading || isRefreshing}
              className="inline-flex items-center justify-center p-2 border border-[#E8E5DF] bg-white text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] transition-colors"
              title="Refresh collections"
            >
              <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            </button>

            {canManage && (
              <Link
                href="/admin/collections/new"
                className="inline-flex items-center gap-2 px-4 py-2 bg-[#141413] text-white text-xs uppercase tracking-wider font-medium hover:bg-[#9E8975] transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Create Collection</span>
              </Link>
            )}
          </div>
        }
      />

      {/* Toolbar */}
      <DataTableToolbar
        searchQuery={search}
        onSearchChange={(val) => setSearch(val)}
        searchPlaceholder="Filter collections by title or slug..."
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
          title="Collections Load Error"
          message={error}
          onRetry={() => loadCollections()}
        />
      ) : (
        <DataTable
          columns={columns}
          data={collections}
          isLoading={isLoading}
          rowKey={(r) => r.id}
          emptyTitle="No collections found"
          emptyDescription="There are no seasonal lookbooks matching your filter criteria."
          emptyActionLabel={canManage ? 'Create Collection' : undefined}
          onEmptyAction={canManage ? () => router.push('/admin/collections/new') : undefined}
        />
      )}

      {/* Confirmation Dialog (Modal Policy Adherence) */}
      <ConfirmationDialog
        isOpen={Boolean(targetCollection)}
        title="Deactivate Collection"
        message={`Are you sure you want to deactivate "${targetCollection?.title}"? The lookbook will be hidden from customer storefront campaigns.`}
        confirmLabel="Deactivate Collection"
        isDestructive={true}
        isLoading={isActionPending}
        onConfirm={handleConfirmDeactivate}
        onClose={() => {
          if (!isActionPending) setTargetCollection(null);
        }}
      />
    </div>
  );
}
