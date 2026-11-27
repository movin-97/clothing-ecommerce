'use client';

// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Admin Inventory Stock Adjustment Portal (/admin/inventory/[sku]/adjust)
// Dedicated full-page route conforming to modal restriction policy.
// ==============================================================================

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  Sliders,
  History,
  CheckCircle2,
  AlertTriangle,
  Package,
} from 'lucide-react';
import { AdminPageHeader, InlineAlert, ErrorState, StatusBadge } from '@/components/admin';
import { useStaffAuth } from '@/features/admin/context/StaffAuthContext';
import { AccessDenied } from '@/features/admin/components/AccessDenied';
import {
  fetchSkuInventoryDetail,
  recordStockAdjustment,
  type InventoryVaultItem,
  type StockMovementItem,
  type StockAdjustmentPayload,
} from '@/features/admin/services/admin-inventory-service';
import { useToast } from '@/components/shared';

export default function AdminStockAdjustmentPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { toast } = useToast();
  const { hasPermission, isSuperAdmin } = useStaffAuth();

  const sku = decodeURIComponent(params.sku as string);
  const sizeParam = searchParams.get('size') || undefined;

  const canAdjust = isSuperAdmin || hasPermission('INVENTORY_ADJUST');

  const [item, setItem] = useState<InventoryVaultItem | null>(null);
  const [movements, setMovements] = useState<StockMovementItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Form State
  const [newStock, setNewStock] = useState<string>('');
  const [movementType, setMovementType] = useState<
    'MANUAL_ADJUSTMENT' | 'DAMAGE' | 'CYCLE_COUNT' | 'RETURN_RESTOCK'
  >('CYCLE_COUNT');
  const [reason, setReason] = useState<string>('');
  const [notes, setNotes] = useState<string>('');

  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [formError, setFormError] = useState<string | null>(null);

  const handleRetry = () => {
    setIsLoading(true);
    setLoadError(null);
    fetchSkuInventoryDetail(sku, sizeParam)
      .then((data) => {
        if (!data.item) {
          setLoadError(`Inventory record for SKU "${sku}" was not found.`);
        } else {
          setItem(data.item);
          setMovements(data.movements);
          setNewStock(data.item.availableStock.toString());
        }
        setIsLoading(false);
      })
      .catch((err) => {
        console.error('[AdminStockAdjust] Retry load error:', err);
        setLoadError('Failed to load inventory item.');
        setIsLoading(false);
      });
  };

  useEffect(() => {
    let isMounted = true;
    fetchSkuInventoryDetail(sku, sizeParam)
      .then((data) => {
        if (!isMounted) return;
        if (!data.item) {
          setLoadError(`Inventory record for SKU "${sku}" was not found.`);
        } else {
          setItem(data.item);
          setMovements(data.movements);
          setNewStock(data.item.availableStock.toString());
        }
        setIsLoading(false);
      })
      .catch((err) => {
        if (!isMounted) return;
        console.error('[AdminStockAdjust] Initial load error:', err);
        setLoadError('Failed to load inventory item from Supabase.');
        setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [sku, sizeParam]);

  const previousStock = item ? item.availableStock : 0;
  const numNewStock = parseInt(newStock) || 0;
  const quantityDelta = numNewStock - previousStock;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!item) return;

    if (quantityDelta === 0) {
      setFormError('New stock quantity is identical to existing stock. No delta to record.');
      return;
    }

    if (!reason.trim()) {
      setFormError('Mandatory audit justification reason is required for physical inventory adjustments.');
      return;
    }

    const payload: StockAdjustmentPayload = {
      sku: item.sku,
      size: item.size,
      newAvailableStock: numNewStock,
      movementType,
      reason: reason.trim(),
      notes: notes.trim() || undefined,
    };

    setIsSubmitting(true);
    try {
      await recordStockAdjustment(payload);
      toast.success(`Stock adjusted for SKU ${item.sku} (${quantityDelta > 0 ? '+' : ''}${quantityDelta} units).`);
      router.push('/admin/inventory');
    } catch (err: unknown) {
      console.error('[AdminStockAdjust] Submission error:', err);
      const msg = err instanceof Error ? err.message : 'Adjustment failed';
      setFormError(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!canAdjust) {
    return <AccessDenied message="You do not have permission to adjust physical inventory stock." />;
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

  if (loadError || !item) {
    return (
      <ErrorState
        title="Inventory Item Not Found"
        message={loadError || 'Unable to locate inventory item.'}
        onRetry={handleRetry}
      />
    );
  }

  return (
    <div className="space-y-8 pb-16">
      {/* Header */}
      <AdminPageHeader
        title={`Stock Adjustment: ${item.sku}`}
        subtitle={`Garment: ${item.productName} | Size: ${item.size} | Current Stock: ${item.availableStock} units`}
        breadcrumbs={[
          { label: 'Inventory', href: '/admin/inventory' },
          { label: `${item.sku} (Size ${item.size})` },
          { label: 'Adjust' },
        ]}
        actions={
          <div className="flex items-center gap-3">
            <Link
              href="/admin/inventory"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs border border-[#E8E5DF] text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to Vault</span>
            </Link>

            <button
              type="button"
              disabled={isSubmitting}
              onClick={handleSubmit}
              className="px-5 py-2 bg-[#141413] text-white text-xs uppercase tracking-wider font-medium hover:bg-[#9E8975] transition-colors disabled:opacity-50 inline-flex items-center gap-2"
            >
              {isSubmitting ? (
                <span>Recording...</span>
              ) : (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>Commit Adjustment</span>
                </>
              )}
            </button>
          </div>
        }
      />

      {formError && (
        <InlineAlert variant="error" title="Adjustment Blocked">
          {formError}
        </InlineAlert>
      )}

      {/* Main Grid: Form Left, Context Right */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Form: 2 cols */}
        <div className="lg:col-span-2 space-y-6">
          <form onSubmit={handleSubmit} className="border border-[#E8E5DF] bg-white p-6 space-y-6">
            <h3 className="font-serif text-base text-[#141413] pb-3 border-b border-[#E8E5DF] flex items-center justify-between">
              <span>Physical Balance Adjustment</span>
              <span className="text-[10px] uppercase font-sans tracking-wider text-[#9E8975]">
                Mandatory Audit Trail
              </span>
            </h3>

            {/* Current vs New Quantity Calculator */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 bg-[#FBFBF9] border border-[#E8E5DF]">
              <div>
                <span className="text-[10px] uppercase font-semibold text-[#706E6B] block">
                  Current In-Vault Stock
                </span>
                <span className="font-sans font-bold text-lg text-[#141413] mt-1 block">
                  {previousStock} units
                </span>
              </div>

              <div>
                <label className="block text-[10px] uppercase font-semibold text-[#141413] mb-1">
                  New Verified Stock <span className="text-red-600">*</span>
                </label>
                <input
                  type="number"
                  min="0"
                  value={newStock}
                  onChange={(e) => setNewStock(e.target.value)}
                  className="w-full text-sm font-semibold border border-[#E8E5DF] bg-white px-3 py-1.5 text-[#141413] focus:border-[#141413] focus:outline-none"
                  required
                />
              </div>

              <div>
                <span className="text-[10px] uppercase font-semibold text-[#706E6B] block">
                  Inventory Delta
                </span>
                <div className="flex items-center gap-2 mt-1">
                  <span
                    className={`font-sans font-bold text-lg ${
                      quantityDelta > 0
                        ? 'text-emerald-700'
                        : quantityDelta < 0
                        ? 'text-red-700'
                        : 'text-[#706E6B]'
                    }`}
                  >
                    {quantityDelta > 0 ? `+${quantityDelta}` : quantityDelta} units
                  </span>
                  {quantityDelta !== 0 && (
                    <span
                      className={`text-[10px] px-1.5 py-0.2 font-medium ${
                        quantityDelta > 0
                          ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                          : 'bg-red-50 text-red-800 border border-red-200'
                      }`}
                    >
                      {quantityDelta > 0 ? 'Surplus Restock' : 'Loss / Shrinkage'}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Adjustment Reason & Type */}
            <div className="space-y-4">
              <div>
                <label className="block text-[11px] font-medium uppercase tracking-wider text-[#141413] mb-1.5">
                  Adjustment Classification <span className="text-red-600">*</span>
                </label>
                <select
                  value={movementType}
                  onChange={(e) => setMovementType(e.target.value as any)}
                  className="w-full text-xs border border-[#E8E5DF] bg-white px-3 py-2 text-[#141413] focus:border-[#141413] focus:outline-none"
                >
                  <option value="CYCLE_COUNT">Physical Cycle Count Discrepancy</option>
                  <option value="DAMAGE">Damaged / QC Defect Discard</option>
                  <option value="RETURN_RESTOCK">Customer Return Restock Allocation</option>
                  <option value="MANUAL_ADJUSTMENT">Administrative Manual Correction</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium uppercase tracking-wider text-[#141413] mb-1.5">
                  Audited Justification Reason <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="e.g. Month-end inventory count audit verified surplus"
                  className="w-full text-xs border border-[#E8E5DF] bg-white px-3 py-2.5 text-[#141413] focus:border-[#141413] focus:outline-none"
                  required
                />
                <p className="text-[10px] text-[#706E6B] mt-1">
                  Required by internal auditing standards; permanently logged in the movement ledger.
                </p>
              </div>

              <div>
                <label className="block text-[11px] font-medium uppercase tracking-wider text-[#141413] mb-1.5">
                  Internal Staff Notes
                </label>
                <textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Additional inspection notes, batch references, or quality control remarks..."
                  className="w-full text-xs border border-[#E8E5DF] bg-white px-3 py-2 text-[#141413] focus:border-[#141413] focus:outline-none resize-y"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-[#E8E5DF] flex justify-end">
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-6 py-2.5 bg-[#141413] text-white text-xs uppercase tracking-wider font-medium hover:bg-[#9E8975] transition-colors disabled:opacity-50 inline-flex items-center gap-2"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>{isSubmitting ? 'Recording Adjustment...' : 'Commit Adjustment'}</span>
              </button>
            </div>
          </form>

          {/* Movement Audit History */}
          <div className="border border-[#E8E5DF] bg-white p-6 space-y-4">
            <h4 className="font-serif text-base text-[#141413] pb-3 border-b border-[#E8E5DF] flex items-center justify-between">
              <span>Recent Stock Movement Ledger</span>
              <span className="text-[10px] text-[#706E6B]">{movements.length} logged entries</span>
            </h4>

            {movements.length === 0 ? (
              <p className="text-xs text-[#706E6B] py-4 text-center">
                No historical movements logged for this SKU yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs divide-y divide-[#E8E5DF]">
                  <thead className="bg-[#FBFBF9] text-[#706E6B] font-medium uppercase tracking-wider text-[10px]">
                    <tr>
                      <th className="px-3 py-2">Timestamp</th>
                      <th className="px-3 py-2">Event Type</th>
                      <th className="px-3 py-2 text-right">Change</th>
                      <th className="px-3 py-2 text-right">New Balance</th>
                      <th className="px-3 py-2">Justification</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E8E5DF] bg-white">
                    {movements.map((m) => (
                      <tr key={m.id} className="hover:bg-[#FBFBF9]/60">
                        <td className="px-3 py-2 text-[#706E6B] whitespace-nowrap">
                          {new Date(m.createdAt).toLocaleString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </td>
                        <td className="px-3 py-2">
                          <span className="font-mono text-[10px] text-[#141413] bg-[#F4F1EA] px-1.5 py-0.5 border border-[#E8E5DF]">
                            {m.movementType}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-right font-semibold">
                          <span className={m.quantityChange > 0 ? 'text-emerald-700' : 'text-red-700'}>
                            {m.quantityChange > 0 ? `+${m.quantityChange}` : m.quantityChange}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-right font-sans font-medium text-[#141413]">
                          {m.newStock}
                        </td>
                        <td className="px-3 py-2 text-[#706E6B] max-w-[200px] truncate" title={m.reason}>
                          {m.reason || '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Right Info: 1 col */}
        <div className="space-y-6">
          {/* Garment Identification Card */}
          <div className="border border-[#E8E5DF] bg-white p-6 space-y-4">
            <h3 className="font-serif text-base text-[#141413] pb-3 border-b border-[#E8E5DF]">
              Garment Identification
            </h3>

            <div className="relative aspect-3/4 w-full bg-[#F4F1EA] border border-[#E8E5DF] overflow-hidden">
              {item.primaryImage ? (
                <Image
                  src={item.primaryImage}
                  alt={item.productName}
                  fill
                  sizes="320px"
                  loading="eager"
                  className="object-cover"
                  unoptimized={item.primaryImage.includes('images.unsplash.com')}
                />
              ) : (
                <div className="h-full w-full flex items-center justify-center text-[#9E8975]">
                  <Package className="h-8 w-8" />
                </div>
              )}
            </div>

            <div className="space-y-2 text-xs">
              <div>
                <span className="text-[10px] uppercase font-semibold text-[#706E6B] block">
                  Product Name
                </span>
                <span className="font-medium text-[#141413] mt-0.5 block">
                  {item.productName}
                </span>
              </div>
              <div className="flex justify-between border-t border-[#E8E5DF] pt-2">
                <span className="text-[#706E6B]">Size Variant</span>
                <span className="font-semibold text-[#141413]">{item.size}</span>
              </div>
              <div className="flex justify-between border-t border-[#E8E5DF] pt-2">
                <span className="text-[#706E6B]">Retail Price</span>
                <span className="font-medium text-[#141413]">₹{item.basePrice.toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between border-t border-[#E8E5DF] pt-2">
                <span className="text-[#706E6B]">Safety Threshold</span>
                <span className="font-medium text-[#141413]">{item.safetyStock} units</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
