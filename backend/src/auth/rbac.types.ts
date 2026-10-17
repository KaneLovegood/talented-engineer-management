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

export const SYSTEM_PERMISSIONS: readonly PermissionDefinition[] = [
  // PROGRAM
  {
    code: 'PROGRAM_READ',
    resource: 'PROGRAM',
    action: 'READ',
    name: 'Xem chương trình đào tạo',
    description: 'Cho phép xem danh sách và chi tiết các chương trình đào tạo KSTN',
  },
  {
    code: 'PROGRAM_CREATE',
    resource: 'PROGRAM',
    action: 'CREATE',
    name: 'Tạo chương trình đào tạo',
    description: 'Cho phép tạo mới chương trình đào tạo KSTN',
  },
  {
    code: 'PROGRAM_UPDATE',
    resource: 'PROGRAM',
    action: 'UPDATE',
    name: 'Cập nhật chương trình đào tạo',
    description: 'Cho phép chỉnh sửa thông tin chương trình đào tạo',
  },
  {
    code: 'PROGRAM_INCREMENT_TALENTED_ENGINEER_YEAR',
    resource: 'PROGRAM',
    action: 'UPDATE',
    name: 'Tăng năm Kỹ sư tài năng',
    description: 'Cho phép tăng năm Kỹ sư tài năng của chương trình',
  },
  {
    code: 'PROGRAM_DELETE',
    resource: 'PROGRAM',
    action: 'DELETE',
    name: 'Xóa chương trình đào tạo',
    description: 'Cho phép xóa chương trình đào tạo',
  },
  {
    code: 'PROGRAM_APPROVE',
    resource: 'PROGRAM',
    action: 'APPROVE',
    name: 'Duyệt danh sách sinh viên trúng tuyển',
    description: 'Cho phép duyệt danh sách sinh viên trúng tuyển của phòng đào tạo',
  },

  // CRITERIA
  {
    code: 'CRITERIA_READ',
    resource: 'CRITERIA',
    action: 'READ',
    name: 'Xem tiêu chí đánh giá',
    description: 'Cho phép xem bộ tiêu chí và thang điểm',
  },
  {
    code: 'CRITERIA_CREATE',
    resource: 'CRITERIA',
    action: 'CREATE',
    name: 'Tạo bộ tiêu chí',
    description: 'Cho phép tạo mới bộ tiêu chí đánh giá',
  },
  {
    code: 'CRITERIA_UPDATE',
    resource: 'CRITERIA',
    action: 'UPDATE',
    name: 'Cập nhật bộ tiêu chí',
    description: 'Cho phép chỉnh sửa các quy tắc và điểm tiêu chí',
  },
  {
    code: 'CRITERIA_DELETE',
    resource: 'CRITERIA',
    action: 'DELETE',
    name: 'Xóa bộ tiêu chí',
    description: 'Cho phép xóa phiên bản tiêu chí',
  },

  // ACHIEVEMENT
  {
    code: 'ACHIEVEMENT_READ',
    resource: 'ACHIEVEMENT',
    action: 'READ',
    name: 'Xem thành tích sinh viên',
    description: 'Cho phép xem hồ sơ thành tích và minh chứng của sinh viên',
  },
  {
    code: 'ACHIEVEMENT_CREATE',
    resource: 'ACHIEVEMENT',
    action: 'CREATE',
    name: 'Khai báo thành tích',
    description: 'Cho phép khai báo thành tích mới kèm minh chứng',
  },
  {
    code: 'ACHIEVEMENT_UPDATE',
    resource: 'ACHIEVEMENT',
    action: 'UPDATE',
    name: 'Cập nhật thành tích',
    description: 'Cho phép chỉnh sửa thông tin thành tích đã khai báo',
  },
  {
    code: 'ACHIEVEMENT_DELETE',
    resource: 'ACHIEVEMENT',
    action: 'DELETE',
    name: 'Xóa thành tích',
    description: 'Cho phép xóa bản khai báo thành tích',
  },

  // PROGRAM_CYCLE (Đợt xét tuyển)
  {
    code: 'PROGRAM_CYCLE_READ',
    resource: 'PROGRAM_CYCLE',
    action: 'READ',
    name: 'Xem đợt xét tuyển',
    description: 'Cho phép xem danh sách và chi tiết đợt xét tuyển KSTN',
  },
  {
    code: 'PROGRAM_CYCLE_CREATE',
    resource: 'PROGRAM_CYCLE',
    action: 'CREATE',
    name: 'Mở / Tạo đợt xét tuyển',
    description: 'Cho phép thiết lập và tạo mới đợt xét tuyển KSTN',
  },
  {
    code: 'PROGRAM_CYCLE_UPDATE',
    resource: 'PROGRAM_CYCLE',
    action: 'UPDATE',
    name: 'Cập nhật đợt xét tuyển',
    description: 'Cho phép chỉnh sửa thông tin, cấu hình và trạng thái đợt xét tuyển',
  },
  {
    code: 'PROGRAM_CYCLE_DELETE',
    resource: 'PROGRAM_CYCLE',
    action: 'DELETE',
    name: 'Xóa đợt xét tuyển',
    description: 'Cho phép xóa đợt xét tuyển',
  },
  {
    code: 'PROGRAM_CYCLE_APPROVE',
    resource: 'PROGRAM_CYCLE',
    action: 'APPROVE',
    name: 'Phê duyệt đợt xét tuyển & Hồ sơ',
    description: 'Cho phép xét duyệt, công bố kết quả xét tuyển và phê duyệt hồ sơ trong đợt',
  },

  // COORDINATOR
  {
    code: 'COORDINATOR_READ',
    resource: 'COORDINATOR',
    action: 'READ',
    name: 'Xem người phụ trách',
    description: 'Cho phép xem danh sách và thông tin phân công người phụ trách chương trình KSTN',
  },
  {
    code: 'COORDINATOR_CREATE',
    resource: 'COORDINATOR',
    action: 'CREATE',
    name: 'Phân công người phụ trách',
    description: 'Cho phép thêm và phân công người phụ trách mới cho chương trình KSTN',
  },
  {
    code: 'COORDINATOR_UPDATE',
    resource: 'COORDINATOR',
    action: 'UPDATE',
    name: 'Cập nhật phân công người phụ trách',
    description:
      'Cho phép chỉnh sửa phạm vi phân công, chương trình và bộ tiêu chí của người phụ trách',
  },
  {
    code: 'COORDINATOR_DELETE',
    resource: 'COORDINATOR',
    action: 'DELETE',
    name: 'Hủy phân công người phụ trách',
    description: 'Cho phép thu hồi phân công hoặc xóa người phụ trách khỏi chương trình',
  },

  // USER
  {
    code: 'USER_READ',
    resource: 'USER',
    action: 'READ',
    name: 'Xem danh sách tài khoản',
    description: 'Cho phép xem thông tin tài khoản người dùng',
  },
  {
    code: 'USER_CREATE',
    resource: 'USER',
    action: 'CREATE',
    name: 'Tạo tài khoản người dùng',
    description: 'Cho phép thêm mới tài khoản vào hệ thống',
  },
  {
    code: 'USER_UPDATE',
    resource: 'USER',
    action: 'UPDATE',
    name: 'Cập nhật tài khoản',
    description: 'Cho phép chỉnh sửa thông tin, vai trò, trạng thái tài khoản',
  },
  {
    code: 'USER_DELETE',
    resource: 'USER',
    action: 'DELETE',
    name: 'Xóa / Vô hiệu hóa tài khoản',
    description: 'Cho phép xóa hoặc vô hiệu hóa tài khoản',
  },

  // ROLE
  {
    code: 'ROLE_READ',
    resource: 'ROLE',
    action: 'READ',
    name: 'Xem danh sách vai trò',
    description: 'Cho phép xem các vai trò và quyền hạn',
  },
  {
    code: 'ROLE_CREATE',
    resource: 'ROLE',
    action: 'CREATE',
    name: 'Tạo vai trò mới',
    description: 'Cho phép định nghĩa vai trò mới',
  },
  {
    code: 'ROLE_UPDATE',
    resource: 'ROLE',
    action: 'UPDATE',
    name: 'Cập nhật vai trò & ma trận quyền',
    description: 'Cho phép chỉnh sửa thông tin vai trò và phân quyền ma trận',
  },
  {
    code: 'ROLE_DELETE',
    resource: 'ROLE',
    action: 'DELETE',
    name: 'Xóa vai trò',
    description: 'Cho phép xóa vai trò tùy chỉnh',
  },

  // SYSTEM_CONFIG
  {
    code: 'SYSTEM_CONFIG_READ',
    resource: 'SYSTEM_CONFIG',
    action: 'READ',
    name: 'Xem cấu hình hệ thống & SEO',
    description: 'Xem cấu hình hệ thống & SEO',
  },
  {
    code: 'SYSTEM_CONFIG_CREATE',
    resource: 'SYSTEM_CONFIG',
    action: 'CREATE',
    name: 'Khởi tạo cấu hình hệ thống & SEO',
    description: 'Khởi tạo cấu hình hệ thống & SEO',
  },
  {
    code: 'SYSTEM_CONFIG_UPDATE',
    resource: 'SYSTEM_CONFIG',
    action: 'UPDATE',
    name: 'Cập nhật cấu hình hệ thống & SEO',
    description: 'Cập nhật cấu hình hệ thống & SEO',
  },
  {
    code: 'SYSTEM_CONFIG_DELETE',
    resource: 'SYSTEM_CONFIG',
    action: 'DELETE',
    name: 'Xóa cấu hình hệ thống & SEO',
    description: 'Xóa cấu hình hệ thống & SEO',
  },

  // FACULTY (Quản lý khoa)
  {
    code: 'FACULTY_READ',
    resource: 'FACULTY',
    action: 'READ',
    name: 'Xem quản lý khoa',
    description: 'Cho phép xem danh sách khoa đào tạo và cán bộ giảng viên',
  },
  {
    code: 'FACULTY_CREATE',
    resource: 'FACULTY',
    action: 'CREATE',
    name: 'Tạo mới khoa',
    description: 'Cho phép thêm mới khoa đào tạo',
  },
  {
    code: 'FACULTY_UPDATE',
    resource: 'FACULTY',
    action: 'UPDATE',
    name: 'Cập nhật khoa',
    description: 'Cho phép chỉnh sửa thông tin khoa',
  },
  {
    code: 'FACULTY_DELETE',
    resource: 'FACULTY',
    action: 'DELETE',
    name: 'Xóa khoa',
    description: 'Cho phép xóa khoa đào tạo',
  },

  // MAJOR (Quản lý ngành)
  {
    code: 'MAJOR_READ',
    resource: 'MAJOR',
    action: 'READ',
    name: 'Xem quản lý ngành',
    description: 'Cho phép xem danh sách ngành đào tạo và sinh viên theo ngành',
  },
  {
    code: 'MAJOR_CREATE',
    resource: 'MAJOR',
    action: 'CREATE',
    name: 'Tạo ngành & sinh viên',
    description: 'Cho phép thêm mới ngành đào tạo và thêm/import sinh viên',
  },
  {
    code: 'MAJOR_UPDATE',
    resource: 'MAJOR',
    action: 'UPDATE',
    name: 'Cập nhật ngành & sinh viên',
    description: 'Cho phép chỉnh sửa thông tin ngành và sinh viên',
  },
  {
    code: 'MAJOR_DELETE',
    resource: 'MAJOR',
    action: 'DELETE',
    name: 'Xóa ngành & sinh viên',
    description: 'Cho phép xóa ngành hoặc sinh viên',
  },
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
