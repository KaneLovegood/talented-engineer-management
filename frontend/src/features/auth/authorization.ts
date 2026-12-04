import type { RoleCode } from '@/features/auth/types/auth.types';

export interface PagePermission {
  exact?: boolean;
  path: string;
  requiredAllPermissions?: readonly string[];
  requiredAnyPermissions?: readonly string[];
  requiredPermission?: string;
  roles?: readonly RoleCode[];
}

export const STAFF_ROLES: readonly RoleCode[] = [
  'SYSTEM_ADMINISTRATOR',
  'MAJOR_HEAD',
  'FACULTY_ADMINISTRATOR',
  'KSTN_PROGRAM_COORDINATOR',
  'ACADEMIC_AFFAIRS_REPRESENTATIVE',
  'SCHOOL_LEADERSHIP',
  'FACULTY_LEADERSHIP_REPRESENTATIVE',
] as const;

// Keep the most specific paths first. This table protects page navigation only;
// NestJS guards and service-level scope checks remain authoritative for data.
// Sidebar, proxy and DashboardRouteBoundary share this single policy so the
// menu and the actual access check cannot drift apart. Unregistered routes
// fail closed, including for SYSTEM_ADMINISTRATOR.
export const PAGE_PERMISSIONS: readonly PagePermission[] = [
  {
    path: '/dashboard/users',
    requiredPermission: 'USER_READ',
    roles: STAFF_ROLES,
  },
  {
    path: '/dashboard/roles',
    requiredPermission: 'ROLE_READ',
    roles: STAFF_ROLES,
  },
  {
    path: '/dashboard/permissions',
    requiredPermission: 'ROLE_READ',
    roles: STAFF_ROLES,
  },
  {
    path: '/dashboard/departments/faculties',
    requiredAnyPermissions: ['PROGRAM_READ', 'FACULTY_READ'],
    roles: STAFF_ROLES,
  },
  {
    path: '/dashboard/departments/majors',
    requiredPermission: 'MAJOR_READ',
    roles: STAFF_ROLES,
  },
  {
    path: '/dashboard/departments/students',
    requiredPermission: 'MAJOR_READ',
    roles: STAFF_ROLES,
  },
  {
    path: '/dashboard/departments',
    requiredAnyPermissions: ['PROGRAM_READ', 'USER_READ', 'FACULTY_READ'],
    roles: STAFF_ROLES,
  },
  {
    path: '/dashboard/coordinators',
    requiredPermission: 'COORDINATOR_READ',
    roles: STAFF_ROLES,
  },
  {
    path: '/dashboard/programs/new',
    requiredPermission: 'PROGRAM_CREATE',
    roles: STAFF_ROLES,
  },
  {
    path: '/dashboard/reviewer-assignments',
    requiredPermission: 'PROGRAM_CYCLE_READ',
    roles: STAFF_ROLES,
  },
  {
    path: '/dashboard/my-class/members',
    roles: ['STUDENT'],
  },
  {
    path: '/dashboard/my-class',
    roles: ['STUDENT'],
  },
  {
    path: '/dashboard/achievements/declare',
    requiredPermission: 'ACHIEVEMENT_CREATE',
    roles: ['STUDENT'],
  },
  {
    path: '/dashboard/achievements',
    requiredPermission: 'ACHIEVEMENT_READ',
    roles: ['STUDENT'],
  },
  {
    path: '/dashboard/cycles',
    roles: ['STUDENT', ...STAFF_ROLES],
  },
  {
    path: '/dashboard/applications',
    roles: ['STUDENT', ...STAFF_ROLES],
  },
  {
    path: '/dashboard/scoring',
    requiredPermission: 'CRITERIA_READ',
    roles: STAFF_ROLES,
  },
  {
    path: '/dashboard/templates',
    requiredPermission: 'CRITERIA_READ',
    roles: STAFF_ROLES,
  },
  {
    path: '/dashboard/admission-cycles/new',
    requiredPermission: 'PROGRAM_CYCLE_CREATE',
    roles: STAFF_ROLES,
  },
  {
    path: '/dashboard/admission-cycles',
    requiredPermission: 'PROGRAM_CYCLE_READ',
    roles: STAFF_ROLES,
  },
  {
    path: '/dashboard/final-results',
    requiredPermission: 'PROGRAM_CYCLE_READ',
    roles: STAFF_ROLES,
  },
  {
    path: '/dashboard/programs',
    requiredPermission: 'PROGRAM_READ',
    roles: STAFF_ROLES,
  },
  {
    path: '/dashboard/system-config/assistant',
    requiredPermission: 'SYSTEM_CONFIG_READ',
    roles: STAFF_ROLES,
  },
  { path: '/dashboard/system-config/appearance', exact: true },
  {
    path: '/dashboard/system-config',
    requiredPermission: 'SYSTEM_CONFIG_READ',
    roles: STAFF_ROLES,
  },
  {
    path: '/dashboard/seo-config',
    requiredPermission: 'SEO_CONFIG_READ',
    roles: STAFF_ROLES,
  },
  {
    path: '/dashboard/notifications',
    roles: ['STUDENT', ...STAFF_ROLES],
  },
  {
    path: '/dashboard/calendar',
    roles: ['STUDENT', ...STAFF_ROLES],
  },
  {
    exact: true,
    path: '/dashboard',
  },
  {
    path: '/dashboard/profile',
  },
  {
    path: '/dashboard/settings',
  },
];

function matchesPage(pathname: string, { exact = false, path }: PagePermission): boolean {
  return pathname === path || (!exact && pathname.startsWith(`${path}/`));
}

export const STUDENT_ALLOWED_PATHS: readonly string[] = [
  '/dashboard',
  '/dashboard/calendar',
  '/dashboard/notifications',
  '/dashboard/cycles',
  '/dashboard/applications',
  '/dashboard/achievements',
  '/dashboard/achievements/declare',
  '/dashboard/my-class',
  '/dashboard/my-class/members',
  '/dashboard/profile',
  '/dashboard/settings',
  '/dashboard/system-config/appearance',
] as const;

/**
 * Determine if a user with the given roleCodes and permissions can view/access a dashboard path.
 * Sinh viên (STUDENT) has dedicated student routes and does not depend on the staff RBAC matrix.
 * Staff routes require holding the designated roles and granular permissions.
 */
export function canAccessDashboardPath(
  roleCodes: readonly RoleCode[] | readonly string[],
  pathname: string,
  userPermissions?: readonly string[] | null,
): boolean {
  if (!roleCodes || roleCodes.length === 0) {
    return false;
  }

  const isStudent = roleCodes.includes('STUDENT');

  // Student specific logic: purely independent of staff RBAC matrix.
  // Students only use dedicated student routes; admin URLs fail closed.
  if (isStudent) {
    return STUDENT_ALLOWED_PATHS.some((p) =>
      p === '/dashboard' ? pathname === p : pathname === p || pathname.startsWith(`${p}/`),
    );
  }

  const permission = PAGE_PERMISSIONS.find((candidate) => matchesPage(pathname, candidate));
  if (!permission) {
    return false;
  }

  // System Administrator full bypass
  if (roleCodes.includes('SYSTEM_ADMINISTRATOR')) {
    return true;
  }

  // If a role restriction is specified, enforce it
  if (permission.roles && permission.roles.length > 0) {
    const hasAllowedRole = roleCodes.some((role) =>
      (permission.roles as readonly string[]).includes(role),
    );
    if (!hasAllowedRole) {
      return false;
    }
  }

  // If no permission gate is required, authenticated staff can access
  if (
    !permission.requiredPermission &&
    !permission.requiredAnyPermissions?.length &&
    !permission.requiredAllPermissions?.length
  ) {
    return true;
  }

  if (!Array.isArray(userPermissions)) {
    return false;
  }

  if (permission.path === '/dashboard/final-results') {
    return (
      userPermissions.includes('PROGRAM_CYCLE_READ') || userPermissions.includes('PROGRAM_APPROVE')
    );
  }

  const hasRequiredPermission =
    !permission.requiredPermission || userPermissions.includes(permission.requiredPermission);
  const hasAllPermissions =
    !permission.requiredAllPermissions?.length ||
    permission.requiredAllPermissions.every((p) => userPermissions.includes(p));
  const hasAnyPermissions =
    !permission.requiredAnyPermissions?.length ||
    permission.requiredAnyPermissions.some((p) => userPermissions.includes(p));

  return hasRequiredPermission && hasAllPermissions && hasAnyPermissions;
}

/**
 * Determine if a user with the given roleCodes can optimistically access a dashboard route
 * before permissions have been loaded (used by proxy middleware for early routing).
 * Full permission-level security is enforced by DashboardRouteBoundary once the session loads.
 */
export function canRoleAccessDashboardPath(
  roleCodes: readonly RoleCode[] | readonly string[],
  pathname: string,
): boolean {
  if (!roleCodes || roleCodes.length === 0) {
    return false;
  }

  const isStudent = roleCodes.includes('STUDENT');

  if (isStudent) {
    return STUDENT_ALLOWED_PATHS.some((p) =>
      p === '/dashboard' ? pathname === p : pathname === p || pathname.startsWith(`${p}/`),
    );
  }

  const permission = PAGE_PERMISSIONS.find((candidate) => matchesPage(pathname, candidate));
  if (!permission) {
    return false;
  }

  if (permission.roles && permission.roles.length > 0) {
    return roleCodes.some((role) => (permission.roles as readonly string[]).includes(role));
  }

  return true;
}
