'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { Package, RefreshCw, AlertCircle, ShoppingBag, ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react';
import { useAuth } from '@/features/authentication';
import {
  fetchCustomerOrders,
  OrderCard,
  ClaimGuestOrderCard,
  type CustomerOrder,
  type OrderFilterTab,
} from '@/features/orders';
import { fetchIssuedInvoicesForOrderIds, type InvoiceRecord } from '@/features/invoices';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { Button, Spinner } from '@/components/shared';

const TABS: { key: OrderFilterTab; label: string }[] = [
  { key: 'ALL', label: 'All Orders' },
  { key: 'PROCESSING', label: 'Processing' },
  { key: 'SHIPPED', label: 'Dispatched' },
  { key: 'DELIVERED', label: 'Delivered' },
  { key: 'CANCELLED', label: 'Cancelled' },
  { key: 'RETURNED', label: 'Returns & Refunds' },
];

const ORDERS_PER_PAGE = 6;

export default function CustomerOrdersPage() {
  const { user, isLoading: isAuthLoading, isAnonymous } = useAuth();
  const [activeTab, setActiveTab] = useState<OrderFilterTab>('ALL');
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [invoicesByOrderId, setInvoicesByOrderId] = useState<Record<string, InvoiceRecord>>({});
  const [totalCount, setTotalCount] = useState<number>(0);
  const [page, setPage] = useState<number>(1);
  const [eligibilityClock, setEligibilityClock] = useState(0);
  const [claimOrderRef, setClaimOrderRef] = useState<string>('');
  const [hasUnclaimedGuestOrders, setHasUnclaimedGuestOrders] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user || isAnonymous) {
      queueMicrotask(() => setHasUnclaimedGuestOrders(false));
      return;
    }
    let active = true;
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    supabase
      .rpc('has_unclaimed_guest_orders')
      .then(({ data, error: rpcErr }) => {
        if (!active) return;
        setHasUnclaimedGuestOrders(!rpcErr && data === true);
      });
    return () => {
      active = false;
    };
  }, [user, isAnonymous, orders.length]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const claimParam = params.get('claim')?.trim();
    if (claimParam) {
      queueMicrotask(() => setClaimOrderRef(claimParam));
    }
  }, []);

  const fetchOrdersData = useCallback(async () => {
    if (!user) return;
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetchCustomerOrders(user.uid, {
        filter: activeTab,
        page,
        limit: ORDERS_PER_PAGE,
      });
      setOrders(res.orders);
      setTotalCount(res.totalCount);
      const invMap = await fetchIssuedInvoicesForOrderIds(res.orders.map((o) => o.id)).catch(
        () => ({})
      );
      setInvoicesByOrderId(invMap);
    } catch (err) {
      console.warn('[OrdersPage] Failed to load orders:', err);
      setError('Unable to retrieve orders at this moment. Please check your connection and retry.');
    } finally {
      setIsLoading(false);
    }
  }, [user, activeTab, page]);

  useEffect(() => {
    let isMounted = true;
    if (isAuthLoading) return;
    if (!user) {
      queueMicrotask(() => {
        if (isMounted) setIsLoading(false);
      });
      return;
    }

    const currentUserId = user.uid;

    async function init() {
      try {
        const res = await fetchCustomerOrders(currentUserId, {
          filter: activeTab,
          page,
          limit: ORDERS_PER_PAGE,
        });
        const invMap = await fetchIssuedInvoicesForOrderIds(res.orders.map((o) => o.id)).catch(
          () => ({})
        );
        if (isMounted) {
          setOrders(res.orders);
          setInvoicesByOrderId(invMap);
          setTotalCount(res.totalCount);
        }
      } catch (err) {
        if (isMounted) {
          console.warn('[OrdersPage] Failed to load orders:', err);
          setError('Unable to retrieve orders at this moment. Please check your connection and retry.');
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    init();

    return () => {
      isMounted = false;
    };
  }, [isAuthLoading, user, activeTab, page]);

  const totalPages = Math.ceil(totalCount / ORDERS_PER_PAGE) || 1;

  useEffect(() => {
    const timeout = window.setTimeout(() => setEligibilityClock(Date.now()), 0);
    const interval = window.setInterval(() => setEligibilityClock(Date.now()), 30_000);
    return () => {
      window.clearTimeout(timeout);
      window.clearInterval(interval);
    };
  }, []);

  const handleTabChange = (tab: OrderFilterTab) => {
    setActiveTab(tab);
    setPage(1);
  };

  return (
    <div className="space-y-3">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#E8E5DF] pb-5">
        <div>
          
          <h1 className="font-serif text-2xl sm:text-3xl text-[#141413] mt-0.5">
            Orders & Dispatches
          </h1>
          
        </div>

        <button
          type="button"
          onClick={fetchOrdersData}
          disabled={isLoading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-[#706E6B] border border-[#E8E5DF] bg-white hover:text-[#141413] hover:border-[#141413] transition self-start sm:self-auto"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none border-b border-[#E8E5DF]">
        {TABS.map((tab) => {
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => handleTabChange(tab.key)}
              className={`px-3.5 py-2 text-xs font-medium whitespace-nowrap transition-all border-b-2 -mb-[2px] ${
                isActive
                  ? 'border-[#141413] text-[#141413]'
                  : 'border-transparent text-[#706E6B] hover:text-[#141413]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Secure Guest Order Claiming (Authoritative RPC only — ?claim= never bypasses eligibility) */}
      {user && !isAnonymous && hasUnclaimedGuestOrders && (
        <ClaimGuestOrderCard
          key={claimOrderRef || 'default'}
          accountEmail={user.email || ''}
          initialOrderReference={claimOrderRef}
          onOrderClaimed={fetchOrdersData}
        />
      )}

      {/* Loading state */}
      {isLoading && (
        <div className="space-y-4">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="border border-[#E8E5DF] bg-white p-6 animate-pulse space-y-4"
            >
              <div className="flex items-center justify-between">
                <div className="h-4 w-32 bg-[#F4F1EA]" />
                <div className="h-4 w-20 bg-[#F4F1EA]" />
              </div>
              <div className="flex gap-4">
                <div className="h-20 w-16 bg-[#F4F1EA]" />
                <div className="space-y-2 flex-1">
                  <div className="h-4 w-48 bg-[#F4F1EA]" />
                  <div className="h-3 w-32 bg-[#F4F1EA]" />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Error state */}
      {!isLoading && error && (
        <div className="border border-[#FECACA] bg-[#FEF2F2] p-6 text-center space-y-3">
          <AlertCircle className="h-8 w-8 text-[#B91C1C] mx-auto" />
          <p className="text-sm font-medium text-[#B91C1C]">{error}</p>
          <Button variant="outline" size="sm" onClick={fetchOrdersData}>
            Try Again
          </Button>
        </div>
      )}

      {/* Empty state */}
      {!isLoading && !error && orders.length === 0 && (
        <div className="border border-[#E8E5DF] bg-[#FBFBF9] p-8 sm:p-12 text-center space-y-4">
          <div className="h-12 w-12 bg-white border border-[#E8E5DF] flex items-center justify-center mx-auto text-[#9E8975]">
            <Package className="h-6 w-6 stroke-[1.25]" />
          </div>
          <div>
            <h3 className="font-serif text-lg text-[#141413]">
              {activeTab === 'ALL'
                ? 'No Orders Placed Yet'
                : `No ${TABS.find((t) => t.key === activeTab)?.label} Found`}
            </h3>
            <p className="text-xs text-[#706E6B] max-w-sm mx-auto mt-1 font-light leading-relaxed">
              {activeTab === 'ALL'
                ? 'Your bespoke commissions and ready-to-wear selections will appear here upon confirmation.'
                : 'There are currently no orders matching this filter.'}
            </p>
          </div>
          <Link href="/products" className="inline-block pt-2">
            <Button variant="primary" size="md" leftIcon={<ShoppingBag className="h-4 w-4" />}>
              Explore Elavin Collections
            </Button>
          </Link>
        </div>
      )}

      {/* Orders List */}
      {!isLoading && !error && orders.length > 0 && (
        <div className="space-y-4">
          {orders.map((order) => (
            <OrderCard
              key={order.id}
              order={order}
              issuedInvoiceNumber={invoicesByOrderId[order.id]?.invoiceNumber}
              eligibilityNow={eligibilityClock}
            />
          ))}

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-[#E8E5DF] pt-4 text-xs text-[#706E6B]">
              <span>
                Showing page <strong className="text-[#141413]">{page}</strong> of{' '}
                <strong className="text-[#141413]">{totalPages}</strong> ({totalCount} total orders)
              </span>

              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage((p) => Math.max(p - 1, 1))}
                  disabled={page <= 1}
                  leftIcon={<ChevronLeft className="h-3.5 w-3.5" />}
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage((p) => Math.min(p + 1, totalPages))}
                  disabled={page >= totalPages}
                  rightIcon={<ChevronRight className="h-3.5 w-3.5" />}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
