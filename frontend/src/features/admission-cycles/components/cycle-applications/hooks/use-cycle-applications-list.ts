'use client';

import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useEffect, useMemo } from 'react';

import {
  getCycleCriteriaAppraisal,
  getReviewerApplicationsPage,
  type ReviewerApplicationsPageQuery,
  type ReviewerApplicationsPageResult,
} from '@/features/achievements/api/achievements.api';
import type { SortDimension } from '@/features/admission-cycles/components/applications-filter-card';
import {
  type AppListTab,
  REVIEWER_PAGE_SIZE,
} from '@/features/admission-cycles/components/cycle-applications/lib/cycle-applications-constants';
import {
  buildCriteriaSummaryByAppId,
  compareByName,
  compareByStatus,
  sortByReadyForClass,
} from '@/features/admission-cycles/components/cycle-applications/lib/cycle-applications-helpers';
import { programsQueryOptions } from '@/features/programs/hooks/programs.queries';
import { useDebounce } from '@/hooks/use-debounce';

interface UseCycleApplicationsListArgs {
  appListTab: AppListTab;
  isCycleEnded?: boolean;
  canApprove: boolean;
  criterionFilterCode: string;
  cycleId: string;
  hasReadPermission: boolean;
  methodFilter: string;
  onAutoSelectCriterion: (code: string) => void;
  page: number;
  pageSize?: number;
  searchQuery: string;
  sortAttrKey: string | null;
  sortDimension: SortDimension;
  sortDirection: 'asc' | 'desc';
}

// Queries + dữ liệu dẫn xuất của danh sách hồ sơ, tách từ
// admission-cycle-applications-view.tsx (không đổi logic).
export function useCycleApplicationsList({
  appListTab,
  isCycleEnded = false,
  canApprove,
  criterionFilterCode,
  cycleId,
  hasReadPermission,
  methodFilter,
  onAutoSelectCriterion,
  page,
  pageSize,
  searchQuery,
  sortAttrKey,
  sortDimension,
  sortDirection,
}: UseCycleApplicationsListArgs) {
  const pendingGroup = isCycleEnded ? 'FAILED' : 'PENDING';
  const decidedGroup = isCycleEnded ? 'PASSED' : 'DECIDED';
  const decisionGroup =
    appListTab === 'UNSUBMITTED'
      ? 'UNSUBMITTED'
      : appListTab === 'DECIDED'
        ? decidedGroup
        : pendingGroup;
  const effectivePageSize = pageSize ?? REVIEWER_PAGE_SIZE;
  // Queries. Nguồn danh sách duy nhất là API phân trang cursor server-side
  // (không tải full-list fallback) để danh sách 1.000+ hồ sơ không lag client.
  // Server-side filter + sort + cursor pagination: tìm kiếm (debounce),
  // hình thức nộp, tab chờ/duyệt, lọc/sort theo từng tiêu chí đều được đẩy
  // xuống database (có index), mỗi lần chỉ tải 1 trang 50 hồ sơ thay vì toàn
  // bộ danh sách. Frontend không bao giờ filter()/sort() trên full dataset.
  const debouncedSearch = useDebounce(searchQuery, 300);
  // Mã tiêu chí gửi lên server độc lập với chiều sắp xếp: lọc và sort kết
  // hợp tự do (server giao tập khớp tiêu chí trước rồi mới sort/phân trang).
  const serverCriterionCode = criterionFilterCode !== 'ALL' ? criterionFilterCode : undefined;
  const serverSortBy: ReviewerApplicationsPageQuery['sortBy'] =
    sortDimension === 'criterion'
      ? 'criterionScore'
      : sortDimension === 'criterionAttr' && sortAttrKey
        ? `attr:${sortAttrKey}`
        : sortDimension === 'name'
          ? 'name'
          : sortDimension === 'score'
            ? 'totalScore'
            : sortDimension === 'status'
              ? 'status'
              : 'submittedAt';
  // Chưa chọn chiều nào thì giữ thứ tự mặc định (mới nhất trước).
  const serverOrder = sortDimension ? sortDirection : 'desc';
  const reviewerListFilter = {
    decisionGroup,
    method: methodFilter,
    order: serverOrder,
    pageSize: effectivePageSize,
    q: debouncedSearch.trim(),
    sortBy: serverSortBy,
    criterionCode: serverCriterionCode ?? null,
  };
  const reviewerAppsQuery = useInfiniteQuery({
    enabled: hasReadPermission && Boolean(cycleId),
    getNextPageParam: (lastPage: ReviewerApplicationsPageResult) =>
      lastPage.nextCursor ?? undefined,
    initialPageParam: undefined as string | undefined,
    placeholderData: keepPreviousData,
    queryFn: ({ pageParam }: { pageParam: string | undefined }) =>
      getReviewerApplicationsPage({
        criterionCode: serverCriterionCode,
        cursor: pageParam,
        cycleId,
        decisionGroup,
        limit: effectivePageSize,
        order: serverOrder,
        q: debouncedSearch.trim() || undefined,
        sortBy: serverSortBy,
        submissionMethod: methodFilter !== 'ALL' ? methodFilter : undefined,
      }),
    queryKey: ['reviewer', 'applications', cycleId, 'paged', reviewerListFilter],
  });
  // Đếm số lượng hồ sơ cho từng tab khi server đang phân trang theo tab hiện tại.
  const pendingCountQuery = useQuery({
    enabled: hasReadPermission && Boolean(cycleId) && appListTab !== 'PENDING',
    placeholderData: (previousData, previousQuery) =>
      previousQuery?.queryKey[2] === cycleId ? previousData : undefined,
    queryFn: () =>
      getReviewerApplicationsPage({
        criterionCode: serverCriterionCode,
        cycleId,
        decisionGroup: pendingGroup,
        limit: 1,
        q: debouncedSearch.trim() || undefined,
        submissionMethod: methodFilter !== 'ALL' ? methodFilter : undefined,
      }),
    queryKey: [
      'reviewer',
      'applications',
      cycleId,
      'count',
      {
        decisionGroup: pendingGroup,
        method: methodFilter,
        q: debouncedSearch.trim(),
        criterionCode: serverCriterionCode ?? null,
      },
    ],
  });

  const decidedCountQuery = useQuery({
    enabled: hasReadPermission && Boolean(cycleId) && appListTab !== 'DECIDED',
    placeholderData: (previousData, previousQuery) =>
      previousQuery?.queryKey[2] === cycleId ? previousData : undefined,
    queryFn: () =>
      getReviewerApplicationsPage({
        criterionCode: serverCriterionCode,
        cycleId,
        decisionGroup: decidedGroup,
        limit: 1,
        q: debouncedSearch.trim() || undefined,
        submissionMethod: methodFilter !== 'ALL' ? methodFilter : undefined,
      }),
    queryKey: [
      'reviewer',
      'applications',
      cycleId,
      'count',
      {
        decisionGroup: decidedGroup,
        method: methodFilter,
        q: debouncedSearch.trim(),
        criterionCode: serverCriterionCode ?? null,
      },
    ],
  });
  const programsQuery = useQuery(programsQueryOptions());
  // Dữ liệu thẩm định theo tiêu chí (chung cache với tab thẩm định) để biết
  // hồ sơ nào đã duyệt hết và đạt hết. Chỉ tải điểm của các hồ sơ trong
  // trang hiện tại (applicationIds) thay vì toàn bộ đợt — backend tính điểm
  // đắt (mỗi hồ sơ nhiều query) nên không thể nhân với 1.000+ hồ sơ.
  const loadedAppIds = useMemo(() => {
    const ids: string[] = [];
    for (const page of reviewerAppsQuery.data?.pages ?? []) {
      for (const app of page.items ?? []) {
        if (app?.id) {
          ids.push(String(app.id));
        }
      }
    }
    return ids;
  }, [reviewerAppsQuery.data]);
  const criteriaAppraisalQuery = useQuery({
    enabled:
      hasReadPermission &&
      Boolean(cycleId) &&
      reviewerAppsQuery.data !== undefined &&
      !reviewerAppsQuery.isPlaceholderData,
    // Keep the selector/schema mounted while the next application's evidence loads.
    // Evidence from another cycle must never be shown as placeholder data.
    placeholderData: (previousData, previousQuery) =>
      previousQuery?.queryKey[2] === cycleId ? previousData : undefined,
    queryFn: () =>
      loadedAppIds.length > 0
        ? getCycleCriteriaAppraisal(cycleId, loadedAppIds)
        : getCycleCriteriaAppraisal(cycleId, undefined, { limit: 1 }),
    queryKey: ['reviewer', 'cycle-criteria-appraisal', cycleId, { apps: loadedAppIds }],
  });

  // Hồ sơ đủ điều kiện cho vào lớp: đã nộp ít nhất 1 tiêu chí, mọi tiêu chí
  // đã nộp đều Đạt (APPROVED), và mọi tiêu chí bắt buộc đều đã nộp.
  const readyForClassIds = useMemo(() => {
    const ready = new Set<string>();
    const appraisal = criteriaAppraisalQuery.data;
    if (
      !appraisal ||
      criteriaAppraisalQuery.isPlaceholderData ||
      reviewerAppsQuery.isPlaceholderData
    ) {
      return ready;
    }
    const mandatoryCodes = new Set(
      (appraisal.criteria ?? []).filter((c) => c.isMandatory).map((c) => c.code),
    );
    for (const row of appraisal.rows ?? []) {
      const entries = Object.entries(row.criterionSubmissions ?? {});
      const submitted = entries.filter(([, s]) => s?.hasSubmission);
      if (submitted.length === 0) {
        continue;
      }
      if (!submitted.every(([, s]) => s?.reviewStatus === 'APPROVED')) {
        continue;
      }
      const submittedCodes = new Set(submitted.map(([code]) => code));
      if ([...mandatoryCodes].some((code) => !submittedCodes.has(code))) {
        continue;
      }
      ready.add(row.applicationId);
    }
    return ready;
  }, [
    criteriaAppraisalQuery.data,
    criteriaAppraisalQuery.isPlaceholderData,
    reviewerAppsQuery.isPlaceholderData,
  ]);

  // Danh sách tiêu chí của đợt (dùng cho menu Lọc). Mọi lọc/sort theo tiêu
  // chí đều thực hiện ở server qua API phân trang — client không tự
  // filter()/sort() trên full dataset.
  const appraisalCriteria = useMemo(
    () => criteriaAppraisalQuery.data?.criteria ?? [],
    [criteriaAppraisalQuery.data],
  );

  // Chiều đang là tiêu chí nhưng tiêu chí vừa tải xong (hoặc đổi đợt) mà chưa
  // chọn cụ thể thì tự chọn tiêu chí đầu tiên để menu có tác dụng ngay.
  useEffect(() => {
    if (
      sortDimension === 'criterion' &&
      criterionFilterCode === 'ALL' &&
      appraisalCriteria.length > 0
    ) {
      onAutoSelectCriterion(appraisalCriteria[0].code);
    }
  }, [sortDimension, criterionFilterCode, appraisalCriteria, onAutoSelectCriterion]);

  // Chế độ lọc theo từng tiêu chí: chỉ hiện hồ sơ ĐÃ NỘP tiêu chí đang chọn,
  // độc lập với chiều sắp xếp. Cột Điểm đổi thành điểm tiêu chí + hiện các
  // trường đã nộp của tiêu chí đó.
  const isCriterionMode = criterionFilterCode !== 'ALL';
  const selectedCriterion = useMemo(
    () => appraisalCriteria.find((c: any) => c.code === criterionFilterCode) ?? null,
    [appraisalCriteria, criterionFilterCode],
  );
  const criterionDisplayFields = useMemo(
    () => (selectedCriterion?.inputSchema ?? []).filter((f: any) => f?.type !== 'file'),
    [selectedCriterion],
  );
  // Map applicationId -> submission của tiêu chí đang lọc (từ appraisal đã tải
  // cho các hồ sơ trong trang) để hiển thị điểm + trường nộp mà không cần
  // query thêm.
  const criterionSubmissionByAppId = useMemo(() => {
    const map = new Map<string, any>();
    if (!isCriterionMode) {
      return map;
    }
    for (const row of criteriaAppraisalQuery.data?.rows ?? []) {
      const submission = row?.criterionSubmissions?.[criterionFilterCode];
      if (row?.applicationId && submission) {
        map.set(String(row.applicationId), submission);
      }
    }
    return map;
  }, [criteriaAppraisalQuery.data, criterionFilterCode, isCriterionMode]);

  const criterionSummaryByAppId = useMemo(() => {
    if (
      !criteriaAppraisalQuery.data ||
      criteriaAppraisalQuery.isPlaceholderData ||
      reviewerAppsQuery.isPlaceholderData
    ) {
      return new Map();
    }
    return buildCriteriaSummaryByAppId(criteriaAppraisalQuery.data);
  }, [
    criteriaAppraisalQuery.data,
    criteriaAppraisalQuery.isPlaceholderData,
    reviewerAppsQuery.isPlaceholderData,
  ]);

  const applications = useMemo(() => {
    // Nguồn duy nhất: danh sách server-side đã lọc/sort/phân trang. Khi server
    // chưa trả dữ liệu thì danh sách rỗng + skeleton loading, không tải
    // full-list fallback về client.
    if (reviewerAppsQuery.data === undefined) {
      return [];
    }
    const reviewerList = reviewerAppsQuery.data.pages.flatMap((page) => page.items ?? []);
    return reviewerList.map((app: any) => ({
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
    }));
  }, [reviewerAppsQuery.data]);

  // Tab "Chờ duyệt" chứa hồ sơ chưa có quyết định, tab "Đã duyệt" gộp toàn bộ
  // hồ sơ đã có quyết định/xác nhận. Server lọc theo tab (decisionGroup) nên
  // `applications` đã đúng tab hiện tại — không chia/filter ở client nữa.
  // Phân trang số: chỉ hiện đúng lát cắt của trang đang xem; nhảy tới trang
  // chưa tải thì tự tải nối tiếp các trang cursor cho tới khi đủ.
  const loadedPages = reviewerAppsQuery.data?.pages.length ?? 0;
  useEffect(() => {
    if (
      loadedPages < page &&
      reviewerAppsQuery.hasNextPage &&
      !reviewerAppsQuery.isFetchingNextPage
    ) {
      void reviewerAppsQuery.fetchNextPage();
    }
  }, [loadedPages, page, reviewerAppsQuery]);
  const isPageLoading =
    reviewerAppsQuery.isPending || (loadedPages < page && reviewerAppsQuery.hasNextPage);
  const visibleApps = useMemo(() => {
    const baseList = [...applications];
    let ordered: any[];
    // Mọi lọc/sort (kể cả theo từng tiêu chí) đã thực hiện ở server qua API
    // phân trang cursor — client chỉ sắp lại các trang ĐÃ TẢI để hiển thị ổn
    // định, không bao giờ filter()/sort() trên full dataset. Riêng sort theo
    // điểm tiêu chí thì giữ nguyên thứ tự server (keyset đã đúng toàn cục).
    if (sortDimension === 'criterion') {
      // Lọc an toàn ở client: ẩn hồ sơ chưa nộp tiêu chí đang chọn (server đã
      // lọc submittedOnly, đây là lớp phòng thủ khi appraisal đã tải xong).
      if (criterionFilterCode !== 'ALL' && criterionSubmissionByAppId.size > 0) {
        ordered = baseList.filter((app: any) => {
          const submission = criterionSubmissionByAppId.get(String(app.id));
          // Chỉ loại khi biết chắc chưa nộp; chưa có dữ liệu thì giữ lại để
          // server là nguồn lọc chính (tránh danh sách rỗng oan).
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
          const scoreA = Number(rawA);
          const scoreB = Number(rawB);
          return (scoreA - scoreB) * dir;
        }
        if (sortDimension === 'status') {
          return (
            compareByStatus(a, b, {
              criterionSubmissionByAppId,
              isCriterionMode,
            }) * dir
          );
        }
        return 0;
      });
    }
    // Chỉ hiện lát cắt của trang đang xem.
    const start = (page - 1) * effectivePageSize;
    return ordered.slice(start, start + effectivePageSize);
  }, [
    applications,
    criterionFilterCode,
    criterionSubmissionByAppId,
    effectivePageSize,
    isCriterionMode,
    page,
    readyForClassIds,
    sortDimension,
    sortDirection,
  ]);

  // Xác nhận là bước riêng sau duyệt đạt: hồ sơ APPROVED đủ điều kiện
  // (mọi tiêu chí đã nộp đều Đạt + đủ tiêu chí bắt buộc).
  const canConfirmApp = (app: any) =>
    readyForClassIds.has(app.id) &&
    canApprove &&
    app.status === 'APPROVED' &&
    !app.enrolled &&
    app.outcomeStatus !== 'CLASS_ASSIGNED';

  // Các hồ sơ đạt điều kiện để xác nhận hàng loạt (theo tab + bộ lọc đang
  // hiển thị).
  const bulkConfirmTargets = useMemo(
    () =>
      visibleApps.filter(
        (app: any) =>
          readyForClassIds.has(app.id) && canApprove && app.status === 'APPROVED' && !app.enrolled,
      ),
    [visibleApps, readyForClassIds, canApprove],
  );

  // Tổng số hồ sơ của tab hiện tại do server đếm (đã áp dụng filter, chưa
  // áp dụng cursor) — hiển thị "Hiển thị X / Y hồ sơ" đúng với phân trang.
  const serverTotal = reviewerAppsQuery.data?.pages[0]?.total;
  const tabTotal = serverTotal ?? 0;
  const pendingCount = appListTab === 'PENDING' ? tabTotal : (pendingCountQuery.data?.total ?? 0);
  const decidedCount = appListTab === 'DECIDED' ? tabTotal : (decidedCountQuery.data?.total ?? 0);
  const hasNextPage = reviewerAppsQuery.hasNextPage ?? false;
  const remainingCount = Math.max(tabTotal - applications.length, 0);

  return {
    appraisalCriteria,
    applications,
    bulkConfirmTargets,
    canConfirmApp,
    criteriaAppraisalQuery,
    criterionDisplayFields,
    criterionSubmissionByAppId,
    criterionSummaryByAppId,
    decidedCount,
    hasNextPage,
    isCriterionMode,
    isPageLoading,
    pendingCountQuery,
    decidedCountQuery,
    pendingCount,
    programsQuery,
    readyForClassIds,
    remainingCount,
    reviewerAppsQuery,
    selectedCriterion,
    serverTotal,
    tabTotal,
    visibleApps,
  };
}

export type CycleApplicationsList = ReturnType<typeof useCycleApplicationsList>;
