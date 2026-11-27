'use client';

import React from 'react';
import { CheckCircle2, Clock, AlertCircle, XCircle } from 'lucide-react';
import type { RefundStatus } from '../types';

interface RefundTrackerProps {
  status: RefundStatus;
  amount: number;
  notes?: string;
  className?: string;
}

const REFUND_STAGES: { key: RefundStatus; label: string; desc: string }[] = [
  { key: 'REQUESTED', label: 'Refund Requested', desc: 'Request logged in refund ledger' },
  { key: 'UNDER_REVIEW', label: 'Under Review', desc: 'Quality verification & audit in progress' },
  { key: 'APPROVED', label: 'Refund Approved', desc: 'Authorized by finance & claims desk' },
  { key: 'PROCESSING', label: 'Bank Processing', desc: 'Transferred to banking gateway' },
  { key: 'COMPLETED', label: 'Credit Completed', desc: 'Settled to original payment method' },
];

function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function RefundTracker({
  status,
  amount,
  notes,
  className = '',
}: RefundTrackerProps) {
  if (status === 'NONE') return null;

  const isRejected = status === 'REJECTED';
  const isFailed = status === 'FAILED';

  // Determine stage progress
  const stageKeys: RefundStatus[] = ['REQUESTED', 'UNDER_REVIEW', 'APPROVED', 'PROCESSING', 'COMPLETED'];
  const currentIndex = stageKeys.indexOf(status);

  return (
    <div className={`border border-[#E8E5DF] bg-[#FBFBF9] p-5 sm:p-6 space-y-5 ${className}`}>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-[#E8E5DF] pb-4">
        <div>
          <span className="text-[10px] uppercase tracking-[0.18em] text-[#9E8975] font-medium">
            Financial Ledger
          </span>
          <h3 className="font-serif text-lg text-[#141413] mt-0.5">
            {isRejected
              ? 'Refund Claim Not Approved'
              : isFailed
                ? 'Gateway Refund Requires Attention'
                : 'Direct Gateway Refund Tracking'}
          </h3>
        </div>
        {amount > 0 && (
          <div className="text-right">
            <span className="text-[10px] text-[#706E6B] block">Refund Amount</span>
            <span className="font-sans text-lg font-bold tabular-nums text-[#141413]">
              {formatINR(amount)}
            </span>
          </div>
        )}
      </div>

      {isRejected || isFailed ? (
        <div className="p-4 bg-[#FEF2F2] border border-[#FECACA] flex items-start gap-3">
          <XCircle className="h-5 w-5 text-[#B91C1C] shrink-0 mt-0.5" />
          <div className="text-xs space-y-1">
            <p className="font-medium text-[#B91C1C]">
              {isFailed ? 'Gateway Refund Attempt Failed' : 'Refund Request Rejected'}
            </p>
            <p className="text-[#7F1D1D] leading-relaxed">
              {notes ||
                (isFailed
                  ? 'The automated gateway refund could not be settled yet. Our finance team has been alerted to retry or process manually.'
                  : 'The return shipment did not pass physical quality criteria or fell outside our 7-day policy window.')}
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
            {REFUND_STAGES.map((stage, idx) => {
              const isDone = currentIndex >= idx;
              const isCurrent = currentIndex === idx;

              return (
                <div
                  key={stage.key}
                  className={`border p-3 flex flex-col justify-between transition-colors ${
                    isCurrent
                      ? 'border-[#141413] bg-white ring-1 ring-[#141413]'
                      : isDone
                      ? 'border-[#A7F3D0] bg-[#ECFDF5]'
                      : 'border-[#E8E5DF] bg-white/60 opacity-60'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] font-mono text-[#9E8975]">
                      0{idx + 1}
                    </span>
                    {isDone ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#047857]" />
                    ) : isCurrent ? (
                      <Clock className="h-3.5 w-3.5 text-[#B45309] animate-pulse" />
                    ) : (
                      <div className="h-2 w-2 rounded-full bg-[#E8E5DF]" />
                    )}
                  </div>
                  <div>
                    <p
                      className={`text-xs font-medium ${
                        isCurrent
                          ? 'text-[#141413]'
                          : isDone
                          ? 'text-[#047857]'
                          : 'text-[#706E6B]'
                      }`}
                    >
                      {stage.label}
                    </p>
                    <p className="text-[10px] text-[#706E6B] mt-0.5 leading-tight">
                      {stage.desc}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          {notes && (
            <div className="text-xs text-[#706E6B] bg-white border border-[#E8E5DF] p-3 flex items-start gap-2">
              <AlertCircle className="h-4 w-4 text-[#9E8975] shrink-0 mt-0.5" />
              <span>{notes}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
