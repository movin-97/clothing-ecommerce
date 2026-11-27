'use client';

// ==============================================================================
// ELAVIN FASHION HUB — Admin Varieties Management (/admin/varieties)
// Manages the Kurtis & Kurti Sets Varieties taxonomy linked to public.varieties
// ==============================================================================

import React, { useState, useEffect, useCallback } from 'react';
import { Plus, RefreshCw, Sliders, Edit2, Trash2, Check, X } from 'lucide-react';
import {
  AdminPageHeader,
  DataTable,
  DataTableToolbar,
  StatusBadge,
  ErrorState,
  ConfirmationDialog,
  type Column,
} from '@/components/admin';
import { useStaffAuth } from '@/features/admin/context/StaffAuthContext';
import { AccessDenied } from '@/features/admin/components/AccessDenied';
import {
  fetchAdminVarieties,
  fetchCategoriesForSelect,
  createAdminVariety,
  updateAdminVariety,
  deleteAdminVariety,
  type AdminVarietyItem,
  type CategoryOption,
} from '@/features/admin/services/admin-catalog-service';
import { useToast } from '@/components/shared';

export default function AdminVarietiesPage() {
  const { toast } = useToast();
  const { hasPermission, isSuperAdmin } = useStaffAuth();
  const canManage =
    isSuperAdmin || hasPermission('CATEGORY_MANAGE') || hasPermission('PRODUCT_CREATE');

  const [varieties, setVarieties] = useState<AdminVarietyItem[]>([]);
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Create / Inline Edit Form State
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formName, setFormName] = useState('');
  const [formSlug, setFormSlug] = useState('');
  const [formCategory, setFormCategory] = useState('kurtis');
  const [formFabric, setFormFabric] = useState('Pure Cotton');
  const [formPrice, setFormPrice] = useState('799');
  const [formDescription, setFormDescription] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const [targetDeactivate, setTargetDeactivate] = useState<AdminVarietyItem | null>(null);
  const [isDeactivating, setIsDeactivating] = useState(false);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [varRows, catRows] = await Promise.all([
        fetchAdminVarieties({ search, categorySlug: categoryFilter }),
        fetchCategoriesForSelect(),
      ]);
      setVarieties(varRows);
      setCategories(catRows);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load varieties.');
    } finally {
      setIsLoading(false);
    }
  }, [search, categoryFilter]);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchAdminVarieties({ search, categorySlug: categoryFilter }),
      fetchCategoriesForSelect(),
    ])
      .then(([varRows, catRows]) => {
        if (!active) return;
        setVarieties(varRows);
        setCategories(catRows);
        setError(null);
        setIsLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load varieties.');
        setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [search, categoryFilter]);

  const handleNameChange = (val: string) => {
    setFormName(val);
    if (!editingId) {
      setFormSlug(
        val
          .toLowerCase()
          .trim()
          .replace(/[^a-z0-9\s-]/g, '')
          .replace(/\s+/g, '-')
      );
    }
  };

  const handleStartEdit = (v: AdminVarietyItem) => {
    setEditingId(v.id);
    setFormName(v.name);
    setFormSlug(v.slug);
    setFormCategory(v.categorySlug);
    setFormFabric(v.primaryFabric);
    setFormPrice(String(v.recommendedPrice));
    setFormDescription(v.description || '');
    setShowCreateForm(true);
  };

  const resetForm = () => {
    setShowCreateForm(false);
    setEditingId(null);
    setFormName('');
    setFormSlug('');
    setFormCategory(categories[0]?.slug || 'kurtis');
    setFormFabric('Pure Cotton');
    setFormPrice('799');
    setFormDescription('');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim() || !formSlug.trim() || !formCategory) {
      toast.error('Name, slug, and category are required.');
      return;
    }

    setIsSaving(true);
    try {
      if (editingId) {
        await updateAdminVariety(editingId, {
          name: formName.trim(),
          categorySlug: formCategory,
          primaryFabric: formFabric.trim(),
          recommendedPrice: Number(formPrice) || 0,
          description: formDescription.trim() || undefined,
        });
        toast.success(`Variety "${formName}" updated.`);
      } else {
        await createAdminVariety({
          name: formName.trim(),
          slug: formSlug.trim(),
          categorySlug: formCategory,
          primaryFabric: formFabric.trim(),
          recommendedPrice: Number(formPrice) || 0,
          description: formDescription.trim() || undefined,
          isActive: true,
        });
        toast.success(`Variety "${formName}" created.`);
      }
      resetForm();
      loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmDeactivate = async () => {
    if (!targetDeactivate) return;
    setIsDeactivating(true);
    try {
      await deleteAdminVariety(targetDeactivate.id);
      toast.success(`Variety "${targetDeactivate.name}" deactivated.`);
      setTargetDeactivate(null);
      loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Deactivation failed.');
    } finally {
      setIsDeactivating(false);
    }
  };

  if (!canManage) {
    return <AccessDenied message="You do not have permission to manage product varieties." />;
  }

  const columns: Column<AdminVarietyItem>[] = [
    {
      header: 'Variety',
      cell: (row) => (
        <div>
          <p className="font-medium text-xs text-[#141413]">{row.name}</p>
          <p className="font-mono text-[10px] text-[#706E6B]">{row.slug}</p>
        </div>
      ),
    },
    {
      header: 'Category',
      cell: (row) => (
        <span className="text-xs uppercase tracking-wider font-medium text-[#55534E]">
          {row.categorySlug === 'kurti-sets' ? 'Kurti Sets' : row.categorySlug}
        </span>
      ),
    },
    {
      header: 'Primary Fabric',
      cell: (row) => (
        <span className="text-xs text-[#141413]">{row.primaryFabric || '—'}</span>
      ),
    },
    {
      header: 'Rec. Price',
      cell: (row) => (
        <span className="text-xs font-medium tabular-nums text-[#141413]">
          ₹{row.recommendedPrice.toLocaleString('en-IN')}
        </span>
      ),
    },
    {
      header: 'Status',
      cell: (row) => (
        <StatusBadge status={row.isActive ? 'ACTIVE' : 'INACTIVE'} />
      ),
    },
    {
      header: 'Actions',
      className: 'text-right',
      cell: (row) => (
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => handleStartEdit(row)}
            className="p-1.5 border border-[#E8E5DF] bg-white text-[#141413] hover:border-[#141413] transition-colors cursor-pointer"
            aria-label={`Edit ${row.name}`}
          >
            <Edit2 className="h-3.5 w-3.5" />
          </button>
          {row.isActive && (
            <button
              type="button"
              onClick={() => setTargetDeactivate(row)}
              className="p-1.5 border border-[#E8E5DF] bg-white text-rose-700 hover:border-rose-600 transition-colors cursor-pointer"
              aria-label={`Deactivate ${row.name}`}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6 pb-16">
      <AdminPageHeader
        title="Product Varieties & Fabrics"
        subtitle="Manage Kurtis and Kurti Sets variety classifications, recommended fabrics, and base price tiers"
        breadcrumbs={[
          { label: 'Catalog', href: '/admin/products' },
          { label: 'Varieties' },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadData}
              className="flex items-center gap-1.5 px-3 py-2 border border-[#E8E5DF] bg-white text-xs font-medium text-[#141413] hover:border-[#141413] cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={() => {
                resetForm();
                setShowCreateForm(true);
              }}
              className="flex items-center gap-1.5 px-4 py-2 bg-[#141413] text-white text-xs font-medium uppercase tracking-wider hover:bg-[#9E8975] transition-colors cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>New Variety</span>
            </button>
          </div>
        }
      />

      {showCreateForm && (
        <form
          onSubmit={handleSave}
          className="border border-[#E8E5DF] bg-white p-6 space-y-4 shadow-2xs"
        >
          <div className="flex items-center justify-between pb-3 border-b border-[#E8E5DF]">
            <div className="flex items-center gap-2">
              <Sliders className="h-4 w-4 text-[#9E8975]" />
              <h2 className="font-serif text-base text-[#141413]">
                {editingId ? 'Edit Variety' : 'Register New Variety'}
              </h2>
            </div>
            <button
              type="button"
              onClick={resetForm}
              className="text-[#706E6B] hover:text-[#141413] p-1"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div>
              <label className="block text-[11px] font-medium uppercase tracking-wider text-[#141413] mb-1">
                Category
              </label>
              <select
                value={formCategory}
                onChange={(e) => setFormCategory(e.target.value)}
                className="w-full text-xs border border-[#E8E5DF] bg-white px-3 py-2 text-[#141413]"
              >
                {categories.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium uppercase tracking-wider text-[#141413] mb-1">
                Variety Name
              </label>
              <input
                type="text"
                value={formName}
                onChange={(e) => handleNameChange(e.target.value)}
                placeholder="e.g. Printed Straight Kurti"
                required
                className="w-full text-xs border border-[#E8E5DF] bg-white px-3 py-2 text-[#141413]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium uppercase tracking-wider text-[#141413] mb-1">
                Slug
              </label>
              <input
                type="text"
                value={formSlug}
                onChange={(e) => setFormSlug(e.target.value)}
                disabled={Boolean(editingId)}
                required
                className="w-full font-mono text-xs border border-[#E8E5DF] bg-[#FBFBF9] px-3 py-2 text-[#141413] disabled:opacity-60"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium uppercase tracking-wider text-[#141413] mb-1">
                Primary Fabric
              </label>
              <input
                type="text"
                value={formFabric}
                onChange={(e) => setFormFabric(e.target.value)}
                placeholder="Pure Cotton"
                required
                className="w-full text-xs border border-[#E8E5DF] bg-white px-3 py-2 text-[#141413]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium uppercase tracking-wider text-[#141413] mb-1">
                Rec. Price (₹)
              </label>
              <input
                type="number"
                min={0}
                value={formPrice}
                onChange={(e) => setFormPrice(e.target.value)}
                className="w-full text-xs border border-[#E8E5DF] bg-white px-3 py-2 text-[#141413]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-medium uppercase tracking-wider text-[#141413] mb-1">
              Description
            </label>
            <input
              type="text"
              value={formDescription}
              onChange={(e) => setFormDescription(e.target.value)}
              placeholder="Target occasion, fabric details, cut notes..."
              className="w-full text-xs border border-[#E8E5DF] bg-white px-3 py-2 text-[#141413]"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={resetForm}
              className="px-4 py-2 border border-[#E8E5DF] text-xs font-medium text-[#55534E] hover:text-[#141413] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center gap-1.5 px-5 py-2 bg-[#141413] text-white text-xs font-medium uppercase tracking-wider hover:bg-[#9E8975] disabled:opacity-50 cursor-pointer"
            >
              <Check className="h-3.5 w-3.5" />
              <span>{isSaving ? 'Saving...' : 'Save Variety'}</span>
            </button>
          </div>
        </form>
      )}

      {error ? (
        <ErrorState message={error} onRetry={loadData} />
      ) : (
        <div className="space-y-4">
          <DataTableToolbar
            searchQuery={search}
            onSearchChange={setSearch}
            searchPlaceholder="Search variety, slug, or fabric..."
            hasActiveFilters={Boolean(search || categoryFilter !== 'ALL')}
            onClearFilters={() => {
              setSearch('');
              setCategoryFilter('ALL');
            }}
            filters={
              <select
                aria-label="Filter by category"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="h-9 border border-[#E8E5DF] bg-white px-3 text-xs text-[#141413] focus:border-[#141413] focus:outline-none"
              >
                <option value="ALL">All Categories</option>
                <option value="kurtis">Kurtis</option>
                <option value="kurti-sets">Kurti Sets</option>
              </select>
            }
          />

          <DataTable
            columns={columns}
            data={varieties}
            isLoading={isLoading}
            rowKey={(row) => row.id}
            emptyTitle="No varieties found"
            emptyDescription="Create a new Kurti or Kurti Set variety to organize products cleanly."
          />
        </div>
      )}

      <ConfirmationDialog
        isOpen={Boolean(targetDeactivate)}
        onClose={() => setTargetDeactivate(null)}
        onConfirm={handleConfirmDeactivate}
        title="Deactivate Variety"
        message={`Are you sure you want to deactivate "${targetDeactivate?.name}"? Existing products linked to it remain visible unless archived.`}
        confirmLabel="Deactivate"
        isLoading={isDeactivating}
      />
    </div>
  );
}
