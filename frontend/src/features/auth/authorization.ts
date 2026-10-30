import type { RoleCode } from '@/features/auth/types/auth.types';

export interface PagePermission {
  exact?: boolean;
  path: string;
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
    requiredPermission: 'FACULTY_READ',
    roles: STAFF_ROLES,
  },
  {
    path: '/dashboard/departments/majors',
    requiredPermission: 'MAJOR_READ',
    roles: STAFF_ROLES,
  },
  {
    path: '/dashboard/departments',
    requiredAnyPermissions: ['FACULTY_READ', 'MAJOR_READ'],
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
    roles: ['STUDENT'],
  },
  {
    path: '/dashboard/achievements',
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

/**
 * Determine if a user with the given roleCodes and permissions can view/access a dashboard path.
 * Sinh viên (STUDENT) has independent student-only access without depending on RBAC matrix.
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

  // Student specific logic: purely independent of RBAC matrix.
  // Students only use dedicated student routes; admin URLs fail closed.
  if (isStudent) {
    const studentAllowedPaths = [
      '/dashboard',
      '/dashboard/notifications',
      '/dashboard/profile',
      '/dashboard/settings',
      '/dashboard/cycles',
      '/dashboard/applications',
      '/dashboard/achievements',
      '/dashboard/achievements/declare',
      '/dashboard/my-class',
      '/dashboard/my-class/members',
    ];
    return studentAllowedPaths.some((p) =>
      p === '/dashboard' ? pathname === p : pathname === p || pathname.startsWith(`${p}/`),
    );
  }

  const permission = PAGE_PERMISSIONS.find((candidate) => matchesPage(pathname, candidate));
  if (!permission) {
    return false;
  }

  // If a role restriction is specified
  if (permission.roles && permission.roles.length > 0) {
    const hasAllowedRole = roleCodes.some((r) =>
      (permission.roles as readonly string[]).includes(r),
    );
    if (!hasAllowedRole) {
      return false;
    }
  }

  // System Administrator full bypass
  if (roleCodes.includes('SYSTEM_ADMINISTRATOR')) {
    return true;
  }

  // If no requiredPermission, authenticated staff can access
  if (!permission.requiredPermission && !permission.requiredAnyPermissions?.length) {
    return true;
  }

  // Pure RBAC for staff roles
  if (Array.isArray(userPermissions)) {
    if (permission.path === '/dashboard/final-results') {
      return (
        userPermissions.includes('PROGRAM_CYCLE_READ') ||
        userPermissions.includes('PROGRAM_APPROVE')
      );
    }
    if (permission.requiredAnyPermissions?.length) {
      return permission.requiredAnyPermissions.some((required) =>
        userPermissions.includes(required),
      );
    }
    return Boolean(
      permission.requiredPermission && userPermissions.includes(permission.requiredPermission),
    );
  }

  return false;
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
    const studentAllowedPaths = [
      '/dashboard',
      '/dashboard/notifications',
      '/dashboard/profile',
      '/dashboard/settings',
      '/dashboard/cycles',
      '/dashboard/applications',
      '/dashboard/achievements',
      '/dashboard/achievements/declare',
      '/dashboard/my-class',
      '/dashboard/my-class/members',
    ];
    return studentAllowedPaths.some((p) =>
      p === '/dashboard' ? pathname === p : pathname === p || pathname.startsWith(`${p}/`),
    );
  }

  const permission = PAGE_PERMISSIONS.find((candidate) => matchesPage(pathname, candidate));
  if (!permission) {
    return false;
  }

  // If a role restriction is specified
  if (permission.roles && permission.roles.length > 0) {
    return roleCodes.some((r) => (permission.roles as readonly string[]).includes(r));
  }

  return true;
}
