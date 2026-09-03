export const SCOPE_TYPES = ['ALL', 'FACULTY', 'MAJOR', 'PROGRAM'] as const;
export type ScopeType = (typeof SCOPE_TYPES)[number];

export const OWNERSHIP_POLICIES = ['OWN'] as const;
export type OwnershipPolicy = (typeof OWNERSHIP_POLICIES)[number];

export interface UserScopeAssignment {
  scopeId: string; // '*', 'FIT', 'SE', 'FIT_SE_K18'
  scopeType: ScopeType;
}

export const RBAC_SCOPES = ['ALL', 'FACULTY', 'MAJOR', 'OWN'] as const;
export type RbacScope = (typeof RBAC_SCOPES)[number];

export const RBAC_ACTIONS = [
  'READ',
  'CREATE',
  'UPDATE',
  'DELETE',
  'APPROVE',
] as const;
export type RbacAction = (typeof RBAC_ACTIONS)[number];

export const RBAC_RESOURCES = [
  'PROGRAM',
  'CRITERIA',
  'ACHIEVEMENT',
  'APPLICATION',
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
  {
    code: 'PROGRAM_APPROVE',
    resource: 'PROGRAM',
    action: 'APPROVE',
    name: 'Phê duyệt / Công bố chương trình đào tạo',
    description: 'Cho phép phê duyệt cấu trúc và công bố chương trình đào tạo',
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
  {
    code: 'CRITERIA_APPROVE',
    resource: 'CRITERIA',
    action: 'APPROVE',
    name: 'Phê duyệt / Ban hành bộ tiêu chí',
    description: 'Cho phép phê duyệt và ban hành áp dụng bộ tiêu chí chính thức',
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
  {
    code: 'ACHIEVEMENT_APPROVE',
    resource: 'ACHIEVEMENT',
    action: 'APPROVE',
    name: 'Thẩm định & Phê duyệt thành tích',
    description: 'Cho phép thẩm định, phê duyệt hoặc từ chối minh chứng thành tích',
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
    description: 'Cho phép chỉnh sửa phạm vi phân công, chương trình và bộ tiêu chí của người phụ trách',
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
  {
    code: 'USER_APPROVE',
    resource: 'USER',
    action: 'APPROVE',
    name: 'Phê duyệt phân quyền phụ trách',
    description: 'Cho phép phân công và phê duyệt người phụ trách ngành/khoa',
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
  {
    code: 'REPORT_CREATE',
    resource: 'REPORT',
    action: 'CREATE',
    name: 'Tạo mẫu báo cáo',
    description: 'Cho phép tạo mới mẫu báo cáo',
  },
  {
    code: 'REPORT_UPDATE',
    resource: 'REPORT',
    action: 'UPDATE',
    name: 'Cập nhật báo cáo',
    description: 'Cho phép chỉnh sửa cấu hình báo cáo',
  },
  {
    code: 'REPORT_DELETE',
    resource: 'REPORT',
    action: 'DELETE',
    name: 'Xóa báo cáo',
    description: 'Cho phép xóa báo cáo',
  },
  {
    code: 'REPORT_APPROVE',
    resource: 'REPORT',
    action: 'APPROVE',
    name: 'Phê duyệt / Xuất báo cáo',
    description: 'Cho phép phê duyệt và xuất báo cáo dữ liệu chính thức',
  },
];

export const ROLE_BASE_PERMISSIONS: Record<string, string[]> = {
  SYSTEM_ADMINISTRATOR: SYSTEM_PERMISSIONS.map((p) => p.code),
  SCHOOL_LEADERSHIP: [
    'PROGRAM_READ',
    'CRITERIA_READ',
    'ACHIEVEMENT_READ',
    'APPLICATION_READ',
    'COORDINATOR_READ',
    'USER_READ',
    'FACULTY_READ',
    'MAJOR_READ',
    'REPORT_READ',
    'REPORT_APPROVE',
  ],
  ACADEMIC_AFFAIRS_REPRESENTATIVE: [
    'PROGRAM_READ',
    'CRITERIA_READ',
    'ACHIEVEMENT_READ',
    'APPLICATION_READ',
    'COORDINATOR_READ',
    'USER_READ',
    'FACULTY_READ',
    'MAJOR_READ',
    'REPORT_READ',
    'REPORT_CREATE',
    'REPORT_UPDATE',
    'REPORT_APPROVE',
  ],
  FACULTY_LEADERSHIP_REPRESENTATIVE: [
    'PROGRAM_READ',
    'CRITERIA_READ',
    'ACHIEVEMENT_READ',
    'APPLICATION_READ',
    'COORDINATOR_READ',
    'USER_READ',
    'FACULTY_READ',
    'MAJOR_READ',
    'REPORT_READ',
  ],
  FACULTY_ADMINISTRATOR: [
    'PROGRAM_READ',
    'CRITERIA_READ',
    'ACHIEVEMENT_READ',
    'APPLICATION_READ',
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
    'MAJOR_READ',
    'REPORT_READ',
  ],
  MAJOR_HEAD: [
    'PROGRAM_READ',
    'PROGRAM_CREATE',
    'PROGRAM_UPDATE',
    'PROGRAM_DELETE',
    'PROGRAM_APPROVE',
    'CRITERIA_READ',
    'CRITERIA_CREATE',
    'CRITERIA_UPDATE',
    'CRITERIA_DELETE',
    'CRITERIA_APPROVE',
    'COORDINATOR_READ',
    'COORDINATOR_CREATE',
    'COORDINATOR_UPDATE',
    'COORDINATOR_DELETE',
    'APPLICATION_READ',
    'APPLICATION_APPROVE',
    'ACHIEVEMENT_READ',
    'ACHIEVEMENT_APPROVE',
    'USER_READ',
    'FACULTY_READ',
    'MAJOR_READ',
    'REPORT_READ',
  ],
  KSTN_PROGRAM_COORDINATOR: [
    'PROGRAM_READ',
    'CRITERIA_READ',
    'APPLICATION_READ',
    'APPLICATION_REVIEW',
    'APPLICATION_SCORE',
    'APPLICATION_UPDATE',
    'APPLICATION_APPROVE',
    'ACHIEVEMENT_READ',
    'ACHIEVEMENT_APPROVE',
    'REPORT_READ',
  ],
  STUDENT: [
    'PROGRAM_READ',
    'CRITERIA_READ',
    'ACHIEVEMENT_READ',
    'ACHIEVEMENT_CREATE',
    'ACHIEVEMENT_UPDATE',
    'ACHIEVEMENT_DELETE',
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

