'use client';

import { AlertCircle, ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';

import { AccessDeniedView } from '@/components/layout/access-denied';
import { Button } from '@/components/ui/button';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { CardGridSkeleton, TableSkeleton } from '@/components/ui/skeleton';
import {
  type ApplicationAllowedAction,
  type ApplicationReviewDecision,
  confirmReviewerApplication,
  getCycleCriteriaAppraisal,
  getReviewerApplicationDetails,
  getReviewerApplicationsPage,
  type ReviewerApplicationsPageResult,
  updateReviewerApplicationStatus,
  uploadAchievementAttachment,
} from '@/features/achievements/api/achievements.api';
import { KstnApplicationLetterPreview } from '@/features/achievements/components/kstn-application-letter-preview';
import { StudyPlanDocument } from '@/features/achievements/components/study-plan-document';
import type { StudyPlanData } from '@/features/achievements/types/achievement.types';
import {
  admissionCycleErrorMessage,
  confirmPaperApplication,
  getCycleProposal,
} from '@/features/admission-cycles/api/admission-cycles.api';
import {
  ApplicationsFilterCard,
  type SortDimension,
} from '@/features/admission-cycles/components/applications-filter-card';
import { CriteriaAppraisalTableView } from '@/features/admission-cycles/components/criteria-appraisal-table-view';
import { useApplicationEvaluation } from '@/features/admission-cycles/hooks/use-application-evaluation';
import { useApplicationsActions } from '@/features/admission-cycles/hooks/use-applications-actions';
import { useApplicationsFilters } from '@/features/admission-cycles/hooks/use-applications-filters';
import { useApplicationsList } from '@/features/admission-cycles/hooks/use-applications-list';
import {
  confirmActionLabelForCycleType,
  type TableSortColumn,
} from '@/features/admission-cycles/lib/applications-view-helpers';
import { ApplicationEvaluationOverlay } from '@/features/admission-cycles/ui/application-evaluation-overlay';
import { ApplicationsDialogs } from '@/features/admission-cycles/ui/applications-dialogs';
import { ApplicationsTable } from '@/features/admission-cycles/ui/applications-table';

export function AdmissionCycleApplicationsView() {
  const router = useRouter();
  const params = useParams();
  const cycleId = (params?.cycleId as string) || '';

  const filters = useApplicationsFilters();
  const actions = useApplicationsActions({ cycleId });
  const list = useApplicationsList({
    canApprove: actions.canApprove,
    cycleId,
    filters,
    hasReadPermission: actions.hasReadPermission,
  });
  const evaluation = useApplicationEvaluation({
    applications: list.applications,
    canApprove: actions.canApprove,
    cycle: list.cycle,
    cycleId,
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
      setCriterionFilterCode(appraisalCriteria[0].code);
    }
  }, [sortDimension, criterionFilterCode, appraisalCriteria]);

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

  const getCriterionSubmission = (app: any) =>
    criterionSubmissionByAppId.get(String(app.id)) ?? null;

  // Điểm tiêu chí: ưu tiên appraisal (activeScore đã gồm chấm tay), fallback
  // sang trường server trả về khi lọc theo tiêu chí.
  const getCriterionScoreValue = (app: any): number | null => {
    const submission = getCriterionSubmission(app);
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

  const resolveCriterionAttributeText = (value: unknown): string => {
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

  const [outcomeApp, setOutcomeApp] = useState<any | null>(null);
  const confirmMutation = useMutation({
    mutationFn: (app: any) => confirmReviewerApplication(app.id),
    onSuccess: (_data, app: any) => {
      void queryClient.invalidateQueries({ queryKey: ['reviewer', 'applications', cycleId] });
      void queryClient.invalidateQueries({
        queryKey: admissionCycleQueryKeys.applications(cycleId),
      });
      void queryClient.invalidateQueries({
        queryKey: ['reviewer', 'cycle-criteria-appraisal', cycleId],
      });
      void queryClient.invalidateQueries({
        queryKey: ['reviewer', 'application-detail', app?.id],
      });
      notification.success('Đã xác nhận hồ sơ thành công.');
      setOutcomeApp(null);
    },
    onError: (err) => {
      notification.error(admissionCycleErrorMessage(err));
    },
  });

  const [isBulkConfirmOpen, setIsBulkConfirmOpen] = useState(false);
  const bulkConfirmMutation = useMutation({
    mutationFn: async (apps: any[]) => {
      const settled = await Promise.allSettled(
        apps.map((app) => confirmReviewerApplication(app.id)),
      );
      return {
        failed: settled.filter((r) => r.status === 'rejected').length,
        total: apps.length,
      };
    },
    onSuccess: ({ failed, total }) => {
      const succeeded = total - failed;
      void queryClient.invalidateQueries({ queryKey: ['reviewer', 'applications', cycleId] });
      void queryClient.invalidateQueries({
        queryKey: admissionCycleQueryKeys.applications(cycleId),
      });
      void queryClient.invalidateQueries({
        queryKey: ['reviewer', 'cycle-criteria-appraisal', cycleId],
      });
      if (failed === 0) {
        notification.success(`Đã xác nhận ${succeeded} hồ sơ đạt.`);
      } else if (succeeded === 0) {
        notification.error('Không thể xác nhận hồ sơ. Vui lòng thử lại.');
      } else {
        notification.warning(`Đã xác nhận ${succeeded}/${total} hồ sơ, ${failed} hồ sơ thất bại.`);
      }
      setIsBulkConfirmOpen(false);
    },
    onError: (err) => {
      notification.error(admissionCycleErrorMessage(err));
    },
  });

  const cycle = cycleQuery.data;
  const program = programsQuery.data?.find((p) => p.id === cycle?.programId);
  const isRosterCycle = cycle ? isRosterCycleType(cycle.type) : false;
  // Nhãn thao tác xác nhận sau APPROVED theo loại đợt.
  const confirmActionLabel =
    cycle?.type === 'PROMOTION'
      ? 'Xác nhận tiếp tục học'
      : cycle?.type === 'COMPLETION'
        ? 'Xác nhận hoàn thành'
        : 'Xác nhận xếp lớp';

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

  const searchParams = useSearchParams();
  const tabParam = searchParams.get('tab');

  const [activeCycleTab, setActiveCycleTab] = useState<'APPLICATIONS' | 'CRITERIA_APPRAISAL'>(
    () => {
      if (tabParam === 'criteria') {
        return 'CRITERIA_APPRAISAL';
      }
      return 'APPLICATIONS';
    },
  );

  useEffect(() => {
    if (tabParam === 'criteria') {
      setActiveCycleTab('CRITERIA_APPRAISAL');
    }
  }, [tabParam]);

  // Quy trình phê duyệt & công bố danh sách trúng tuyển theo quy chế
  const proposalQuery = useQuery({
    enabled: Boolean(cycleId),
    queryKey: ['program-cycles', cycleId, 'proposal'],
    queryFn: () => getCycleProposal(cycleId),
  });

  const proposalDetail = proposalQuery.data;
  const proposalStatus = proposalDetail?.proposal?.status || 'DRAFT';

  const appTabParam = searchParams.get('appTab');

  useEffect(() => {
    const tabByParam: Record<string, AppListTab> = {
      approved: 'DECIDED',
      confirmed: 'DECIDED',
      decided: 'DECIDED',
      enrolled: 'DECIDED',
      pending: 'PENDING',
      rejected: 'DECIDED',
      supplement: 'DECIDED',
      unsubmitted: 'PENDING',
      valid: 'DECIDED',
    };
    if (appTabParam && tabByParam[appTabParam]) {
      setActiveCycleTab('APPLICATIONS');
      setAppListTab(tabByParam[appTabParam]);
    }
  }, [appTabParam]);

  // Tab "Chờ duyệt" chứa hồ sơ chưa có quyết định, tab "Đã duyệt" gộp toàn bộ
  // hồ sơ đã có quyết định/xác nhận. Server lọc theo tab (decisionGroup) nên
  // `applications` đã đúng tab hiện tại — không chia/filter ở client nữa.

  const sortByReadyForClass = (list: any[]) =>
    [...list].sort(
      (a: any, b: any) => Number(readyForClassIds.has(b.id)) - Number(readyForClassIds.has(a.id)),
    );

  // Tên người Việt: sắp theo tên gọi (từ cuối), sau đó theo họ tên đầy đủ,
  // cuối cùng theo _id để thứ tự ổn định giữa các lần render/trang.
  const compareByName = (a: any, b: any) => {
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
      return sortByReadyForClass(baseList);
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

  const isFilterActive =
    Boolean(searchQuery.trim()) || methodFilter !== 'ALL' || sortDimension !== null;

  const activeFilterCount = sortDimension ? 1 : 0;

  // Tổng số hồ sơ của tab hiện tại do server đếm (đã áp dụng filter, chưa
  // áp dụng cursor) — hiển thị "Hiển thị X / Y hồ sơ" đúng với phân trang.
  const serverTotal = reviewerAppsQuery.data?.pages[0]?.total;
  const tabTotal = serverTotal ?? 0;
  const pendingCount = appListTab === 'PENDING' ? tabTotal : (otherTabCountQuery.data?.total ?? 0);
  const decidedCount = appListTab === 'DECIDED' ? tabTotal : (otherTabCountQuery.data?.total ?? 0);
  const hasNextPage = reviewerAppsQuery.hasNextPage ?? false;
  const remainingCount = Math.max(tabTotal - applications.length, 0);

  const handleResetFilters = () => {
    setSearchQuery('');
    setMethodFilter('ALL');
    setSortDimension(null);
    setSortDirection('asc');
    clearCriterionSelection();
  };

  // Evaluation & Scoring Workspace State
  const [selectedAppId, setSelectedAppId] = useState<string | null>(null);

  // Separate Modal states for Xem đơn xét tuyển and Xem kế hoạch học tập
  const [viewingLetterApp, setViewingLetterApp] = useState<{
    studentName: string;
    studentCode: string;
    applicationForm: any;
    submittedAt?: string | null;
    achievements: any[];
    selections: Record<string, string[]>;
    criteria: any[];
  } | null>(null);

  const [viewingPlanApp, setViewingPlanApp] = useState<{
    studentName: string;
    studentCode: string;
    studyPlan: any;
    submittedAt?: string | null;
  } | null>(null);

  const [loadingDocId, setLoadingDocId] = useState<string | null>(null);

  const handleOpenLetter = async (app: any) => {
    // Luôn tải chi tiết để lá đơn map đúng giá trị minh chứng đã nộp
    // (không chỉ applicationForm và càng không phải tên tiêu chí).
    setLoadingDocId(app.id);
    try {
      const details = await getReviewerApplicationDetails(app.id);
      const detailAchievements: any[] = details.achievements ?? app.achievements ?? [];
      const mapped = detailAchievements.map((ach: any) => {
        const snap = ach.snapshot || {};
        return {
          ...snap,
          id: ach.id,
          title: snap.title || ach.achievementTypeName || 'Thành tích',
          numericValue: snap.numericValue ?? null,
          textValue: snap.textValue ?? null,
          level: snap.level ?? null,
          issuer: snap.issuer ?? '',
          attributes: snap.attributes || {},
          achievementType: snap.achievementType || {
            code: snap.achievementTypeCode || '',
          },
        };
      });
      const selMap: Record<string, string[]> = {};
      for (const ach of detailAchievements) {
        if (ach.criterionCode) {
          if (!selMap[ach.criterionCode]) {
            selMap[ach.criterionCode] = [];
          }
          selMap[ach.criterionCode].push(ach.id);
        }
      }
      setViewingLetterApp({
        studentName: details.studentName || app.studentName,
        studentCode: details.studentCode || app.studentCode,
        applicationForm: details.applicationForm || app.applicationForm || {},
        submittedAt: details.submittedAt || app.submittedAt,
        achievements: mapped,
        selections: selMap,
        criteria: details.criteria || [],
      });
    } catch {
      if (app.applicationForm) {
        setViewingLetterApp({
          studentName: app.studentName,
          studentCode: app.studentCode,
          applicationForm: app.applicationForm,
          submittedAt: app.submittedAt,
          achievements: [],
          selections: {},
          criteria: [],
        });
      } else {
        notification.error('Không thể tải thông tin đơn xét tuyển.');
      }
    } finally {
      setLoadingDocId(null);
    }
  };

  const handleOpenPlan = async (app: any) => {
    if (app.studyPlan) {
      setViewingPlanApp({
        studentName: app.studentName,
        studentCode: app.studentCode,
        studyPlan: app.studyPlan,
        submittedAt: app.submittedAt,
      });
      return;
    }
    setLoadingDocId(app.id);
    try {
      const details = await getReviewerApplicationDetails(app.id);
      setViewingPlanApp({
        studentName: details.studentName || app.studentName,
        studentCode: details.studentCode || app.studentCode,
        studyPlan: details.studyPlan || {},
        submittedAt: details.submittedAt || app.submittedAt,
      });
    } catch {
      notification.error('Không thể tải thông tin kế hoạch học tập.');
    } finally {
      setLoadingDocId(null);
    }
  };

  const {
    activeCycleTab,
    appListTab,
    setActiveCycleTab,
    setAppListTab,
  } = filters;
  const { canApprove, hasReadPermission, hasUpdatePermission } = actions;
  const { cycle, cycleQuery } = list;

  // Nhãn thao tác xác nhận sau APPROVED theo loại đợt.
  const confirmActionLabel = confirmActionLabelForCycleType((cycle as any)?.type);

  if (!hasReadPermission) {
    return <AccessDeniedView />;
  }

  if (cycleQuery.isLoading) {
    return (
      <main className="bg-bg text-fg mt-16 flex min-h-[calc(100dvh-4rem)] flex-col justify-center py-6 transition-[padding-left] duration-200 sm:py-8 lg:pl-(--sidebar-width)">
        <div className="mx-auto w-full max-w-[1360px] px-4 sm:px-6 lg:px-8">
          <CardGridSkeleton count={2} label="Đang tải danh sách hồ sơ ứng tuyển..." />
        </div>
      </main>
    );
  }

  if (!cycle) {
    return (
      <main className="bg-bg text-fg mt-16 flex min-h-[calc(100dvh-4rem)] flex-col justify-center py-6 transition-[padding-left] duration-200 sm:py-8 lg:pl-(--sidebar-width)">
        <div className="mx-auto w-full max-w-[1360px] px-4 sm:px-6 lg:px-8">
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-2xs">
            <AlertCircle className="mx-auto size-8 text-rose-500" />
            <h2 className="mt-3 text-lg font-bold text-slate-900">Không tìm thấy đợt xét duyệt</h2>
            <p className="mt-1 text-xs text-slate-500">
              Đợt xét duyệt không tồn tại hoặc bạn không có quyền truy cập.
            </p>
            <div className="mt-4">
              <Link href="/dashboard/admission-cycles">
                <Button variant="outline">
                  <ArrowLeft className="mr-1.5 size-4" /> Quay lại danh sách
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </main>
    );
  }

  const openDetailPage = (app: any) => {
    router.push(`/dashboard/admission-cycles/${cycleId}/applications/${app.id}`);
  };

  const handleTableSort = (column: TableSortColumn) => {
    filters.handleTableSort(column);
  };

  const handleUpdatePaperApp = (app: any) => {
    actions.setPaperStudentCode(
      app.studentCode && app.studentCode !== '—' ? app.studentCode : '',
    );
    actions.setIsPaperDialogOpen(true);
  };

  const handleConfirmPaperReceipt = (app: any) => {
    actions.setConfirmApp(app);
    actions.setConfirmScanFile(null);
    actions.setConfirmAttachmentId(null);
    actions.setConfirmNote('');
  };

  return (
    <main className="bg-bg text-fg min-h-dvh pb-24 transition-[padding-left] duration-200 lg:pb-12 lg:pl-(--sidebar-width)">
      <div className="mx-auto max-w-[1440px] space-y-6 px-4 pt-20 sm:px-6 lg:px-8">
        {/* Page Header */}
        <div className="flex flex-col gap-2 border-b border-slate-200/80 pb-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <BackButton
              fallbackUrl="/dashboard/admission-cycles"
              title="Quay lại danh sách đợt xét tuyển"
            />
            <div className="bg-accent/10 text-accent grid size-8 shrink-0 place-items-center rounded-lg">
              <Users className="size-4" />
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-900 sm:text-lg">Hồ sơ xét tuyển</h1>
              <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                <span>{cycle.name}</span>
                {cycle.programId && (
                  <>
                    <span className="text-slate-300">•</span>
                    <Link
                      href={`/dashboard/programs/${cycle.programId}`}
                      className="text-accent hover:text-accent-strong inline-flex items-center gap-1 font-semibold hover:underline"
                    >
                      <GraduationCap className="size-3.5" />
                      <span>
                        {program?.name ? `Chương trình ${program.name}` : 'Xem chương trình KSTN'}
                      </span>
                      <ExternalLink className="size-3" />
                    </Link>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {/* Workflow: Trình Phòng Đào tạo / Trạng thái duyệt */}
            {proposalStatus === 'SUBMITTED_TO_ACADEMIC_AFFAIRS' && (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800">
                <Clock className="size-3.5 text-amber-600" />
                Đã trình P. Đào tạo
              </span>
            )}

            {proposalStatus === 'SUBMITTED_TO_RECTOR' && (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-800">
                <Clock className="size-3.5 text-indigo-600" />
                Đã trình BGH
              </span>
            )}

            {proposalStatus === 'APPROVED_BY_RECTOR' &&
              !proposalDetail?.proposal?.publishedAt &&
              proposalDetail?.proposal?.rectorDecisionNo && (
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800">
                  <ShieldCheck className="size-3.5 text-emerald-600" />
                  BGH đã duyệt ({proposalDetail.proposal.rectorDecisionNo})
                </span>
              )}

            {proposalDetail?.proposal?.publishedAt && (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-100 px-3 py-1.5 text-xs font-bold text-emerald-900">
                <CheckCircle2 className="size-3.5 text-emerald-700" />
                Đã công bố trúng tuyển
              </span>
            )}

            <DropdownMenu>
              <DropdownMenuTrigger
                type="button"
                aria-label="Menu thao tác"
                title="Menu thao tác"
                className="hover:text-accent hover:border-accent-line border-line bg-surface text-fg-muted hover:bg-surface-2 focus-visible:ring-ring grid size-9 cursor-pointer place-items-center rounded-lg border shadow-2xs transition-colors outline-none focus-visible:ring-1"
              >
                <Menu className="size-4" />
              </DropdownMenuTrigger>
              <DropdownMenuContent side="bottom" align="end" className="min-w-[220px]">
                <DropdownMenuItem
                  onClick={() => router.push(`/dashboard/admission-cycles/${cycleId}`)}
                >
                  <Eye className="size-4" aria-hidden="true" />
                  <span>Chi tiết đợt</span>
                </DropdownMenuItem>

                {cycle.programId && (
                  <DropdownMenuItem
                    onClick={() => router.push(`/dashboard/programs/${cycle.programId}`)}
                  >
                    <GraduationCap className="size-4" aria-hidden="true" />
                    <span>Xem chương trình KSTN</span>
                  </DropdownMenuItem>
                )}

                {cycle.allowPaperSubmission && hasUpdatePermission && (
                  <DropdownMenuItem
                    onClick={() => {
                      setPaperStudentCode('');
                      setIsPaperDialogOpen(true);
                    }}
                  >
                    <UserPlus className="size-4" aria-hidden="true" />
                    <span>Tiếp nhận hồ sơ giấy</span>
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        {/* Banner chỉ đạo điều chỉnh của BGH khi bị từ chối */}
        {proposalStatus === 'REJECTED' && proposalDetail?.proposal?.rectorNotes && (
          <div className="flex items-center gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-900">
            <AlertCircle className="size-4 shrink-0 text-rose-600" />
            <div>
              <strong>Ban Giám hiệu yêu cầu điều chỉnh danh sách:</strong>{' '}
              <span>&quot;{proposalDetail.proposal.rectorNotes}&quot;</span>
            </div>
          </div>
        )}

        {/* Tab Selection */}
        <div className="flex items-center gap-2 overflow-x-auto border-b border-slate-200">
          {(
            [
              {
                key: 'PENDING',
                label: 'Chờ duyệt',
                Icon: Users,
                count: pendingCount,
              },
              {
                key: 'DECIDED',
                label: 'Đã duyệt',
                Icon: FileCheck,
                count: decidedCount,
              },
            ] as const
          ).map(({ key, label, Icon, count }) => {
            const isActive = activeCycleTab === 'APPLICATIONS' && appListTab === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setActiveCycleTab('APPLICATIONS');
                  setAppListTab(key);
                }}
                className={`flex shrink-0 cursor-pointer items-center gap-2 border-b-2 px-4 py-2.5 text-xs font-bold transition-all sm:text-sm ${
                  isActive
                    ? 'border-accent text-accent'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <Icon className="size-4" />
                <span>{label}</span>
                <span
                  className={`ml-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                    isActive ? 'bg-accent/10 text-accent' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setActiveCycleTab('CRITERIA_APPRAISAL')}
            className={`flex cursor-pointer items-center gap-2 border-b-2 px-4 py-2.5 text-xs font-bold transition-all sm:text-sm ${
              activeCycleTab === 'CRITERIA_APPRAISAL'
                ? 'border-accent text-accent'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Award className="size-4" />
            <span>Duyệt theo tiêu chí</span>
          </button>
        </div>

        {activeCycleTab === 'APPLICATIONS' ? (
          <div className="space-y-6">
            {/* Filter Card */}
            <ApplicationsFilterCard
              searchQuery={filters.searchQuery}
              onSearchChange={filters.setSearchQuery}
              methodFilter={filters.methodFilter}
              onMethodChange={filters.setMethodFilter}
              sortDimension={filters.sortDimension}
              onSelectSortDimension={filters.selectSortDimension}
              sortDirection={filters.sortDirection}
              onSortDirectionChange={filters.setSortDirection}
              criteria={list.appraisalCriteria}
              isCriteriaLoading={list.criteriaAppraisalQuery.isPending}
              criterionFilterCode={filters.criterionFilterCode}
              onCriterionFilterCodeChange={filters.setCriterionFilterCode}
              onClearCriterionSelection={filters.clearCriterionSelection}
              isFilterActive={filters.isFilterActive}
              onResetFilters={filters.handleResetFilters}
              activeFilterCount={filters.activeFilterCount}
            />

            <ApplicationsTable
              appListTab={appListTab}
              bulkConfirmTargets={list.bulkConfirmTargets}
              canApprove={canApprove}
              canConfirmApp={list.canConfirmApp}
              confirmActionLabel={confirmActionLabel}
              criterionDisplayFields={list.criterionDisplayFields}
              getCriterionScoreValue={list.getCriterionScoreValue}
              getCriterionSubmission={list.getCriterionSubmission}
              hasNextPage={list.hasNextPage}
              hasUpdatePermission={hasUpdatePermission}
              isCriterionMode={list.isCriterionMode}
              isFetchingNextPage={list.reviewerAppsQuery.isFetchingNextPage}
              isPending={list.reviewerAppsQuery.isPending}
              loadingDocId={actions.loadingDocId}
              onConfirmOutcome={(app) => actions.setOutcomeApp(app)}
              onConfirmPaperReceipt={handleConfirmPaperReceipt}
              onFetchNextPage={() => void list.reviewerAppsQuery.fetchNextPage()}
              onOpenBulkConfirm={() => actions.setIsBulkConfirmOpen(true)}
              onOpenDetail={openDetailPage}
              onOpenLetter={(app) => void actions.handleOpenLetter(app)}
              onOpenPlan={(app) => void actions.handleOpenPlan(app)}
              onTableSort={handleTableSort}
              onUpdatePaperApp={handleUpdatePaperApp}
              remainingCount={list.remainingCount}
              selectedCriterion={list.selectedCriterion}
              sortDimension={filters.sortDimension}
              sortDirection={filters.sortDirection}
              tabTotal={list.tabTotal}
              visibleApps={list.visibleApps}
            />
          </div>
        ) : (
          <CriteriaAppraisalTableView cycleId={cycleId} cycle={cycle} canApprove={canApprove} />
        )}

        {/* FULL EVALUATION & SCORING WORKSPACE OVERLAY */}
        {evaluation.selectedAppId && (
          <ApplicationEvaluationOverlay
            appStatus={evaluation.appStatus}
            canApprove={canApprove}
            confirmActionLabel={confirmActionLabel}
            decisionReason={evaluation.decisionReason}
            detail={evaluation.detail}
            detailError={evaluation.detailError}
            hasFailedMandatory={evaluation.hasFailedMandatory}
            hasUnreviewedMandatory={evaluation.hasUnreviewedMandatory}
            isErrorDetail={evaluation.isErrorDetail}
            isPendingDetail={evaluation.isPendingDetail}
            isReadOnly={evaluation.isReadOnly}
            isSavePending={evaluation.updateAppStatusMutation.isPending}
            localReviewStatuses={evaluation.localReviewStatuses}
            mandatoryCriteria={evaluation.mandatoryCriteria}
            onAppStatusChange={evaluation.setAppStatus}
            onClose={() => evaluation.setSelectedAppId(null)}
            onDecisionReasonChange={evaluation.setDecisionReason}
            onRequestConfirm={(app) => {
              evaluation.setSelectedAppId(null);
              actions.setOutcomeApp(app);
            }}
            onRetry={() => void evaluation.refetchDetail()}
            onSave={evaluation.handleSaveEvaluation}
            onStartAdjusting={() => evaluation.setIsAdjusting(true)}
            scoringDetails={evaluation.scoringDetails}
            selectedAppSummary={evaluation.selectedAppSummary}
            visibleReviewCriteria={evaluation.visibleReviewCriteria}
          />
        )}

        <ApplicationsDialogs
          bulkConfirmCount={list.bulkConfirmTargets.length}
          confirmActionLabel={confirmActionLabel}
          confirmApp={actions.confirmApp}
          confirmNote={actions.confirmNote}
          cycle={cycle}
          cycleId={cycleId}
          detail={evaluation.detail}
          isBulkConfirmOpen={actions.isBulkConfirmOpen}
          isBulkConfirming={actions.bulkConfirmMutation.isPending}
          isConfirmingOutcome={actions.confirmMutation.isPending}
          isConfirmingPaper={actions.confirmPaperMutation.isPending}
          isPaperDialogOpen={actions.isPaperDialogOpen}
          isUploadingScan={actions.isUploadingScan}
          onCloseBulkConfirm={() => actions.setIsBulkConfirmOpen(false)}
          onCloseConfirmApp={() => actions.setConfirmApp(null)}
          onCloseLetter={() => actions.setViewingLetterApp(null)}
          onCloseOutcome={() => actions.setOutcomeApp(null)}
          onClosePaperDialog={() => {
            actions.setIsPaperDialogOpen(false);
            actions.setPaperStudentCode('');
          }}
          onClosePlan={() => actions.setViewingPlanApp(null)}
          onConfirmBulk={() => actions.bulkConfirmMutation.mutate(list.bulkConfirmTargets)}
          onConfirmOutcome={() =>
            actions.outcomeApp && actions.confirmMutation.mutate(actions.outcomeApp)
          }
          onConfirmPaper={() => actions.confirmPaperMutation.mutate()}
          onConfirmScanUpload={actions.handleConfirmScanUpload}
          onConfirmNoteChange={actions.setConfirmNote}
          outcomeApp={actions.outcomeApp}
          paperStudentCode={actions.paperStudentCode}
          viewingLetterApp={actions.viewingLetterApp}
          viewingPlanApp={actions.viewingPlanApp}
        />
      </div>
    </main>
  );
}
