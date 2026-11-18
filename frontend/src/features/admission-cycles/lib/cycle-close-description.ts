import type { AdmissionCycleType, CycleEndSummary } from '../types/admission-cycle.types';

export interface CycleEndCounts {
  explicitRejected: number;
  notPassed: number;
  passed: number;
  pending: number;
  total: number;
}

export function computeCycleEndCounts(summary: CycleEndSummary): CycleEndCounts {
  const passed =
    summary.admittedCount +
    summary.continuingCount +
    summary.completedCount +
    summary.confirmedCount;
  const notPassed = Math.max(0, summary.totalCount - passed);
  const pending = summary.pendingCount + (summary.unsubmittedCount ?? 0);
  const explicitRejected = Math.max(0, notPassed - pending);
  return {
    explicitRejected,
    notPassed,
    passed,
    pending,
    total: summary.totalCount,
  };
}

export function cycleCloseDescription(
  summary?: CycleEndSummary,
  cycleType?: AdmissionCycleType | string,
): string {
  if (!summary) {
    return 'Không thể tải tổng quan. Vui lòng thử lại trước khi đóng đợt.';
  }
  const { notPassed, passed, pending } = computeCycleEndCounts(summary);
  const resolvedType = cycleType ?? summary.type;
  if (resolvedType === 'PROMOTION') {
    return `Chốt ${passed} sinh viên đạt lên lớp và ${notPassed} sinh viên chưa lên lớp (${pending} hồ sơ chưa có kết luận hoặc chưa nộp sẽ nhận kết quả Không đạt). Sinh viên không đạt hoặc chưa nộp vẫn được giữ lại lớp hiện tại, chỉ không xét lên lớp. Đợt đã chốt không thể mở lại hoặc sửa kết quả.`;
  }
  if (resolvedType === 'COMPLETION') {
    return `Chốt ${passed} sinh viên hoàn thành chương trình và ${notPassed} sinh viên chưa hoàn thành (${pending} hồ sơ chưa có kết luận hoặc chưa nộp sẽ nhận kết quả Không đạt). Kết quả hoàn thành được áp dụng khi đóng. Đợt đã chốt không thể mở lại hoặc sửa kết quả.`;
  }
  return `Chốt ${passed} sinh viên đạt và ${notPassed} sinh viên không đạt. ${pending} hồ sơ chưa có kết luận (bao gồm chưa nộp) sẽ nhận kết quả Không đạt. Đợt đã chốt không thể mở lại hoặc sửa kết quả.`;
}
