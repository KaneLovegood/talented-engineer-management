/**
 * Centralized Notification Messages Dictionary for Frontend.
 * Standardizes toast, banner, and feedback messages across all modules.
 */

export const NOTIFICATION_MESSAGES = {
  AUTH: {
    LOGIN_SUCCESS: 'Đăng nhập thành công. Chào mừng bạn quay trở lại!',
    LOGOUT_SUCCESS: 'Đã đăng xuất khỏi hệ thống an toàn.',
    PASSWORD_CHANGED:
      'Đổi mật khẩu thành công. Vui lòng sử dụng mật khẩu mới cho lần đăng nhập tiếp theo.',
    PASSWORD_RESET_SENT: 'Mã xác thực đã được gửi tới email của bạn. Vui lòng kiểm tra hộp thư.',
    PASSWORD_RESET_SUCCESS: 'Đặt lại mật khẩu thành công. Bạn có thể đăng nhập ngay bây giờ.',
    PROFILE_UPDATED: 'Cập nhật thông tin tài khoản thành công.',
    AVATAR_UPDATED: 'Cập nhật ảnh đại diện thành công.',
  },

  APPLICATION: {
    DRAFT_SAVED: 'Đã lưu bản nháp hồ sơ thành công.',
    DRAFT_CANCELLED: 'Đã hủy bản nháp hồ sơ thành công.',
    SUBMITTED: 'Hồ sơ xét tuyển đã được nộp thành công. Vui lòng theo dõi kết quả thẩm định.',
    RESUBMITTED: 'Đã gửi lại hồ sơ cập nhật thành công.',
    REAPPLIED: 'Đã gửi yêu cầu xét tuyển lại thành công.',
    DECISION_SAVED: 'Đã lưu kết quả thẩm định hồ sơ.',
    APPROVED: 'Hồ sơ đã được thẩm định đạt yêu cầu.',
    REJECTED: 'Đã ghi nhận kết quả không đạt cho hồ sơ.',
    SUPPLEMENT_REQUESTED: 'Đã gửi yêu cầu bổ sung minh chứng tới sinh viên.',
    UNDO_SUCCESS: 'Đã hoàn tác kết quả thẩm định hồ sơ.',
  },

  ACHIEVEMENT: {
    CREATED: 'Đã thêm thành tích mới thành công.',
    UPDATED: 'Đã cập nhật thông tin thành tích.',
    DELETED: 'Đã xóa thành tích khỏi danh sách.',
    EVIDENCE_ATTACHED: 'Đã đính kèm tệp minh chứng thành công.',
    EVIDENCE_REMOVED: 'Đã gỡ tệp minh chứng khỏi thành tích.',
  },

  CYCLE: {
    CREATED: 'Đã tạo đợt xét tuyển mới thành công.',
    UPDATED: 'Đã lưu các thay đổi của đợt xét tuyển.',
    DELETED: 'Đã xóa đợt xét tuyển thành công.',
    STATUS_UPDATED: 'Đã cập nhật trạng thái đợt xét tuyển.',
    INTAKE_PAUSED: 'Đã tạm dừng tiếp nhận hồ sơ mới cho đợt này.',
    INTAKE_RESUMED: 'Đã mở lại tiếp nhận hồ sơ mới cho đợt này.',
    PROPOSAL_SUBMITTED: 'Đã gửi trình dự thảo danh sách trúng tuyển thành công.',
    PROPOSAL_FORWARDED: 'Đã chuyển tiếp danh sách trúng tuyển lên Ban Giám hiệu.',
    PROPOSAL_DECIDED: 'Đã ghi nhận quyết định phê duyệt danh sách trúng tuyển.',
    PUBLISHED: 'Đã công bố kết quả đợt xét tuyển thành công.',
  },

  CRITERIA: {
    CREATED: 'Đã tạo bộ tiêu chí đánh giá mới.',
    UPDATED: 'Đã cập nhật cấu hình bộ tiêu chí.',
    VERSION_CREATED: 'Đã tạo phiên bản mới cho bộ tiêu chí.',
    VERSION_PUBLISHED: 'Đã ban hành phiên bản bộ tiêu chí thành công.',
    VERSION_ARCHIVED: 'Đã lưu trữ phiên bản bộ tiêu chí.',
    DELETED: 'Đã xóa bộ tiêu chí thành công.',
  },

  CLASS: {
    STUDENT_ADDED: 'Đã thêm sinh viên vào lớp học thành công.',
    STUDENT_REMOVED: 'Đã điều chỉnh sinh viên ra khỏi lớp học.',
    CAPACITY_UPDATED: 'Đã cập nhật sĩ số tối đa của lớp học.',
  },

  SYSTEM: {
    CONFIG_SAVED: 'Đã lưu cấu hình hệ thống thành công.',
    TEST_EMAIL_SENT: 'Email kiểm tra đã được gửi thành công. Vui lòng kiểm tra hộp thư.',
    CACHE_CLEARED: 'Đã làm mới dữ liệu bộ nhớ tạm.',
  },

  COMMON: {
    SUCCESS: 'Thao tác thực hiện thành công.',
    SAVED: 'Đã lưu thay đổi thành công.',
    CREATED: 'Tạo mới thành công.',
    UPDATED: 'Cập nhật thành công.',
    DELETED: 'Đã xóa thành công.',
    COPIED: 'Đã sao chép vào bộ nhớ tạm.',
    REFRESHED: 'Đã làm mới dữ liệu mới nhất.',
    EXPORTED: 'Xuất dữ liệu thành công.',
    IMPORTED: 'Nhập dữ liệu thành công.',
    UPLOADED: 'Tải tệp lên thành công.',
  },
} as const;
