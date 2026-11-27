'use client';

// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Register Supplier Invoice (/admin/supplier-invoices/new)
// ==============================================================================

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Save, Building, FileSpreadsheet } from 'lucide-react';
import { AdminPageHeader } from '@/components/admin';
import { useStaffAuth } from '@/features/admin/context/StaffAuthContext';
import {
  fetchAdminVendors,
  fetchAdminPurchaseOrders,
  createAdminSupplierInvoice,
  type AdminVendorItem,
  type AdminPurchaseOrderListItem,
} from '@/features/admin/services/admin-procurement-service';
import { useToast } from '@/components/shared';

export default function RegisterSupplierInvoicePage() {
  const router = useRouter();
  const { toast } = useToast();
  const { hasPermission, isSuperAdmin } = useStaffAuth();

  const canManage = isSuperAdmin || hasPermission('PROCUREMENT_CREATE');

  const [vendors, setVendors] = useState<AdminVendorItem[]>([]);
  const [purchaseOrders, setPurchaseOrders] = useState<AdminPurchaseOrderListItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  // Form State
  const [invoiceNumber, setInvoiceNumber] = useState<string>('');
  const [vendorId, setVendorId] = useState<string>('');
  const [poId, setPoId] = useState<string>('');
  const [invoiceDate, setInvoiceDate] = useState<string>(
    new Date().toISOString().split('T')[0]
  );
  const [dueDate, setDueDate] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    return d.toISOString().split('T')[0];
  });
  const [taxableAmount, setTaxableAmount] = useState<number>(0);
  const [gstAmount, setGstAmount] = useState<number>(0);
  const [documentUrl, setDocumentUrl] = useState<string>('');
  const [verificationNotes, setVerificationNotes] = useState<string>('');

  useEffect(() => {
    Promise.all([
      fetchAdminVendors({ status: 'ACTIVE' }),
      fetchAdminPurchaseOrders(),
    ])
      .then(([vList, poList]) => {
        setVendors(vList);
        setPurchaseOrders(poList);
        if (vList.length > 0) setVendorId(vList[0].id);
        setIsLoading(false);
      })
      .catch((err) => {
        console.error('Failed to load initial data:', err);
        setIsLoading(false);
      });
  }, []);

  const totalAmount = Number((taxableAmount + gstAmount).toFixed(2));

  // Auto-calculate GST if 12% is assumed
  const handleTaxableChange = (val: number) => {
    setTaxableAmount(val);
    setGstAmount(Number((val * 0.12).toFixed(2)));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!invoiceNumber.trim()) {
      toast.error('Invoice number is required.');
      return;
    }
    if (!vendorId) {
      toast.error('Vendor selection is required.');
      return;
    }
    if (totalAmount <= 0) {
      toast.error('Total amount must be greater than zero.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await createAdminSupplierInvoice({
        invoiceNumber,
        vendorId,
        poId: poId || null,
        invoiceDate,
        dueDate,
        taxableAmount,
        gstAmount,
        totalAmount,
        documentUrl: documentUrl.trim() || null,
        verificationNotes: verificationNotes.trim() || null,
      });

      toast.success('Supplier invoice registered successfully.');
      router.push(`/admin/supplier-invoices/${res.id}`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to register invoice';
      toast.error(msg);
      setIsSubmitting(false);
    }
  };

  if (!canManage) {
    return (
      <div className="p-8 text-center text-[#706E6B]">
        You do not have permission to register supplier invoices.
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <AdminPageHeader
        title="Register Supplier Invoice"
        subtitle="Record an artisan supplier tax invoice for verification and payment reconciliation."
        breadcrumbs={[
          { label: 'Admin', href: '/admin' },
          { label: 'Supplier Invoices', href: '/admin/supplier-invoices' },
          { label: 'New Invoice', href: '/admin/supplier-invoices/new' },
        ]}
        actions={
          <Link
            href="/admin/supplier-invoices"
            className="inline-flex items-center gap-2 px-3 py-1.5 border border-[#E8E5DF] rounded text-sm text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Invoices
          </Link>
        }
      />

      <form onSubmit={handleSubmit} className="bg-white border border-[#E8E5DF] rounded-lg p-6 shadow-sm space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#706E6B] mb-2">
              Invoice Number *
            </label>
            <input
              type="text"
              required
              placeholder="e.g. INV-VND-2026-001"
              value={invoiceNumber}
              onChange={(e) => setInvoiceNumber(e.target.value)}
              className="w-full px-3 py-2 border border-[#E8E5DF] rounded text-sm text-[#141413] focus:outline-none focus:border-[#141413]"
            />
          </div>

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
              Linked Purchase Order (Optional)
            </label>
            <select
              value={poId}
              onChange={(e) => setPoId(e.target.value)}
              className="w-full px-3 py-2 border border-[#E8E5DF] rounded text-sm text-[#141413] focus:outline-none focus:border-[#141413]"
            >
              <option value="">-- None / Direct Invoice --</option>
              {purchaseOrders
                .filter((p) => !vendorId || p.vendorId === vendorId)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.poNumber} — ₹{p.grandTotal.toLocaleString('en-IN')}
                  </option>
                ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#706E6B] mb-2">
              Invoice Date *
            </label>
            <input
              type="date"
              required
              value={invoiceDate}
              onChange={(e) => setInvoiceDate(e.target.value)}
              className="w-full px-3 py-2 border border-[#E8E5DF] rounded text-sm text-[#141413] focus:outline-none focus:border-[#141413]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#706E6B] mb-2">
              Payment Due Date *
            </label>
            <input
              type="date"
              required
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full px-3 py-2 border border-[#E8E5DF] rounded text-sm text-[#141413] focus:outline-none focus:border-[#141413]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#706E6B] mb-2">
              Document URL (e.g. Scanned PDF / Image)
            </label>
            <input
              type="url"
              placeholder="https://..."
              value={documentUrl}
              onChange={(e) => setDocumentUrl(e.target.value)}
              className="w-full px-3 py-2 border border-[#E8E5DF] rounded text-sm text-[#141413] focus:outline-none focus:border-[#141413]"
            />
          </div>
        </div>

        <div className="p-4 bg-[#F4F1EA] rounded border border-[#E8E5DF] space-y-4">
          <h3 className="text-sm font-semibold text-[#141413]">Financial Amounts (INR)</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs text-[#706E6B] mb-1">Taxable Amount (₹) *</label>
              <input
                type="number"
                min="0"
                step="0.01"
                required
                value={taxableAmount || ''}
                onChange={(e) => handleTaxableChange(parseFloat(e.target.value) || 0)}
                className="w-full px-3 py-2 border border-[#E8E5DF] rounded bg-white text-sm text-[#141413] focus:outline-none focus:border-[#141413]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#706E6B] mb-1">GST Amount (₹) *</label>
              <input
                type="number"
                min="0"
                step="0.01"
                required
                value={gstAmount || ''}
                onChange={(e) => setGstAmount(parseFloat(e.target.value) || 0)}
                className="w-full px-3 py-2 border border-[#E8E5DF] rounded bg-white text-sm text-[#141413] focus:outline-none focus:border-[#141413]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#706E6B] mb-1">Total Amount (₹)</label>
              <input
                type="text"
                readOnly
                value={`₹${totalAmount.toLocaleString('en-IN')}`}
                className="w-full px-3 py-2 border border-[#E8E5DF] rounded bg-[#E8E5DF]/50 text-sm font-semibold text-[#141413]"
              />
            </div>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-[#706E6B] mb-2">
            Verification & Quality Notes
          </label>
          <textarea
            rows={3}
            placeholder="Add any verification comments, discrepancies, or payment notes..."
            value={verificationNotes}
            onChange={(e) => setVerificationNotes(e.target.value)}
            className="w-full px-3 py-2 border border-[#E8E5DF] rounded text-sm text-[#141413] focus:outline-none focus:border-[#141413]"
          />
        </div>

        <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#E8E5DF]">
          <Link
            href="/admin/supplier-invoices"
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
            {isSubmitting ? 'Registering...' : 'Register Invoice'}
          </button>
        </div>
      </form>
    </div>
  );
}
