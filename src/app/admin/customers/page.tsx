'use client';

// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Admin Customer Relations Directory (/admin/customers)
// Dedicated full-page route conforming to modal restriction policy.
// ==============================================================================

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Users,
  Eye,
  Edit2,
  RefreshCw,
  MapPin,
  Phone,
  Mail,
  ShieldCheck,
  AlertTriangle,
  Ban,
  UserCheck,
} from 'lucide-react';
import {
  AdminPageHeader,
  DataTable,
  DataTableToolbar,
  Pagination,
  ErrorState,
  type Column,
} from '@/components/admin';
import { useStaffAuth } from '@/features/admin/context/StaffAuthContext';
import {
  fetchAdminCustomers,
  type AdminCustomerListItem,
} from '@/features/admin/services/admin-customer-service';

export default function AdminCustomersPage() {
  const router = useRouter();
  const { hasPermission, isSuperAdmin } = useStaffAuth();

  const canEdit = isSuperAdmin || hasPermission('CUSTOMER_EDIT');

  const [customers, setCustomers] = useState<AdminCustomerListItem[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [page, setPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(20);

  const [search, setSearch] = useState<string>('');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');

  const [kpis, setKpis] = useState<{
    totalCustomers: number;
    activeCount: number;
    flaggedRtoCount: number;
    suspendedCount: number;
  }>({
    totalCustomers: 0,
    activeCount: 0,
    flaggedRtoCount: 0,
    suspendedCount: 0,
  });

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const loadCustomers = useCallback(
    async (targetPage = page, isBackground = false) => {
      if (isBackground) setIsRefreshing(true);
      else setIsLoading(true);
      setError(null);

      try {
        const result = await fetchAdminCustomers({
          page: targetPage,
          pageSize,
          search,
          status: selectedStatus,
        });

        setCustomers(result.customers);
        setTotalCount(result.totalCount);
        setKpis(result.kpis);
      } catch (err: unknown) {
        console.error('[AdminCustomers] Load error:', err);
        setError('Failed to retrieve patron directory from Supabase.');
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [page, pageSize, search, selectedStatus]
  );

  useEffect(() => {
    let isMounted = true;
    fetchAdminCustomers({
      page,
      pageSize,
      search,
      status: selectedStatus,
    })
      .then((res) => {
        if (!isMounted) return;
        setCustomers(res.customers);
        setTotalCount(res.totalCount);
        setKpis(res.kpis);
        setIsLoading(false);
      })
      .catch((err) => {
        if (!isMounted) return;
        console.error('[AdminCustomers] Initial load error:', err);
        setError('Failed to initialize customer directory.');
        setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [page, pageSize, search, selectedStatus]);

  const handleResetFilters = () => {
    setSearch('');
    setSelectedStatus('ALL');
    setPage(1);
  };

  const hasActiveFilters = search.trim() !== '' || selectedStatus !== 'ALL';

  const columns: Column<AdminCustomerListItem>[] = [
    {
      header: 'Patron Profile',
      className: 'w-[240px]',
      cell: (row) => {
        const initials = row.displayName
          .split(' ')
          .map((n) => n[0])
          .slice(0, 2)
          .join('')
          .toUpperCase() || 'AP';

        return (
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-full bg-[#141413] text-white flex items-center justify-center font-serif text-xs font-semibold shrink-0">
              {initials}
            </div>
            <div>
              <Link
                href={`/admin/customers/${row.id}`}
                className="text-xs font-semibold text-[#141413] hover:text-[#9E8975] hover:underline block"
              >
                {row.displayName}
              </Link>
              <div className="flex items-center gap-1 text-[11px] text-[#706E6B] mt-0.5">
                <Mail className="h-2.5 w-2.5 text-[#9E8975]" />
                <span className="truncate max-w-[150px]">{row.email}</span>
              </div>
            </div>
          </div>
        );
      },
    },
    {
      header: 'Phone & Destination',
      className: 'w-[190px]',
      cell: (row) => (
        <div>
          <div className="flex items-center gap-1 text-xs text-[#141413]">
            <Phone className="h-3 w-3 text-[#9E8975]" />
            <span className="font-mono">{row.phoneNumber || 'No phone'}</span>
          </div>
          <div className="flex items-center gap-1 text-[11px] text-[#706E6B] mt-0.5">
            <MapPin className="h-2.5 w-2.5 text-[#9E8975]" />
            <span>
              {row.primaryCity}, {row.primaryState}
            </span>
          </div>
        </div>
      ),
    },
    {
      header: 'Orders',
      className: 'w-[90px] text-center',
      cell: (row) => (
        <span className="font-mono text-xs font-medium text-[#141413]">
          {row.totalOrdersCount}
        </span>
      ),
    },
    {
      header: 'Lifetime Spend (INR)',
      className: 'w-[150px] text-right',
      cell: (row) => (
        <div className="text-right">
          <p className="font-mono text-xs font-semibold text-[#141413]">
            ₹{row.totalSpent.toLocaleString('en-IN')}
          </p>
          {row.lastOrderDate && (
            <p className="text-[10px] text-[#706E6B]">
              Last: {new Date(row.lastOrderDate).toLocaleDateString('en-IN', {
                day: '2-digit',
                month: 'short',
              })}
            </p>
          )}
        </div>
      ),
    },
    {
      header: 'Status & Delivery Risk',
      className: 'w-[150px]',
      cell: (row) => {
        let pill = 'bg-emerald-50 text-emerald-800 border-emerald-200';
        let label = 'ACTIVE VIP';
        if (row.accountStatus === 'FLAGGED_RTO') {
          pill = 'bg-amber-50 text-amber-800 border-amber-200';
          label = 'RTO RISK';
        } else if (row.accountStatus === 'SUSPENDED') {
          pill = 'bg-red-50 text-red-700 border-red-200';
          label = 'SUSPENDED';
        }

        return (
          <span
            className={`inline-flex items-center px-2 py-0.5 text-[10px] font-medium tracking-wider uppercase border ${pill}`}
          >
            {label}
          </span>
        );
      },
    },
    {
      header: 'Member Since',
      className: 'w-[120px]',
      cell: (row) => (
        <span className="text-xs text-[#706E6B]">
          {new Date(row.createdAt).toLocaleDateString('en-IN', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
          })}
        </span>
      ),
    },
    {
      header: 'Actions',
      className: 'w-[100px] text-right',
      cell: (row) => (
        <div className="flex items-center justify-end gap-1.5">
          <Link
            href={`/admin/customers/${row.id}`}
            className="p-1.5 text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] transition-colors"
            title="View complete patron dossier"
          >
            <Eye className="h-3.5 w-3.5" />
          </Link>

          {canEdit && (
            <Link
              href={`/admin/customers/${row.id}/edit`}
              className="p-1.5 text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] transition-colors"
              title="Edit patron profile & status"
            >
              <Edit2 className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>
      ),
    },
  ];

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  return (
    <div className="space-y-6">
      {/* Header */}
      <AdminPageHeader
        title="Patron Relations & Client Directory"
        subtitle="VIP customer profiles, lifetime purchase valuations, delivery risk assessments, and concierge dossiers"
        breadcrumbs={[
          { label: 'Customers' },
          { label: 'Client Directory' },
        ]}
        actions={
          <button
            type="button"
            onClick={() => loadCustomers(page, true)}
            disabled={isLoading || isRefreshing}
            className="inline-flex items-center justify-center p-2 border border-[#E8E5DF] bg-white text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] transition-colors"
            title="Refresh customer directory"
          >
            <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
          </button>
        }
      />

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E8E5DF] p-4">
          <div className="flex items-center justify-between text-[#706E6B]">
            <span className="text-[10px] uppercase tracking-wider font-semibold">
              Total Patrons
            </span>
            <Users className="h-4 w-4 text-[#9E8975]" />
          </div>
          <p className="font-mono text-xl font-bold text-[#141413] mt-2">
            {kpis.totalCustomers}
          </p>
        </div>

        <div className="bg-white border border-[#E8E5DF] p-4">
          <div className="flex items-center justify-between text-[#706E6B]">
            <span className="text-[10px] uppercase tracking-wider font-semibold text-emerald-800">
              Active VIP Patrons
            </span>
            <UserCheck className="h-4 w-4 text-emerald-700" />
          </div>
          <p className="font-mono text-xl font-bold text-emerald-800 mt-2">
            {kpis.activeCount}
          </p>
        </div>

        <div className="bg-white border border-[#E8E5DF] p-4">
          <div className="flex items-center justify-between text-[#706E6B]">
            <span className="text-[10px] uppercase tracking-wider font-semibold text-amber-800">
              Flagged Delivery Risk
            </span>
            <AlertTriangle className="h-4 w-4 text-amber-700" />
          </div>
          <p className="font-mono text-xl font-bold text-amber-800 mt-2">
            {kpis.flaggedRtoCount}
          </p>
        </div>

        <div className="bg-white border border-[#E8E5DF] p-4">
          <div className="flex items-center justify-between text-[#706E6B]">
            <span className="text-[10px] uppercase tracking-wider font-semibold text-red-700">
              Suspended Accounts
            </span>
            <Ban className="h-4 w-4 text-red-600" />
          </div>
          <p className="font-mono text-xl font-bold text-red-700 mt-2">
            {kpis.suspendedCount}
          </p>
        </div>
      </div>

      {/* Toolbar */}
      <DataTableToolbar
        searchQuery={search}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        searchPlaceholder="Search by name, email, phone, status, or customer ID..."
        filters={
          <select
            value={selectedStatus}
            onChange={(e) => {
              setSelectedStatus(e.target.value);
              setPage(1);
            }}
            className="text-xs border border-[#E8E5DF] bg-white px-3 py-2 text-[#141413] focus:border-[#141413] focus:outline-none"
          >
            <option value="ALL">All Account Statuses</option>
            <option value="ACTIVE">Active VIP Patrons</option>
            <option value="FLAGGED_RTO">Flagged RTO Delivery Risk</option>
            <option value="SUSPENDED">Suspended Accounts</option>
          </select>
        }
        hasActiveFilters={hasActiveFilters}
        onClearFilters={handleResetFilters}
      />

      {/* Data Table */}
      {error ? (
        <ErrorState
          title="Customer Directory Error"
          message={error}
          onRetry={() => loadCustomers(page)}
        />
      ) : (
        <div className="space-y-4">
          <DataTable
            columns={columns}
            data={customers}
            isLoading={isLoading}
            rowKey={(r) => r.id}
            emptyTitle="No patrons found"
            emptyDescription="There are no client profiles matching your filter criteria."
          />

          <Pagination
            currentPage={page}
            totalPages={totalPages}
            pageSize={pageSize}
            totalCount={totalCount}
            onPageChange={(p) => setPage(p)}
            onPageSizeChange={(sz) => {
              setPageSize(sz);
              setPage(1);
            }}
          />
        </div>
      )}
    </div>
  );
}
