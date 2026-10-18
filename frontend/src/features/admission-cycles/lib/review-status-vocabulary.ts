/**
 * Từ vựng tiếng Việt duy nhất cho các trạng thái duyệt (phía cán bộ).
 *
 * Mọi màn hình cán bộ (chi tiết hồ sơ, danh sách hồ sơ, thẩm định theo tiêu
 * chí, xem minh chứng) đều import nhãn từ đây, nên cùng một status code luôn
 * hiển thị cùng một chữ và không thể lệch nhau nữa. Muốn đổi cách gọi (vd
 * "Đạt" thành "Hợp lệ") thì chỉ sửa một chỗ này.
 *
 * Nhãn phía sinh viên (vd "Chờ duyệt", "Hồ sơ không đạt") cố ý giữ riêng
 * theo góc nhìn sinh viên, không dùng chung module này.
 */
export const APPLICATION_STATUS_LABELS: Record<string, string> = {
  APPROVED: 'Đạt và chờ xếp lớp',
  CLASS_ASSIGNED: 'Đã xếp lớp',
  COMPLETED: 'Hoàn thành',
  CONTINUED: 'Tiếp tục học',
  DRAFT: 'Chưa nộp',
  NEEDS_SUPPLEMENT: 'Cần bổ sung',
  PENDING: 'Chờ duyệt',
  REJECTED: 'Không đạt',
};

/** Nhãn cấp tiêu chí: cùng status code thì cùng chữ với cấp hồ sơ. */
export const CRITERION_REVIEW_STATUS_LABELS: Record<string, string> = {
  APPROVED: 'Đạt',
  NEEDS_SUPPLEMENT: 'Cần bổ sung',
  PENDING: 'Chờ duyệt',
  REJECTED: 'Không đạt',
};

export function applicationStatusLabel(status: string): string {
  return APPLICATION_STATUS_LABELS[status] ?? status;
}

export function criterionReviewStatusLabel(status: string): string {
  return CRITERION_REVIEW_STATUS_LABELS[status] ?? status;
}
