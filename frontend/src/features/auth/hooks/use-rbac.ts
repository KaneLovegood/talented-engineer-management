'use client';

import { useAuthSession } from '@/features/auth/components/auth-session-provider';

export type RbacAction = 'READ' | 'CREATE' | 'UPDATE' | 'DELETE' | 'APPROVE';

export type RbacResource =
  | 'PROGRAM'
  | 'CRITERIA'
  | 'ACHIEVEMENT'
  | 'APPLICATION'
  | 'COORDINATOR'
  | 'USER'
  | 'ROLE'
  | 'FACULTY'
  | 'MAJOR'
  | 'REPORT';

export function useRbac() {
  const { user } = useAuthSession();

  const isSystemAdmin = user?.roleCodes?.includes('SYSTEM_ADMINISTRATOR') ?? false;
  const permissions: string[] = user?.permissions ?? [];

  const hasPermission = (permissionCode: string): boolean => {
    return permissions.includes(permissionCode);
  };

  const hasAnyPermission = (...permissionCodes: string[]): boolean => {
    return permissionCodes.some((code) => permissions.includes(code));
  };

  const hasAllPermissions = (...permissionCodes: string[]): boolean => {
    return permissionCodes.every((code) => permissions.includes(code));
  };

  const can = (action: RbacAction, resource: RbacResource | string): boolean => {
    return hasPermission(`${resource}_${action}`);
  };

  return {
    user,
    isSystemAdmin,
    permissions,
    hasPermission,
    hasAnyPermission,
    hasAllPermissions,
    can,
    canRead: (resource: RbacResource | string) => can('READ', resource),
    canCreate: (resource: RbacResource | string) => can('CREATE', resource),
    canUpdate: (resource: RbacResource | string) => can('UPDATE', resource),
    canDelete: (resource: RbacResource | string) => can('DELETE', resource),
    canApprove: (resource: RbacResource | string) => can('APPROVE', resource),
  };
}
