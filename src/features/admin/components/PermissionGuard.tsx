'use client';

// ==============================================================================
// ELAVIN FASHION HUB — Granular Permission Guard Component (Default-Deny)
// ==============================================================================

import React from 'react';
import { useStaffAuth } from '../context/StaffAuthContext';
import { AccessDenied } from './AccessDenied';
import type { Permission, StaffRole } from '@/types';
import { hasAnyStrictPermission } from '@/lib/rbac/admin-permissions';
import { Spinner } from '@/components/shared';

interface PermissionGuardProps {
  permission?: Permission;
  anyPermissions?: readonly Permission[];
  roles?: StaffRole[];
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

export function PermissionGuard({
  permission,
  anyPermissions,
  roles,
  children,
  fallback,
}: PermissionGuardProps) {
  const { staffIdentity, isStaff, isSuperAdmin, isLoading, hasPermission, hasAnyRole } = useStaffAuth();

  if (isLoading) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  if (!isStaff || !staffIdentity) {
    return fallback ? (
      <>{fallback}</>
    ) : (
      <AccessDenied
        title="Staff Authorization Required"
        message="Please sign in with a verified Elavin Fashion Hub administrative staff account."
      />
    );
  }

  if (isSuperAdmin) {
    return <>{children}</>;
  }

  const hasExplicitRequirement =
    Boolean(permission) ||
    Boolean(anyPermissions && anyPermissions.length > 0) ||
    Boolean(roles && roles.length > 0);

  // DEFAULT-DENY: A guard with no explicit permission/role requirement denies non-SuperAdmin staff.
  if (!hasExplicitRequirement) {
    return fallback ? (
      <>{fallback}</>
    ) : (
      <AccessDenied />
    );
  }

  const hasRoleMatch = roles && roles.length > 0 ? hasAnyRole(roles) : true;
  const hasPermMatch = permission
    ? hasPermission(permission)
    : anyPermissions && anyPermissions.length > 0
      ? hasAnyStrictPermission(staffIdentity, anyPermissions)
      : true;

  if (!hasRoleMatch || !hasPermMatch) {
    const label = permission || anyPermissions?.join(' or ');
    return fallback ? (
      <>{fallback}</>
    ) : (
      <AccessDenied requiredPermission={label} />
    );
  }

  return <>{children}</>;
}
