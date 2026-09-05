'use client';

import { useAuthSession } from '@/features/auth/components/auth-session-provider';

export type RbacAction = 'READ' | 'CREATE' | 'UPDATE' | 'DELETE' | 'APPROVE';

export type RbacResource =
  | 'PROGRAM'
  | 'CRITERIA'
  | 'ACHIEVEMENT'
  | 'APPLICATION'
  | 'CYCLE'
  | 'COORDINATOR'
  | 'USER'
  | 'ROLE'
  | 'FACULTY'
  | 'MAJOR'
  | 'REPORT';

export interface ResourceContext {
  facultyCode?: string;
  majorCode?: string;
  ownerId?: string;
  programCode?: string;
  studentId?: string;
}

/**
 * Custom hook providing RBAC and context-aware UI hints.
 * Note: can() is a UX hint for hiding/disabling buttons.
 * Security enforcement is strictly performed by the backend AuthorizationEngine.
 */
export function useRbac() {
  const { user } = useAuthSession();

  const isSystemAdmin = user?.roleCodes?.includes('SYSTEM_ADMINISTRATOR') ?? false;
  const permissions: string[] = user?.permissions ?? [];

  const hasPermission = (permissionCode: string): boolean => {
    if (isSystemAdmin) {
      return true;
    }
    return permissions.includes(permissionCode);
  };

  const hasAnyPermission = (...permissionCodes: string[]): boolean => {
    if (isSystemAdmin) {
      return true;
    }
    return permissionCodes.some((code) => permissions.includes(code));
  };

  const hasAllPermissions = (...permissionCodes: string[]): boolean => {
    if (isSystemAdmin) {
      return true;
    }
    return permissionCodes.every((code) => permissions.includes(code));
  };

  const can = (
    action: RbacAction,
    resource: RbacResource | string,
    context?: ResourceContext,
  ): boolean => {
    if (isSystemAdmin) {
      return true;
    }

    // Check base permission
    if (!hasPermission(`${resource}_${action}`)) {
      return false;
    }

    if (!context || !user) {
      return true;
    }

    // Ownership check for students
    if (user.roleCodes?.includes('STUDENT')) {
      if (context.studentId && context.studentId !== user.id) {
        return false;
      }
      if (context.ownerId && context.ownerId !== user.id) {
        return false;
      }
    }

    // Major scope check for Major Head
    if (user.roleCodes?.includes('MAJOR_HEAD') && context.majorCode) {
      const userMajors = user.majorCodes ?? [];
      if (userMajors.length > 0 && !userMajors.includes(context.majorCode.toUpperCase())) {
        return false;
      }
    }

    // Faculty scope check for Faculty Admin
    if (user.roleCodes?.includes('FACULTY_ADMINISTRATOR') && context.facultyCode) {
      const userFaculties = user.facultyCodes ?? [];
      if (userFaculties.length > 0 && !userFaculties.includes(context.facultyCode.toUpperCase())) {
        return false;
      }
    }

    // Program scope check for Coordinator
    if (user.roleCodes?.includes('KSTN_PROGRAM_COORDINATOR') && context.programCode) {
      const userPrograms = user.programIds ?? [];
      if (userPrograms.length > 0 && !userPrograms.includes(context.programCode.toUpperCase())) {
        return false;
      }
    }

    return true;
  };

  return {
    user,
    isSystemAdmin,
    permissions,
    hasPermission,
    hasAnyPermission,
    hasAllPermissions,
    can,
    canRead: (resource: RbacResource | string, context?: ResourceContext) =>
      can('READ', resource, context),
    canCreate: (resource: RbacResource | string, context?: ResourceContext) =>
      can('CREATE', resource, context),
    canUpdate: (resource: RbacResource | string, context?: ResourceContext) =>
      can('UPDATE', resource, context),
    canDelete: (resource: RbacResource | string, context?: ResourceContext) =>
      can('DELETE', resource, context),
    canApprove: (resource: RbacResource | string, context?: ResourceContext) =>
      can('APPROVE', resource, context),
  };
}
