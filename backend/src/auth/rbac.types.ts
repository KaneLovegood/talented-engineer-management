export const SCOPE_TYPES = ['ALL', 'FACULTY', 'MAJOR', 'PROGRAM', 'OWN'] as const;
export type ScopeType = (typeof SCOPE_TYPES)[number];

export const ROLE_DEFAULT_SCOPES: Record<string, ScopeType> = {
  SYSTEM_ADMINISTRATOR: 'ALL',
  SCHOOL_LEADERSHIP: 'ALL',
  ACADEMIC_AFFAIRS_REPRESENTATIVE: 'ALL',
  FACULTY_LEADERSHIP_REPRESENTATIVE: 'FACULTY',
  FACULTY_ADMINISTRATOR: 'FACULTY',
  MAJOR_HEAD: 'MAJOR',
  KSTN_PROGRAM_COORDINATOR: 'MAJOR',
  STUDENT: 'OWN',
};

export const OWNERSHIP_POLICIES = ['OWN'] as const;
export type OwnershipPolicy = (typeof OWNERSHIP_POLICIES)[number];

export interface UserScopeAssignment {
  scopeId: string; // '*', 'FIT', 'SE', 'FIT_SE_K18'
  scopeType: ScopeType;
}

export const RBAC_SCOPES = ['ALL', 'FACULTY', 'MAJOR', 'OWN'] as const;
export type RbacScope = (typeof RBAC_SCOPES)[number];

export const RBAC_ACTIONS = ['READ', 'CREATE', 'UPDATE', 'DELETE', 'APPROVE'] as const;
export type RbacAction = (typeof RBAC_ACTIONS)[number];

export const RBAC_RESOURCES = [
  'PROGRAM',
  'CRITERIA',
  'ACHIEVEMENT',
  'PROGRAM_CYCLE',
  'COORDINATOR',
  'USER',
  'ROLE',
  'SYSTEM_CONFIG',
  'SEO_CONFIG',
  'FACULTY',
  'MAJOR',
] as const;
export type RbacResource = (typeof RBAC_RESOURCES)[number];

export interface PermissionDefinition {
  action: RbacAction;
  code: string;
  description: string;
  name: string;
  resource: RbacResource;
}

const perm = (
  code: string,
  resource: RbacResource,
  action: RbacAction,
  name: string,
  description: string,
): PermissionDefinition => ({ action, code, description, name, resource });

export const SYSTEM_PERMISSIONS: readonly PermissionDefinition[] = [
  // PROGRAM
  perm(
    'PROGRAM_READ',
    'PROGRAM',
    'READ',
    'Xem chương trình đào tạo',
    'Cho phép xem danh sách và chi tiết các chương trình đào tạo KSTN',
  ),
  perm(
    'PROGRAM_CREATE',
    'PROGRAM',
    'CREATE',
    'Tạo chương trình đào tạo',
    'Cho phép tạo mới chương trình đào tạo KSTN',
  ),
  perm(
    'PROGRAM_UPDATE',
    'PROGRAM',
    'UPDATE',
    'Cập nhật chương trình đào tạo',
    'Cho phép chỉnh sửa thông tin chương trình đào tạo',
  ),
  perm(
    'PROGRAM_INCREMENT_TALENTED_ENGINEER_YEAR',
    'PROGRAM',
    'UPDATE',
    'Tăng năm Kỹ sư tài năng',
    'Cho phép tăng năm Kỹ sư tài năng của chương trình',
  ),
  perm(
    'PROGRAM_DELETE',
    'PROGRAM',
    'DELETE',
    'Xóa chương trình đào tạo',
    'Cho phép xóa chương trình đào tạo',
  ),
  perm(
    'PROGRAM_APPROVE',
    'PROGRAM',
    'APPROVE',
    'Duyệt danh sách sinh viên trúng tuyển',
    'Cho phép duyệt danh sách sinh viên trúng tuyển của phòng đào tạo',
  ),

  // CRITERIA
  perm(
    'CRITERIA_READ',
    'CRITERIA',
    'READ',
    'Xem tiêu chí đánh giá',
    'Cho phép xem bộ tiêu chí và thang điểm',
  ),
  perm(
    'CRITERIA_CREATE',
    'CRITERIA',
    'CREATE',
    'Tạo bộ tiêu chí',
    'Cho phép tạo mới bộ tiêu chí đánh giá',
  ),
  perm(
    'CRITERIA_UPDATE',
    'CRITERIA',
    'UPDATE',
    'Cập nhật bộ tiêu chí',
    'Cho phép chỉnh sửa các quy tắc và điểm tiêu chí',
  ),
  perm(
    'CRITERIA_DELETE',
    'CRITERIA',
    'DELETE',
    'Xóa bộ tiêu chí',
    'Cho phép xóa phiên bản tiêu chí',
  ),

  // ACHIEVEMENT
  perm(
    'ACHIEVEMENT_READ',
    'ACHIEVEMENT',
    'READ',
    'Xem thành tích sinh viên',
    'Cho phép xem hồ sơ thành tích và minh chứng của sinh viên',
  ),
  perm(
    'ACHIEVEMENT_CREATE',
    'ACHIEVEMENT',
    'CREATE',
    'Khai báo thành tích',
    'Cho phép khai báo thành tích mới kèm minh chứng',
  ),
  perm(
    'ACHIEVEMENT_UPDATE',
    'ACHIEVEMENT',
    'UPDATE',
    'Cập nhật thành tích',
    'Cho phép chỉnh sửa thông tin thành tích đã khai báo',
  ),
  perm(
    'ACHIEVEMENT_DELETE',
    'ACHIEVEMENT',
    'DELETE',
    'Xóa thành tích',
    'Cho phép xóa bản khai báo thành tích',
  ),

  // PROGRAM_CYCLE (Đợt xét tuyển)
  perm(
    'PROGRAM_CYCLE_READ',
    'PROGRAM_CYCLE',
    'READ',
    'Xem đợt xét tuyển',
    'Cho phép xem danh sách và chi tiết đợt xét tuyển KSTN',
  ),
  perm(
    'PROGRAM_CYCLE_CREATE',
    'PROGRAM_CYCLE',
    'CREATE',
    'Mở / Tạo đợt xét tuyển',
    'Cho phép thiết lập và tạo mới đợt xét tuyển KSTN',
  ),
  perm(
    'PROGRAM_CYCLE_UPDATE',
    'PROGRAM_CYCLE',
    'UPDATE',
    'Cập nhật đợt xét tuyển',
    'Cho phép chỉnh sửa thông tin, cấu hình và trạng thái đợt xét tuyển',
  ),
  perm(
    'PROGRAM_CYCLE_DELETE',
    'PROGRAM_CYCLE',
    'DELETE',
    'Xóa đợt xét tuyển',
    'Cho phép xóa đợt xét tuyển',
  ),
  perm(
    'PROGRAM_CYCLE_APPROVE',
    'PROGRAM_CYCLE',
    'APPROVE',
    'Phê duyệt đợt xét tuyển & Hồ sơ',
    'Cho phép xét duyệt, công bố kết quả xét tuyển và phê duyệt hồ sơ trong đợt',
  ),

  // COORDINATOR
  perm(
    'COORDINATOR_READ',
    'COORDINATOR',
    'READ',
    'Xem người phụ trách',
    'Cho phép xem danh sách và thông tin phân công người phụ trách chương trình KSTN',
  ),
  perm(
    'COORDINATOR_CREATE',
    'COORDINATOR',
    'CREATE',
    'Phân công người phụ trách',
    'Cho phép thêm và phân công người phụ trách mới cho chương trình KSTN',
  ),
  perm(
    'COORDINATOR_UPDATE',
    'COORDINATOR',
    'UPDATE',
    'Cập nhật phân công người phụ trách',
    'Cho phép chỉnh sửa phạm vi phân công, chương trình và bộ tiêu chí của người phụ trách',
  ),
  perm(
    'COORDINATOR_DELETE',
    'COORDINATOR',
    'DELETE',
    'Hủy phân công người phụ trách',
    'Cho phép thu hồi phân công hoặc xóa người phụ trách khỏi chương trình',
  ),

  // USER
  perm(
    'USER_READ',
    'USER',
    'READ',
    'Xem danh sách tài khoản',
    'Cho phép xem thông tin tài khoản người dùng',
  ),
  perm(
    'USER_CREATE',
    'USER',
    'CREATE',
    'Tạo tài khoản người dùng',
    'Cho phép thêm mới tài khoản vào hệ thống',
  ),
  perm(
    'USER_UPDATE',
    'USER',
    'UPDATE',
    'Cập nhật tài khoản',
    'Cho phép chỉnh sửa thông tin, vai trò, trạng thái tài khoản',
  ),
  perm(
    'USER_DELETE',
    'USER',
    'DELETE',
    'Xóa / Vô hiệu hóa tài khoản',
    'Cho phép xóa hoặc vô hiệu hóa tài khoản',
  ),

  // ROLE
  perm(
    'ROLE_READ',
    'ROLE',
    'READ',
    'Xem danh sách vai trò',
    'Cho phép xem các vai trò và quyền hạn',
  ),
  perm('ROLE_CREATE', 'ROLE', 'CREATE', 'Tạo vai trò mới', 'Cho phép định nghĩa vai trò mới'),
  perm(
    'ROLE_UPDATE',
    'ROLE',
    'UPDATE',
    'Cập nhật vai trò & ma trận quyền',
    'Cho phép chỉnh sửa thông tin vai trò và phân quyền ma trận',
  ),
  perm('ROLE_DELETE', 'ROLE', 'DELETE', 'Xóa vai trò', 'Cho phép xóa vai trò tùy chỉnh'),

  // SYSTEM_CONFIG (Quản lý hệ thống)
  perm(
    'SYSTEM_CONFIG_READ',
    'SYSTEM_CONFIG',
    'READ',
    'Xem cấu hình hệ thống',
    'Cho phép xem thông tin cấu hình hệ thống, giao diện và hướng dẫn',
  ),
  perm(
    'SYSTEM_CONFIG_CREATE',
    'SYSTEM_CONFIG',
    'CREATE',
    'Khởi tạo cấu hình hệ thống',
    'Khởi tạo cấu hình hệ thống',
  ),
  perm(
    'SYSTEM_CONFIG_UPDATE',
    'SYSTEM_CONFIG',
    'UPDATE',
    'Cập nhật cấu hình hệ thống',
    'Cập nhật thông tin hệ thống, giao diện và hướng dẫn',
  ),
  perm(
    'SYSTEM_CONFIG_DELETE',
    'SYSTEM_CONFIG',
    'DELETE',
    'Xóa cấu hình hệ thống',
    'Xóa cấu hình hệ thống',
  ),

  // SEO_CONFIG (Quản lý SEO)
  perm(
    'SEO_CONFIG_READ',
    'SEO_CONFIG',
    'READ',
    'Xem cấu hình SEO',
    'Cho phép xem cấu hình SEO và metadata',
  ),
  perm(
    'SEO_CONFIG_CREATE',
    'SEO_CONFIG',
    'CREATE',
    'Khởi tạo cấu hình SEO',
    'Khởi tạo cấu hình SEO và metadata',
  ),
  perm(
    'SEO_CONFIG_UPDATE',
    'SEO_CONFIG',
    'UPDATE',
    'Cập nhật cấu hình SEO',
    'Cập nhật thẻ meta, từ khóa SEO, Open Graph và công cụ phân tích',
  ),
  perm('SEO_CONFIG_DELETE', 'SEO_CONFIG', 'DELETE', 'Xóa cấu hình SEO', 'Xóa cấu hình SEO'),

  // FACULTY (Quản lý khoa)
  perm(
    'FACULTY_READ',
    'FACULTY',
    'READ',
    'Xem quản lý khoa',
    'Cho phép xem danh sách khoa đào tạo và cán bộ giảng viên',
  ),
  perm('FACULTY_CREATE', 'FACULTY', 'CREATE', 'Tạo mới khoa', 'Cho phép thêm mới khoa đào tạo'),
  perm('FACULTY_UPDATE', 'FACULTY', 'UPDATE', 'Cập nhật khoa', 'Cho phép chỉnh sửa thông tin khoa'),
  perm('FACULTY_DELETE', 'FACULTY', 'DELETE', 'Xóa khoa', 'Cho phép xóa khoa đào tạo'),

  // MAJOR (Quản lý ngành)
  perm(
    'MAJOR_READ',
    'MAJOR',
    'READ',
    'Xem quản lý ngành',
    'Cho phép xem danh sách ngành đào tạo và sinh viên theo ngành',
  ),
  perm(
    'MAJOR_CREATE',
    'MAJOR',
    'CREATE',
    'Tạo ngành & sinh viên',
    'Cho phép thêm mới ngành đào tạo và thêm/import sinh viên',
  ),
  perm(
    'MAJOR_UPDATE',
    'MAJOR',
    'UPDATE',
    'Cập nhật ngành & sinh viên',
    'Cho phép chỉnh sửa thông tin ngành và sinh viên',
  ),
  perm(
    'MAJOR_DELETE',
    'MAJOR',
    'DELETE',
    'Xóa ngành & sinh viên',
    'Cho phép xóa ngành hoặc sinh viên',
  ),
];

export const ROLE_BASE_PERMISSIONS: Record<string, string[]> = {
  SYSTEM_ADMINISTRATOR: SYSTEM_PERMISSIONS.map((p) => p.code),
  SCHOOL_LEADERSHIP: [
    'PROGRAM_READ',
    'PROGRAM_APPROVE',
    'CRITERIA_READ',
    'ACHIEVEMENT_READ',
    'PROGRAM_CYCLE_READ',
    'PROGRAM_CYCLE_APPROVE',
    'COORDINATOR_READ',
    'USER_READ',
    'FACULTY_READ',
    'MAJOR_READ',
  ],
  ACADEMIC_AFFAIRS_REPRESENTATIVE: [
    'PROGRAM_READ',
    'PROGRAM_APPROVE',
    'CRITERIA_READ',
    'ACHIEVEMENT_READ',
    'PROGRAM_CYCLE_READ',
    'PROGRAM_CYCLE_APPROVE',
    'COORDINATOR_READ',
    'USER_READ',
    'FACULTY_READ',
    'FACULTY_CREATE',
    'FACULTY_UPDATE',
    'FACULTY_DELETE',
    'MAJOR_READ',
    'MAJOR_CREATE',
    'MAJOR_UPDATE',
    'MAJOR_DELETE',
  ],
  FACULTY_LEADERSHIP_REPRESENTATIVE: [
    'PROGRAM_READ',
    'CRITERIA_READ',
    'ACHIEVEMENT_READ',
    'PROGRAM_CYCLE_READ',
    'PROGRAM_CYCLE_APPROVE',
    'COORDINATOR_READ',
    'USER_READ',
    'FACULTY_READ',
    'MAJOR_READ',
  ],
  FACULTY_ADMINISTRATOR: [
    'PROGRAM_READ',
    'CRITERIA_READ',
    'ACHIEVEMENT_READ',
    'PROGRAM_CYCLE_READ',
    'COORDINATOR_READ',
    'COORDINATOR_CREATE',
    'COORDINATOR_UPDATE',
    'COORDINATOR_DELETE',
    'USER_READ',
    'USER_CREATE',
    'USER_UPDATE',
    'USER_DELETE',
    'ROLE_READ',
    'FACULTY_READ',
    'FACULTY_CREATE',
    'FACULTY_UPDATE',
    'FACULTY_DELETE',
    'MAJOR_READ',
    'MAJOR_CREATE',
    'MAJOR_UPDATE',
    'MAJOR_DELETE',
  ],
  MAJOR_HEAD: [
    'PROGRAM_READ',
    'PROGRAM_CREATE',
    'PROGRAM_UPDATE',
    'PROGRAM_INCREMENT_TALENTED_ENGINEER_YEAR',
    'PROGRAM_DELETE',
    'CRITERIA_READ',
    'CRITERIA_CREATE',
    'CRITERIA_UPDATE',
    'CRITERIA_DELETE',
    'PROGRAM_CYCLE_READ',
    'PROGRAM_CYCLE_CREATE',
    'PROGRAM_CYCLE_UPDATE',
    'PROGRAM_CYCLE_DELETE',
    'COORDINATOR_READ',
    'COORDINATOR_CREATE',
    'COORDINATOR_UPDATE',
    'COORDINATOR_DELETE',
    'ACHIEVEMENT_READ',
    'USER_READ',
    'FACULTY_READ',
    'FACULTY_CREATE',
    'FACULTY_UPDATE',
    'FACULTY_DELETE',
    'MAJOR_READ',
    'MAJOR_CREATE',
    'MAJOR_UPDATE',
    'MAJOR_DELETE',
  ],
  KSTN_PROGRAM_COORDINATOR: [
    'PROGRAM_READ',
    'PROGRAM_INCREMENT_TALENTED_ENGINEER_YEAR',
    'CRITERIA_READ',
    'PROGRAM_CYCLE_READ',
    'PROGRAM_CYCLE_APPROVE',
    'ACHIEVEMENT_READ',
    'FACULTY_READ',
    'MAJOR_READ',
  ],
  STUDENT: ['ACHIEVEMENT_READ', 'ACHIEVEMENT_CREATE', 'ACHIEVEMENT_UPDATE', 'ACHIEVEMENT_DELETE'],
};

/**
 * Calculates effective permissions by finding the intersection:
 * delegation.permissions ⊆ role.basePermissions
 */
export function calculateEffectivePermissions(
  basePermissions: string[],
  delegatedPermissions?: string[],
): string[] {
  if (!delegatedPermissions || delegatedPermissions.length === 0) {
    return basePermissions;
  }
  const baseSet = new Set(basePermissions);
  return delegatedPermissions.filter((p) => baseSet.has(p));
}
