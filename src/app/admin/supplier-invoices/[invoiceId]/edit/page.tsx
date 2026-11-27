'use client';

// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Edit Supplier Invoice (/admin/supplier-invoices/[invoiceId]/edit)
// ==============================================================================

import React, { useState, useEffect, use } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Save, Building } from 'lucide-react';
import { AdminPageHeader, ErrorState } from '@/components/admin';
import { useStaffAuth } from '@/features/admin/context/StaffAuthContext';
import {
  fetchAdminSupplierInvoiceById,
  updateAdminSupplierInvoice,
  fetchAdminVendors,
  type AdminSupplierInvoice,
  type AdminVendorItem,
} from '@/features/admin/services/admin-procurement-service';
import { useToast } from '@/components/shared';

interface PageProps {
  params: Promise<{ invoiceId: string }>;
}

export default function EditSupplierInvoicePage({ params }: PageProps) {
  const resolvedParams = use(params);
  const invoiceId = resolvedParams.invoiceId;

  const router = useRouter();
  const { toast } = useToast();
  const { hasPermission, isSuperAdmin } = useStaffAuth();
  const canManage = isSuperAdmin || hasPermission('PROCUREMENT_CREATE');

  const [invoice, setInvoice] = useState<AdminSupplierInvoice | null>(null);
  const [vendors, setVendors] = useState<AdminVendorItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Form state
  const [invoiceNumber, setInvoiceNumber] = useState<string>('');
  const [vendorId, setVendorId] = useState<string>('');
  const [invoiceDate, setInvoiceDate] = useState<string>('');
  const [dueDate, setDueDate] = useState<string>('');
  const [taxableAmount, setTaxableAmount] = useState<number>(0);
  const [gstAmount, setGstAmount] = useState<number>(0);
  const [documentUrl, setDocumentUrl] = useState<string>('');
  const [verificationNotes, setVerificationNotes] = useState<string>('');
  const [status, setStatus] = useState<AdminSupplierInvoice['status']>('UNPAID');

  useEffect(() => {
    Promise.all([
      fetchAdminSupplierInvoiceById(invoiceId),
      fetchAdminVendors({ status: 'ACTIVE' }),
    ])
      .then(([inv, vList]) => {
        if (!inv) {
          setError('Supplier invoice not found.');
        } else {
          setInvoice(inv);
          setInvoiceNumber(inv.invoiceNumber);
          setVendorId(inv.vendorId);
          setInvoiceDate(inv.invoiceDate);
          setDueDate(inv.dueDate);
          setTaxableAmount(inv.taxableAmount);
          setGstAmount(inv.gstAmount);
          setDocumentUrl(inv.documentUrl || '');
          setVerificationNotes(inv.verificationNotes || '');
          setStatus(inv.status);
        }
        setVendors(vList);
        setIsLoading(false);
      })
      .catch((err) => {
        console.error('Failed to load invoice for editing:', err);
        setError('Failed to load invoice details.');
        setIsLoading(false);
      });
  }, [invoiceId]);

  const totalAmount = Number((taxableAmount + gstAmount).toFixed(2));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!invoiceNumber.trim()) {
      toast.error('Invoice number is required.');
      return;
    }
    if (totalAmount <= 0) {
      toast.error('Total amount must be greater than zero.');
      return;
    }

    setIsSubmitting(true);
    try {
      await updateAdminSupplierInvoice(invoiceId, {
        invoiceNumber,
        vendorId,
        invoiceDate,
        dueDate,
        taxableAmount,
        gstAmount,
        totalAmount,
        documentUrl: documentUrl.trim() || null,
        verificationNotes: verificationNotes.trim() || null,
        status,
      });

      toast.success('Supplier invoice updated successfully.');
      router.push(`/admin/supplier-invoices/${invoiceId}`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to update invoice';
      toast.error(msg);
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return <div className="p-8 text-center text-[#706E6B]">Loading invoice...</div>;
  }

  if (error || !invoice) {
    return (
      <ErrorState
        title="Error Loading Invoice"
        message={error || 'Invoice not found.'}
        onRetry={() => router.push('/admin/supplier-invoices')}
      />
    );
  }

  if (!canManage) {
    return (
      <div className="p-8 text-center text-[#706E6B]">
        You do not have permission to edit supplier invoices.
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <AdminPageHeader
        title={`Edit Invoice: ${invoice.invoiceNumber}`}
        subtitle="Update invoice metadata, amounts, or verification status."
        breadcrumbs={[
          { label: 'Admin', href: '/admin' },
          { label: 'Supplier Invoices', href: '/admin/supplier-invoices' },
          { label: invoice.invoiceNumber, href: `/admin/supplier-invoices/${invoice.id}` },
          { label: 'Edit', href: `/admin/supplier-invoices/${invoice.id}/edit` },
        ]}
        actions={
          <Link
            href={`/admin/supplier-invoices/${invoice.id}`}
            className="inline-flex items-center gap-2 px-3 py-1.5 border border-[#E8E5DF] rounded text-sm text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Cancel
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
              value={invoiceNumber}
              onChange={(e) => setInvoiceNumber(e.target.value)}
              className="w-full px-3 py-2 border border-[#E8E5DF] rounded text-sm text-[#141413] focus:outline-none focus:border-[#141413]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#706E6B] mb-2">
              Vendor / Supplier
            </label>
            <select
              value={vendorId}
              onChange={(e) => setVendorId(e.target.value)}
              required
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
              Status
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as AdminSupplierInvoice['status'])}
              className="w-full px-3 py-2 border border-[#E8E5DF] rounded text-sm text-[#141413] focus:outline-none focus:border-[#141413]"
            >
              <option value="UNPAID">Unpaid</option>
              <option value="PARTIALLY_PAID">Partially Paid</option>
              <option value="PAID">Paid</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#706E6B] mb-2">
              Document URL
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
                onChange={(e) => setTaxableAmount(parseFloat(e.target.value) || 0)}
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
            Verification Notes
          </label>
          <textarea
            rows={3}
            value={verificationNotes}
            onChange={(e) => setVerificationNotes(e.target.value)}
            className="w-full px-3 py-2 border border-[#E8E5DF] rounded text-sm text-[#141413] focus:outline-none focus:border-[#141413]"
          />
        </div>

        <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#E8E5DF]">
          <Link
            href={`/admin/supplier-invoices/${invoice.id}`}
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
