export const ROLE_CODES = [
  'STUDENT',
  'SCHOOL_LEADERSHIP',
  'ACADEMIC_AFFAIRS_REPRESENTATIVE',
  'KSTN_PROGRAM_COORDINATOR',
  'MAJOR_HEAD',
  'FACULTY_LEADERSHIP_REPRESENTATIVE',
  'FACULTY_ADMINISTRATOR',
  'SYSTEM_ADMINISTRATOR',
] as const;

export type SystemRoleCode = (typeof ROLE_CODES)[number];
export type RoleCode = SystemRoleCode | (string & {});

export interface AuthUser {
  avatarUrl?: string | null;
  createdAt: string | null;
  email: string;
  permissionGrants?: string[];
  permissionRevocations?: string[];
  facultyCodes: string[];
  id: string;
  institutionalCode: string;
  majorCodes: string[];
  name: string;
  permissions?: string[];
  programIds: string[];
  roleCodes: RoleCode[];
}

export interface LoginInput {
  captchaToken?: string;
  identifier: string;
  password: string;
}

export interface AuthResponse {
  user: AuthUser;
}

export function isSystemRoleCode(value: unknown): value is SystemRoleCode {
  return typeof value === 'string' && (ROLE_CODES as readonly string[]).includes(value);
}

export function isRoleCode(value: unknown): value is RoleCode {
  return typeof value === 'string' && /^[A-Z][A-Z0-9_]{1,63}$/.test(value);
}

export function assertAuthUser(value: unknown): asserts value is AuthUser {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('Invalid authenticated user response.');
  }

  const user = value as Partial<Record<keyof AuthUser, unknown>>;
  const hasValidIdentity = typeof user.id === 'string' && user.id.trim().length > 0;
  const hasExactlyOneDatabaseRole =
    Array.isArray(user.roleCodes) && user.roleCodes.length === 1 && isRoleCode(user.roleCodes[0]);
  const hasValidStrings = [user.email, user.institutionalCode, user.name].every(
    (field) => typeof field === 'string',
  );
  const hasValidScopes = [user.facultyCodes, user.majorCodes, user.programIds].every(
    (scope) => Array.isArray(scope) && scope.every((code) => typeof code === 'string'),
  );
  const hasValidCreatedAt = user.createdAt === null || typeof user.createdAt === 'string';

  if (
    !hasValidIdentity ||
    !hasExactlyOneDatabaseRole ||
    !hasValidStrings ||
    !hasValidScopes ||
    !hasValidCreatedAt
  ) {
    throw new Error('Authenticated user identity or role is invalid.');
  }
}
