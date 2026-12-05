import type { PermissionDefinition, RbacAction, RbacResource } from './rbac.types';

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
    'Phê duyệt hồ sơ trong đợt',
    'Cho phép thẩm định, chấm điểm và phê duyệt hồ sơ sinh viên trong đợt xét tuyển',
  ),

  // PROPOSAL (Phê duyệt danh sách trúng tuyển)
  perm(
    'PROPOSAL_READ',
    'PROPOSAL',
    'READ',
    'Xem danh sách phê duyệt',
    'Cho phép truy cập mục Phê duyệt, xem danh sách tờ trình và mẫu đơn Phụ lục 2',
  ),
  perm(
    'PROPOSAL_CREATE',
    'PROPOSAL',
    'CREATE',
    'Lập & gửi trình phê duyệt',
    'Cho phép lập dự thảo, gửi hoặc trình lại danh sách đề xuất trúng tuyển và công bố kết quả',
  ),
  perm(
    'PROPOSAL_APPROVE',
    'PROPOSAL',
    'APPROVE',
    'Thẩm định & phê duyệt tờ trình',
    'Cho phép Phòng Đào tạo thẩm định/trả kết quả và Ban Giám hiệu phê duyệt hoặc yêu cầu điều chỉnh',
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
    'Cho phép xem danh sách khoa đào tạo',
  ),
  perm('FACULTY_CREATE', 'FACULTY', 'CREATE', 'Tạo mới khoa', 'Cho phép thêm mới khoa đào tạo'),
  perm('FACULTY_UPDATE', 'FACULTY', 'UPDATE', 'Cập nhật khoa', 'Cho phép chỉnh sửa thông tin khoa'),
  perm('FACULTY_DELETE', 'FACULTY', 'DELETE', 'Xóa khoa', 'Cho phép xóa khoa đào tạo'),

  // MAJOR (Quản lý ngành)
  perm('MAJOR_READ', 'MAJOR', 'READ', 'Xem quản lý ngành', 'Cho phép xem danh sách ngành đào tạo'),
  perm(
    'MAJOR_CREATE',
    'MAJOR',
    'CREATE',
    'Tạo mới ngành đào tạo',
    'Cho phép thêm mới ngành đào tạo thuộc khoa',
  ),
  perm(
    'MAJOR_UPDATE',
    'MAJOR',
    'UPDATE',
    'Cập nhật ngành đào tạo',
    'Cho phép chỉnh sửa thông tin ngành đào tạo',
  ),
  perm(
    'MAJOR_DELETE',
    'MAJOR',
    'DELETE',
    'Xóa ngành đào tạo',
    'Cho phép xóa ngành đào tạo khỏi danh mục',
  ),

  // STUDENT (Quản lý sinh viên)
  perm(
    'STUDENT_READ',
    'STUDENT',
    'READ',
    'Xem quản lý sinh viên',
    'Cho phép xem danh sách, thông tin chi tiết và xuất Excel sinh viên theo khoa/ngành',
  ),
  perm(
    'STUDENT_CREATE',
    'STUDENT',
    'CREATE',
    'Thêm & nhập sinh viên',
    'Cho phép thêm mới sinh viên và nhập danh sách sinh viên từ file Excel',
  ),
  perm(
    'STUDENT_UPDATE',
    'STUDENT',
    'UPDATE',
    'Cập nhật sinh viên',
    'Cho phép chỉnh sửa thông tin sinh viên theo ngành',
  ),
  perm(
    'STUDENT_DELETE',
    'STUDENT',
    'DELETE',
    'Xóa sinh viên',
    'Cho phép xóa sinh viên khỏi danh sách ngành',
  ),
];
