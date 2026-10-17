import type { SortDimension } from '@/features/admission-cycles/components/applications-filter-card';
import { APPLICATION_STATUS_LABELS } from '@/features/admission-cycles/lib/review-status-vocabulary';

// Nhãn trạng thái hồ sơ dùng chung toàn cụm duyệt (xem review-status-vocabulary).
export const statusDisplayNames = APPLICATION_STATUS_LABELS;

export const statusClassNames: Record<string, string> = {
  APPROVED: 'bg-emerald-50 text-emerald-800 border border-emerald-200',
  CLASS_ASSIGNED: 'bg-teal-50 text-teal-800 border border-teal-200',
  COMPLETED: 'bg-indigo-50 text-indigo-800 border border-indigo-200',
  CONTINUED: 'bg-blue-50 text-blue-800 border border-blue-200',
  DRAFT: 'bg-slate-100 text-slate-700',
  NEEDS_SUPPLEMENT: 'bg-orange-50 text-orange-800 border border-orange-200',
  PENDING: 'bg-amber-50 text-amber-800 border border-amber-200',
  REJECTED: 'bg-rose-50 text-rose-800 border border-rose-200',
};

export type TableSortColumn = 'student' | 'submittedAt' | 'score';

export function tableColumnOf(dimension: SortDimension): TableSortColumn | null {
  if (dimension === 'name') {
    return 'student';
  }
  if (dimension === 'score' || dimension === 'criterion') {
    return 'score';
  }
  // submittedAt map thẳng tên cột.
  return dimension === 'submittedAt' ? 'submittedAt' : null;
}

// Tên người Việt: sắp theo tên gọi (từ cuối), sau đó theo họ tên đầy đủ,
// cuối cùng theo _id để thứ tự ổn định giữa các lần render/trang.
export function compareByName(a: any, b: any): number {
  const nameA = String(a.studentName ?? '').trim();
  const nameB = String(b.studentName ?? '').trim();
  const givenA = nameA.split(/\s+/).pop() ?? '';
  const givenB = nameB.split(/\s+/).pop() ?? '';
  return (
    givenA.localeCompare(givenB, 'vi') ||
    nameA.localeCompare(nameB, 'vi') ||
    String(a.id).localeCompare(String(b.id))
  );
}

export function sortByReadyForClass(list: any[], readyForClassIds: Set<string>): any[] {
  return [...list].sort(
    (a: any, b: any) => Number(readyForClassIds.has(b.id)) - Number(readyForClassIds.has(a.id)),
  );
}

// Chuẩn hoá 1 hồ sơ từ API phân trang (fallback tên/MSSV/điểm khi thiếu).
export function normalizeReviewerApplication(app: any): any {
  return {
    ...app,
    studentName:
      app.studentName && !app.studentName.startsWith('Thí sinh (')
        ? app.studentName
        : app.applicationForm?.fullName ||
          app.studentName ||
          `Thí sinh (${app.studentId?.slice(0, 8) ?? ''}...)`,
    studentCode:
      app.studentCode && app.studentCode !== '—' && app.studentCode !== 'N/A'
        ? app.studentCode
        : app.applicationForm?.studentCode || '—',
    score: app.totalScore ?? app.score,
    requiresCriteriaResubmission: Boolean(app.requiresCriteriaResubmission),
  };
}

export function resolveCriterionAttributeText(value: unknown): string {
  if (value === null || value === undefined || value === '') {
    return '—';
  }
  if (typeof value === 'number') {
    return Number.isInteger(value) ? value.toString() : value.toFixed(2);
  }
  if (typeof value === 'boolean') {
    return value ? 'Có' : 'Không';
  }
  if (typeof value !== 'object') {
    return String(value);
  }
  if (Array.isArray(value)) {
    return value.map((v) => resolveCriterionAttributeText(v)).join(', ');
  }
  return '—';
}

// Điểm tiêu chí: ưu tiên appraisal (activeScore đã gồm chấm tay), fallback
// sang trường server trả về khi lọc theo tiêu chí.
export function getCriterionScoreValue(
  app: any,
  criterionSubmissionByAppId: Map<string, any>,
): number | null {
  const submission = criterionSubmissionByAppId.get(String(app.id)) ?? null;
  if (submission && typeof submission.activeScore === 'number') {
    return Number(submission.activeScore);
  }
  if (submission && typeof submission.autoScore === 'number' && submission.hasSubmission) {
    return Number(submission.autoScore);
  }
  const raw = (app as any).criterionScore ?? (app as any).criterion_score ?? null;
  if (raw !== null && raw !== undefined && !isNaN(Number(raw))) {
    return Number(raw);
  }
  return null;
}

// Xác nhận là bước riêng sau duyệt đạt: hồ sơ APPROVED đủ điều kiện
// (mọi tiêu chí đã nộp đều Đạt + đủ tiêu chí bắt buộc).
export function canConfirmApplication(
  app: any,
  readyForClassIds: Set<string>,
  canApprove: boolean,
): boolean {
  return (
    readyForClassIds.has(app.id) &&
    canApprove &&
    app.status === 'APPROVED' &&
    !app.enrolled &&
    app.outcomeStatus !== 'CLASS_ASSIGNED'
  );
}

// Nhãn thao tác xác nhận sau APPROVED theo loại đợt.
export function confirmActionLabelForCycleType(type?: string): string {
  return type === 'PROMOTION'
    ? 'Xác nhận tiếp tục học'
    : type === 'COMPLETION'
      ? 'Xác nhận hoàn thành'
      : 'Cho vào lớp';
}
