'use client';

// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Admin Collection Details View (/admin/collections/[collectionId])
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
  Sparkles,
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
  fetchAdminCollectionById,
  deleteAdminCollection,
  type AdminCollectionDetail,
} from '@/features/admin/services/admin-catalog-service';
import { useToast } from '@/components/shared';

interface CollectionProductItem {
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

export default function AdminCollectionDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { toast } = useToast();
  const { hasPermission, isSuperAdmin } = useStaffAuth();
  const collectionId = params.collectionId as string;

  const canManage = isSuperAdmin || hasPermission('COLLECTION_MANAGE') || hasPermission('PRODUCT_CREATE');

  const [collection, setCollection] = useState<AdminCollectionDetail | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [isDialogOpen, setIsDialogOpen] = useState<boolean>(false);
  const [isActionPending, setIsActionPending] = useState<boolean>(false);

  const loadCollection = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchAdminCollectionById(collectionId);
      if (!data) {
        setError(`Collection "${collectionId}" not found.`);
      } else {
        setCollection(data);
      }
    } catch (err: unknown) {
      console.error('[AdminCollectionDetail] Load error:', err);
      setError('Unable to load collection details.');
    } finally {
      setIsLoading(false);
    }
  }, [collectionId]);

  useEffect(() => {
    let isMounted = true;
    fetchAdminCollectionById(collectionId)
      .then((data) => {
        if (!isMounted) return;
        if (!data) {
          setError(`Collection "${collectionId}" not found.`);
        } else {
          setCollection(data);
        }
        setIsLoading(false);
      })
      .catch((err) => {
        if (!isMounted) return;
        console.error('[AdminCollectionDetail] Initial load error:', err);
        setError('Unable to load collection details.');
        setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [collectionId]);

  const handleDeactivate = async () => {
    if (!collection) return;
    setIsActionPending(true);
    try {
      await deleteAdminCollection(collection.id, false);
      toast.success(`Collection "${collection.title}" deactivated.`);
      setIsDialogOpen(false);
      loadCollection();
    } catch (err: unknown) {
      console.error('[AdminCollectionDetail] Action error:', err);
      const msg = err instanceof Error ? err.message : 'Action failed';
      toast.error(msg);
    } finally {
      setIsActionPending(false);
    }
  };

  const productColumns: Column<CollectionProductItem>[] = [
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

  if (error || !collection) {
    return (
      <ErrorState
        title="Collection Not Found"
        message={error || 'Unable to locate lookbook collection.'}
        onRetry={loadCollection}
      />
    );
  }

  return (
    <div className="space-y-8 pb-16">
      {/* Header */}
      <AdminPageHeader
        title={collection.title}
        subtitle={`Seasonal Capsule Lookbook | Slug: ${collection.slug} | Registered ${new Date(collection.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}`}
        breadcrumbs={[
          { label: 'Catalog', href: '/admin/products' },
          { label: 'Collections', href: '/admin/collections' },
          { label: collection.title },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <Link
              href="/admin/collections"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs border border-[#E8E5DF] text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to Collections</span>
            </Link>

            <Link
              href={`/collections/${collection.slug}`}
              target="_blank"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs border border-[#E8E5DF] bg-white text-[#141413] hover:bg-[#F4F1EA] transition-colors"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>View Storefront</span>
            </Link>

            {canManage && (
              <Link
                href={`/admin/collections/${collection.id}/edit`}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#141413] text-white text-xs uppercase tracking-wider font-medium hover:bg-[#9E8975] transition-colors"
              >
                <Edit2 className="h-3.5 w-3.5" />
                <span>Edit Lookbook</span>
              </Link>
            )}

            {canManage && collection.isActive && (
              <button
                type="button"
                onClick={() => setIsDialogOpen(true)}
                className="p-2 border border-[#E8E5DF] bg-white text-[#706E6B] hover:text-red-700 hover:bg-red-50 transition-colors"
                title="Deactivate collection"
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
              status={collection.isActive ? 'ACTIVE' : 'INACTIVE'}
              type="general"
            />
            {collection.accentTag && (
              <span className="text-[10px] uppercase font-semibold text-[#9E8975] bg-[#FBFBF9] px-2 py-0.5 border border-[#E8E5DF]">
                {collection.accentTag}
              </span>
            )}
          </div>

          {collection.subtitle && (
            <p className="font-serif italic text-sm text-[#9E8975]">{collection.subtitle}</p>
          )}

          <p className="text-xs text-[#706E6B] leading-relaxed whitespace-pre-line">
            {collection.description || 'No editorial storytelling narrative configured for this collection.'}
          </p>

          <div className="flex items-center gap-4 pt-2 text-xs text-[#706E6B]">
            <span>
              URL Route: <strong className="font-mono text-[#141413]">/collections/{collection.slug}</strong>
            </span>
            <span>
              Curated Garments: <strong className="font-semibold text-[#141413]">{collection.productCount}</strong>
            </span>
          </div>
        </div>

        {collection.heroImage && (
          <div className="relative aspect-video w-full bg-[#F4F1EA] border border-[#E8E5DF] overflow-hidden">
            <Image
              src={collection.heroImage}
              alt={collection.title}
              fill
              sizes="280px"
              className="object-cover"
              unoptimized={collection.heroImage.includes('images.unsplash.com')}
            />
          </div>
        )}
      </div>

      {/* Curated Products Data Table */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-serif text-lg text-[#141413]">
            Curated Garments ({collection.products.length})
          </h3>
          <Link
            href="/admin/products/new"
            className="text-xs font-medium text-[#141413] hover:text-[#9E8975] underline"
          >
            Add Garment to Collection &rarr;
          </Link>
        </div>

        <DataTable
          columns={productColumns}
          data={collection.products}
          rowKey={(r) => r.id}
          emptyTitle="No garments assigned to this collection"
          emptyDescription="You can assign garments to this collection by editing products or creating a new garment."
        />
      </div>

      {/* Confirmation Dialog */}
      <ConfirmationDialog
        isOpen={isDialogOpen}
        title="Deactivate Collection"
        message={`Are you sure you want to deactivate "${collection.title}"? It will be hidden from customer storefront campaigns.`}
        confirmLabel="Deactivate Collection"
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
