'use client';

// ==============================================================================
// ELAVIN FASHION HUB — Admin Statutory Tax Invoice Management (/admin/orders/[id]/invoice)
// ==============================================================================

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Printer,
  Download,
  FileCheck2,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';
import { AdminPageHeader, ErrorState, InlineAlert } from '@/components/admin';
import { Button, Spinner, toast } from '@/components/shared';
import { TaxInvoiceDocument } from '@/components/invoice/TaxInvoiceDocument';
import {
  fetchAdminInvoiceWorkspace,
  issueOrderInvoiceAdmin,
  downloadInvoicePdfDirect,
  type CanonicalTaxInvoiceSnapshot,
  type InvoiceRecord,
  type SellerSettingsValidation,
} from '@/features/invoices';

export default function AdminOrderInvoicePage() {
  const params = useParams();
  const router = useRouter();
  const orderId = params.id as string;

  const [issuedInvoice, setIssuedInvoice] = useState<InvoiceRecord | null>(null);
  const [previewSnapshot, setPreviewSnapshot] = useState<CanonicalTaxInvoiceSnapshot | null>(null);
  const [validation, setValidation] = useState<SellerSettingsValidation | null>(null);
  const [eligibility, setEligibility] = useState<{ eligible: boolean; reason?: string } | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isIssuing, setIsIssuing] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchAdminInvoiceWorkspace(orderId)
      .then((res) => {
        if (!active) return;
        if (!res) {
          setError('Order dossier could not be located.');
        } else {
          setIssuedInvoice(res.issuedInvoice);
          setPreviewSnapshot(res.previewSnapshot);
          setValidation(res.validation);
          setEligibility(res.eligibility);
          setError(null);
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Failed to load tax invoice workspace.');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [orderId]);

  const handleIssueInvoice = async () => {
    setIsIssuing(true);
    try {
      const issued = await issueOrderInvoiceAdmin(orderId);
      setIssuedInvoice(issued);
      setPreviewSnapshot(issued.snapshot);
      toast.success('Tax Invoice Issued', {
        description: `Assigned immutable invoice number ${issued.invoiceNumber}.`,
      });
    } catch (err) {
      toast.error('Invoice Issuance Failed', {
        description: err instanceof Error ? err.message : 'Unable to issue invoice.',
      });
    } finally {
      setIsIssuing(false);
    }
  };

  const handleDownloadPdf = async () => {
    if (!issuedInvoice) return;
    setIsDownloading(true);
    try {
      const filename = await downloadInvoicePdfDirect(orderId, issuedInvoice.invoiceNumber);
      toast.success('Invoice PDF Downloaded', { description: filename });
    } catch (err) {
      toast.error('PDF Download Failed', {
        description: err instanceof Error ? err.message : 'Unable to download PDF.',
      });
    } finally {
      setIsDownloading(false);
    }
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined') {
      window.print();
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-8 bg-[#E8E5DF]/50 animate-pulse w-1/3" />
        <div className="h-[600px] bg-white border border-[#E8E5DF] animate-pulse" />
      </div>
    );
  }

  if (error || !previewSnapshot) {
    return (
      <ErrorState
        title="Invoice Error"
        message={error || 'The requested order invoice could not be compiled.'}
        onRetry={() => router.push('/admin/orders')}
      />
    );
  }

  const canIssue = Boolean(!issuedInvoice && eligibility?.eligible && validation?.valid);

  return (
    <div className="space-y-6 pb-12">
      {/* Screen-Only Header & Controls */}
      <div className="print:hidden space-y-4">
        <AdminPageHeader
          title={
            issuedInvoice
              ? `Tax Invoice: ${issuedInvoice.invoiceNumber}`
              : `Tax Invoice Preview: ${previewSnapshot.orderNumber}`
          }
          subtitle={
            issuedInvoice
              ? `Issued on ${previewSnapshot.invoiceDate} • Financial Year ${issuedInvoice.financialYear}`
              : 'Draft preview from order snapshot. Issue the invoice to lock its serial number and enable customer PDF download.'
          }
          breadcrumbs={[
            { label: 'Sales Operations', href: '/admin/orders' },
            { label: 'Orders', href: '/admin/orders' },
            { label: previewSnapshot.orderNumber, href: `/admin/orders/${orderId}` },
            { label: 'Tax Invoice' },
          ]}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={`/admin/orders/${orderId}`}
                className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#E8E5DF] bg-white text-xs text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] transition-colors"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Order Details</span>
              </Link>

              <Link
                href={`/admin/orders/${orderId}/label`}
                className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#E8E5DF] bg-white text-xs uppercase tracking-wider font-medium text-[#141413] hover:bg-[#F4F1EA] transition-colors"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>Shipping Label</span>
              </Link>

              {!issuedInvoice ? (
                <Button
                  type="button"
                  onClick={handleIssueInvoice}
                  disabled={!canIssue || isIssuing}
                  className="bg-[#141413] text-white hover:bg-[#9E8975] text-xs h-9 px-4 inline-flex items-center gap-1.5"
                >
                  {isIssuing ? (
                    <Spinner size="sm" className="text-white" />
                  ) : (
                    <FileCheck2 className="h-3.5 w-3.5" />
                  )}
                  <span>{isIssuing ? 'Issuing Invoice...' : 'Generate Tax Invoice'}</span>
                </Button>
              ) : (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handlePrint}
                    className="text-xs h-9 px-3.5 inline-flex items-center gap-1.5"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    <span>Print GST Tax Invoice (A4)</span>
                  </Button>
                  <Button
                    type="button"
                    onClick={handleDownloadPdf}
                    disabled={isDownloading}
                    className="bg-[#141413] text-white hover:bg-[#9E8975] text-xs h-9 px-4 inline-flex items-center gap-1.5"
                  >
                    {isDownloading ? (
                      <Spinner size="sm" className="text-white" />
                    ) : (
                      <Download className="h-3.5 w-3.5" />
                    )}
                    <span>{isDownloading ? 'Generating PDF...' : 'Download Invoice PDF'}</span>
                  </Button>
                </>
              )}
            </div>
          }
        />

        {issuedInvoice ? (
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
              <span>
                <strong>Issued &amp; Locked:</strong> Invoice{' '}
                <code className="font-mono font-bold">{issuedInvoice.invoiceNumber}</code> is
                immutable and available for direct customer PDF download.
              </span>
            </div>
            <span className="font-mono text-[11px]">
              Payment: {previewSnapshot.paymentDetails.paymentStatus}
            </span>
          </div>
        ) : (
          <div className="space-y-3">
            {validation && !validation.valid && (
              <InlineAlert variant="warning" title="Incomplete Business / GST Settings">
                Cannot issue statutory invoice until these required fields are configured:{' '}
                <strong>{validation.missingFields.join(', ')}</strong>.{' '}
                <Link href="/admin/settings/tax" className="underline font-medium">
                  Configure Tax Settings
                </Link>
              </InlineAlert>
            )}
            {eligibility && !eligibility.eligible && (
              <InlineAlert variant="error" title="Order Ineligible for Invoicing">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>{eligibility.reason}</span>
                </div>
              </InlineAlert>
            )}
          </div>
        )}
      </div>

      {/* Canonical A4 Tax Invoice Document */}
      <TaxInvoiceDocument invoice={previewSnapshot} isDraftPreview={!issuedInvoice} />
    </div>
  );
}
