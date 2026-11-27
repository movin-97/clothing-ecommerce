'use client';

// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Statutory Indian GST Tax Invoice View & Print Document (/admin/orders/[id]/invoice)
// Dedicated full-page route conforming to modal restriction policy.
// ==============================================================================

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Printer,
  Download,
  Building2,
  FileText,
  ShieldCheck,
  CheckCircle2,
} from 'lucide-react';
import { AdminPageHeader, ErrorState } from '@/components/admin';
import { useStaffAuth } from '@/features/admin/context/StaffAuthContext';
import {
  fetchAdminOrderById,
  fetchAdminOrderInvoice,
  type AdminOrderDetail,
  type StatutoryTaxInvoiceData,
} from '@/features/admin/services/admin-order-service';

export default function AdminOrderInvoicePage() {
  const params = useParams();
  const router = useRouter();

  const orderId = params.id as string;

  const [order, setOrder] = useState<AdminOrderDetail | null>(null);
  const [invoice, setInvoice] = useState<StatutoryTaxInvoiceData | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    Promise.all([
      fetchAdminOrderById(orderId),
      fetchAdminOrderInvoice(orderId),
    ])
      .then(([orderData, invoiceData]) => {
        if (!isMounted) return;
        if (!orderData || !invoiceData) {
          setError('Order dossier or statutory tax invoice could not be located.');
        } else {
          setOrder(orderData);
          setInvoice(invoiceData);
        }
        setIsLoading(false);
      })
      .catch((err) => {
        if (!isMounted) return;
        console.error('[AdminOrderInvoice] Fetch error:', err);
        setError('Failed to generate statutory invoice.');
        setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [orderId]);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-8 bg-[#E8E5DF]/50 animate-pulse w-1/3" />
        <div className="h-[600px] bg-white border border-[#E8E5DF] animate-pulse" />
      </div>
    );
  }

  if (error || !order || !invoice) {
    return (
      <ErrorState
        title="Invoice Generation Error"
        message={error || 'The requested order invoice could not be compiled.'}
        onRetry={() => router.push('/admin/orders')}
      />
    );
  }

  const handlePrint = () => {
    if (typeof window !== 'undefined') {
      window.print();
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Screen-Only Header & Controls */}
      <div className="print:hidden">
        <AdminPageHeader
          title={`Statutory Tax Invoice: ${invoice.invoiceNumber}`}
          subtitle={`Compliant with Rule 46 of CGST Rules, 2017 • Order Reference: ${order.orderNumber}`}
          breadcrumbs={[
            { label: 'Sales Operations', href: '/admin/orders' },
            { label: 'Orders', href: '/admin/orders' },
            { label: order.orderNumber, href: `/admin/orders/${order.id}` },
            { label: 'Tax Invoice' },
          ]}
          actions={
            <div className="flex items-center gap-2">
              <Link
                href={`/admin/orders/${order.id}`}
                className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#E8E5DF] bg-white text-xs text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] transition-colors"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Order Dossier</span>
              </Link>

              <button
                type="button"
                onClick={handlePrint}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#141413] text-white text-xs uppercase tracking-wider font-medium hover:bg-[#9E8975] transition-colors"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>Print / Save PDF</span>
              </button>
            </div>
          }
        />
      </div>

      {/* Printable Invoice Container */}
      <div className="bg-white border border-[#E8E5DF] max-w-4xl mx-auto p-8 shadow-sm print:shadow-none print:border-none print:p-0 print:m-0 text-[#141413]">
        {/* Invoice Letterhead */}
        <div className="flex items-start justify-between pb-6 border-b-2 border-[#141413]">
          <div>
            <h1 className="font-serif text-2xl tracking-widest uppercase font-semibold text-[#141413]">
              {invoice.seller.tradeName}
            </h1>
            <p className="text-[10px] uppercase tracking-widest text-[#706E6B] mt-0.5 font-sans">
              Statutory GST Tax Invoice • All Prices Inclusive of GST
            </p>
            <div className="text-xs text-[#706E6B] mt-3 space-y-0.5 leading-relaxed font-sans">
              <p className="font-medium text-[#141413]">{invoice.seller.legalName}</p>
              <p>{invoice.seller.address}</p>
              <p>
                {invoice.seller.city}, {invoice.seller.state} — {invoice.seller.pincode}
              </p>
              <p className="font-mono text-[11px] text-[#141413]">
                GSTIN: <strong>{invoice.seller.gstin}</strong> • PAN: {invoice.seller.pan}
              </p>
              <p className="text-[10px]">
                CIN: {invoice.seller.cin} • {invoice.seller.email} • {invoice.seller.phone}
              </p>
            </div>
          </div>

          <div className="text-right space-y-1">
            <span className="inline-block px-2.5 py-1 bg-[#141413] text-white text-xs uppercase tracking-wider font-bold">
              TAX INVOICE
            </span>
            <p className="font-mono text-xs font-bold text-[#141413] mt-2">
              {invoice.invoiceNumber}
            </p>
            <p className="text-xs text-[#706E6B]">Date: {invoice.invoiceDate}</p>
            <p className="text-xs text-[#706E6B]">
              Order Ref:{' '}
              <span className="font-mono font-medium text-[#141413]">
                {invoice.orderNumber}
              </span>
            </p>
            <p className="text-xs text-[#706E6B]">Order Date: {invoice.orderDate}</p>
          </div>
        </div>

        {/* Legal & Supply Details */}
        <div className="grid grid-cols-2 gap-6 py-6 border-b border-[#E8E5DF] text-xs leading-relaxed">
          {/* Bill To & Ship To */}
          <div>
            <span className="text-[10px] uppercase tracking-wider font-semibold text-[#706E6B] block mb-1">
              Billed & Shipped To:
            </span>
            <p className="font-semibold text-[#141413] text-sm">{invoice.buyer.name}</p>
            <p className="text-[#706E6B]">{invoice.buyer.addressLine1}</p>
            {invoice.buyer.addressLine2 && (
              <p className="text-[#706E6B]">{invoice.buyer.addressLine2}</p>
            )}
            <p className="text-[#706E6B]">
              {invoice.buyer.city}, {invoice.buyer.state} —{' '}
              <span className="font-mono">{invoice.buyer.pincode}</span>
            </p>
            <p className="text-[#706E6B] mt-1">Phone: {invoice.buyer.phone}</p>
          </div>

          {/* Supply Place */}
          <div className="space-y-1.5 text-right">
            <div>
              <span className="text-[#706E6B]">Place of Supply: </span>
              <strong className="text-[#141413]">{invoice.placeOfSupply}</strong>
            </div>
            <div>
              <span className="text-[#706E6B]">State Code: </span>
              <span className="font-mono text-[#141413]">{invoice.placeOfSupplyStateCode}</span>
            </div>
            <div>
              <span className="text-[#706E6B]">Reverse Charge Applicable: </span>
              <span className="font-medium text-[#141413]">{invoice.reverseCharge}</span>
            </div>
            <div>
              <span className="text-[#706E6B]">Settlement Mode: </span>
              <span className="font-medium text-[#141413]">
                {invoice.paymentDetails.paymentMethod}
              </span>
            </div>
            <div>
              <span className="text-[#706E6B]">Payment Ref: </span>
              <span className="font-mono text-[10px] text-[#141413]">
                {invoice.paymentDetails.transactionReference}
              </span>
            </div>
          </div>
        </div>

        {/* Itemized Garments Table */}
        <div className="py-6 border-b border-[#E8E5DF]">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b-2 border-[#141413] text-[#141413] uppercase tracking-wider text-[10px]">
                <th className="py-2 px-1 font-semibold w-8 text-center">#</th>
                <th className="py-2 px-2 font-semibold">Description of Garment</th>
                <th className="py-2 px-2 font-semibold text-center w-16">HSN</th>
                <th className="py-2 px-2 font-semibold text-center w-12">Size</th>
                <th className="py-2 px-2 font-semibold text-right w-12">Qty</th>
                <th className="py-2 px-2 font-semibold text-right w-20">Rate (₹)</th>
                <th className="py-2 px-2 font-semibold text-right w-20">Taxable (₹)</th>
                {invoice.isIntraState ? (
                  <>
                    <th className="py-2 px-2 font-semibold text-right w-16">CGST</th>
                    <th className="py-2 px-2 font-semibold text-right w-16">SGST</th>
                  </>
                ) : (
                  <th className="py-2 px-2 font-semibold text-right w-20">IGST</th>
                )}
                <th className="py-2 px-2 font-semibold text-right w-24">Total (₹)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8E5DF]">
              {invoice.items.map((it) => (
                <tr key={it.serialNo} className="leading-relaxed">
                  <td className="py-2.5 px-1 text-center font-mono text-[#706E6B]">
                    {it.serialNo}
                  </td>
                  <td className="py-2.5 px-2">
                    <p className="font-semibold text-[#141413]">{it.description}</p>
                    <p className="font-mono text-[10px] text-[#706E6B]">SKU: {it.sku}</p>
                  </td>
                  <td className="py-2.5 px-2 text-center font-mono text-[#706E6B]">
                    {it.hsnCode}
                  </td>
                  <td className="py-2.5 px-2 text-center font-mono text-[#141413]">
                    {it.size}
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono text-[#141413]">
                    {it.quantity}
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono text-[#141413]">
                    {it.unitPrice.toLocaleString('en-IN')}
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono text-[#141413]">
                    {it.taxableValue.toLocaleString('en-IN')}
                  </td>
                  {invoice.isIntraState ? (
                    <>
                      <td className="py-2.5 px-2 text-right font-mono text-[#706E6B]">
                        {it.cgstAmount ? `₹${it.cgstAmount}` : '—'}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono text-[#706E6B]">
                        {it.sgstAmount ? `₹${it.sgstAmount}` : '—'}
                      </td>
                    </>
                  ) : (
                    <td className="py-2.5 px-2 text-right font-mono text-[#706E6B]">
                      {it.igstAmount ? `₹${it.igstAmount}` : '—'}
                    </td>
                  )}
                  <td className="py-2.5 px-2 text-right font-mono font-semibold text-[#141413]">
                    {it.totalAmount.toLocaleString('en-IN')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Valuation Totals & Amount in Words */}
        <div className="grid grid-cols-2 gap-6 py-6 border-b border-[#E8E5DF] text-xs">
          <div>
            <span className="text-[10px] uppercase tracking-wider font-semibold text-[#706E6B] block mb-1">
              Invoice Total in Words:
            </span>
            <p className="font-medium text-[#141413] italic leading-relaxed">
              {invoice.grandTotalInWords}
            </p>

            <div className="mt-4 p-3 bg-[#F4F1EA]/50 border border-[#E8E5DF] text-[10px] text-[#706E6B] space-y-1">
              <p className="font-semibold text-[#141413]">Statutory Declaration:</p>
              <p>
                We declare that this invoice shows the actual price of the goods described and that all particulars are true and correct. Goods once sold are eligible for 7-day luxury return/exchange in accordance with Elavin Fashion Hub return policy.
              </p>
            </div>
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex justify-between text-[#706E6B]">
              <span>Taxable Value (Excl. GST):</span>
              <span className="font-mono text-[#141413]">
                ₹{invoice.subtotal.toLocaleString('en-IN')}
              </span>
            </div>

            <div className="flex justify-between text-[#706E6B]">
              <span>
                Included Tax ({invoice.isIntraState ? 'CGST + SGST' : 'IGST'}):
              </span>
              <span className="font-mono text-[#141413]">
                ₹{invoice.totalTax.toLocaleString('en-IN')}
              </span>
            </div>

            {invoice.discountAmount && invoice.discountAmount > 0 && (
              <div className="flex justify-between text-emerald-800">
                <span>
                  Coupon Discount{invoice.couponCode ? ` (${invoice.couponCode})` : ''}:
                </span>
                <span className="font-mono font-medium">
                  -₹{invoice.discountAmount.toLocaleString('en-IN')}
                </span>
              </div>
            )}

            <div className="flex justify-between text-[#706E6B]">
              <span>Shipping &amp; Archival Packaging:</span>
              <span className="font-mono text-emerald-800 font-medium">
                {invoice.shippingFee === 0 ? 'COMPLIMENTARY' : `₹${invoice.shippingFee}`}
              </span>
            </div>

            <div className="pt-2 border-t-2 border-[#141413] flex justify-between items-baseline">
              <span className="font-bold text-sm text-[#141413] uppercase tracking-wider">
                Total Invoice Value (Incl. GST):
              </span>
              <span className="font-mono text-lg font-bold text-[#141413]">
                ₹{invoice.grandTotal.toLocaleString('en-IN')}
              </span>
            </div>
          </div>
        </div>

        {/* Signatory Footer */}
        <div className="flex items-end justify-between pt-8 text-xs">
          <div className="text-[10px] text-[#706E6B] space-y-0.5">
            <p>This is a computer-generated tax invoice generated through the Elavin Fashion Hub Portal.</p>
            <p>Signature is authenticated digitally under Section 65B of Indian Evidence Act.</p>
          </div>

          <div className="text-right space-y-8">
            <p className="text-[10px] uppercase tracking-wider font-semibold text-[#706E6B]">
              For {invoice.seller.legalName}
            </p>
            <div>
              <div className="w-48 border-b border-[#141413] ml-auto mb-1" />
              <p className="text-[10px] text-[#706E6B] uppercase tracking-wider">
                Authorized Signatory
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
