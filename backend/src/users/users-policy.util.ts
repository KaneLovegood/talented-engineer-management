import type { Model } from 'mongoose';

import {
  type AuthUser,
  type AuthUserRecord,
  isSystemRoleCode,
  type RoleCode,
  type SystemRoleCode,
} from '../auth/auth.types';
import type { AuthUserDocument } from '../auth/schemas/auth-user.schema';
import type { RoleDocument } from '../auth/schemas/role.schema';
import { SYSTEM_PERMISSIONS } from '../auth/system-permissions.data';
import { ForbiddenDomainError, ValidationDomainError } from '../common/errors/domain.error';
import { ErrorCode } from '../common/errors/error-code';
import type { UserResponse } from './users.service';
import type { CoordinatorHelperDeps } from './users-coordinator.helper';

const ROLE_ASSIGNMENT_AUTHORITY: Record<SystemRoleCode, number> = {
  SYSTEM_ADMINISTRATOR: 100,
  SCHOOL_LEADERSHIP: 80,
  ACADEMIC_AFFAIRS_REPRESENTATIVE: 70,
  FACULTY_LEADERSHIP_REPRESENTATIVE: 60,
  FACULTY_ADMINISTRATOR: 50,
  MAJOR_HEAD: 40,
  KSTN_PROGRAM_COORDINATOR: 30,
  STUDENT: 0,
};

function getRoleAuthority(roleCode: string): number {
  if (isSystemRoleCode(roleCode)) {
    return ROLE_ASSIGNMENT_AUTHORITY[roleCode];
  }
  return 35;
}

export function sanitizeUserRecord(user: AuthUserRecord): UserResponse {
  return {
    createdAt: user.createdAt ?? new Date().toISOString(),
    permissionGrants: user.permissionGrants ?? [],
    permissionRevocations: user.permissionRevocations ?? [],
    email: user.email,
    facultyCodes: user.facultyCodes ?? [],
    id: user.id,
    institutionalCode: user.institutionalCode,
    majorCodes: user.majorCodes ?? [],
    name: user.name,
    programIds: user.programIds ?? [],
    role: user.role ?? 'STUDENT',
    status: user.status,
  };
}

export async function assertAssignableRoleExistsAndActive(
  roleModel: Model<RoleDocument> | undefined,
  role: string,
): Promise<void> {
  if (isSystemRoleCode(role)) {
    return;
  }
  if (!roleModel || typeof roleModel.findOne !== 'function') {
    throw new ValidationDomainError(
      ErrorCode.VALIDATION_FAILED,
      'Vai trò không tồn tại hoặc đang ngừng hoạt động.',
    );
  }
  const query = roleModel.findOne({ code: role, status: 'ACTIVE' });
  const roleDoc =
    query && typeof (query as any).lean === 'function' ? await query.lean() : await query;
  if (!roleDoc) {
    throw new ValidationDomainError(
      ErrorCode.VALIDATION_FAILED,
      'Vai trò không tồn tại hoặc đang ngừng hoạt động.',
    );
  }
}

export function assertNonSystemRoleAssignment(role: string): void {
  if (role !== 'STUDENT') {
    throw new ForbiddenDomainError(
      ErrorCode.PERMISSION_DENIED,
      'Chỉ Quản trị viên hệ thống mới có thể tạo tài khoản với vai trò nhân sự hoặc quản trị.',
    );
  }
}

export function assertRoleAssignmentAllowed(
  user: AuthUser,
  currentRole: string,
  nextRole: RoleCode,
): void {
  if (user.roleCodes.includes('SYSTEM_ADMINISTRATOR')) {
    return;
  }

  const actorAuthority = user.roleCodes.reduce(
    (highest, roleCode) => Math.max(highest, getRoleAuthority(roleCode)),
    -1,
  );
  const currentAuthority = getRoleAuthority(currentRole);
  const nextAuthority = getRoleAuthority(nextRole);

  if (
    nextRole === 'SYSTEM_ADMINISTRATOR' ||
    nextRole === 'STUDENT' ||
    actorAuthority <= currentAuthority ||
    actorAuthority <= nextAuthority
  ) {
    throw new ForbiddenDomainError(
      ErrorCode.PERMISSION_DENIED,
      'Bạn chỉ có thể phân công vai trò nhân sự cấp dưới trong phạm vi khoa/ngành được quản lý.',
    );
  }
}

export function assertPermissionOverridesAllowed(
  user: AuthUser,
  targetRole: string,
  grants: string[] | undefined,
  revocations: string[] | undefined,
  existingGrants: string[],
): void {
  if (
    (grants === undefined && revocations === undefined) ||
    user.roleCodes.includes('SYSTEM_ADMINISTRATOR')
  ) {
    return;
  }

  const ownPermissions = new Set(user.permissions ?? []);
  const knownPermissions = new Set(SYSTEM_PERMISSIONS.map((permission) => permission.code));
  const existing = new Set(existingGrants);
  const actorAuthority = user.roleCodes.reduce(
    (highest, roleCode) => Math.max(highest, getRoleAuthority(roleCode)),
    -1,
  );
  const targetAuthority = getRoleAuthority(targetRole);
  if (targetAuthority > actorAuthority) {
    throw new ForbiddenDomainError(
      ErrorCode.PERMISSION_DENIED,
      'Bạn chỉ có thể phân bổ quyền trong phạm vi vai trò của chính mình hoặc thấp hơn.',
    );
  }

  const requestedGrants = grants ?? [...existing];
  const hasInvalidGrant = requestedGrants.some(
    (permission) =>
      !knownPermissions.has(permission) ||
      (!ownPermissions.has(permission) && !existing.has(permission)),
  );
  const hasInvalidRevocation = (revocations ?? []).some(
    (permission) => !knownPermissions.has(permission),
  );
  if (hasInvalidGrant || hasInvalidRevocation) {
    throw new ForbiddenDomainError(
      ErrorCode.PERMISSION_DENIED,
      'Quyền ghi đè không hợp lệ hoặc bạn không được phép gán quyền này.',
    );
  }
}

export async function searchShareStaffUsers(authUserModel: Model<AuthUserDocument>, q?: string) {
  const trimmed = (q || '').trim();
  if (!trimmed) {
    return { items: [] };
  }

  const regex = new RegExp(trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');

  const users = await authUserModel
    .find({
      role: { $in: ['MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR'] },
      $or: [{ name: regex }, { institutionalCode: regex }, { institutionalEmail: regex }],
    })
    .select({
      _id: 1,
      name: 1,
      institutionalCode: 1,
      institutionalEmail: 1,
      role: 1,
    })
    .limit(15)
    .lean()
    .exec();

  return {
    items: users.map((u) => ({
      id: u._id.toString(),
      institutionalCode: u.institutionalCode,
      name: u.name,
      email: u.institutionalEmail,
      role: u.role,
    })),
  };
}

export async function executeGetCreationOptions(deps: CoordinatorHelperDeps, user: AuthUser) {
  const canManage =
    user.permissions?.some((p) =>
      [
        'COORDINATOR_READ',
        'COORDINATOR_CREATE',
        'COORDINATOR_UPDATE',
        'USER_READ',
        'USER_CREATE',
      ].includes(p),
    ) ?? false;

  if (!canManage && !user.roleCodes.includes('SYSTEM_ADMINISTRATOR')) {
    throw new ForbiddenDomainError(
      ErrorCode.FORBIDDEN_ACTION,
      'Bạn không có quyền truy cập tùy chọn này.',
    );
  }

  const isAllScope =
    (await deps.hasAllScope(user, 'COORDINATOR_READ')) ||
    (await deps.hasAllScope(user, 'COORDINATOR_CREATE')) ||
    (await deps.hasAllScope(user, 'USER_READ'));

  const [faculties, majors, programs, ruleSets, availableUsers] = await Promise.all([
    deps.programsService.findFacultiesForCoordinator(isAllScope, user.facultyCodes),
    deps.programsService.findMajorsForCoordinator(isAllScope, user.facultyCodes, user.majorCodes),
    deps.programsService.findProgramsForCoordinatorOptions(
      isAllScope,
      user.facultyCodes,
      user.majorCodes,
    ),
    deps.scoringService.findRuleSetsForCoordinatorOptions(
      isAllScope,
      user.facultyCodes,
      user.majorCodes,
      user.id,
    ),
    deps.authUserModel
      .find({
        role: {
          $in: [
            'FACULTY_ADMINISTRATOR',
            'FACULTY_LEADERSHIP_REPRESENTATIVE',
            'MAJOR_HEAD',
            'KSTN_PROGRAM_COORDINATOR',
            'ACADEMIC_AFFAIRS_REPRESENTATIVE',
          ],
        },
        ...(!isAllScope
          ? {
              $or: [
                ...(user.facultyCodes.length ? [{ facultyCodes: { $in: user.facultyCodes } }] : []),
                ...(user.majorCodes.length ? [{ majorCodes: { $in: user.majorCodes } }] : []),
              ],
            }
          : {}),
      })
      .select({
        _id: 1,
        name: 1,
        institutionalCode: 1,
        institutionalEmail: 1,
        majorCodes: 1,
        facultyCodes: 1,
        role: 1,
      })
      .sort({ name: 1 })
      .lean()
      .exec(),
  ]);

  return {
    availableUsers: availableUsers.map((u) => ({
      id: u._id.toString(),
      name: u.name,
      code: u.institutionalCode,
      email: u.institutionalEmail,
      majorCodes: u.majorCodes ?? [],
      role: u.role,
    })),
    faculties: faculties.map((f) => ({ code: f.code, name: f.name })),
    majors: majors.map((m) => ({
      code: m.code,
      facultyCode: m.facultyCode,
      name: m.name,
    })),
    programs: programs.map((p) => ({
      code: p.code,
      facultyCode: p.facultyCode,
      id: p._id.toString(),
      majorCode: p.majorCode,
      name: p.name,
    })),
    ruleSets: ruleSets.map((rs) => ({
      id: rs._id,
      majorCode: rs.majorCode,
      name: rs.name,
      entryCohortCode: rs.entryCohortCode,
    })),
  };
}
