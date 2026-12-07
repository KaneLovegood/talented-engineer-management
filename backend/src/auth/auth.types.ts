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

export const CUSTOM_ROLE_CODE_REGEX = /^[A-Z][A-Z0-9_]{1,63}$/;

export function isSystemRoleCode(value: unknown): value is SystemRoleCode {
  return typeof value === 'string' && (ROLE_CODES as readonly string[]).includes(value);
}

export function isRoleCode(value: unknown): value is RoleCode {
  return typeof value === 'string' && CUSTOM_ROLE_CODE_REGEX.test(value);
}

export interface AuthUserRecord {
  avatarStorageKey?: string | null;
  avatarUrl?: string | null;
  createdAt?: string;
  permissionGrants?: string[];
  permissionRevocations?: string[];
  /** @deprecated Alias of `institutionalEmail` — prefer the canonical field. */
  email: string;
  /** Canonical email; `email` mirrors this value for backward compatibility. */
  institutionalEmail?: string;
  /** Alias of `name` (canonical) for backward compatibility. */
  displayName?: string;
  facultyCodes?: string[];
  id: string;
  institutionalCode: string;
  majorCodes?: string[];
  name: string;
  passwordHash?: string;
  programIds?: string[];
  /** @deprecated Single-role alias — prefer `roleCodes`. */
  role?: string;
  /** Canonical multi-role view; mirrors `role` when only one role exists. */
  roleCodes?: RoleCode[];
  status: 'ACTIVE' | 'DISABLED';
}

export interface AuthUser {
  avatarUrl?: string | null;
  createdAt: string | null;
  /** @deprecated Alias of `institutionalEmail` — prefer the canonical field. */
  email: string;
  /** Canonical email; `email` mirrors this value for backward compatibility. */
  institutionalEmail?: string;
  /** Alias of `name` (canonical) for backward compatibility. */
  displayName?: string;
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
  /** @deprecated Single-role alias (first entry of `roleCodes`) — prefer `roleCodes`. */
  role?: RoleCode;
}

export interface JwtPayload {
  authVersion: number;
  role: RoleCode;
  sessionId: string;
  sub: string;
  tokenType: 'access' | 'refresh';
}

export interface UploadedAvatarFile {
  mimetype: string;
  originalname: string;
  path: string;
  size: number;
}
