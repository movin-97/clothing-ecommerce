'use client';

// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Admin Audit: Security, Financial & Operations Immutable Audit Trail
// ==============================================================================

import React, { useState, useEffect, useCallback } from 'react';
import {
  ScrollText,
  Search,
  Filter,
  RefreshCw,
  Download,
  Calendar,
  Eye,
  X,
  ShieldAlert,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { AdminPageHeader, ErrorState, Pagination } from '@/components/admin';
import { Button, Spinner } from '@/components/shared';
import {
  PermissionGuard,
  SettingsSubnav,
  fetchAuditLogs,
  exportReportCSV,
  type AuditLogItem,
} from '@/features/admin';

export default function AdminAuditLogsPage() {
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [page, setPage] = useState<number>(1);
  const pageSize = 25;

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState<string>('');
  const [actionFilter, setActionFilter] = useState<string>('ALL');
  const [entityFilter, setEntityFilter] = useState<string>('ALL');
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);

  const loadLogs = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const data = await fetchAuditLogs({
        page,
        pageSize,
        search,
        action: actionFilter,
        entityType: entityFilter,
      });
      setLogs(data.logs);
      setTotalCount(data.totalCount);
      setError(null);
    } catch (err) {
      console.error('[AuditLogsPage] Error fetching audit trail:', err);
      setError('Unable to query security audit trail.');
    } finally {
      setIsRefreshing(false);
      setIsLoading(false);
    }
  }, [page, pageSize, search, actionFilter, entityFilter]);

  useEffect(() => {
    let isMounted = true;
    fetchAuditLogs({
      page,
      pageSize,
      search,
      action: actionFilter,
      entityType: entityFilter,
    })
      .then((data) => {
        if (!isMounted) return;
        setLogs(data.logs);
        setTotalCount(data.totalCount);
        setError(null);
        setIsLoading(false);
      })
      .catch((err) => {
        if (!isMounted) return;
        console.error('[AuditLogsPage] Load error:', err);
        setError('Unable to load security audit logs.');
        setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [page, pageSize, search, actionFilter, entityFilter]);

  const handleExportCSV = () => {
    if (logs.length === 0) return;

    const headers = ['Timestamp (UTC)', 'Action', 'Operator Email', 'Entity Type', 'Entity ID', 'Metadata JSON'];
    const rows = logs.map((l) => [
      l.createdAt,
      l.action,
      l.staffEmail,
      l.entityType,
      l.entityId || 'N/A',
      l.metadata ? JSON.stringify(l.metadata) : '',
    ]);

    exportReportCSV(
      `elavin-security-audit-logs-${new Date().toISOString().split('T')[0]}`,
      headers,
      rows
    );
  };

  const breadcrumbs = [
    { label: 'Admin', href: '/admin' },
    { label: 'Settings', href: '/admin/settings' },
    { label: 'Security Audit Logs' },
  ];

  return (
    <PermissionGuard permission="AUDIT_LOG_VIEW">
      <div className="space-y-6">
        <AdminPageHeader
          title="Security & Operations Audit Trail"
          subtitle="Immutable chronological ledger of all administrative staff actions, configuration changes, and state transitions."
          breadcrumbs={breadcrumbs}
          actions={
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={loadLogs}
                disabled={isRefreshing}
                className="border-[#E8E5DF] text-xs h-9 px-3 flex items-center gap-1.5"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin text-[#9E8975]' : ''}`} />
                <span>Refresh Logs</span>
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handleExportCSV}
                className="border-[#E8E5DF] text-xs h-9 px-3 flex items-center gap-1.5"
              >
                <Download className="h-3.5 w-3.5 text-[#9E8975]" />
                <span>Export CSV</span>
              </Button>
            </div>
          }
        />

        <SettingsSubnav />

        {error && !isLoading && (
          <ErrorState
            title="Audit Trail Error"
            message={error}
            onRetry={loadLogs}
          />
        )}

        {/* Search & Filter Toolbar */}
        <div className="bg-white border border-[#E8E5DF] p-4 shadow-xs flex flex-col md:flex-row items-center justify-between gap-3">
          <div className="relative w-full md:w-80">
            <Search className="h-4 w-4 absolute left-3 top-2.5 text-[#706E6B]" />
            <input
              type="text"
              placeholder="Search action, email, or entity ID..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="w-full h-9 pl-9 pr-3 text-xs bg-[#FBFBF9] border border-[#E8E5DF] rounded-xs text-[#141413] focus:outline-hidden focus:border-[#141413]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
            <Filter className="h-4 w-4 text-[#706E6B] shrink-0" />

            <select
              value={actionFilter}
              onChange={(e) => {
                setActionFilter(e.target.value);
                setPage(1);
              }}
              className="h-9 px-3 text-xs bg-[#FBFBF9] border border-[#E8E5DF] rounded-xs font-sans text-[#141413] focus:outline-hidden focus:border-[#141413]"
            >
              <option value="ALL">All Actions</option>
              <option value="STORE_SETTINGS_UPDATE_GENERAL">Store Settings (General)</option>
              <option value="STORE_SETTINGS_UPDATE_TAX">Store Settings (Tax)</option>
              <option value="STORE_SETTINGS_UPDATE_SHIPPING">Store Settings (Shipping)</option>
              <option value="STORE_SETTINGS_UPDATE_PAYMENTS">Store Settings (Payments)</option>
              <option value="STAFF_ROLE_UPDATE">Staff Role Updates</option>
              <option value="STAFF_ACCOUNT_DEACTIVATE">Staff Account Deactivations</option>
              <option value="RETURN_STATUS_UPDATE">Return Status Updates</option>
              <option value="COUPON_CREATE">Coupon Creations</option>
              <option value="BANNER_CREATE">Banner Creations</option>
            </select>

            <select
              value={entityFilter}
              onChange={(e) => {
                setEntityFilter(e.target.value);
                setPage(1);
              }}
              className="h-9 px-3 text-xs bg-[#FBFBF9] border border-[#E8E5DF] rounded-xs font-sans text-[#141413] focus:outline-hidden focus:border-[#141413]"
            >
              <option value="ALL">All Entities</option>
              <option value="store_settings">store_settings</option>
              <option value="staff_roles">staff_roles</option>
              <option value="orders">orders</option>
              <option value="order_returns">order_returns</option>
              <option value="coupons">coupons</option>
              <option value="banners">banners</option>
              <option value="inventory">inventory</option>
            </select>
          </div>
        </div>

        {/* Audit Logs Table */}
        <div className="bg-white border border-[#E8E5DF] shadow-xs overflow-hidden">
          <div className="p-5 border-b border-[#E8E5DF] flex items-center justify-between">
            <div>
              <h3 className="font-serif text-lg text-[#141413]">Immutable Security Event Ledger</h3>
              <p className="text-xs text-[#706E6B]">Verified staff actions with exact timestamps and operational payloads</p>
            </div>
            <span className="text-xs text-[#706E6B] font-mono">{totalCount} Total Events</span>
          </div>

          {isLoading ? (
            <div className="p-12 text-center space-y-3">
              <Spinner size="lg" className="mx-auto text-[#141413]" />
              <p className="text-sm text-[#706E6B]">Streaming audit records from database...</p>
            </div>
          ) : logs.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#706E6B]">
              No audit logs matched your query criteria.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-[#FBFBF9] text-[#706E6B] border-b border-[#E8E5DF] uppercase text-[10px] tracking-wider">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Timestamp (IST)</th>
                    <th className="px-5 py-3 font-semibold">Action Performed</th>
                    <th className="px-5 py-3 font-semibold">Operator / Staff Email</th>
                    <th className="px-5 py-3 font-semibold">Target Entity</th>
                    <th className="px-5 py-3 font-semibold text-right">Payload</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8E5DF]">
                  {logs.map((log) => {
                    const isExpanded = expandedLogId === log.id;
                    const dateFormatted = new Date(log.createdAt).toLocaleString('en-IN', {
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                      hour12: true,
                    });

                    return (
                      <React.Fragment key={log.id}>
                        <tr className="hover:bg-[#F4F1EA]/50 transition-colors">
                          <td className="px-5 py-3 font-mono text-[#706E6B] whitespace-nowrap">
                            {dateFormatted}
                          </td>

                          <td className="px-5 py-3">
                            <span className="inline-flex items-center px-2 py-0.5 bg-[#F4F1EA] text-[#141413] border border-[#E8E5DF] rounded-xs font-mono text-[11px] font-semibold">
                              {log.action}
                            </span>
                          </td>

                          <td className="px-5 py-3 font-medium text-[#141413]">
                            {log.staffEmail}
                          </td>

                          <td className="px-5 py-3 font-mono text-[#706E6B]">
                            <span className="font-semibold text-[#141413]">{log.entityType}</span>
                            {log.entityId && <span className="ml-1 text-[11px]">({log.entityId})</span>}
                          </td>

                          <td className="px-5 py-3 text-right">
                            {log.metadata ? (
                              <button
                                type="button"
                                onClick={() => setExpandedLogId(isExpanded ? null : log.id)}
                                className="inline-flex items-center gap-1 text-[11px] text-[#9E8975] hover:text-[#141413] font-medium"
                              >
                                <span>{isExpanded ? 'Hide Payload' : 'View Payload'}</span>
                                {isExpanded ? (
                                  <ChevronUp className="h-3 w-3" />
                                ) : (
                                  <ChevronDown className="h-3 w-3" />
                                )}
                              </button>
                            ) : (
                              <span className="text-[11px] text-[#706E6B]">—</span>
                            )}
                          </td>
                        </tr>

                        {isExpanded && log.metadata && (
                          <tr className="bg-[#141413] text-white">
                            <td colSpan={5} className="p-4 text-xs font-mono">
                              <div className="flex items-center justify-between pb-2 border-b border-[#262624] text-[10px] text-[#9E8975] uppercase tracking-wider mb-2">
                                <span>Audit Event Details: {log.id}</span>
                                <span>JSON Payload</span>
                              </div>
                              <pre className="overflow-x-auto text-[11px] text-[#D4CFCA] leading-relaxed p-2 bg-[#1E1E1C] rounded-xs">
                                {JSON.stringify(log.metadata, null, 2)}
                              </pre>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination */}
          {totalCount > pageSize && (
            <div className="p-4 border-t border-[#E8E5DF]">
              <Pagination
                currentPage={page}
                totalPages={Math.ceil(totalCount / pageSize) || 1}
                totalCount={totalCount}
                pageSize={pageSize}
                onPageChange={setPage}
              />
            </div>
          )}
        </div>
      </div>
    </PermissionGuard>
  );
}
