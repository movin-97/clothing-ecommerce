'use client';

// ==============================================================================
// ELAVIN FASHION HUB — Controlled Admin Access Denied Route
// Exempt from route-permission guard to guarantee zero redirect loops.
// ==============================================================================

import React, { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { AccessDenied } from '@/features/admin';

function AccessDeniedContent() {
  const searchParams = useSearchParams();
  const fromPath = searchParams.get('from');
  const required = searchParams.get('required');

  return (
    <AccessDenied
      title="Access Restricted"
      message={
        fromPath
          ? `Your current staff permissions do not allow access to ${fromPath}. Contact a Super Administrator if you require access to this module.`
          : 'Your staff role does not possess the operational permissions required to access this module.'
      }
      requiredPermission={required ? required.split(',').join(' or ') : undefined}
    />
  );
}

export default function AdminAccessDeniedPage() {
  return (
    <Suspense fallback={<AccessDenied />}>
      <AccessDeniedContent />
    </Suspense>
  );
}
