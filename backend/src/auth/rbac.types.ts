export const SCOPE_TYPES = ['ALL', 'FACULTY', 'MAJOR', 'PROGRAM'] as const;
export type ScopeType = (typeof SCOPE_TYPES)[number];

export const OWNERSHIP_POLICIES = ['OWN'] as const;
export type OwnershipPolicy = (typeof OWNERSHIP_POLICIES)[number];

export interface UserScopeAssignment {
  scopeId: string; // '*', 'FIT', 'SE', 'FIT_SE_K18'
  scopeType: ScopeType;
}

export const RBAC_SCOPES = ['ALL', 'FACULTY', 'MAJOR', 'PROGRAM', 'OWN'] as const;
export type RbacScope = (typeof RBAC_SCOPES)[number];

export const ROLE_DEFAULT_SCOPES: Record<string, RbacScope> = {
  SYSTEM_ADMINISTRATOR: 'ALL',
  SCHOOL_LEADERSHIP: 'ALL',
  ACADEMIC_AFFAIRS_REPRESENTATIVE: 'ALL',
  FACULTY_ADMINISTRATOR: 'FACULTY',
  FACULTY_LEADERSHIP_REPRESENTATIVE: 'FACULTY',
  MAJOR_HEAD: 'MAJOR',
  KSTN_PROGRAM_COORDINATOR: 'PROGRAM',
  STUDENT: 'OWN',
};

export const RBAC_ACTIONS = ['READ', 'CREATE', 'UPDATE', 'DELETE', 'APPROVE'] as const;
export type RbacAction = (typeof RBAC_ACTIONS)[number];

export const RBAC_RESOURCES = [
  'PROGRAM',
  'CRITERIA',
  'ACHIEVEMENT',
  'APPLICATION',
  'CYCLE',
  'COORDINATOR',
  'USER',
  'ROLE',
  'FACULTY',
  'MAJOR',
  'REPORT',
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
    code: 'PROGRAM_DELETE',
    resource: 'PROGRAM',
    action: 'DELETE',
    name: 'Xóa chương trình đào tạo',
    description: 'Cho phép xóa chương trình đào tạo',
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

  // ACHIEVEMENT (Cổng Sinh viên)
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

  // APPLICATION
  {
    code: 'APPLICATION_READ',
    resource: 'APPLICATION',
    action: 'READ',
    name: 'Xem hồ sơ đăng ký',
    description: 'Cho phép xem danh sách và chi tiết hồ sơ xét tuyển',
  },
  {
    code: 'APPLICATION_CREATE',
    resource: 'APPLICATION',
    action: 'CREATE',
    name: 'Nộp hồ sơ xét tuyển',
    description: 'Cho phép nộp hồ sơ xét tuyển vào chương trình KSTN',
  },
  {
    code: 'APPLICATION_UPDATE',
    resource: 'APPLICATION',
    action: 'UPDATE',
    name: 'Cập nhật hồ sơ xét tuyển',
    description: 'Cho phép cập nhật thông tin trong hồ sơ',
  },
  {
    code: 'APPLICATION_DELETE',
    resource: 'APPLICATION',
    action: 'DELETE',
    name: 'Xóa / Rút hồ sơ xét tuyển',
    description: 'Cho phép xóa hoặc rút hồ sơ xét tuyển',
  },
  {
    code: 'APPLICATION_REVIEW',
    resource: 'APPLICATION',
    action: 'APPROVE',
    name: 'Đánh giá / Thẩm định hồ sơ xét tuyển',
    description: 'Cho phép xem xét và đánh giá tính hợp lệ của hồ sơ',
  },
  {
    code: 'APPLICATION_SCORE',
    resource: 'APPLICATION',
    action: 'UPDATE',
    name: 'Chấm điểm hồ sơ xét tuyển',
    description: 'Cho phép nhập và cập nhật điểm tiêu chí cho hồ sơ',
  },
  {
    code: 'APPLICATION_APPROVE',
    resource: 'APPLICATION',
    action: 'APPROVE',
    name: 'Phê duyệt hồ sơ xét tuyển',
    description: 'Cho phép xét duyệt, quyết định trúng tuyển hoặc từ chối hồ sơ',
  },

  // CYCLE (Đợt xét tuyển)
  {
    code: 'CYCLE_READ',
    resource: 'CYCLE',
    action: 'READ',
    name: 'Xem đợt xét tuyển',
    description: 'Cho phép xem danh sách và chi tiết các đợt xét tuyển KSTN',
  },
  {
    code: 'CYCLE_CREATE',
    resource: 'CYCLE',
    action: 'CREATE',
    name: 'Tạo đợt xét tuyển',
    description: 'Cho phép mở đợt xét tuyển mới',
  },
  {
    code: 'CYCLE_UPDATE',
    resource: 'CYCLE',
    action: 'UPDATE',
    name: 'Cập nhật đợt xét tuyển',
    description: 'Cho phép chỉnh sửa thông tin và cấu hình đợt xét tuyển',
  },
  {
    code: 'CYCLE_DELETE',
    resource: 'CYCLE',
    action: 'DELETE',
    name: 'Xóa đợt xét tuyển',
    description: 'Cho phép hủy hoặc xóa đợt xét tuyển',
  },
  {
    code: 'CYCLE_APPROVE',
    resource: 'CYCLE',
    action: 'APPROVE',
    name: 'Duyệt đợt xét tuyển & thẩm định hồ sơ',
    description: 'Cho phép thẩm định minh chứng, chấm điểm và phê duyệt hồ sơ ứng tuyển trong đợt',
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

  // FACULTY
  {
    code: 'FACULTY_READ',
    resource: 'FACULTY',
    action: 'READ',
    name: 'Xem danh sách khoa',
    description: 'Cho phép xem thông tin cơ cấu khoa',
  },
  {
    code: 'FACULTY_CREATE',
    resource: 'FACULTY',
    action: 'CREATE',
    name: 'Thêm mới khoa',
    description: 'Cho phép tạo mới đơn vị khoa',
  },
  {
    code: 'FACULTY_UPDATE',
    resource: 'FACULTY',
    action: 'UPDATE',
    name: 'Cập nhật thông tin khoa',
    description: 'Cho phép cập nhật thông tin khoa',
  },
  {
    code: 'FACULTY_DELETE',
    resource: 'FACULTY',
    action: 'DELETE',
    name: 'Xóa khoa',
    description: 'Cho phép xóa thông tin khoa',
  },

  // MAJOR
  {
    code: 'MAJOR_READ',
    resource: 'MAJOR',
    action: 'READ',
    name: 'Xem danh sách ngành',
    description: 'Cho phép xem thông tin các ngành đào tạo',
  },
  {
    code: 'MAJOR_CREATE',
    resource: 'MAJOR',
    action: 'CREATE',
    name: 'Thêm mới ngành',
    description: 'Cho phép tạo mới ngành đào tạo',
  },
  {
    code: 'MAJOR_UPDATE',
    resource: 'MAJOR',
    action: 'UPDATE',
    name: 'Cập nhật thông tin ngành',
    description: 'Cho phép cập nhật thông tin ngành đào tạo',
  },
  {
    code: 'MAJOR_DELETE',
    resource: 'MAJOR',
    action: 'DELETE',
    name: 'Xóa ngành',
    description: 'Cho phép xóa ngành đào tạo',
  },

  // REPORT
  {
    code: 'REPORT_READ',
    resource: 'REPORT',
    action: 'READ',
    name: 'Xem báo cáo thống kê',
    description: 'Cho phép xem báo cáo tuyển sinh và tiến độ',
  },
];

export const ROLE_BASE_PERMISSIONS: Record<string, string[]> = {
  SYSTEM_ADMINISTRATOR: [
    // Read-only monitoring on all business domains
    'PROGRAM_READ',
    'CRITERIA_READ',
    'APPLICATION_READ',
    'CYCLE_READ',
    'COORDINATOR_READ',
    'FACULTY_READ',
    'MAJOR_READ',
    'REPORT_READ',
    // Full technical administration
    'USER_READ',
    'USER_CREATE',
    'USER_UPDATE',
    'USER_DELETE',
    'ROLE_READ',
    'ROLE_CREATE',
    'ROLE_UPDATE',
    'ROLE_DELETE',
  ],
  SCHOOL_LEADERSHIP: [
    'PROGRAM_READ',
    'CRITERIA_READ',
    'APPLICATION_READ',
    'CYCLE_READ',
    'COORDINATOR_READ',
    'USER_READ',
    'ROLE_READ',
    'FACULTY_READ',
    'MAJOR_READ',
    'REPORT_READ',
  ],
  ACADEMIC_AFFAIRS_REPRESENTATIVE: [
    'PROGRAM_READ',
    'CRITERIA_READ',
    'APPLICATION_READ',
    'CYCLE_READ',
    'COORDINATOR_READ',
    'USER_READ',
    'ROLE_READ',
    'FACULTY_READ',
    'MAJOR_READ',
    'REPORT_READ',
  ],
  FACULTY_LEADERSHIP_REPRESENTATIVE: [
    'PROGRAM_READ',
    'CRITERIA_READ',
    'APPLICATION_READ',
    'CYCLE_READ',
    'COORDINATOR_READ',
    'USER_READ',
    'ROLE_READ',
    'FACULTY_READ',
    'MAJOR_READ',
    'REPORT_READ',
  ],
  FACULTY_ADMINISTRATOR: [
    'PROGRAM_READ',
    'CRITERIA_READ',
    'APPLICATION_READ',
    'CYCLE_READ',
    'COORDINATOR_READ',
    'COORDINATOR_CREATE',
    'COORDINATOR_UPDATE',
    'COORDINATOR_DELETE',
    'USER_READ',
    'USER_UPDATE',
    'ROLE_READ',
    'FACULTY_READ',
    'MAJOR_READ',
    'REPORT_READ',
  ],
  MAJOR_HEAD: [
    'PROGRAM_READ',
    'PROGRAM_CREATE',
    'PROGRAM_UPDATE',
    'PROGRAM_DELETE',
    'CRITERIA_READ',
    'CRITERIA_CREATE',
    'CRITERIA_UPDATE',
    'CRITERIA_DELETE',
    'COORDINATOR_READ',
    'COORDINATOR_CREATE',
    'COORDINATOR_UPDATE',
    'COORDINATOR_DELETE',
    'CYCLE_READ',
    'CYCLE_CREATE',
    'CYCLE_UPDATE',
    'CYCLE_DELETE',
    'CYCLE_APPROVE',
    'APPLICATION_READ',
    'APPLICATION_REVIEW',
    'APPLICATION_SCORE',
    'APPLICATION_UPDATE',
    'APPLICATION_APPROVE',
    'USER_READ',
    'FACULTY_READ',
    'MAJOR_READ',
    'REPORT_READ',
  ],
  KSTN_PROGRAM_COORDINATOR: [
    'PROGRAM_READ',
    'CRITERIA_READ',
    'CYCLE_READ',
    'CYCLE_UPDATE',
    'CYCLE_APPROVE',
    'APPLICATION_READ',
    'APPLICATION_REVIEW',
    'APPLICATION_SCORE',
    'APPLICATION_UPDATE',
    'REPORT_READ',
  ],
  STUDENT: [
    'PROGRAM_READ',
    'CRITERIA_READ',
    'ACHIEVEMENT_READ',
    'ACHIEVEMENT_CREATE',
    'ACHIEVEMENT_UPDATE',
    'ACHIEVEMENT_DELETE',
    'CYCLE_READ',
    'APPLICATION_READ',
    'APPLICATION_CREATE',
    'APPLICATION_UPDATE',
    'APPLICATION_DELETE',
  ],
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
