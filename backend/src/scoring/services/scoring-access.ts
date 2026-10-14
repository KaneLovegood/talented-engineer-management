import { ForbiddenException } from '@nestjs/common';

import type { AuthUser } from '../../auth/auth.types';

export const DEFAULT_ROLE_LABELS: Record<string, string> = {
  STUDENT: 'Sinh viên',
  SCHOOL_LEADERSHIP: 'Ban Giám hiệu',
  ACADEMIC_AFFAIRS_REPRESENTATIVE: 'Phòng Đào tạo',
  KSTN_PROGRAM_COORDINATOR: 'Chủ nhiệm chương trình KSTN',
  MAJOR_HEAD: 'Chủ nhiệm ngành',
  FACULTY_LEADERSHIP_REPRESENTATIVE: 'Ban Chủ nhiệm Khoa',
  FACULTY_ADMINISTRATOR: 'Quản trị viên Khoa',
  SYSTEM_ADMINISTRATOR: 'Quản trị viên hệ thống',
};

/** Chặn quyền theo vai trò, tách từ scoring.service.ts (không đổi logic). */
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
    const canView = user.roleCodes.some((roleCode) =>
      [
        'STUDENT',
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
