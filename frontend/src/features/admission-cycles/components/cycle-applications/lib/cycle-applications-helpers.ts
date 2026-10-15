'use client';

// Pure helpers tách từ admission-cycle-applications-view.tsx (không đổi logic).

export const sortByReadyForClass = (list: any[], readyForClassIds: Set<string>) =>
  [...list].sort(
    (a: any, b: any) => Number(readyForClassIds.has(b.id)) - Number(readyForClassIds.has(a.id)),
  );

// Tên người Việt: sắp theo tên gọi (từ cuối), sau đó theo họ tên đầy đủ,
// cuối cùng theo _id để thứ tự ổn định giữa các lần render/trang.
export const compareByName = (a: any, b: any) => {
  const nameA = String(a.studentName ?? '').trim();
  const nameB = String(b.studentName ?? '').trim();
  const givenA = nameA.split(/\s+/).pop() ?? '';
  const givenB = nameB.split(/\s+/).pop() ?? '';
  return (
    givenA.localeCompare(givenB, 'vi') ||
    nameA.localeCompare(nameB, 'vi') ||
    String(a.id).localeCompare(String(b.id))
  );
};

export const resolveCriterionAttributeText = (value: unknown): string => {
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
};

export const getCriterionSubmissionFor = (criterionSubmissionByAppId: Map<string, any>, app: any) =>
  criterionSubmissionByAppId.get(String(app.id)) ?? null;

// Điểm tiêu chí: ưu tiên appraisal (activeScore đã gồm chấm tay), fallback
// sang trường server trả về khi lọc theo tiêu chí.
export const getCriterionScoreValueFor = (
  criterionSubmissionByAppId: Map<string, any>,
  app: any,
): number | null => {
  const submission = getCriterionSubmissionFor(criterionSubmissionByAppId, app);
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
};
