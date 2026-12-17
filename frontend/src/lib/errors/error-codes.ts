/**
 * Centralized Error Codes and Standardized Vietnamese Messages Dictionary.
 */

export const ERROR_CODE = {
  // Common & System
  INTERNAL_ERROR: 'INTERNAL_ERROR',
  BAD_REQUEST: 'BAD_REQUEST',
  VALIDATION_FAILED: 'VALIDATION_FAILED',
  NOT_FOUND: 'NOT_FOUND',
  FORBIDDEN_ACTION: 'FORBIDDEN_ACTION',
  UNAUTHORIZED: 'UNAUTHORIZED',
  CONFLICT: 'CONFLICT',

  // Auth & Identity
  USER_NOT_FOUND: 'USER_NOT_FOUND',
  USER_NOT_ACTIVE: 'USER_NOT_ACTIVE',
  USER_ALREADY_EXISTS: 'USER_ALREADY_EXISTS',
  EMAIL_ALREADY_EXISTS: 'EMAIL_ALREADY_EXISTS',
  INVALID_CREDENTIALS: 'INVALID_CREDENTIALS',
  AUTH_INVALID_CREDENTIALS: 'AUTH_INVALID_CREDENTIALS',
  TOKEN_EXPIRED: 'TOKEN_EXPIRED',
  AUTH_SESSION_EXPIRED: 'AUTH_SESSION_EXPIRED',
  STUDENT_NOT_VERIFIED: 'STUDENT_NOT_VERIFIED',
  STUDENT_REGISTRATION_FAILED: 'STUDENT_REGISTRATION_FAILED',
  INVALID_CONFIRMATION_PASSWORD: 'INVALID_CONFIRMATION_PASSWORD',

  // Roles & Permissions
  ROLE_NOT_FOUND: 'ROLE_NOT_FOUND',
  ROLE_ALREADY_EXISTS: 'ROLE_ALREADY_EXISTS',
  PERMISSION_DENIED: 'PERMISSION_DENIED',

  // Programs, Classes, Faculties, Majors
  PROGRAM_NOT_FOUND: 'PROGRAM_NOT_FOUND',
  PROGRAM_VERSION_NOT_FOUND: 'PROGRAM_VERSION_NOT_FOUND',
  PROGRAM_CLASS_NOT_FOUND: 'PROGRAM_CLASS_NOT_FOUND',
  FACULTY_NOT_FOUND: 'FACULTY_NOT_FOUND',
  MAJOR_NOT_FOUND: 'MAJOR_NOT_FOUND',
  CLASS_CAPACITY_EXCEEDED: 'CLASS_CAPACITY_EXCEEDED',
  PROGRAM_CLASS_CAPACITY_EXCEEDED: 'PROGRAM_CLASS_CAPACITY_EXCEEDED',
  PROGRAM_CLASS_CAPACITY_BELOW_ENROLLMENT: 'PROGRAM_CLASS_CAPACITY_BELOW_ENROLLMENT',
  PROGRAM_CLASS_NOT_CONFIGURED: 'PROGRAM_CLASS_NOT_CONFIGURED',
  PROGRAM_SCOPE_VIOLATION: 'PROGRAM_SCOPE_VIOLATION',
  PROGRAM_CODE_EXISTS: 'PROGRAM_CODE_EXISTS',
  PROGRAM_DELETE_BLOCKED: 'PROGRAM_DELETE_BLOCKED',

  // Admission & Evaluation Cycles
  CYCLE_NOT_FOUND: 'CYCLE_NOT_FOUND',
  CYCLE_ALREADY_EXISTS: 'CYCLE_ALREADY_EXISTS',
  CYCLE_ROUND_INVALID: 'CYCLE_ROUND_INVALID',
  CYCLE_NOT_OPEN: 'CYCLE_NOT_OPEN',
  CYCLE_DEADLINE_PASSED: 'CYCLE_DEADLINE_PASSED',
  CYCLE_NOT_ACCEPTING_APPLICATIONS: 'CYCLE_NOT_ACCEPTING_APPLICATIONS',
  CYCLE_REVIEW_NOT_ACTIVE: 'CYCLE_REVIEW_NOT_ACTIVE',
  CYCLE_CRITERIA_VERSION_CONFLICT: 'CYCLE_CRITERIA_VERSION_CONFLICT',
  CYCLE_CRITERIA_LOCKED: 'CYCLE_CRITERIA_LOCKED',
  CYCLE_CRITERIA_EMPTY: 'CYCLE_CRITERIA_EMPTY',
  CYCLE_CRITERIA_NOT_LINKED: 'CYCLE_CRITERIA_NOT_LINKED',
  CYCLE_CRITERIA_KIND_MISMATCH: 'CYCLE_CRITERIA_KIND_MISMATCH',
  CYCLE_CRITERIA_OUT_OF_SCOPE: 'CYCLE_CRITERIA_OUT_OF_SCOPE',
  CYCLE_CRITERIA_NOT_PUBLISHED: 'CYCLE_CRITERIA_NOT_PUBLISHED',
  CYCLE_ROSTER_EMPTY: 'CYCLE_ROSTER_EMPTY',
  CYCLE_NOT_IN_ROSTER: 'CYCLE_NOT_IN_ROSTER',
  PROGRAM_ROSTER_CYCLE_ALREADY_ACTIVE: 'PROGRAM_ROSTER_CYCLE_ALREADY_ACTIVE',
  CYCLE_PENDING_APPLICATIONS: 'CYCLE_PENDING_APPLICATIONS',
  CYCLE_ENROLLMENT_CONFLICT: 'CYCLE_ENROLLMENT_CONFLICT',
  CYCLE_STATUS_CONFLICT: 'CYCLE_STATUS_CONFLICT',
  CYCLE_RESULTS_LOCKED: 'CYCLE_RESULTS_LOCKED',
  CYCLE_DELETE_REQUIRES_PROGRAM_DELETE: 'CYCLE_DELETE_REQUIRES_PROGRAM_DELETE',
  PAPER_SUBMISSION_NOT_ALLOWED: 'PAPER_SUBMISSION_NOT_ALLOWED',

  // Scoring & Criteria
  SCORING_RULE_SET_NOT_FOUND: 'SCORING_RULE_SET_NOT_FOUND',
  CRITERION_NOT_FOUND: 'CRITERION_NOT_FOUND',
  CRITERION_TEMPLATE_NOT_FOUND: 'CRITERION_TEMPLATE_NOT_FOUND',
  SCORING_RULE_SET_LOCKED: 'SCORING_RULE_SET_LOCKED',
  INVALID_SCORE_RANGE: 'INVALID_SCORE_RANGE',
  CRITERION_VALIDATION_FAILED: 'CRITERION_VALIDATION_FAILED',
  MANDATORY_CRITERION_NOT_APPROVED: 'MANDATORY_CRITERION_NOT_APPROVED',
  SCORING_RULE_SET_DELETE_BLOCKED: 'SCORING_RULE_SET_DELETE_BLOCKED',
  SCORING_RULE_SET_DEACTIVATE_BLOCKED: 'SCORING_RULE_SET_DEACTIVATE_BLOCKED',
  SCORING_RULE_SET_NOT_ACTIVE: 'SCORING_RULE_SET_NOT_ACTIVE',
  SCORING_RULE_SET_VERSION_DELETE_BLOCKED: 'SCORING_RULE_SET_VERSION_DELETE_BLOCKED',
  SCORING_RULE_SET_VERSION_DEACTIVATE_BLOCKED: 'SCORING_RULE_SET_VERSION_DEACTIVATE_BLOCKED',
  SCORING_RULE_SET_VERSION_EDIT_BLOCKED: 'SCORING_RULE_SET_VERSION_EDIT_BLOCKED',
  SCORING_RULE_SET_VERSION_ARCHIVE_BLOCKED: 'SCORING_RULE_SET_VERSION_ARCHIVE_BLOCKED',
  SCORING_RULE_SET_VERSION_NOT_ACTIVE: 'SCORING_RULE_SET_VERSION_NOT_ACTIVE',

  // Achievements & Applications
  APPLICATION_NOT_FOUND: 'APPLICATION_NOT_FOUND',
  ACHIEVEMENT_NOT_FOUND: 'ACHIEVEMENT_NOT_FOUND',
  ACHIEVEMENT_TYPE_NOT_FOUND: 'ACHIEVEMENT_TYPE_NOT_FOUND',
  ACHIEVEMENT_LOCKED: 'ACHIEVEMENT_LOCKED',
  ACHIEVEMENT_WAREHOUSE_LIMIT_REACHED: 'ACHIEVEMENT_WAREHOUSE_LIMIT_REACHED',
  CRITERION_DECLARATION_INVALID: 'CRITERION_DECLARATION_INVALID',
  CRITERION_DECLARATION_DUPLICATE: 'CRITERION_DECLARATION_DUPLICATE',
  CRITERION_FILES_INVALID: 'CRITERION_FILES_INVALID',
  CRITERION_FILE_BINDINGS_INVALID: 'CRITERION_FILE_BINDINGS_INVALID',
  WAREHOUSE_ACHIEVEMENT_NOT_FOUND: 'WAREHOUSE_ACHIEVEMENT_NOT_FOUND',
  CRITERION_DECLARATION_CONTEXT_MISMATCH: 'CRITERION_DECLARATION_CONTEXT_MISMATCH',
  DECLARATION_ACHIEVEMENT_TYPE_IMMUTABLE: 'DECLARATION_ACHIEVEMENT_TYPE_IMMUTABLE',
  ACHIEVEMENT_EVIDENCE_CONTEXT_REQUIRED: 'ACHIEVEMENT_EVIDENCE_CONTEXT_REQUIRED',
  APPLICATION_ALREADY_EXISTS_IN_PROGRAM: 'APPLICATION_ALREADY_EXISTS_IN_PROGRAM',
  APPLICATION_ALREADY_SUBMITTED: 'APPLICATION_ALREADY_SUBMITTED',
  APPLICATION_NOT_SUBMITTED: 'APPLICATION_NOT_SUBMITTED',
  APPLICATION_LOCKED: 'APPLICATION_LOCKED',
  APPLICATION_DECISION_REASON_REQUIRED: 'APPLICATION_DECISION_REASON_REQUIRED',
  APPLICATION_BELOW_MINIMUM_SCORE: 'APPLICATION_BELOW_MINIMUM_SCORE',
  STUDENT_ALREADY_ENROLLED: 'STUDENT_ALREADY_ENROLLED',
  ADMISSION_ENROLLMENT_NOT_CREATED: 'ADMISSION_ENROLLMENT_NOT_CREATED',

  // Storage & Files
  FILE_NOT_FOUND: 'FILE_NOT_FOUND',
  FILE_TOO_LARGE: 'FILE_TOO_LARGE',
  UNSUPPORTED_FILE_TYPE: 'UNSUPPORTED_FILE_TYPE',
  SYSTEM_MAINTENANCE: 'SYSTEM_MAINTENANCE',
  NETWORK_ERROR: 'NETWORK_ERROR',
  UNKNOWN_ERROR: 'UNKNOWN_ERROR',
} as const;

export type ErrorCode = (typeof ERROR_CODE)[keyof typeof ERROR_CODE];

export const ERROR_MESSAGES: Record<string, string> = {
  INTERNAL_ERROR: 'Lỗi hệ thống nội bộ máy chủ. Vui lòng thử lại sau.',
  BAD_REQUEST: 'Yêu cầu không hợp lệ. Vui lòng kiểm tra lại dữ liệu.',
  VALIDATION_FAILED: 'Dữ liệu không đáp ứng quy chuẩn xác thực.',
  NOT_FOUND: 'Không tìm thấy tài nguyên yêu cầu trên máy chủ.',
  FORBIDDEN_ACTION: 'Bạn không có quyền thực hiện hành động này.',
  UNAUTHORIZED: 'Vui lòng đăng nhập để tiếp tục.',
  CONFLICT: 'Dữ liệu bị xung đột hoặc đã thay đổi trên hệ thống.',

  USER_NOT_FOUND: 'Không tìm thấy tài khoản người dùng.',
  USER_NOT_ACTIVE: 'Tài khoản người dùng đang bị khóa hoặc ngưng hoạt động.',
  USER_ALREADY_EXISTS: 'Tài khoản người dùng đã tồn tại trên hệ thống.',
  EMAIL_ALREADY_EXISTS: 'Địa chỉ email đã được sử dụng bởi tài khoản khác.',
  INVALID_CREDENTIALS: 'Thông tin đăng nhập không chính xác.',
  AUTH_INVALID_CREDENTIALS: 'Thông tin đăng nhập không chính xác.',
  TOKEN_EXPIRED: 'Mã xác thực đã hết hạn. Vui lòng yêu cầu mã mới.',
  AUTH_SESSION_EXPIRED: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
  STUDENT_NOT_VERIFIED: 'Hồ sơ sinh viên chưa hoàn tất xác thực email.',
  STUDENT_REGISTRATION_FAILED: 'Đăng ký tài khoản sinh viên không thành công.',
  INVALID_CONFIRMATION_PASSWORD: 'Mật khẩu xác nhận không chính xác.',

  ROLE_NOT_FOUND: 'Không tìm thấy vai trò người dùng.',
  ROLE_ALREADY_EXISTS: 'Mã vai trò đã tồn tại.',
  PERMISSION_DENIED: 'Bạn không có quyền truy cập dữ liệu hoặc thao tác này.',

  PROGRAM_NOT_FOUND: 'Không tìm thấy chương trình đào tạo.',
  PROGRAM_VERSION_NOT_FOUND: 'Không tìm thấy phiên bản chương trình đào tạo.',
  PROGRAM_CLASS_NOT_FOUND: 'Không tìm thấy lớp sinh hoạt KSTN.',
  FACULTY_NOT_FOUND: 'Không tìm thấy thông tin Khoa/Viện.',
  MAJOR_NOT_FOUND: 'Không tìm thấy thông tin Ngành đào tạo.',
  CLASS_CAPACITY_EXCEEDED: 'Sĩ số lớp vượt quá giới hạn cho phép.',
  PROGRAM_CLASS_NOT_CONFIGURED: 'Chương trình chưa được cấu hình lớp hoặc sĩ số tối đa mỗi lớp.',
  PROGRAM_SCOPE_VIOLATION: 'Chương trình hoặc tài nguyên ngoài phạm vi phân quyền của bạn.',
  PROGRAM_CODE_EXISTS: 'Mã chương trình đã tồn tại.',
  PROGRAM_DELETE_BLOCKED:
    'Chương trình đang có dữ liệu ràng buộc (đợt xét duyệt, lớp học, hồ sơ...) nên không thể xóa.',

  CYCLE_NOT_FOUND: 'Không tìm thấy đợt xét tuyển.',
  CYCLE_ALREADY_EXISTS: 'Đợt xét tuyển đã tồn tại.',
  CYCLE_ROUND_INVALID: 'Vòng xét chọn không hợp lệ hoặc đã qua thời hạn.',
  CYCLE_NOT_OPEN: 'Đợt xét duyệt hiện không mở nhận hồ sơ.',
  CYCLE_DEADLINE_PASSED: 'Đợt xét duyệt đã hết hạn nhận hồ sơ.',
  CYCLE_NOT_ACCEPTING_APPLICATIONS: 'Đợt xét tuyển đang tạm dừng nhận hồ sơ mới hoặc đã kết thúc.',
  CYCLE_REVIEW_NOT_ACTIVE:
    'Chỉ có thể thực hiện thẩm định và duyệt khi đợt xét duyệt đang ở trạng thái xét duyệt.',
  CYCLE_CRITERIA_VERSION_CONFLICT:
    'Trạng thái hoặc bộ tiêu chí của đợt đã thay đổi. Vui lòng tải lại dữ liệu.',
  CYCLE_CRITERIA_LOCKED:
    'Không thể đổi bộ tiêu chí vì đợt đã hoạt động. Bạn có thể dừng đợt và tạo lại với bộ tiêu chí mới.',
  CYCLE_CRITERIA_EMPTY: 'Phiên bản bộ tiêu chí chưa có tiêu chí nào.',
  CYCLE_CRITERIA_NOT_LINKED: 'Phiên bản bộ tiêu chí chưa được liên kết với chương trình học.',
  CYCLE_CRITERIA_KIND_MISMATCH:
    'Bộ tiêu chí không đúng loại đợt xét duyệt. Vui lòng chọn hoặc phân loại lại bộ tiêu chí.',
  CYCLE_CRITERIA_OUT_OF_SCOPE:
    'Bộ tiêu chí không thuộc khóa tuyển sinh hoặc phạm vi áp dụng của chương trình này.',
  CYCLE_CRITERIA_NOT_PUBLISHED:
    'Phiên bản bộ tiêu chí phải ở trạng thái đã công bố và còn khả dụng.',
  CYCLE_ROSTER_EMPTY:
    'Chương trình chưa có sinh viên đang học để lập danh sách xét duyệt bắt buộc.',
  CYCLE_NOT_IN_ROSTER: 'Sinh viên không thuộc danh sách xét duyệt của đợt này.',
  PROGRAM_ROSTER_CYCLE_ALREADY_ACTIVE:
    'Chương trình đã có một đợt xét lên lớp hoặc hoàn thành đang hoạt động. Hãy kết thúc đợt đó trước.',
  CYCLE_PENDING_APPLICATIONS:
    'Còn hồ sơ chưa có kết luận cuối cùng hoặc đang chờ bổ sung. Vui lòng xử lý trước khi kết thúc đợt.',
  CYCLE_ENROLLMENT_CONFLICT:
    'Một số sinh viên trong danh sách không còn ở trạng thái đang học. Vui lòng tải lại dữ liệu.',
  CYCLE_STATUS_CONFLICT: 'Trạng thái của đợt đã thay đổi. Vui lòng tải lại dữ liệu.',
  CYCLE_RESULTS_LOCKED: 'Đợt xét duyệt đã kết thúc, không thể chỉnh sửa kết quả duyệt.',
  PAPER_SUBMISSION_NOT_ALLOWED: 'Đợt xét duyệt này không cho phép nộp hồ sơ giấy.',

  SCORING_RULE_SET_NOT_FOUND: 'Không tìm thấy bộ tiêu chí đánh giá.',
  CRITERION_NOT_FOUND: 'Không tìm thấy tiêu chí đánh giá.',
  CRITERION_TEMPLATE_NOT_FOUND: 'Không tìm thấy mẫu tiêu chí.',
  SCORING_RULE_SET_LOCKED: 'Bộ tiêu chí đã ban hành không thể chỉnh sửa trực tiếp.',
  INVALID_SCORE_RANGE: 'Thang điểm hoặc mức quy đổi không hợp lệ.',
  CRITERION_VALIDATION_FAILED: 'Cấu hình tiêu chí đánh giá không hợp lệ.',
  MANDATORY_CRITERION_NOT_APPROVED: 'Còn tiêu chí bắt buộc chưa được thẩm định đạt.',
  SCORING_RULE_SET_DELETE_BLOCKED:
    'Bộ tiêu chí đã được gắn cho chương trình, đợt xét duyệt hoặc có dữ liệu liên kết nên không thể xóa vĩnh viễn.',
  SCORING_RULE_SET_DEACTIVATE_BLOCKED: 'Bộ tiêu chí còn được dùng bởi đợt xét duyệt chưa kết thúc.',
  SCORING_RULE_SET_NOT_ACTIVE:
    'Bộ tiêu chí đã dừng hoạt động và không thể gán mới vào chương trình hay đợt tuyển.',
  SCORING_RULE_SET_VERSION_DELETE_BLOCKED:
    'Phiên bản đã có dữ liệu liên kết nên không thể xóa vĩnh viễn.',
  SCORING_RULE_SET_VERSION_DEACTIVATE_BLOCKED:
    'Phiên bản còn được dùng bởi đợt xét duyệt chưa kết thúc.',
  SCORING_RULE_SET_VERSION_EDIT_BLOCKED:
    'Bộ tiêu chí đã được gắn cho chương trình hoặc đợt xét duyệt. Hãy tạo phiên bản mới để chỉnh sửa.',
  SCORING_RULE_SET_VERSION_ARCHIVE_BLOCKED:
    'Phiên bản đã được công bố hoặc có dữ liệu liên kết nên không thể lưu trữ.',
  SCORING_RULE_SET_VERSION_NOT_ACTIVE:
    'Phiên bản bộ tiêu chí đã dừng hoạt động và không thể áp dụng cho đợt mới.',

  APPLICATION_NOT_FOUND: 'Không tìm thấy hồ sơ xét tuyển.',
  ACHIEVEMENT_NOT_FOUND: 'Không tìm thấy thành tích ứng tuyển.',
  ACHIEVEMENT_TYPE_NOT_FOUND: 'Không tìm thấy loại thành tích trong danh mục.',
  ACHIEVEMENT_LOCKED: 'Thành tích đang được sử dụng trong hồ sơ nên không thể thay đổi.',
  ACHIEVEMENT_WAREHOUSE_LIMIT_REACHED:
    'Kho thành tích cá nhân đã đầy (tối đa 20 mục). Vui lòng xóa bớt mục trong kho trước khi lưu thêm, hoặc bỏ chọn lưu vào kho.',
  CRITERION_DECLARATION_INVALID:
    'Thông tin khai báo chưa hợp lệ theo yêu cầu của tiêu chí. Vui lòng kiểm tra lại.',
  CRITERION_DECLARATION_DUPLICATE:
    'Thành tích có nội dung và minh chứng y hệt đã tồn tại trong tiêu chí này. Vui lòng chọn trực tiếp bản khai hiện có.',
  CRITERION_FILES_INVALID: 'Danh sách tệp minh chứng không hợp lệ theo yêu cầu của tiêu chí.',
  CRITERION_FILE_BINDINGS_INVALID:
    'Gán tệp vào câu hỏi không hợp lệ hoặc thiếu tệp cho câu hỏi bắt buộc.',
  WAREHOUSE_ACHIEVEMENT_NOT_FOUND: 'Mục thành tích không còn trong kho cá nhân của bạn.',
  CRITERION_DECLARATION_CONTEXT_MISMATCH: 'Bản khai không khớp với đợt hoặc tiêu chí đang chọn.',
  DECLARATION_ACHIEVEMENT_TYPE_IMMUTABLE:
    'Không thể thay đổi loại thành tích của bản khai theo đợt.',
  ACHIEVEMENT_EVIDENCE_CONTEXT_REQUIRED:
    'Cần cung cấp mã bản khai để gỡ tệp minh chứng dùng chung.',
  APPLICATION_ALREADY_EXISTS_IN_PROGRAM:
    'Bạn đã nộp một hồ sơ xét duyệt trong chương trình này ở một đợt đang mở.',
  APPLICATION_ALREADY_SUBMITTED: 'Hồ sơ đã được nộp và không thể chỉnh sửa.',
  APPLICATION_NOT_SUBMITTED: 'Hồ sơ chưa được nộp hoặc đã bị hủy, không thể thực hiện xét duyệt.',
  APPLICATION_LOCKED: 'Hồ sơ đang trong quá trình chấm hoặc đã chốt kết quả.',
  APPLICATION_DECISION_REASON_REQUIRED:
    'Vui lòng nhập lý do cho quyết định không đạt hoặc yêu cầu bổ sung.',
  APPLICATION_BELOW_MINIMUM_SCORE:
    'Điểm đánh giá của hồ sơ chưa đạt mức điểm tối thiểu để duyệt đạt.',
  STUDENT_ALREADY_ENROLLED: 'Sinh viên đã được ghi nhận nhập học trong chương trình.',
  ADMISSION_ENROLLMENT_NOT_CREATED: 'Không thể xếp lớp hoặc tạo bản ghi nhập học cho sinh viên.',

  FILE_NOT_FOUND: 'Không tìm thấy tệp minh chứng yêu cầu.',
  FILE_TOO_LARGE: 'Tệp tải lên vượt quá dung lượng cho phép.',
  UNSUPPORTED_FILE_TYPE: 'Định dạng tệp không được hỗ trợ.',
  SYSTEM_MAINTENANCE: 'Hệ thống hiện đang bảo trì dành cho sinh viên. Vui lòng quay lại sau.',
  NETWORK_ERROR: 'Không thể kết nối đến máy chủ. Vui lòng kiểm tra kết nối mạng của bạn.',
  UNKNOWN_ERROR: 'Đã xảy ra lỗi không xác định. Vui lòng thử lại sau.',
};
