import { ForbiddenException, Injectable } from '@nestjs/common';

import type { AuthUser } from '../../auth/auth.types';
import type { ScoringRuleSetEntity } from '../schemas/scoring-set.schema';

export const DEFAULT_ROLE_LABELS: Record<string, string> = {
  STUDENT: 'Sinh viên',
  SCHOOL_LEADERSHIP: 'Ban giám hiệu',
  ACADEMIC_AFFAIRS_REPRESENTATIVE: 'Phòng Đào tạo',
  KSTN_PROGRAM_COORDINATOR: 'Người phụ trách chương trình',
  MAJOR_HEAD: 'Trưởng Ngành',
  FACULTY_LEADERSHIP_REPRESENTATIVE: 'Lãnh đạo Khoa',
  FACULTY_ADMINISTRATOR: 'Giáo vụ Khoa',
  SYSTEM_ADMINISTRATOR: 'Quản trị viên hệ thống',
};

export interface RuleSetPermissions {
  canEdit: boolean;
  canComment: boolean;
  isOwner: boolean;
}

/**
 * Đánh giá quyền tương tác chi tiết với bộ tiêu chí theo mô hình chia sẻ.
 */
export function evaluateRuleSetPermissions(
  user: AuthUser,
  ruleSet: ScoringRuleSetEntity,
): RuleSetPermissions {
  // Chặn sinh viên tuyệt đối
  if (user.roleCodes.includes('STUDENT')) {
    return { canEdit: false, canComment: false, isOwner: false };
  }

  // Chủ sở hữu
  const userId = (user as { userId?: string }).userId ?? user.id;
  const isOwner = Boolean(userId) && userId === ruleSet.ownerMajorHeadId;
  if (isOwner) {
    return { canEdit: true, canComment: true, isOwner: true };
  }

  // Quản trị viên hệ thống
  if (user.roleCodes.includes('SYSTEM_ADMINISTRATOR')) {
    return { canEdit: true, canComment: true, isOwner: false };
  }

  const userCode = (user.institutionalCode || '').trim();

  // Đọc quyền trực tiếp từ allowedCoordinatorIds: mảng [{ code: string, role: 1 | 2 | 3 }]
  let directRole = 0;
  if (Array.isArray(ruleSet.allowedCoordinatorIds)) {
    for (const item of ruleSet.allowedCoordinatorIds) {
      if (typeof item === 'object' && item !== null) {
        if (userCode && (item as any).code === userCode) {
          directRole = Math.max(directRole, Number((item as any).role) || 0);
        }
      } else if (
        typeof item === 'string' &&
        (item === user.id || item === userId || (userCode && item === userCode))
      ) {
        // Tương thích ngược: nếu phần tử cũ là ID/code chuỗi, mặc định xem như role 3 (Editor/Coordinator)
        directRole = Math.max(directRole, 3);
      }
    }
  }

  // Quyền Chỉnh sửa (Editor: directRole >= 3)
  const canEdit =
    ruleSet.canAnyoneEdit === true ||
    directRole >= 3 ||
    (Boolean(userCode) &&
      Array.isArray(ruleSet.editorCodes) &&
      ruleSet.editorCodes.includes(userCode));

  // Quyền Bình luận (Commenter: directRole >= 2)
  const canComment =
    canEdit ||
    ruleSet.canAnyoneComment === true ||
    directRole >= 2 ||
    (Boolean(userCode) &&
      Array.isArray(ruleSet.commenterCodes) &&
      ruleSet.commenterCodes.includes(userCode));

  return { canEdit, canComment, isOwner: false };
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
      [
        'SCHOOL_LEADERSHIP',
        'ACADEMIC_AFFAIRS_REPRESENTATIVE',
        'KSTN_PROGRAM_COORDINATOR',
        'MAJOR_HEAD',
        'FACULTY_LEADERSHIP_REPRESENTATIVE',
        'FACULTY_ADMINISTRATOR',
        'SYSTEM_ADMINISTRATOR',
      ].includes(roleCode),
    );
    if (!canView) {
      throw new ForbiddenException('Bạn không có quyền xem bộ tiêu chí đánh giá.');
    }
  }

  evaluateRuleSetPermissions(user: AuthUser, ruleSet: ScoringRuleSetEntity): RuleSetPermissions {
    return evaluateRuleSetPermissions(user, ruleSet);
  }

  assertRuleSetEditor(user: AuthUser, ruleSet: ScoringRuleSetEntity): void {
    const { canEdit } = evaluateRuleSetPermissions(user, ruleSet);
    if (!canEdit) {
      throw new ForbiddenException('Bạn không có quyền chỉnh sửa bộ tiêu chí này.');
    }
  }

  assertRuleSetCommenter(user: AuthUser, ruleSet: ScoringRuleSetEntity): void {
    const { canComment } = evaluateRuleSetPermissions(user, ruleSet);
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
