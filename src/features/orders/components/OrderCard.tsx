'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ChevronRight, Truck, Package } from 'lucide-react';
import type { CustomerOrder } from '../types';
import { OrderStatusBadge } from './OrderStatusBadge';

interface OrderCardProps {
  order: CustomerOrder;
}

function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatDate(dateStr: string): string {
  try {
    const d = new Date(dateStr);
    return new Intl.DateTimeFormat('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(d);
  } catch {
    return dateStr;
  }
}

export function OrderCard({ order }: OrderCardProps) {
  const firstItem = order.items[0];
  const remainingCount = order.items.length - 1;

  return (
    <div className="border border-[#E8E5DF] bg-white transition hover:border-[#141413]/40">
      {/* Order Header bar */}
      <div className="border-b border-[#E8E5DF] bg-[#FBFBF9] px-4 py-3 sm:px-6 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <div>
            <span className="text-[10px] uppercase tracking-wider text-[#9E8975] block">Order Placed</span>
            <span className="font-medium text-[#141413]">{formatDate(order.createdAt)}</span>
          </div>
          <div>
            <span className="text-[10px] uppercase tracking-wider text-[#9E8975] block">Order Reference</span>
            <code className="font-mono text-[11px] text-[#141413] font-medium">
              #{order.id.slice(0, 8).toUpperCase()}
            </code>
          </div>
          <div>
            <span className="text-[10px] uppercase tracking-wider text-[#9E8975] block">Total</span>
            <span className="font-sans text-sm font-semibold tabular-nums text-[#141413]">
              {formatINR(order.estimatedTotal)}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <OrderStatusBadge status={order.paymentStatus} type="payment" />
          <OrderStatusBadge status={order.orderStatus} type="order" />
        </div>
      </div>

      {/* Order Body */}
      <div className="p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        {/* Item preview */}
        <div className="flex items-start gap-4 flex-1 min-w-0">
          {firstItem && (
            <div className="relative h-20 w-16 shrink-0 bg-[#F4F1EA] overflow-hidden border border-[#E8E5DF]">
              <Image
                src={firstItem.image}
                alt={firstItem.name}
                fill
                className="object-cover object-top"
                sizes="64px"
              />
            </div>
          )}

          <div className="flex-1 min-w-0 space-y-1">
            {firstItem && (
              <>
                <p className="text-sm font-medium text-[#141413] truncate">
                  {firstItem.name}
                </p>
                <p className="text-xs text-[#706E6B]">
                  Size: <span className="text-[#141413]">{firstItem.selectedSize}</span> · Color: {firstItem.selectedColor} · Qty: {firstItem.quantity}
                </p>
              </>
            )}

            {remainingCount > 0 && (
              <p className="text-xs text-[#9E8975] font-light">
                + {remainingCount} other garment{remainingCount > 1 ? 's' : ''} in package
              </p>
            )}

            {order.trackingNumber && (
              <div className="flex items-center gap-1.5 text-xs text-[#047857] pt-1">
                <Truck className="h-3.5 w-3.5 shrink-0" />
                <span>
                  Dispatched via {order.courierName || 'Courier'} (AWB: {order.trackingNumber})
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Action Link */}
        <div className="shrink-0 flex items-center justify-end sm:justify-start">
          <Link
            href={`/account/orders/${order.id}`}
            className="inline-flex items-center gap-1.5 px-4 py-2 border border-[#141413] text-xs font-medium text-[#141413] hover:bg-[#141413] hover:text-white transition-colors"
          >
            <span>View Order & Tracking</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}
