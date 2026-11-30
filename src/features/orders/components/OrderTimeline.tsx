'use client';

import React, { useState } from 'react';
import {
  Truck,
  Package,
  Check,
  Copy,
  ExternalLink,
  MapPin,
  XCircle,
  RotateCcw,
  ChevronDown,
} from 'lucide-react';
import type { CustomerOrder, OrderStatusHistoryItem } from '../types';

interface OrderTimelineProps {
  order: CustomerOrder;
  statusHistory?: OrderStatusHistoryItem[];
  className?: string;
}

const MILESTONES = [
  { key: 'CONFIRMED', label: 'Order Placed', desc: 'Order placed & payment confirmed' },
  { key: 'PROCESSING', label: 'Processing', desc: 'Garments inspected & allocated from vault' },
  { key: 'PACKED', label: 'Packed', desc: 'Wrapped in archival tissue & sealed' },
  { key: 'SHIPPED', label: 'Shipped', desc: 'Handed to courier partner' },
  { key: 'OUT_FOR_DELIVERY', label: 'Out for Delivery', desc: 'With local courier agent for delivery' },
  { key: 'DELIVERED', label: 'Delivered', desc: 'Safely arrived at destination' },
];

function getStageIndex(status: string): number {
  switch (status) {
    case 'ORDER_PLACED':
    case 'CONFIRMED':
      return 0;
    case 'PROCESSING':
    case 'ALLOCATED':
      return 1;
    case 'PACKED':
      return 2;
    case 'SHIPPED':
      return 3;
    case 'OUT_FOR_DELIVERY':
    case 'DELIVERY_FAILED':
      return 4;
    case 'DELIVERED':
      return 5;
    default:
      return -1;
  }
}

function formatDate(dateStr?: string): string {
  if (!dateStr) return '';
  try {
    const d = new Date(dateStr);
    return new Intl.DateTimeFormat('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(d);
  } catch {
    return dateStr;
  }
}

export function OrderTimeline({
  order,
  statusHistory = [],
  className = '',
}: OrderTimelineProps) {
  const [copiedAwb, setCopiedAwb] = useState(false);
  const [isCheckpointLogOpen, setIsCheckpointLogOpen] = useState(false);

  const isCancelled = order.orderStatus === 'CANCELLED';
  const isDeliveryFailed = order.orderStatus === 'DELIVERY_FAILED';
  const isRto = ['RTO_INITIATED', 'RTO_DELIVERED'].includes(order.orderStatus);
  const isReturned = ['RETURN_INITIATED', 'RETURNED'].includes(order.orderStatus);
  const currentStageIdx = getStageIndex(order.orderStatus);

  const handleCopyAwb = () => {
    if (!order.trackingNumber) return;
    navigator.clipboard.writeText(order.trackingNumber);
    setCopiedAwb(true);
    setTimeout(() => setCopiedAwb(false), 2000);
  };

  const lastUpdatedTimestamp = statusHistory[0]?.createdAt || order.updatedAt || order.createdAt;

  return (
    <div className={`border border-[#E8E5DF] bg-white p-5 sm:p-7 space-y-6 ${className}`}>
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-[#E8E5DF] pb-4">
        <div>
          <span className="text-[10px] uppercase tracking-[0.18em] text-[#9E8975] font-medium">
            Fulfillment Journey
          </span>
          <h3 className="font-serif text-xl text-[#141413] mt-0.5">
            {isCancelled
              ? 'Order Cancelled'
              : isDeliveryFailed
                ? 'Delivery Attempt Failed'
                : isRto
                  ? order.orderStatus === 'RTO_DELIVERED'
                    ? 'Returned to Origin (RTO Delivered)'
                    : 'Return to Origin (RTO Initiated)'
                  : isReturned
                    ? 'Return / Exchange In Progress'
                    : order.orderStatus === 'DELIVERED'
                      ? 'Successfully Delivered'
                      : 'Live Dispatch Progress'}
          </h3>
        </div>

        {order.estimatedDeliveryAt && !isCancelled && order.orderStatus !== 'DELIVERED' && (
          <div className="text-left sm:text-right">
            <span className="text-[10px] text-[#706E6B] block">Estimated Delivery</span>
            <span className="font-medium text-sm text-[#141413]">
              {formatDate(order.estimatedDeliveryAt)}
            </span>
          </div>
        )}
      </div>

      {/* Status Header Card (Current Status, Stage X of 6, Last Updated, & Payment Status) */}
      {!isCancelled && (
        <div className="p-4 bg-[#FBFBF9] border border-[#E8E5DF] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 bg-[#141413] text-white text-xs font-medium tracking-wide">
                <Package className="h-3.5 w-3.5" />
                {currentStageIdx >= 0
                  ? `Stage ${currentStageIdx + 1} of 6: ${MILESTONES[currentStageIdx].label}`
                  : 'Fulfillment Pending'}
              </span>
              <span
                className={`inline-flex items-center px-2 py-0.5 text-xs font-medium border ${
                  order.paymentStatus === 'PAID'
                    ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]'
                    : order.paymentStatus === 'AUTHORIZED'
                    ? 'border-[#FEF08A] bg-[#FEFCE8] text-[#854D0E]'
                    : 'border-[#E8E5DF] bg-[#F4F1EA] text-[#706E6B]'
                }`}
              >
                Payment: {order.paymentStatus === 'PAID' ? 'Paid' : order.paymentStatus}
              </span>
            </div>
            <p className="text-xs text-[#706E6B]">
              {currentStageIdx >= 0
                ? MILESTONES[currentStageIdx].desc
                : 'Awaiting payment verification before warehouse allocation.'}
            </p>
          </div>

          <div className="text-left sm:text-right text-[11px] text-[#706E6B] shrink-0">
            <span className="block text-[10px] text-[#9E8975] uppercase tracking-wider">Last Status Update</span>
            <span className="font-medium text-[#141413]">
              {formatDate(lastUpdatedTimestamp)}
            </span>
          </div>
        </div>
      )}

      {/* Courier AWB & Dispatch Badge Bar */}
      {order.trackingNumber && !isCancelled && (
        <div className="p-4 bg-[#F4F1EA] border border-[#E8E5DF] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 bg-white border border-[#E8E5DF] flex items-center justify-center shrink-0">
              <Truck className="h-4 w-4 text-[#141413]" />
            </div>
            <div>
              <p className="text-xs font-medium text-[#141413]">
                Courier: <span className="font-medium">{order.courierName || 'Elavin Express'}</span>
              </p>
              <div className="flex items-center gap-2 mt-0.5">
                <span className="text-[11px] text-[#706E6B]">AWB:</span>
                <code className="text-[11px] font-mono font-medium text-[#141413]">
                  {order.trackingNumber}
                </code>
                <button
                  type="button"
                  onClick={handleCopyAwb}
                  className="p-1 hover:bg-white rounded transition text-[#706E6B] hover:text-[#141413]"
                  title="Copy tracking number"
                >
                  {copiedAwb ? <Check className="h-3 w-3 text-[#047857]" /> : <Copy className="h-3 w-3" />}
                </button>
              </div>
            </div>
          </div>

          {order.trackingUrl && (
            <a
              href={order.trackingUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 border border-[#141413] bg-white text-xs text-[#141413] hover:bg-[#141413] hover:text-white transition-colors"
            >
              Track on Courier Portal
              <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>
      )}

      {/* Cancelled Banner */}
      {isCancelled && (
        <div className="p-4 bg-[#FEF2F2] border border-[#FECACA] flex items-start gap-3">
          <XCircle className="h-5 w-5 text-[#B91C1C] shrink-0 mt-0.5" />
          <div className="text-xs space-y-1">
            <p className="font-medium text-[#B91C1C]">This order was cancelled</p>
            {order.cancellationReason && (
              <p className="text-[#7F1D1D] leading-relaxed">
                Reason: {order.cancellationReason}
              </p>
            )}
            {order.cancellationRequestedAt && (
              <p className="text-[10px] text-[#991B1B]">
                Recorded: {formatDate(order.cancellationRequestedAt)}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Delivery Failed / RTO Banner */}
      {isDeliveryFailed && (
        <div className="p-4 bg-[#FFFBEB] border border-[#FDE68A] flex items-start gap-3">
          <MapPin className="h-5 w-5 text-[#B45309] shrink-0 mt-0.5" />
          <div className="text-xs space-y-1">
            <p className="font-medium text-[#92400E]">Courier Delivery Attempt Failed</p>
            <p className="text-[#78350F] leading-relaxed">
              Our courier partner attempted delivery. Another attempt will be scheduled shortly, or contact our concierge desk if you need address assistance.
            </p>
          </div>
        </div>
      )}

      {isRto && (
        <div className="p-4 bg-[#FEF2F2] border border-[#FECACA] flex items-start gap-3">
          <RotateCcw className="h-5 w-5 text-[#B91C1C] shrink-0 mt-0.5" />
          <div className="text-xs space-y-1">
            <p className="font-medium text-[#B91C1C]">
              {order.orderStatus === 'RTO_DELIVERED'
                ? 'Shipment Returned to Elavin Warehouse (RTO)'
                : 'Return to Origin (RTO) In Transit'}
            </p>
            <p className="text-[#7F1D1D] leading-relaxed">
              This shipment could not be delivered and is returning to our Mumbai fulfillment hub. Any eligible prepaid refund will be processed once received.
            </p>
          </div>
        </div>
      )}

      {/* Returned Banner */}
      {isReturned && (
        <div className="p-4 bg-[#FAF5FF] border border-[#E9D5FF] flex items-start gap-3">
          <RotateCcw className="h-5 w-5 text-[#6B21A8] shrink-0 mt-0.5" />
          <div className="text-xs space-y-1">
            <p className="font-medium text-[#6B21A8]">Return / Exchange in Progress</p>
            <p className="text-[#581C87] leading-relaxed">
              Our concierge team and quality desk are managing reverse shipment & resolution.
            </p>
          </div>
        </div>
      )}

      {/* Standard 6-Stage Visual Stepper (Omitted when Cancelled) */}
      {!isCancelled && (
        <div className="pt-2">
          {/* Desktop 6-Stage Visual Stepper */}
          <div className="hidden sm:block relative pt-2 pb-4">
            {/* Connecting Progress Line Track */}
            <div className="absolute top-6.5 left-[8.33%] right-[8.33%] h-0.5 bg-[#E8E5DF] -z-0">
              <div
                className="h-full bg-[#141413] transition-all duration-700 ease-out"
                style={{
                  width: `${
                    currentStageIdx <= 0
                      ? 0
                      : Math.min(100, (currentStageIdx / (MILESTONES.length - 1)) * 100)
                  }%`,
                }}
              />
            </div>

            <div className="grid grid-cols-6 gap-2 relative z-10">
              {MILESTONES.map((step, idx) => {
                const isPast = currentStageIdx > idx;
                const isCurrent = currentStageIdx === idx;

                return (
                  <div key={step.key} className="flex flex-col items-center text-center group">
                    {/* Step Circle */}
                    <div className="relative">
                      <div
                        className={`h-9 w-9 rounded-full flex items-center justify-center border-2 transition-all ${
                          isPast
                            ? 'bg-[#141413] border-[#141413] text-white shadow-xs'
                            : isCurrent
                            ? 'bg-white border-[#141413] text-[#141413] ring-4 ring-[#F4F1EA] shadow-md'
                            : 'bg-[#FBFBF9] border-[#E8E5DF] text-[#9E8975]'
                        }`}
                      >
                        {isPast ? (
                          <Check className="h-4 w-4 stroke-[2.5]" />
                        ) : isCurrent ? (
                          <div className="h-3 w-3 rounded-full bg-[#141413]" />
                        ) : (
                          <span className="text-xs font-mono font-medium">{idx + 1}</span>
                        )}
                      </div>

                      {/* Pulse Beacon on Current Step */}
                      {isCurrent && (
                        <span className="absolute -top-0.5 -right-0.5 flex h-3 w-3 pointer-events-none">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#9E8975] opacity-75" />
                          <span className="relative inline-flex rounded-full h-3 w-3 bg-[#141413]" />
                        </span>
                      )}
                    </div>

                    {/* Active Step Indicator Pill */}
                    {isCurrent && (
                      <span className="mt-2 inline-block px-1.5 py-0.5 bg-[#141413] text-white text-[9px] font-semibold uppercase tracking-wider rounded-xs">
                        Active
                      </span>
                    )}

                    {/* Step Label */}
                    <p
                      className={`text-xs mt-1.5 transition-colors ${
                        isCurrent
                          ? 'font-bold text-[#141413]'
                          : isPast
                          ? 'font-medium text-[#141413]'
                          : 'font-normal text-[#9E8975]'
                      }`}
                    >
                      {step.label}
                    </p>
                    <p className="text-[10px] text-[#706E6B] mt-0.5 max-w-[110px] leading-tight">
                      {step.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Mobile Stepper (Vertical Timeline with Progressive Line) */}
          <div className="sm:hidden space-y-5 relative pl-6">
            {/* Connecting Line Track */}
            <div className="absolute left-[11px] top-3 bottom-3 w-0.5 bg-[#E8E5DF]">
              <div
                className="w-full bg-[#141413] transition-all duration-700 ease-out"
                style={{
                  height: `${
                    currentStageIdx <= 0
                      ? 0
                      : Math.min(100, (currentStageIdx / (MILESTONES.length - 1)) * 100)
                  }%`,
                }}
              />
            </div>

            {MILESTONES.map((step, idx) => {
              const isPast = currentStageIdx > idx;
              const isCurrent = currentStageIdx === idx;

              return (
                <div key={step.key} className="relative flex items-start gap-3">
                  {/* Indicator Circle */}
                  <div
                    className={`relative z-10 -ml-[25px] h-6 w-6 rounded-full flex items-center justify-center border-2 shrink-0 ${
                      isPast
                        ? 'bg-[#141413] border-[#141413] text-white'
                        : isCurrent
                        ? 'bg-white border-[#141413] text-[#141413] ring-2 ring-[#F4F1EA]'
                        : 'bg-[#FBFBF9] border-[#E8E5DF] text-[#9E8975]'
                    }`}
                  >
                    {isPast ? (
                      <Check className="h-3 w-3 stroke-[2.5]" />
                    ) : isCurrent ? (
                      <div className="h-2 w-2 rounded-full bg-[#141413]" />
                    ) : (
                      <span className="text-[10px] font-mono">{idx + 1}</span>
                    )}
                  </div>

                  <div className="flex-1 min-w-0 -mt-0.5">
                    <div className="flex items-center gap-2">
                      <p
                        className={`text-xs ${
                          isCurrent
                            ? 'font-bold text-[#141413]'
                            : isPast
                            ? 'font-medium text-[#141413]'
                            : 'font-normal text-[#706E6B]'
                        }`}
                      >
                        {step.label}
                      </p>
                      {isCurrent && (
                        <span className="px-1.5 py-0.2 bg-[#141413] text-white text-[8px] font-semibold uppercase tracking-wider rounded-xs">
                          Active
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[#706E6B] leading-tight mt-0.5">{step.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Collapsible Checkpoint Log Accordion (Default: Collapsed) */}
      {statusHistory.length > 0 && (() => {
        const latestCheckpoint = statusHistory[statusHistory.length - 1];
        return (
          <div className="border-t border-[#E8E5DF] pt-5">
            <button
              type="button"
              aria-expanded={isCheckpointLogOpen}
              aria-controls="checkpoint-log-panel"
              onClick={() => setIsCheckpointLogOpen((prev) => !prev)}
              className="w-full flex items-center justify-between gap-3 border border-[#E8E5DF] bg-[#FBFBF9] px-4 py-3 text-left hover:border-[#141413] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] cursor-pointer"
            >
              <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[10px] uppercase tracking-[0.18em] text-[#9E8975] font-semibold">
                    Checkpoint Log
                  </span>
                  <span className="px-1.5 py-0.5 text-[10px] bg-white border border-[#E8E5DF] text-[#141413] font-mono">
                    {statusHistory.length} {statusHistory.length === 1 ? 'event' : 'events'}
                  </span>
                </div>
                {latestCheckpoint && (
                  <p className="text-xs text-[#141413] truncate">
                    Latest: <span className="font-medium">{latestCheckpoint.title}</span>
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                {latestCheckpoint && (
                  <span className="hidden sm:inline text-[10px] text-[#9E8975] font-mono">
                    {formatDate(latestCheckpoint.createdAt)}
                  </span>
                )}
                <ChevronDown
                  className={`h-4 w-4 text-[#706E6B] motion-safe:transition-transform motion-safe:duration-200 ${
                    isCheckpointLogOpen ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </div>
            </button>

            {isCheckpointLogOpen && (
              <div
                id="checkpoint-log-panel"
                className="mt-2 divide-y divide-[#E8E5DF] border border-[#E8E5DF] bg-[#FBFBF9]"
              >
                {statusHistory.map((history) => (
                  <div key={history.id} className="p-3 text-xs flex items-start justify-between gap-3">
                    <div className="space-y-0.5">
                      <p className="font-medium text-[#141413]">{history.title}</p>
                      {history.description && (
                        <p className="text-[#706E6B] text-[11px]">{history.description}</p>
                      )}
                      {history.location && (
                        <span className="inline-flex items-center gap-1 text-[10px] text-[#9E8975]">
                          <MapPin className="h-3 w-3" /> {history.location}
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] text-[#9E8975] shrink-0 font-mono">
                      {formatDate(history.createdAt)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })()}
    </div>
  );
}
