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

export type RoleCode = (typeof ROLE_CODES)[number];

export function isRoleCode(value: unknown): value is RoleCode {
  return typeof value === 'string' && ROLE_CODES.some((role) => role === value);
}

export interface AuthUserRecord {
  avatarStorageKey?: string;
  avatarUrl?: string;
  createdAt?: string;
  email: string;
  facultyCodes?: string[];
  id: string;
  institutionalCode: string;
  majorCodes?: string[];
  name: string;
  passwordHash?: string;
  programIds?: string[];
  role?: string;
  status: 'ACTIVE' | 'DISABLED';
}

export interface AuthUser {
  avatarUrl?: string | null;
  createdAt: string | null;
  email: string;
  facultyCodes: string[];
  id: string;
  institutionalCode: string;
  majorCodes: string[];
  name: string;
  permissions?: string[];
  programIds: string[];
  roleCodes: RoleCode[];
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
