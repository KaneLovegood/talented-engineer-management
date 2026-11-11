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
    requiredPermission: 'FACULTY_READ',
    roles: STAFF_ROLES,
  },
  {
    path: '/dashboard/departments/majors',
    requiredPermission: 'USER_READ',
    requiredAllPermissions: ['MAJOR_READ'],
    roles: STAFF_ROLES,
  },
  {
    path: '/dashboard/departments',
    requiredAnyPermissions: ['FACULTY_READ', 'USER_READ'],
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
 * Student-only pages remain role gated; pages with explicit permissions also
 * honor account-level grants and revocations from the resolved permission set.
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

  // System Administrator full bypass
  if (roleCodes.includes('SYSTEM_ADMINISTRATOR')) {
    return true;
  }

  const requiredPermissions = [
    ...(permission.requiredPermission ? [permission.requiredPermission] : []),
    ...(permission.requiredAllPermissions ?? []),
  ];
  const hasRequiredPermission = Array.isArray(userPermissions)
    ? (permission.path === '/dashboard/final-results'
        ? userPermissions.includes('PROGRAM_CYCLE_READ') ||
          userPermissions.includes('PROGRAM_APPROVE')
        : requiredPermissions.every((required) => userPermissions.includes(required))) &&
      (!permission.requiredAnyPermissions?.length ||
        permission.requiredAnyPermissions.some((required) => userPermissions.includes(required)))
    : requiredPermissions.length === 0 && !permission.requiredAnyPermissions?.length;

  if (!hasRequiredPermission) {
    return false;
  }

  const hasAllowedRole =
    !permission.roles?.length ||
    roleCodes.some((role) => (permission.roles as readonly string[]).includes(role));
  const hasPermissionGate = [
    permission.requiredPermission,
    permission.requiredAllPermissions?.length,
    permission.requiredAnyPermissions?.length,
  ].some(Boolean);
  // A direct account permission may grant a registered page to another base role.
  return hasAllowedRole || hasPermissionGate;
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

  const permission = PAGE_PERMISSIONS.find((candidate) => matchesPage(pathname, candidate));
  if (!permission) {
    return false;
  }

  const hasAllowedRole =
    !permission.roles?.length ||
    roleCodes.some((role) => (permission.roles as readonly string[]).includes(role));
  const hasPermissionGate = [
    permission.requiredPermission,
    permission.requiredAllPermissions?.length,
    permission.requiredAnyPermissions?.length,
  ].some(Boolean);
  // The proxy only knows the token's role. Let registered permission pages
  // reach DashboardRouteBoundary, which checks the account's resolved grants.
  return hasAllowedRole || hasPermissionGate;
}
