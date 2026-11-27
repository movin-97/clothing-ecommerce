'use client';

// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Supplier Invoice Details (/admin/supplier-invoices/[invoiceId])
// ==============================================================================

import React, { useState, useEffect, use } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Building,
  CreditCard,
  FileSpreadsheet,
  FileText,
  Calendar,
  ExternalLink,
  Edit2,
  CheckCircle2,
} from 'lucide-react';
import { AdminPageHeader, StatusBadge, ErrorState } from '@/components/admin';
import { useStaffAuth } from '@/features/admin/context/StaffAuthContext';
import {
  fetchAdminSupplierInvoiceById,
  type AdminSupplierInvoice,
} from '@/features/admin/services/admin-procurement-service';

interface PageProps {
  params: Promise<{ invoiceId: string }>;
}

export default function SupplierInvoiceDetailPage({ params }: PageProps) {
  const resolvedParams = use(params);
  const invoiceId = resolvedParams.invoiceId;

  const router = useRouter();
  const { hasPermission, isSuperAdmin } = useStaffAuth();
  const canManage = isSuperAdmin || hasPermission('PROCUREMENT_CREATE');
  const canPay = isSuperAdmin || hasPermission('SUPPLIER_PAYMENT_RECORD');

  const [invoice, setInvoice] = useState<AdminSupplierInvoice | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchAdminSupplierInvoiceById(invoiceId)
      .then((data) => {
        if (!data) {
          setError('Supplier invoice not found.');
        } else {
          setInvoice(data);
        }
        setIsLoading(false);
      })
      .catch((err) => {
        console.error('Failed to load invoice:', err);
        setError('Failed to load invoice details.');
        setIsLoading(false);
      });
  }, [invoiceId]);

  if (isLoading) {
    return (
      <div className="p-8 text-center text-[#706E6B]">
        Loading invoice details...
      </div>
    );
  }

  if (error || !invoice) {
    return (
      <ErrorState
        title="Invoice Not Found"
        message={error || 'The requested supplier invoice does not exist.'}
        onRetry={() => router.push('/admin/supplier-invoices')}
      />
    );
  }

  const outstandingBalance = Math.max(0, invoice.totalAmount - invoice.paidAmount);

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <AdminPageHeader
        title={`Invoice: ${invoice.invoiceNumber}`}
        subtitle={`Artisan Supplier billing record for ${invoice.vendorName}`}
        breadcrumbs={[
          { label: 'Admin', href: '/admin' },
          { label: 'Supplier Invoices', href: '/admin/supplier-invoices' },
          { label: invoice.invoiceNumber, href: `/admin/supplier-invoices/${invoice.id}` },
        ]}
        actions={
          <div className="flex items-center gap-3">
            <Link
              href="/admin/supplier-invoices"
              className="inline-flex items-center gap-2 px-3 py-1.5 border border-[#E8E5DF] rounded text-sm text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              All Invoices
            </Link>
            {canManage && (
              <Link
                href={`/admin/supplier-invoices/${invoice.id}/edit`}
                className="inline-flex items-center gap-2 px-3 py-1.5 border border-[#E8E5DF] rounded text-sm text-[#141413] hover:bg-[#F4F1EA] transition-colors"
              >
                <Edit2 className="w-4 h-4" />
                Edit
              </Link>
            )}
            {canPay && outstandingBalance > 0 && invoice.status !== 'CANCELLED' && (
              <Link
                href={`/admin/supplier-payments/new?invoiceId=${invoice.id}&vendorId=${invoice.vendorId}&amount=${outstandingBalance}`}
                className="inline-flex items-center gap-2 px-4 py-1.5 bg-[#141413] text-white text-sm font-medium rounded hover:bg-[#2A2927] transition-colors"
              >
                <CreditCard className="w-4 h-4" />
                Record Payment (₹{outstandingBalance.toLocaleString('en-IN')})
              </Link>
            )}
          </div>
        }
      />

      {/* Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E8E5DF] rounded-lg p-4 shadow-sm">
          <span className="text-xs uppercase text-[#706E6B] font-semibold">Total Amount</span>
          <p className="text-xl font-bold text-[#141413] mt-1">
            ₹{invoice.totalAmount.toLocaleString('en-IN')}
          </p>
          <span className="text-xs text-[#706E6B]">Taxable: ₹{invoice.taxableAmount.toLocaleString('en-IN')}</span>
        </div>

        <div className="bg-white border border-[#E8E5DF] rounded-lg p-4 shadow-sm">
          <span className="text-xs uppercase text-[#706E6B] font-semibold">Paid Amount</span>
          <p className="text-xl font-bold text-emerald-700 mt-1">
            ₹{invoice.paidAmount.toLocaleString('en-IN')}
          </p>
          <span className="text-xs text-[#706E6B]">
            Balance: ₹{outstandingBalance.toLocaleString('en-IN')}
          </span>
        </div>

        <div className="bg-white border border-[#E8E5DF] rounded-lg p-4 shadow-sm">
          <span className="text-xs uppercase text-[#706E6B] font-semibold">Status</span>
          <div className="mt-2">
            <StatusBadge status={invoice.status} type="payment" />
          </div>
        </div>

        <div className="bg-white border border-[#E8E5DF] rounded-lg p-4 shadow-sm">
          <span className="text-xs uppercase text-[#706E6B] font-semibold">Due Date</span>
          <p className="text-base font-semibold text-[#141413] mt-1">{invoice.dueDate}</p>
          <span className="text-xs text-[#706E6B]">Issued: {invoice.invoiceDate}</span>
        </div>
      </div>

      {/* Details Box */}
      <div className="bg-white border border-[#E8E5DF] rounded-lg p-6 shadow-sm space-y-6">
        <h3 className="text-base font-semibold text-[#141413]">Invoice Information</h3>
        <dl className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4 text-sm">
          <div>
            <dt className="text-xs text-[#706E6B] uppercase font-semibold">Vendor</dt>
            <dd className="font-medium text-[#141413] mt-0.5 flex items-center gap-2">
              <Building className="w-4 h-4 text-[#9E8975]" />
              <Link
                href={`/admin/procurement/vendors/${invoice.vendorId}`}
                className="hover:underline text-[#141413]"
              >
                {invoice.vendorName}
              </Link>
            </dd>
          </div>

          <div>
            <dt className="text-xs text-[#706E6B] uppercase font-semibold">Linked Purchase Order</dt>
            <dd className="font-medium text-[#141413] mt-0.5">
              {invoice.poId && invoice.poNumber ? (
                <Link
                  href={`/admin/procurement/purchase-orders/${invoice.poId}`}
                  className="hover:underline text-[#9E8975] flex items-center gap-1"
                >
                  <FileText className="w-4 h-4" />
                  {invoice.poNumber}
                </Link>
              ) : (
                <span className="text-[#706E6B]">Direct invoice (no PO link)</span>
              )}
            </dd>
          </div>

          <div>
            <dt className="text-xs text-[#706E6B] uppercase font-semibold">GST Amount (Included)</dt>
            <dd className="font-medium text-[#141413] mt-0.5">
              ₹{invoice.gstAmount.toLocaleString('en-IN')}
            </dd>
          </div>

          <div>
            <dt className="text-xs text-[#706E6B] uppercase font-semibold">Document Attached</dt>
            <dd className="font-medium text-[#141413] mt-0.5">
              {invoice.documentUrl ? (
                <a
                  href={invoice.documentUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-600 hover:underline flex items-center gap-1"
                >
                  View Scanned Invoice Document <ExternalLink className="w-3.5 h-3.5" />
                </a>
              ) : (
                <span className="text-[#706E6B]">No document uploaded</span>
              )}
            </dd>
          </div>
        </dl>

        {invoice.verificationNotes && (
          <div className="pt-4 border-t border-[#E8E5DF]">
            <h4 className="text-xs uppercase text-[#706E6B] font-semibold mb-1">Verification Notes</h4>
            <p className="text-sm text-[#141413] bg-[#F4F1EA] p-3 rounded">
              {invoice.verificationNotes}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
