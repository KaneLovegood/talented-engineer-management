'use client';

import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Award,
  Calculator,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  Edit,
  Eye,
  FileCheck2,
  FileText,
  FileUser,
  LoaderCircle,
  Lock,
  Printer,
  Search,
  Sparkles,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Fragment, useEffect, useMemo, useState } from 'react';

import { BackButton } from '@/components/ui/back-button';
import { Button } from '@/components/ui/button';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import { PageHeader } from '@/components/ui/page-header';
import { TableSkeleton } from '@/components/ui/skeleton';
import {
  type ApplicationReviewDecision,
  getAchievementTypes,
  getAdmissionCycle,
  getReviewerApplicationDetails,
  getReviewerApplicationsPage,
  reviewApplicationAchievement,
  type ReviewerApplicationsPageResult,
  updateReviewerApplicationStatus,
  withdrawApplication,
} from '@/features/achievements/api/achievements.api';
import { KstnApplicationLetterPreview } from '@/features/achievements/components/kstn-application-letter-preview';
import { StudentApplicationStepper } from '@/features/achievements/components/student-application-stepper';
import { StudyPlanDocument } from '@/features/achievements/components/study-plan-document';
import {
  achievementQueryKeys,
  admissionCyclesQueryOptions,
  myAchievementsQueryOptions,
  myApplicationsQueryOptions,
} from '@/features/achievements/hooks/achievements.queries';
import { resolveStudentApplicationTarget } from '@/features/achievements/lib/student-application-target';
import type {
  AchievementType,
  ActiveCycle,
  ActiveCycleCriterion,
  StudentAchievement,
} from '@/features/achievements/types/achievement.types';
import { exportApplicationAndStudyPlanPdf } from '@/features/achievements/utils/export-application-pdf';
import {
  admissionCycleErrorMessage,
  listAdmissionCycles,
} from '@/features/admission-cycles/api/admission-cycles.api';
import { APPLICATION_STATUS_LABELS } from '@/features/applications/components/application-status-badge';
import { apiClient } from '@/features/auth/api/auth.api';
import { DashboardSession } from '@/features/auth/components/dashboard-session';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { getPrograms } from '@/features/programs/api/programs.api';
import { previewEvidenceStatusCopy } from '@/features/scoring/utils/preview-evidence-status';
import { useDebounce } from '@/hooks/use-debounce';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification } from '@/lib/notification';
import { cn, formatDate } from '@/lib/utils';

const statusDisplayNames: Record<string, string> = APPLICATION_STATUS_LABELS;

const statusClassNames: Record<string, string> = {
  PENDING: 'bg-amber-50 text-amber-800 border border-amber-200',
  NEEDS_SUPPLEMENT: 'bg-orange-50 text-orange-800 border border-orange-200',
  APPROVED: 'bg-emerald-50 text-emerald-800 border border-emerald-200',
  REJECTED: 'bg-rose-50 text-rose-800 border border-rose-200',
  DRAFT: 'bg-slate-100 text-slate-700',
  CLASS_ASSIGNED: 'bg-teal-50 text-teal-800 border border-teal-200',
  CONTINUED: 'bg-blue-50 text-blue-800 border border-blue-200',
  COMPLETED: 'bg-indigo-50 text-indigo-800 border border-indigo-200',
};

const standardFieldLabels: Record<string, string> = {
  ACCUMULATED_CREDITS: 'Số tín chỉ tích lũy',
  SCORE_AVG_4: 'Điểm trung bình hệ 4 (GPA)',
  OUTSTANDING_CREDITS: 'Số tín chỉ nợ / chưa đạt',
  SEMESTER_ACADEMIC_PERFORMANCE: 'Xếp loại học lực',
  CERTIFICATECODE: 'Số hiệu / Mã chứng chỉ',
  CERTIFICATE_CODE: 'Số hiệu / Mã chứng chỉ',
  DATE_OF_ISSUE: 'Ngày cấp chứng chỉ',
  EXPIRYDATE: 'Ngày hết hạn',
  EXPIRY_DATE: 'Ngày hết hạn',
  GPA: 'Điểm trung bình tích lũy (GPA)',
  CUMULATIVE_GPA_4: 'Điểm GPA tích lũy hệ 4',
  CREDITS: 'Số tín chỉ',
  TOTAL_CREDITS: 'Tổng số tín chỉ',
  RESEARCH_TOPIC: 'Tên đề tài nghiên cứu',
  AWARD_LEVEL: 'Cấp độ giải thưởng',
  AWARD_RANK: 'Hạng / Giải thưởng',
  JOURNAL_NAME: 'Tên tạp chí / Hội nghị',
  VOLUNTEER_HOURS: 'Số giờ hoạt động tình nguyện',
  TRAINING_HOURS: 'Số giờ bồi dưỡng',
  ORGANIZER: 'Đơn vị tổ chức',
  PROJECT_NAME: 'Tên dự án',
  ROLE: 'Vai trò tham gia',
  CONDUCT_SCORE: 'Điểm rèn luyện',
  SO_TIN_CHI: 'Số tín chỉ',
  SO_TIN_CHI_TICH_LUY: 'Số tín chỉ tích lũy',
  HINH_THUC: 'Hình thức',
  DON_VI_THOI_GIAN: 'Đơn vị thời gian',
  SO_GIO_HOAN_THANH: 'Số giờ hoàn thành',
  SO_GIO: 'Số giờ',
  TEN_KHOA_HOC: 'Tên khóa học',
};

function getFieldLabel(key: string, typeDefinitions?: AchievementType[]): string {
  const upper = key.trim().toUpperCase();
  if (typeDefinitions) {
    for (const t of typeDefinitions) {
      const field = t.attributesSchema?.find((f) => f.key.toUpperCase() === upper);
      if (field?.label) {
        return field.label;
      }
      if (t.schemas) {
        for (const s of t.schemas) {
          const sf = s.fields?.find((f) => f.key.toUpperCase() === upper);
          if (sf?.label) {
            return sf.label;
          }
        }
      }
    }
  }
  if (standardFieldLabels[upper]) {
    return standardFieldLabels[upper];
  }
  const cleanKey = upper.replace(/^NHAP_/, '').replace(/^TEN_CAC_/, '');
  if (standardFieldLabels[cleanKey]) {
    return standardFieldLabels[cleanKey];
  }
  if (upper.includes('KHOA_HOC')) {
    return 'Khóa học chuyên môn';
  }
  if (upper.includes('CONDUCT')) {
    return 'Điểm rèn luyện';
  }
  if (upper.includes('TIN_CHI')) {
    return 'Số tín chỉ';
  }
  return key
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatLevel(lvl?: string): string {
  if (!lvl) {
    return '—';
  }
  return lvl
    .replace(/B1\s*\(\s*Bậc\s*0\s*\)/gi, 'B1 (Bậc 3)')
    .replace(/B2\s*\(\s*Bậc\s*0\s*\)/gi, 'B2 (Bậc 4)')
    .replace(/C1\s*\(\s*Bậc\s*0\s*\)/gi, 'C1 (Bậc 5)')
    .replace(/C2\s*\(\s*Bậc\s*0\s*\)/gi, 'C2 (Bậc 6)')
    .replace(/A2\s*\(\s*Bậc\s*0\s*\)/gi, 'A2 (Bậc 2)')
    .replace(/A1\s*\(\s*Bậc\s*0\s*\)/gi, 'A1 (Bậc 1)');
}

function ApplicationsContent() {
  const queryClient = useQueryClient();
  const { canApprove: canApproveRbac } = useRbac();
  const canApprove = canApproveRbac('PROGRAM_CYCLE') || canApproveRbac('APPLICATION');

  const [programFilter, setProgramFilter] = useState('ALL');
  const [cycleFilter, setCycleFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedAppId, setSelectedAppId] = useState<string | null>(null);

  // Queries for Programs and Cycles
  const { data: programs = [] } = useQuery({
    queryKey: ['programs-list'],
    queryFn: getPrograms,
  });

  const { data: allCycles = [] } = useQuery({
    queryKey: ['admission-cycles-all'],
    queryFn: () => listAdmissionCycles(),
  });

  const { data: achievementTypes = [] } = useQuery({
    queryKey: ['achievement-types'],
    queryFn: getAchievementTypes,
  });

  // Dynamic cycles based on selected program
  const filteredCycles = useMemo(() => {
    if (programFilter === 'ALL') {
      return allCycles;
    }
    return allCycles.filter((c) => c.programId === programFilter);
  }, [allCycles, programFilter]);

  // File Preview Lightbox State
  const [previewFile, setPreviewFile] = useState<{
    fileId: string;
    originalName: string;
    url: string;
  } | null>(null);

  // Collapsed state for criteria cards: { [criterionCode]: boolean }
  const [collapsedCards, setCollapsedCards] = useState<Record<string, boolean>>({});

  const toggleCardCollapse = (code: string) => {
    setCollapsedCards((prev) => ({
      ...prev,
      [code]: !prev[code],
    }));
  };

  // Server-side filter + sort + cursor pagination: mọi bộ lọc (chương trình,
  // đợt, trạng thái), tìm kiếm MSSV/họ tên và sắp xếp đều đẩy xuống database
  // (có index), mỗi lần chỉ tải 1 trang 50 hồ sơ thay vì toàn bộ danh sách.
  const debouncedAppSearch = useDebounce(searchQuery, 300);
  const WORKSPACE_PAGE_SIZE = 50;

  const [appSortColumn, setAppSortColumn] = useState<string | null>(null);
  const [appSortDirection, setAppSortDirection] = useState<'asc' | 'desc'>('asc');

  const handleAppSort = (columnKey: string) => {
    if (appSortColumn === columnKey) {
      setAppSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setAppSortColumn(columnKey);
      setAppSortDirection(columnKey === 'totalScore' ? 'desc' : 'asc');
    }
  };

  const renderAppSortIcon = (columnKey: string) => {
    if (appSortColumn !== columnKey) {
      return (
        <ArrowUpDown className="ml-1 inline size-3 text-slate-400 group-hover:text-slate-600" />
      );
    }
    return appSortDirection === 'asc' ? (
      <ArrowUp className="text-accent ml-1 inline size-3 font-bold" />
    ) : (
      <ArrowDown className="text-accent ml-1 inline size-3 font-bold" />
    );
  };

  // Chỉ 3 cột sort được ở server (có index + keyset cursor): sinh viên (tên),
  // điểm tổng kết, trạng thái. Cột chương trình/đợt đã có dropdown lọc riêng
  // nên header của chúng không sort để tránh sort sai trên tập phân trang.
  const serverAppSortBy =
    appSortColumn === 'student'
      ? 'name'
      : appSortColumn === 'totalScore'
        ? 'totalScore'
        : appSortColumn === 'status'
          ? 'status'
          : undefined;
  const workspaceListFilter = {
    cycle: cycleFilter,
    program: programFilter,
    status: statusFilter,
    q: debouncedAppSearch.trim(),
    sortBy: serverAppSortBy ?? null,
    order: appSortDirection,
  };
  const workspaceAppsQuery = useInfiniteQuery({
    queryKey: ['reviewer', 'applications', 'workspace', workspaceListFilter],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }: { pageParam: string | undefined }) =>
      getReviewerApplicationsPage({
        cursor: pageParam,
        cycleId: cycleFilter === 'ALL' ? undefined : cycleFilter,
        status: statusFilter === 'ALL' ? undefined : statusFilter,
        programId: programFilter === 'ALL' ? undefined : programFilter,
        q: debouncedAppSearch.trim() || undefined,
        sortBy: serverAppSortBy,
        order: serverAppSortBy ? appSortDirection : undefined,
        limit: WORKSPACE_PAGE_SIZE,
      }),
    getNextPageParam: (lastPage: ReviewerApplicationsPageResult) =>
      lastPage.nextCursor ?? undefined,
  });

  // Danh sách hiển thị = các trang server đã tải nối lại (server giữ thứ tự
  // toàn cục bằng keyset, client không filter()/sort() lại full dataset).
  // Tìm kiếm theo tên chương trình/đợt/khoa giờ thực hiện bằng dropdown lọc
  // chương trình + đợt; ô tìm kiếm phục vụ MSSV/họ tên (server-side).
  const filteredApps = useMemo(
    () => workspaceAppsQuery.data?.pages.flatMap((page) => page.items ?? []) ?? [],
    [workspaceAppsQuery.data],
  );
  const isPending = workspaceAppsQuery.isPending;
  const workspaceTotal = workspaceAppsQuery.data?.pages[0]?.total ?? filteredApps.length;
  const workspaceHasNextPage = workspaceAppsQuery.hasNextPage ?? false;
  const workspaceRemaining = Math.max(workspaceTotal - filteredApps.length, 0);

  // Load detail of selected application
  const { data: detail = null, isPending: isPendingDetail } = useQuery({
    queryKey: ['reviewer', 'application-detail', selectedAppId],
    queryFn: () => getReviewerApplicationDetails(selectedAppId!),
    enabled: Boolean(selectedAppId),
  });

  // Tab switcher for reviewer workspace
  const [reviewerWorkspaceTab, setReviewerWorkspaceTab] = useState<'CRITERIA' | 'DOCUMENTS'>(
    'CRITERIA',
  );
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  // Load admission cycle detail for template/criteria config if cycle id exists
  const { data: detailCycle } = useQuery({
    queryKey: ['admission-cycle-detail', detail?.evaluationCycleId],
    queryFn: () => getAdmissionCycle(detail!.evaluationCycleId),
    enabled: Boolean(detail?.evaluationCycleId),
  });

  const cycleForReviewerPreview: ActiveCycle = useMemo(() => {
    if (detailCycle) {
      return {
        ...detailCycle,
        id: detail?.evaluationCycleId || detailCycle.id,
        name: detail?.cycleName || detailCycle.name,
        programName: detail?.programName || detailCycle.programName || '',
        academicYear: detail?.studyPlan?.academicYear || detailCycle.academicYear || '',
        criteria: (detail?.criteria as ActiveCycleCriterion[]) || detailCycle.criteria || [],
      };
    }
    return {
      id: detail?.evaluationCycleId || '',
      name: detail?.cycleName || '',
      type: 'ADMISSION',
      programId: detail?.programId || '',
      programName: detail?.programName || '',
      programCode: '',
      facultyName: '',
      academicYear: detail?.studyPlan?.academicYear || '',
      roundNumber: 1,
      allowPaperSubmission: false,
      applicationStartAt: '',
      applicationEndAt: '',
      isExpired: false,
      scoringRuleSet: {
        id: '',
        code: '',
        versionCode: '',
        title: '',
      },
      criteria: (detail?.criteria as ActiveCycleCriterion[]) || [],
      applicationFormTemplate: null,
    };
  }, [detail, detailCycle]);

  const mappedAchievementsForReviewer: StudentAchievement[] = useMemo(() => {
    if (!detail?.achievements) {
      return [];
    }
    return detail.achievements.map((ach: any) => {
      const snap = ach.snapshot || {};
      return {
        id: ach.id,
        sourceAchievementId: ach.sourceAchievementId,
        title: snap.title || ach.achievementTypeName || 'Thành tích',
        category: snap.category,
        achievementTypeId: snap.achievementTypeId,
        achievementTypeName: ach.achievementTypeName,
        numericValue: snap.numericValue,
        textValue: snap.textValue,
        level: snap.level,
        attributes: snap.attributes || {},
        status: ach.reviewStatus,
        reviewerComment: ach.reviewerComment,
        evidenceFiles: snap.evidenceFiles || snap.files || [],
        ...snap,
      };
    });
  }, [detail?.achievements]);

  const selectionsForReviewer: Record<string, string[]> = useMemo(() => {
    if (!detail?.achievements) {
      return {};
    }
    const map: Record<string, string[]> = {};
    for (const ach of detail.achievements) {
      if (ach.criterionCode) {
        if (!map[ach.criterionCode]) {
          map[ach.criterionCode] = [];
        }
        map[ach.criterionCode].push(ach.id);
      }
    }
    return map;
  }, [detail?.achievements]);

  const handleExportReviewerPdf = async () => {
    try {
      setIsExportingPdf(true);
      const letterEl =
        document.getElementById('kstn-application-letter') ||
        document.getElementById('kstn-export-reviewer-letter');
      const planEl =
        document.getElementById('kstn-study-plan-document') ||
        document.getElementById('kstn-export-reviewer-plan');
      const res = await exportApplicationAndStudyPlanPdf(
        [letterEl, planEl],
        `Ho_so_KSTN_${detail?.studentCode || 'SV'}.pdf`,
      );
      res.download();
      notification.success('Đã xuất và tải xuống tệp PDF hồ sơ xét tuyển!');
    } catch (err: any) {
      notification.error(err.message || 'Không thể xuất tệp PDF.');
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handlePreviewSavedPdf = async (fileId: string, originalName: string) => {
    try {
      const response = await apiClient.get<Blob>(`/achievement-evidence/${fileId}/download`, {
        responseType: 'blob',
      });
      const url = URL.createObjectURL(response.data);
      setPreviewFile({
        fileId,
        originalName,
        url,
      });
    } catch {
      notification.error('Không thể tải tệp PDF đã lưu. Vui lòng thử lại.');
    }
  };

  // Check if this application is already evaluated / completed
  const isEvaluated = detail?.status === 'APPROVED' || detail?.status === 'REJECTED';
  const [isAdjusting, setIsAdjusting] = useState(false);
  const isCycleLocked = detail?.cycleStatus ? detail.cycleStatus !== 'IN_PROGRESS' : false;
  const isReadOnly = isCycleLocked || (isEvaluated && !isAdjusting) || !canApprove;

  useEffect(() => {
    setIsAdjusting(false);
    setReviewerWorkspaceTab('CRITERIA');
  }, [selectedAppId]);

  // Local state for Evaluation Form
  const [localComments, setLocalComments] = useState<Record<string, string>>({});
  const [localReviewStatuses, setLocalReviewStatuses] = useState<Record<string, string>>({});
  const [appStatus, setAppStatus] = useState('PENDING');

  // Scoring states per criterion: { [criterionCode]: boolean } for auto-scoring toggle
  const [autoScoring, setAutoScoring] = useState<Record<string, boolean>>({});
  // Manual score input values per criterion: { [criterionCode]: number }
  const [manualScores, setManualScores] = useState<Record<string, number>>({});

  // Dynamic evaluation analysis based on mandatory criteria and achievements
  const evaluationAnalysis = useMemo(() => {
    if (!detail?.criteria) {
      return {
        mandatoryCriteria: [],
        hasMandatory: false,
        rejectedMandatory: [],
        supplementMandatory: [],
        pendingMandatory: [],
        approvedMandatory: [],
        canBeApproved: false,
        derivedStatus: 'PENDING',
        statusReason: '',
      };
    }

    const mandatoryCriteria = detail.criteria.filter((c: any) => c.isMandatory);
    const hasMandatory = mandatoryCriteria.length > 0;

    const rejectedMandatory: any[] = [];
    const supplementMandatory: any[] = [];
    const pendingMandatory: any[] = [];
    const approvedMandatory: any[] = [];

    mandatoryCriteria.forEach((crit: any) => {
      const matchedAch = detail.achievements?.find((a: any) => a.criterionCode === crit.code);
      if (!matchedAch) {
        pendingMandatory.push({ criterion: crit, reason: 'Chưa khai báo minh chứng' });
        return;
      }
      const status =
        localReviewStatuses[matchedAch.sourceAchievementId] ?? matchedAch.reviewStatus ?? 'PENDING';
      if (status === 'REJECTED') {
        rejectedMandatory.push({ criterion: crit, achievement: matchedAch });
      } else if (status === 'NEEDS_SUPPLEMENT') {
        supplementMandatory.push({ criterion: crit, achievement: matchedAch });
      } else if (status === 'APPROVED') {
        approvedMandatory.push({ criterion: crit, achievement: matchedAch });
      } else {
        pendingMandatory.push({
          criterion: crit,
          achievement: matchedAch,
          reason: 'Chưa thẩm định',
        });
      }
    });

    let derivedStatus: string;
    let statusReason: string;
    let canBeApproved: boolean;

    if (hasMandatory) {
      if (rejectedMandatory.length > 0) {
        derivedStatus = 'REJECTED';
        statusReason = `Tiêu chí bắt buộc "${rejectedMandatory.map((m) => m.criterion.name).join(', ')}" không đạt. Hồ sơ mặc định Không đạt.`;
        canBeApproved = false;
      } else if (supplementMandatory.length > 0) {
        derivedStatus = 'NEEDS_SUPPLEMENT';
        statusReason = `Tiêu chí bắt buộc "${supplementMandatory.map((m) => m.criterion.name).join(', ')}" cần bổ sung minh chứng. Hồ sơ bắt buộc phải bổ sung.`;
        canBeApproved = false;
      } else if (pendingMandatory.length > 0) {
        derivedStatus = 'PENDING';
        statusReason = `Còn ${pendingMandatory.length} tiêu chí bắt buộc chưa được thẩm định đạt (${pendingMandatory.map((m) => m.criterion.name).join(', ')}). Chưa thể phê duyệt hồ sơ.`;
        canBeApproved = false;
      } else {
        derivedStatus = 'APPROVED';
        statusReason =
          'Tất cả các tiêu chí bắt buộc đã được thẩm định đạt. Đủ điều kiện duyệt đạt hồ sơ.';
        canBeApproved = true;
      }
    } else {
      const allAchievements = detail.achievements || [];
      const hasAnyRejected = allAchievements.some((ach: any) => {
        const st = localReviewStatuses[ach.sourceAchievementId] ?? ach.reviewStatus;
        return st === 'REJECTED';
      });
      const hasAnySupplement = allAchievements.some((ach: any) => {
        const st = localReviewStatuses[ach.sourceAchievementId] ?? ach.reviewStatus;
        return st === 'NEEDS_SUPPLEMENT';
      });
      const hasAnyPending = allAchievements.some((ach: any) => {
        const st = localReviewStatuses[ach.sourceAchievementId] ?? ach.reviewStatus ?? 'PENDING';
        return st === 'PENDING';
      });

      if (hasAnyRejected) {
        derivedStatus = 'REJECTED';
        statusReason = 'Có minh chứng bị đánh giá không đạt.';
        canBeApproved = true;
      } else if (hasAnySupplement) {
        derivedStatus = 'NEEDS_SUPPLEMENT';
        statusReason = 'Có minh chứng yêu cầu bổ sung.';
        canBeApproved = false;
      } else if (hasAnyPending) {
        derivedStatus = 'PENDING';
        statusReason = 'Còn minh chứng chưa hoàn tất thẩm định.';
        canBeApproved = false;
      } else {
        derivedStatus = 'APPROVED';
        statusReason = 'Tất cả minh chứng đã hoàn tất thẩm định đạt.';
        canBeApproved = true;
      }
    }

    return {
      mandatoryCriteria,
      hasMandatory,
      rejectedMandatory,
      supplementMandatory,
      pendingMandatory,
      approvedMandatory,
      canBeApproved,
      derivedStatus,
      statusReason,
    };
  }, [detail, localReviewStatuses]);

  // Dynamically sync appStatus when evaluation changes during review/adjustment
  useEffect(() => {
    if (!isReadOnly && evaluationAnalysis.derivedStatus) {
      setAppStatus(evaluationAnalysis.derivedStatus);
    }
  }, [evaluationAnalysis.derivedStatus, isReadOnly]);

  // Mutations
  const reviewAchievementMutation = useMutation({
    mutationFn: ({
      appId,
      achId,
      status,
      comment,
    }: {
      appId: string;
      achId: string;
      status: string;
      comment?: string;
    }) => reviewApplicationAchievement(appId, achId, status, comment),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['reviewer', 'application-detail', selectedAppId],
      });
      notification.success('Đã cập nhật trạng thái thẩm định minh chứng.');
    },
    onError: (err) => {
      notification.error(admissionCycleErrorMessage(err));
    },
  });

  const updateAppStatusMutation = useMutation({
    mutationFn: ({
      appId,
      status,
      score,
      scoreBreakdown,
    }: {
      appId: string;
      status: string;
      score?: number;
      scoreBreakdown?: any[];
    }) =>
      updateReviewerApplicationStatus(
        appId,
        status as ApplicationReviewDecision,
        score,
        scoreBreakdown,
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['reviewer', 'application-detail', selectedAppId],
      });
      void queryClient.invalidateQueries({ queryKey: ['reviewer', 'applications'] });
      notification.success('Đã lưu kết quả đánh giá và chấm điểm thành công!');
      // Auto exit after scoring as requested
      setSelectedAppId(null);
    },
    onError: (err) => {
      notification.error(admissionCycleErrorMessage(err));
    },
  });

  // Sync state when detail loads
  useEffect(() => {
    if (detail) {
      setAppStatus(detail.status || 'PENDING');

      const comments: Record<string, string> = {};
      const statuses: Record<string, string> = {};
      detail.achievements?.forEach((ach: any) => {
        comments[ach.sourceAchievementId] = ach.reviewerComment ?? '';
        statuses[ach.sourceAchievementId] = ach.reviewStatus ?? 'PENDING';
      });
      setLocalComments(comments);
      setLocalReviewStatuses(statuses);

      // Initialize auto scoring states and manual scores from existing breakdown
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

      // Auto-collapse criteria that have no matched achievement by default to save space
      const initialCollapsed: Record<string, boolean> = {};
      detail.criteria?.forEach((crit: any) => {
        const hasAch = detail.achievements?.some((a: any) => a.criterionCode === crit.code);
        if (!hasAch) {
          initialCollapsed[crit.code] = true;
        }
      });
      setCollapsedCards(initialCollapsed);

      setAutoScoring(autoMap);
      setManualScores(scoreMap);
    }
  }, [detail]);

  // Dynamic scores per criterion consumed directly from backend computedBreakdown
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
      const isAuto = autoScoring[crit.code] !== false; // Default true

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
        criterion: crit,
        matchedAch,
        autoScore: Math.round(autoScore * 100) / 100,
        activeScore: Math.round(activeScore * 100) / 100,
        isAuto,
        isDisqualified,
        evidenceReviewStatus: computedRow?.evidenceReviewStatus ?? null,
        details: computedRow?.details ?? {
          explanation: computedRow?.evaluationExplanation,
        },
      };
    });

    const finalTotal = Math.round(totalScoreSum * 100) / 100;
    return { items, totalScore: finalTotal };
  }, [detail, autoScoring, manualScores]);

  const handleSaveEvaluation = () => {
    if (!detail || isReadOnly) {
      return;
    }

    if (appStatus === 'APPROVED' && !evaluationAnalysis.canBeApproved) {
      notification.error(
        evaluationAnalysis.statusReason ||
          'Không thể duyệt đạt hồ sơ do chưa thẩm định đạt tất cả các tiêu chí bắt buộc.',
      );
      return;
    }

    if (appStatus === 'APPROVED' && evaluationAnalysis.rejectedMandatory.length > 0) {
      notification.error('Không thể duyệt đạt hồ sơ: Có tiêu chí bắt buộc không đạt.');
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
      status: appStatus,
      score: scoringDetails.totalScore,
      scoreBreakdown,
    });
  };

  return (
    <main className="bg-bg text-fg min-h-dvh pb-24 transition-[padding-left] duration-200 lg:pb-8 lg:pl-(--sidebar-width)">
      <div className="mx-auto max-w-[1440px] px-4 pt-20 sm:px-6 lg:px-8">
        <section aria-labelledby="applications-title" className="space-y-5">
          <PageHeader
            icon={FileUser}
            title={<span id="applications-title">Danh sách hồ sơ ứng tuyển</span>}
            subtitle="Thẩm định, đối soát và đánh giá hồ sơ sinh viên đăng ký chương trình KSTN"
          />

          {/* Filter Bar */}
          <section
            aria-label="Bộ lọc hồ sơ"
            className="border-line-strong/40 grid items-end gap-3.5 rounded-2xl border bg-white p-5 shadow-[0_4px_20px_rgba(0,0,0,0.05)] sm:grid-cols-2 lg:grid-cols-4"
          >
            {/* Filter: Program & Faculty */}
            <label className="block min-w-0">
              <span className="text-fg-muted mb-1.5 block text-[11px] font-semibold tracking-[0.04em] uppercase">
                CHƯƠNG TRÌNH KSTN & KHOA
              </span>
              <select
                value={programFilter}
                onChange={(e) => {
                  setProgramFilter(e.target.value);
                  setCycleFilter('ALL');
                }}
                className="border-line-strong/60 bg-bg focus:border-accent h-10 w-full rounded-xl border px-3 text-xs font-semibold text-slate-800 transition outline-none focus:bg-white"
              >
                <option value="ALL">Tất cả chương trình KSTN</option>
                {programs.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} {p.facultyName ? `— (${p.facultyName})` : ''}
                  </option>
                ))}
              </select>
            </label>

            {/* Filter: Admission Cycle */}
            <label className="block min-w-0">
              <span className="text-fg-muted mb-1.5 block text-[11px] font-semibold tracking-[0.04em] uppercase">
                ĐỢT XÉT TUYỂN
              </span>
              <select
                value={cycleFilter}
                onChange={(e) => setCycleFilter(e.target.value)}
                className="border-line-strong/60 bg-bg focus:border-accent h-10 w-full rounded-xl border px-3 text-xs font-semibold text-slate-800 transition outline-none focus:bg-white"
              >
                <option value="ALL">Tất cả đợt xét tuyển</option>
                {filteredCycles.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} {c.academicYear ? `(${c.academicYear})` : ''}
                  </option>
                ))}
              </select>
            </label>

            {/* Filter: Application Status */}
            <label className="block min-w-0">
              <span className="text-fg-muted mb-1.5 block text-[11px] font-semibold tracking-[0.04em] uppercase">
                TRẠNG THÁI HỒ SƠ
              </span>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="border-line-strong/60 bg-bg focus:border-accent h-10 w-full rounded-xl border px-3 text-xs font-semibold text-slate-800 transition outline-none focus:bg-white"
              >
                <option value="ALL">Tất cả trạng thái</option>
                <option value="DRAFT">Chưa nộp</option>
                <option value="PENDING">Chờ duyệt</option>
                <option value="NEEDS_SUPPLEMENT">Cần bổ sung</option>
                <option value="APPROVED">Đạt</option>
                <option value="REJECTED">Không đạt</option>
                <option value="CLASS_ASSIGNED">Đã xếp lớp</option>
                <option value="CONTINUED">Tiếp tục học</option>
                <option value="COMPLETED">Hoàn thành</option>
              </select>
            </label>

            {/* Filter: Search Input */}
            <div className="block min-w-0">
              <span className="text-fg-muted mb-1.5 block text-[11px] font-semibold tracking-[0.04em] uppercase">
                TÌM KIẾM SINH VIÊN
              </span>
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm MSSV, Họ tên..."
                  className="border-line-strong/60 bg-bg focus:border-accent h-10 w-full rounded-xl border pr-3 pl-9 text-xs transition outline-none focus:bg-white"
                />
              </div>
            </div>
          </section>

          {/* Data Table */}
          <section
            aria-label="Bảng hồ sơ"
            className="border-line-strong/40 overflow-hidden rounded-2xl border bg-white shadow-[0_4px_20px_rgba(0,0,0,0.05)]"
          >
            {isPending ? (
              <TableSkeleton label="Đang tải danh sách hồ sơ" rows={5} />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[900px] border-collapse text-left">
                  <thead className="bg-bg text-fg-muted border-b border-slate-200 text-[11px] font-bold tracking-[0.05em] uppercase">
                    <tr>
                      <th className="w-12 px-4 py-3.5 text-center">STT</th>
                      <th
                        onClick={() => handleAppSort('student')}
                        className="group w-44 cursor-pointer px-4 py-3.5 transition-colors select-none hover:bg-slate-100 hover:text-slate-900"
                      >
                        Sinh viên {renderAppSortIcon('student')}
                      </th>
                      <th className="min-w-[200px] px-4 py-3.5">Chương trình KSTN & Khoa</th>
                      <th className="w-48 px-4 py-3.5">Đợt xét tuyển</th>
                      <th
                        onClick={() => handleAppSort('totalScore')}
                        className="group w-28 cursor-pointer px-4 py-3.5 text-center transition-colors select-none hover:bg-slate-100 hover:text-slate-900"
                      >
                        Điểm tổng kết {renderAppSortIcon('totalScore')}
                      </th>
                      <th
                        onClick={() => handleAppSort('status')}
                        className="group w-36 cursor-pointer px-4 py-3.5 text-center transition-colors select-none hover:bg-slate-100 hover:text-slate-900"
                      >
                        Trạng thái {renderAppSortIcon('status')}
                      </th>
                      <th className="w-40 px-4 py-3.5 text-center">Hành động</th>
                    </tr>
                  </thead>
                  <tbody className="divide-line-strong/20 divide-y text-xs">
                    {filteredApps.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-4 py-12 text-center text-slate-400">
                          Không có hồ sơ nào phù hợp với bộ lọc hiện tại.
                        </td>
                      </tr>
                    ) : (
                      filteredApps.map((app: any, idx: number) => {
                        const appEvaluated = app.status === 'APPROVED' || app.status === 'REJECTED';
                        const isScored =
                          (app.status === 'APPROVED' ||
                            app.status === 'CLASS_ASSIGNED' ||
                            app.status === 'CONTINUED' ||
                            app.status === 'COMPLETED') &&
                          app.totalScore !== undefined &&
                          app.totalScore !== null;

                        return (
                          <tr key={app.id} className="bg-surface">
                            <td className="px-4 py-3.5 text-center text-slate-500">{idx + 1}</td>
                            <td className="px-4 py-3.5">
                              <div className="text-accent text-sm font-semibold">
                                {app.studentName}
                              </div>
                              <span className="font-mono text-[11px] font-bold text-slate-500">
                                MSSV: {app.studentCode || 'N/A'}
                              </span>
                            </td>
                            <td className="px-4 py-3.5">
                              <div className="font-bold text-slate-900">
                                {app.programName || 'Chương trình KSTN'}
                              </div>
                              <span className="text-[11px] text-slate-500">
                                {app.facultyName || 'Khoa đào tạo'}
                              </span>
                            </td>
                            <td className="px-4 py-3.5">
                              <div className="font-medium text-slate-800">
                                {app.cycleName || 'Đợt xét tuyển'}
                              </div>
                              {app.academicYear && (
                                <span className="mt-0.5 inline-block rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                                  Năm học: {app.academicYear}
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3.5 text-center">
                              {isScored ? (
                                <span className="border-accent-line bg-accent-soft text-accent inline-block rounded-lg border px-2.5 py-1 font-mono text-xs font-bold">
                                  {Number(app.totalScore).toFixed(2)}
                                </span>
                              ) : (
                                <span className="font-mono text-slate-400">--</span>
                              )}
                            </td>
                            <td className="px-4 py-3.5 text-center">
                              <span
                                className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                  statusClassNames[app.status] || 'bg-slate-100'
                                }`}
                              >
                                {statusDisplayNames[app.status] || app.status}
                              </span>
                            </td>
                            <td className="px-4 py-3.5 text-center">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setSelectedAppId(app.id)}
                                className={`h-8 px-3 text-xs font-semibold shadow-2xs ${
                                  appEvaluated
                                    ? 'border-slate-300 text-slate-700 hover:bg-slate-100'
                                    : 'border-accent/30 text-accent hover:bg-accent hover:text-white'
                                }`}
                              >
                                {appEvaluated ? (
                                  <>
                                    <Eye className="mr-1.5 size-3.5" /> Xem hồ sơ
                                  </>
                                ) : (
                                  <>
                                    <Eye className="mr-1.5 size-3.5" /> Duyệt hồ sơ
                                  </>
                                )}
                              </Button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            )}
            {/* Cursor pagination: tổng số do server đếm (đã áp dụng bộ lọc) */}
            {!isPending && filteredApps.length > 0 && (
              <div className="flex flex-col gap-2 border-t border-slate-100 bg-slate-50/50 px-4 py-3 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
                <span>
                  Hiển thị{' '}
                  <span className="font-semibold text-slate-900">{filteredApps.length}</span> /{' '}
                  <span className="font-semibold text-slate-900">{workspaceTotal}</span> hồ sơ
                </span>
                {workspaceHasNextPage && (
                  <button
                    type="button"
                    onClick={() => void workspaceAppsQuery.fetchNextPage()}
                    disabled={workspaceAppsQuery.isFetchingNextPage}
                    className="text-accent hover:bg-accent/5 inline-flex h-8 cursor-pointer items-center gap-1.5 self-end rounded-lg border border-slate-200 bg-white px-3 font-semibold whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-50 sm:self-auto"
                  >
                    {workspaceAppsQuery.isFetchingNextPage
                      ? 'Đang tải...'
                      : `Hiển thị thêm (${workspaceRemaining} hồ sơ)`}
                  </button>
                )}
              </div>
            )}
          </section>
        </section>
      </div>

      {/* FULL-SCREEN EVALUATION & SCORING WORKSPACE */}
      {selectedAppId && (
        <div className="animate-in fade-in bg-bg fixed inset-0 z-50 flex flex-col text-slate-900 duration-150 select-none">
          {/* Top Header */}
          <header className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-6 shadow-xs">
            <div className="flex min-w-0 items-center gap-4">
              <BackButton onClick={() => setSelectedAppId(null)} title="Quay lại danh sách" />
              <div className="h-6 w-px bg-slate-200" />
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded px-2 py-0.5 text-[10px] font-bold tracking-wider uppercase ${
                      isAdjusting
                        ? 'bg-amber-100 text-amber-800'
                        : isEvaluated
                          ? 'bg-slate-100 text-slate-700'
                          : 'bg-accent-soft text-accent'
                    }`}
                  >
                    {isAdjusting
                      ? 'ĐANG ĐIỀU CHỈNH ĐÁNH GIÁ'
                      : isEvaluated
                        ? 'HỒ SƠ ĐÃ DUYỆT (CHỈ XEM)'
                        : 'DUYỆT HỒ SƠ'}
                  </span>
                  <span className="truncate text-xs font-bold text-slate-800">
                    {detail?.studentName} · MSSV: {detail?.studentCode}
                  </span>
                </div>
              </div>
            </div>

            {/* Header Right Action Area */}
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-100 px-3 py-1.5">
                <span className="text-xs font-medium text-slate-600">Điểm tổng kết:</span>
                <span className="text-accent font-mono text-sm font-bold">
                  {scoringDetails.totalScore.toFixed(2)}
                </span>
              </div>

              {!isReadOnly ? (
                <div className="flex items-center gap-2">
                  {isAdjusting && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setIsAdjusting(false)}
                      className="h-10 border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Hủy điều chỉnh
                    </Button>
                  )}
                  <Button
                    onClick={handleSaveEvaluation}
                    disabled={updateAppStatusMutation.isPending}
                    className="bg-accent hover:bg-accent-strong h-10 px-5 text-xs font-semibold text-white shadow-sm"
                  >
                    <CheckCircle2 className="mr-1.5 size-4" />
                    {updateAppStatusMutation.isPending ? 'Đang lưu...' : 'Lưu đánh giá & Điểm'}
                  </Button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-600">
                    <Lock className="size-3.5" /> Đã hoàn tất phê duyệt
                  </div>
                  {canApprove && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setIsAdjusting(true)}
                      className="border-accent/30 text-accent hover:bg-accent-soft h-10 bg-white px-3 text-xs font-bold"
                    >
                      <Edit className="mr-1.5 size-3.5" /> Điều chỉnh đánh giá
                    </Button>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={() => setSelectedAppId(null)}
                className="ml-2 grid size-9 place-items-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
                title="Đóng giao diện"
              >
                <X className="size-5" />
              </button>
            </div>
          </header>

          {/* Workspace Body */}
          {isPendingDetail ? (
            <div className="flex flex-1 items-center justify-center">
              <div className="flex flex-col items-center gap-3">
                <Clock className="text-accent size-10 animate-spin" />
                <span className="text-sm font-semibold text-slate-600">
                  Đang tải hồ sơ và minh chứng sinh viên...
                </span>
              </div>
            </div>
          ) : (
            <div className="grid flex-1 grid-cols-1 overflow-hidden xl:grid-cols-[minmax(0,1fr)_380px]">
              {/* LEFT COLUMN: Criteria and Achievements OR Application & Study Plan */}
              <div className="flex scrollbar-thin flex-col overflow-y-auto">
                <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-6 pt-3 shadow-xs">
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setReviewerWorkspaceTab('CRITERIA')}
                      className={cn(
                        'flex items-center gap-2 border-b-2 px-3 pb-3 text-sm font-bold transition-all',
                        reviewerWorkspaceTab === 'CRITERIA'
                          ? 'border-accent text-accent'
                          : 'border-transparent text-slate-500 hover:text-slate-800',
                      )}
                    >
                      <FileCheck2 className="size-4" />
                      Tiêu chí & Minh chứng ({scoringDetails.items.length || 0})
                    </button>
                    <button
                      type="button"
                      onClick={() => setReviewerWorkspaceTab('DOCUMENTS')}
                      className={cn(
                        'flex items-center gap-2 border-b-2 px-3 pb-3 text-sm font-bold transition-all',
                        reviewerWorkspaceTab === 'DOCUMENTS'
                          ? 'border-accent text-accent'
                          : 'border-transparent text-slate-500 hover:text-slate-800',
                      )}
                    >
                      <FileText className="size-4" />
                      Đơn xét tuyển & Kế hoạch học tập
                      {detail?.studyPlan && (
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                          {detail.studyPlan.items?.length || 0} mục
                        </span>
                      )}
                      {detail?.applicationPdfFileId && (
                        <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-bold text-blue-800">
                          PDF đã lưu
                        </span>
                      )}
                    </button>
                  </div>

                  {reviewerWorkspaceTab === 'DOCUMENTS' && (
                    <div className="flex items-center gap-2 pb-2.5">
                      {detail?.applicationPdfFileId && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            void handlePreviewSavedPdf(
                              detail.applicationPdfFileId,
                              `Don_va_Lo_trinh_${detail.studentCode || 'KSTN'}.pdf`,
                            )
                          }
                          className="h-8 gap-1.5 border-blue-200 bg-blue-50 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                        >
                          <Eye className="size-3.5" /> Xem PDF đã lưu
                        </Button>
                      )}
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isExportingPdf}
                        onClick={() => void handleExportReviewerPdf()}
                        className="h-8 gap-1.5 border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        {isExportingPdf ? (
                          <LoaderCircle className="text-accent size-3.5 animate-spin" />
                        ) : (
                          <Download className="size-3.5" />
                        )}
                        Tải PDF
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => window.print()}
                        className="h-8 gap-1.5 border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Printer className="size-3.5" /> In
                      </Button>
                    </div>
                  )}
                </div>

                {reviewerWorkspaceTab === 'CRITERIA' ? (
                  <div className="space-y-6 p-6">
                    <div className="flex items-center justify-between border-b pb-3">
                      <div>
                        <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
                          <FileCheck2 className="text-accent size-5" />
                          Hệ thống tiêu chí & Minh chứng xét tuyển (
                          {scoringDetails.items.length || 0})
                        </h2>
                        <p className="mt-0.5 text-xs text-slate-500">
                          Xem chi tiết từng trường thông tin của thành tích, mở rộng/thu nhỏ và thẩm
                          định tiêu chí.
                        </p>
                      </div>
                    </div>

                    {scoringDetails.items.length === 0 ? (
                      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-slate-400">
                        <FileText className="mx-auto mb-2 size-10 text-slate-300" />
                        <p className="text-sm font-medium">
                          Không tìm thấy tiêu chí nào trong đợt xét tuyển này.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        {scoringDetails.items.map(
                          ({
                            criterion,
                            matchedAch,
                            autoScore,
                            activeScore,
                            isAuto,
                            evidenceReviewStatus,
                            details,
                          }: any) => {
                            const snap = matchedAch?.snapshot || {};
                            const currentStatus =
                              localReviewStatuses[matchedAch?.sourceAchievementId] ||
                              matchedAch?.reviewStatus ||
                              'PENDING';
                            const isSupplementRequested = currentStatus === 'NEEDS_SUPPLEMENT';
                            const isCollapsed = Boolean(collapsedCards[criterion.code]);

                            return (
                              <article
                                key={criterion.code}
                                className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs transition-all duration-200 hover:shadow-md"
                              >
                                {/* Card Header (Clickable for Expand / Collapse) */}
                                <div
                                  onClick={() => toggleCardCollapse(criterion.code)}
                                  className="bg-bg flex cursor-pointer flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5 transition-colors hover:bg-slate-100/80"
                                >
                                  <div className="flex min-w-0 items-center gap-2.5">
                                    <span className="bg-accent rounded-md px-2.5 py-1 font-mono text-xs font-bold text-white uppercase">
                                      Tiêu chí: {criterion.name}
                                    </span>
                                    {criterion.isMandatory && (
                                      <span className="rounded bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700 uppercase">
                                        Bắt buộc
                                      </span>
                                    )}
                                  </div>

                                  <div className="flex items-center gap-3">
                                    <span className="text-xs font-semibold text-slate-500">
                                      Điểm:{' '}
                                      {matchedAch || isAuto === false ? (
                                        <>
                                          <strong className="text-accent font-mono">
                                            {activeScore.toFixed(2)}
                                          </strong>{' '}
                                          / {criterion.maxScore}đ
                                        </>
                                      ) : (
                                        <span className="font-mono text-xs text-slate-400 italic">
                                          Chưa khai báo
                                        </span>
                                      )}
                                    </span>

                                    {matchedAch ? (
                                      <span
                                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                                          statusClassNames[matchedAch.reviewStatus] ||
                                          'bg-slate-100'
                                        }`}
                                      >
                                        <span
                                          className={`size-1.5 rounded-full ${
                                            matchedAch.reviewStatus === 'APPROVED'
                                              ? 'bg-emerald-500'
                                              : matchedAch.reviewStatus === 'REJECTED'
                                                ? 'bg-rose-500'
                                                : 'bg-amber-500'
                                          }`}
                                        />
                                        {statusDisplayNames[matchedAch.reviewStatus] ||
                                          matchedAch.reviewStatus}
                                      </span>
                                    ) : (
                                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-500 italic">
                                        {criterion.isMandatory
                                          ? 'Chưa khai báo (Bắt buộc)'
                                          : 'Chưa khai báo'}
                                      </span>
                                    )}

                                    <button
                                      type="button"
                                      className="grid size-7 place-items-center rounded-lg text-slate-400 transition-colors hover:bg-white hover:text-slate-700"
                                      title={isCollapsed ? 'Mở rộng' : 'Thu nhỏ'}
                                    >
                                      {isCollapsed ? (
                                        <ChevronDown className="size-4" />
                                      ) : (
                                        <ChevronUp className="size-4" />
                                      )}
                                    </button>
                                  </div>
                                </div>

                                {/* Card Body (Collapsible) */}
                                {!isCollapsed && (
                                  <div className="animate-in fade-in space-y-5 p-5 duration-150">
                                    {matchedAch ? (
                                      <div className="space-y-4">
                                        {/* Itemized Calculation Details for Custom Criteria */}
                                        {Boolean(
                                          (details && details.length > 0) ||
                                          detail.scoreBreakdown?.find(
                                            (b: any) => b.criterionCode === criterion.code,
                                          )?.details?.length > 0,
                                        ) && (
                                          <div className="space-y-2 rounded-xl border border-blue-100 bg-blue-50/50 p-3.5">
                                            <div className="text-accent flex items-center gap-1.5 text-xs font-bold">
                                              <Sparkles className="size-3.5" />
                                              <span>Chi tiết điểm thành phần:</span>
                                            </div>
                                            <div className="grid gap-2 sm:grid-cols-2">
                                              {(
                                                details ||
                                                detail.scoreBreakdown?.find(
                                                  (b: any) => b.criterionCode === criterion.code,
                                                )?.details
                                              )?.map((d: any, idx: number) => (
                                                <div
                                                  key={idx}
                                                  className="flex items-center justify-between rounded-lg border border-blue-100 bg-white px-3 py-2 text-xs"
                                                >
                                                  <span className="font-medium text-slate-700">
                                                    {d.label || d.metricCode}:{' '}
                                                    <strong>{String(d.recognizedValue)}</strong>
                                                  </span>
                                                  <span className="text-accent font-mono font-bold">
                                                    +{d.awardedPoints}đ
                                                  </span>
                                                </div>
                                              ))}
                                            </div>
                                          </div>
                                        )}

                                        {/* List each individual field of the submitted achievement */}
                                        <div className="space-y-2">
                                          <span className="block text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                                            Thông tin chi tiết minh chứng đã nộp
                                          </span>

                                          <div className="grid grid-cols-1 gap-2.5 rounded-xl border border-slate-200/70 bg-slate-50/50 p-3.5 text-xs sm:grid-cols-2">
                                            <div>
                                              <span className="block text-[11px] font-medium text-slate-500">
                                                Tên minh chứng / Thành tích:
                                              </span>
                                              <span className="mt-0.5 block font-semibold text-slate-800">
                                                {snap.title || '—'}
                                              </span>
                                            </div>

                                            {snap.issuer && (
                                              <div>
                                                <span className="block text-[11px] font-medium text-slate-500">
                                                  Đơn vị cấp / Tổ chức:
                                                </span>
                                                <span className="mt-0.5 block font-semibold text-slate-800">
                                                  {snap.issuer}
                                                </span>
                                              </div>
                                            )}

                                            {snap.issuedDate && (
                                              <div>
                                                <span className="block text-[11px] font-medium text-slate-500">
                                                  Ngày cấp:
                                                </span>
                                                <span className="mt-0.5 block font-semibold text-slate-800">
                                                  {snap.issuedDate.slice(0, 10)}
                                                </span>
                                              </div>
                                            )}

                                            {snap.level && (
                                              <div>
                                                <span className="block text-[11px] font-medium text-slate-500">
                                                  Cấp độ / Hạng:
                                                </span>
                                                <span className="text-accent mt-0.5 block font-semibold">
                                                  {snap.level}
                                                </span>
                                              </div>
                                            )}

                                            {snap.numericValue !== undefined &&
                                              snap.numericValue !== null && (
                                                <div>
                                                  <span className="block text-[11px] font-medium text-slate-500">
                                                    Giá trị số (Điểm / Số lượng):
                                                  </span>
                                                  <span className="text-accent mt-0.5 block font-mono text-sm font-bold">
                                                    {snap.numericValue}
                                                  </span>
                                                </div>
                                              )}

                                            {snap.textValue && (
                                              <div>
                                                <span className="block text-[11px] font-medium text-slate-500">
                                                  Xếp loại / Giá trị chữ:
                                                </span>
                                                <span className="mt-0.5 block font-semibold text-slate-800">
                                                  {snap.textValue}
                                                </span>
                                              </div>
                                            )}

                                            {/* Render all custom dynamic attributes field by field with human-friendly label */}
                                            {snap.attributes &&
                                              Object.entries(snap.attributes).map(
                                                ([attrKey, attrVal]) => (
                                                  <div key={attrKey}>
                                                    <span className="block text-[11px] font-medium text-slate-500">
                                                      {getFieldLabel(attrKey, achievementTypes)}:
                                                    </span>
                                                    <span className="mt-0.5 block font-semibold text-slate-800">
                                                      {String(attrVal)}
                                                    </span>
                                                  </div>
                                                ),
                                              )}
                                          </div>
                                        </div>

                                        {/* Attached Files with Preview & Download */}
                                        <div className="space-y-2">
                                          <span className="block text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                                            Tệp tài liệu minh chứng đính kèm
                                          </span>

                                          {!snap.files || snap.files.length === 0 ? (
                                            <p className="text-xs text-slate-400 italic">
                                              Không có tệp minh chứng đính kèm.
                                            </p>
                                          ) : (
                                            <div className="grid gap-2 sm:grid-cols-2">
                                              {snap.files.map((file: any) => {
                                                const fileUrl = `/api/achievements/files/${file.fileId}`;

                                                return (
                                                  <div
                                                    key={file.fileId}
                                                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/60 p-2.5 text-xs transition-colors hover:bg-slate-100"
                                                  >
                                                    <div className="flex min-w-0 items-center gap-2">
                                                      <FileText className="text-accent size-4 shrink-0" />
                                                      <span
                                                        className="truncate font-medium text-slate-800"
                                                        title={file.originalName}
                                                      >
                                                        {file.originalName}
                                                      </span>
                                                    </div>

                                                    <div className="flex shrink-0 items-center gap-1">
                                                      <button
                                                        type="button"
                                                        onClick={() =>
                                                          setPreviewFile({
                                                            fileId: file.fileId,
                                                            originalName: file.originalName,
                                                            url: fileUrl,
                                                          })
                                                        }
                                                        className="text-accent hover:border-accent-line hover:bg-accent-soft grid size-7 place-items-center rounded-lg border border-slate-200 bg-white transition-colors"
                                                        title="Xem trực tiếp tệp"
                                                      >
                                                        <Eye className="size-3.5" />
                                                      </button>

                                                      <a
                                                        href={fileUrl}
                                                        download={file.originalName}
                                                        className="grid size-7 place-items-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
                                                        title="Tải về"
                                                      >
                                                        <Download className="size-3.5" />
                                                      </a>
                                                    </div>
                                                  </div>
                                                );
                                              })}
                                            </div>
                                          )}
                                        </div>

                                        {/* Appraisal Section */}
                                        <div className="space-y-3 border-t border-slate-100 pt-3">
                                          <span className="block text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                                            Thẩm định minh chứng
                                          </span>

                                          {!isReadOnly ? (
                                            <div className="flex flex-col gap-2">
                                              <div className="flex items-center gap-3">
                                                <select
                                                  value={currentStatus}
                                                  onChange={(e) => {
                                                    const newStatus = e.target.value;
                                                    setLocalReviewStatuses((prev) => ({
                                                      ...prev,
                                                      [matchedAch.sourceAchievementId]: newStatus,
                                                    }));

                                                    if (newStatus !== 'NEEDS_SUPPLEMENT') {
                                                      reviewAchievementMutation.mutate({
                                                        appId: detail.id,
                                                        achId: matchedAch.sourceAchievementId,
                                                        status: newStatus,
                                                        comment:
                                                          localComments[
                                                            matchedAch.sourceAchievementId
                                                          ],
                                                      });
                                                    }
                                                  }}
                                                  className="focus:border-accent h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold outline-none"
                                                >
                                                  <option value="PENDING">Chờ duyệt</option>
                                                  <option value="APPROVED">Đạt</option>
                                                  <option value="NEEDS_SUPPLEMENT">
                                                    Cần bổ sung
                                                  </option>
                                                  <option value="REJECTED">Không đạt</option>
                                                </select>

                                                {!isSupplementRequested && (
                                                  <span className="text-xs text-slate-500">
                                                    {currentStatus === 'APPROVED'
                                                      ? 'Minh chứng đã được xác nhận Đạt.'
                                                      : ''}
                                                  </span>
                                                )}
                                              </div>

                                              {isSupplementRequested && (
                                                <div className="animate-in fade-in flex flex-col items-stretch gap-2 pt-1 duration-150 sm:flex-row sm:items-center">
                                                  <input
                                                    type="text"
                                                    placeholder="Ghi chú lý do / yêu cầu bổ sung minh chứng cho sinh viên..."
                                                    value={
                                                      localComments[
                                                        matchedAch.sourceAchievementId
                                                      ] ?? ''
                                                    }
                                                    onChange={(e) =>
                                                      setLocalComments((prev) => ({
                                                        ...prev,
                                                        [matchedAch.sourceAchievementId]:
                                                          e.target.value,
                                                      }))
                                                    }
                                                    className="focus:border-accent h-9 flex-1 rounded-lg border border-amber-300 bg-amber-50/40 px-3 text-xs outline-none"
                                                  />

                                                  <Button
                                                    type="button"
                                                    size="sm"
                                                    onClick={() =>
                                                      reviewAchievementMutation.mutate({
                                                        appId: detail.id,
                                                        achId: matchedAch.sourceAchievementId,
                                                        status: 'NEEDS_SUPPLEMENT',
                                                        comment:
                                                          localComments[
                                                            matchedAch.sourceAchievementId
                                                          ],
                                                      })
                                                    }
                                                    disabled={reviewAchievementMutation.isPending}
                                                    className="h-9 shrink-0 bg-amber-600 px-3 text-xs font-semibold text-white hover:bg-amber-700"
                                                  >
                                                    Lưu ghi chú bổ sung
                                                  </Button>
                                                </div>
                                              )}
                                            </div>
                                          ) : (
                                            <div className="flex items-center gap-2 text-xs font-semibold">
                                              <span className="text-slate-500">
                                                Kết quả thẩm định:
                                              </span>
                                              <span
                                                className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold ${
                                                  statusClassNames[matchedAch.reviewStatus] ||
                                                  'bg-slate-100'
                                                }`}
                                              >
                                                {statusDisplayNames[matchedAch.reviewStatus] ||
                                                  matchedAch.reviewStatus}
                                              </span>
                                            </div>
                                          )}
                                        </div>
                                      </div>
                                    ) : (
                                      <div className="space-y-1.5 py-1">
                                        <p className="text-xs text-slate-400 italic">
                                          Sinh viên chưa khai báo minh chứng cho tiêu chí này.
                                        </p>
                                        {criterion.isMandatory && (
                                          <div className="flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-bold text-rose-700">
                                            <AlertCircle className="size-3.5 shrink-0 text-rose-600" />
                                            <span>
                                              Tiêu chí bắt buộc chưa có minh chứng (Không thể duyệt
                                              đạt)
                                            </span>
                                          </div>
                                        )}
                                      </div>
                                    )}

                                    {/* Criterion Scoring Controls */}
                                    <div className="border-line from-surface-2 to-accent-soft/30 space-y-2 rounded-xl border bg-gradient-to-r p-3.5">
                                      <div className="flex items-center justify-between gap-3">
                                        <div className="flex items-center gap-2">
                                          <Calculator className="text-accent size-4" />
                                          <span className="text-xs font-bold text-slate-800">
                                            Chấm điểm tiêu chí {criterion.name}:
                                          </span>

                                          {!isReadOnly && (
                                            <label className="ml-2 flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-slate-600">
                                              <input
                                                type="checkbox"
                                                checked={isAuto}
                                                onChange={(e) =>
                                                  setAutoScoring((prev) => ({
                                                    ...prev,
                                                    [criterion.code]: e.target.checked,
                                                  }))
                                                }
                                                className="text-accent focus:ring-accent size-4 cursor-pointer rounded border-slate-300"
                                              />
                                              <span>
                                                Tự động tính dự kiến (
                                                {matchedAch
                                                  ? `${autoScore.toFixed(2)}đ`
                                                  : 'Chưa khai báo'}
                                                )
                                              </span>
                                            </label>
                                          )}
                                        </div>

                                        {/* Score display / input */}
                                        <div className="flex items-center gap-1.5">
                                          {isAuto || isReadOnly ? (
                                            <div className="border-accent-line/60 bg-accent-soft text-accent flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold">
                                              <Sparkles className="text-accent size-3.5" />
                                              {matchedAch || !isAuto ? (
                                                <>
                                                  <span className="font-mono text-sm">
                                                    {activeScore.toFixed(2)}
                                                  </span>
                                                  <span className="text-[11px] font-normal text-slate-500">
                                                    / {criterion.maxScore}đ
                                                  </span>
                                                </>
                                              ) : (
                                                <span className="font-normal text-slate-400 italic">
                                                  Chưa khai báo
                                                </span>
                                              )}
                                            </div>
                                          ) : (
                                            <div className="flex items-center gap-1">
                                              <input
                                                type="number"
                                                step="0.05"
                                                min="0"
                                                max={criterion.maxScore}
                                                value={manualScores[criterion.code] ?? 0}
                                                onChange={(e) =>
                                                  setManualScores((prev) => ({
                                                    ...prev,
                                                    [criterion.code]: Number(e.target.value),
                                                  }))
                                                }
                                                className="focus:border-accent h-8 w-20 rounded-lg border border-slate-300 bg-white px-2 font-mono text-xs font-bold text-slate-900 outline-none"
                                              />
                                              <span className="text-xs font-semibold text-slate-500">
                                                / {criterion.maxScore}đ
                                              </span>
                                            </div>
                                          )}
                                        </div>
                                      </div>
                                      <p className="text-[11px] text-slate-500">
                                        {previewEvidenceStatusCopy(evidenceReviewStatus)}
                                      </p>
                                    </div>
                                  </div>
                                )}
                              </article>
                            );
                          },
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-8 p-6 sm:p-8">
                    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                      <div className="mb-4 flex items-center justify-between border-b pb-3">
                        <div>
                          <h3 className="text-accent text-base font-bold">
                            1. Đơn đăng ký xét tuyển (Phụ lục 1)
                          </h3>
                          <p className="text-xs text-slate-500">
                            Thông tin khai báo nguyện vọng và thành tích của sinh viên
                          </p>
                        </div>
                      </div>
                      <KstnApplicationLetterPreview
                        achievements={mappedAchievementsForReviewer}
                        applicationForm={detail?.applicationForm || {}}
                        cycle={cycleForReviewerPreview}
                        selections={selectionsForReviewer}
                        submittedAt={detail?.submittedAt}
                        readOnly
                      />
                    </div>

                    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                      <div className="mb-4 flex items-center justify-between border-b pb-3">
                        <div>
                          <h3 className="text-accent text-base font-bold">
                            2. Bản cam kết & Kế hoạch học tập KSTN
                          </h3>
                          <p className="text-xs text-slate-500">
                            Kế hoạch học tập và mục tiêu phát triển của sinh viên
                          </p>
                        </div>
                      </div>
                      <StudyPlanDocument
                        studyPlan={detail?.studyPlan}
                        studentName={detail?.studentName}
                        studentCode={detail?.studentCode}
                        submittedAt={detail?.submittedAt}
                        defaultProgramName={
                          detail?.programName || cycleForReviewerPreview?.programName
                        }
                        defaultAcademicYear={cycleForReviewerPreview?.academicYear}
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* RIGHT COLUMN: Application Summary */}
              <aside className="flex scrollbar-thin flex-col justify-between space-y-6 overflow-y-auto border-l border-slate-200 bg-white p-6 shadow-sm">
                <div className="space-y-6">
                  <div className="border-b pb-3">
                    <h3 className="flex items-center gap-2 text-base font-bold text-slate-900">
                      <Award className="text-accent size-5" />
                      Tổng kết đánh giá hồ sơ
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Tổng hợp điểm các tiêu chí và phê duyệt hồ sơ.
                    </p>
                  </div>

                  {/* Big Total Score Card */}
                  <div className="from-accent to-accent-strong rounded-2xl bg-gradient-to-br p-5 text-white shadow-md">
                    <span className="text-accent-soft block text-xs font-semibold tracking-wider uppercase">
                      TỔNG ĐIỂM XÉT TUYỂN
                    </span>
                    <div className="mt-1 flex items-baseline gap-2">
                      <span className="font-mono text-3xl font-bold text-white">
                        {scoringDetails.totalScore.toFixed(2)}
                      </span>
                      <span className="text-accent-soft text-sm font-medium">điểm</span>
                    </div>
                  </div>

                  {/* Criteria Breakdown Summary */}
                  <div className="space-y-2 rounded-2xl border border-slate-100 bg-slate-50/60 p-4">
                    <h4 className="mb-2 text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                      Chi tiết điểm từng tiêu chí
                    </h4>
                    <div className="space-y-2">
                      {scoringDetails.items.map(({ criterion, activeScore }: any) => (
                        <div
                          key={criterion.code}
                          className="flex items-center justify-between text-xs"
                        >
                          <div className="flex min-w-0 items-center gap-1.5 pr-2">
                            <span className="text-accent font-mono font-bold">
                              {criterion.name}
                            </span>
                          </div>
                          <div className="shrink-0 font-mono font-bold text-slate-900">
                            {activeScore.toFixed(2)} / {criterion.maxScore}đ
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Approval Decision */}
                  <div className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-bold tracking-wider text-slate-700 uppercase">
                        Quyết định phê duyệt hồ sơ
                      </h4>
                      {isEvaluated && canApprove && !isAdjusting && (
                        <button
                          type="button"
                          onClick={() => setIsAdjusting(true)}
                          className="text-accent flex items-center gap-1 text-[11px] font-bold hover:underline"
                        >
                          <Edit className="size-3" /> Điều chỉnh
                        </button>
                      )}
                    </div>

                    {/* Status Rule Dynamic Guidance Banner */}
                    <div
                      className={`rounded-xl border p-3 text-xs ${
                        evaluationAnalysis.rejectedMandatory.length > 0
                          ? 'border-rose-200 bg-rose-50 text-rose-800'
                          : evaluationAnalysis.supplementMandatory.length > 0
                            ? 'border-orange-200 bg-orange-50 text-orange-800'
                            : !evaluationAnalysis.canBeApproved
                              ? 'border-amber-200 bg-amber-50 text-amber-800'
                              : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      }`}
                    >
                      <div className="flex items-start gap-2">
                        {evaluationAnalysis.rejectedMandatory.length > 0 ? (
                          <XCircle className="mt-0.5 size-4 shrink-0 text-rose-600" />
                        ) : evaluationAnalysis.supplementMandatory.length > 0 ? (
                          <AlertCircle className="mt-0.5 size-4 shrink-0 text-orange-600" />
                        ) : !evaluationAnalysis.canBeApproved ? (
                          <Clock className="mt-0.5 size-4 shrink-0 text-amber-600" />
                        ) : (
                          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
                        )}
                        <div>
                          <p className="font-bold">
                            {evaluationAnalysis.rejectedMandatory.length > 0
                              ? 'Không đủ điều kiện (Tiêu chí bắt buộc không đạt)'
                              : evaluationAnalysis.supplementMandatory.length > 0
                                ? 'Cần bổ sung minh chứng bắt buộc'
                                : !evaluationAnalysis.canBeApproved
                                  ? 'Chưa hoàn tất chấm tiêu chí bắt buộc'
                                  : 'Đủ điều kiện Đạt'}
                          </p>
                          <p className="mt-0.5 text-[11px] opacity-90">
                            {evaluationAnalysis.statusReason}
                          </p>
                        </div>
                      </div>
                    </div>

                    {!isReadOnly ? (
                      <div className="space-y-3">
                        <label className="block">
                          <span className="mb-1 block text-[11px] font-semibold text-slate-500">
                            Kết quả phê duyệt hồ sơ:
                          </span>
                          <select
                            value={appStatus}
                            onChange={(e) => setAppStatus(e.target.value)}
                            className="focus:border-accent h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold outline-none"
                          >
                            <option value="APPROVED" disabled={!evaluationAnalysis.canBeApproved}>
                              Đạt
                              {!evaluationAnalysis.canBeApproved ? ' (Chưa đủ điều kiện)' : ''}
                            </option>
                            <option value="REJECTED">Không đạt</option>
                            <option
                              value="NEEDS_SUPPLEMENT"
                              disabled={evaluationAnalysis.rejectedMandatory.length > 0}
                            >
                              Cần bổ sung
                            </option>
                            <option
                              value="PENDING"
                              disabled={evaluationAnalysis.rejectedMandatory.length > 0}
                            >
                              Đang chờ duyệt / Đang thẩm định
                            </option>
                          </select>
                        </label>
                        {isAdjusting && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => setIsAdjusting(false)}
                            className="h-8 w-full text-xs text-slate-500 hover:text-slate-800"
                          >
                            Hủy chế độ điều chỉnh
                          </Button>
                        )}

                        <div className="bg-accent-soft text-accent rounded-xl border border-blue-200 p-3 text-[11px] leading-relaxed">
                          <p className="mb-1 flex items-center gap-1.5 font-semibold">
                            <Sparkles className="size-3.5" /> Quy trình xếp lớp KSTN
                          </p>
                          <p>
                            Duyệt đạt tại đây ghi nhận kết quả thẩm định sơ bộ cho thí sinh. Sinh
                            viên sẽ chính thức được ghi danh và tự động xếp vào lớp KSTN khi Chủ
                            nhiệm ngành thực hiện <strong>&ldquo;Công bố kết quả&rdquo;</strong> tại
                            trang Đợt xét tuyển.
                          </p>
                          {detail?.evaluationCycleId && (
                            <Link
                              href={`/dashboard/admission-cycles/${detail.evaluationCycleId}`}
                              className="text-accent mt-2 inline-flex items-center gap-1 text-[11px] font-bold hover:underline"
                            >
                              Đi đến Đợt xét tuyển &rarr;
                            </Link>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-slate-500">Trạng thái:</span>
                          <span
                            className={`inline-flex rounded-full px-3 py-0.5 text-xs font-bold ${
                              statusClassNames[detail?.status] || 'bg-slate-100'
                            }`}
                          >
                            {statusDisplayNames[detail?.status] || detail?.status}
                          </span>
                        </div>
                        <div className="bg-accent-soft text-accent rounded-xl border border-blue-200 p-3 text-[11px] leading-relaxed">
                          <p className="mb-1 flex items-center gap-1.5 font-semibold">
                            <Sparkles className="size-3.5" /> Ghi chú phân bổ lớp
                          </p>
                          <p>
                            Hồ sơ đã được duyệt đạt. Sinh viên sẽ chính thức được ghi danh vào lớp
                            KSTN khi đợt xét tuyển được{' '}
                            <strong>&ldquo;Công bố kết quả&rdquo;</strong>.
                          </p>
                          {detail?.evaluationCycleId && (
                            <Link
                              href={`/dashboard/admission-cycles/${detail.evaluationCycleId}`}
                              className="text-accent mt-2 inline-flex items-center gap-1 text-[11px] font-bold hover:underline"
                            >
                              Đi đến Đợt xét tuyển &rarr;
                            </Link>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Bottom Action Button */}
                {!isReadOnly && (
                  <div className="border-t border-slate-100 pt-4">
                    <Button
                      onClick={handleSaveEvaluation}
                      disabled={updateAppStatusMutation.isPending}
                      className="bg-accent hover:bg-accent-strong h-11 w-full text-sm font-bold text-white shadow-md"
                    >
                      <CheckCircle2 className="mr-2 size-4" />
                      {updateAppStatusMutation.isPending
                        ? 'Đang lưu kết quả...'
                        : 'Lưu kết quả & Chấm điểm'}
                    </Button>
                  </div>
                )}
              </aside>
            </div>
          )}

          {/* Offscreen Reviewer PDF Export Elements */}
          {detail && (
            <div
              aria-hidden="true"
              className="print:hidden"
              style={{
                position: 'fixed',
                left: '-9999px',
                top: 0,
                width: '800px',
                pointerEvents: 'none',
                zIndex: -9999,
              }}
            >
              <div id="kstn-export-reviewer-letter">
                <KstnApplicationLetterPreview
                  achievements={mappedAchievementsForReviewer}
                  applicationForm={detail.applicationForm || {}}
                  cycle={cycleForReviewerPreview}
                  selections={selectionsForReviewer}
                  submittedAt={detail.submittedAt}
                  readOnly
                />
              </div>
              <div id="kstn-export-reviewer-plan" className="mt-8">
                <StudyPlanDocument
                  studyPlan={detail.studyPlan}
                  studentName={detail.studentName}
                  studentCode={detail.studentCode}
                  submittedAt={detail.submittedAt}
                  defaultProgramName={detail.programName || cycleForReviewerPreview?.programName}
                  defaultAcademicYear={cycleForReviewerPreview?.academicYear}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* FILE PREVIEW LIGHTBOX / MODAL */}
      {previewFile && (
        <div
          className="animate-in fade-in fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs duration-150"
          onClick={() => setPreviewFile(null)}
        >
          <div
            className="relative flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex h-14 shrink-0 items-center justify-between border-b border-slate-200 bg-slate-50 px-5">
              <div className="flex min-w-0 items-center gap-2">
                <FileText className="text-accent size-5" />
                <span className="truncate text-sm font-bold text-slate-800">
                  {previewFile.originalName}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <a
                  href={previewFile.url}
                  download={previewFile.originalName}
                  className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100"
                >
                  <Download className="size-3.5" /> Tải về
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewFile(null)}
                  className="grid size-8 place-items-center rounded-lg text-slate-400 transition-colors hover:bg-slate-200 hover:text-slate-700"
                >
                  <X className="size-5" />
                </button>
              </div>
            </div>

            <div className="flex min-h-[400px] flex-1 items-center justify-center overflow-auto bg-slate-900/5 p-4">
              {/\.(png|jpe?g|webp|svg)$/i.test(previewFile.originalName) ? (
                <img
                  src={previewFile.url}
                  alt={previewFile.originalName}
                  className="max-h-[75vh] w-auto max-w-full rounded-lg object-contain shadow-md"
                />
              ) : /\.pdf$/i.test(previewFile.originalName) ? (
                <iframe
                  src={previewFile.url}
                  title={previewFile.originalName}
                  className="h-[75vh] w-full rounded-lg border-0 bg-white shadow-md"
                />
              ) : (
                <div className="p-8 text-center">
                  <FileText className="mx-auto mb-3 size-16 text-slate-400" />
                  <p className="text-sm font-semibold text-slate-700">
                    Định dạng tệp này không hỗ trợ xem trước trực tiếp.
                  </p>
                  <a
                    href={previewFile.url}
                    download={previewFile.originalName}
                    className="bg-accent hover:bg-accent-strong mt-3 inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold text-white"
                  >
                    <Download className="size-4" /> Tải về để xem
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

function CriterionEvidenceItem({
  ach,
  achievementTypes,
  handlePreviewFile,
  handleDownloadFile,
  loadingPreviewId,
}: {
  ach: any;
  achievementTypes?: AchievementType[];
  handlePreviewFile: (file: { fileId: string; originalName: string }) => void;
  handleDownloadFile: (file: { fileId: string; originalName: string }) => void;
  loadingPreviewId: string | null;
}) {
  const attributes = ach.attributes || {};
  const files = ach.evidence || ach.files || [];
  const level = ach.level;
  const numericValue = ach.numericValue;
  const textValue = ach.textValue;

  // Loại bỏ field generic "Giá trị" nếu trùng giá trị với field chuyên biệt trong attributes hoặc level/textValue
  const isNumericDuplicated =
    numericValue !== undefined &&
    numericValue !== null &&
    (Object.values(attributes).some((v) => {
      if (v === null || v === undefined || v === '') {
        return false;
      }
      return String(v).trim() === String(numericValue).trim() || Number(v) === Number(numericValue);
    }) ||
      (level && String(level).trim() === String(numericValue).trim()) ||
      (textValue && String(textValue).trim() === String(numericValue).trim()));

  const showNumeric = numericValue !== undefined && numericValue !== null && !isNumericDuplicated;

  const validAttributes = Object.entries(attributes).filter(
    ([, v]) => v !== null && v !== undefined && v !== '',
  );

  const hasMetadata = Boolean(level || showNumeric || validAttributes.length > 0);

  return (
    <div className="rounded-xl border border-slate-200/90 bg-slate-50/70 p-3 transition-colors hover:border-slate-300 hover:bg-slate-50">
      {/* Tầng 1: Tên minh chứng chính */}
      <div className="flex items-center gap-2">
        <span className="text-xs font-bold tracking-tight text-slate-800">{ach.title}</span>
      </div>

      {/* Tầng 2: Metadata key-value (Dạng definition list gọn, label xám nhỏ, value đậm) */}
      {hasMetadata && (
        <dl className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-lg border border-slate-100 bg-white px-3 py-2 text-[11px]">
          {level && (
            <div className="flex items-baseline gap-1.5">
              <dt className="font-normal text-slate-500">Xếp loại:</dt>
              <dd className="font-semibold text-slate-800">{level}</dd>
            </div>
          )}

          {showNumeric && (
            <div className="flex items-baseline gap-1.5">
              <dt className="font-normal text-slate-500">Giá trị:</dt>
              <dd className="font-semibold text-slate-800">{String(numericValue)}</dd>
            </div>
          )}

          {validAttributes.map(([k, v]) => (
            <div key={k} className="flex items-baseline gap-1.5">
              <dt className="font-normal text-slate-500">{getFieldLabel(k, achievementTypes)}:</dt>
              <dd className="font-semibold text-slate-800">{String(v)}</dd>
            </div>
          ))}
        </dl>
      )}

      {/* Tầng 3: Tệp minh chứng đính kèm (File-chip riêng biệt rõ ràng) */}
      {files.length > 0 && (
        <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-slate-200/50 pt-2">
          {files.map((file: any) => {
            const fileId = file.fileId || file.id || file._id;
            const fileName = file.originalName || file.name || 'Minh chứng đính kèm';
            const isLoading = loadingPreviewId === fileId;

            return (
              <div
                key={fileId}
                className="group inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-700 shadow-2xs transition-colors hover:border-slate-300 hover:bg-slate-50"
              >
                <FileText className="text-accent size-3.5 shrink-0" />
                <span
                  className="max-w-[180px] truncate text-[11.5px] font-medium text-slate-800"
                  title={fileName}
                >
                  {fileName}
                </span>
                <div className="flex items-center gap-0.5 border-l border-slate-200 pl-1.5">
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={() =>
                      void handlePreviewFile({
                        fileId,
                        originalName: fileName,
                      })
                    }
                    className="hover:bg-accent-soft hover:text-accent grid size-6 place-items-center rounded text-slate-500 transition-colors"
                    title="Xem trước"
                  >
                    {isLoading ? (
                      <LoaderCircle className="text-accent size-3 animate-spin" />
                    ) : (
                      <Eye className="size-3" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void handleDownloadFile({
                        fileId,
                        originalName: fileName,
                      })
                    }
                    className="grid size-6 place-items-center rounded text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
                    title="Tải xuống"
                  >
                    <Download className="size-3" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

const studentStatusDisplay: Record<string, { label: string; className: string }> = {
  PENDING: {
    label: 'Chờ duyệt',
    className: 'border-accent-line bg-accent-soft text-accent border',
  },
  APPROVED: {
    label: 'Đã duyệt',
    className: 'bg-emerald-50 text-emerald-800 border border-emerald-200',
  },
  CLASS_ASSIGNED: {
    label: 'Đã duyệt',
    className: 'bg-emerald-50 text-emerald-800 border border-emerald-200',
  },
  CONTINUED: {
    label: 'Đã duyệt',
    className: 'bg-emerald-50 text-emerald-800 border border-emerald-200',
  },
  COMPLETED: {
    label: 'Đã duyệt',
    className: 'bg-emerald-50 text-emerald-800 border border-emerald-200',
  },
  REJECTED: {
    label: 'Bị từ chối',
    className: 'bg-rose-50 text-rose-800 border border-rose-200',
  },
  NEEDS_SUPPLEMENT: {
    label: 'Cần bổ sung',
    className: 'bg-orange-50 text-orange-800 border border-orange-200',
  },
  DRAFT: {
    label: 'Bản nháp',
    className: 'bg-slate-100 text-slate-700 border border-slate-200',
  },
};

function StudentApplicationsView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { user } = useRbac();
  const cycleIdParam = searchParams.get('cycleId');
  const idParam = searchParams.get('id');

  // Queries for student applications, cycles, achievements
  const { data: applications = [], isPending: isPendingApps } = useQuery(
    myApplicationsQueryOptions(),
  );

  const { data: cycles = [] } = useQuery(admissionCyclesQueryOptions());

  const { data: achievements = [] } = useQuery({
    ...myAchievementsQueryOptions(true),
  });
  const target = resolveStudentApplicationTarget({
    applications,
    cycleId: cycleIdParam,
    id: idParam,
    isPending: isPendingApps,
  });

  const [withdrawTargetCycleId, setWithdrawTargetCycleId] = useState<string | null>(null);

  const withdrawDraftMutation = useMutation({
    mutationFn: (targetCycleId: string) => withdrawApplication(targetCycleId),
    onSuccess: async (_, targetCycleId) => {
      if (typeof window !== 'undefined') {
        try {
          if (user?.id) {
            localStorage.removeItem(`kstn_app_draft_${targetCycleId}_${user.id}`);
          }
          localStorage.removeItem(`kstn_app_draft_${targetCycleId}_anon`);
        } catch {}
      }
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: achievementQueryKeys.applications(),
        }),
        queryClient.invalidateQueries({
          queryKey: achievementQueryKeys.currentApplication(targetCycleId),
        }),
      ]);
      notification.success('Đã hủy bản nháp hồ sơ xét tuyển.');
      setWithdrawTargetCycleId(null);
    },
    onError: (error) => {
      notification.error(
        getApiErrorMessage(error, { fallback: 'Không thể hủy bản nháp. Vui lòng thử lại sau.' }),
      );
    },
  });

  const handleBackToList = () => {
    router.push('/dashboard/applications');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // IN-PAGE DETAILED VIEW FOR SELECTED APPLICATION
  if (target.kind === 'CURRENT' || target.kind === 'HISTORY') {
    return (
      <main className="bg-bg text-fg min-h-dvh pb-24 transition-[padding-left] duration-200 lg:pb-8 lg:pl-(--sidebar-width)">
        <div className="mx-auto max-w-[1440px] space-y-6 px-4 pt-20 sm:px-6 lg:px-8">
          <StudentApplicationStepper
            key={target.kind === 'HISTORY' ? target.applicationId : `current:${target.cycleId}`}
            applicationId={target.kind === 'HISTORY' ? target.applicationId : undefined}
            cycleId={target.cycleId}
            achievements={achievements}
            initialTab="APPLY_STEPPER"
            backButton={<BackButton onClick={handleBackToList} title="Quay lại danh sách hồ sơ" />}
            onApplicationChanged={async () => {
              await queryClient.invalidateQueries({
                queryKey: achievementQueryKeys.applications(),
              });
            }}
          />
        </div>
      </main>
    );
  }

  if (target.kind === 'NOT_FOUND') {
    return (
      <main className="bg-bg text-fg min-h-dvh pb-24 transition-[padding-left] duration-200 lg:pb-8 lg:pl-(--sidebar-width)">
        <div className="mx-auto max-w-[1440px] px-4 pt-20 sm:px-6 lg:px-8">
          <div className="rounded-xl border border-rose-200 bg-white p-6 shadow-xs">
            <h1 className="font-[family-name:var(--font-hanken)] text-xl font-bold text-slate-900">
              Không tìm thấy hồ sơ
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              Hồ sơ không tồn tại hoặc bạn không có quyền truy cập hồ sơ này.
            </p>
            <Button type="button" variant="outline" className="mt-4" onClick={handleBackToList}>
              Quay lại danh sách
            </Button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="bg-bg text-fg flex min-h-dvh flex-col pb-24 transition-[padding-left] duration-200 lg:pb-8 lg:pl-(--sidebar-width)">
      <div className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col space-y-6 px-4 pt-20 sm:px-6 lg:px-8">
        {/* Page Header */}
        <PageHeader
          icon={FileUser}
          title="Hồ sơ xét tuyển"
          subtitle="Theo dõi chi tiết các hồ sơ đăng ký chương trình Kỹ sư tài năng, tiến độ thẩm định minh chứng và điểm số đánh giá từ Hội đồng."
          actions={
            <Button
              nativeButton={false}
              render={<Link href="/dashboard/cycles" />}
              title="Nộp hồ sơ xét tuyển mới"
              aria-label="Nộp hồ sơ xét tuyển mới"
              className="bg-accent hover:bg-accent-strong flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-white shadow-xs transition-all"
            >
              <FileCheck2 className="size-3.5" />
              <span>Nộp hồ sơ xét tuyển mới</span>
            </Button>
          }
        />

        {/* Applications List Table */}
        <section className="border-line-strong/40 flex flex-1 flex-col overflow-hidden rounded-2xl border bg-white shadow-[0_4px_20px_rgba(0,0,0,0.05)]">
          {isPendingApps ? (
            <TableSkeleton label="Đang tải danh sách hồ sơ" rows={4} />
          ) : (
            <div className="flex flex-1 flex-col overflow-x-auto">
              <table className="h-full w-full min-w-[850px] border-collapse text-left">
                <thead className="bg-bg text-fg-muted border-b border-slate-200 text-[11px] font-bold tracking-[0.05em] uppercase">
                  <tr>
                    <th className="w-12 px-4 py-3.5 text-center">STT</th>
                    <th className="min-w-[240px] px-4 py-3.5">Đợt xét tuyển & Chương trình</th>
                    <th className="w-40 px-4 py-3.5">Ngày nộp</th>
                    <th className="w-32 px-4 py-3.5 text-center">Điểm đánh giá</th>
                    <th className="w-36 px-4 py-3.5 text-center">Trạng thái</th>
                    <th className="w-36 px-4 py-3.5 text-center">Hành động</th>
                  </tr>
                </thead>
                <tbody className="divide-line-strong/20 h-full divide-y text-xs">
                  {applications.length === 0 ? (
                    <tr className="h-full">
                      <td colSpan={6} className="h-full px-4 py-16 text-center align-middle">
                        <div className="mx-auto max-w-md">
                          <div className="text-accent mx-auto flex size-16 items-center justify-center rounded-2xl bg-blue-50 ring-8 ring-blue-50/50">
                            <FileText className="size-7" />
                          </div>
                          <h3 className="mt-4 text-base font-bold text-slate-800">
                            Bạn chưa có hồ sơ xét tuyển nào
                          </h3>
                          <p className="mt-1 text-xs leading-relaxed text-slate-500">
                            Hiện tại bạn chưa nộp hồ sơ đăng ký xét tuyển lớp Kỹ sư Tài năng. Hãy
                            truy cập trang Đợt xét tuyển để theo dõi các đợt đang mở và nộp hồ sơ.
                          </p>
                          <div className="mt-5">
                            <Link href="/dashboard/cycles">
                              <Button className="bg-accent hover:bg-accent-strong h-9 px-4 text-xs font-semibold text-white shadow-xs">
                                <FileCheck2 className="mr-1.5 size-3.5" /> Xem các đợt xét tuyển
                                đang mở
                              </Button>
                            </Link>
                          </div>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    applications.map((app, idx) => {
                      const cycleInfo = cycles.find((c) => c.id === app.cycleId);
                      const cycleTitle =
                        app.cycleName && app.cycleName !== 'Đợt xét tuyển KSTN'
                          ? app.cycleName
                          : cycleInfo?.name || app.cycleName || 'Đợt xét tuyển KSTN';
                      const progTitle =
                        app.programName && app.programName !== 'Chương trình KSTN'
                          ? app.programName
                          : cycleInfo?.programName ||
                            app.programName ||
                            'Chương trình Kỹ sư Tài năng';
                      const facultyTitle = app.facultyName || cycleInfo?.facultyName || '';

                      const statusInfo = studentStatusDisplay[app.status] || {
                        label: app.status,
                        className: 'bg-slate-100 text-slate-700 border border-slate-200',
                      };

                      const hasScore =
                        (app.status === 'APPROVED' ||
                          app.status === 'CLASS_ASSIGNED' ||
                          app.status === 'CONTINUED' ||
                          app.status === 'COMPLETED') &&
                        app.totalScore !== undefined &&
                        app.totalScore !== null &&
                        !isNaN(Number(app.totalScore));

                      return (
                        <tr key={app.id || `${app.cycleId}-${idx}`} className="bg-surface">
                          <td className="px-4 py-3.5 text-center text-slate-500">{idx + 1}</td>
                          <td className="px-4 py-3.5">
                            <div className="text-sm font-bold text-slate-900">{cycleTitle}</div>
                            <span className="text-accent mt-0.5 block text-[11px] font-medium">
                              {progTitle} {facultyTitle ? `• ${facultyTitle}` : ''}
                            </span>
                            {app.attemptNumber > 1 && (
                              <span className="mt-1 inline-block rounded-md border border-slate-200 bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                                Lần xét tuyển {app.attemptNumber}
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3.5">
                            <span className="text-xs font-semibold text-slate-500">
                              {app.submittedAt
                                ? formatDate(app.submittedAt)
                                : 'Bản nháp (chưa nộp)'}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 text-center">
                            {hasScore ? (
                              <span className="border-accent-line bg-accent-soft text-accent inline-block rounded-lg border px-2.5 py-1 font-mono text-xs font-bold">
                                {Number(app.totalScore).toFixed(2)}
                              </span>
                            ) : (
                              <span className="font-mono text-slate-400">--</span>
                            )}
                          </td>
                          <td className="px-4 py-3.5 text-center">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${statusInfo.className}`}
                            >
                              {statusInfo.label}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 text-center">
                            {app.status === 'DRAFT' ? (
                              <div className="flex items-center justify-center gap-1.5">
                                <Button
                                  size="sm"
                                  onClick={() => {
                                    router.push(`/dashboard/applications?cycleId=${app.cycleId}`);
                                    window.scrollTo({ top: 0, behavior: 'smooth' });
                                  }}
                                  className="bg-accent hover:bg-accent-strong h-8 px-3 text-xs font-semibold text-white shadow-2xs"
                                >
                                  <Edit className="mr-1.5 size-3.5" /> Tiếp tục nộp
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => setWithdrawTargetCycleId(app.cycleId)}
                                  disabled={withdrawDraftMutation.isPending}
                                  className="h-8 border-rose-200 px-2.5 text-xs font-semibold text-rose-600 shadow-2xs hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700"
                                  title="Hủy bản nháp này"
                                >
                                  <Trash2 className="size-3.5" />
                                </Button>
                              </div>
                            ) : app.status === 'NEEDS_SUPPLEMENT' ? (
                              <Button
                                size="sm"
                                onClick={() => {
                                  const targetId = app.id ?? app.cycleId;
                                  router.push(
                                    `/dashboard/applications?id=${targetId}&cycleId=${app.cycleId}`,
                                  );
                                  window.scrollTo({ top: 0, behavior: 'smooth' });
                                }}
                                className="h-8 animate-pulse bg-orange-600 px-3 text-xs font-semibold text-white shadow-2xs hover:bg-orange-700"
                              >
                                <FileText className="mr-1.5 size-3.5" /> Bổ sung hồ sơ
                              </Button>
                            ) : (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  const targetId = app.id ?? app.cycleId;
                                  router.push(
                                    `/dashboard/applications?id=${targetId}&cycleId=${app.cycleId}`,
                                  );
                                  window.scrollTo({ top: 0, behavior: 'smooth' });
                                }}
                                className="border-accent/30 text-accent hover:bg-accent h-8 px-3 text-xs font-semibold shadow-2xs hover:text-white"
                              >
                                <Eye className="mr-1.5 size-3.5" /> Xem hồ sơ
                              </Button>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Confirmation Modal for Withdrawing Draft */}
        <ConfirmationModal
          isOpen={Boolean(withdrawTargetCycleId)}
          onClose={() => setWithdrawTargetCycleId(null)}
          onConfirm={() => {
            if (withdrawTargetCycleId) {
              withdrawDraftMutation.mutate(withdrawTargetCycleId);
            }
          }}
          isLoading={withdrawDraftMutation.isPending}
          variant="destructive"
          title="Xác nhận hủy bản nháp hồ sơ"
          description="Bạn có chắc chắn muốn hủy bản nháp hồ sơ xét tuyển này không? Dữ liệu bạn đang điền cho đợt tuyển sinh này sẽ bị xóa. Các thành tích và minh chứng cá nhân trong kho của bạn vẫn được giữ nguyên an toàn."
          confirmText="Hủy bản nháp"
          cancelText="Giữ lại"
        />
      </div>
    </main>
  );
}

export function ApplicationsView() {
  const { user } = useRbac();
  const isStudent = user?.roleCodes?.includes('STUDENT') ?? false;

  return (
    <DashboardSession>
      {() => (isStudent ? <StudentApplicationsView /> : <ApplicationsContent />)}
    </DashboardSession>
  );
}
