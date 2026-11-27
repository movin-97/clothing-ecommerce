'use client';

// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Supplier Payment Details (/admin/supplier-payments/[paymentId])
// ==============================================================================

import React, { useState, useEffect, use } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Building,
  CreditCard,
  FileSpreadsheet,
  CheckCircle2,
  Calendar,
  FileText,
} from 'lucide-react';
import { AdminPageHeader, ErrorState } from '@/components/admin';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { type AdminSupplierPayment } from '@/features/admin/services/admin-procurement-service';

interface PageProps {
  params: Promise<{ paymentId: string }>;
}

export default function SupplierPaymentDetailPage({ params }: PageProps) {
  const resolvedParams = use(params);
  const paymentId = resolvedParams.paymentId;
  const router = useRouter();

  const [payment, setPayment] = useState<AdminSupplierPayment | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    supabase
      .from('supplier_payments')
      .select(
        `
        id,
        payment_reference,
        vendor_id,
        invoice_id,
        payment_date,
        amount,
        payment_method,
        transaction_reference,
        notes,
        created_at,
        vendors:vendor_id ( name ),
        supplier_invoices:invoice_id ( invoice_number )
        `
      )
      .eq('id', paymentId)
      .maybeSingle()
      .then(({ data, error: err }) => {
        if (err || !data) {
          setError('Supplier payment not found.');
        } else {
          setPayment({
            id: data.id,
            paymentReference: data.payment_reference,
            vendorId: data.vendor_id,
            vendorName: (data as any).vendors?.name || 'Unknown Vendor',
            invoiceId: data.invoice_id,
            invoiceNumber: (data as any).supplier_invoices?.invoice_number || null,
            paymentDate: data.payment_date,
            amount: Number(data.amount) || 0,
            paymentMethod: data.payment_method,
            transactionReference: data.transaction_reference,
            notes: data.notes,
            createdAt: data.created_at,
          });
        }
        setIsLoading(false);
      });
  }, [paymentId]);

  if (isLoading) {
    return <div className="p-8 text-center text-[#706E6B]">Loading payment details...</div>;
  }

  if (error || !payment) {
    return (
      <ErrorState
        title="Payment Not Found"
        message={error || 'The requested supplier payment does not exist.'}
        onRetry={() => router.push('/admin/supplier-payments')}
      />
    );
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <AdminPageHeader
        title={`Payment: ${payment.paymentReference}`}
        subtitle={`Disbursement record for ${payment.vendorName}`}
        breadcrumbs={[
          { label: 'Admin', href: '/admin' },
          { label: 'Supplier Payments', href: '/admin/supplier-payments' },
          { label: payment.paymentReference, href: `/admin/supplier-payments/${payment.id}` },
        ]}
        actions={
          <Link
            href="/admin/supplier-payments"
            className="inline-flex items-center gap-2 px-3 py-1.5 border border-[#E8E5DF] rounded text-sm text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            All Payments
          </Link>
        }
      />

      <div className="bg-white border border-[#E8E5DF] rounded-lg p-6 shadow-sm space-y-6">
        <div className="flex items-center justify-between pb-6 border-b border-[#E8E5DF]">
          <div>
            <span className="text-xs uppercase text-[#706E6B] font-semibold">Amount Paid</span>
            <p className="text-3xl font-bold text-emerald-800 mt-1">
              ₹{payment.amount.toLocaleString('en-IN')}
            </p>
          </div>
          <div className="flex items-center gap-2 text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-full text-sm font-medium">
            <CheckCircle2 className="w-4 h-4" />
            Disbursed & Settled
          </div>
        </div>

        <dl className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4 text-sm">
          <div>
            <dt className="text-xs text-[#706E6B] uppercase font-semibold">Vendor</dt>
            <dd className="font-medium text-[#141413] mt-0.5 flex items-center gap-2">
              <Building className="w-4 h-4 text-[#9E8975]" />
              <Link
                href={`/admin/procurement/vendors/${payment.vendorId}`}
                className="hover:underline text-[#141413]"
              >
                {payment.vendorName}
              </Link>
            </dd>
          </div>

          <div>
            <dt className="text-xs text-[#706E6B] uppercase font-semibold">Linked Supplier Invoice</dt>
            <dd className="font-medium text-[#141413] mt-0.5">
              {payment.invoiceId && payment.invoiceNumber ? (
                <Link
                  href={`/admin/supplier-invoices/${payment.invoiceId}`}
                  className="hover:underline text-[#9E8975] flex items-center gap-1"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  {payment.invoiceNumber}
                </Link>
              ) : (
                <span className="text-[#706E6B]">Advance Payment (Unlinked)</span>
              )}
            </dd>
          </div>

          <div>
            <dt className="text-xs text-[#706E6B] uppercase font-semibold">Payment Method</dt>
            <dd className="font-medium text-[#141413] mt-0.5">
              <span className="inline-block px-2 py-0.5 text-xs font-semibold bg-[#F4F1EA] rounded">
                {payment.paymentMethod}
              </span>
            </dd>
          </div>

          <div>
            <dt className="text-xs text-[#706E6B] uppercase font-semibold">Transaction Reference / UTR</dt>
            <dd className="font-mono text-sm text-[#141413] mt-0.5">
              {payment.transactionReference || 'None provided'}
            </dd>
          </div>

          <div>
            <dt className="text-xs text-[#706E6B] uppercase font-semibold">Disbursement Date</dt>
            <dd className="font-medium text-[#141413] mt-0.5">{payment.paymentDate}</dd>
          </div>

          <div>
            <dt className="text-xs text-[#706E6B] uppercase font-semibold">Recorded At</dt>
            <dd className="text-xs text-[#706E6B] mt-0.5">
              {new Date(payment.createdAt).toLocaleString('en-IN')}
            </dd>
          </div>
        </dl>

        {payment.notes && (
          <div className="pt-4 border-t border-[#E8E5DF]">
            <h4 className="text-xs uppercase text-[#706E6B] font-semibold mb-1">Internal Notes</h4>
            <p className="text-sm text-[#141413] bg-[#F4F1EA] p-3 rounded">
              {payment.notes}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
