import { ForbiddenException, Injectable } from '@nestjs/common';

import type { AuthUser } from '../../auth/auth.types';
import type { ScoringRuleSetEntity } from '../schemas/scoring-set.schema';

export const DEFAULT_ROLE_LABELS: Record<string, string> = {
  STUDENT: 'Sinh viên',
  SCHOOL_LEADERSHIP: 'Ban giám hiệu',
  ACADEMIC_AFFAIRS_REPRESENTATIVE: 'Phòng Đào tạo',
  KSTN_PROGRAM_COORDINATOR: 'Người phụ trách chương trình',
  MAJOR_HEAD: 'Chủ nhiệm ngành',
  FACULTY_LEADERSHIP_REPRESENTATIVE: 'Lãnh đạo Khoa',
  FACULTY_ADMINISTRATOR: 'Giáo vụ Khoa',
  SYSTEM_ADMINISTRATOR: 'Quản trị viên hệ thống',
};

export const COLLABORATIVE_SCORING_ROLES = ['MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR'] as const;
export const READ_ONLY_SCORING_ROLES = [
  'SCHOOL_LEADERSHIP',
  'ACADEMIC_AFFAIRS_REPRESENTATIVE',
  'FACULTY_LEADERSHIP_REPRESENTATIVE',
  'FACULTY_ADMINISTRATOR',
] as const;

export function isCollaborativeScoringUser(user: Pick<AuthUser, 'roleCodes'>): boolean {
  if (user.roleCodes.includes('STUDENT')) {
    return false;
  }
  return user.roleCodes.some((roleCode) =>
    (COLLABORATIVE_SCORING_ROLES as readonly string[]).includes(roleCode),
  );
}

export interface RuleSetPermissions {
  isOwner: boolean;
  canEdit: boolean;
  canComment: boolean;
  canManageSharing: boolean;
  canRequestAccess: boolean;
}

export interface EvaluateRuleSetPermissionOptions {
  isWithinPublicationScope?: boolean;
}

function getDirectCoordinatorRole(
  allowedCoordinatorIds: ScoringRuleSetEntity['allowedCoordinatorIds'] | undefined,
  primaryUserId: string,
  effectiveUserId: string,
  userCode: string,
): number {
  if (!Array.isArray(allowedCoordinatorIds)) {
    return 0;
  }
  let directRole = 0;
  for (const item of allowedCoordinatorIds) {
    if (typeof item === 'object' && item !== null) {
      const entry = item as { code?: unknown; role?: unknown };
      if (userCode && typeof entry.code === 'string' && entry.code.trim() === userCode) {
        directRole = Math.max(directRole, Number(entry.role) || 0);
      }
    } else if (
      typeof item === 'string' &&
      ((Boolean(primaryUserId) && item === primaryUserId) ||
        (Boolean(effectiveUserId) && item === effectiveUserId) ||
        (Boolean(userCode) && item.trim() === userCode))
    ) {
      // Tương thích ngược: phần tử chuỗi cũ mặc định xem như role 3 (Editor/Coordinator)
      directRole = Math.max(directRole, 3);
    }
  }
  return directRole;
}

function hasCodeMatch(codes: string[] | undefined, userCode: string): boolean {
  return (
    Boolean(userCode) &&
    Array.isArray(codes) &&
    codes.some((code) => typeof code === 'string' && code.trim() === userCode)
  );
}

function buildPermissions(overrides?: Partial<RuleSetPermissions>): RuleSetPermissions {
  return {
    isOwner: false,
    canEdit: false,
    canComment: false,
    canManageSharing: false,
    canRequestAccess: false,
    ...overrides,
  };
}

/**
 * Đánh giá quyền tương tác chi tiết với bộ tiêu chí theo vai trò và mô hình chia sẻ theo phạm vi.
 */
export function evaluateRuleSetPermissions(
  user: AuthUser,
  ruleSet: ScoringRuleSetEntity,
  options?: EvaluateRuleSetPermissionOptions,
): RuleSetPermissions {
  if (user.roleCodes.includes('STUDENT')) {
    return buildPermissions();
  }

  const userId = (user as { userId?: string }).userId ?? user.id;
  if (Boolean(userId) && userId === ruleSet.ownerMajorHeadId) {
    return buildPermissions({
      isOwner: true,
      canEdit: true,
      canComment: true,
      canManageSharing: true,
    });
  }
  if (user.roleCodes.includes('SYSTEM_ADMINISTRATOR')) {
    return buildPermissions({ canEdit: true, canComment: true, canManageSharing: true });
  }
  if (!isCollaborativeScoringUser(user)) {
    return buildPermissions();
  }

  const userCode = (user.institutionalCode ?? '').trim();
  const directRole = getDirectCoordinatorRole(
    ruleSet.allowedCoordinatorIds,
    user.id,
    userId,
    userCode,
  );
  const directEdit = directRole >= 3 || hasCodeMatch(ruleSet.editorCodes, userCode);
  const directComment = directRole >= 2 || hasCodeMatch(ruleSet.commenterCodes, userCode);
  const inScope = Boolean(options?.isWithinPublicationScope);
  const scopeEdit = inScope && ruleSet.canAnyoneEdit === true;
  const scopeComment =
    inScope && (ruleSet.canAnyoneComment === true || ruleSet.canAnyoneEdit === true);
  const canEdit = directEdit || scopeEdit;
  const canComment = canEdit || directComment || scopeComment;

  return buildPermissions({ canEdit, canComment, canRequestAccess: !canEdit });
}

/** Chặn quyền theo vai trò, tách từ scoring.service.ts (không đổi logic). */
@Injectable()
export class ScoringAccess {
  assertCriteriaManager(user: AuthUser): void {
    const canManage = user.roleCodes.some((roleCode) =>
      ['MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR', 'SYSTEM_ADMINISTRATOR'].includes(roleCode),
    );
    if (!canManage) {
      throw new ForbiddenException(
        'Chỉ Chủ nhiệm ngành, Người phụ trách KSTN hoặc Quản trị hệ thống được cấu hình tiêu chí đánh giá.',
      );
    }
  }

  assertVersionLifecycleManager(user: AuthUser): void {
    const canManage = user.roleCodes.some((roleCode) =>
      ['MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR', 'SYSTEM_ADMINISTRATOR'].includes(roleCode),
    );
    if (!canManage) {
      throw new ForbiddenException('Bạn không có quyền quản lý vòng đời phiên bản tiêu chí.');
    }
  }

  assertVersionArchiveManager(user: AuthUser): void {
    const canManage =
      !user.roleCodes.includes('SYSTEM_ADMINISTRATOR') &&
      user.roleCodes.some((roleCode) =>
        ['MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR'].includes(roleCode),
      );
    if (!canManage) {
      throw new ForbiddenException('Bạn không có quyền lưu trữ hoặc xóa phiên bản tiêu chí.');
    }
  }

  assertRuleSetViewer(user: AuthUser): void {
    if (user.roleCodes.includes('STUDENT')) {
      throw new ForbiddenException(
        'Sinh viên không được phép truy cập hệ thống quản lý bộ tiêu chí.',
      );
    }

    const canView = user.roleCodes.some((roleCode) =>
      [...COLLABORATIVE_SCORING_ROLES, ...READ_ONLY_SCORING_ROLES, 'SYSTEM_ADMINISTRATOR'].includes(
        roleCode,
      ),
    );
    if (!canView) {
      throw new ForbiddenException('Bạn không có quyền xem bộ tiêu chí đánh giá.');
    }
  }

  evaluateRuleSetPermissions(
    user: AuthUser,
    ruleSet: ScoringRuleSetEntity,
    options?: EvaluateRuleSetPermissionOptions,
  ): RuleSetPermissions {
    return evaluateRuleSetPermissions(user, ruleSet, options);
  }

  assertRuleSetEditor(
    user: AuthUser,
    ruleSet: ScoringRuleSetEntity,
    options?: EvaluateRuleSetPermissionOptions,
  ): void {
    const { canEdit } = evaluateRuleSetPermissions(user, ruleSet, options);
    if (!canEdit) {
      throw new ForbiddenException('Bạn không có quyền chỉnh sửa bộ tiêu chí này.');
    }
  }

  assertRuleSetCommenter(
    user: AuthUser,
    ruleSet: ScoringRuleSetEntity,
    options?: EvaluateRuleSetPermissionOptions,
  ): void {
    const { canComment } = evaluateRuleSetPermissions(user, ruleSet, options);
    if (!canComment) {
      throw new ForbiddenException('Bạn không có quyền bình luận bộ tiêu chí này.');
    }
  }

  assertCanDeactivateRuleSet(user: AuthUser): void {
    const canDeactivate = user.roleCodes.some((roleCode) =>
      ['MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR', 'SYSTEM_ADMINISTRATOR'].includes(roleCode),
    );
    if (!canDeactivate) {
      throw new ForbiddenException(
        'Chỉ Chủ nhiệm ngành hoặc Người phụ trách KSTN được dừng hoạt động bộ tiêu chí.',
      );
    }
  }

  assertMajorHead(user: AuthUser): void {
    if (
      !user.roleCodes.some((roleCode) => ['MAJOR_HEAD', 'SYSTEM_ADMINISTRATOR'].includes(roleCode))
    ) {
      throw new ForbiddenException('Bạn không có quyền xóa bộ tiêu chí.');
    }
  }

  assertSystemAdministrator(user: AuthUser): void {
    if (!user.roleCodes.includes('SYSTEM_ADMINISTRATOR')) {
      throw new ForbiddenException('Chỉ Quản trị hệ thống được quản lý mẫu tiêu chí hệ thống.');
    }
  }
}
