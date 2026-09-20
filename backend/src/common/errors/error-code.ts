import { HttpStatus } from '@nestjs/common';

export enum ErrorCode {
  // Common & System
  INTERNAL_ERROR = 'INTERNAL_ERROR',
  BAD_REQUEST = 'BAD_REQUEST',
  VALIDATION_FAILED = 'VALIDATION_FAILED',
  NOT_FOUND = 'NOT_FOUND',
  FORBIDDEN_ACTION = 'FORBIDDEN_ACTION',
  UNAUTHORIZED = 'UNAUTHORIZED',
  CONFLICT = 'CONFLICT',

  // Auth & Identity
  USER_NOT_FOUND = 'USER_NOT_FOUND',
  USER_NOT_ACTIVE = 'USER_NOT_ACTIVE',
  USER_ALREADY_EXISTS = 'USER_ALREADY_EXISTS',
  EMAIL_ALREADY_EXISTS = 'EMAIL_ALREADY_EXISTS',
  INVALID_CREDENTIALS = 'INVALID_CREDENTIALS',
  TOKEN_EXPIRED = 'TOKEN_EXPIRED',
  STUDENT_NOT_VERIFIED = 'STUDENT_NOT_VERIFIED',
  STUDENT_REGISTRATION_FAILED = 'STUDENT_REGISTRATION_FAILED',

  // Roles & Permissions
  ROLE_NOT_FOUND = 'ROLE_NOT_FOUND',
  ROLE_ALREADY_EXISTS = 'ROLE_ALREADY_EXISTS',
  PERMISSION_DENIED = 'PERMISSION_DENIED',

  // Programs, Classes, Faculties, Majors
  PROGRAM_NOT_FOUND = 'PROGRAM_NOT_FOUND',
  PROGRAM_VERSION_NOT_FOUND = 'PROGRAM_VERSION_NOT_FOUND',
  PROGRAM_CLASS_NOT_FOUND = 'PROGRAM_CLASS_NOT_FOUND',
  FACULTY_NOT_FOUND = 'FACULTY_NOT_FOUND',
  MAJOR_NOT_FOUND = 'MAJOR_NOT_FOUND',
  CLASS_CAPACITY_EXCEEDED = 'CLASS_CAPACITY_EXCEEDED',
  PROGRAM_SCOPE_VIOLATION = 'PROGRAM_SCOPE_VIOLATION',

  // Admission & Evaluation Cycles
  CYCLE_NOT_FOUND = 'CYCLE_NOT_FOUND',
  CYCLE_ALREADY_EXISTS = 'CYCLE_ALREADY_EXISTS',
  CYCLE_ROUND_INVALID = 'CYCLE_ROUND_INVALID',
  CYCLE_NOT_OPEN = 'CYCLE_NOT_OPEN',

  // Scoring & Criteria
  SCORING_RULE_SET_NOT_FOUND = 'SCORING_RULE_SET_NOT_FOUND',
  CRITERION_NOT_FOUND = 'CRITERION_NOT_FOUND',
  CRITERION_TEMPLATE_NOT_FOUND = 'CRITERION_TEMPLATE_NOT_FOUND',
  SCORING_RULE_SET_LOCKED = 'SCORING_RULE_SET_LOCKED',
  INVALID_SCORE_RANGE = 'INVALID_SCORE_RANGE',
  CRITERION_VALIDATION_FAILED = 'CRITERION_VALIDATION_FAILED',

  // Achievements & Applications
  APPLICATION_NOT_FOUND = 'APPLICATION_NOT_FOUND',
  ACHIEVEMENT_NOT_FOUND = 'ACHIEVEMENT_NOT_FOUND',
  ACHIEVEMENT_TYPE_NOT_FOUND = 'ACHIEVEMENT_TYPE_NOT_FOUND',
  APPLICATION_ALREADY_SUBMITTED = 'APPLICATION_ALREADY_SUBMITTED',
  APPLICATION_LOCKED = 'APPLICATION_LOCKED',

  // Extraction & Storage
  EXTRACTION_JOB_NOT_FOUND = 'EXTRACTION_JOB_NOT_FOUND',
  FILE_NOT_FOUND = 'FILE_NOT_FOUND',
  FILE_UPLOAD_FAILED = 'FILE_UPLOAD_FAILED',
  STORAGE_OPERATION_FAILED = 'STORAGE_OPERATION_FAILED',
}

export interface ErrorDefinition {
  status: HttpStatus;
  message: string;
}

export const ERROR_DEFINITIONS: Record<ErrorCode, ErrorDefinition> = {
  [ErrorCode.INTERNAL_ERROR]: {
    status: HttpStatus.INTERNAL_SERVER_ERROR,
    message: 'Đã xảy ra lỗi nội bộ hệ thống.',
  },
  [ErrorCode.BAD_REQUEST]: {
    status: HttpStatus.BAD_REQUEST,
    message: 'Yêu cầu không hợp lệ.',
  },
  [ErrorCode.VALIDATION_FAILED]: {
    status: HttpStatus.BAD_REQUEST,
    message: 'Dữ liệu cung cấp không vượt qua kiểm tra hợp lệ.',
  },
  [ErrorCode.NOT_FOUND]: {
    status: HttpStatus.NOT_FOUND,
    message: 'Không tìm thấy tài nguyên yêu cầu.',
  },
  [ErrorCode.FORBIDDEN_ACTION]: {
    status: HttpStatus.FORBIDDEN,
    message: 'Bạn không có quyền thực hiện thao tác này.',
  },
  [ErrorCode.UNAUTHORIZED]: {
    status: HttpStatus.UNAUTHORIZED,
    message: 'Phiên làm việc không hợp lệ hoặc đã hết hạn.',
  },
  [ErrorCode.CONFLICT]: {
    status: HttpStatus.CONFLICT,
    message: 'Dữ liệu bị xung đột hoặc đã tồn tại.',
  },

  [ErrorCode.USER_NOT_FOUND]: {
    status: HttpStatus.NOT_FOUND,
    message: 'Không tìm thấy thông tin người dùng.',
  },
  [ErrorCode.USER_NOT_ACTIVE]: {
    status: HttpStatus.FORBIDDEN,
    message: 'Tài khoản người dùng đang bị khóa hoặc ngưng hoạt động.',
  },
  [ErrorCode.USER_ALREADY_EXISTS]: {
    status: HttpStatus.CONFLICT,
    message: 'Người dùng đã tồn tại trong hệ thống.',
  },
  [ErrorCode.EMAIL_ALREADY_EXISTS]: {
    status: HttpStatus.CONFLICT,
    message: 'Địa chỉ email đã được sử dụng.',
  },
  [ErrorCode.INVALID_CREDENTIALS]: {
    status: HttpStatus.UNAUTHORIZED,
    message: 'Thông tin đăng nhập không chính xác.',
  },
  [ErrorCode.TOKEN_EXPIRED]: {
    status: HttpStatus.UNAUTHORIZED,
    message: 'Mã xác thực đã hết hạn.',
  },
  [ErrorCode.STUDENT_NOT_VERIFIED]: {
    status: HttpStatus.FORBIDDEN,
    message: 'Hồ sơ sinh viên chưa được xác thực email.',
  },
  [ErrorCode.STUDENT_REGISTRATION_FAILED]: {
    status: HttpStatus.BAD_REQUEST,
    message: 'Đăng ký tài khoản sinh viên không thành công.',
  },

  [ErrorCode.ROLE_NOT_FOUND]: {
    status: HttpStatus.NOT_FOUND,
    message: 'Vai trò người dùng không tồn tại.',
  },
  [ErrorCode.ROLE_ALREADY_EXISTS]: {
    status: HttpStatus.CONFLICT,
    message: 'Mã vai trò đã tồn tại.',
  },
  [ErrorCode.PERMISSION_DENIED]: {
    status: HttpStatus.FORBIDDEN,
    message: 'Từ chối quyền truy cập tài nguyên.',
  },

  [ErrorCode.PROGRAM_NOT_FOUND]: {
    status: HttpStatus.NOT_FOUND,
    message: 'Không tìm thấy chương trình đào tạo.',
  },
  [ErrorCode.PROGRAM_VERSION_NOT_FOUND]: {
    status: HttpStatus.NOT_FOUND,
    message: 'Không tìm thấy phiên bản chương trình đào tạo.',
  },
  [ErrorCode.PROGRAM_CLASS_NOT_FOUND]: {
    status: HttpStatus.NOT_FOUND,
    message: 'Không tìm thấy lớp sinh hoạt KSTN.',
  },
  [ErrorCode.FACULTY_NOT_FOUND]: {
    status: HttpStatus.NOT_FOUND,
    message: 'Không tìm thấy thông tin Khoa/Viện.',
  },
  [ErrorCode.MAJOR_NOT_FOUND]: {
    status: HttpStatus.NOT_FOUND,
    message: 'Không tìm thấy thông tin Ngành đào tạo.',
  },
  [ErrorCode.CLASS_CAPACITY_EXCEEDED]: {
    status: HttpStatus.BAD_REQUEST,
    message: 'Sĩ số lớp vượt quá giới hạn cho phép.',
  },
  [ErrorCode.PROGRAM_SCOPE_VIOLATION]: {
    status: HttpStatus.BAD_REQUEST,
    message: 'Chương trình không thuộc phạm vi do bạn quản lý.',
  },

  [ErrorCode.CYCLE_NOT_FOUND]: {
    status: HttpStatus.NOT_FOUND,
    message: 'Không tìm thấy đợt xét chọn.',
  },
  [ErrorCode.CYCLE_ALREADY_EXISTS]: {
    status: HttpStatus.CONFLICT,
    message: 'Đợt xét chọn đã tồn tại.',
  },
  [ErrorCode.CYCLE_ROUND_INVALID]: {
    status: HttpStatus.BAD_REQUEST,
    message: 'Vòng xét chọn không hợp lệ hoặc đã qua thời hạn.',
  },
  [ErrorCode.CYCLE_NOT_OPEN]: {
    status: HttpStatus.BAD_REQUEST,
    message: 'Đợt xét chọn hiện không mở tiếp nhận hồ sơ.',
  },

  [ErrorCode.SCORING_RULE_SET_NOT_FOUND]: {
    status: HttpStatus.NOT_FOUND,
    message: 'Không tìm thấy bộ tiêu chí đánh giá.',
  },
  [ErrorCode.CRITERION_NOT_FOUND]: {
    status: HttpStatus.NOT_FOUND,
    message: 'Không tìm thấy tiêu chí đánh giá.',
  },
  [ErrorCode.CRITERION_TEMPLATE_NOT_FOUND]: {
    status: HttpStatus.NOT_FOUND,
    message: 'Không tìm thấy mẫu tiêu chí.',
  },
  [ErrorCode.SCORING_RULE_SET_LOCKED]: {
    status: HttpStatus.BAD_REQUEST,
    message: 'Bộ tiêu chí đã ban hành không thể chỉnh sửa trực tiếp.',
  },
  [ErrorCode.INVALID_SCORE_RANGE]: {
    status: HttpStatus.BAD_REQUEST,
    message: 'Thang điểm hoặc mức quy đổi không hợp lệ.',
  },
  [ErrorCode.CRITERION_VALIDATION_FAILED]: {
    status: HttpStatus.BAD_REQUEST,
    message: 'Cấu hình tiêu chí đánh giá không hợp lệ.',
  },

  [ErrorCode.APPLICATION_NOT_FOUND]: {
    status: HttpStatus.NOT_FOUND,
    message: 'Không tìm thấy hồ sơ ứng tuyển KSTN.',
  },
  [ErrorCode.ACHIEVEMENT_NOT_FOUND]: {
    status: HttpStatus.NOT_FOUND,
    message: 'Không tìm thấy thành tích ứng tuyển.',
  },
  [ErrorCode.ACHIEVEMENT_TYPE_NOT_FOUND]: {
    status: HttpStatus.NOT_FOUND,
    message: 'Không tìm thấy loại thành tích trong danh mục.',
  },
  [ErrorCode.APPLICATION_ALREADY_SUBMITTED]: {
    status: HttpStatus.BAD_REQUEST,
    message: 'Hồ sơ đã được nộp, không thể chỉnh sửa.',
  },
  [ErrorCode.APPLICATION_LOCKED]: {
    status: HttpStatus.BAD_REQUEST,
    message: 'Hồ sơ đang trong quá trình chấm hoặc đã chốt kết quả.',
  },

  [ErrorCode.EXTRACTION_JOB_NOT_FOUND]: {
    status: HttpStatus.NOT_FOUND,
    message: 'Không tìm thấy tiến trình trích xuất minh chứng.',
  },
  [ErrorCode.FILE_NOT_FOUND]: {
    status: HttpStatus.NOT_FOUND,
    message: 'Không tìm thấy tệp minh chứng yêu cầu.',
  },
  [ErrorCode.FILE_UPLOAD_FAILED]: {
    status: HttpStatus.BAD_REQUEST,
    message: 'Tải tệp minh chứng lên máy chủ thất bại.',
  },
  [ErrorCode.STORAGE_OPERATION_FAILED]: {
    status: HttpStatus.INTERNAL_SERVER_ERROR,
    message: 'Lỗi lưu trữ tệp tin đối tượng.',
  },
};
