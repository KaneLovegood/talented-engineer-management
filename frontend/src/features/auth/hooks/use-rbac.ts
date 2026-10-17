'use client';

import { useAuthSession } from '@/features/auth/components/auth-session-provider';

export type RbacAction = 'READ' | 'CREATE' | 'UPDATE' | 'DELETE' | 'APPROVE';

export type RbacResource =
  | 'PROGRAM'
  | 'CRITERIA'
  | 'ACHIEVEMENT'
  | 'PROGRAM_CYCLE'
  | 'COORDINATOR'
  | 'USER'
  | 'ROLE'
  | 'SYSTEM_CONFIG'
  | 'SEO_CONFIG'
  | 'FACULTY'
  | 'MAJOR';

export interface ResourceContext {
  facultyCode?: string;
  majorCode?: string;
  ownerId?: string;
  programCode?: string;
  programId?: string;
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
  const isStudent = user?.roleCodes?.includes('STUDENT') ?? false;
  const permissions: string[] = user?.permissions ?? [];

  const STUDENT_BASE_PERMISSIONS: readonly string[] = [
    'ACHIEVEMENT_READ',
    'ACHIEVEMENT_CREATE',
    'ACHIEVEMENT_UPDATE',
    'ACHIEVEMENT_DELETE',
  ];

  const hasPermission = (permissionCode: string): boolean => {
    if (isSystemAdmin) {
      return true;
    }
    if (isStudent && STUDENT_BASE_PERMISSIONS.includes(permissionCode)) {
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

    // Map APPLICATION and ADMISSION_CYCLE resources to PROGRAM_CYCLE permissions since application reviews belong to program cycle scope
    const targetResource =
      resource === 'APPLICATION' || resource === 'ADMISSION_CYCLE' ? 'PROGRAM_CYCLE' : resource;
    if (!hasPermission(`${targetResource}_${action}`) && !hasPermission(`${resource}_${action}`)) {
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

    // Major scope check
    if (context.majorCode && (user.majorCodes?.length ?? 0) > 0) {
      const userMajors = user.majorCodes ?? [];
      if (!userMajors.includes(context.majorCode.toUpperCase())) {
        return false;
      }
    }

    // Faculty scope check
    if (context.facultyCode && (user.facultyCodes?.length ?? 0) > 0) {
      const userFaculties = user.facultyCodes ?? [];
      if (!userFaculties.includes(context.facultyCode.toUpperCase())) {
        return false;
      }
    }

    // Program scope check
    const targetProgram = context.programId ?? context.programCode;
    if (targetProgram && (user.programIds?.length ?? 0) > 0) {
      const userPrograms = user.programIds ?? [];
      const hasMatch =
        userPrograms.includes(targetProgram) || userPrograms.includes(targetProgram.toUpperCase());
      if (!hasMatch) {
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
