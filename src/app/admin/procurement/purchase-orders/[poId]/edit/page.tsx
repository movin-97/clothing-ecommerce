'use client';

// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Edit Purchase Order (/admin/procurement/purchase-orders/[poId]/edit)
// ==============================================================================

import React, { useState, useEffect, use } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Save, FileText, Building } from 'lucide-react';
import { AdminPageHeader, ErrorState } from '@/components/admin';
import { useStaffAuth } from '@/features/admin/context/StaffAuthContext';
import {
  fetchAdminPurchaseOrderById,
  updateAdminPurchaseOrder,
  type AdminPurchaseOrderDetail,
} from '@/features/admin/services/admin-procurement-service';
import { useToast } from '@/components/shared';

interface PageProps {
  params: Promise<{ poId: string }>;
}

export default function EditPurchaseOrderPage({ params }: PageProps) {
  const resolvedParams = use(params);
  const poId = resolvedParams.poId;

  const router = useRouter();
  const { toast } = useToast();
  const { hasPermission, isSuperAdmin } = useStaffAuth();
  const canManage = isSuperAdmin || hasPermission('PROCUREMENT_CREATE');

  const [po, setPo] = useState<AdminPurchaseOrderDetail | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Form State
  const [expectedDeliveryDate, setExpectedDeliveryDate] = useState<string>('');
  const [deliveryLocation, setDeliveryLocation] = useState<string>('');
  const [paymentTerms, setPaymentTerms] = useState<string>('Net 30');
  const [notes, setNotes] = useState<string>('');
  const [status, setStatus] = useState<string>('ORDERED');

  useEffect(() => {
    fetchAdminPurchaseOrderById(poId)
      .then((data) => {
        if (!data) {
          setError('Purchase order not found.');
        } else {
          setPo(data);
          setExpectedDeliveryDate(data.expectedDeliveryDate || '');
          setDeliveryLocation(data.deliveryLocation || 'Main Elavin Central Warehouse, Mumbai');
          setPaymentTerms(data.paymentTerms || 'Net 30');
          setNotes(data.notes || '');
          setStatus(data.status);
        }
        setIsLoading(false);
      })
      .catch((err) => {
        console.error('Failed to load purchase order:', err);
        setError('Failed to load purchase order details.');
        setIsLoading(false);
      });
  }, [poId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deliveryLocation.trim()) {
      toast.error('Delivery location is required.');
      return;
    }

    setIsSubmitting(true);
    try {
      await updateAdminPurchaseOrder(poId, {
        expectedDeliveryDate: expectedDeliveryDate || null,
        deliveryLocation: deliveryLocation.trim(),
        paymentTerms: paymentTerms.trim(),
        notes: notes.trim() || null,
        status,
      });

      toast.success(`Purchase order ${po?.poNumber} updated successfully.`);
      router.push(`/admin/procurement/purchase-orders/${poId}`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to update purchase order';
      toast.error(msg);
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return <div className="p-8 text-center text-[#706E6B]">Loading purchase order...</div>;
  }

  if (error || !po) {
    return (
      <ErrorState
        title="Purchase Order Not Found"
        message={error || 'The requested purchase order does not exist.'}
        onRetry={() => router.push('/admin/procurement/purchase-orders')}
      />
    );
  }

  if (!canManage) {
    return (
      <div className="p-8 text-center text-[#706E6B]">
        You do not have permission to edit purchase orders.
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <AdminPageHeader
        title={`Edit PO: ${po.poNumber}`}
        subtitle={`Modify delivery schedule, location, or terms for ${po.vendorName}`}
        breadcrumbs={[
          { label: 'Admin', href: '/admin' },
          { label: 'Procurement', href: '/admin/procurement/vendors' },
          { label: 'Purchase Orders', href: '/admin/procurement/purchase-orders' },
          { label: po.poNumber, href: `/admin/procurement/purchase-orders/${po.id}` },
          { label: 'Edit', href: `/admin/procurement/purchase-orders/${po.id}/edit` },
        ]}
        actions={
          <Link
            href={`/admin/procurement/purchase-orders/${po.id}`}
            className="inline-flex items-center gap-2 px-3 py-1.5 border border-[#E8E5DF] rounded text-sm text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Cancel
          </Link>
        }
      />

      <form onSubmit={handleSubmit} className="bg-white border border-[#E8E5DF] rounded-lg p-6 shadow-sm space-y-6">
        <div className="p-4 bg-[#F4F1EA] rounded border border-[#E8E5DF]">
          <span className="text-xs font-semibold text-[#706E6B] uppercase block">Contracted Supplier &amp; Total</span>
          <div className="flex items-center justify-between mt-1">
            <span className="text-sm font-bold text-[#141413] flex items-center gap-1.5">
              <Building className="w-4 h-4 text-[#9E8975]" />
              {po.vendorName}
            </span>
            <span className="text-base font-bold text-[#141413]">
              ₹{po.grandTotal.toLocaleString('en-IN')} ({po.items.length} line items)
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#706E6B] mb-2">
              Status
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="w-full px-3 py-2 border border-[#E8E5DF] rounded text-sm text-[#141413] focus:outline-none focus:border-[#141413]"
            >
              <option value="DRAFT">Draft</option>
              <option value="ORDERED">Ordered (Dispatched to Vendor)</option>
              <option value="PARTIALLY_RECEIVED">Partially Received</option>
              <option value="FULLY_RECEIVED">Fully Received</option>
              <option value="CANCELLED">Cancelled</option>
              <option value="CLOSED">Closed</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#706E6B] mb-2">
              Expected Delivery Date
            </label>
            <input
              type="date"
              value={expectedDeliveryDate}
              onChange={(e) => setExpectedDeliveryDate(e.target.value)}
              className="w-full px-3 py-2 border border-[#E8E5DF] rounded text-sm text-[#141413] focus:outline-none focus:border-[#141413]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#706E6B] mb-2">
              Delivery Vault Location *
            </label>
            <input
              type="text"
              required
              value={deliveryLocation}
              onChange={(e) => setDeliveryLocation(e.target.value)}
              className="w-full px-3 py-2 border border-[#E8E5DF] rounded text-sm text-[#141413] focus:outline-none focus:border-[#141413]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#706E6B] mb-2">
              Payment Terms
            </label>
            <input
              type="text"
              value={paymentTerms}
              onChange={(e) => setPaymentTerms(e.target.value)}
              className="w-full px-3 py-2 border border-[#E8E5DF] rounded text-sm text-[#141413] focus:outline-none focus:border-[#141413]"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-[#706E6B] mb-2">
            Procurement Notes
          </label>
          <textarea
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full px-3 py-2 border border-[#E8E5DF] rounded text-sm text-[#141413] focus:outline-none focus:border-[#141413]"
          />
        </div>

        <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#E8E5DF]">
          <Link
            href={`/admin/procurement/purchase-orders/${po.id}`}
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
            {isSubmitting ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>
    </div>
  );
}
