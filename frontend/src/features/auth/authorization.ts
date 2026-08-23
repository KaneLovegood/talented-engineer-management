import type { RoleCode } from '@/features/auth/types/auth.types';

export interface PagePermission {
  exact?: boolean;
  path: string;
  requiredPermission?: string;
  roles?: readonly RoleCode[];
}

// Keep the most specific paths first. This table protects page navigation only;
// NestJS guards and service-level scope checks remain authoritative for data.
export const PAGE_PERMISSIONS: readonly PagePermission[] = [
  {
    path: '/dashboard/users',
    requiredPermission: 'USER_READ',
  },
  {
    path: '/dashboard/roles',
    requiredPermission: 'ROLE_READ',
  },
  {
    path: '/dashboard/permissions',
    requiredPermission: 'ROLE_READ',
  },
  {
    path: '/dashboard/coordinators',
    requiredPermission: 'COORDINATOR_READ',
  },
  {
    path: '/dashboard/programs/new',
    requiredPermission: 'PROGRAM_CREATE',
  },
  {
    path: '/dashboard/reviewer-assignments',
    requiredPermission: 'APPLICATION_APPROVE',
  },
  {
    path: '/dashboard/achievements',
    requiredPermission: 'ACHIEVEMENT_READ',
    roles: ['STUDENT'],
  },
  {
    path: '/dashboard/applications',
    requiredPermission: 'APPLICATION_READ',
  },
  {
    path: '/dashboard/evaluation-criteria',
    requiredPermission: 'CRITERIA_READ',
  },
  {
    path: '/dashboard/final-results',
    requiredPermission: 'APPLICATION_READ',
  },
  {
    path: '/dashboard/programs',
    requiredPermission: 'PROGRAM_READ',
  },
  {
    exact: true,
    path: '/dashboard',
  },
];

function matchesPage(pathname: string, { exact = false, path }: PagePermission): boolean {
  return pathname === path || (!exact && pathname.startsWith(`${path}/`));
}

/**
 * Determine if a user with the given roleCodes and permissions can view/access a dashboard path.
 * Checks dynamic RBAC permissions from the database, and specific role restrictions if defined.
 */
export function canAccessDashboardPath(
  roleCodes: readonly RoleCode[] | readonly string[],
  pathname: string,
  userPermissions?: readonly string[] | null,
): boolean {
  if (!roleCodes || roleCodes.length === 0) {
    return false;
  }

  const permission = PAGE_PERMISSIONS.find((candidate) => matchesPage(pathname, candidate));
  if (!permission) {
    return false;
  }

  // If a role restriction is specified (e.g. Thành tích sinh viên dành riêng cho STUDENT)
  if (permission.roles && permission.roles.length > 0) {
    const hasAllowedRole = roleCodes.some((r) =>
      (permission.roles as readonly string[]).includes(r),
    );
    if (!hasAllowedRole) {
      return false;
    }
  }

  // If no requiredPermission (e.g. /dashboard overview), any authenticated user with a valid role can access
  if (!permission.requiredPermission) {
    return true;
  }

  // Pure RBAC: check if userPermissions includes requiredPermission
  if (Array.isArray(userPermissions)) {
    return userPermissions.includes(permission.requiredPermission);
  }

  return true;
}
