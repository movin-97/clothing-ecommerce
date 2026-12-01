'use client';

import React, { useState } from 'react';
import { CreditCard, RefreshCw, AlertTriangle, CheckCircle2, Clock } from 'lucide-react';
import { Button, Input, Modal, Textarea, toast } from '@/components/shared';
import { ConfirmationDialog, StatusBadge } from '@/components/admin';
import {
  executeRazorpayRefund,
  retryFailedRazorpayRefund,
} from '@/features/admin/services/admin-finance-service';
import type {
  AdminOrderDetail,
  AdminRefundTransactionItem,
} from '@/features/admin/services/admin-order-service';

interface AdminOrderPaymentsTabProps {
  order: AdminOrderDetail;
  canRefund: boolean;
  onRefresh: () => Promise<void>;
}

export const AdminOrderPaymentsTab: React.FC<AdminOrderPaymentsTabProps> = ({
  order,
  canRefund,
  onRefresh,
}) => {
  const [retryTarget, setRetryTarget] = useState<AdminRefundTransactionItem | null>(null);
  const [isRetrying, setIsRetrying] = useState(false);

  const [showManualRefund, setShowManualRefund] = useState(false);
  const [manualAmount, setManualAmount] = useState('');
  const [manualNotes, setManualNotes] = useState('');
  const [isManualRefunding, setIsManualRefunding] = useState(false);

  const formatINR = (val: number) =>
    new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 2,
    }).format(val);

  const refunds = order.refundTransactions || [];
  const attempts = order.paymentAttempts || [];

  const committedSum = refunds
    .filter((tx) => tx.status === 'PROCESSING' || tx.status === 'SUCCESSFUL')
    .reduce((sum, tx) => sum + Number(tx.amount || 0), 0);
  const remainingRefundable = Math.max(0, Number((order.estimatedTotal - committedSum).toFixed(2)));

  const handleConfirmRetry = async () => {
    if (!retryTarget) return;
    setIsRetrying(true);
    try {
      const res = await retryFailedRazorpayRefund({
        orderId: order.id,
        refundTransactionId: retryTarget.id,
        amount: retryTarget.amount,
        notes: `Retry of failed refund ${retryTarget.id}`,
      });
      toast.success(res.message);
      setRetryTarget(null);
      await onRefresh();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Refund retry failed.');
    } finally {
      setIsRetrying(false);
    }
  };

  const handleConfirmManualRefund = async () => {
    const amt = Number(manualAmount);
    if (!Number.isFinite(amt) || amt <= 0 || amt > remainingRefundable) {
      toast.error(`Refund amount must be between ₹1 and ₹${remainingRefundable}.`);
      return;
    }
    setIsManualRefunding(true);
    try {
      const res = await executeRazorpayRefund(
        order.id,
        amt,
        manualNotes.trim() || 'Authorized refund from Order Payments & Refunds tab'
      );
      toast.success(res.message);
      setShowManualRefund(false);
      await onRefresh();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Refund execution failed.');
    } finally {
      setIsManualRefunding(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Gateway Settlement Summary */}
      <div className="bg-white border border-[#E8E5DF] p-6 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8E5DF] pb-3">
          <div className="flex items-center gap-2">
            <CreditCard className="h-4 w-4 text-[#9E8975]" />
            <h2 className="font-serif text-lg text-[#141413]">
              Razorpay Payment &amp; Refund Summary
            </h2>
          </div>
          {canRefund && order.paymentStatus === 'PAID' && remainingRefundable > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setManualAmount(String(remainingRefundable));
                setManualNotes(`Order ${order.orderNumber} refund`);
                setShowManualRefund(true);
              }}
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            >
              Initiate Refund
            </Button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div>
            <span className="text-[#706E6B] block">Razorpay Order ID</span>
            <span className="font-mono text-[#141413] break-all">
              {order.razorpayOrderId || '—'}
            </span>
          </div>
          <div>
            <span className="text-[#706E6B] block">Razorpay Payment ID</span>
            <span className="font-mono text-[#141413] break-all">
              {order.razorpayPaymentId || '—'}
            </span>
          </div>
          <div>
            <span className="text-[#706E6B] block">Captured Amount (INR)</span>
            <span className="font-semibold text-[#141413]">{formatINR(order.estimatedTotal)}</span>
          </div>
          <div>
            <span className="text-[#706E6B] block">Coupon Applied</span>
            <span className="font-semibold text-[#141413]">
              {order.couponCode ? `${order.couponCode} · ${formatINR(order.discountAmount)} discount` : 'None'}
            </span>
          </div>
          <div>
            <span className="text-[#706E6B] block">Remaining Refundable</span>
            <span className="font-semibold text-[#047857]">{formatINR(remainingRefundable)}</span>
          </div>
          <div>
            <span className="text-[#706E6B] block">Payment Status</span>
            <StatusBadge status={order.paymentStatus} type="payment" />
          </div>
          <div>
            <span className="text-[#706E6B] block">Signature Verification</span>
            <span className="text-[#141413]">
              {order.razorpaySignature ? 'HMAC-SHA256 Verified' : order.paymentStatus === 'PAID' ? 'Webhook / Gateway Verified' : 'Pending'}
            </span>
          </div>
          <div>
            <span className="text-[#706E6B] block">Aggregate Refund Status</span>
            <StatusBadge status={order.refundStatus} />
          </div>
          <div>
            <span className="text-[#706E6B] block">Latest Razorpay Refund ID</span>
            <span className="font-mono text-[#141413]">{order.razorpayRefundId || '—'}</span>
          </div>
        </div>
      </div>

      {/* Refund Transactions History */}
      <div className="bg-white border border-[#E8E5DF] p-6 shadow-xs space-y-4">
        <h3 className="font-serif text-lg text-[#141413] border-b border-[#E8E5DF] pb-3">
          Refund Transactions ({refunds.length})
        </h3>

        {refunds.length === 0 ? (
          <p className="text-xs text-[#706E6B] py-3">
            No refund transactions have been initiated for this order.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E8E5DF] text-[10px] uppercase tracking-wider text-[#9E8975]">
                  <th className="py-2 pr-3">Refund Ref</th>
                  <th className="py-2 pr-3">Amount</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 pr-3">Initiated</th>
                  <th className="py-2 pr-3">Completed</th>
                  <th className="py-2 pr-3">Failure / Notes</th>
                  <th className="py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8E5DF]">
                {refunds.map((tx) => {
                  const canRetryThis =
                    canRefund && tx.status === 'FAILED' && remainingRefundable > 0;
                  return (
                    <tr key={tx.id}>
                      <td className="py-3 pr-3 font-mono text-[#141413]">
                        {tx.razorpayRefundId || tx.id.slice(0, 8)}
                        {tx.parentRefundId && (
                          <span className="block text-[10px] text-[#706E6B]">
                            Retry of {tx.parentRefundId.slice(0, 8)}
                          </span>
                        )}
                      </td>
                      <td className="py-3 pr-3 font-medium text-[#141413]">
                        {formatINR(tx.amount)}
                      </td>
                      <td className="py-3 pr-3">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider border ${
                            tx.status === 'SUCCESSFUL'
                              ? 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]'
                              : tx.status === 'FAILED'
                                ? 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]'
                                : 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]'
                          }`}
                        >
                          {tx.status === 'SUCCESSFUL' ? (
                            <CheckCircle2 className="h-3 w-3" />
                          ) : tx.status === 'FAILED' ? (
                            <AlertTriangle className="h-3 w-3" />
                          ) : (
                            <Clock className="h-3 w-3" />
                          )}
                          {tx.status}
                        </span>
                      </td>
                      <td className="py-3 pr-3 text-[#706E6B]">
                        {new Date(tx.initiatedAt).toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 pr-3 text-[#706E6B]">
                        {tx.completedAt ? new Date(tx.completedAt).toLocaleString('en-IN') : '—'}
                      </td>
                      <td className="py-3 pr-3 max-w-xs">
                        {tx.failureReason ? (
                          <span className="text-[#B91C1C]">{tx.failureReason}</span>
                        ) : (
                          <span className="text-[#706E6B]">{tx.notes || '—'}</span>
                        )}
                      </td>
                      <td className="py-3 text-right">
                        {canRetryThis ? (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setRetryTarget(tx)}
                            leftIcon={<RefreshCw className="h-3 w-3" />}
                          >
                            Retry Refund
                          </Button>
                        ) : (
                          <span className="text-[#9E8975]">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Payment Attempts History */}
      <div className="bg-white border border-[#E8E5DF] p-6 shadow-xs space-y-4">
        <h3 className="font-serif text-lg text-[#141413] border-b border-[#E8E5DF] pb-3">
          Gateway Payment Attempts ({attempts.length})
        </h3>
        {attempts.length === 0 ? (
          <p className="text-xs text-[#706E6B] py-2">
            No separate payment attempt logs linked to this order.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E8E5DF] text-[10px] uppercase tracking-wider text-[#9E8975]">
                  <th className="py-2 pr-3">#</th>
                  <th className="py-2 pr-3">Razorpay Order / Payment</th>
                  <th className="py-2 pr-3">Method</th>
                  <th className="py-2 pr-3">Amount</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 pr-3">Failure Reason</th>
                  <th className="py-2">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8E5DF]">
                {attempts.map((a) => (
                  <tr key={a.id}>
                    <td className="py-2.5 pr-3 font-mono">{a.attemptNumber}</td>
                    <td className="py-2.5 pr-3 font-mono text-[11px]">
                      <div>{a.razorpayOrderId || '—'}</div>
                      <div className="text-[#706E6B]">{a.razorpayPaymentId || '—'}</div>
                    </td>
                    <td className="py-2.5 pr-3 uppercase">{a.paymentMethod || 'RAZORPAY'}</td>
                    <td className="py-2.5 pr-3">{formatINR(a.amount)}</td>
                    <td className="py-2.5 pr-3">
                      <StatusBadge status={a.status} type="payment" size="sm" />
                    </td>
                    <td className="py-2.5 pr-3 text-[#B91C1C]">{a.failureReason || '—'}</td>
                    <td className="py-2.5 text-[#706E6B]">
                      {new Date(a.createdAt).toLocaleString('en-IN')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Retry Failed Refund Dialog */}
      <ConfirmationDialog
        isOpen={Boolean(retryTarget)}
        title="Confirm Retry Failed Refund"
        message={`Retry refund of ${retryTarget ? formatINR(retryTarget.amount) : ''} for ${order.orderNumber}? Previous failure: ${retryTarget?.failureReason || 'Gateway error'}.`}
        confirmLabel="Retry Refund Now"
        isDestructive
        isLoading={isRetrying}
        onConfirm={handleConfirmRetry}
        onClose={() => setRetryTarget(null)}
      />

      {/* Manual Refund Modal */}
      <Modal
        isOpen={showManualRefund}
        onClose={() => !isManualRefunding && setShowManualRefund(false)}
        title="Confirm Razorpay Refund"
        description={`Initiate a refund on ${order.orderNumber} (Max refundable: ${formatINR(remainingRefundable)}).`}
        size="md"
        preventClose={isManualRefunding}
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowManualRefund(false)}
              disabled={isManualRefunding}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={handleConfirmManualRefund}
              isLoading={isManualRefunding}
            >
              Initiate Refund
            </Button>
          </div>
        }
      >
        <div className="space-y-3">
          <Input
            label="Refund Amount (INR)"
            type="number"
            min="1"
            max={String(remainingRefundable)}
            step="0.01"
            value={manualAmount}
            onChange={(e) => setManualAmount(e.target.value)}
            disabled={isManualRefunding}
          />
          <Textarea
            label="Refund Reason / Audit Note"
            value={manualNotes}
            onChange={(e) => setManualNotes(e.target.value)}
            rows={2}
            disabled={isManualRefunding}
          />
        </div>
      </Modal>
    </div>
  );
};
