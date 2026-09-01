import type { RoleCode } from '@/features/auth/types/auth.types';

export interface PagePermission {
  exact?: boolean;
  path: string;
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
    requiredPermission: 'APPLICATION_APPROVE',
    roles: STAFF_ROLES,
  },
  {
    path: '/dashboard/achievements/types',
    requiredPermission: 'ACHIEVEMENT_READ',
    roles: ['MAJOR_HEAD', 'SYSTEM_ADMINISTRATOR'],
  },
  {
    path: '/dashboard/achievements/language-normalization',
    requiredPermission: 'ACHIEVEMENT_READ',
    roles: ['MAJOR_HEAD', 'SYSTEM_ADMINISTRATOR'],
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
    roles: ['STUDENT'],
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
    path: '/dashboard/final-results',
    requiredPermission: 'APPLICATION_READ',
  },
  {
    path: '/dashboard/admission-cycles',
    requiredPermission: 'PROGRAM_READ',
    roles: STAFF_ROLES,
  },
  {
    path: '/dashboard/programs',
    requiredPermission: 'PROGRAM_READ',
    roles: STAFF_ROLES,
  },
  {
    path: '/dashboard/profile',
  },
  {
    path: '/dashboard/settings',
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

  // Student specific logic: purely independent of RBAC matrix
  if (isStudent) {
    const studentAllowedPaths = [
      '/dashboard',
      '/dashboard/cycles',
      '/dashboard/achievements',
      '/dashboard/achievements/declare',
      '/dashboard/final-results',
      '/dashboard/profile',
      '/dashboard/settings',
      '/dashboard/my-class',
    ];
    return studentAllowedPaths.some((p) => pathname === p || pathname.startsWith(`${p}/`));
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
  if (!permission.requiredPermission) {
    return true;
  }

  // Pure RBAC for staff roles
  if (Array.isArray(userPermissions)) {
    return userPermissions.includes(permission.requiredPermission);
  }

  return true;
}
