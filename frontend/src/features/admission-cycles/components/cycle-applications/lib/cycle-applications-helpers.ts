'use client';

import type { CriteriaAppraisalResponse } from '@/features/achievements/api/achievements.api';
import type { SortDimension } from '@/features/admission-cycles/components/applications-filter-card';
import type { AppListTab } from '@/features/admission-cycles/components/cycle-applications/lib/cycle-applications-constants';
import type { CycleTab } from '@/features/admission-cycles/components/cycle-applications/ui/cycle-applications-header';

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

export interface CycleApplicationsReturnState {
  activeCycleTab?: CycleTab;
  appListTab?: AppListTab;
  criterionFilterCode?: string;
  methodFilter?: string;
  page?: number;
  pageSize?: number;
  searchQuery?: string;
  sortAttrKey?: string | null;
  sortDimension?: SortDimension;
  sortDirection?: 'asc' | 'desc';
  tableScrollTop?: number;
  windowScrollY?: number;
}

const VALID_APP_LIST_TABS = new Set<AppListTab>(['ALL', 'PENDING', 'DECIDED', 'UNSUBMITTED']);
const VALID_CYCLE_TABS = new Set<CycleTab>(['APPLICATIONS', 'CRITERIA_APPRAISAL']);
const VALID_SORT_DIMENSIONS = new Set<Exclude<SortDimension, null>>([
  'name',
  'score',
  'submittedAt',
  'status',
  'criterion',
  'criterionAttr',
]);

function parseCycleApplicationsReturnState(raw: string): CycleApplicationsReturnState | null {
  if (raw === '1') {
    return {};
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return null;
    }
    const rec = parsed as Record<string, unknown>;
    const state: CycleApplicationsReturnState = {};
    if (
      typeof rec.activeCycleTab === 'string' &&
      VALID_CYCLE_TABS.has(rec.activeCycleTab as CycleTab)
    ) {
      state.activeCycleTab = rec.activeCycleTab as CycleTab;
    }
    if (
      typeof rec.appListTab === 'string' &&
      VALID_APP_LIST_TABS.has(rec.appListTab as AppListTab)
    ) {
      state.appListTab = rec.appListTab as AppListTab;
    }
    if (typeof rec.criterionFilterCode === 'string') {
      state.criterionFilterCode = rec.criterionFilterCode;
    }
    if (typeof rec.methodFilter === 'string') {
      state.methodFilter = rec.methodFilter;
    }
    if (typeof rec.searchQuery === 'string') {
      state.searchQuery = rec.searchQuery;
    }
    if (typeof rec.page === 'number' && Number.isInteger(rec.page) && rec.page >= 1) {
      state.page = rec.page;
    }
    if (typeof rec.pageSize === 'number' && Number.isInteger(rec.pageSize) && rec.pageSize >= 1) {
      state.pageSize = rec.pageSize;
    }
    if (rec.sortAttrKey === null || typeof rec.sortAttrKey === 'string') {
      state.sortAttrKey = rec.sortAttrKey;
    }
    if (
      rec.sortDimension === null ||
      (typeof rec.sortDimension === 'string' &&
        VALID_SORT_DIMENSIONS.has(rec.sortDimension as Exclude<SortDimension, null>))
    ) {
      state.sortDimension = rec.sortDimension as SortDimension;
    }
    if (rec.sortDirection === 'asc' || rec.sortDirection === 'desc') {
      state.sortDirection = rec.sortDirection;
    }
    if (
      typeof rec.tableScrollTop === 'number' &&
      Number.isFinite(rec.tableScrollTop) &&
      rec.tableScrollTop >= 0
    ) {
      state.tableScrollTop = rec.tableScrollTop;
    }
    if (
      typeof rec.windowScrollY === 'number' &&
      Number.isFinite(rec.windowScrollY) &&
      rec.windowScrollY >= 0
    ) {
      state.windowScrollY = rec.windowScrollY;
    }
    return state;
  } catch {
    return null;
  }
}

export function saveCycleApplicationsReturnState(
  cycleId: string,
  state: CycleApplicationsReturnState,
): void {
  if (typeof window === 'undefined' || !cycleId) {
    return;
  }
  try {
    window.sessionStorage.setItem(
      `${CYCLE_RETURN_STORAGE_PREFIX}${cycleId}`,
      JSON.stringify(state),
    );
  } catch {
    // Ignore storage access errors in restricted browsing contexts.
  }
}

export function peekCycleApplicationsReturnState(
  cycleId: string,
): CycleApplicationsReturnState | null {
  if (typeof window === 'undefined' || !cycleId) {
    return null;
  }
  try {
    const raw = window.sessionStorage.getItem(`${CYCLE_RETURN_STORAGE_PREFIX}${cycleId}`);
    if (!raw) {
      return null;
    }
    return parseCycleApplicationsReturnState(raw);
  } catch {
    // Ignore storage access errors.
    return null;
  }
}

export function clearCycleApplicationsReturnState(cycleId: string): void {
  if (typeof window === 'undefined' || !cycleId) {
    return;
  }
  try {
    window.sessionStorage.removeItem(`${CYCLE_RETURN_STORAGE_PREFIX}${cycleId}`);
  } catch {
    // Ignore storage access errors.
  }
}

export function hasCycleApplicationsReturn(cycleId: string): boolean {
  return peekCycleApplicationsReturnState(cycleId) !== null;
}

export function markCycleApplicationsReturn(cycleId: string): void {
  saveCycleApplicationsReturnState(cycleId, {});
}

export function consumeCycleApplicationsReturn(cycleId: string): boolean {
  const existing = peekCycleApplicationsReturnState(cycleId);
  if (!existing) {
    return false;
  }
  clearCycleApplicationsReturnState(cycleId);
  return true;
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

const APPLICATION_STATUS_SORT_RANK: Record<string, number> = {
  CLASS_ASSIGNED: 1,
  COMPLETED: 2,
  CONTINUED: 3,
  APPROVED: 4,
  PENDING: 5,
  NEEDS_SUPPLEMENT: 6,
  REJECTED: 7,
  DRAFT: 8,
};

const CRITERION_STATUS_SORT_RANK: Record<string, number> = {
  APPROVED: 1,
  PENDING: 2,
  NEEDS_SUPPLEMENT: 3,
  REJECTED: 4,
};

function resolveApplicationStatusKey(app: any): string {
  const isUnsubmitted =
    app.status === 'DRAFT' || !app.submittedAt || (app.status === 'REJECTED' && !app.submittedAt);
  const isClassAssigned = app.outcomeStatus === 'CLASS_ASSIGNED' || app.status === 'CLASS_ASSIGNED';
  if (isClassAssigned) {
    return 'CLASS_ASSIGNED';
  }
  if (isUnsubmitted) {
    return 'DRAFT';
  }
  if (app.outcomeStatus && APPLICATION_STATUS_SORT_RANK[app.outcomeStatus] !== undefined) {
    return app.outcomeStatus;
  }
  return String(app.status ?? '');
}

/** Sắp xếp gom nhóm theo trạng thái hiển thị trên cột Trạng thái. */
export const compareByStatus = (
  a: any,
  b: any,
  options?: {
    criterionSubmissionByAppId?: Map<string, any>;
    isCriterionMode?: boolean;
  },
) => {
  if (options?.isCriterionMode) {
    const subA = options.criterionSubmissionByAppId?.get(String(a.id));
    const subB = options.criterionSubmissionByAppId?.get(String(b.id));
    const statusA = String(subA?.reviewStatus ?? a.criterionStatus ?? 'PENDING');
    const statusB = String(subB?.reviewStatus ?? b.criterionStatus ?? 'PENDING');
    const rankA = CRITERION_STATUS_SORT_RANK[statusA] ?? 99;
    const rankB = CRITERION_STATUS_SORT_RANK[statusB] ?? 99;
    return rankA - rankB || statusA.localeCompare(statusB) || compareByName(a, b);
  }

  const statusA = resolveApplicationStatusKey(a);
  const statusB = resolveApplicationStatusKey(b);
  const rankA = APPLICATION_STATUS_SORT_RANK[statusA] ?? 99;
  const rankB = APPLICATION_STATUS_SORT_RANK[statusB] ?? 99;
  return rankA - rankB || statusA.localeCompare(statusB) || compareByName(a, b);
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

/** Sorts loaded applications by the active column and slices the current page. */
export function sliceVisibleCycleApplications({
  applications,
  criterionFilterCode,
  criterionSubmissionByAppId,
  isCriterionMode,
  page,
  pageSize,
  readyForClassIds,
  sortDimension,
  sortDirection,
}: {
  applications: any[];
  criterionFilterCode: string;
  criterionSubmissionByAppId: Map<string, any>;
  isCriterionMode: boolean;
  page: number;
  pageSize: number;
  readyForClassIds: Set<string>;
  sortDimension: SortDimension;
  sortDirection: 'asc' | 'desc';
}): any[] {
  const baseList = [...applications];
  let ordered: any[];

  if (sortDimension === 'criterion') {
    if (criterionFilterCode !== 'ALL' && criterionSubmissionByAppId.size > 0) {
      ordered = baseList.filter((app: any) => {
        const submission = criterionSubmissionByAppId.get(String(app.id));
        if (submission) {
          return Boolean(submission.hasSubmission);
        }
        if ((app as any).criterionHasSubmission !== undefined) {
          return Boolean((app as any).criterionHasSubmission);
        }
        return true;
      });
    } else {
      ordered = baseList;
    }
  } else if (!sortDimension) {
    ordered = sortByReadyForClass(baseList, readyForClassIds);
  } else {
    const dir = sortDirection === 'asc' ? 1 : -1;
    ordered = [...baseList].sort((a: any, b: any) => {
      if (sortDimension === 'name') {
        return compareByName(a, b) * dir;
      }
      if (sortDimension === 'submittedAt') {
        const timeA = a.submittedAt ? new Date(a.submittedAt).getTime() : 0;
        const timeB = b.submittedAt ? new Date(b.submittedAt).getTime() : 0;
        return (timeA - timeB) * dir;
      }
      if (sortDimension === 'score') {
        const rawA = a.score ?? a.totalScore;
        const rawB = b.score ?? b.totalScore;
        const hasScoreA =
          rawA !== null && rawA !== undefined && !isNaN(Number(rawA)) && Number(rawA) > 0;
        const hasScoreB =
          rawB !== null && rawB !== undefined && !isNaN(Number(rawB)) && Number(rawB) > 0;
        if (!hasScoreA && !hasScoreB) {
          return 0;
        }
        if (!hasScoreA) {
          return 1;
        }
        if (!hasScoreB) {
          return -1;
        }
        return (Number(rawA) - Number(rawB)) * dir;
      }
      if (sortDimension === 'status') {
        return compareByStatus(a, b, { criterionSubmissionByAppId, isCriterionMode }) * dir;
      }
      return 0;
    });
  }

  const start = (page - 1) * pageSize;
  return ordered.slice(start, start + pageSize);
}
