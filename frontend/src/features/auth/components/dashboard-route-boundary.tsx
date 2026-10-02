'use client';

import { notFound, usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

import { canAccessDashboardPath } from '@/features/auth/authorization';
import type { RoleCode } from '@/features/auth/types/auth.types';

interface DashboardRouteBoundaryProps {
  children: ReactNode;
  permissions?: readonly string[];
  roleCodes: readonly RoleCode[];
}

/**
 * Shared deny-by-default route gate for the dashboard.
 * Mounted after session authentication but before any page component, so a
 * denied route never mounts its component, never initializes React Query and
 * never fires API requests. Sidebar and proxy reuse the same policy table.
 */
export function DashboardRouteBoundary({
  children,
  permissions,
  roleCodes,
}: DashboardRouteBoundaryProps) {
  const pathname = usePathname();

  if (!canAccessDashboardPath(roleCodes, pathname, permissions)) {
    notFound();
  }

  return <>{children}</>;
}
