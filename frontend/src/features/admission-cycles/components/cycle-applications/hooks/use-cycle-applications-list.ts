'use client';

import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useEffect, useMemo } from 'react';

import {
  getCycleCriteriaAppraisal,
  getReviewerApplicationsPage,
  type ReviewerApplicationsPageResult,
} from '@/features/achievements/api/achievements.api';
import type { SortDimension } from '@/features/admission-cycles/components/applications-filter-card';
import {
  type AppListTab,
  REVIEWER_PAGE_SIZE,
} from '@/features/admission-cycles/components/cycle-applications/lib/cycle-applications-constants';
import {
  compareByName,
  sortByReadyForClass,
} from '@/features/admission-cycles/components/cycle-applications/lib/cycle-applications-helpers';
import { programsQueryOptions } from '@/features/programs/hooks/programs.queries';
import { useDebounce } from '@/hooks/use-debounce';

interface UseCycleApplicationsListArgs {
  appListTab: AppListTab;
  canApprove: boolean;
  criterionFilterCode: string;
  cycleId: string;
  hasReadPermission: boolean;
  methodFilter: string;
  onAutoSelectCriterion: (code: string) => void;
  searchQuery: string;
  sortDimension: SortDimension;
  sortDirection: 'asc' | 'desc';
}

// Queries + dữ liệu dẫn xuất của danh sách hồ sơ, tách từ
// admission-cycle-applications-view.tsx (không đổi logic).
export function useCycleApplicationsList({
  appListTab,
  canApprove,
  criterionFilterCode,
  cycleId,
  hasReadPermission,
  methodFilter,
  onAutoSelectCriterion,
  searchQuery,
  sortDimension,
  sortDirection,
}: UseCycleApplicationsListArgs) {
  // Queries. Nguồn danh sách duy nhất là API phân trang cursor server-side
  // (không tải full-list fallback) để danh sách 1.000+ hồ sơ không lag client.
  // Server-side filter + sort + cursor pagination: tìm kiếm (debounce),
  // hình thức nộp, tab chờ/duyệt, lọc/sort theo từng tiêu chí đều được đẩy
  // xuống database (có index), mỗi lần chỉ tải 1 trang 50 hồ sơ thay vì toàn
  // bộ danh sách. Frontend không bao giờ filter()/sort() trên full dataset.
  const debouncedSearch = useDebounce(searchQuery, 300);
  // Mã tiêu chí gửi lên server khi chiều đang chọn là tiêu chí.
  const serverCriterionCode =
    sortDimension === 'criterion' && criterionFilterCode !== 'ALL'
      ? criterionFilterCode
      : undefined;
  const serverSortBy =
    sortDimension === 'criterion'
      ? 'criterionScore'
      : sortDimension === 'name'
        ? 'name'
        : sortDimension === 'score'
          ? 'totalScore'
          : 'submittedAt';
  // Chưa chọn chiều nào thì giữ thứ tự mặc định (mới nhất trước).
  const serverOrder = sortDimension ? sortDirection : 'desc';
  const reviewerListFilter = {
    decisionGroup: appListTab,
    method: methodFilter,
    order: serverOrder,
    q: debouncedSearch.trim(),
    sortBy: serverSortBy,
    criterionCode: serverCriterionCode ?? null,
  };
  const reviewerAppsQuery = useInfiniteQuery({
    enabled: hasReadPermission && Boolean(cycleId),
    getNextPageParam: (lastPage: ReviewerApplicationsPageResult) =>
      lastPage.nextCursor ?? undefined,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }: { pageParam: string | undefined }) =>
      getReviewerApplicationsPage({
        criterionCode: serverCriterionCode,
        cursor: pageParam,
        cycleId,
        decisionGroup: appListTab,
        limit: REVIEWER_PAGE_SIZE,
        order: serverOrder,
        q: debouncedSearch.trim() || undefined,
        sortBy: serverSortBy,
        submissionMethod: methodFilter !== 'ALL' ? methodFilter : undefined,
      }),
    queryKey: ['reviewer', 'applications', cycleId, 'paged', reviewerListFilter],
  });
  // Tổng số hồ sơ của tab còn lại (để hiển thị badge số lượng đúng khi
  // server đã lọc theo tab hiện tại). Query nhẹ: limit 1, chỉ lấy total.
  const otherTab = appListTab === 'PENDING' ? 'DECIDED' : 'PENDING';
  const otherTabCountQuery = useQuery({
    enabled: hasReadPermission && Boolean(cycleId),
    queryFn: () =>
      getReviewerApplicationsPage({
        criterionCode: serverCriterionCode,
        cycleId,
        decisionGroup: otherTab as 'PENDING' | 'DECIDED',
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
        decisionGroup: otherTab,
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
    enabled: hasReadPermission && Boolean(cycleId) && reviewerAppsQuery.data !== undefined,
    queryFn: () =>
      getCycleCriteriaAppraisal(cycleId, loadedAppIds.length > 0 ? loadedAppIds : undefined),
    queryKey: ['reviewer', 'cycle-criteria-appraisal', cycleId, { apps: loadedAppIds }],
  });

  // Hồ sơ đủ điều kiện cho vào lớp: đã nộp ít nhất 1 tiêu chí, mọi tiêu chí
  // đã nộp đều Đạt (APPROVED), và mọi tiêu chí bắt buộc đều đã nộp.
  const readyForClassIds = useMemo(() => {
    const ready = new Set<string>();
    const appraisal = criteriaAppraisalQuery.data;
    if (!appraisal) {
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
  }, [criteriaAppraisalQuery.data]);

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
  // cột Điểm đổi thành điểm tiêu chí + hiện các trường đã nộp của tiêu chí đó.
  const isCriterionMode = sortDimension === 'criterion' && criterionFilterCode !== 'ALL';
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
  const visibleApps = useMemo(() => {
    const baseList = [...applications];
    // Mọi lọc/sort (kể cả theo từng tiêu chí) đã thực hiện ở server qua API
    // phân trang cursor — client chỉ sắp lại các trang ĐÃ TẢI để hiển thị ổn
    // định, không bao giờ filter()/sort() trên full dataset. Riêng sort theo
    // điểm tiêu chí thì giữ nguyên thứ tự server (keyset đã đúng toàn cục).
    if (sortDimension === 'criterion') {
      // Lọc an toàn ở client: ẩn hồ sơ chưa nộp tiêu chí đang chọn (server đã
      // lọc submittedOnly, đây là lớp phòng thủ khi appraisal đã tải xong).
      if (criterionFilterCode !== 'ALL' && criterionSubmissionByAppId.size > 0) {
        return baseList.filter((app: any) => {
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
      }
      return baseList;
    }
    if (!sortDimension) {
      return sortByReadyForClass(baseList, readyForClassIds);
    }
    const dir = sortDirection === 'asc' ? 1 : -1;
    return [...baseList].sort((a: any, b: any) => {
      if (sortDimension === 'name') {
        return compareByName(a, b) * dir;
      }
      if (sortDimension === 'submittedAt') {
        const timeA = a.submittedAt ? new Date(a.submittedAt).getTime() : 0;
        const timeB = b.submittedAt ? new Date(b.submittedAt).getTime() : 0;
        return (timeA - timeB) * dir;
      }
      if (sortDimension === 'score') {
        const scoreA = Number(a.score ?? a.totalScore) || 0;
        const scoreB = Number(b.score ?? b.totalScore) || 0;
        return (scoreA - scoreB) * dir;
      }
      return 0;
    });
  }, [
    applications,
    criterionFilterCode,
    criterionSubmissionByAppId,
    readyForClassIds,
    sortDimension,
    sortDirection,
  ]);

  // Xác nhận là bước riêng sau duyệt đạt: hồ sơ APPROVED đủ điều kiện
  // (mọi tiêu chí đã nộp đều Đạt + đủ tiêu chí bắt buộc).
  const canConfirmApp = (app: any) =>
    readyForClassIds.has(app.id) && canApprove && app.status === 'APPROVED' && !app.enrolled;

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
  const pendingCount = appListTab === 'PENDING' ? tabTotal : (otherTabCountQuery.data?.total ?? 0);
  const decidedCount = appListTab === 'DECIDED' ? tabTotal : (otherTabCountQuery.data?.total ?? 0);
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
    decidedCount,
    hasNextPage,
    isCriterionMode,
    otherTabCountQuery,
    pendingCount,
    programsQuery,
    remainingCount,
    reviewerAppsQuery,
    selectedCriterion,
    serverTotal,
    tabTotal,
    visibleApps,
  };
}

export type CycleApplicationsList = ReturnType<typeof useCycleApplicationsList>;
