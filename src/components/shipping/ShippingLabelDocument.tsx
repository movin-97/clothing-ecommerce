'use client';

// ==============================================================================
// Standalone 4x6" (100x150mm) Direct Thermal Shipping Label
// Pure black-on-white courier layout — zero Admin/website header or brand logo.
// Large 39mm high-contrast SVG QR code encodes opaque secure tracking token.
// ==============================================================================

import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';

export interface ShippingLabelSender {
  brandName: string;
  logoUrl?: string;
  senderName: string;
  address: string;
  phone: string;
}

export interface ShippingLabelRecipient {
  name: string;
  addressLine1: string;
  addressLine2?: string;
  landmark?: string;
  city: string;
  district?: string;
  state: string;
  pincode: string;
  phone: string;
}

export interface ShippingLabelItem {
  name: string;
  quantity: number;
  size?: string;
  color?: string;
}

export interface ShippingLabelData {
  sender: ShippingLabelSender;
  recipient: ShippingLabelRecipient;
  orderNumber: string;
  orderDate: string;
  shipmentReference?: string;
  courierName?: string;
  packageIndex: number;
  packageTotal: number;
  totalWeightGrams?: number;
  isCod: boolean;
  codAmount: number;
  items: ShippingLabelItem[];
  trackingUrl: string;
}

interface ShippingLabelDocumentProps {
  data: ShippingLabelData;
}

function formatINR(amount: number): string {
  return `₹${(Number.isFinite(amount) ? amount : 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function ShippingLabelDocument({ data }: ShippingLabelDocumentProps) {
  const [qrSvg, setQrSvg] = useState<string>('');

  useEffect(() => {
    let active = true;
    QRCode.toString(data.trackingUrl, {
      type: 'svg',
      margin: 1,
      color: {
        dark: '#000000',
        light: '#FFFFFF',
      },
      errorCorrectionLevel: 'M',
    })
      .then((svg) => {
        if (active) setQrSvg(svg);
      })
      .catch(() => {
        if (active) setQrSvg('');
      });
    return () => {
      active = false;
    };
  }, [data.trackingUrl]);

  const visibleItems = data.items.slice(0, 4);
  const extraCount = Math.max(0, data.items.length - visibleItems.length);

  return (
    <article
      aria-label={`Shipping Label for ${data.orderNumber}`}
      className="shipping-label-sheet mx-auto bg-white text-black border border-black p-[3mm] shadow-sm font-sans flex flex-col justify-between gap-[1.5mm] overflow-hidden box-border"
    >
      {/* 1. Top Delivery Type Strip (No logo / No website header) */}
      <div className="flex items-center justify-between gap-2 pb-[2mm] border-b-2 border-black">
        <div className="min-w-0">
          <p className="text-[16px] font-black uppercase tracking-[0.14em] leading-none">
            {data.isCod ? 'COD' : 'PREPAID'}
          </p>
          {data.courierName && (
            <p className="text-[8.5px] font-bold uppercase tracking-wide mt-1 truncate">
              {data.courierName}
            </p>
          )}
        </div>

        <div className="shrink-0 text-right">
          {data.isCod ? (
            <div className="border-2 border-black px-2 py-1">
              <p className="text-[7px] font-bold uppercase leading-none">Collect Cash</p>
              <p className="text-[12px] font-black tabular-nums leading-tight mt-0.5">
                {formatINR(data.codAmount)}
              </p>
            </div>
          ) : (
            <div className="border border-black px-2 py-1 text-[8px] font-bold uppercase tracking-wider">
              PKG {data.packageIndex}/{data.packageTotal}
            </div>
          )}
        </div>
      </div>

      {/* 2. SHIP TO — Recipient */}
      <div className="py-[1.5mm] border-b-2 border-black space-y-0.5">
        <p className="text-[7.5px] font-black uppercase tracking-[0.18em]">
          SHIP TO
        </p>
        <p className="text-[12.5px] font-extrabold leading-tight break-words">
          {data.recipient.name}
        </p>
        <p className="text-[9.5px] leading-snug break-words">
          {data.recipient.addressLine1}
          {data.recipient.addressLine2 ? `, ${data.recipient.addressLine2}` : ''}
        </p>
        {data.recipient.landmark && (
          <p className="text-[8.5px] leading-snug break-words">
            Landmark: {data.recipient.landmark}
          </p>
        )}
        <p className="text-[9.5px] font-semibold leading-snug break-words">
          {[data.recipient.city, data.recipient.district, data.recipient.state]
            .filter(Boolean)
            .join(', ')}
        </p>
        <div className="flex items-baseline justify-between gap-2 pt-0.5">
          <p className="text-[14px] font-black font-mono tracking-wider leading-none">
            PIN: {data.recipient.pincode}
          </p>
          {data.recipient.phone && (
            <p className="text-[10px] font-bold font-mono leading-none">
              Ph: {data.recipient.phone}
            </p>
          )}
        </div>
      </div>

      {/* 3. Order & Shipment Metadata */}
      <div className="grid grid-cols-2 gap-x-2 gap-y-1 py-[1.5mm] border-b border-black text-[8.5px] leading-tight">
        <div>
          <span className="font-semibold uppercase block text-[7px]">Order Number</span>
          <span className="font-mono font-extrabold text-[9.5px] break-all">
            {data.orderNumber}
          </span>
        </div>
        <div>
          <span className="font-semibold uppercase block text-[7px]">Order Date</span>
          <span className="font-bold">{data.orderDate}</span>
        </div>
        <div>
          <span className="font-semibold uppercase block text-[7px]">AWB / Tracking ID</span>
          <span className="font-mono font-bold break-all">
            {data.shipmentReference || 'Pending Dispatch'}
          </span>
        </div>
        <div className="flex items-start justify-between gap-1">
          <div>
            <span className="font-semibold uppercase block text-[7px]">Package</span>
            <span className="font-bold">
              {data.packageIndex} of {data.packageTotal}
            </span>
          </div>
          {data.totalWeightGrams && data.totalWeightGrams > 0 ? (
            <div className="text-right">
              <span className="font-semibold uppercase block text-[7px]">Weight</span>
              <span className="font-mono font-bold">
                {(data.totalWeightGrams / 1000).toFixed(2)} kg
              </span>
            </div>
          ) : null}
        </div>
      </div>

      {/* 4. Package Contents */}
      <div className="py-[1.5mm] border-b border-black overflow-hidden">
        <p className="text-[7px] font-black uppercase tracking-[0.16em] mb-0.5">
          Contents — Clothing / Women&apos;s Wear
        </p>
        <ul className="space-y-0.5 text-[8px] leading-snug">
          {visibleItems.map((item, idx) => {
            const meta = [item.size ? `Sz: ${item.size}` : '', item.color ? item.color : '']
              .filter(Boolean)
              .join(' / ');
            return (
              <li key={`${item.name}-${idx}`} className="flex justify-between gap-2">
                <span className="truncate font-medium">
                  {item.name}
                  {meta ? ` (${meta})` : ''}
                </span>
                <span className="font-mono font-bold shrink-0">x{item.quantity}</span>
              </li>
            );
          })}
          {extraCount > 0 && (
            <li className="text-[7.5px] italic">+ {extraCount} more item(s)</li>
          )}
        </ul>
      </div>

      {/* 5. Bottom: Compact RETURN / SENDER + Large 39mm QR Code */}
      <div className="pt-[1mm] flex items-end justify-between gap-2">
        <div className="min-w-0 flex-1 space-y-0.5 text-[7.5px] leading-snug">
          <p className="font-black uppercase tracking-[0.14em] text-[7px]">
            RETURN / SENDER
          </p>
          <p className="font-bold break-words">{data.sender.senderName}</p>
          {data.sender.address && (
            <p className="break-words">{data.sender.address}</p>
          )}
          {data.sender.phone && (
            <p className="font-mono font-semibold">Ph: {data.sender.phone}</p>
          )}
        </div>

        <div className="shrink-0 text-center">
          <div
            className="w-[39mm] h-[39mm] border border-black p-[1mm] bg-white flex items-center justify-center [&>svg]:w-full [&>svg]:h-full"
            aria-label="QR code to track order"
            dangerouslySetInnerHTML={qrSvg ? { __html: qrSvg } : undefined}
          />
          <p className="text-[7px] font-black uppercase tracking-[0.16em] mt-1 leading-none">
            SCAN TO TRACK
          </p>
        </div>
      </div>
    </article>
  );
}
