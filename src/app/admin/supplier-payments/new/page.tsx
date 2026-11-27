'use client';

// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Record Supplier Payment (/admin/supplier-payments/new)
// ==============================================================================

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft, Save, Building, CreditCard } from 'lucide-react';
import { AdminPageHeader } from '@/components/admin';
import { useStaffAuth } from '@/features/admin/context/StaffAuthContext';
import {
  fetchAdminVendors,
  fetchAdminSupplierInvoices,
  createAdminSupplierPayment,
  type AdminVendorItem,
  type AdminSupplierInvoice,
} from '@/features/admin/services/admin-procurement-service';
import { useToast } from '@/components/shared';

function RecordSupplierPaymentContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();
  const { hasPermission, isSuperAdmin } = useStaffAuth();
  const canRecord = isSuperAdmin || hasPermission('SUPPLIER_PAYMENT_RECORD');

  const preselectedInvoiceId = searchParams.get('invoiceId') || '';
  const preselectedVendorId = searchParams.get('vendorId') || '';
  const preselectedAmount = searchParams.get('amount') ? parseFloat(searchParams.get('amount')!) : 0;

  const [vendors, setVendors] = useState<AdminVendorItem[]>([]);
  const [invoices, setInvoices] = useState<AdminSupplierInvoice[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  // Form State
  const [vendorId, setVendorId] = useState<string>(preselectedVendorId);
  const [invoiceId, setInvoiceId] = useState<string>(preselectedInvoiceId);
  const [paymentDate, setPaymentDate] = useState<string>(
    new Date().toISOString().split('T')[0]
  );
  const [amount, setAmount] = useState<number>(preselectedAmount);
  const [paymentMethod, setPaymentMethod] = useState<'NEFT' | 'RTGS' | 'IMPS' | 'CHEQUE' | 'UPI' | 'OTHER'>('NEFT');
  const [transactionReference, setTransactionReference] = useState<string>('');
  const [notes, setNotes] = useState<string>('');

  useEffect(() => {
    Promise.all([
      fetchAdminVendors({ status: 'ACTIVE' }),
      fetchAdminSupplierInvoices({ status: 'ALL' }),
    ])
      .then(([vList, invRes]) => {
        setVendors(vList);
        setInvoices(invRes.invoices);
        if (!preselectedVendorId && vList.length > 0) {
          setVendorId(vList[0].id);
        }
        setIsLoading(false);
      })
      .catch((err) => {
        console.error('Failed to load initial data:', err);
        setIsLoading(false);
      });
  }, [preselectedVendorId]);

  const handleInvoiceSelect = (id: string) => {
    setInvoiceId(id);
    if (id) {
      const selected = invoices.find((inv) => inv.id === id);
      if (selected) {
        setVendorId(selected.vendorId);
        const outstanding = Math.max(0, selected.totalAmount - selected.paidAmount);
        setAmount(outstanding);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vendorId) {
      toast.error('Vendor selection is required.');
      return;
    }
    if (amount <= 0) {
      toast.error('Payment amount must be greater than zero.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await createAdminSupplierPayment({
        vendorId,
        invoiceId: invoiceId || null,
        paymentDate,
        amount,
        paymentMethod,
        transactionReference: transactionReference.trim() || null,
        notes: notes.trim() || null,
      });

      toast.success(`Payment recorded successfully (${res.paymentReference}).`);
      router.push(`/admin/supplier-payments/${res.id}`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to record payment';
      toast.error(msg);
      setIsSubmitting(false);
    }
  };

  if (!canRecord) {
    return (
      <div className="p-8 text-center text-[#706E6B]">
        You do not have permission to record supplier payments.
      </div>
    );
  }

  // Filter invoices for selected vendor
  const availableInvoices = invoices.filter(
    (inv) => (!vendorId || inv.vendorId === vendorId) && inv.status !== 'PAID' && inv.status !== 'CANCELLED'
  );

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <AdminPageHeader
        title="Record Supplier Payment"
        subtitle="Log a bank disbursement, wire transfer, or settlement to an artisan vendor."
        breadcrumbs={[
          { label: 'Admin', href: '/admin' },
          { label: 'Supplier Payments', href: '/admin/supplier-payments' },
          { label: 'New Payment', href: '/admin/supplier-payments/new' },
        ]}
        actions={
          <Link
            href="/admin/supplier-payments"
            className="inline-flex items-center gap-2 px-3 py-1.5 border border-[#E8E5DF] rounded text-sm text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Payments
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
              onChange={(e) => {
                setVendorId(e.target.value);
                setInvoiceId('');
              }}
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
              Settle Invoice (Optional)
            </label>
            <select
              value={invoiceId}
              onChange={(e) => handleInvoiceSelect(e.target.value)}
              className="w-full px-3 py-2 border border-[#E8E5DF] rounded text-sm text-[#141413] focus:outline-none focus:border-[#141413]"
            >
              <option value="">-- Advance / Unallocated Payment --</option>
              {availableInvoices.map((inv) => (
                <option key={inv.id} value={inv.id}>
                  {inv.invoiceNumber} — Balance: ₹{(inv.totalAmount - inv.paidAmount).toLocaleString('en-IN')}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#706E6B] mb-2">
              Payment Date *
            </label>
            <input
              type="date"
              required
              value={paymentDate}
              onChange={(e) => setPaymentDate(e.target.value)}
              className="w-full px-3 py-2 border border-[#E8E5DF] rounded text-sm text-[#141413] focus:outline-none focus:border-[#141413]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#706E6B] mb-2">
              Payment Method *
            </label>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value as any)}
              className="w-full px-3 py-2 border border-[#E8E5DF] rounded text-sm text-[#141413] focus:outline-none focus:border-[#141413]"
            >
              <option value="NEFT">NEFT (National Electronic Fund Transfer)</option>
              <option value="RTGS">RTGS (Real Time Gross Settlement)</option>
              <option value="IMPS">IMPS (Immediate Payment Service)</option>
              <option value="UPI">UPI</option>
              <option value="CHEQUE">Bank Cheque</option>
              <option value="OTHER">Other Disbursement</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#706E6B] mb-2">
              Payment Amount (INR ₹) *
            </label>
            <input
              type="number"
              min="1"
              step="0.01"
              required
              placeholder="0.00"
              value={amount || ''}
              onChange={(e) => setAmount(parseFloat(e.target.value) || 0)}
              className="w-full px-3 py-2 border border-[#E8E5DF] rounded text-sm font-semibold text-[#141413] focus:outline-none focus:border-[#141413]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#706E6B] mb-2">
              UTR / Bank Transaction Ref
            </label>
            <input
              type="text"
              placeholder="e.g. UTR123456789"
              value={transactionReference}
              onChange={(e) => setTransactionReference(e.target.value)}
              className="w-full px-3 py-2 border border-[#E8E5DF] rounded text-sm text-[#141413] focus:outline-none focus:border-[#141413]"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-[#706E6B] mb-2">
            Disbursement & Settlement Notes
          </label>
          <textarea
            rows={3}
            placeholder="Add internal ledger notes or bank confirmation details..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full px-3 py-2 border border-[#E8E5DF] rounded text-sm text-[#141413] focus:outline-none focus:border-[#141413]"
          />
        </div>

        <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#E8E5DF]">
          <Link
            href="/admin/supplier-payments"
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
            {isSubmitting ? 'Recording...' : 'Record Payment'}
          </button>
        </div>
      </form>
    </div>
  );
}

export default function RecordSupplierPaymentPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-[#706E6B]">Loading...</div>}>
      <RecordSupplierPaymentContent />
    </Suspense>
  );
}
