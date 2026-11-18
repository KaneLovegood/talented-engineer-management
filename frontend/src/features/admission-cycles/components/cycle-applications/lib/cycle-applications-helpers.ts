'use client';

import type { CriteriaAppraisalResponse } from '@/features/achievements/api/achievements.api';

// Pure helpers tách từ admission-cycle-applications-view.tsx (không đổi logic).

export type CriterionDotStatus =
  'APPROVED' | 'PENDING' | 'NEEDS_SUPPLEMENT' | 'REJECTED' | 'NOT_SUBMITTED';

export interface CriterionProgressDot {
  code: string;
  name: string;
  isMandatory: boolean;
  status: CriterionDotStatus;
}

export interface ApplicationCriteriaSummary {
  approvedCount: number;
  dots: CriterionProgressDot[];
  missingMandatoryCount: number;
  pendingCount: number;
  rejectedCount: number;
  submittedCount: number;
  supplementCount: number;
  totalCriteria: number;
}

const CYCLE_RETURN_STORAGE_PREFIX = 'cycle:returnApps:';

export function markCycleApplicationsReturn(cycleId: string): void {
  if (typeof window === 'undefined' || !cycleId) {
    return;
  }
  try {
    window.sessionStorage.setItem(`${CYCLE_RETURN_STORAGE_PREFIX}${cycleId}`, '1');
  } catch {
    // Ignore storage access errors in restricted browsing contexts.
  }
}

export function consumeCycleApplicationsReturn(cycleId: string): boolean {
  if (typeof window === 'undefined' || !cycleId) {
    return false;
  }
  try {
    const key = `${CYCLE_RETURN_STORAGE_PREFIX}${cycleId}`;
    const value = window.sessionStorage.getItem(key);
    if (value === '1') {
      window.sessionStorage.removeItem(key);
      return true;
    }
  } catch {
    // Ignore storage access errors.
  }
  return false;
}

export function buildCriteriaSummaryByAppId(
  appraisal?: CriteriaAppraisalResponse,
): Map<string, ApplicationCriteriaSummary> {
  const map = new Map<string, ApplicationCriteriaSummary>();
  if (!appraisal?.rows?.length) {
    return map;
  }

  const criteria = appraisal.criteria ?? [];
  for (const row of appraisal.rows) {
    const submissions = row.criterionSubmissions ?? {};
    let submittedCount = 0;
    let approvedCount = 0;
    let pendingCount = 0;
    let supplementCount = 0;
    let rejectedCount = 0;
    let missingMandatoryCount = 0;

    const dots: CriterionProgressDot[] = criteria.map((criterion) => {
      const sub = submissions[criterion.code];
      if (!sub?.hasSubmission) {
        if (criterion.isMandatory) {
          missingMandatoryCount += 1;
        }
        return {
          code: criterion.code,
          name: criterion.name,
          isMandatory: criterion.isMandatory,
          status: 'NOT_SUBMITTED',
        };
      }

      submittedCount += 1;
      const status =
        sub.reviewStatus === 'APPROVED' ||
        sub.reviewStatus === 'NEEDS_SUPPLEMENT' ||
        sub.reviewStatus === 'REJECTED'
          ? sub.reviewStatus
          : 'PENDING';

      if (status === 'APPROVED') {
        approvedCount += 1;
      } else if (status === 'NEEDS_SUPPLEMENT') {
        supplementCount += 1;
      } else if (status === 'REJECTED') {
        rejectedCount += 1;
      } else {
        pendingCount += 1;
      }

      return {
        code: criterion.code,
        name: criterion.name,
        isMandatory: criterion.isMandatory,
        status,
      };
    });

    map.set(String(row.applicationId), {
      approvedCount,
      dots,
      missingMandatoryCount,
      pendingCount,
      rejectedCount,
      submittedCount,
      supplementCount,
      totalCriteria: criteria.length,
    });
  }

  return map;
}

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
