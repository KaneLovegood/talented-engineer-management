import { ROLE_CODES, type RoleCode } from '@/features/auth/types/auth.types';

interface PagePermission {
  exact?: boolean;
  path: string;
  roles: readonly RoleCode[];
}

const ALL_AUTHENTICATED_ROLES: readonly RoleCode[] = ROLE_CODES;

const APPLICATION_ROLES = [
  'STUDENT',
  'KSTN_PROGRAM_COORDINATOR',
  'MAJOR_HEAD',
] as const satisfies readonly RoleCode[];

// Keep the most specific paths first. This table protects page navigation only;
// NestJS guards and service-level scope checks remain authoritative for data.
const PAGE_PERMISSIONS: readonly PagePermission[] = [
  {
    path: '/dashboard/users',
    roles: ['SYSTEM_ADMINISTRATOR'],
  },
  {
    path: '/dashboard/coordinators',
    roles: ['MAJOR_HEAD', 'SYSTEM_ADMINISTRATOR'],
  },
  {
    path: '/dashboard/programs/new',
    roles: ['MAJOR_HEAD', 'SYSTEM_ADMINISTRATOR'],
  },
  {
    path: '/dashboard/reviewer-assignments',
    roles: ['MAJOR_HEAD'],
  },
  { path: '/dashboard/achievements', roles: ['STUDENT'] },
  { path: '/dashboard/applications', roles: APPLICATION_ROLES },
  {
    path: '/dashboard/evaluation-criteria',
    roles: ALL_AUTHENTICATED_ROLES,
  },
  { path: '/dashboard/final-results', roles: ALL_AUTHENTICATED_ROLES },
  { path: '/dashboard/programs', roles: ALL_AUTHENTICATED_ROLES },
  { exact: true, path: '/dashboard', roles: ALL_AUTHENTICATED_ROLES },
];

function matchesPage(pathname: string, { exact = false, path }: PagePermission): boolean {
  return pathname === path || (!exact && pathname.startsWith(`${path}/`));
}

export function hasAnyRole(
  roleCodes: readonly RoleCode[],
  allowedRoles: readonly RoleCode[],
): boolean {
  return roleCodes.length === 1 && allowedRoles.includes(roleCodes[0]);
}

export function canAccessDashboardPath(roleCodes: readonly RoleCode[], pathname: string): boolean {
  const permission = PAGE_PERMISSIONS.find((candidate) => matchesPage(pathname, candidate));

  return permission ? hasAnyRole(roleCodes, permission.roles) : false;
}
