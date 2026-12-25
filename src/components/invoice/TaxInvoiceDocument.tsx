'use client';

// ==============================================================================
// ELAVIN FASHION HUB — Canonical Statutory Tax Invoice Document Component
// Clean, print-ready A4 layout inspired by Indian enterprise ecommerce standards.
// Strictly excludes PAN/CIN on customer-facing invoice while retaining GSTIN.
// ==============================================================================

import React from 'react';
import type { CanonicalTaxInvoiceSnapshot } from '@/features/invoices';

interface TaxInvoiceDocumentProps {
  invoice: CanonicalTaxInvoiceSnapshot;
  isDraftPreview?: boolean;
}

function formatINR(amount: number): string {
  return `₹${(Number.isFinite(amount) ? amount : 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function TaxInvoiceDocument({ invoice, isDraftPreview = false }: TaxInvoiceDocumentProps) {
  const { seller, billingAddress, shippingAddress, items, summary, paymentDetails } = invoice;
  const exceedsSinglePageLimit = items.length > 10;

  return (
    <div className="space-y-3">
      {exceedsSinglePageLimit && (
        <div className="print:hidden max-w-[210mm] mx-auto px-3 py-2 bg-amber-50 border border-amber-300 text-amber-900 text-xs">
          <strong>Single-Page A4 Warning:</strong> This invoice contains{' '}
          <strong>{items.length}</strong> line items and may spill onto a second page at readable print size. Please inspect Print Preview carefully before printing.
        </div>
      )}

      <article
        aria-label={`Tax Invoice ${invoice.invoiceNumber}`}
        className="invoice-a4-sheet bg-white border border-[#D8D5CF] max-w-[210mm] mx-auto p-5 sm:p-6 shadow-sm print:shadow-none print:border-none print:p-0 print:max-w-[194mm] text-[#141413] font-sans text-[11px] leading-snug"
      >
      {/* Draft Watermark Banner (Screen & Draft Print only) */}
      {isDraftPreview && (
        <div className="mb-4 px-3 py-2 bg-amber-50 border border-amber-300 text-amber-900 text-xs flex items-center justify-between">
          <span className="font-semibold uppercase tracking-wider">
            Draft Preview — Not Yet Issued
          </span>
          <span>Click &ldquo;Generate Tax Invoice&rdquo; to assign an official invoice number.</span>
        </div>
      )}

      {/* 1. Invoice Header (Two-Column) */}
      <header className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 pb-3 border-b-2 border-[#141413] invoice-avoid-break">
        <div className="space-y-1.5 max-w-md">
          {seller.logoUrl ? (
            <div className="mb-1">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={seller.logoUrl}
                alt={seller.tradeName}
                className="h-9 w-auto object-contain"
              />
            </div>
          ) : (
            <h1 className="font-serif text-2xl tracking-[0.14em] uppercase font-semibold text-[#141413]">
              {seller.tradeName}
            </h1>
          )}

          <p className="text-xs font-semibold text-[#141413]">{seller.legalName}</p>
          <p className="text-xs text-[#4A4946] leading-relaxed">
            {seller.address}
            {[seller.city, seller.state, seller.pincode].filter(Boolean).length > 0
              ? `, ${[seller.city, seller.state, seller.pincode].filter(Boolean).join(', ')}`
              : ''}
          </p>
          <p className="text-xs font-mono text-[#141413]">
            <span className="font-semibold">GSTIN:</span> {seller.gstin}
          </p>
          <p className="text-[11px] text-[#4A4946]">
            <span className="font-semibold">State:</span> {seller.state} ({seller.stateCode})
          </p>
          {(seller.email || seller.phone) && (
            <p className="text-[11px] text-[#5C5A56]">
              {[seller.email, seller.phone].filter(Boolean).join('  •  ')}
            </p>
          )}
        </div>

        <div className="sm:text-right space-y-1 shrink-0">
          <div className="inline-flex flex-col sm:items-end">
            <span className="inline-block px-2.5 py-1 bg-[#141413] text-white text-[11px] uppercase tracking-[0.16em] font-bold">
              {invoice.documentTitle}
            </span>
            <span className="text-[10px] text-[#5C5A56] mt-1">{invoice.copyLabel}</span>
          </div>

          <div className="pt-2 space-y-0.5 text-xs">
            <p>
              <span className="text-[#5C5A56]">Invoice Number: </span>
              <span className="font-mono font-bold text-[#141413]">{invoice.invoiceNumber}</span>
            </p>
            <p>
              <span className="text-[#5C5A56]">Invoice Date: </span>
              <span className="font-medium text-[#141413]">{invoice.invoiceDate}</span>
            </p>
            <p>
              <span className="text-[#5C5A56]">Order ID: </span>
              <span className="font-mono font-semibold text-[#141413]">{invoice.orderNumber}</span>
            </p>
            <p>
              <span className="text-[#5C5A56]">Order Date: </span>
              <span className="text-[#141413]">{invoice.orderDate}</span>
            </p>
            <p>
              <span className="text-[#5C5A56]">Financial Year: </span>
              <span className="font-mono text-[#141413]">{invoice.financialYear}</span>
            </p>
            {invoice.customerGstCategory && (
              <p>
                <span className="text-[#5C5A56]">Supply Category: </span>
                <span className="font-mono font-semibold text-[#141413]">{invoice.customerGstCategory}</span>
              </p>
            )}
          </div>
        </div>
      </header>

      {/* 2. Supply & Payment Reference Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 py-2.5 px-3 my-2.5 bg-[#F9F8F6] border border-[#E5E2DC] text-[11px] invoice-avoid-break">
        <div>
          <span className="text-[10px] uppercase tracking-wider text-[#5C5A56] block">
            Place of Supply
          </span>
          <span className="font-semibold text-[#141413]">
            {invoice.placeOfSupply} ({invoice.placeOfSupplyStateCode})
          </span>
        </div>
        <div>
          <span className="text-[10px] uppercase tracking-wider text-[#5C5A56] block">
            Reverse Charge
          </span>
          <span className="font-medium text-[#141413]">{invoice.reverseCharge}</span>
        </div>
        <div>
          <span className="text-[10px] uppercase tracking-wider text-[#5C5A56] block">
            Payment Mode
          </span>
          <span className="font-medium text-[#141413]">{paymentDetails.paymentMode}</span>
        </div>
        <div>
          <span className="text-[10px] uppercase tracking-wider text-[#5C5A56] block">
            Transaction Reference
          </span>
          <span className="font-mono text-[11px] text-[#141413] break-all">
            {paymentDetails.transactionReference}
          </span>
        </div>
      </section>

      {/* 3. Billing & Shipping Addresses */}
      <section className="grid grid-cols-1 sm:grid-cols-2 gap-4 py-2.5 border-b border-[#E5E2DC] text-[11px] leading-snug invoice-avoid-break">
        <div>
          <h2 className="text-[10px] uppercase tracking-[0.14em] font-semibold text-[#5C5A56] mb-1.5">
            Billing Address
          </h2>
          <p className="font-semibold text-[#141413] text-sm">{billingAddress.name}</p>
          <p className="text-[#3F3E3B]">{billingAddress.addressLine1}</p>
          {billingAddress.addressLine2 && (
            <p className="text-[#3F3E3B]">{billingAddress.addressLine2}</p>
          )}
          <p className="text-[#3F3E3B]">
            {billingAddress.city}, {billingAddress.state} —{' '}
            <span className="font-mono">{billingAddress.pincode}</span>
          </p>
          <p className="text-[#3F3E3B]">{billingAddress.country}</p>
          {billingAddress.phone && (
            <p className="text-[#5C5A56] mt-1">Phone: {billingAddress.phone}</p>
          )}
          {billingAddress.gstin && (
            <p className="font-mono text-[11px] text-[#141413] mt-1">
              Recipient GSTIN/UIN: {billingAddress.gstin}
            </p>
          )}
        </div>

        <div>
          <h2 className="text-[10px] uppercase tracking-[0.14em] font-semibold text-[#5C5A56] mb-1.5">
            Shipping Address
          </h2>
          <p className="font-semibold text-[#141413] text-sm">{shippingAddress.name}</p>
          <p className="text-[#3F3E3B]">{shippingAddress.addressLine1}</p>
          {shippingAddress.addressLine2 && (
            <p className="text-[#3F3E3B]">{shippingAddress.addressLine2}</p>
          )}
          <p className="text-[#3F3E3B]">
            {shippingAddress.city}, {shippingAddress.state} —{' '}
            <span className="font-mono">{shippingAddress.pincode}</span>
          </p>
          <p className="text-[#3F3E3B]">{shippingAddress.country}</p>
          {shippingAddress.phone && (
            <p className="text-[#5C5A56] mt-1">Phone: {shippingAddress.phone}</p>
          )}
        </div>
      </section>

      {/* 4. Itemized Product & GST Breakdown Table */}
      <section className="py-2.5 border-b border-[#E5E2DC] overflow-x-auto">
        <table className="w-full text-left text-[10.5px] border-collapse invoice-print-table">
          <thead>
            <tr className="bg-[#141413] text-white uppercase tracking-wider text-[10px]">
              <th className="py-2.5 px-2 font-semibold text-center w-8">Sl.</th>
              <th className="py-2.5 px-2 font-semibold min-w-[180px]">
                Product Description
              </th>
              <th className="py-2.5 px-2 font-semibold text-center">HSN</th>
              <th className="py-2.5 px-2 font-semibold text-right">Qty</th>
              <th className="py-2.5 px-2 font-semibold text-right">Unit Price</th>
              <th className="py-2.5 px-2 font-semibold text-right">Discount</th>
              <th className="py-2.5 px-2 font-semibold text-right">Taxable</th>
              <th className="py-2.5 px-2 font-semibold text-right">Tax Rate</th>
              {invoice.isIntraState ? (
                <>
                  <th className="py-2.5 px-2 font-semibold text-right">CGST</th>
                  <th className="py-2.5 px-2 font-semibold text-right">SGST</th>
                </>
              ) : (
                <th className="py-2.5 px-2 font-semibold text-right">IGST</th>
              )}
              <th className="py-2.5 px-2 font-semibold text-right">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E2DC]">
            {items.map((it) => {
              // Ensure Unit Price visually reconciles with Discount & Line Total:
              // If stored unitPrice is already net of discount (Qty * unitPrice ≈ totalAmount),
              // compute grossUnitPrice = (totalAmount + discount) / qty without altering totals.
              const isNetUnitPrice =
                it.discount > 0 &&
                it.quantity > 0 &&
                Math.abs(it.unitPrice * it.quantity - it.totalAmount) < 0.05;
              const displayUnitPrice = isNetUnitPrice
                ? Number(((it.totalAmount + it.discount) / it.quantity).toFixed(2))
                : it.unitPrice;
              return (
              <tr key={it.serialNo} className="align-top">
                <td className="py-2.5 px-2 text-center font-mono text-[#5C5A56]">
                  {it.serialNo}
                </td>
                <td className="py-2.5 px-2">
                  <p className="font-semibold text-[#141413] leading-snug">{it.description}</p>
                  <p className="text-[11px] text-[#5C5A56] mt-0.5">
                    SKU: <span className="font-mono">{it.sku}</span> • Size: {it.size} • Color:{' '}
                    {it.color}
                  </p>
                </td>
                <td className="py-2.5 px-2 text-center font-mono text-[#3F3E3B]">
                  {it.hsnCode}
                </td>
                <td className="py-2.5 px-2 text-right font-mono tabular-nums whitespace-nowrap">
                  {it.quantity} {it.uqc || 'PCS'}
                </td>
                <td className="py-2.5 px-2 text-right font-mono tabular-nums whitespace-nowrap">
                  {formatINR(displayUnitPrice)}
                </td>
                <td className="py-2.5 px-2 text-right font-mono tabular-nums text-[#5C5A56] whitespace-nowrap">
                  {it.discount > 0 ? `-${formatINR(it.discount)}` : '₹0.00'}
                </td>
                <td className="py-2.5 px-2 text-right font-mono tabular-nums whitespace-nowrap">
                  {formatINR(it.taxableValue)}
                </td>
                <td className="py-2.5 px-2 text-right font-mono tabular-nums text-[#3F3E3B]">
                  {Math.round(it.gstRate * 100)}%
                </td>
                {invoice.isIntraState ? (
                  <>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums text-[#3F3E3B] whitespace-nowrap">
                      {formatINR(it.cgstAmount ?? 0)}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums text-[#3F3E3B] whitespace-nowrap">
                      {formatINR(it.sgstAmount ?? 0)}
                    </td>
                  </>
                ) : (
                  <td className="py-2.5 px-2 text-right font-mono tabular-nums text-[#3F3E3B] whitespace-nowrap">
                    {formatINR(it.igstAmount ?? 0)}
                  </td>
                )}
                <td className="py-2.5 px-2 text-right font-mono tabular-nums font-semibold text-[#141413] whitespace-nowrap">
                  {formatINR(it.totalAmount)}
                </td>
              </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      {/* 5. GST Summary, Order Financial Summary & Payment Ledger */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-5 py-3 border-b border-[#E5E2DC] text-[11px] invoice-avoid-break">
        <div className="space-y-4">
          <div>
            <span className="text-[10px] uppercase tracking-wider font-semibold text-[#5C5A56] block mb-1">
              Invoice Total in Words
            </span>
            <p className="font-semibold text-[#141413] leading-relaxed">
              {invoice.grandTotalInWords}
            </p>
          </div>

          <div className="p-3.5 bg-[#F9F8F6] border border-[#E5E2DC] space-y-1">
            <span className="text-[10px] uppercase tracking-wider font-semibold text-[#5C5A56] block">
              Payment Details
            </span>
            <p>
              <span className="text-[#5C5A56]">Gateway: </span>
              <span className="font-medium text-[#141413]">{paymentDetails.paymentGateway}</span>
            </p>
            <p>
              <span className="text-[#5C5A56]">Status: </span>
              <span className="font-semibold text-[#141413]">{paymentDetails.paymentStatus}</span>
            </p>
            <p className="break-all">
              <span className="text-[#5C5A56]">Reference ID: </span>
              <span className="font-mono text-[11px] text-[#141413]">
                {paymentDetails.transactionReference}
              </span>
            </p>
            {paymentDetails.paymentDateTime && (
              <p>
                <span className="text-[#5C5A56]">Payment Date/Time: </span>
                <span className="text-[#141413]">{paymentDetails.paymentDateTime}</span>
              </p>
            )}
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex justify-between text-[#4A4946]">
            <span>Product Subtotal (Incl. GST)</span>
            <span className="font-mono tabular-nums text-[#141413]">
              {formatINR(summary.productSubtotal)}
            </span>
          </div>

          {summary.productDiscounts > 0 && (
            <div className="flex justify-between text-emerald-800">
              <span>Product Discounts</span>
              <span className="font-mono tabular-nums">-{formatINR(summary.productDiscounts)}</span>
            </div>
          )}

          {summary.couponDiscount > 0 && (
            <div className="flex justify-between text-emerald-800">
              <span>
                Coupon Discount{summary.couponCode ? ` (${summary.couponCode})` : ''}
              </span>
              <span className="font-mono tabular-nums">-{formatINR(summary.couponDiscount)}</span>
            </div>
          )}

          <div className="flex justify-between text-[#4A4946]">
            <span>Shipping Charge</span>
            <span className="font-mono tabular-nums text-[#141413]">
              {summary.shippingCharge === 0 ? 'FREE' : formatINR(summary.shippingCharge)}
            </span>
          </div>

          <div className="pt-2 border-t border-[#E5E2DC] space-y-1.5">
            <div className="flex justify-between text-[#4A4946]">
              <span>Taxable Value (Excl. GST)</span>
              <span className="font-mono tabular-nums text-[#141413]">
                {formatINR(summary.taxableSubtotal)}
              </span>
            </div>

            {invoice.isIntraState ? (
              <>
                <div className="flex justify-between text-[#4A4946]">
                  <span>CGST</span>
                  <span className="font-mono tabular-nums text-[#141413]">
                    {formatINR(summary.cgstTotal)}
                  </span>
                </div>
                <div className="flex justify-between text-[#4A4946]">
                  <span>SGST</span>
                  <span className="font-mono tabular-nums text-[#141413]">
                    {formatINR(summary.sgstTotal)}
                  </span>
                </div>
                <div className="flex justify-between text-[#4A4946] font-medium">
                  <span>Total GST</span>
                  <span className="font-mono tabular-nums text-[#141413]">
                    {formatINR(summary.totalTax)}
                  </span>
                </div>
              </>
            ) : (
              <div className="flex justify-between text-[#4A4946] font-medium">
                <span>IGST</span>
                <span className="font-mono tabular-nums text-[#141413]">
                  {formatINR(summary.igstTotal)}
                </span>
              </div>
            )}
          </div>

          <div className="pt-2.5 border-t-2 border-[#141413] flex justify-between items-baseline">
            <span className="font-bold text-sm uppercase tracking-wider text-[#141413]">
              Final Invoice Total
            </span>
            <span className="font-mono tabular-nums text-lg font-bold text-[#141413]">
              {formatINR(summary.finalInvoiceTotal)}
            </span>
          </div>

          <div className="flex justify-between text-[#4A4946]">
            <span>Amount Paid</span>
            <span className="font-mono tabular-nums font-medium text-[#141413]">
              {formatINR(summary.amountPaid)}
            </span>
          </div>

          <div
            className={`flex justify-between ${
              summary.outstandingAmount > 0
                ? 'text-amber-800 font-semibold'
                : 'text-[#4A4946]'
            }`}
          >
            <span>Balance Due</span>
            <span className="font-mono tabular-nums">
              {formatINR(Math.max(0, summary.outstandingAmount))}
            </span>
          </div>
        </div>
      </section>

      {/* 6. Declaration & Company Authorization Footer */}
      <footer className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pt-3 text-[11px] invoice-avoid-break">
        <div className="text-[11px] text-[#5C5A56] space-y-1 max-w-md">
          <p className="font-semibold text-[#141413]">Declaration:</p>
          <p>
            We declare that this invoice shows the actual price of the goods described and that all
            particulars are true and correct.
          </p>
          <p className="text-[10px]">
            This is a computer-generated Tax Invoice and does not require a physical signature.
          </p>
        </div>

        <div className="sm:text-right space-y-3 shrink-0">
          <p className="text-[11px] uppercase tracking-wider font-semibold text-[#141413]">
            For {seller.legalName}
          </p>
          {seller.signatureImageUrl && (
            <div className="flex sm:justify-end">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={seller.signatureImageUrl}
                alt="Authorized Signatory"
                className="h-10 w-auto object-contain"
              />
            </div>
          )}
          {seller.authorizedSignatoryName && (
            <p className="text-[10px] text-[#5C5A56] uppercase tracking-wider">
              {seller.authorizedSignatoryName}
            </p>
          )}
        </div>
      </footer>
      </article>
    </div>
  );
}
