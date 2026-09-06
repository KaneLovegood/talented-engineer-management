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
    requiredPermission: 'PROGRAM_CYCLE_APPROVE',
  },
  {
    path: '/dashboard/achievements/types',
    requiredPermission: 'ACHIEVEMENT_READ',
  },
  {
    path: '/dashboard/achievements/language-normalization',
    requiredPermission: 'ACHIEVEMENT_READ',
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
    roles: ['STUDENT'],
  },
  {
    path: '/dashboard/scoring',
    requiredPermission: 'CRITERIA_READ',
  },
  {
    path: '/dashboard/admission-cycles',
    requiredPermission: 'PROGRAM_CYCLE_READ',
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

  const isStudentPortalRoute =
    pathname === '/dashboard/applications' ||
    pathname.startsWith('/dashboard/applications/') ||
    pathname === '/dashboard/cycles' ||
    pathname.startsWith('/dashboard/cycles/') ||
    pathname === '/dashboard/achievements' ||
    pathname.startsWith('/dashboard/achievements/declare') ||
    (pathname.startsWith('/dashboard/achievements') &&
      !pathname.startsWith('/dashboard/achievements/types') &&
      !pathname.startsWith('/dashboard/achievements/language-normalization'));

  // Non-students cannot access student portal under any circumstance (even System Admin)
  if (!isStudent && isStudentPortalRoute) {
    return false;
  }

  // Student specific logic: purely independent of RBAC matrix, restricted to student portal
  if (isStudent) {
    const studentAllowedPaths = [
      '/dashboard',
      '/dashboard/cycles',
      '/dashboard/applications',
      '/dashboard/achievements',
    ];
    return studentAllowedPaths.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  }

  const permission = PAGE_PERMISSIONS.find((candidate) => matchesPage(pathname, candidate));
  if (!permission) {
    return false;
  }

  // If a role restriction is explicitly specified (e.g. STUDENT only), enforce it
  if (permission.roles && permission.roles.length > 0) {
    const hasAllowedRole = roleCodes.some((r) =>
      (permission.roles as readonly string[]).includes(r),
    );
    if (!hasAllowedRole) {
      return false;
    }
  }

  // System Administrator full bypass for staff pages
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

  // When userPermissions is undefined (e.g. Next.js proxy/middleware early check where JWT only contains role),
  // allow staff into the page so client-side RBAC and backend API guards can evaluate exact permissions.
  return true;
}
