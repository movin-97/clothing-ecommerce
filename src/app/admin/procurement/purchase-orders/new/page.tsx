'use client';

// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Admin Issue Purchase Order (/admin/procurement/purchase-orders/new)
// Dedicated full-page route conforming to modal restriction policy.
// ==============================================================================

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  Plus,
  Trash2,
  Save,
  Building2,
  Calendar,
  MapPin,
  CreditCard,
  FileText,
  Calculator,
} from 'lucide-react';
import { AdminPageHeader, InlineAlert, ErrorState } from '@/components/admin';
import { useStaffAuth } from '@/features/admin/context/StaffAuthContext';
import { AccessDenied } from '@/features/admin/components/AccessDenied';
import {
  fetchAdminVendors,
  createAdminPurchaseOrder,
  type AdminVendorItem,
  type AdminPOItemInput,
  type AdminPOFormData,
} from '@/features/admin/services/admin-procurement-service';
import { useToast } from '@/components/shared';

const SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'FREE'];

const INITIAL_ORDER_DATE = new Date().toISOString().slice(0, 10);
const INITIAL_DELIVERY_DATE = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);

export default function AdminNewPurchaseOrderPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();
  const { hasPermission, isSuperAdmin } = useStaffAuth();

  const preselectedVendorId = searchParams.get('vendorId') || '';
  const canCreate = isSuperAdmin || hasPermission('PROCUREMENT_CREATE');

  const [vendors, setVendors] = useState<AdminVendorItem[]>([]);
  const [isLoadingVendors, setIsLoadingVendors] = useState<boolean>(true);
  const [vendorLoadError, setVendorLoadError] = useState<string | null>(null);

  // Form State
  const [vendorId, setVendorId] = useState<string>(preselectedVendorId);
  const [orderDate, setOrderDate] = useState<string>(INITIAL_ORDER_DATE);
  const [expectedDeliveryDate, setExpectedDeliveryDate] = useState<string>(INITIAL_DELIVERY_DATE);
  const [deliveryLocation, setDeliveryLocation] = useState<string>('Main Elavin Central Warehouse, Mumbai');
  const [paymentTerms, setPaymentTerms] = useState<string>('Net 30');
  const [notes, setNotes] = useState<string>('');

  // Line Items
  const [items, setItems] = useState<AdminPOItemInput[]>([
    {
      sku: 'ATL-DRS-001-S',
      productName: 'Chanderi Silk Anarkali Gown',
      size: 'S',
      orderedQuantity: 25,
      unitCost: 3200,
      gstRate: 0.12,
    },
  ]);

  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    fetchAdminVendors({ status: 'ACTIVE' })
      .then((data) => {
        if (!isMounted) return;
        setVendors(data);
        if (!vendorId && data.length > 0) {
          setVendorId(data[0].id);
          setPaymentTerms(data[0].paymentTerms || 'Net 30');
        } else if (vendorId) {
          const match = data.find((v) => v.id === vendorId);
          if (match?.paymentTerms) setPaymentTerms(match.paymentTerms);
        }
        setIsLoadingVendors(false);
      })
      .catch((err) => {
        if (!isMounted) return;
        console.error('[AdminNewPO] Vendor fetch failed:', err);
        setVendorLoadError('Failed to load active suppliers from Supabase.');
        setIsLoadingVendors(false);
      });

    return () => {
      isMounted = false;
    };
  }, [vendorId]);

  if (!canCreate) {
    return (
      <AccessDenied
        requiredPermission="PROCUREMENT_CREATE"
        message="You do not possess administrative clearance to issue purchase orders."
      />
    );
  }

  const handleVendorChange = (id: string) => {
    setVendorId(id);
    const selected = vendors.find((v) => v.id === id);
    if (selected?.paymentTerms) {
      setPaymentTerms(selected.paymentTerms);
    }
  };

  const handleItemChange = (index: number, field: keyof AdminPOItemInput, val: unknown) => {
    setItems((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], [field]: val };
      return copy;
    });
  };

  const handleAddItem = () => {
    setItems((prev) => [
      ...prev,
      {
        sku: '',
        productName: '',
        size: 'M',
        orderedQuantity: 10,
        unitCost: 1500,
        gstRate: 0.12,
      },
    ]);
  };

  const handleRemoveItem = (index: number) => {
    if (items.length <= 1) return;
    setItems((prev) => prev.filter((_, i) => i !== index));
  };

  // Calculations
  const calculatedItems = items.map((it) => {
    const qty = Math.max(0, it.orderedQuantity);
    const cost = Math.max(0, it.unitCost);
    const subtotal = qty * cost;
    const gst = subtotal * (Number(it.gstRate) || 0.12);
    const total = subtotal + gst;
    return { ...it, subtotal, gst, total };
  });

  const grandSubtotal = calculatedItems.reduce((acc, it) => acc + it.subtotal, 0);
  const grandTax = calculatedItems.reduce((acc, it) => acc + it.gst, 0);
  const grandTotal = grandSubtotal + grandTax;
  const totalUnits = calculatedItems.reduce((acc, it) => acc + it.orderedQuantity, 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!vendorId) {
      setError('Please select an active artisan supplier.');
      return;
    }

    if (items.length === 0) {
      setError('At least one garment line item is required.');
      return;
    }

    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (!item.sku.trim()) {
        setError(`Item #${i + 1} requires a valid garment SKU.`);
        return;
      }
      if (!item.productName.trim()) {
        setError(`Item #${i + 1} requires a garment product name.`);
        return;
      }
      if (item.orderedQuantity <= 0) {
        setError(`Item #${i + 1} ordered quantity must be at least 1 unit.`);
        return;
      }
    }

    setIsSubmitting(true);

    try {
      const payload: AdminPOFormData = {
        vendorId,
        orderDate,
        expectedDeliveryDate: expectedDeliveryDate || undefined,
        deliveryLocation,
        paymentTerms,
        notes: notes.trim() || undefined,
        items,
      };

      const result = await createAdminPurchaseOrder(payload);

      toast.success('Purchase Order Issued', {
        description: `Purchase order ${result.poNumber} has been successfully issued.`,
      });

      router.push(`/admin/procurement/purchase-orders/${result.id}`);
    } catch (err: unknown) {
      console.error('[AdminNewPO] Submit error:', err);
      setError(err instanceof Error ? err.message : 'Failed to register purchase order in Supabase.');
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <AdminPageHeader
        title="Issue Purchase Order"
        subtitle="Contract artisan suppliers for silk batches, handcrafted garments, and raw fabric inventory"
        breadcrumbs={[
          { label: 'Procurement' },
          { label: 'Purchase Orders', href: '/admin/procurement/purchase-orders' },
          { label: 'Issue PO' },
        ]}
        actions={
          <Link
            href="/admin/procurement/purchase-orders"
            className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#E8E5DF] bg-white text-xs text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Cancel</span>
          </Link>
        }
      />

      {error && (
        <InlineAlert variant="error" title="Procurement Error">
          {error}
        </InlineAlert>
      )}

      {vendorLoadError && (
        <InlineAlert variant="error" title="Supplier Error">
          {vendorLoadError}
        </InlineAlert>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Supplier & Contract Header */}
        <div className="bg-white border border-[#E8E5DF] p-6 space-y-6">
          <div className="flex items-center gap-2 pb-4 border-b border-[#E8E5DF]">
            <Building2 className="h-4 w-4 text-[#9E8975]" />
            <h2 className="text-sm uppercase tracking-wider font-semibold text-[#141413]">
              1. Supplier & Procurement Terms
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="lg:col-span-2">
              <label className="block text-xs uppercase tracking-wider font-medium text-[#706E6B] mb-1.5">
                Artisan Supplier <span className="text-red-500">*</span>
              </label>
              <select
                value={vendorId}
                onChange={(e) => handleVendorChange(e.target.value)}
                disabled={isLoadingVendors}
                className="w-full text-sm border border-[#E8E5DF] bg-white px-3 py-2.5 text-[#141413] focus:border-[#141413] focus:outline-none"
              >
                {vendors.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name} ({v.code}) — {v.state || 'India'}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs uppercase tracking-wider font-medium text-[#706E6B] mb-1.5">
                Order Issue Date <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                required
                value={orderDate}
                onChange={(e) => setOrderDate(e.target.value)}
                className="w-full text-sm border border-[#E8E5DF] bg-white px-3 py-2.5 text-[#141413] focus:border-[#141413] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs uppercase tracking-wider font-medium text-[#706E6B] mb-1.5">
                Expected Vault Delivery
              </label>
              <input
                type="date"
                value={expectedDeliveryDate}
                onChange={(e) => setExpectedDeliveryDate(e.target.value)}
                className="w-full text-sm border border-[#E8E5DF] bg-white px-3 py-2.5 text-[#141413] focus:border-[#141413] focus:outline-none"
              />
            </div>

            <div className="lg:col-span-2">
              <label className="block text-xs uppercase tracking-wider font-medium text-[#706E6B] mb-1.5">
                Vault Delivery Destination
              </label>
              <input
                type="text"
                value={deliveryLocation}
                onChange={(e) => setDeliveryLocation(e.target.value)}
                className="w-full text-sm border border-[#E8E5DF] bg-white px-3 py-2.5 text-[#141413] focus:border-[#141413] focus:outline-none"
              />
            </div>

            <div className="lg:col-span-2">
              <label className="block text-xs uppercase tracking-wider font-medium text-[#706E6B] mb-1.5">
                Commercial Settlement Terms
              </label>
              <select
                value={paymentTerms}
                onChange={(e) => setPaymentTerms(e.target.value)}
                className="w-full text-sm border border-[#E8E5DF] bg-white px-3 py-2.5 text-[#141413] focus:border-[#141413] focus:outline-none"
              >
                <option value="Immediate / Advance">Immediate / Advance</option>
                <option value="50% Advance, 50% on GRN">50% Advance, 50% on GRN</option>
                <option value="Net 15">Net 15 Days</option>
                <option value="Net 30">Net 30 Days (Standard Standard Terms)</option>
                <option value="Net 45">Net 45 Days</option>
                <option value="Net 60">Net 60 Days</option>
              </select>
            </div>
          </div>
        </div>

        {/* Garment Line Items Builder */}
        <div className="bg-white border border-[#E8E5DF] p-6 space-y-6">
          <div className="flex items-center justify-between pb-4 border-b border-[#E8E5DF]">
            <div className="flex items-center gap-2">
              <Calculator className="h-4 w-4 text-[#9E8975]" />
              <h2 className="text-sm uppercase tracking-wider font-semibold text-[#141413]">
                2. Garment Production Lines ({items.length})
              </h2>
            </div>

            <button
              type="button"
              onClick={handleAddItem}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#F4F1EA] text-[#141413] text-xs uppercase tracking-wider font-medium hover:bg-[#E8E5DF] transition-colors"
            >
              <Plus className="h-3 w-3" />
              <span>Add Garment Line</span>
            </button>
          </div>

          <div className="space-y-4">
            {items.map((item, idx) => {
              const calc = calculatedItems[idx];
              return (
                <div
                  key={idx}
                  className="p-4 border border-[#E8E5DF] bg-[#FBFBF9] relative space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-semibold text-[#9E8975]">
                      LINE ITEM #{idx + 1}
                    </span>

                    {items.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(idx)}
                        className="text-zinc-400 hover:text-red-600 transition-colors p-1"
                        title="Remove line item"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-6 gap-3 text-xs">
                    <div className="md:col-span-2">
                      <label className="block text-[10px] uppercase tracking-wider font-medium text-[#706E6B] mb-1">
                        Garment SKU <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={item.sku}
                        onChange={(e) => handleItemChange(idx, 'sku', e.target.value.toUpperCase())}
                        placeholder="e.g. ATL-SLK-001-M"
                        className="w-full text-xs font-mono uppercase border border-[#E8E5DF] bg-white px-2.5 py-2 text-[#141413] focus:border-[#141413] focus:outline-none"
                      />
                    </div>

                    <div className="md:col-span-2">
                      <label className="block text-[10px] uppercase tracking-wider font-medium text-[#706E6B] mb-1">
                        Garment Name / Description <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={item.productName}
                        onChange={(e) => handleItemChange(idx, 'productName', e.target.value)}
                        placeholder="e.g. Chanderi Handloom Kurta"
                        className="w-full text-xs border border-[#E8E5DF] bg-white px-2.5 py-2 text-[#141413] focus:border-[#141413] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] uppercase tracking-wider font-medium text-[#706E6B] mb-1">
                        Size
                      </label>
                      <select
                        value={item.size}
                        onChange={(e) => handleItemChange(idx, 'size', e.target.value)}
                        className="w-full text-xs border border-[#E8E5DF] bg-white px-2.5 py-2 text-[#141413] focus:border-[#141413] focus:outline-none"
                      >
                        {SIZES.map((sz) => (
                          <option key={sz} value={sz}>
                            {sz}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[10px] uppercase tracking-wider font-medium text-[#706E6B] mb-1">
                        Quantity <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="number"
                        min="1"
                        required
                        value={item.orderedQuantity}
                        onChange={(e) =>
                          handleItemChange(idx, 'orderedQuantity', parseInt(e.target.value) || 0)
                        }
                        className="w-full text-xs font-mono border border-[#E8E5DF] bg-white px-2.5 py-2 text-[#141413] focus:border-[#141413] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] uppercase tracking-wider font-medium text-[#706E6B] mb-1">
                        Unit Cost (₹) <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="10"
                        required
                        value={item.unitCost}
                        onChange={(e) =>
                          handleItemChange(idx, 'unitCost', parseFloat(e.target.value) || 0)
                        }
                        className="w-full text-xs font-mono border border-[#E8E5DF] bg-white px-2.5 py-2 text-[#141413] focus:border-[#141413] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] uppercase tracking-wider font-medium text-[#706E6B] mb-1">
                        GST Rate
                      </label>
                      <select
                        value={item.gstRate}
                        onChange={(e) =>
                          handleItemChange(idx, 'gstRate', parseFloat(e.target.value) || 0.12)
                        }
                        className="w-full text-xs border border-[#E8E5DF] bg-white px-2.5 py-2 text-[#141413] focus:border-[#141413] focus:outline-none"
                      >
                        <option value="0.05">5% (≤ ₹1,000)</option>
                        <option value="0.12">12% (&gt; ₹1,000)</option>
                        <option value="0.18">18% (Packaging)</option>
                      </select>
                    </div>

                    <div className="md:col-span-4 flex items-center justify-end gap-6 pt-2 text-[#706E6B]">
                      <span>
                        Net: <strong className="font-mono text-[#141413]">₹{calc?.subtotal.toLocaleString('en-IN')}</strong>
                      </span>
                      <span>
                        GST: <strong className="font-mono text-[#141413]">₹{calc?.gst.toLocaleString('en-IN')}</strong>
                      </span>
                      <span>
                        Line Total:{' '}
                        <strong className="font-mono text-[#141413] text-sm">
                          ₹{calc?.total.toLocaleString('en-IN')}
                        </strong>
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Notes & Financial Summary */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="md:col-span-2 bg-white border border-[#E8E5DF] p-6 space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-[#E8E5DF]">
              <FileText className="h-4 w-4 text-[#9E8975]" />
              <h3 className="text-xs uppercase tracking-wider font-semibold text-[#141413]">
                Inspection Instructions & Production Notes
              </h3>
            </div>
            <textarea
              rows={4}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Hand-rolled hems required on dupattas. Strict QC on zari tarnishing upon delivery."
              className="w-full text-xs border border-[#E8E5DF] bg-white p-3 text-[#141413] focus:border-[#141413] focus:outline-none"
            />
          </div>

          {/* Totals Card */}
          <div className="bg-[#F4F1EA] border border-[#E8E5DF] p-6 space-y-4">
            <h3 className="text-xs uppercase tracking-wider font-semibold text-[#141413] pb-3 border-b border-[#E8E5DF]">
              Order Valuation Summary
            </h3>

            <div className="space-y-2.5 text-xs">
              <div className="flex justify-between text-[#706E6B]">
                <span>Total Garment Units:</span>
                <span className="font-mono font-medium text-[#141413]">{totalUnits} units</span>
              </div>

              <div className="flex justify-between text-[#706E6B]">
                <span>Taxable Subtotal:</span>
                <span className="font-mono text-[#141413]">₹{grandSubtotal.toLocaleString('en-IN')}</span>
              </div>

              <div className="flex justify-between text-[#706E6B]">
                <span>Statutory GST:</span>
                <span className="font-mono text-[#141413]">₹{grandTax.toLocaleString('en-IN')}</span>
              </div>

              <div className="pt-3 border-t border-[#E8E5DF] flex justify-between items-baseline">
                <span className="font-semibold text-xs uppercase tracking-wider text-[#141413]">
                  Grand Total (INR):
                </span>
                <span className="font-mono text-lg font-bold text-[#141413]">
                  ₹{grandTotal.toLocaleString('en-IN')}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center justify-end gap-3 pt-2">
          <Link
            href="/admin/procurement/purchase-orders"
            className="px-5 py-2.5 border border-[#E8E5DF] bg-white text-xs uppercase tracking-wider font-medium text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] transition-colors"
          >
            Cancel
          </Link>

          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex items-center gap-2 px-6 py-2.5 bg-[#141413] text-white text-xs uppercase tracking-wider font-medium hover:bg-[#9E8975] disabled:opacity-50 transition-colors"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{isSubmitting ? 'Issuing Purchase Order...' : 'Authorize & Issue PO'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
