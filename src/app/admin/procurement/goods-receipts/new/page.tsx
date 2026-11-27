'use client';

// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Admin Record Goods Receipt Note (GRN) (/admin/procurement/goods-receipts/new)
// Dedicated full-page route conforming to modal restriction policy.
// ==============================================================================

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  Receipt,
  Save,
  Building2,
  Calendar,
  CheckCircle2,
  AlertTriangle,
  PackageCheck,
  Sparkles,
} from 'lucide-react';
import { AdminPageHeader, InlineAlert, ErrorState } from '@/components/admin';
import { useStaffAuth } from '@/features/admin/context/StaffAuthContext';
import { AccessDenied } from '@/features/admin/components/AccessDenied';
import {
  fetchAdminPurchaseOrders,
  fetchAdminPurchaseOrderById,
  createAdminGoodsReceipt,
  type AdminPurchaseOrderListItem,
  type AdminPurchaseOrderDetail,
  type AdminGRNFormData,
} from '@/features/admin/services/admin-procurement-service';
import { useToast } from '@/components/shared';

interface InspectionLineItem {
  poItemId: string;
  sku: string;
  productName: string;
  productId?: string;
  size: string;
  orderedQuantity: number;
  previouslyReceived: number;
  remainingQuantity: number;
  receivedQuantity: number;
  acceptedQuantity: number;
  damagedQuantity: number;
  rejectedQuantity: number;
  rejectionReason: string;
}

const INITIAL_RECEIVED_DATE = new Date().toISOString().slice(0, 10);

export default function AdminNewGoodsReceiptPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();
  const { hasPermission, isSuperAdmin } = useStaffAuth();

  const preselectedPoId = searchParams.get('poId') || '';
  const canReceive = isSuperAdmin || hasPermission('PROCUREMENT_RECEIVE');

  const [availablePOs, setAvailablePOs] = useState<AdminPurchaseOrderListItem[]>([]);
  const [selectedPoId, setSelectedPoId] = useState<string>(preselectedPoId);
  const [selectedPODetail, setSelectedPODetail] = useState<AdminPurchaseOrderDetail | null>(null);

  const [receivedDate, setReceivedDate] = useState<string>(INITIAL_RECEIVED_DATE);
  const [inspectionNotes, setInspectionNotes] = useState<string>(
    'Inspected by Elavin Quality Control. Handloom weave, zari embellishments, and measurements verified.'
  );

  const [inspectionItems, setInspectionItems] = useState<InspectionLineItem[]>([]);

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isLoadingPO, setIsLoadingPO] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Load candidate POs
  useEffect(() => {
    let isMounted = true;
    fetchAdminPurchaseOrders()
      .then((pos) => {
        if (!isMounted) return;
        const receivable = pos.filter(
          (p) => p.status === 'ORDERED' || p.status === 'PARTIALLY_RECEIVED'
        );
        setAvailablePOs(receivable);

        setSelectedPoId((current) => {
          if (!current && receivable.length > 0) {
            return receivable[0].id;
          }
          return current;
        });
        setIsLoading(false);
      })
      .catch((err) => {
        if (!isMounted) return;
        console.error('[AdminNewGRN] PO list fetch error:', err);
        setError('Failed to load candidate purchase orders.');
        setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  // When selectedPoId changes, load its full detail and build inspection rows
  useEffect(() => {
    if (!selectedPoId) return;

    let isMounted = true;

    fetchAdminPurchaseOrderById(selectedPoId)
      .then((detail) => {
        if (!isMounted) return;
        setSelectedPODetail(detail);

        if (detail) {
          const lines: InspectionLineItem[] = detail.items.map((it) => {
            const remaining = Math.max(0, it.orderedQuantity - it.receivedQuantity);
            return {
              poItemId: it.id,
              sku: it.sku,
              productName: it.productName,
              productId: it.productId,
              size: it.size,
              orderedQuantity: it.orderedQuantity,
              previouslyReceived: it.receivedQuantity,
              remainingQuantity: remaining,
              receivedQuantity: remaining,
              acceptedQuantity: remaining,
              damagedQuantity: 0,
              rejectedQuantity: 0,
              rejectionReason: '',
            };
          });
          setInspectionItems(lines);
        }
        setIsLoadingPO(false);
      })
      .catch((err) => {
        if (!isMounted) return;
        console.error('[AdminNewGRN] PO detail load error:', err);
        setError('Failed to load line items for chosen purchase order.');
        setIsLoadingPO(false);
      });

    return () => {
      isMounted = false;
    };
  }, [selectedPoId]);

  if (!canReceive) {
    return (
      <AccessDenied
        requiredPermission="PROCUREMENT_RECEIVE"
        message="You do not possess administrative clearance to receive goods into the inventory vault."
      />
    );
  }

  const handleLineChange = (
    index: number,
    field: keyof InspectionLineItem,
    value: string | number
  ) => {
    setInspectionItems((prev) => {
      const copy = [...prev];
      const item = { ...copy[index], [field]: value };

      // Auto balance if receivedQuantity changed
      if (field === 'receivedQuantity') {
        const rQty = Math.max(0, Number(value) || 0);
        item.acceptedQuantity = rQty;
        item.damagedQuantity = 0;
        item.rejectedQuantity = 0;
      }

      copy[index] = item;
      return copy;
    });
  };

  const handleAcceptAllPending = () => {
    setInspectionItems((prev) =>
      prev.map((it) => ({
        ...it,
        receivedQuantity: it.remainingQuantity,
        acceptedQuantity: it.remainingQuantity,
        damagedQuantity: 0,
        rejectedQuantity: 0,
      }))
    );
  };

  const totalAccepted = inspectionItems.reduce((acc, it) => acc + (Number(it.acceptedQuantity) || 0), 0);
  const totalDamaged = inspectionItems.reduce((acc, it) => acc + (Number(it.damagedQuantity) || 0), 0);
  const totalRejected = inspectionItems.reduce((acc, it) => acc + (Number(it.rejectedQuantity) || 0), 0);
  const totalReceived = inspectionItems.reduce((acc, it) => acc + (Number(it.receivedQuantity) || 0), 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!selectedPoId) {
      setError('Please select a valid purchase order.');
      return;
    }

    if (totalReceived <= 0) {
      setError('At least one garment unit must be recorded as received.');
      return;
    }

    // Verify each line item sum matches received quantity
    for (let i = 0; i < inspectionItems.length; i++) {
      const it = inspectionItems[i];
      const sum = (Number(it.acceptedQuantity) || 0) + (Number(it.damagedQuantity) || 0) + (Number(it.rejectedQuantity) || 0);
      if (sum !== Number(it.receivedQuantity)) {
        setError(
          `Line #${i + 1} (${it.sku}): Sum of Accepted (${it.acceptedQuantity}) + Damaged (${it.damagedQuantity}) + Rejected (${it.rejectedQuantity}) must equal Received Quantity (${it.receivedQuantity}).`
        );
        return;
      }
    }

    setIsSubmitting(true);

    try {
      const payload: AdminGRNFormData = {
        poId: selectedPoId,
        receivedDate,
        inspectionNotes: inspectionNotes.trim() || undefined,
        items: inspectionItems.map((it) => ({
          poItemId: it.poItemId,
          sku: it.sku,
          productId: it.productId,
          size: it.size,
          receivedQuantity: Number(it.receivedQuantity) || 0,
          acceptedQuantity: Number(it.acceptedQuantity) || 0,
          damagedQuantity: Number(it.damagedQuantity) || 0,
          rejectedQuantity: Number(it.rejectedQuantity) || 0,
          rejectionReason: it.rejectionReason.trim() || undefined,
        })),
      };

      const result = await createAdminGoodsReceipt(payload);

      toast.success('Goods Receipt Registered', {
        description: `GRN ${result.grnNumber} generated. ${totalAccepted} units atomically restocked into Elavin Central Warehouse.`,
      });

      router.push(`/admin/procurement/goods-receipts/${result.id}`);
    } catch (err: unknown) {
      console.error('[AdminNewGRN] Submit failed:', err);
      setError(err instanceof Error ? err.message : 'Failed to register Goods Receipt in Supabase.');
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <AdminPageHeader
        title="Record Goods Receipt (GRN)"
        subtitle="Perform physical quality inspection, verify count against purchase order, and atomically restock the Elavin Central Warehouse"
        breadcrumbs={[
          { label: 'Procurement' },
          { label: 'Goods Receipts', href: '/admin/procurement/goods-receipts' },
          { label: 'New Inspection' },
        ]}
        actions={
          <Link
            href="/admin/procurement/goods-receipts"
            className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#E8E5DF] bg-white text-xs text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Cancel</span>
          </Link>
        }
      />

      {error && (
        <InlineAlert variant="error" title="Inspection Submission Error">
          {error}
        </InlineAlert>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* PO Selection & Inspection Metadata */}
        <div className="bg-white border border-[#E8E5DF] p-6 space-y-6">
          <div className="flex items-center gap-2 pb-4 border-b border-[#E8E5DF]">
            <Receipt className="h-4 w-4 text-[#9E8975]" />
            <h2 className="text-sm uppercase tracking-wider font-semibold text-[#141413]">
              1. Purchase Order & Intake Date
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs uppercase tracking-wider font-medium text-[#706E6B] mb-1.5">
                Target Purchase Order <span className="text-red-500">*</span>
              </label>
              <select
                value={selectedPoId}
                onChange={(e) => setSelectedPoId(e.target.value)}
                disabled={isLoading}
                className="w-full text-sm font-mono border border-[#E8E5DF] bg-white px-3 py-2.5 text-[#141413] focus:border-[#141413] focus:outline-none"
              >
                {availablePOs.length === 0 && (
                  <option value="">No pending purchase orders available</option>
                )}
                {availablePOs.map((po) => (
                  <option key={po.id} value={po.id}>
                    {po.poNumber} — {po.vendorName} ({po.status})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs uppercase tracking-wider font-medium text-[#706E6B] mb-1.5">
                Physical Intake Date <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                required
                value={receivedDate}
                onChange={(e) => setReceivedDate(e.target.value)}
                className="w-full text-sm border border-[#E8E5DF] bg-white px-3 py-2.5 text-[#141413] focus:border-[#141413] focus:outline-none"
              />
            </div>
          </div>

          {selectedPODetail && (
            <div className="p-4 bg-[#F4F1EA]/60 border border-[#E8E5DF] text-xs grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <span className="text-[#706E6B] uppercase tracking-wider text-[10px] block">
                  Artisan Supplier
                </span>
                <span className="font-semibold text-[#141413] mt-0.5 block">
                  {selectedPODetail.vendorName}
                </span>
              </div>

              <div>
                <span className="text-[#706E6B] uppercase tracking-wider text-[10px] block">
                  Vault Delivery Location
                </span>
                <span className="text-[#141413] mt-0.5 block">
                  {selectedPODetail.deliveryLocation}
                </span>
              </div>

              <div>
                <span className="text-[#706E6B] uppercase tracking-wider text-[10px] block">
                  PO Order Status
                </span>
                <span className="font-mono text-[#9E8975] mt-0.5 block">
                  {selectedPODetail.status}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Line Items Inspection Grid */}
        <div className="bg-white border border-[#E8E5DF] p-6 space-y-6">
          <div className="flex items-center justify-between pb-4 border-b border-[#E8E5DF]">
            <div className="flex items-center gap-2">
              <PackageCheck className="h-4 w-4 text-[#9E8975]" />
              <h2 className="text-sm uppercase tracking-wider font-semibold text-[#141413]">
                2. Quality Control & Restock Allocation
              </h2>
            </div>

            <button
              type="button"
              onClick={handleAcceptAllPending}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#F4F1EA] text-[#141413] text-xs uppercase tracking-wider font-medium hover:bg-[#E8E5DF] transition-colors"
            >
              <Sparkles className="h-3 w-3 text-[#9E8975]" />
              <span>Fill All Pending Quantities</span>
            </button>
          </div>

          {isLoadingPO ? (
            <div className="py-8 text-center text-xs text-[#706E6B] animate-pulse">
              Loading purchase order garment lines...
            </div>
          ) : inspectionItems.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#706E6B]">
              No line items found for chosen purchase order.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#E8E5DF] bg-[#F4F1EA]/50 text-[#706E6B] uppercase tracking-wider text-[10px]">
                    <th className="py-2.5 px-3 font-semibold">SKU / Garment</th>
                    <th className="py-2.5 px-2 font-semibold text-center">Size</th>
                    <th className="py-2.5 px-2 font-semibold text-right">PO Total</th>
                    <th className="py-2.5 px-2 font-semibold text-right">Prev Rcvd</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Intake Qty</th>
                    <th className="py-2.5 px-3 font-semibold text-right text-emerald-800">
                      Accepted (Vault)
                    </th>
                    <th className="py-2.5 px-3 font-semibold text-right text-amber-800">Damaged</th>
                    <th className="py-2.5 px-3 font-semibold text-right text-red-800">Rejected</th>
                    <th className="py-2.5 px-3 font-semibold">QC Rejection Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8E5DF]">
                  {inspectionItems.map((line, idx) => (
                    <tr key={line.poItemId} className="hover:bg-[#F4F1EA]/20 transition-colors">
                      <td className="py-3 px-3">
                        <span className="font-mono font-semibold text-[#141413] block">
                          {line.sku}
                        </span>
                        <span className="text-[11px] text-[#706E6B]">{line.productName}</span>
                      </td>

                      <td className="py-3 px-2 text-center">
                        <span className="inline-block px-1.5 py-0.5 text-[10px] bg-[#F4F1EA] text-[#141413] border border-[#E8E5DF] font-mono">
                          {line.size}
                        </span>
                      </td>

                      <td className="py-3 px-2 font-mono text-right text-[#706E6B]">
                        {line.orderedQuantity}
                      </td>

                      <td className="py-3 px-2 font-mono text-right text-[#706E6B]">
                        {line.previouslyReceived}
                      </td>

                      <td className="py-3 px-3 text-right">
                        <input
                          type="number"
                          min="0"
                          max={line.remainingQuantity + 10}
                          value={line.receivedQuantity}
                          onChange={(e) =>
                            handleLineChange(
                              idx,
                              'receivedQuantity',
                              parseInt(e.target.value) || 0
                            )
                          }
                          className="w-16 text-xs font-mono text-right border border-[#E8E5DF] bg-white px-2 py-1 text-[#141413] focus:border-[#141413] focus:outline-none"
                        />
                      </td>

                      <td className="py-3 px-3 text-right">
                        <input
                          type="number"
                          min="0"
                          value={line.acceptedQuantity}
                          onChange={(e) =>
                            handleLineChange(
                              idx,
                              'acceptedQuantity',
                              parseInt(e.target.value) || 0
                            )
                          }
                          className="w-16 text-xs font-mono text-right border border-emerald-300 bg-emerald-50/50 px-2 py-1 text-emerald-900 font-semibold focus:border-emerald-600 focus:outline-none"
                        />
                      </td>

                      <td className="py-3 px-3 text-right">
                        <input
                          type="number"
                          min="0"
                          value={line.damagedQuantity}
                          onChange={(e) =>
                            handleLineChange(
                              idx,
                              'damagedQuantity',
                              parseInt(e.target.value) || 0
                            )
                          }
                          className="w-16 text-xs font-mono text-right border border-amber-300 bg-amber-50/40 px-2 py-1 text-amber-900 focus:border-amber-600 focus:outline-none"
                        />
                      </td>

                      <td className="py-3 px-3 text-right">
                        <input
                          type="number"
                          min="0"
                          value={line.rejectedQuantity}
                          onChange={(e) =>
                            handleLineChange(
                              idx,
                              'rejectedQuantity',
                              parseInt(e.target.value) || 0
                            )
                          }
                          className="w-16 text-xs font-mono text-right border border-red-300 bg-red-50/40 px-2 py-1 text-red-900 focus:border-red-600 focus:outline-none"
                        />
                      </td>

                      <td className="py-3 px-3">
                        <input
                          type="text"
                          value={line.rejectionReason}
                          onChange={(e) =>
                            handleLineChange(idx, 'rejectionReason', e.target.value)
                          }
                          placeholder={
                            line.damagedQuantity > 0 || line.rejectedQuantity > 0
                              ? 'e.g. Zari discoloration on cuff'
                              : 'Passed'
                          }
                          className="w-full text-xs border border-[#E8E5DF] bg-white px-2 py-1 text-[#141413] focus:border-[#141413] focus:outline-none"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Inspection Notes & QC Summary */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="md:col-span-2 bg-white border border-[#E8E5DF] p-6 space-y-4">
            <h3 className="text-xs uppercase tracking-wider font-semibold text-[#141413] pb-3 border-b border-[#E8E5DF]">
              Inspection Findings & QC Master Remarks
            </h3>
            <textarea
              rows={3}
              value={inspectionNotes}
              onChange={(e) => setInspectionNotes(e.target.value)}
              placeholder="Record fabric hand-feel, shade variations, stitch tension, and packaging integrity..."
              className="w-full text-xs border border-[#E8E5DF] bg-white p-3 text-[#141413] focus:border-[#141413] focus:outline-none"
            />
          </div>

          {/* Allocation Summary Card */}
          <div className="bg-[#F4F1EA] border border-[#E8E5DF] p-6 space-y-3">
            <h3 className="text-xs uppercase tracking-wider font-semibold text-[#141413] pb-3 border-b border-[#E8E5DF]">
              Vault Intake Summary
            </h3>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between text-[#706E6B]">
                <span>Total Delivered:</span>
                <span className="font-mono font-medium text-[#141413]">{totalReceived} units</span>
              </div>

              <div className="flex justify-between text-emerald-800 font-medium">
                <span>Accepted (Vault Restock):</span>
                <span className="font-mono text-sm font-bold">{totalAccepted} units</span>
              </div>

              <div className="flex justify-between text-amber-800">
                <span>Damaged in Transit:</span>
                <span className="font-mono">{totalDamaged} units</span>
              </div>

              <div className="flex justify-between text-red-800">
                <span>QC Rejected:</span>
                <span className="font-mono">{totalRejected} units</span>
              </div>
            </div>

            <p className="text-[10px] text-[#706E6B] pt-2 border-t border-[#E8E5DF]">
              * Submitting this inspection will atomically increment <code className="font-mono">public.inventory</code> available units and log an immutable entry into the stock movement ledger.
            </p>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center justify-end gap-3 pt-2">
          <Link
            href="/admin/procurement/goods-receipts"
            className="px-5 py-2.5 border border-[#E8E5DF] bg-white text-xs uppercase tracking-wider font-medium text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] transition-colors"
          >
            Discard
          </Link>

          <button
            type="submit"
            disabled={isSubmitting || totalAccepted <= 0}
            className="inline-flex items-center gap-2 px-6 py-2.5 bg-[#141413] text-white text-xs uppercase tracking-wider font-medium hover:bg-[#9E8975] disabled:opacity-50 transition-colors"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{isSubmitting ? 'Restocking Vault...' : 'Authorize GRN & Restock'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
