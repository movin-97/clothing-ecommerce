'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { Percent, ArrowUpRight, ArrowDownRight, RotateCcw, CheckCircle2 } from 'lucide-react';
import { ConfirmationDialog, InlineAlert } from '@/components/admin';
import { Button, Input, Spinner, toast } from '@/components/shared';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import {
  applyGlobalPriceAdjustment,
  formatGlobalAdjustmentLabel,
  normalizeGlobalPriceAdjustment,
  validateGlobalPriceAdjustment,
  MAX_GLOBAL_PRICE_ADJUSTMENT_PERCENT,
  MIN_GLOBAL_PRICE_ADJUSTMENT_PERCENT,
} from '@/lib/pricing/global-price-adjustment';
import { invalidateGlobalPriceAdjustmentCache } from '@/features/products/services/product-service';

interface PreviewProductRow {
  id: string;
  name: string;
  basePrice: number;
  originalPrice?: number;
  variantCount: number;
}

interface GlobalPriceAdjustmentSectionProps {
  currentAdjustmentPercent: number;
  onApplyAdjustment: (newPercentage: number) => Promise<void>;
}

const REFERENCE_PRICES = [100, 200, 500, 1000];

function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function GlobalPriceAdjustmentSection({
  currentAdjustmentPercent,
  onApplyAdjustment,
}: GlobalPriceAdjustmentSectionProps) {
  const savedPct = normalizeGlobalPriceAdjustment(currentAdjustmentPercent);
  const [direction, setDirection] = useState<'INCREASE' | 'DECREASE'>(
    savedPct < 0 ? 'DECREASE' : 'INCREASE'
  );
  const [percentageInput, setPercentageInput] = useState<string>(
    savedPct === 0 ? '' : String(Math.abs(savedPct))
  );
  const [catalogPreview, setCatalogPreview] = useState<PreviewProductRow[]>([]);
  const [totalProducts, setTotalProducts] = useState<number>(0);
  const [totalVariants, setTotalVariants] = useState<number>(0);
  const [isLoadingPreview, setIsLoadingPreview] = useState<boolean>(true);
  const [isConfirmOpen, setIsConfirmOpen] = useState<boolean>(false);
  const [pendingTargetPct, setPendingTargetPct] = useState<number | null>(null);
  const [isApplying, setIsApplying] = useState<boolean>(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [localSuccess, setLocalSuccess] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    async function loadCatalogSummary() {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) {
        setIsLoadingPreview(false);
        return;
      }
      try {
        const { data, count } = await supabase
          .from('products')
          .select('id, name, base_price, original_price, colors, sizes', { count: 'exact' })
          .eq('is_archived', false)
          .order('created_at', { ascending: false })
          .limit(60);

        if (!isMounted) return;
        const rows = (data || []) as Array<Record<string, unknown>>;
        let variantSum = 0;
        const mapped: PreviewProductRow[] = [];

        for (const r of rows) {
          const colors = Array.isArray(r.colors) ? r.colors : [];
          const sizes = Array.isArray(r.sizes) ? r.sizes : [];
          const variants = Math.max(1, (colors.length || 1) * (sizes.length || 1));
          variantSum += variants;
          if (mapped.length < 5) {
            mapped.push({
              id: String(r.id),
              name: String(r.name || 'Catalog Product'),
              basePrice: Number(r.base_price) || 0,
              originalPrice: r.original_price ? Number(r.original_price) : undefined,
              variantCount: variants,
            });
          }
        }

        setCatalogPreview(mapped);
        setTotalProducts(typeof count === 'number' ? count : rows.length);
        setTotalVariants(variantSum);
      } catch {
        // Non-fatal; fallback reference table still renders
      } finally {
        if (isMounted) setIsLoadingPreview(false);
      }
    }

    loadCatalogSummary();
    return () => {
      isMounted = false;
    };
  }, []);

  const computedTargetPct = useMemo(() => {
    const trimmed = percentageInput.trim();
    if (!trimmed) return { valid: true, value: 0, error: undefined as string | undefined };
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed) || parsed < 0) {
      return {
        valid: false,
        value: 0,
        error: 'Enter a non-negative percentage (e.g. 5 or 7.5).',
      };
    }
    const signed = direction === 'DECREASE' ? -parsed : parsed;
    return validateGlobalPriceAdjustment(signed);
  }, [direction, percentageInput]);

  const currentDescription =
    savedPct === 0
      ? '0% — No global adjustment.'
      : savedPct > 0
        ? `+${savedPct}% — All catalog prices increased by ${savedPct}%.`
        : `${savedPct}% — All catalog prices decreased by ${Math.abs(savedPct)}%.`;

  const handleOpenConfirm = (target: number) => {
    setLocalError(null);
    setLocalSuccess(null);
    const check = validateGlobalPriceAdjustment(target);
    if (!check.valid) {
      setLocalError(check.error || 'Invalid adjustment percentage.');
      return;
    }
    setPendingTargetPct(check.value);
    setIsConfirmOpen(true);
  };

  const handleConfirmApply = async () => {
    if (pendingTargetPct === null) return;
    setIsApplying(true);
    setLocalError(null);
    setLocalSuccess(null);
    try {
      await onApplyAdjustment(pendingTargetPct);
      invalidateGlobalPriceAdjustmentCache();
      if (pendingTargetPct === 0) {
        setPercentageInput('');
        setDirection('INCREASE');
      } else {
        setDirection(pendingTargetPct < 0 ? 'DECREASE' : 'INCREASE');
        setPercentageInput(String(Math.abs(pendingTargetPct)));
      }
      const msg =
        pendingTargetPct === 0
          ? 'Global price adjustment reset to 0%. Original catalog prices are restored.'
          : `Global price adjustment updated to ${formatGlobalAdjustmentLabel(pendingTargetPct)}. All storefront, cart, checkout, and Razorpay calculations now use this rate.`;
      setLocalSuccess(msg);
      toast.success('Global Price Adjustment Updated', { description: msg });
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Unable to apply global price adjustment.';
      setLocalError(message);
      toast.error('Price Adjustment Failed', { description: message });
    } finally {
      setIsApplying(false);
      setIsConfirmOpen(false);
      setPendingTargetPct(null);
    }
  };

  const previewRows = useMemo(() => {
    const targetPct = computedTargetPct.valid ? computedTargetPct.value : savedPct;
    if (catalogPreview.length > 0) {
      return catalogPreview.map((item) => ({
        key: item.id,
        label: item.name,
        basePrice: item.basePrice,
        newPrice: applyGlobalPriceAdjustment(item.basePrice, targetPct),
      }));
    }
    return REFERENCE_PRICES.map((amt) => ({
      key: `ref-${amt}`,
      label: `Sample Price (${formatINR(amt)})`,
      basePrice: amt,
      newPrice: applyGlobalPriceAdjustment(amt, targetPct),
    }));
  }, [catalogPreview, computedTargetPct, savedPct]);

  return (
    <div className="bg-white border border-[#E8E5DF] p-6 shadow-xs space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-[#E8E5DF]">
        <div className="flex items-center gap-2">
          <Percent className="h-4 w-4 text-[#9E8975]" />
          <div>
            <h2 className="font-serif text-lg text-[#141413]">Global Price Adjustment</h2>
            <p className="text-xs text-[#706E6B]">
              Non-compounding adjustment relative to original base catalog prices. Never overwrites stored product prices or past orders.
            </p>
          </div>
        </div>
        <span
          data-testid="current-global-adjustment-badge"
          className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-mono font-semibold border self-start sm:self-auto ${
            savedPct === 0
              ? 'bg-[#F4F1EA] border-[#E8E5DF] text-[#141413]'
              : savedPct > 0
                ? 'bg-amber-50 border-amber-200 text-amber-900'
                : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          {formatGlobalAdjustmentLabel(savedPct)}
        </span>
      </div>

      {/* Current saved status */}
      <div className="bg-[#FBFBF9] border border-[#E8E5DF] px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 text-[#141413]">
          <CheckCircle2 className="h-4 w-4 text-[#9E8975] shrink-0" />
          <span>
            <strong>Current Global Adjustment:</strong> {currentDescription}
          </span>
        </div>
        {savedPct !== 0 && (
          <button
            type="button"
            onClick={() => handleOpenConfirm(0)}
            disabled={isApplying}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#141413] underline hover:text-[#9E8975] cursor-pointer self-start sm:self-auto"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset to 0%
          </button>
        )}
      </div>

      {localSuccess && (
        <InlineAlert variant="success" title="Pricing Updated">
          {localSuccess}
        </InlineAlert>
      )}

      {localError && (
        <InlineAlert variant="error" title="Invalid Price Adjustment">
          {localError}
        </InlineAlert>
      )}

      {/* Controls */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
        <div className="space-y-1.5">
          <span className="block text-xs uppercase tracking-wider font-medium text-[#706E6B]">
            Adjustment Type
          </span>
          <div className="grid grid-cols-2 gap-2" role="group" aria-label="Adjustment Type">
            <button
              type="button"
              onClick={() => setDirection('INCREASE')}
              aria-pressed={direction === 'INCREASE'}
              className={`h-10 px-3 text-xs font-medium border flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                direction === 'INCREASE'
                  ? 'bg-[#141413] border-[#141413] text-white'
                  : 'bg-white border-[#E8E5DF] text-[#141413] hover:bg-[#F4F1EA]'
              }`}
            >
              <ArrowUpRight className="h-3.5 w-3.5" />
              Increase Price
            </button>
            <button
              type="button"
              onClick={() => setDirection('DECREASE')}
              aria-pressed={direction === 'DECREASE'}
              className={`h-10 px-3 text-xs font-medium border flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                direction === 'DECREASE'
                  ? 'bg-[#141413] border-[#141413] text-white'
                  : 'bg-white border-[#E8E5DF] text-[#141413] hover:bg-[#F4F1EA]'
              }`}
            >
              <ArrowDownRight className="h-3.5 w-3.5" />
              Decrease Price
            </button>
          </div>
        </div>

        <Input
          label="Adjustment Percentage (%)"
          type="number"
          step="0.01"
          min="0"
          max={
            direction === 'DECREASE'
              ? String(Math.abs(MIN_GLOBAL_PRICE_ADJUSTMENT_PERCENT))
              : String(MAX_GLOBAL_PRICE_ADJUSTMENT_PERCENT)
          }
          placeholder="e.g. 5"
          value={percentageInput}
          onChange={(e) => {
            setPercentageInput(e.target.value);
            setLocalError(null);
            setLocalSuccess(null);
          }}
          helperText={
            direction === 'DECREASE'
              ? `Allowed: 0% to ${Math.abs(MIN_GLOBAL_PRICE_ADJUSTMENT_PERCENT)}% decrease.`
              : `Allowed: 0% to ${MAX_GLOBAL_PRICE_ADJUSTMENT_PERCENT}% increase.`
          }
        />
      </div>

      {!computedTargetPct.valid && (
        <p className="text-xs text-[#991B1B]" role="alert">
          {computedTargetPct.error}
        </p>
      )}

      {/* Preview Table */}
      <div className="border border-[#E8E5DF] bg-[#FBFBF9] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold uppercase tracking-wider text-[#141413]">
            Live Price Preview ({formatGlobalAdjustmentLabel(savedPct)} →{' '}
            {formatGlobalAdjustmentLabel(computedTargetPct.valid ? computedTargetPct.value : savedPct)})
          </span>
          <span className="text-[#706E6B]">
            {isLoadingPreview ? (
              <span className="inline-flex items-center gap-1">
                <Spinner size="sm" /> Loading catalog...
              </span>
            ) : (
              `${totalProducts} product${totalProducts === 1 ? '' : 's'} • ~${totalVariants} variant${totalVariants === 1 ? '' : 's'}`
            )}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#E8E5DF] text-left text-[#706E6B] uppercase tracking-wider text-[10px]">
                <th className="py-2 pr-3 font-semibold">Product</th>
                <th className="py-2 px-3 text-right font-semibold">Original Base Price</th>
                <th className="py-2 pl-3 text-right font-semibold">New Effective Price</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8E5DF]/70">
              {previewRows.map((row) => (
                <tr key={row.key}>
                  <td className="py-2 pr-3 text-[#141413] font-medium">{row.label}</td>
                  <td className="py-2 px-3 text-right font-mono text-[#706E6B]">
                    {formatINR(row.basePrice)}
                  </td>
                  <td className="py-2 pl-3 text-right font-mono font-semibold text-[#141413]">
                    {formatINR(row.newPrice)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Apply Button */}
      <div className="flex flex-wrap items-center justify-end gap-3">
        <Button
          type="button"
          variant="outline"
          disabled={isApplying || savedPct === 0}
          onClick={() => handleOpenConfirm(0)}
          className="text-xs h-9 px-4"
        >
          Reset to 0%
        </Button>
        <Button
          type="button"
          disabled={isApplying || !computedTargetPct.valid}
          onClick={() => handleOpenConfirm(computedTargetPct.value)}
          className="bg-[#141413] text-white hover:bg-[#262624] text-xs h-9 px-5"
        >
          Apply Global Price Adjustment
        </Button>
      </div>

      {/* Confirmation Dialog */}
      <ConfirmationDialog
        isOpen={isConfirmOpen}
        onClose={() => {
          if (!isApplying) {
            setIsConfirmOpen(false);
            setPendingTargetPct(null);
          }
        }}
        onConfirm={handleConfirmApply}
        title="Confirm Global Price Adjustment"
        message={
          pendingTargetPct === null
            ? ''
            : pendingTargetPct === 0
              ? `Reset global adjustment from ${formatGlobalAdjustmentLabel(savedPct)} back to 0% across ${totalProducts} active catalog product(s)? Original base catalog prices will be restored.`
              : `Change global price adjustment from ${formatGlobalAdjustmentLabel(savedPct)} to ${formatGlobalAdjustmentLabel(pendingTargetPct)} (${pendingTargetPct > 0 ? 'Increase' : 'Decrease'}) across ${totalProducts} active catalog product(s)? Formula is non-compounding against original base prices.`
        }
        confirmLabel={isApplying ? 'Applying...' : 'Confirm & Apply'}
        cancelLabel="Cancel"
        isDestructive={false}
        isLoading={isApplying}
      />
    </div>
  );
}
