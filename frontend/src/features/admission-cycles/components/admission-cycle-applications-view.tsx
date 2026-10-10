'use client';

import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ArrowUpDown,
  Award,
  Check,
  CheckCircle2,
  Clock,
  Edit,
  ExternalLink,
  Eye,
  FileCheck,
  FileCheck2,
  FileText,
  Filter,
  GraduationCap,
  Lock,
  Menu,
  MoreVertical,
  PenTool,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  UploadCloud,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import React, { useEffect, useMemo, useState } from 'react';

import { AccessDeniedView } from '@/components/layout/access-denied';
import { BackButton } from '@/components/ui/back-button';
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
  publishCycleProposal,
  submitCycleProposal,
} from '@/features/admission-cycles/api/admission-cycles.api';
import { CriteriaAppraisalTableView } from '@/features/admission-cycles/components/criteria-appraisal-table-view';
import { PaperApplicationDialog } from '@/features/admission-cycles/components/paper-application-dialog';
import {
  admissionCycleQueryKeys,
  admissionCycleQueryOptions,
} from '@/features/admission-cycles/hooks/admission-cycles.queries';
import {
  APPLICATION_STATUS_LABELS,
  criterionReviewStatusLabel,
} from '@/features/admission-cycles/lib/review-status-vocabulary';
import {
  type CycleApplicationSummary,
  isRosterCycleType,
} from '@/features/admission-cycles/types/admission-cycle.types';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { SubmitProposalModal } from '@/features/final-results/components/proposal-action-modals';
import { programsQueryOptions } from '@/features/programs/hooks/programs.queries';
import {
  EVIDENCE_REVIEW_RESULT_KEY,
  openEvidenceReviewTab,
} from '@/features/scoring/utils/evidence-review-tab';
import { useDebounce } from '@/hooks/use-debounce';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification } from '@/lib/notification';
import { formatDateTime } from '@/lib/utils';

// Nhãn trạng thái hồ sơ dùng chung toàn cụm duyệt (xem review-status-vocabulary).
const statusDisplayNames = APPLICATION_STATUS_LABELS;

const statusClassNames: Record<string, string> = {
  APPROVED: 'bg-emerald-50 text-emerald-800 border border-emerald-200',
  CLASS_ASSIGNED: 'bg-teal-50 text-teal-800 border border-teal-200',
  COMPLETED: 'bg-indigo-50 text-indigo-800 border border-indigo-200',
  CONTINUED: 'bg-blue-50 text-blue-800 border border-blue-200',
  DRAFT: 'bg-slate-100 text-slate-700',
  NEEDS_SUPPLEMENT: 'bg-orange-50 text-orange-800 border border-orange-200',
  PENDING: 'bg-amber-50 text-amber-800 border border-amber-200',
  REJECTED: 'bg-rose-50 text-rose-800 border border-rose-200',
};

export function AdmissionCycleApplicationsView() {
  const router = useRouter();
  const params = useParams();
  const queryClient = useQueryClient();
  const cycleId = (params?.cycleId as string) || '';

  const { canRead, canUpdate, canApprove: canApproveRbac } = useRbac();
  const canApprove = canApproveRbac('PROGRAM_CYCLE') || canApproveRbac('APPLICATION');
  const hasReadPermission = canRead('PROGRAM_CYCLE') || canRead('PROGRAM');
  const hasUpdatePermission = canUpdate('PROGRAM_CYCLE');

  // Filters and search (tab đã chia theo trạng thái nên chỉ còn tìm kiếm + hình thức nộp)
  const [searchQuery, setSearchQuery] = useState('');
  const [methodFilter, setMethodFilter] = useState('ALL');
  // Một nguồn sort duy nhất cho cả menu Lọc và mũi tên trên tên cột
  // (server-side qua API phân trang cursor). Người dùng chỉ chọn 1 chiều:
  // theo tên, tổng điểm hệ thống hoặc từng tiêu chí; tăng/giảm dần là 1 nút
  // đảo duy nhất, mặc định tăng dần. null = thứ tự mặc định (mới nhất trước).
  type SortDimension = 'name' | 'score' | 'submittedAt' | 'criterion' | null;
  const [sortDimension, setSortDimension] = useState<SortDimension>(null);
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  // Bộ lọc theo từng tiêu chí (server-side): chỉ mã tiêu chí. Trạng thái
  // duyệt không cần lọc vì danh sách đã chia sẵn 2 tab chờ duyệt / đã duyệt.
  const [criterionFilterCode, setCriterionFilterCode] = useState<string>('ALL');

  const clearCriterionSelection = () => {
    setCriterionFilterCode('ALL');
  };

  // Chọn chiều sắp xếp/lọc. Chọn chiều khác thì reset về tăng dần (mặc định)
  // và xóa chọn tiêu chí cũ để không trộn 2 chiều.
  const selectSortDimension = (dimension: Exclude<SortDimension, null>) => {
    if (dimension !== 'criterion') {
      clearCriterionSelection();
    }
    setSortDimension(dimension);
    setSortDirection('asc');
  };

  // Bấm tên cột: lần 1 tăng dần (mặc định) -> lần 2 giảm dần -> lần 3 về mặc định.
  // Khi đang lọc theo tiêu chí, cột Điểm hiển thị ĐIỂM TIÊU CHÍ nên bấm vào
  // chỉ đảo chiều điểm tiêu chí, không chuyển sang tổng điểm hệ thống.
  const handleTableSort = (column: 'student' | 'submittedAt' | 'score') => {
    if (column === 'score' && sortDimension === 'criterion' && criterionFilterCode !== 'ALL') {
      if (sortDirection === 'asc') {
        setSortDirection('desc');
      } else {
        setSortDimension(null);
        setSortDirection('asc');
        clearCriterionSelection();
      }
      return;
    }
    const dimension: Exclude<SortDimension, null> =
      column === 'student' ? 'name' : column === 'score' ? 'score' : 'submittedAt';
    if (sortDimension !== dimension) {
      // Tên cột không bao giờ là chiều tiêu chí nên luôn xóa chọn tiêu chí cũ.
      clearCriterionSelection();
      setSortDimension(dimension);
      setSortDirection('asc');
    } else if (sortDirection === 'asc') {
      setSortDirection('desc');
    } else {
      setSortDimension(null);
      setSortDirection('asc');
      clearCriterionSelection();
    }
  };

  const tableColumnOf = (dimension: SortDimension): 'student' | 'submittedAt' | 'score' | null => {
    if (dimension === 'name') {
      return 'student';
    }
    if (dimension === 'score' || dimension === 'criterion') {
      return 'score';
    }
    // submittedAt map thẳng tên cột.
    return dimension === 'submittedAt' ? 'submittedAt' : null;
  };

  const renderTableSortIcon = (column: 'student' | 'submittedAt' | 'score') => {
    if (tableColumnOf(sortDimension) !== column) {
      return (
        <ArrowUpDown className="ml-1 inline size-3 text-slate-400 group-hover:text-slate-600" />
      );
    }
    return sortDirection === 'asc' ? (
      <ArrowUp className="text-accent ml-1 inline size-3 font-bold" />
    ) : (
      <ArrowDown className="text-accent ml-1 inline size-3 font-bold" />
    );
  };

  // Tab con trong danh sách hồ sơ: chờ duyệt + đã duyệt (gộp toàn bộ hồ sơ
  // đã có quyết định/xác nhận).
  type AppListTab = 'PENDING' | 'DECIDED';
  const [appListTab, setAppListTab] = useState<AppListTab>('PENDING');

  // Queries. Nguồn danh sách duy nhất là API phân trang cursor server-side
  // (không tải full-list fallback) để danh sách 1.000+ hồ sơ không lag client.
  const cycleQuery = useQuery(admissionCycleQueryOptions(cycleId, hasReadPermission));
  // Server-side filter + sort + cursor pagination: tìm kiếm (debounce),
  // hình thức nộp, tab chờ/duyệt, lọc/sort theo từng tiêu chí đều được đẩy
  // xuống database (có index), mỗi lần chỉ tải 1 trang 50 hồ sơ thay vì toàn
  // bộ danh sách. Frontend không bao giờ filter()/sort() trên full dataset.
  const debouncedSearch = useDebounce(searchQuery, 300);
  const REVIEWER_PAGE_SIZE = 50;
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
  const [isSubmitProposalModalOpen, setIsSubmitProposalModalOpen] = useState(false);

  const submitProposalMutation = useMutation({
    mutationFn: (notes: string) => submitCycleProposal(cycleId, { notes }),
    onSuccess: (data) => {
      queryClient.setQueryData(['program-cycles', cycleId, 'proposal'], data);
      notification.success('Đã trình Dự thảo danh sách trúng tuyển lên Phòng Đào tạo!');
      setIsSubmitProposalModalOpen(false);
    },
    onError: (err: any) => {
      notification.error(err.response?.data?.message || 'Lỗi khi gửi dự thảo danh sách.');
    },
  });

  const publishProposalMutation = useMutation({
    mutationFn: () => publishCycleProposal(cycleId),
    onSuccess: (data) => {
      queryClient.setQueryData(['program-cycles', cycleId, 'proposal'], data);
      notification.success(
        'Đã công bố Quyết định và kết quả trúng tuyển chính thức cho sinh viên!',
      );
    },
    onError: (err: any) => {
      notification.error(err.response?.data?.message || 'Lỗi khi công bố kết quả.');
    },
  });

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
    data: detail = null,
    isPending: isPendingDetail,
    isError: isErrorDetail,
    error: detailError,
    refetch: refetchDetail,
  } = useQuery({
    enabled: Boolean(selectedAppId),
    queryFn: () => getReviewerApplicationDetails(selectedAppId!),
    queryKey: ['reviewer', 'application-detail', selectedAppId],
  });

  const isEvaluated = detail?.status === 'APPROVED' || detail?.status === 'REJECTED';
  const [isAdjusting, setIsAdjusting] = useState(false);
  // Cán bộ tiếp tục xử lý theo allowedActions kể cả khi đợt hết hạn/ENDED;
  // chỉ sinh viên bị chặn. Vì đây là giao diện cán bộ nên không khóa theo đợt.
  const isReadOnly = (isEvaluated && !isAdjusting) || !canApprove;

  const [localReviewStatuses, setLocalReviewStatuses] = useState<Record<string, string>>({});
  const [appStatus, setAppStatus] = useState<string>('');
  const [decisionReason, setDecisionReason] = useState<string>('');
  const [autoScoring, setAutoScoring] = useState<Record<string, boolean>>({});
  const [manualScores, setManualScores] = useState<Record<string, number>>({});

  useEffect(() => {
    setIsAdjusting(false);
    setDecisionReason('');
  }, [selectedAppId]);

  useEffect(() => {
    if (detail) {
      if (
        detail.status === 'APPROVED' ||
        detail.status === 'REJECTED' ||
        detail.status === 'NEEDS_SUPPLEMENT'
      ) {
        setAppStatus(detail.status);
      } else {
        setAppStatus('');
      }

      const statuses: Record<string, string> = {};
      detail.achievements?.forEach((ach: any) => {
        statuses[ach.sourceAchievementId] = ach.reviewStatus ?? 'PENDING';
      });
      setLocalReviewStatuses(statuses);
      setDecisionReason(detail.decisionReason ?? '');

      const autoMap: Record<string, boolean> = {};
      const scoreMap: Record<string, number> = {};

      detail.criteria?.forEach((crit: any) => {
        const existing = detail.scoreBreakdown?.find((b: any) => b.criterionCode === crit.code);
        if (existing) {
          autoMap[crit.code] = existing.isAutoScored !== false;
          scoreMap[crit.code] = Number(existing.score);
        } else {
          autoMap[crit.code] = true;
          scoreMap[crit.code] = 0;
        }
      });

      setAutoScoring(autoMap);
      setManualScores(scoreMap);
    }
  }, [detail]);

  // Tab thẩm định minh chứng (mở ở tab trình duyệt mới) ghi kết quả vào
  // localStorage; tab này tải lại chi tiết khi quay lại hoặc nhận sự kiện để
  // trạng thái từng tiêu chí trong danh sách đổi theo ngay.
  useEffect(() => {
    if (!selectedAppId) {
      return;
    }
    const refreshDetail = () => {
      void queryClient.invalidateQueries({
        queryKey: ['reviewer', 'application-detail', selectedAppId],
      });
    };
    const handleStorage = (e: StorageEvent) => {
      if (e.key === EVIDENCE_REVIEW_RESULT_KEY) {
        refreshDetail();
      }
    };
    window.addEventListener('focus', refreshDetail);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener('focus', refreshDetail);
      window.removeEventListener('storage', handleStorage);
    };
  }, [queryClient, selectedAppId]);

  const scoringDetails = useMemo(() => {
    if (!detail?.criteria) {
      return { items: [], totalScore: 0 };
    }

    let totalScoreSum = 0;
    const computedMap = new Map<string, any>();
    for (const row of (detail as any).computedBreakdown ?? []) {
      computedMap.set(row.criterionCode, row);
    }

    const items = detail.criteria.map((crit: any) => {
      const matchedAch = detail.achievements?.find((a: any) => a.criterionCode === crit.code);
      const isAuto = autoScoring[crit.code] !== false;

      const computedRow = computedMap.get(crit.code);
      const autoScore = computedRow ? Number(computedRow.score ?? 0) : 0;
      const isDisqualified = Boolean(computedRow?.disqualified);

      const manualScoreVal = manualScores[crit.code];
      const activeScore = isAuto
        ? autoScore
        : typeof manualScoreVal === 'number'
          ? manualScoreVal
          : autoScore;

      totalScoreSum += Number(activeScore || 0);

      return {
        activeScore: Math.round(activeScore * 100) / 100,
        autoScore: Math.round(autoScore * 100) / 100,
        criterion: crit,
        isAuto,
        isDisqualified,
        matchedAch,
        evidenceReviewStatus: computedRow?.evidenceReviewStatus ?? null,
        details: computedRow?.details ?? {
          explanation: computedRow?.evaluationExplanation,
        },
      };
    });

    const finalTotal = Math.round(totalScoreSum * 100) / 100;
    return { items, totalScore: finalTotal };
  }, [detail, autoScoring, manualScores, localReviewStatuses]);

  const mandatoryCriteria = useMemo(() => {
    if (!detail?.criteria) {
      return [];
    }
    return detail.criteria.filter((c: any) => c.isMandatory);
  }, [detail?.criteria]);

  const pendingMandatoryCriteria = useMemo(() => {
    if (!detail?.criteria) {
      return [];
    }
    return detail.criteria.filter((crit: any) => {
      if (!crit.isMandatory) {
        return false;
      }
      const matchedAch = detail.achievements?.find((a: any) => a.criterionCode === crit.code);
      if (!matchedAch) {
        return true;
      }
      const st =
        localReviewStatuses[matchedAch.sourceAchievementId] || matchedAch.reviewStatus || 'PENDING';
      return st === 'PENDING';
    });
  }, [detail?.criteria, detail?.achievements, localReviewStatuses]);

  const hasUnreviewedMandatory = pendingMandatoryCriteria.length > 0;

  const hasFailedMandatory = useMemo(() => {
    if (!detail?.criteria) {
      return false;
    }
    return mandatoryCriteria.some((crit: any) => {
      const matchedAch = detail.achievements?.find((a: any) => a.criterionCode === crit.code);
      if (!matchedAch) {
        return true;
      }
      const st =
        localReviewStatuses[matchedAch.sourceAchievementId] || matchedAch.reviewStatus || 'PENDING';
      return st === 'REJECTED' || st === 'NEEDS_SUPPLEMENT';
    });
  }, [mandatoryCriteria, detail?.achievements, localReviewStatuses]);

  // Hồ sơ tóm tắt của dòng đang duyệt (fallback khi detail thiếu trường).
  const selectedAppSummary = useMemo(
    () => applications.find((a: any) => a.id === selectedAppId) ?? null,
    [applications, selectedAppId],
  );

  // Workspace chỉ liệt kê tiêu chí sinh viên đã nộp (nộp gì có đó).
  // Tiêu chí bắt buộc còn thiếu vẫn giữ lại để GV thấy lý do chặn phê duyệt.
  const visibleReviewCriteria = useMemo(() => {
    if (!detail?.criteria) {
      return [];
    }
    const submittedCodes = new Set((detail.achievements ?? []).map((a: any) => a.criterionCode));
    return detail.criteria.filter((crit: any) => submittedCodes.has(crit.code) || crit.isMandatory);
  }, [detail?.achievements, detail?.criteria]);

  // Mutations
  const updateAppStatusMutation = useMutation({
    mutationFn: ({
      appId,
      reason,
      status,
      score,
      scoreBreakdown,
    }: {
      appId: string;
      reason?: string;
      status: ApplicationReviewDecision;
      score?: number;
      scoreBreakdown?: Array<Record<string, unknown>>;
    }) => updateReviewerApplicationStatus(appId, status, score, scoreBreakdown, reason),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['reviewer', 'application-detail', selectedAppId],
      });
      void queryClient.invalidateQueries({
        queryKey: ['reviewer', 'applications', cycleId],
      });
      void queryClient.invalidateQueries({
        queryKey: admissionCycleQueryKeys.applications(cycleId),
      });
      notification.success('Đã lưu quyết định phê duyệt hồ sơ thành công!');
      setIsAdjusting(false);
      setSelectedAppId(null);
    },
    onError: (err) => {
      notification.error(admissionCycleErrorMessage(err));
    },
  });

  const handleSaveEvaluation = () => {
    if (!detail || isReadOnly) {
      return;
    }
    if (appStatus === 'APPROVED' && hasUnreviewedMandatory) {
      notification.error(
        `Vui lòng thẩm định tất cả các tiêu chí bắt buộc trước khi phê duyệt đạt (còn ${pendingMandatoryCriteria.length} tiêu chí chưa thẩm định).`,
      );
      return;
    }
    if (appStatus !== 'APPROVED' && appStatus !== 'REJECTED' && appStatus !== 'NEEDS_SUPPLEMENT') {
      notification.error('Vui lòng chọn quyết định phê duyệt (Đạt, Không đạt hoặc Cần bổ sung).');
      return;
    }
    if (appStatus === 'APPROVED' && hasFailedMandatory) {
      notification.error(
        'Không thể phê duyệt Đạt do có tiêu chí bắt buộc không đạt hoặc thiếu minh chứng.',
      );
      return;
    }
    if (appStatus === 'APPROVED' && detail?.status === 'DRAFT') {
      notification.error('Không thể duyệt đạt hồ sơ chưa được nộp.');
      return;
    }
    if (
      isRosterCycle &&
      (appStatus === 'REJECTED' || appStatus === 'NEEDS_SUPPLEMENT') &&
      !decisionReason.trim()
    ) {
      notification.error('Vui lòng nhập lý do cho quyết định không đạt hoặc cần bổ sung.');
      return;
    }

    const scoreBreakdown = scoringDetails.items
      .filter((item: any) => !item.isAuto)
      .map((item: any) => ({
        criterionCode: item.criterion.code,
        criterionName: item.criterion.name,
        score: item.activeScore,
        isAutoScored: false,
      }));

    updateAppStatusMutation.mutate({
      appId: detail.id,
      reason: decisionReason.trim() || undefined,
      status: appStatus as ApplicationReviewDecision,
      score: scoringDetails.totalScore,
      scoreBreakdown,
    });
  };

  // Paper Dialog & Modal states
  const [isPaperDialogOpen, setIsPaperDialogOpen] = useState(false);
  const [paperStudentCode, setPaperStudentCode] = useState('');
  const [confirmApp, setConfirmApp] = useState<CycleApplicationSummary | null>(null);
  const [confirmScanFile, setConfirmScanFile] = useState<File | null>(null);
  const [confirmAttachmentId, setConfirmAttachmentId] = useState<string | null>(null);
  const [isUploadingScan, setIsUploadingScan] = useState(false);
  const [confirmNote, setConfirmNote] = useState('');

  const confirmPaperMutation = useMutation({
    mutationFn: async () => {
      if (!confirmApp) {
        return;
      }
      return confirmPaperApplication(cycleId, confirmApp.id, {
        note: confirmNote.trim() || undefined,
        paperFormAttachmentId: confirmAttachmentId ?? undefined,
      });
    },
    onError: (error) => {
      notification.error(admissionCycleErrorMessage(error));
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['reviewer', 'applications', cycleId],
      });
      void queryClient.invalidateQueries({
        queryKey: admissionCycleQueryKeys.applications(cycleId),
      });
      notification.success('Đã xác nhận tiếp nhận hồ sơ giấy.');
      setConfirmApp(null);
      setConfirmScanFile(null);
      setConfirmAttachmentId(null);
      setConfirmNote('');
    },
  });

  async function handleConfirmScanUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) {
      return;
    }
    setConfirmScanFile(file);
    setIsUploadingScan(true);
    try {
      const res = await uploadAchievementAttachment(file);
      setConfirmAttachmentId(res.id);
      notification.success('Đã tải lên tệp scan đơn đã ký.');
    } catch {
      notification.error('Không thể tải tệp lên. Vui lòng thử lại.');
    } finally {
      setIsUploadingScan(false);
    }
  }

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

  return (
    <main className="bg-bg text-fg min-h-dvh pb-24 transition-[padding-left] duration-200 lg:pb-12 lg:pl-(--sidebar-width)">
      <div className="mx-auto max-w-[1440px] space-y-6 px-4 pt-20 sm:px-6 lg:px-8">
        {/* Page Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-accent/10 text-accent grid size-10 shrink-0 place-items-center rounded-xl">
              <Users className="size-5" />
            </div>
            <div>
              <h1 className="text-accent text-xl font-bold tracking-tight sm:text-2xl">
                Hồ sơ xét tuyển
              </h1>
              <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">{cycle.name}</p>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {/* Workflow: Trình Phòng Đào tạo / Trạng thái duyệt / Công bố */}
            {canApprove && (proposalStatus === 'DRAFT' || proposalStatus === 'REJECTED') && (
              <Button
                size="sm"
                onClick={() => setIsSubmitProposalModalOpen(true)}
                className="bg-accent hover:bg-accent-strong text-xs font-semibold text-white shadow-xs"
              >
                <Send className="mr-1.5 size-4" />
                Trình Phòng Đào tạo
              </Button>
            )}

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

            {proposalStatus === 'APPROVED_BY_RECTOR' && !proposalDetail?.proposal?.publishedAt && (
              <div className="flex items-center gap-2">
                {proposalDetail?.proposal?.rectorDecisionNo && (
                  <span className="hidden items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 sm:inline-flex">
                    <ShieldCheck className="size-3.5 text-emerald-600" />
                    BGH đã duyệt ({proposalDetail.proposal.rectorDecisionNo})
                  </span>
                )}
                {canApprove && (
                  <Button
                    size="sm"
                    onClick={() => publishProposalMutation.mutate()}
                    disabled={publishProposalMutation.isPending}
                    className="bg-emerald-600 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700"
                  >
                    <Award className="mr-1.5 size-4" />
                    {publishProposalMutation.isPending
                      ? 'Đang công bố...'
                      : 'Công bố kết quả trúng tuyển'}
                  </Button>
                )}
              </div>
            )}

            {proposalDetail?.proposal?.publishedAt && (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-100 px-3 py-1.5 text-xs font-bold text-emerald-900">
                <CheckCircle2 className="size-3.5 text-emerald-700" />
                Đã công bố trúng tuyển
              </span>
            )}

            <BackButton fallbackUrl="/dashboard/admission-cycles" />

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

        {/* Banner thông báo BGH đã duyệt khi chưa công bố */}
        {proposalStatus === 'APPROVED_BY_RECTOR' && !proposalDetail?.proposal?.publishedAt && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs text-emerald-950">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="size-5 shrink-0 text-emerald-700" />
              <div>
                <strong>Ban Giám hiệu đã phê duyệt danh sách trúng tuyển:</strong> Số Quyết định{' '}
                <span className="font-mono font-bold text-emerald-800">
                  {proposalDetail?.proposal?.rectorDecisionNo || '—'}
                </span>
                {proposalDetail?.proposal?.rectorNotes && (
                  <span className="mt-0.5 block text-emerald-800 italic">
                    &quot;{proposalDetail.proposal.rectorNotes}&quot;
                  </span>
                )}
              </div>
            </div>
            {canApprove && (
              <Button
                size="sm"
                onClick={() => publishProposalMutation.mutate()}
                disabled={publishProposalMutation.isPending}
                className="bg-emerald-600 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700"
              >
                <Award className="mr-1.5 size-4" />
                {publishProposalMutation.isPending
                  ? 'Đang công bố...'
                  : 'Công bố kết quả trúng tuyển'}
              </Button>
            )}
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
            <span className="ml-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
              Bảng điểm
            </span>
          </button>
        </div>

        {activeCycleTab === 'APPLICATIONS' ? (
          <div className="space-y-6">
            {/* Filter Card */}
            <section className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-xs sm:p-5">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                  Bộ lọc tìm kiếm
                </span>
                {isFilterActive && (
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={handleResetFilters}
                    className="text-accent hover:bg-accent/5 h-7 cursor-pointer gap-1 px-2 text-xs font-semibold"
                  >
                    <RotateCcw className="size-3" />
                    Xóa bộ lọc
                  </Button>
                )}
              </div>

              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                {/* Search Input */}
                <div className="relative w-full flex-1">
                  <Search
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Tìm theo MSSV, họ tên sinh viên..."
                    aria-label="Tìm kiếm hồ sơ sinh viên"
                    className="bg-bg focus:border-accent h-10 w-full rounded-lg border border-slate-200 pr-4 pl-9 text-xs transition-colors placeholder:text-slate-400 focus:bg-white focus:outline-none"
                  />
                </div>

                {/* Method Select */}
                <div className="w-full shrink-0 sm:w-48">
                  <select
                    value={methodFilter}
                    onChange={(e) => setMethodFilter(e.target.value)}
                    aria-label="Lọc theo hình thức nộp"
                    className="focus:border-accent h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 outline-none"
                  >
                    <option value="ALL">Tất cả hình thức</option>
                    <option value="ONLINE">Trực tuyến</option>
                    <option value="PAPER">Hồ sơ giấy</option>
                  </select>
                </div>

                {/* Nút Lọc: mở menu sắp xếp theo tên / tổng điểm hệ thống
                    tăng-giảm dần và lọc theo từng tiêu chí */}
                <DropdownMenu>
                  <DropdownMenuTrigger
                    type="button"
                    aria-label="Mở menu lọc danh sách chờ duyệt"
                    className={`inline-flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold whitespace-nowrap transition-colors outline-none focus-visible:ring-1 focus-visible:ring-slate-400 ${
                      isFilterActive
                        ? 'border-accent/40 bg-accent/5 text-accent'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <Filter className="size-3.5" aria-hidden="true" />
                    <span>Lọc</span>
                    {activeFilterCount > 0 && (
                      <span className="bg-accent grid min-w-5 place-items-center rounded-full px-1 py-0.5 text-[10px] leading-none font-bold text-white">
                        {activeFilterCount}
                      </span>
                    )}
                  </DropdownMenuTrigger>
                  <DropdownMenuContent
                    side="bottom"
                    align="end"
                    className="max-h-[70vh] w-[480px] max-w-[calc(100vw-2rem)] overflow-x-hidden overflow-y-auto overscroll-contain p-4"
                  >
                    {/* Menu lọc cân đối: 3 chiều dàn đều 3 cột + cụm tăng/giảm
                        dần 2 nút chia đều 2 cột. Mũi tên ↑↓ trên tên cột của
                        bảng cũng chỉnh cùng chiều này. */}
                    <p className="text-fg-subtle px-1 pb-2 text-[11px] font-semibold tracking-wider uppercase">
                      Sắp xếp / lọc theo
                    </p>
                    <div className="grid grid-cols-3 gap-2 px-1">
                      {(
                        [
                          { dimension: 'name', label: 'Tên' },
                          { dimension: 'score', label: 'Tổng điểm hệ thống' },
                          { dimension: 'criterion', label: 'Từng tiêu chí' },
                        ] as const
                      ).map(({ dimension, label }) => {
                        const isActive = sortDimension === dimension;
                        return (
                          <button
                            key={dimension}
                            type="button"
                            onClick={() => {
                              if (dimension === 'criterion') {
                                setSortDimension('criterion');
                                setSortDirection('asc');
                                if (criterionFilterCode === 'ALL' && appraisalCriteria.length > 0) {
                                  setCriterionFilterCode(appraisalCriteria[0].code);
                                }
                              } else {
                                selectSortDimension(dimension);
                              }
                            }}
                            aria-pressed={isActive}
                            className={`inline-flex h-9 min-w-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border px-2 text-xs font-semibold whitespace-nowrap transition-colors outline-none focus-visible:ring-1 focus-visible:ring-slate-400 ${
                              isActive
                                ? 'border-accent bg-accent font-bold text-white'
                                : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                            }`}
                          >
                            {isActive && <Check className="size-3.5 shrink-0" aria-hidden="true" />}
                            <span className="truncate">{label}</span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Cụm tăng/giảm dần 2 nút chia đều, mặc định tăng dần */}
                    <p className="text-fg-subtle px-1 pt-3 pb-2 text-[11px] font-semibold tracking-wider uppercase">
                      Thứ tự
                    </p>
                    <div
                      className="grid grid-cols-2 gap-2 px-1"
                      role="group"
                      aria-label="Thứ tự sắp xếp"
                    >
                      {(
                        [
                          { value: 'asc', label: 'Tăng dần', Icon: ArrowUp },
                          { value: 'desc', label: 'Giảm dần', Icon: ArrowDown },
                        ] as const
                      ).map(({ value, label, Icon }) => {
                        const isActive = sortDirection === value && Boolean(sortDimension);
                        return (
                          <button
                            key={value}
                            type="button"
                            disabled={!sortDimension}
                            onClick={() => setSortDirection(value)}
                            title={
                              sortDimension
                                ? `Sắp xếp ${label.toLowerCase()}`
                                : 'Chọn chiều sắp xếp trước'
                            }
                            aria-pressed={isActive}
                            className={`inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-full border px-3 text-xs font-semibold whitespace-nowrap transition-colors outline-none focus-visible:ring-1 focus-visible:ring-slate-400 disabled:cursor-not-allowed disabled:opacity-40 ${
                              isActive
                                ? 'border-accent bg-accent font-bold text-white'
                                : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                            }`}
                          >
                            <Icon className="size-3.5 shrink-0" aria-hidden="true" />
                            <span>{label}</span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Chọn tiêu chí (chips ngang) khi chiều là tiêu chí */}
                    {sortDimension === 'criterion' && (
                      <div className="mt-3 border-t border-slate-100 pt-3">
                        <p className="text-fg-subtle px-1 pb-2 text-[11px] font-semibold tracking-wider uppercase">
                          Tiêu chí
                        </p>
                        {appraisalCriteria.length === 0 ? (
                          <p className="px-1 text-xs text-slate-400">
                            {criteriaAppraisalQuery.isPending
                              ? 'Đang tải tiêu chí...'
                              : 'Chưa có tiêu chí trong đợt này'}
                          </p>
                        ) : (
                          <div className="grid max-h-56 [scrollbar-gutter:stable] grid-cols-2 gap-2 overflow-y-auto overscroll-contain px-1">
                            {/* Vùng cuộn riêng cho danh sách tiêu chí: cap đủ cao
                                để thấy ~5 hàng, giữ rãnh thanh cuộn ổn định để
                                không nhảy layout, chặn lan cuộn ra menu ngoài. */}
                            {appraisalCriteria.map((criterion: any) => {
                              const isActive = criterionFilterCode === criterion.code;
                              return (
                                <button
                                  key={criterion.code}
                                  type="button"
                                  title={criterion.name}
                                  onClick={() => setCriterionFilterCode(criterion.code)}
                                  aria-pressed={isActive}
                                  className={`inline-flex h-9 min-w-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors outline-none focus-visible:ring-1 focus-visible:ring-slate-400 ${
                                    isActive
                                      ? 'border-accent bg-accent font-bold text-white'
                                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                                  }`}
                                >
                                  {isActive && (
                                    <Check className="size-3.5 shrink-0" aria-hidden="true" />
                                  )}
                                  <span className="truncate">
                                    {criterion.name}
                                    {criterion.isMandatory ? ' *' : ''}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}

                    {isFilterActive && (
                      <>
                        <DropdownMenuSeparator />
                        <div className="flex items-center gap-2 px-1 pt-1">
                          <button
                            type="button"
                            onClick={handleResetFilters}
                            className="text-accent hover:bg-accent/5 inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold transition-colors"
                          >
                            <RotateCcw className="size-3.5" aria-hidden="true" />
                            <span>Xóa bộ lọc</span>
                          </button>
                        </div>
                      </>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>

              {/* Chip tiêu chí đang lọc */}
              {criterionFilterCode !== 'ALL' && (
                <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                  <span className="text-slate-500">Đang lọc:</span>
                  <span className="bg-accent/10 text-accent inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-semibold">
                    {appraisalCriteria.find((c: any) => c.code === criterionFilterCode)?.name ??
                      criterionFilterCode}
                    <button
                      type="button"
                      aria-label="Xóa lọc theo tiêu chí"
                      onClick={() => {
                        clearCriterionSelection();
                        setSortDimension(null);
                        setSortDirection('asc');
                      }}
                      className="hover:bg-accent/20 grid size-4 cursor-pointer place-items-center rounded-full"
                    >
                      <X className="size-3" aria-hidden="true" />
                    </button>
                  </span>
                  <span className="text-[11px] text-slate-400">
                    Lọc theo tiêu chí thực hiện ở máy chủ trên toàn bộ đợt.
                  </span>
                </div>
              )}
            </section>

            {/* Nút xác nhận nhanh toàn bộ hồ sơ đạt trong danh sách đang hiển thị */}
            {canApprove && bulkConfirmTargets.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200/80 bg-emerald-50/70 px-4 py-2.5">
                <p className="text-xs text-emerald-900">
                  Có <strong>{bulkConfirmTargets.length}</strong> hồ sơ Đạt nhưng chưa xác nhận
                  trong danh sách đang hiển thị. Xác nhận tất cả cùng lúc.
                </p>
                <button
                  type="button"
                  onClick={() => setIsBulkConfirmOpen(true)}
                  className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-semibold whitespace-nowrap text-white transition-colors hover:bg-emerald-700"
                >
                  <UserPlus className="size-3.5" />
                  {confirmActionLabel}
                </button>
              </div>
            )}

            {/* Applications Table View (Minimalist Design Matching Programs) */}
            {reviewerAppsQuery.isPending ? (
              <TableSkeleton rows={5} label="Đang tải danh sách hồ sơ..." />
            ) : visibleApps.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center shadow-xs">
                <FileText className="mx-auto size-10 text-slate-400" />
                <p className="mt-3 text-sm font-semibold text-slate-800">
                  {tabTotal === 0
                    ? appListTab === 'PENDING'
                      ? 'Chưa có hồ sơ nào chờ duyệt'
                      : 'Chưa có hồ sơ nào đã duyệt'
                    : 'Không có hồ sơ nào phù hợp với bộ lọc hiện tại'}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Khi sinh viên nộp hồ sơ trực tuyến hoặc cán bộ ghi nhận đơn giấy, danh sách sẽ
                  hiển thị tại đây.
                </p>
              </div>
            ) : (
              <div className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-xs">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[960px] border-collapse text-left text-xs sm:text-sm">
                    <thead className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold tracking-wider whitespace-nowrap text-slate-500 uppercase">
                      <tr>
                        <th scope="col" className="w-14 px-3 py-3.5 text-center">
                          STT
                        </th>
                        <th scope="col" className="min-w-[200px] px-4 py-3.5 text-left">
                          <button
                            type="button"
                            onClick={() => handleTableSort('student')}
                            className="group inline-flex cursor-pointer items-center gap-1 font-semibold uppercase transition-colors hover:text-slate-900"
                          >
                            <span>Sinh viên</span>
                            {renderTableSortIcon('student')}
                          </button>
                        </th>
                        <th scope="col" className="w-36 px-4 py-3.5 text-center">
                          Hình thức nộp
                        </th>
                        <th scope="col" className="w-44 px-4 py-3.5 text-center">
                          <button
                            type="button"
                            onClick={() => handleTableSort('submittedAt')}
                            className="group inline-flex cursor-pointer items-center justify-center gap-1 font-semibold uppercase transition-colors hover:text-slate-900"
                          >
                            <span>Thời điểm nộp</span>
                            {renderTableSortIcon('submittedAt')}
                          </button>
                        </th>
                        {/* Khi lọc theo tiêu chí: hiện các trường đã nộp của tiêu
                            chí đó ngay trong danh sách (mỗi inputSchema 1 cột;
                            tiêu chí không có schema thì 1 cột Nội dung nộp). */}
                        {isCriterionMode &&
                          (criterionDisplayFields.length > 0 ? (
                            criterionDisplayFields.map((field: any) => {
                              const label = String(field?.label || field?.code || field?.key || '')
                                .replace(/\s*\(\*\)\s*/g, '')
                                .replace(/\s*\*\s*/g, '')
                                .trim();
                              return (
                                <th
                                  key={field?.code || field?.key}
                                  scope="col"
                                  className="min-w-[140px] px-4 py-3.5 text-center"
                                  title={selectedCriterion?.name}
                                >
                                  {label || 'Nội dung nộp'}
                                </th>
                              );
                            })
                          ) : (
                            <th scope="col" className="min-w-[180px] px-4 py-3.5 text-center">
                              Nội dung nộp
                            </th>
                          ))}
                        <th scope="col" className="w-40 px-4 py-3.5 text-center">
                          <button
                            type="button"
                            onClick={() => handleTableSort('score')}
                            className="group inline-flex cursor-pointer items-center justify-center gap-1 font-semibold uppercase transition-colors hover:text-slate-900"
                            title={
                              isCriterionMode && selectedCriterion
                                ? `Tổng điểm (tiêu chí: ${selectedCriterion.name})`
                                : 'Điểm tổng hệ thống'
                            }
                          >
                            <span>Tổng điểm</span>
                            {renderTableSortIcon('score')}
                          </button>
                        </th>
                        <th scope="col" className="w-44 px-4 py-3.5 text-center">
                          Trạng thái
                        </th>
                        <th scope="col" className="w-24 px-4 py-3.5 text-center">
                          Thao tác
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {visibleApps.map((app: any, index: number) => {
                        const isPaper = app.submissionMethod === 'PAPER';
                        const isPaperReceived = Boolean(app.paperReceivedAt);
                        const criterionSubmission = isCriterionMode
                          ? getCriterionSubmission(app)
                          : null;
                        const criterionScoreValue = isCriterionMode
                          ? getCriterionScoreValue(app)
                          : null;
                        const totalScoreValue =
                          ((app as any).score !== undefined &&
                            (app as any).score !== null &&
                            !isNaN(Number((app as any).score))) ||
                          ((app as any).totalScore !== undefined &&
                            (app as any).totalScore !== null &&
                            !isNaN(Number((app as any).totalScore)))
                            ? Number((app as any).score ?? (app as any).totalScore).toFixed(2)
                            : null;
                        const scoreValue = isCriterionMode
                          ? criterionScoreValue !== null && criterionScoreValue !== undefined
                            ? Number(criterionScoreValue).toFixed(2)
                            : null
                          : totalScoreValue;

                        return (
                          <tr key={app.id} className="bg-surface">
                            {/* STT */}
                            <td className="px-3 py-3.5 text-center font-mono text-xs text-slate-400">
                              {index + 1}
                            </td>

                            {/* Sinh viên */}
                            <td className="px-4 py-3.5 text-left">
                              <div className="font-semibold text-slate-900">
                                {app.studentName || 'Sinh viên'}
                              </div>
                              <div className="font-mono text-xs text-slate-500">
                                {app.studentCode && app.studentCode !== '—'
                                  ? `MSSV: ${app.studentCode}`
                                  : app.studentId}
                              </div>
                            </td>

                            {/* Hình thức nộp */}
                            <td className="px-4 py-3.5 text-center whitespace-nowrap">
                              {isPaper ? (
                                <div className="inline-flex flex-col items-center gap-0.5">
                                  <span className="rounded-full border border-amber-200/80 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                                    Hồ sơ giấy
                                  </span>
                                  <span className="text-[10px] text-slate-500">
                                    {isPaperReceived ? '(Đã nhận)' : '(Chờ nộp)'}
                                  </span>
                                </div>
                              ) : (
                                <span className="rounded-full border border-blue-200/80 bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-800">
                                  Trực tuyến
                                </span>
                              )}
                            </td>

                            {/* Thời điểm nộp */}
                            <td className="px-4 py-3.5 text-center text-xs whitespace-nowrap text-slate-600">
                              {formatDateTime(app.submittedAt)}
                            </td>

                            {/* Các trường đã nộp của tiêu chí đang lọc */}
                            {isCriterionMode &&
                              (criterionDisplayFields.length > 0 ? (
                                criterionDisplayFields.map((field: any) => {
                                  const fCode = field?.code || field?.key || '';
                                  const raw = criterionSubmission?.attributes?.[fCode] ?? null;
                                  let text = resolveCriterionAttributeText(raw);
                                  if (text === '—' && criterionSubmission?.attributes) {
                                    // Fallback không phân biệt hoa/thường cho mã field.
                                    const lower = String(fCode).trim().toLowerCase();
                                    for (const [k, v] of Object.entries(
                                      criterionSubmission.attributes,
                                    )) {
                                      if (k && k.toLowerCase() === lower) {
                                        text = resolveCriterionAttributeText(v);
                                        break;
                                      }
                                    }
                                  }
                                  if (
                                    text === '—' &&
                                    criterionSubmission?.numericValue !== null &&
                                    criterionSubmission?.numericValue !== undefined
                                  ) {
                                    const num = criterionSubmission.numericValue;
                                    text = Number.isInteger(num)
                                      ? String(num)
                                      : Number(num).toFixed(2);
                                  }
                                  // Ưu tiên hiển thị label của option (vd: loại chứng chỉ).
                                  const matchedOption = (field?.options ?? []).find(
                                    (opt: any) =>
                                      String(opt?.value ?? '').toLowerCase() ===
                                      String(raw ?? '').toLowerCase(),
                                  );
                                  if (matchedOption?.label) {
                                    text = matchedOption.label;
                                  }
                                  return (
                                    <td
                                      key={fCode}
                                      className="max-w-[220px] px-4 py-3.5 text-center text-xs font-medium text-slate-800"
                                      title={text}
                                    >
                                      <span className="block truncate">{text}</span>
                                    </td>
                                  );
                                })
                              ) : (
                                <td className="max-w-[260px] px-4 py-3.5 text-center text-xs text-slate-700">
                                  <span
                                    className="block truncate font-medium"
                                    title={criterionSubmission?.title || 'Đã nộp'}
                                  >
                                    {criterionSubmission?.title ||
                                      ((app as any).criterionAttributes &&
                                      Object.values((app as any).criterionAttributes)[0]
                                        ? String(Object.values((app as any).criterionAttributes)[0])
                                        : 'Đã nộp')}
                                  </span>
                                  {(app as any).criterionFileCount > 0 ||
                                  (criterionSubmission?.files?.length ?? 0) > 0 ? (
                                    <span className="mt-0.5 block text-[10px] text-slate-400">
                                      {`${
                                        (app as any).criterionFileCount ??
                                        criterionSubmission?.files?.length ??
                                        0
                                      } tệp minh chứng`}
                                    </span>
                                  ) : null}
                                </td>
                              ))}

                            {/* Điểm tổng kết / điểm tiêu chí khi đang lọc */}
                            <td className="px-4 py-3.5 text-center whitespace-nowrap">
                              {scoreValue !== null ? (
                                <span className="text-accent rounded-md bg-blue-50 px-2.5 py-1 font-mono text-xs font-bold">
                                  {scoreValue}
                                </span>
                              ) : (
                                <span className="text-slate-400">—</span>
                              )}
                            </td>

                            {/* Trạng thái: khi lọc theo tiêu chí thì hiện trạng thái
                                của tiêu chí đang lọc; mặc định hiện trạng thái hồ sơ. */}
                            <td className="px-4 py-3.5 text-center whitespace-nowrap">
                              {isCriterionMode ? (
                                <span
                                  className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${(() => {
                                    const st =
                                      criterionSubmission?.reviewStatus ??
                                      (app as any).criterionStatus ??
                                      'PENDING';
                                    if (st === 'APPROVED') {
                                      return 'border border-emerald-200 bg-emerald-50 text-emerald-700';
                                    }
                                    if (st === 'NEEDS_SUPPLEMENT') {
                                      return 'border border-amber-200 bg-amber-50 text-amber-700';
                                    }
                                    if (st === 'REJECTED') {
                                      return 'border border-rose-200 bg-rose-50 text-rose-700';
                                    }
                                    return 'border border-blue-200 bg-blue-50 text-blue-700';
                                  })()}`}
                                >
                                  {criterionReviewStatusLabel(
                                    criterionSubmission?.reviewStatus ??
                                      (app as any).criterionStatus ??
                                      'PENDING',
                                  )}
                                </span>
                              ) : (
                                <div className="inline-flex flex-col items-center gap-1">
                                  <span
                                    className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                      statusClassNames[app.status] ||
                                      'border border-slate-200 bg-slate-100 text-slate-600'
                                    }`}
                                  >
                                    {statusDisplayNames[app.status] || app.status}
                                  </span>
                                  {app.requiresCriteriaResubmission && (
                                    <span className="rounded border border-orange-200 bg-orange-100 px-2 py-0.5 text-[10px] font-semibold text-orange-800">
                                      Cần nộp lại tiêu chí
                                    </span>
                                  )}
                                </div>
                              )}
                            </td>

                            {/* Thao tác: gom thành menu 3 chấm */}
                            <td className="px-4 py-3.5 text-center whitespace-nowrap">
                              <div className="flex justify-center">
                                <DropdownMenu>
                                  <DropdownMenuTrigger
                                    type="button"
                                    onClick={(e) => e.stopPropagation()}
                                    title="Thao tác"
                                    aria-label={`Thao tác với hồ sơ ${app.studentName || ''}`}
                                    className="text-accent hover:bg-accent/5 grid size-8 cursor-pointer place-items-center rounded-lg transition-colors data-[state=open]:bg-slate-100"
                                  >
                                    <MoreVertical className="size-4" />
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent side="bottom" align="end" className="w-56">
                                    <DropdownMenuItem
                                      onClick={() => {
                                        router.push(
                                          `/dashboard/admission-cycles/${cycleId}/applications/${app.id}`,
                                        );
                                      }}
                                    >
                                      <Eye className="text-accent size-3.5" />
                                      <span>Xem chi tiết hồ sơ</span>
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                      disabled={loadingDocId === app.id}
                                      onClick={() => void handleOpenLetter(app)}
                                    >
                                      <FileText className="text-accent size-3.5" />
                                      <span>Xem đơn xét tuyển</span>
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                      disabled={loadingDocId === app.id}
                                      onClick={() => void handleOpenPlan(app)}
                                    >
                                      <GraduationCap className="size-3.5 text-emerald-600" />
                                      <span>Xem kế hoạch học tập</span>
                                    </DropdownMenuItem>

                                    {canConfirmApp(app) && (
                                      <>
                                        <DropdownMenuSeparator />
                                        <DropdownMenuItem onClick={() => setOutcomeApp(app)}>
                                          <UserPlus className="size-3.5 text-emerald-600" />
                                          <span>{confirmActionLabel}</span>
                                        </DropdownMenuItem>
                                      </>
                                    )}

                                    {isPaper && !isPaperReceived && hasUpdatePermission && (
                                      <>
                                        <DropdownMenuSeparator />
                                        <DropdownMenuItem
                                          onClick={() => {
                                            setConfirmApp(app);
                                            setConfirmScanFile(null);
                                            setConfirmAttachmentId(null);
                                            setConfirmNote('');
                                          }}
                                        >
                                          <FileCheck className="size-3.5 text-amber-600" />
                                          <span>Xác nhận tiếp nhận đơn giấy</span>
                                        </DropdownMenuItem>
                                      </>
                                    )}

                                    {app.requiresCriteriaResubmission && hasUpdatePermission && (
                                      <>
                                        <DropdownMenuSeparator />
                                        <DropdownMenuItem
                                          onClick={() => {
                                            setPaperStudentCode(
                                              app.studentCode && app.studentCode !== '—'
                                                ? app.studentCode
                                                : '',
                                            );
                                            setIsPaperDialogOpen(true);
                                          }}
                                        >
                                          <PenTool className="size-3.5 text-orange-600" />
                                          <span>Cập nhật đơn giấy</span>
                                        </DropdownMenuItem>
                                      </>
                                    )}
                                  </DropdownMenuContent>
                                </DropdownMenu>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Table Bottom Summary + cursor pagination */}
                <div className="flex flex-col gap-2 border-t border-slate-100 bg-slate-50/50 px-4 py-3 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
                  <span>
                    Hiển thị{' '}
                    <span className="font-semibold text-slate-900">{visibleApps.length}</span> /{' '}
                    <span className="font-semibold text-slate-900">{tabTotal}</span> hồ sơ
                  </span>
                  {hasNextPage && (
                    <button
                      type="button"
                      onClick={() => void reviewerAppsQuery.fetchNextPage()}
                      disabled={reviewerAppsQuery.isFetchingNextPage}
                      className="text-accent hover:bg-accent/5 inline-flex h-8 cursor-pointer items-center gap-1.5 self-end rounded-lg border border-slate-200 bg-white px-3 font-semibold whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-50 sm:self-auto"
                    >
                      {reviewerAppsQuery.isFetchingNextPage
                        ? 'Đang tải...'
                        : `Hiển thị thêm (${remainingCount} hồ sơ)`}
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        ) : (
          <CriteriaAppraisalTableView cycleId={cycleId} cycle={cycle} canApprove={canApprove} />
        )}

        {/* FULL EVALUATION & SCORING WORKSPACE OVERLAY */}
        {selectedAppId && (
          <div className="animate-in fade-in bg-bg fixed inset-0 z-50 flex flex-col text-slate-900 duration-150 select-none">
            {/* Top Workspace Header: chỉ thông tin sinh viên */}
            <header className="flex h-16 shrink-0 items-center border-b border-slate-200 bg-white px-6 shadow-2xs">
              <div className="flex min-w-0 items-center gap-4">
                <BackButton onClick={() => setSelectedAppId(null)} title="Quay lại danh sách" />
                <div className="h-6 w-px bg-slate-200" />
                <span className="truncate text-base font-bold text-slate-900 sm:text-lg">
                  {detail
                    ? `${detail.studentName} · MSSV: ${detail.studentCode}`
                    : isPendingDetail
                      ? 'Đang tải hồ sơ...'
                      : 'Lỗi tải hồ sơ'}
                </span>
              </div>
            </header>

            {/* Workspace Body */}
            {isPendingDetail ? (
              <div className="flex flex-1 items-center justify-center">
                <div className="flex flex-col items-center gap-3">
                  <Clock className="text-accent size-10 animate-spin" />
                  <span className="text-sm font-semibold text-slate-600">
                    Đang tải chi tiết hồ sơ và minh chứng sinh viên...
                  </span>
                </div>
              </div>
            ) : isErrorDetail || !detail ? (
              <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
                <div className="flex max-w-md flex-col items-center gap-4 rounded-2xl border border-rose-200 bg-white p-8 shadow-2xs">
                  <div className="grid size-12 place-items-center rounded-full bg-rose-50 text-rose-600">
                    <AlertCircle className="size-6" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-base font-bold text-slate-900">
                      Không thể tải thông tin hồ sơ
                    </h3>
                    <p role="alert" className="text-sm text-slate-600">
                      {getApiErrorMessage(detailError, {
                        fallback: 'Không thể tải chi tiết hồ sơ xét tuyển.',
                      })}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 pt-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => void refetchDetail()}
                      className="h-9 cursor-pointer text-xs"
                    >
                      Thử lại
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => setSelectedAppId(null)}
                      className="h-9 cursor-pointer text-xs"
                    >
                      Đóng
                    </Button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-6 py-4 xl:overflow-hidden">
                {/* Criteria header */}
                <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold tracking-wider text-slate-900 uppercase">
                      Danh sách tiêu chí & Minh chứng ({visibleReviewCriteria.length}/
                      {detail?.criteria?.length || 0})
                    </h3>
                    {mandatoryCriteria.length > 0 && (
                      <span className="rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                        {mandatoryCriteria.length} tiêu chí bắt buộc
                      </span>
                    )}
                  </div>
                </div>

                {visibleReviewCriteria.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
                    <p className="text-xs text-slate-500">
                      Hồ sơ chưa có tiêu chí nào để thẩm định.
                    </p>
                  </div>
                ) : (
                  <div className="min-h-0 flex-1 scrollbar-thin space-y-3 overflow-y-auto py-0.5 pr-1">
                    {visibleReviewCriteria.map((crit: any) => {
                      const item = scoringDetails.items.find(
                        (i: any) => i.criterion.code === crit.code,
                      );
                      const matchedAch = item?.matchedAch;
                      const currentStatus =
                        (matchedAch && localReviewStatuses[matchedAch.sourceAchievementId]) ||
                        matchedAch?.reviewStatus ||
                        'PENDING';
                      const submittedTitle =
                        matchedAch?.snapshot?.title || matchedAch?.achievementTypeName || '';

                      return (
                        <div
                          key={crit.id || crit.code}
                          className={`flex flex-wrap items-center gap-3 rounded-2xl border bg-white p-4 shadow-2xs transition-colors ${
                            crit.isMandatory
                              ? 'border-slate-300 ring-1 ring-rose-100'
                              : 'border-slate-200'
                          }`}
                        >
                          <span
                            className={`rounded-lg p-2 ${
                              crit.isMandatory
                                ? 'bg-rose-50 text-rose-700'
                                : 'bg-accent-soft text-accent'
                            }`}
                          >
                            <FileCheck2 className="size-4" />
                          </span>

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h4 className="text-sm font-bold text-slate-900">{crit.name}</h4>
                              {crit.isMandatory ? (
                                <span className="inline-flex items-center gap-1 rounded-md border border-rose-300 bg-rose-50 px-2 py-0.5 text-[10px] font-bold tracking-wide text-rose-700 uppercase">
                                  <span className="size-1.5 animate-pulse rounded-full bg-rose-600" />
                                  Bắt buộc
                                </span>
                              ) : (
                                <span className="inline-flex items-center rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-500">
                                  Tùy chọn
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 truncate text-[11px] text-slate-500">
                              Điểm tối đa: {crit.maxScore}đ
                              {submittedTitle ? ` · Đã nộp: ${submittedTitle}` : ''}
                            </p>
                          </div>

                          {matchedAch ? (
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold whitespace-nowrap ${
                                currentStatus === 'APPROVED'
                                  ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
                                  : currentStatus === 'NEEDS_SUPPLEMENT'
                                    ? 'border border-amber-200 bg-amber-50 text-amber-700'
                                    : currentStatus === 'REJECTED'
                                      ? 'border border-rose-200 bg-rose-50 text-rose-700'
                                      : 'border border-blue-200 bg-blue-50 text-blue-700'
                              }`}
                            >
                              {criterionReviewStatusLabel(currentStatus)}
                            </span>
                          ) : (
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap ${
                                crit.isMandatory
                                  ? 'border border-rose-200 bg-rose-50 font-bold text-rose-700'
                                  : 'border border-slate-200 bg-slate-100 text-slate-500'
                              }`}
                            >
                              {crit.isMandatory ? 'Chưa khai báo (Bắt buộc)' : 'Chưa khai báo'}
                            </span>
                          )}

                          <div className="flex items-center gap-1.5">
                            <span className="text-xs text-slate-500">Điểm:</span>
                            {matchedAch ? (
                              <span className="text-accent font-mono text-sm font-bold">
                                {item?.activeScore.toFixed(2)}đ
                              </span>
                            ) : (
                              <span className="font-mono text-xs text-slate-400 italic">—</span>
                            )}
                          </div>

                          <button
                            type="button"
                            disabled={!matchedAch}
                            onClick={() =>
                              openEvidenceReviewTab({
                                appId: detail.id,
                                sourceAchievementId: matchedAch.sourceAchievementId,
                                criterionCode: crit.code,
                                studentName: detail.studentName,
                                studentCode: detail.studentCode,
                                cycleName: detail.cycleName,
                              })
                            }
                            title={
                              matchedAch
                                ? 'Mở biểu mẫu đã nộp trong tab mới để thẩm định'
                                : 'Chưa có minh chứng để xem'
                            }
                            className="text-accent hover:border-accent/40 hover:bg-accent/5 inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <ExternalLink className="size-3.5" />
                            <span>Duyệt</span>
                          </button>
                        </div>
                      );
                    })}

                    <p className="px-1 text-[11px] leading-relaxed text-slate-500">
                      Bấm <strong className="text-slate-700">Xem form</strong> để mở biểu mẫu sinh
                      viên đã nộp trong tab mới và chốt
                      <strong className="text-slate-700"> Đạt / Cần bổ sung</strong>. Quay lại tab
                      này, trạng thái từng tiêu chí sẽ tự cập nhật; cuối cùng bấm duyệt ở cuối màn
                      hình để hoàn tất.
                    </p>
                  </div>
                )}

                {/* DECISION BAR: điểm hệ thống + quyết định + lý do + nút lưu chung một nhịp h-10 */}
                <div className="shrink-0 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-2xs">
                  <div className="grid items-end gap-3 sm:grid-cols-2 xl:grid-cols-[auto_minmax(220px,250px)_minmax(0,1fr)_auto]">
                    {/* Total Score Summary (compact) */}
                    <div>
                      <span className="block text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                        Hệ thống chấm
                      </span>
                      <div className="bg-accent-soft mt-1.5 flex h-10 items-center gap-2 rounded-lg border border-blue-200 px-3 whitespace-nowrap">
                        <span className="text-accent font-mono text-lg font-extrabold">
                          {scoringDetails.totalScore.toFixed(2)}đ
                        </span>
                      </div>
                    </div>

                    {!isReadOnly ? (
                      <>
                        <div>
                          <label className="block text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                            Quyết định phê duyệt <span className="text-rose-600">*</span>
                          </label>
                          <select
                            value={appStatus}
                            onChange={(e) => setAppStatus(e.target.value)}
                            className="focus:border-accent mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs font-bold text-slate-900 focus:outline-none"
                          >
                            <option value="">-- Chọn quyết định --</option>
                            <option value="APPROVED">Đạt</option>
                            <option value="NEEDS_SUPPLEMENT">Cần bổ sung</option>
                            <option value="REJECTED">Không đạt</option>
                          </select>
                        </div>

                        <div>
                          <label className="block text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                            Lý do / ghi chú quyết định
                          </label>
                          <input
                            type="text"
                            value={decisionReason}
                            onChange={(e) => setDecisionReason(e.target.value)}
                            placeholder="Nhập lý do phê duyệt hoặc yêu cầu sinh viên bổ sung..."
                            className="focus:border-accent mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:outline-none"
                          />
                        </div>

                        <Button
                          type="button"
                          onClick={handleSaveEvaluation}
                          disabled={
                            updateAppStatusMutation.isPending ||
                            !appStatus ||
                            (appStatus === 'APPROVED' &&
                              (hasUnreviewedMandatory || hasFailedMandatory))
                          }
                          className="bg-accent hover:bg-accent-strong h-10 w-full cursor-pointer text-xs font-semibold text-nowrap text-white shadow-2xs disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
                        >
                          <CheckCircle2 className="mr-1.5 size-4" />
                          {updateAppStatusMutation.isPending
                            ? 'Đang lưu...'
                            : 'Lưu quyết định phê duyệt'}
                        </Button>
                      </>
                    ) : (
                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs sm:col-span-2 xl:col-span-4">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2 font-semibold text-slate-700">
                            <Lock className="size-4 text-slate-500" />
                            <span>Trạng thái phê duyệt:</span>
                          </div>
                          {canApprove && (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => setIsAdjusting(true)}
                              className="text-accent h-7 border-slate-300 bg-white text-xs font-semibold hover:bg-slate-100"
                            >
                              <Edit className="mr-1 size-3" /> Điều chỉnh
                            </Button>
                          )}
                        </div>
                        <div className="mt-2.5">
                          <span
                            className={`inline-block rounded-full px-3 py-1 text-xs font-bold ${
                              statusClassNames[detail?.status] || 'bg-slate-100'
                            }`}
                          >
                            {statusDisplayNames[detail?.status] || detail?.status}
                          </span>
                        </div>

                        {detail?.status === 'APPROVED' &&
                          canApprove &&
                          (
                            (detail?.allowedActions as ApplicationAllowedAction[] | undefined) ??
                            (['CONFIRM_OUTCOME'] as ApplicationAllowedAction[])
                          ).includes('CONFIRM_OUTCOME') && (
                            <div className="mt-2.5">
                              <Button
                                type="button"
                                onClick={() => {
                                  setSelectedAppId(null);
                                  setOutcomeApp(
                                    selectedAppSummary ?? {
                                      id: detail.id,
                                      studentCode: detail.studentCode,
                                      studentName: detail.studentName,
                                    },
                                  );
                                }}
                                className="h-9 cursor-pointer bg-emerald-600 text-xs font-semibold text-white shadow-2xs hover:bg-emerald-700"
                              >
                                <UserPlus className="mr-1.5 size-4" />
                                {confirmActionLabel}
                              </Button>
                            </div>
                          )}

                        {detail?.decisionEffect && (
                          <div className="mt-3 space-y-1.5 rounded-lg border border-emerald-200 bg-emerald-50/70 p-2.5 text-xs text-emerald-900">
                            <div className="flex items-center gap-1.5 font-bold text-emerald-800">
                              <CheckCircle2 className="size-3.5" />
                              <span>Kết quả có hiệu lực ngay:</span>
                            </div>
                            {detail.decisionEffect.classId && (
                              <p className="text-[11px]">
                                <span className="font-semibold">Lớp sinh hoạt:</span>{' '}
                                <span className="font-mono">{detail.decisionEffect.classId}</span>
                              </p>
                            )}
                            {detail.decisionEffect.afterStatus && (
                              <p className="text-[11px]">
                                <span className="font-semibold">Trạng thái học tập:</span>{' '}
                                {detail.decisionEffect.afterStatus}
                              </p>
                            )}
                            {detail.decisionEffect.progressionDecision && (
                              <p className="text-[11px]">
                                <span className="font-semibold">Quyết định:</span>{' '}
                                {detail.decisionEffect.progressionDecision === 'PROMOTED'
                                  ? 'Đủ điều kiện duy trì'
                                  : detail.decisionEffect.progressionDecision === 'COMPLETED'
                                    ? 'Đạt chuẩn hoàn thành'
                                    : 'Buộc thôi học / Dừng tham gia'}
                              </p>
                            )}
                            {detail.decisionEffect.appliedAt && (
                              <p className="text-[10px] text-emerald-700">
                                Áp dụng lúc: {formatDateTime(detail.decisionEffect.appliedAt)}
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* CONFIRM OUTCOME MODAL (xếp lớp / tiếp tục học / hoàn thành theo loại đợt) */}
        <ConfirmationModal
          isOpen={Boolean(outcomeApp)}
          onClose={() => setOutcomeApp(null)}
          onConfirm={() => outcomeApp && confirmMutation.mutate(outcomeApp)}
          isLoading={confirmMutation.isPending}
          title={confirmActionLabel}
          description={`${confirmActionLabel} cho sinh viên ${outcomeApp?.studentName || ''} (MSSV: ${outcomeApp?.studentCode || ''})?`}
          confirmText="Xác nhận"
          cancelText="Hủy"
        />

        {/* BULK CONFIRM OUTCOME MODAL */}
        <ConfirmationModal
          isOpen={isBulkConfirmOpen}
          onClose={() => setIsBulkConfirmOpen(false)}
          onConfirm={() => bulkConfirmMutation.mutate(bulkConfirmTargets)}
          isLoading={bulkConfirmMutation.isPending}
          title={confirmActionLabel}
          description={`Xác nhận ${bulkConfirmTargets.length} hồ sơ Đạt?`}
          confirmText="Xác nhận"
          cancelText="Hủy"
        />

        {/* PAPER APPLICATION CREATION DIALOG */}
        <PaperApplicationDialog
          cycleId={cycleId}
          cycleName={cycle.name}
          isOpen={isPaperDialogOpen}
          initialStudentCode={paperStudentCode}
          onClose={() => {
            setIsPaperDialogOpen(false);
            setPaperStudentCode('');
          }}
        />

        {/* PAPER RECEIPT CONFIRMATION MODAL */}
        <ConfirmationModal
          isOpen={Boolean(confirmApp)}
          onClose={() => setConfirmApp(null)}
          onConfirm={() => confirmPaperMutation.mutate()}
          isLoading={confirmPaperMutation.isPending}
          title="Xác nhận tiếp nhận hồ sơ giấy"
          description={`Xác nhận đã nhận bản cứng đơn đăng ký xét tuyển từ sinh viên ${confirmApp?.studentId}.`}
          confirmText="Xác nhận tiếp nhận"
          cancelText="Hủy"
        >
          <div className="space-y-3 pt-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Tệp scan đơn đăng ký đã ký (tùy chọn)
              </label>
              <div className="mt-1 flex items-center gap-2">
                <input
                  type="file"
                  accept="image/*,application/pdf"
                  onChange={handleConfirmScanUpload}
                  disabled={isUploadingScan}
                  className="block w-full text-xs text-slate-500 file:mr-2 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-slate-700 hover:file:bg-slate-200"
                />
                {isUploadingScan && <UploadCloud className="text-accent size-4 animate-spin" />}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Ghi chú tiếp nhận
              </label>
              <textarea
                value={confirmNote}
                onChange={(e) => setConfirmNote(e.target.value)}
                rows={2}
                placeholder="Ghi chú người nhận, tình trạng đơn..."
                className="focus:border-accent mt-1 w-full rounded-lg border border-slate-200 p-2 text-xs text-slate-900 outline-none"
              />
            </div>
          </div>
        </ConfirmationModal>

        {/* MODAL RIÊNG: XEM ĐƠN XÉT TUYỂN (A4 LETTER) */}
        {viewingLetterApp && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
            <div className="flex max-h-[95vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3">
                <div className="flex items-center gap-2">
                  <FileText className="text-accent size-4" />
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      Đơn xin xét tuyển — {viewingLetterApp.studentName}
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      MSSV: {viewingLetterApp.studentCode}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setViewingLetterApp(null)}
                  className="grid size-7 cursor-pointer place-items-center rounded-lg text-slate-400 hover:bg-slate-200/60 hover:text-slate-700"
                >
                  <X className="size-4" />
                </button>
              </div>

              <div className="flex-1 scrollbar-thin overflow-y-auto bg-slate-100 p-4 sm:p-6">
                <div className="mx-auto max-w-[850px] rounded-xl bg-white p-6 shadow-md sm:p-8">
                  <KstnApplicationLetterPreview
                    achievements={(viewingLetterApp.achievements as any) || []}
                    applicationForm={viewingLetterApp.applicationForm as any}
                    cycle={
                      {
                        ...cycle,
                        criteria: viewingLetterApp.criteria?.length
                          ? viewingLetterApp.criteria
                          : (cycle as any)?.criteria?.length
                            ? (cycle as any).criteria
                            : detail?.criteria || [],
                      } as any
                    }
                    selections={viewingLetterApp.selections || {}}
                    submittedAt={viewingLetterApp.submittedAt}
                    readOnly
                  />
                </div>
              </div>

              <div className="flex items-center justify-end border-t border-slate-200 bg-white px-5 py-2.5">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setViewingLetterApp(null)}
                  className="h-7.5 text-xs font-semibold"
                >
                  Đóng
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* MODAL RIÊNG: XEM KẾ HOẠCH HỌC TẬP (A4 DOCUMENT) */}
        {viewingPlanApp && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
            <div className="flex max-h-[95vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3">
                <div className="flex items-center gap-2">
                  <GraduationCap className="size-4 text-emerald-600" />
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      Bản kế hoạch học tập — {viewingPlanApp.studentName}
                    </h3>
                    <p className="text-[11px] text-slate-500">MSSV: {viewingPlanApp.studentCode}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setViewingPlanApp(null)}
                  className="grid size-7 cursor-pointer place-items-center rounded-lg text-slate-400 hover:bg-slate-200/60 hover:text-slate-700"
                >
                  <X className="size-4" />
                </button>
              </div>

              <div className="flex-1 scrollbar-thin overflow-y-auto bg-slate-100 p-4 sm:p-6">
                <div className="mx-auto max-w-[850px] rounded-xl bg-white p-6 shadow-md sm:p-8">
                  <StudyPlanDocument
                    studyPlan={viewingPlanApp.studyPlan as unknown as StudyPlanData}
                    studentName={viewingPlanApp.studentName}
                    studentCode={viewingPlanApp.studentCode}
                    submittedAt={viewingPlanApp.submittedAt}
                    defaultProgramName={cycle?.name}
                    defaultAcademicYear={cycle?.academicYear}
                  />
                </div>
              </div>

              <div className="flex items-center justify-end border-t border-slate-200 bg-white px-5 py-2.5">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setViewingPlanApp(null)}
                  className="h-7.5 text-xs font-semibold"
                >
                  Đóng
                </Button>
              </div>
            </div>
          </div>
        )}

        <SubmitProposalModal
          isOpen={isSubmitProposalModalOpen}
          onClose={() => setIsSubmitProposalModalOpen(false)}
          onSubmit={(notes) => submitProposalMutation.mutate(notes)}
          isPending={submitProposalMutation.isPending}
          candidateCount={
            proposalDetail?.stats.proposedCount || proposalDetail?.stats.approvedCount || 0
          }
        />
      </div>
    </main>
  );
}
