'use client';

// ==============================================================================
// ELAVIN FASHION HUB — Granular Permission Guard Component
// ==============================================================================

import React from 'react';
import { useStaffAuth } from '../context/StaffAuthContext';
import { AccessDenied } from './AccessDenied';
import type { Permission, StaffRole } from '@/types';
import { Spinner } from '@/components/shared';

interface PermissionGuardProps {
  permission?: Permission;
  roles?: StaffRole[];
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

export function PermissionGuard({
  permission,
  roles,
  children,
  fallback,
}: PermissionGuardProps) {
  const { isStaff, isLoading, hasPermission, hasAnyRole } = useStaffAuth();

  if (isLoading) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  if (!isStaff) {
    return fallback ? (
      <>{fallback}</>
    ) : (
      <AccessDenied
        title="Staff Authorization Required"
        message="Please sign in with a verified Elavin Fashion Hub administrative staff account."
      />
    );
  }

  const hasRoleMatch = roles ? hasAnyRole(roles) : true;
  const hasPermMatch = permission ? hasPermission(permission) : true;

  if (!hasRoleMatch || !hasPermMatch) {
    return fallback ? (
      <>{fallback}</>
    ) : (
      <AccessDenied requiredPermission={permission} />
    );
  }

  return <>{children}</>;
}
