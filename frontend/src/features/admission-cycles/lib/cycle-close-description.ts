import type { CycleEndSummary } from '../types/admission-cycle.types';

export function cycleCloseDescription(summary?: CycleEndSummary): string {
  if (!summary) {
    return 'Không thể tải tổng quan. Vui lòng thử lại trước khi đóng đợt.';
  }
  const passed =
    summary.admittedCount +
    summary.continuingCount +
    summary.completedCount +
    summary.confirmedCount;
  const pending = summary.pendingCount + (summary.unsubmittedCount ?? 0);
  return `Chốt ${passed} sinh viên đạt và ${summary.totalCount - passed} sinh viên không đạt. ${pending} hồ sơ chưa có kết luận (bao gồm chưa nộp) sẽ nhận kết quả Không đạt. Kết quả lên lớp hoặc hoàn thành được áp dụng khi đóng. Đợt đã chốt không thể mở lại hoặc sửa kết quả.`;
}
