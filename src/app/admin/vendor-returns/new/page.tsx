'use client';

// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Initiate Vendor Return (/admin/vendor-returns/new)
// ==============================================================================

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Save, Building, PackageX } from 'lucide-react';
import { AdminPageHeader } from '@/components/admin';
import { useStaffAuth } from '@/features/admin/context/StaffAuthContext';
import {
  fetchAdminVendors,
  createAdminVendorReturn,
  type AdminVendorItem,
} from '@/features/admin/services/admin-procurement-service';
import { useToast } from '@/components/shared';

export default function NewVendorReturnPage() {
  const router = useRouter();
  const { toast } = useToast();
  const { hasPermission, isSuperAdmin } = useStaffAuth();
  const canCreate = isSuperAdmin || hasPermission('PROCUREMENT_CREATE');

  const [vendors, setVendors] = useState<AdminVendorItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  // Form State
  const [vendorId, setVendorId] = useState<string>('');
  const [sku, setSku] = useState<string>('');
  const [quantity, setQuantity] = useState<number>(1);
  const [reason, setReason] = useState<string>('Fabric Defect / QC Rejection');
  const [returnDate, setReturnDate] = useState<string>(
    new Date().toISOString().split('T')[0]
  );
  const [creditNoteReference, setCreditNoteReference] = useState<string>('');
  const [notes, setNotes] = useState<string>('');

  useEffect(() => {
    fetchAdminVendors({ status: 'ACTIVE' })
      .then((vList) => {
        setVendors(vList);
        if (vList.length > 0) setVendorId(vList[0].id);
        setIsLoading(false);
      })
      .catch((err) => {
        console.error('Failed to load vendors:', err);
        setIsLoading(false);
      });
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vendorId) {
      toast.error('Vendor selection is required.');
      return;
    }
    if (!sku.trim()) {
      toast.error('Garment SKU is required.');
      return;
    }
    if (quantity <= 0) {
      toast.error('Return quantity must be at least 1.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await createAdminVendorReturn({
        vendorId,
        sku: sku.trim().toUpperCase(),
        quantity,
        reason: reason.trim(),
        returnDate,
        creditNoteReference: creditNoteReference.trim() || null,
        notes: notes.trim() || null,
      });

      toast.success(`Vendor return initiated (${res.returnNumber}). Inventory deducted.`);
      router.push(`/admin/vendor-returns/${res.id}`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to initiate return';
      toast.error(msg);
      setIsSubmitting(false);
    }
  };

  if (!canCreate) {
    return (
      <div className="p-8 text-center text-[#706E6B]">
        You do not have permission to initiate vendor returns.
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <AdminPageHeader
        title="Initiate Vendor Return"
        subtitle="Return defective garments or excess artisan inventory with stock ledger deduction."
        breadcrumbs={[
          { label: 'Admin', href: '/admin' },
          { label: 'Vendor Returns', href: '/admin/vendor-returns' },
          { label: 'New Return', href: '/admin/vendor-returns/new' },
        ]}
        actions={
          <Link
            href="/admin/vendor-returns"
            className="inline-flex items-center gap-2 px-3 py-1.5 border border-[#E8E5DF] rounded text-sm text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Returns
          </Link>
        }
      />

      <form onSubmit={handleSubmit} className="bg-white border border-[#E8E5DF] rounded-lg p-6 shadow-sm space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#706E6B] mb-2">
              Vendor / Supplier *
            </label>
            <select
              value={vendorId}
              onChange={(e) => setVendorId(e.target.value)}
              required
              disabled={isLoading}
              className="w-full px-3 py-2 border border-[#E8E5DF] rounded text-sm text-[#141413] focus:outline-none focus:border-[#141413]"
            >
              {vendors.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name} ({v.code})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#706E6B] mb-2">
              Garment SKU *
            </label>
            <input
              type="text"
              required
              placeholder="e.g. ELAVIN-DRS-001"
              value={sku}
              onChange={(e) => setSku(e.target.value)}
              className="w-full px-3 py-2 border border-[#E8E5DF] rounded text-sm uppercase font-mono text-[#141413] focus:outline-none focus:border-[#141413]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#706E6B] mb-2">
              Return Quantity *
            </label>
            <input
              type="number"
              min="1"
              required
              value={quantity}
              onChange={(e) => setQuantity(parseInt(e.target.value, 10) || 1)}
              className="w-full px-3 py-2 border border-[#E8E5DF] rounded text-sm font-semibold text-[#141413] focus:outline-none focus:border-[#141413]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#706E6B] mb-2">
              Return Date *
            </label>
            <input
              type="date"
              required
              value={returnDate}
              onChange={(e) => setReturnDate(e.target.value)}
              className="w-full px-3 py-2 border border-[#E8E5DF] rounded text-sm text-[#141413] focus:outline-none focus:border-[#141413]"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#706E6B] mb-2">
              Reason for Return *
            </label>
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full px-3 py-2 border border-[#E8E5DF] rounded text-sm text-[#141413] focus:outline-none focus:border-[#141413]"
            >
              <option value="Fabric Defect / QC Rejection">Fabric Defect / QC Rejection</option>
              <option value="Color Bleeding / Dye Inconsistency">Color Bleeding / Dye Inconsistency</option>
              <option value="Stitching / Sizing Defect">Stitching / Sizing Defect</option>
              <option value="Damaged in Transit to Warehouse">Damaged in Transit to Warehouse</option>
              <option value="Over-shipment / Excess Delivered">Over-shipment / Excess Delivered</option>
              <option value="Vendor Recall">Vendor Recall</option>
              <option value="Other">Other (Specify in notes)</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#706E6B] mb-2">
              Credit Note / Debit Note Ref
            </label>
            <input
              type="text"
              placeholder="e.g. CN-VND-2026-09"
              value={creditNoteReference}
              onChange={(e) => setCreditNoteReference(e.target.value)}
              className="w-full px-3 py-2 border border-[#E8E5DF] rounded text-sm text-[#141413] focus:outline-none focus:border-[#141413]"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-[#706E6B] mb-2">
            Dispatch & Inspection Notes
          </label>
          <textarea
            rows={3}
            placeholder="Add courier tracking, courier name, or detailed defect descriptions..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full px-3 py-2 border border-[#E8E5DF] rounded text-sm text-[#141413] focus:outline-none focus:border-[#141413]"
          />
        </div>

        <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#E8E5DF]">
          <Link
            href="/admin/vendor-returns"
            className="px-4 py-2 border border-[#E8E5DF] rounded text-sm text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] transition-colors"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex items-center gap-2 px-5 py-2 bg-[#141413] text-white text-sm font-medium rounded hover:bg-[#2A2927] transition-colors disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {isSubmitting ? 'Initiating...' : 'Initiate Return'}
          </button>
        </div>
      </form>
    </div>
  );
}
