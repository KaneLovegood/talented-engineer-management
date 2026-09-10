'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  Edit,
  Eye,
  FileCheck,
  FileCheck2,
  FileText,
  LoaderCircle,
  Lock,
  PenTool,
  Play,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  UploadCloud,
  UserPlus,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import React, { useEffect, useMemo, useState } from 'react';

import { AccessDeniedView } from '@/components/layout/access-denied';
import { Button } from '@/components/ui/button';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import { CardGridSkeleton, TableSkeleton } from '@/components/ui/skeleton';
import {
  type ApplicationReviewDecision,
  getAchievementTypes,
  getReviewerApplicationDetails,
  getReviewerApplications,
  reviewApplicationAchievement,
  updateReviewerApplicationStatus,
  uploadAchievementAttachment,
} from '@/features/achievements/api/achievements.api';
import type { AchievementType } from '@/features/achievements/types/achievement.types';
import {
  admissionCycleErrorMessage,
  confirmPaperApplication,
  deleteAdmissionCycle,
  updateAdmissionCycle,
  updateAdmissionCycleStatus,
} from '@/features/admission-cycles/api/admission-cycles.api';
import { AdmissionCycleStatusBadge } from '@/features/admission-cycles/components/admission-cycle-status-badge';
import { ApplicationFormCanvas } from '@/features/admission-cycles/components/application-form-canvas';
import { PaperApplicationDialog } from '@/features/admission-cycles/components/paper-application-dialog';
import {
  admissionCycleQueryKeys,
  admissionCycleQueryOptions,
  cycleApplicationsQueryOptions,
  cycleCreationOptionsQueryOptions,
  cyclePublicationSummaryQueryOptions,
  cycleRosterPreviewQueryOptions,
} from '@/features/admission-cycles/hooks/admission-cycles.queries';
import {
  type AdmissionCycleStatus,
  type CycleApplicationSummary,
  isRosterCycleType,
  REVIEW_CYCLE_TYPE_LABELS,
  type UpdateAdmissionCycleInput,
} from '@/features/admission-cycles/types/admission-cycle.types';
import { apiClient } from '@/features/auth/api/auth.api';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { programsQueryOptions } from '@/features/programs/hooks/programs.queries';
import { scoringQueryKeys } from '@/features/scoring/hooks/scoring.queries';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification } from '@/lib/notification';

const statusDisplayNames: Record<string, string> = {
  APPROVED: 'Đã duyệt',
  AWAITING_SUBMISSION: 'Chưa nộp',
  DRAFT: 'Bản nháp',
  NEEDS_SUPPLEMENT: 'Cần bổ sung',
  PENDING: 'Đang chờ duyệt',
  PUBLISHED: 'Đã công bố',
  REJECTED: 'Không đạt',
  SCORED: 'Đã chấm điểm',
  SUBMITTED: 'Đang chờ duyệt',
  UNDER_REVIEW: 'Đang thẩm định',
};

const statusClassNames: Record<string, string> = {
  APPROVED: 'bg-emerald-50 text-emerald-800 border border-emerald-200',
  AWAITING_SUBMISSION: 'bg-slate-50 text-slate-700 border border-slate-200',
  DRAFT: 'bg-slate-100 text-slate-700',
  NEEDS_SUPPLEMENT: 'bg-orange-50 text-orange-800 border border-orange-200',
  PENDING: 'bg-amber-50 text-amber-800 border border-amber-200',
  PUBLISHED: 'bg-[#edf3ff] text-[#002b6b] border border-[#c6d7fe]',
  REJECTED: 'bg-rose-50 text-rose-800 border border-rose-200',
  SCORED: 'bg-emerald-50 text-emerald-800 border border-emerald-200',
  SUBMITTED: 'bg-amber-50 text-amber-800 border border-amber-200',
  UNDER_REVIEW: 'bg-blue-50 text-blue-800 border border-blue-200',
};

const standardFieldLabels: Record<string, string> = {
  ACCUMULATED_CREDITS: 'Số tín chỉ tích lũy',
  AWARD_LEVEL: 'Cấp độ giải thưởng',
  AWARD_RANK: 'Hạng / Giải thưởng',
  CERTIFICATECODE: 'Số hiệu / Mã chứng chỉ',
  CERTIFICATE_CODE: 'Số hiệu / Mã chứng chỉ',
  CREDITS: 'Số tín chỉ',
  CUMULATIVE_GPA_4: 'Điểm GPA tích lũy hệ 4',
  DATE_OF_ISSUE: 'Ngày cấp chứng chỉ',
  EXPIRYDATE: 'Ngày hết hạn',
  EXPIRY_DATE: 'Ngày hết hạn',
  GPA: 'Điểm trung bình tích lũy (GPA)',
  JOURNAL_NAME: 'Tên tạp chí / Hội nghị',
  ORGANIZER: 'Đơn vị tổ chức',
  OUTSTANDING_CREDITS: 'Số tín chỉ nợ / chưa đạt',
  PROJECT_NAME: 'Tên dự án',
  RESEARCH_TOPIC: 'Tên đề tài nghiên cứu',
  ROLE: 'Vai trò tham gia',
  SCORE_AVG_4: 'Điểm trung bình hệ 4 (GPA)',
  SEMESTER_ACADEMIC_PERFORMANCE: 'Xếp loại học lực',
  TOTAL_CREDITS: 'Tổng số tín chỉ',
  TRAINING_HOURS: 'Số giờ bồi dưỡng',
  VOLUNTEER_HOURS: 'Số giờ hoạt động tình nguyện',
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

function formatDateTime(isoString?: string | null): string {
  if (!isoString) {
    return '—';
  }
  return new Intl.DateTimeFormat('vi-VN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(isoString));
}

export function AdmissionCycleDetailView() {
  const params = useParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const cycleId = (params?.cycleId as string) || '';

  const { canRead, canUpdate, canApprove: canApproveRbac, user, isSystemAdmin } = useRbac();
  const hasReadPermission = canRead('PROGRAM_CYCLE') || canRead('PROGRAM');
  const hasUpdatePermission = canUpdate('PROGRAM_CYCLE');
  const canApprove = canApproveRbac('PROGRAM_CYCLE') || canApproveRbac('APPLICATION');

  // Queries
  const cycleQuery = useQuery(admissionCycleQueryOptions(cycleId, hasReadPermission));
  const cycleApplicationsQuery = useQuery(
    cycleApplicationsQueryOptions(cycleId, hasReadPermission),
  );
  const reviewerAppsQuery = useQuery({
    enabled: hasReadPermission && Boolean(cycleId),
    queryFn: () => getReviewerApplications(cycleId),
    queryKey: ['reviewer', 'applications', cycleId],
  });
  const programsQuery = useQuery(programsQueryOptions());
  const { data: achievementTypes = [] } = useQuery({
    queryFn: getAchievementTypes,
    queryKey: ['achievement-types'],
  });

  const cycle = cycleQuery.data;
  const program = programsQuery.data?.find((p) => p.id === cycle?.programId);

  const isRosterCycle = cycle ? isRosterCycleType(cycle.type) : false;
  const { data: cycleOptions = [] } = useQuery(
    cycleCreationOptionsQueryOptions(
      { academicYear: cycle?.academicYear, programId: cycle?.programId, type: cycle?.type },
      Boolean(cycle?.academicYear) && Boolean(cycle?.type),
    ),
  );
  const publicationSummaryQuery = useQuery(
    cyclePublicationSummaryQueryOptions(
      cycleId,
      Boolean(cycleId) && hasReadPermission && cycle?.status === 'RESULT_READY',
    ),
  );
  const rosterPreviewQuery = useQuery(
    cycleRosterPreviewQueryOptions(
      cycle?.programId ?? '',
      isRosterCycle && cycle?.status === 'DRAFT',
    ),
  );
  const selectedProgramOption = cycleOptions.find((opt) => opt.id === cycle?.programId);
  const availableScoringVersions = selectedProgramOption?.scoringRuleSetVersions ?? [];

  // Combine application data: reviewer applications provide rich details (student name, code, score, breakdown), fallback to cycle applications
  const applications = useMemo(() => {
    const reviewerList = reviewerAppsQuery.data ?? [];
    if (reviewerList.length > 0) {
      return reviewerList.map((app: any) => ({
        ...app,
        score: app.totalScore ?? app.score,
        requiresCriteriaResubmission: Boolean(app.requiresCriteriaResubmission),
      }));
    }
    const cycleList = cycleApplicationsQuery.data ?? [];
    return cycleList.map((app: any) => ({
      cycleId,
      id: app.id,
      paperReceivedAt: app.paperReceivedAt,
      status: app.status,
      studentCode: '—',
      studentId: app.studentId,
      studentName: `Thí sinh (${app.studentId.slice(0, 8)}...)`,
      submissionMethod: app.submissionMethod,
      submittedAt: app.submittedAt,
      score: app.totalScore ?? app.score,
      requiresCriteriaResubmission: Boolean(app.requiresCriteriaResubmission),
    }));
  }, [reviewerAppsQuery.data, cycleApplicationsQuery.data, cycleId]);

  const isMajorHead = user?.roleCodes?.includes('MAJOR_HEAD') ?? false;
  const canFinalizeAndPublish = isMajorHead && hasUpdatePermission;
  const canDeleteCycle =
    isSystemAdmin ||
    (isMajorHead &&
      (!program?.majorCode ||
        !user?.majorCodes?.length ||
        user.majorCodes.includes(program.majorCode)));

  const unresolvedAppsCount = useMemo(() => {
    return applications.filter((app) => app.status !== 'APPROVED' && app.status !== 'REJECTED')
      .length;
  }, [applications]);

  const searchParams = useSearchParams();
  const tabParam = searchParams.get('tab');
  // Tab selection: Danh sách hồ sơ vs Canvas Mẫu đơn
  const [activeCycleTab, setActiveCycleTab] = useState<'APPLICATIONS' | 'FORM_CANVAS'>(() => {
    return tabParam === 'template' || tabParam === 'canvas' ? 'FORM_CANVAS' : 'APPLICATIONS';
  });

  useEffect(() => {
    if (tabParam === 'template' || tabParam === 'canvas') {
      setActiveCycleTab('FORM_CANVAS');
    }
  }, [tabParam]);

  // Filters and search
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [methodFilter, setMethodFilter] = useState('ALL');

  const filteredApps = useMemo(() => {
    return applications.filter((app: any) => {
      const matchesSearch =
        !searchQuery.trim() ||
        app.studentName?.toLowerCase().includes(searchQuery.toLowerCase().trim()) ||
        app.studentCode?.toLowerCase().includes(searchQuery.toLowerCase().trim()) ||
        app.studentId?.toLowerCase().includes(searchQuery.toLowerCase().trim());

      const matchesStatus =
        statusFilter === 'ALL' ||
        (statusFilter === 'SUBMITTED' &&
          (app.status === 'SUBMITTED' || app.status === 'PENDING')) ||
        app.status === statusFilter;

      const matchesMethod = methodFilter === 'ALL' || app.submissionMethod === methodFilter;

      return matchesSearch && matchesStatus && matchesMethod;
    });
  }, [applications, searchQuery, statusFilter, methodFilter]);

  // Statistics
  const stats = useMemo(() => {
    const total = applications.length;
    const pending = applications.filter(
      (a: any) => a.status === 'SUBMITTED' || a.status === 'PENDING' || a.status === 'UNDER_REVIEW',
    ).length;
    const approved = applications.filter((a: any) => a.status === 'APPROVED').length;
    const supplement = applications.filter((a: any) => a.status === 'NEEDS_SUPPLEMENT').length;
    const rejected = applications.filter((a: any) => a.status === 'REJECTED').length;
    const awaiting = applications.filter(
      (a: any) => a.status === 'AWAITING_SUBMISSION' || a.status === 'DRAFT',
    ).length;
    return { approved, awaiting, pending, rejected, supplement, total };
  }, [applications]);

  // Evaluation & Scoring Workspace State
  const [selectedAppId, setSelectedAppId] = useState<string | null>(null);
  const [previewFile, setPreviewFile] = useState<{
    fileId: string;
    originalName: string;
    url: string;
  } | null>(null);
  const [loadingPreviewId, setLoadingPreviewId] = useState<string | null>(null);

  const handlePreviewFile = async (file: { fileId: string; originalName: string }) => {
    try {
      setLoadingPreviewId(file.fileId);
      const response = await apiClient.get<Blob>(`/achievement-evidence/${file.fileId}/download`, {
        responseType: 'blob',
      });
      const url = URL.createObjectURL(response.data);
      setPreviewFile({
        fileId: file.fileId,
        originalName: file.originalName,
        url,
      });
    } catch {
      notification.error('Không thể tải tệp minh chứng để xem trước. Vui lòng thử lại.');
    } finally {
      setLoadingPreviewId(null);
    }
  };

  const handleDownloadFile = async (file: { fileId: string; originalName: string }) => {
    try {
      const response = await apiClient.get<Blob>(`/achievement-evidence/${file.fileId}/download`, {
        responseType: 'blob',
      });
      const url = URL.createObjectURL(response.data);
      const link = document.createElement('a');
      link.href = url;
      link.download = file.originalName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch {
      notification.error('Không thể tải tệp minh chứng xuống. Vui lòng thử lại.');
    }
  };

  const closePreview = () => {
    if (previewFile?.url) {
      URL.revokeObjectURL(previewFile.url);
    }
    setPreviewFile(null);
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
  const cycleStatus = detail?.cycleStatus || cycle?.status;
  const isCycleLocked = cycleStatus ? cycleStatus !== 'UNDER_REVIEW' : false;
  const isReadOnly = isCycleLocked || (isEvaluated && !isAdjusting) || !canApprove;

  const [localComments, setLocalComments] = useState<Record<string, string>>({});
  const [localReviewStatuses, setLocalReviewStatuses] = useState<Record<string, string>>({});
  const [appStatus, setAppStatus] = useState<string>('');
  const [decisionReason, setDecisionReason] = useState<string>('');
  const [autoScoring, setAutoScoring] = useState<Record<string, boolean>>({});
  const [manualScores, setManualScores] = useState<Record<string, number>>({});
  const [collapsedCards, setCollapsedCards] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setIsAdjusting(false);
    setDecisionReason('');
  }, [selectedAppId]);

  const toggleCardCollapse = (code: string) => {
    setCollapsedCards((prev) => ({
      ...prev,
      [code]: !prev[code],
    }));
  };

  // Sync state when detail loads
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

      const comments: Record<string, string> = {};
      const statuses: Record<string, string> = {};
      detail.achievements?.forEach((ach: any) => {
        comments[ach.sourceAchievementId] = ach.reviewerComment ?? '';
        statuses[ach.sourceAchievementId] = ach.reviewStatus ?? 'PENDING';
      });
      setLocalComments(comments);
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
        details: computedRow?.details ?? {
          explanation: computedRow?.evaluationExplanation,
        },
      };
    });

    const finalTotal = Math.round(totalScoreSum * 100) / 100;
    return { items, totalScore: finalTotal };
  }, [detail, autoScoring, manualScores, localReviewStatuses]);

  // Mandatory criteria review tracking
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

  // Mutations
  const reviewAchievementMutation = useMutation({
    mutationFn: ({
      achId,
      appId,
      comment,
      status,
    }: {
      achId: string;
      appId: string;
      comment?: string;
      status: string;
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
    }) => updateReviewerApplicationStatus(appId, status, undefined, score, scoreBreakdown, reason),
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
      notification.error(
        'Vui lòng chọn quyết định phê duyệt (Phê duyệt đạt, Không đạt hoặc Yêu cầu bổ sung).',
      );
      return;
    }
    if (appStatus === 'APPROVED' && hasFailedMandatory) {
      notification.error(
        'Không thể phê duyệt Đạt do có tiêu chí bắt buộc không đạt hoặc thiếu minh chứng.',
      );
      return;
    }
    if (appStatus === 'APPROVED' && detail?.status === 'AWAITING_SUBMISSION') {
      notification.error('Không thể duyệt đạt hồ sơ chưa được nộp.');
      return;
    }
    if (
      isRosterCycle &&
      (appStatus === 'REJECTED' || appStatus === 'NEEDS_SUPPLEMENT') &&
      !decisionReason.trim()
    ) {
      notification.error('Vui lòng nhập lý do cho quyết định không đạt hoặc yêu cầu bổ sung.');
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

  // Dialog & Modal states
  const [isPaperDialogOpen, setIsPaperDialogOpen] = useState(false);
  const [confirmApp, setConfirmApp] = useState<CycleApplicationSummary | null>(null);
  const [confirmScanFile, setConfirmScanFile] = useState<File | null>(null);
  const [confirmAttachmentId, setConfirmAttachmentId] = useState<string | null>(null);
  const [isUploadingScan, setIsUploadingScan] = useState(false);
  const [confirmNote, setConfirmNote] = useState('');

  const [statusTarget, setStatusTarget] = useState<AdmissionCycleStatus | null>(null);
  const [capacityError, setCapacityError] = useState<{
    availableSeats?: number;
    code: string;
    message: string;
    requiredSeats?: number;
  } | null>(null);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deleteAdminReason, setDeleteAdminReason] = useState('');

  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [editApplicationEndAt, setEditApplicationEndAt] = useState('');
  const [editQuota, setEditQuota] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editScoringRuleSetVersionId, setEditScoringRuleSetVersionId] = useState('');
  const [editReplacementReason, setEditReplacementReason] = useState('');
  const [confirmApplicationReset, setConfirmApplicationReset] = useState(false);
  const [paperStudentCode, setPaperStudentCode] = useState('');

  const statusMutation = useMutation({
    mutationFn: (status: AdmissionCycleStatus) => updateAdmissionCycleStatus(cycleId, status),
    onError: (error: any) => {
      const code = error?.response?.data?.code;
      if (code === 'PROGRAM_CLASS_NOT_CONFIGURED' || code === 'PROGRAM_CLASS_CAPACITY_EXCEEDED') {
        setCapacityError({
          availableSeats: error.response?.data?.availableSeats,
          code,
          message: admissionCycleErrorMessage(error),
          requiredSeats: error.response?.data?.requiredSeats,
        });
      } else {
        notification.error(admissionCycleErrorMessage(error));
        setStatusTarget(null);
        setCapacityError(null);
      }
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(admissionCycleQueryKeys.detail(cycleId), updated);
      void queryClient.invalidateQueries({
        queryKey: admissionCycleQueryKeys.all,
      });
      notification.success('Đã cập nhật trạng thái đợt xét duyệt.');
      setStatusTarget(null);
      setCapacityError(null);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (reason?: string) => deleteAdmissionCycle(cycleId, reason),
    onError: (error) => {
      notification.error(admissionCycleErrorMessage(error));
      setIsDeleteModalOpen(false);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: admissionCycleQueryKeys.all,
      });
      notification.success('Đã xóa đợt xét duyệt thành công.');
      setIsDeleteModalOpen(false);
      setDeleteAdminReason('');
      router.push('/dashboard/admission-cycles');
    },
  });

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

  const editMutation = useMutation({
    mutationFn: (input: UpdateAdmissionCycleInput) => updateAdmissionCycle(cycleId, input),
    onError: (error) => {
      notification.error(admissionCycleErrorMessage(error));
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(admissionCycleQueryKeys.detail(cycleId), updated);
      void queryClient.invalidateQueries({
        queryKey: admissionCycleQueryKeys.all,
      });
      void queryClient.invalidateQueries({
        queryKey: ['reviewer', 'applications', cycleId],
      });
      void queryClient.invalidateQueries({
        queryKey: scoringQueryKeys.all,
      });
      notification.success('Đã cập nhật thông tin đợt xét duyệt.');
      setIsEditDialogOpen(false);
    },
  });

  if (!hasReadPermission) {
    return <AccessDeniedView />;
  }

  if (cycleQuery.isLoading) {
    return (
      <main className="min-h-dvh bg-[#f7f9fc] pt-24 pb-24 text-[#191c1e] lg:pb-10 lg:pl-[var(--sidebar-width)]">
        <div className="mx-auto max-w-[1680px] px-4 sm:px-6 lg:px-8">
          <CardGridSkeleton count={2} label="Đang tải thông tin đợt xét duyệt" />
        </div>
      </main>
    );
  }

  if (!cycle) {
    return (
      <main className="min-h-dvh bg-[#f7f9fc] pt-24 pb-24 text-[#191c1e] lg:pb-10 lg:pl-[var(--sidebar-width)]">
        <div className="mx-auto max-w-[1680px] px-4 sm:px-6 lg:px-8">
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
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

  const isExpired = Date.now() > new Date(cycle.applicationEndAt).getTime();
  const canReopen = cycle.status === 'CLOSED' && !isExpired;
  const hasAnyAction =
    (hasUpdatePermission && ['DRAFT', 'SCHEDULED', 'OPEN', 'CLOSED'].includes(cycle.status)) ||
    (canFinalizeAndPublish && ['UNDER_REVIEW', 'RESULT_READY'].includes(cycle.status)) ||
    (canDeleteCycle && ['DRAFT', 'CLOSED', 'CANCELLED'].includes(cycle.status));

  function openEditDialog() {
    setEditApplicationEndAt(cycle?.applicationEndAt ? cycle.applicationEndAt.slice(0, 16) : '');
    setEditQuota(cycle?.quota ? String(cycle.quota) : '');
    setEditDescription(cycle?.description ?? '');
    setEditScoringRuleSetVersionId(cycle?.scoringRuleSetVersionId ?? '');
    setEditReplacementReason('');
    setConfirmApplicationReset(false);
    setIsEditDialogOpen(true);
  }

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

  return (
    <main className="min-h-dvh bg-[#f7f9fc] pt-20 pb-24 text-[#191c1e] transition-[padding-left] duration-200 lg:pb-10 lg:pl-[var(--sidebar-width)]">
      <div className="mx-auto max-w-[1680px] space-y-5 px-4 sm:px-6 lg:px-8">
        {/* Navigation Breadcrumb */}
        <div className="flex items-center justify-between">
          <Link
            href="/dashboard/admission-cycles"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#002b6b] hover:underline"
          >
            <ArrowLeft className="size-3.5" /> Quay lại danh sách đợt xét duyệt
          </Link>
        </div>

        {/* TOP SECTION: ADMISSION CYCLE HORIZONTAL INFO BANNER */}
        <div className="space-y-5 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6">
          {/* Header, Badges, Title & Action Buttons */}
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div className="max-w-4xl space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md border border-[#395ca5]/30 bg-[#e9efff] px-2.5 py-0.5 font-mono text-xs font-bold text-[#002b6b]">
                  {program?.code ?? 'PROGRAM'}
                </span>
                <span className="rounded-md border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-xs font-bold text-indigo-800">
                  {REVIEW_CYCLE_TYPE_LABELS[cycle.type]}
                </span>
                <AdmissionCycleStatusBadge status={cycle.status} />
                <span className="rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                  Năm học {cycle.academicYear}
                </span>
                <span className="rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-xs font-bold text-blue-800">
                  Đợt {cycle.roundNumber}
                </span>
              </div>

              <h1 className="font-[family-name:var(--font-hanken)] text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
                {cycle.name}
              </h1>

              {cycle.description && (
                <p className="text-xs leading-relaxed text-slate-500 sm:text-sm">
                  {cycle.description}
                </p>
              )}
            </div>

            {/* Status Action Buttons */}
            {hasAnyAction && (
              <div className="flex shrink-0 flex-wrap items-center gap-2">
                {hasUpdatePermission && cycle.status === 'DRAFT' && (
                  <>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => setStatusTarget('OPEN')}
                      className="h-9 bg-[#002b6b] px-3.5 text-xs font-semibold text-white shadow-xs hover:bg-[#1a428a]"
                    >
                      <Play className="mr-1.5 size-3.5" /> Mở nhận hồ sơ
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={openEditDialog}
                      className="h-9 px-3 text-xs font-medium"
                    >
                      <Edit className="mr-1.5 size-3.5" /> Chỉnh sửa
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setStatusTarget('SCHEDULED')}
                      className="h-9 px-3 text-xs font-medium"
                    >
                      <Calendar className="mr-1.5 size-3.5" /> Lên lịch
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setStatusTarget('CANCELLED')}
                      className="h-9 border-rose-200 px-3 text-xs font-medium text-rose-700 hover:bg-rose-50"
                    >
                      <XCircle className="mr-1.5 size-3.5" /> Hủy đợt
                    </Button>
                    {canDeleteCycle && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setDeleteAdminReason('');
                          setIsDeleteModalOpen(true);
                        }}
                        className="h-9 border-rose-200 px-3 text-xs font-medium text-rose-700 hover:bg-rose-50"
                      >
                        <Trash2 className="mr-1.5 size-3.5" /> Xóa đợt
                      </Button>
                    )}
                  </>
                )}

                {hasUpdatePermission && cycle.status === 'SCHEDULED' && (
                  <>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => setStatusTarget('OPEN')}
                      className="h-9 bg-[#002b6b] px-3.5 text-xs font-semibold text-white shadow-xs hover:bg-[#1a428a]"
                    >
                      <Play className="mr-1.5 size-3.5" /> Mở nhận ngay
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={openEditDialog}
                      className="h-9 px-3 text-xs font-medium"
                    >
                      <Edit className="mr-1.5 size-3.5" /> Chỉnh sửa
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setStatusTarget('CANCELLED')}
                      className="h-9 border-rose-200 px-3 text-xs font-medium text-rose-700 hover:bg-rose-50"
                    >
                      <XCircle className="mr-1.5 size-3.5" /> Hủy đợt
                    </Button>
                  </>
                )}

                {hasUpdatePermission && cycle.status === 'OPEN' && (
                  <>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => setStatusTarget('CLOSED')}
                      className="h-9 bg-slate-900 px-3.5 text-xs font-semibold text-white shadow-xs hover:bg-slate-800"
                    >
                      <CheckCircle2 className="mr-1.5 size-3.5" /> Đóng nhận hồ sơ
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={openEditDialog}
                      className="h-9 px-3 text-xs font-medium"
                    >
                      <Edit className="mr-1.5 size-3.5" /> Chỉnh sửa / Gia hạn
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setStatusTarget('CANCELLED')}
                      className="h-9 border-rose-200 px-3 text-xs font-medium text-rose-700 hover:bg-rose-50"
                    >
                      <XCircle className="mr-1.5 size-3.5" /> Hủy đợt
                    </Button>
                  </>
                )}

                {hasUpdatePermission && cycle.status === 'CLOSED' && (
                  <>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => setStatusTarget('UNDER_REVIEW')}
                      className="h-9 bg-[#002b6b] px-3.5 text-xs font-semibold text-white shadow-xs hover:bg-[#1a428a]"
                    >
                      <FileCheck className="mr-1.5 size-3.5" /> Bắt đầu xét duyệt
                    </Button>
                    {canReopen && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setStatusTarget('OPEN')}
                        className="h-9 px-3 text-xs font-medium"
                      >
                        <RotateCcw className="mr-1.5 size-3.5" /> Mở lại nhận hồ sơ
                      </Button>
                    )}
                    {canDeleteCycle && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setDeleteAdminReason('');
                          setIsDeleteModalOpen(true);
                        }}
                        className="h-9 border-rose-200 px-3 text-xs font-medium text-rose-700 hover:bg-rose-50"
                      >
                        <Trash2 className="mr-1.5 size-3.5" /> Xóa đợt
                      </Button>
                    )}
                  </>
                )}

                {canFinalizeAndPublish && cycle.status === 'UNDER_REVIEW' && (
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => {
                      setCapacityError(null);
                      setStatusTarget('RESULT_READY');
                    }}
                    className="h-9 bg-[#002b6b] px-3.5 text-xs font-semibold text-white shadow-xs hover:bg-[#1a428a]"
                  >
                    <CheckCircle2 className="mr-1.5 size-3.5" /> Chốt kết quả
                  </Button>
                )}

                {canFinalizeAndPublish && cycle.status === 'RESULT_READY' && (
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => {
                      setCapacityError(null);
                      setStatusTarget('PUBLISHED');
                    }}
                    className="h-9 bg-[#002b6b] px-3.5 text-xs font-semibold text-white shadow-xs hover:bg-[#1a428a]"
                  >
                    <CheckCircle2 className="mr-1.5 size-3.5" /> Công bố kết quả
                  </Button>
                )}

                {canDeleteCycle && cycle.status === 'CANCELLED' && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setDeleteAdminReason('');
                      setIsDeleteModalOpen(true);
                    }}
                    className="h-9 border-rose-200 px-3 text-xs font-medium text-rose-700 hover:bg-rose-50"
                  >
                    <Trash2 className="mr-1.5 size-3.5" /> Xóa đợt
                  </Button>
                )}
              </div>
            )}
          </div>

          {/* Horizontal Stats Bar */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {/* 1. Tổng hồ sơ */}
            <div className="rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-2xs transition-all hover:border-slate-300">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                  Tổng hồ sơ
                </span>
                <FileText className="size-4 text-slate-400" />
              </div>
              <span className="mt-2 block font-mono text-2xl font-bold text-slate-900">
                {stats.total}
              </span>
            </div>

            {/* 2. Chưa nộp */}
            <div className="rounded-xl border border-slate-200/90 bg-slate-50/70 p-3.5 shadow-2xs transition-all hover:border-slate-300">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold tracking-wider text-slate-600 uppercase">
                  Chưa nộp
                </span>
                <Clock className="size-4 text-slate-400" />
              </div>
              <span className="mt-2 block font-mono text-2xl font-bold text-slate-700">
                {stats.awaiting}
              </span>
            </div>

            {/* 3. Chờ duyệt */}
            <div className="rounded-xl border border-blue-200/90 bg-blue-50/50 p-3.5 shadow-2xs transition-all hover:border-blue-300">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold tracking-wider text-blue-700 uppercase">
                  Chờ duyệt
                </span>
                <Clock className="size-4 text-blue-500" />
              </div>
              <span className="mt-2 block font-mono text-2xl font-bold text-blue-700">
                {stats.pending}
              </span>
            </div>

            {/* 3. Đã duyệt đạt */}
            <div className="rounded-xl border border-emerald-200/90 bg-emerald-50/50 p-3.5 shadow-2xs transition-all hover:border-emerald-300">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold tracking-wider text-emerald-700 uppercase">
                  Đã duyệt đạt
                </span>
                <CheckCircle2 className="size-4 text-emerald-500" />
              </div>
              <span className="mt-2 block font-mono text-2xl font-bold text-emerald-700">
                {stats.approved}
              </span>
            </div>

            {/* 4. Cần bổ sung */}
            <div className="rounded-xl border border-amber-200/90 bg-amber-50/50 p-3.5 shadow-2xs transition-all hover:border-amber-300">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold tracking-wider text-amber-700 uppercase">
                  Cần bổ sung
                </span>
                <AlertTriangle className="size-4 text-amber-500" />
              </div>
              <span className="mt-2 block font-mono text-2xl font-bold text-amber-700">
                {stats.supplement}
              </span>
            </div>

            {/* 5. Không đạt */}
            <div className="rounded-xl border border-rose-200/90 bg-rose-50/50 p-3.5 shadow-2xs transition-all hover:border-rose-300">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold tracking-wider text-rose-700 uppercase">
                  Không đạt
                </span>
                <XCircle className="size-4 text-rose-500" />
              </div>
              <span className="mt-2 block font-mono text-2xl font-bold text-rose-700">
                {stats.rejected}
              </span>
            </div>
          </div>

          {/* Mandatory roster preview, before the cycle is opened */}
          {isRosterCycle && cycle.status === 'DRAFT' && (
            <div className="rounded-xl border border-[#d2e1ff] bg-[#f4f7ff] p-4 text-xs">
              <div className="flex items-center gap-2 text-sm font-bold text-[#002b6b]">
                <Users className="size-4" />
                Danh sách sinh viên sẽ được xét duyệt
                {!rosterPreviewQuery.isPending && ` (${rosterPreviewQuery.data?.length ?? 0})`}
              </div>
              {rosterPreviewQuery.isPending ? (
                <p className="mt-2 text-[#434651]">Đang tải danh sách sinh viên...</p>
              ) : rosterPreviewQuery.isError ? (
                <p className="mt-2 text-rose-700">
                  Không tải được danh sách sinh viên. Vui lòng thử lại.
                </p>
              ) : (rosterPreviewQuery.data?.length ?? 0) === 0 ? (
                <p className="mt-2 text-amber-800">
                  Chương trình chưa có sinh viên đang học. Không thể mở đợt xét duyệt bắt buộc.
                </p>
              ) : (
                <>
                  <div className="mt-2 grid max-h-48 gap-1 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3">
                    {rosterPreviewQuery.data?.map((entry) => (
                      <div
                        key={entry.enrollmentId}
                        className="flex items-center justify-between gap-2 rounded-md bg-white px-2.5 py-1.5 text-[#434651]"
                      >
                        <span className="truncate">{entry.studentName ?? entry.studentId}</span>
                        <span className="shrink-0 font-mono text-[11px] text-[#747782]">
                          {entry.studentCode ?? '—'}
                        </span>
                      </div>
                    ))}
                  </div>
                  <p className="mt-2 text-[11px] leading-relaxed text-[#434651]">
                    Toàn bộ sinh viên đang học của chương trình đều thuộc danh sách này và không thể
                    chọn hoặc bỏ từng người. Danh sách được cố định khi đợt được mở lần đầu; sinh
                    viên nhập học sau đó sẽ không được thêm vào.
                  </p>
                </>
              )}
            </div>
          )}

          {/* Timeline & Parameters Information Bar */}
          <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200/80 bg-slate-50/50 p-3.5 text-xs sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-0.5">
              <span className="text-[11px] font-medium text-slate-500">Thời gian nhận hồ sơ:</span>
              <p className="font-semibold text-slate-800">
                {formatDateTime(cycle.applicationStartAt)} →{' '}
                {formatDateTime(cycle.applicationEndAt)}
              </p>
            </div>
            <div className="space-y-0.5">
              <span className="text-[11px] font-medium text-slate-500">Thời gian xét duyệt:</span>
              <p className="font-semibold text-slate-800">
                {formatDateTime(cycle.reviewStartAt)} → {formatDateTime(cycle.reviewEndAt)}
              </p>
            </div>
            <div className="space-y-0.5">
              <span className="text-[11px] font-medium text-slate-500">Chỉ tiêu & Điểm sàn:</span>
              <p className="font-semibold text-slate-800">
                {cycle.quota ? `${cycle.quota} sinh viên` : 'Không giới hạn'} · Sàn:{' '}
                {cycle.minimumRequiredScore ? `${cycle.minimumRequiredScore}đ` : 'Không có'}
              </p>
            </div>
            <div className="space-y-0.5">
              <span className="text-[11px] font-medium text-slate-500">Đối tượng & Hình thức:</span>
              <p className="font-semibold text-slate-800">
                {isRosterCycle
                  ? 'Toàn bộ sinh viên đang học'
                  : `SV Năm ${cycle.eligibleUniversityYear ?? 1}`}{' '}
                ·{' '}
                {cycle.allowPaperSubmission ? 'Có tiếp nhận hồ sơ giấy' : 'Chỉ trực tuyến'}
              </p>
            </div>
          </div>
        </div>

        {/* TAB NAVIGATION: APPLICATIONS vs FORM CANVAS */}
        <div className="flex items-center gap-2 border-b border-slate-200">
          <button
            type="button"
            onClick={() => setActiveCycleTab('APPLICATIONS')}
            className={`flex cursor-pointer items-center gap-2 border-b-2 px-5 py-3 text-xs font-bold transition-all ${
              activeCycleTab === 'APPLICATIONS'
                ? 'border-[#002b6b] text-[#002b6b]'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Users className="size-4" />
            <span>Danh sách hồ sơ xét duyệt</span>
            <span
              className={`ml-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                activeCycleTab === 'APPLICATIONS'
                  ? 'bg-[#002b6b]/10 text-[#002b6b]'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              {applications.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveCycleTab('FORM_CANVAS')}
            className={`flex cursor-pointer items-center gap-2 border-b-2 px-5 py-3 text-xs font-bold transition-all ${
              activeCycleTab === 'FORM_CANVAS'
                ? 'border-[#002b6b] text-[#002b6b]'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <PenTool className="size-4" />
            <span>Mẫu đơn xét tuyển (Canvas)</span>
          </button>
        </div>

        {activeCycleTab === 'APPLICATIONS' ? (
          /* APPLICATIONS TABLE SECTION: FULL WIDTH */
          <section className="w-full">
            {/* Applications Table Card */}
            <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6">
              {/* Header with Title & Action Button */}
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 sm:text-lg">
                    <Users className="size-5 text-[#002b6b]" />
                    Danh sách hồ sơ xét duyệt ({filteredApps.length})
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Thẩm định minh chứng, chấm điểm và phê duyệt hồ sơ trong đợt này
                  </p>
                </div>

                {cycle.allowPaperSubmission && hasUpdatePermission && (
                  <Button
                    type="button"
                    onClick={() => setIsPaperDialogOpen(true)}
                    className="h-9 bg-[#002b6b] px-3.5 text-xs font-semibold text-white shadow-xs hover:bg-[#1a428a]"
                  >
                    <UserPlus className="mr-1.5 size-4" /> Tiếp nhận hồ sơ giấy (Nhập hộ)
                  </Button>
                )}
              </div>

              {/* Toolbar: Search and Filters */}
              <div className="mt-4 grid gap-3 rounded-xl border border-slate-200/80 bg-slate-50/50 p-3 sm:grid-cols-12">
                {/* Search */}
                <div className="relative sm:col-span-6">
                  <Search className="absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Tìm theo MSSV, họ tên sinh viên..."
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-8 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#002b6b] focus:outline-none"
                  />
                </div>

                {/* Status filter */}
                <div className="sm:col-span-3">
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 focus:border-[#002b6b] focus:outline-none"
                  >
                    <option value="ALL">Tất cả trạng thái</option>
                    <option value="AWAITING_SUBMISSION">Chưa nộp</option>
                    <option value="SUBMITTED">Đang chờ duyệt</option>
                    <option value="NEEDS_SUPPLEMENT">Cần bổ sung</option>
                    <option value="APPROVED">Đã duyệt đạt</option>
                    <option value="REJECTED">Không đạt</option>
                  </select>
                </div>

                {/* Submission method filter */}
                <div className="sm:col-span-3">
                  <select
                    value={methodFilter}
                    onChange={(e) => setMethodFilter(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 focus:border-[#002b6b] focus:outline-none"
                  >
                    <option value="ALL">Tất cả hình thức</option>
                    <option value="ONLINE">Trực tuyến</option>
                    <option value="PAPER">Hồ sơ giấy</option>
                  </select>
                </div>
              </div>

              {/* Applications Table */}
              <div className="mt-4">
                {reviewerAppsQuery.isLoading || cycleApplicationsQuery.isLoading ? (
                  <TableSkeleton label="Đang tải danh sách hồ sơ" rows={4} />
                ) : filteredApps.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center">
                    <FileText className="mx-auto size-8 text-slate-400" />
                    <p className="mt-2 text-sm font-semibold text-slate-700">
                      {applications.length === 0
                        ? 'Chưa có hồ sơ nào trong đợt này'
                        : 'Không có hồ sơ nào phù hợp với bộ lọc hiện tại'}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Khi sinh viên nộp hồ sơ trực tuyến hoặc cán bộ ghi nhận đơn giấy, danh sách sẽ
                      hiển thị tại đây.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
                    <table className="w-full min-w-[760px] text-left text-xs">
                      <thead className="border-b border-slate-200 bg-slate-50/80 font-bold tracking-wider text-slate-600 uppercase">
                        <tr>
                          <th className="w-12 px-3.5 py-3 text-center whitespace-nowrap">STT</th>
                          <th className="min-w-[170px] px-3.5 py-3 whitespace-nowrap">Sinh viên</th>
                          <th className="min-w-[120px] px-3.5 py-3 text-center whitespace-nowrap">
                            Hình thức nộp
                          </th>
                          <th className="min-w-[140px] px-3.5 py-3 whitespace-nowrap">
                            Thời điểm nộp
                          </th>
                          <th className="min-w-[110px] px-3.5 py-3 text-center whitespace-nowrap">
                            Điểm tổng kết
                          </th>
                          <th className="min-w-[130px] px-3.5 py-3 text-center whitespace-nowrap">
                            Trạng thái hồ sơ
                          </th>
                          <th className="min-w-[130px] px-3.5 py-3 text-right whitespace-nowrap">
                            Thao tác
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredApps.map((app: any, idx: number) => {
                          const isPaper = app.submissionMethod === 'PAPER';
                          const isPaperReceived = Boolean(app.paperReceivedAt);

                          return (
                            <tr
                              key={app.id}
                              className="cursor-pointer transition-colors hover:bg-slate-50/80"
                              onClick={() => setSelectedAppId(app.id)}
                            >
                              <td className="px-3.5 py-3 text-center font-semibold whitespace-nowrap text-slate-500">
                                {idx + 1}
                              </td>
                              <td className="px-3.5 py-3">
                                <div className="font-bold whitespace-nowrap text-slate-900">
                                  {app.studentName || 'Sinh viên'}
                                </div>
                                <div className="font-mono text-[11px] whitespace-nowrap text-slate-500">
                                  {app.studentCode && app.studentCode !== '—'
                                    ? `MSSV: ${app.studentCode}`
                                    : app.studentId}
                                </div>
                              </td>
                              <td className="px-3.5 py-3 text-center whitespace-nowrap">
                                {isPaper ? (
                                  <div className="inline-flex flex-col items-center gap-0.5">
                                    <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold whitespace-nowrap text-amber-800">
                                      Hồ sơ giấy
                                    </span>
                                    <span className="text-[10px] font-medium text-slate-500">
                                      {isPaperReceived ? '(Đã nhận)' : '(Chờ nộp)'}
                                    </span>
                                  </div>
                                ) : (
                                  <span className="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-[11px] font-bold whitespace-nowrap text-blue-800">
                                    Trực tuyến
                                  </span>
                                )}
                              </td>
                              <td className="px-3.5 py-3 whitespace-nowrap text-slate-600">
                                {formatDateTime(app.submittedAt)}
                              </td>
                              <td className="px-3.5 py-3 text-center whitespace-nowrap">
                                {((app as any).score !== undefined &&
                                  (app as any).score !== null &&
                                  !isNaN(Number((app as any).score))) ||
                                ((app as any).totalScore !== undefined &&
                                  (app as any).totalScore !== null &&
                                  !isNaN(Number((app as any).totalScore))) ? (
                                  <span className="rounded-md bg-blue-50 px-2.5 py-1 font-mono text-xs font-bold text-[#002b6b]">
                                    {Number((app as any).score ?? (app as any).totalScore).toFixed(
                                      2,
                                    )}
                                  </span>
                                ) : (
                                  <span className="text-slate-400">—</span>
                                )}
                              </td>
                              <td className="px-3.5 py-3 text-center whitespace-nowrap">
                                <div className="inline-flex flex-col items-center gap-1">
                                  <span
                                    className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold whitespace-nowrap ${
                                      statusClassNames[app.status] || 'bg-slate-100 text-slate-600'
                                    }`}
                                  >
                                    {statusDisplayNames[app.status] || app.status}
                                  </span>
                                  {app.requiresCriteriaResubmission && (
                                    <span className="rounded border border-orange-200 bg-orange-100 px-2 py-0.5 text-[10px] font-bold whitespace-nowrap text-orange-800">
                                      Cần nộp lại tiêu chí
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="px-3.5 py-3 text-right whitespace-nowrap">
                                <div
                                  className="flex items-center justify-end gap-1.5"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  {isPaper && !isPaperReceived && hasUpdatePermission && (
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="outline"
                                      onClick={() => {
                                        setConfirmApp(app);
                                        setConfirmScanFile(null);
                                        setConfirmAttachmentId(null);
                                        setConfirmNote('');
                                        setIsPaperDialogOpen(true);
                                      }}
                                      className="h-7.5 border-amber-300 bg-amber-50 px-2.5 text-[11px] font-semibold text-amber-900 hover:bg-amber-100"
                                    >
                                      <FileCheck className="mr-1 size-3" /> Xác nhận nhận đơn
                                    </Button>
                                  )}

                                  {app.requiresCriteriaResubmission && hasUpdatePermission && (
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="outline"
                                      onClick={() => {
                                        setPaperStudentCode(
                                          app.studentCode && app.studentCode !== '—'
                                            ? app.studentCode
                                            : '',
                                        );
                                        setIsPaperDialogOpen(true);
                                      }}
                                      className="h-7.5 border-orange-300 bg-orange-50 px-2.5 text-[11px] font-semibold text-orange-900 hover:bg-orange-100"
                                    >
                                      <PenTool className="mr-1 size-3" /> Cập nhật đơn giấy
                                    </Button>
                                  )}

                                  <Button
                                    type="button"
                                    size="sm"
                                    onClick={() => setSelectedAppId(app.id)}
                                    className="h-7.5 bg-[#002b6b] px-2.5 text-[11px] font-semibold text-white shadow-xs hover:bg-[#1a428a]"
                                  >
                                    <Eye className="mr-1 size-3" /> Thẩm định
                                  </Button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </section>
        ) : (
          <ApplicationFormCanvas cycle={cycle} />
        )}

        {/* ========================================================================= */}
        {/* FULL EVALUATION & SCORING WORKSPACE (MODAL / OVERLAY) */}
        {/* ========================================================================= */}
        {selectedAppId && (
          <div className="animate-in fade-in fixed inset-0 z-50 flex flex-col bg-[#f8fafc] text-slate-900 duration-150 select-none">
            {/* Top Workspace Header */}
            <header className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-6 shadow-xs">
              <div className="flex min-w-0 items-center gap-4">
                <button
                  type="button"
                  onClick={() => setSelectedAppId(null)}
                  className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100"
                >
                  <ArrowLeft className="size-4" /> Quay lại danh sách
                </button>
                <div className="h-6 w-px bg-slate-200" />
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    {detail && (
                      <span
                        className={`rounded px-2 py-0.5 text-[10px] font-bold tracking-wider uppercase ${
                          isReadOnly ? 'bg-slate-100 text-slate-700' : 'bg-[#edf3ff] text-[#002b6b]'
                        }`}
                      >
                        {!isReadOnly
                          ? 'THẨM ĐỊNH HỒ SƠ'
                          : isCycleLocked && cycleStatus === 'OPEN'
                            ? 'ĐỢT ĐANG MỞ NHẬN HỒ SƠ (CHỈ XEM)'
                            : isCycleLocked &&
                                (cycleStatus === 'DRAFT' || cycleStatus === 'SCHEDULED')
                              ? 'ĐỢT CHƯA MỞ (CHỈ XEM)'
                              : isEvaluated
                                ? 'HỒ SƠ ĐÃ DUYỆT (CHỈ XEM)'
                                : !canApprove
                                  ? 'CHẾ ĐỘ XEM'
                                  : 'HỒ SƠ ĐÃ KHÓA (CHỈ XEM)'}
                      </span>
                    )}
                    <span className="truncate text-xs font-bold text-slate-800">
                      {detail
                        ? `${detail.studentName} · MSSV: ${detail.studentCode} · Đợt xét tuyển: ${detail.cycleName}`
                        : isPendingDetail
                          ? 'Đang tải hồ sơ...'
                          : 'Lỗi tải hồ sơ'}
                    </span>
                  </div>
                </div>
              </div>
            </header>

            {/* Workspace Body */}
            {isPendingDetail ? (
              <div className="flex flex-1 items-center justify-center">
                <div className="flex flex-col items-center gap-3">
                  <Clock className="size-10 animate-spin text-[#002b6b]" />
                  <span className="text-sm font-semibold text-slate-600">
                    Đang tải chi tiết hồ sơ và minh chứng sinh viên...
                  </span>
                </div>
              </div>
            ) : isErrorDetail || !detail ? (
              <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
                <div className="flex max-w-md flex-col items-center gap-4 rounded-2xl border border-rose-200 bg-white p-8 shadow-xs">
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
              <div className="grid flex-1 grid-cols-1 overflow-hidden xl:grid-cols-[minmax(0,1fr)_380px]">
                {/* LEFT COLUMN: Criteria and Achievements Review */}
                <div className="scrollbar-thin space-y-6 overflow-y-auto p-6">
                  {/* Criteria Cards Section */}
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-bold tracking-wider text-slate-900 uppercase">
                          Danh sách tiêu chí & Minh chứng ({detail?.criteria?.length || 0})
                        </h3>
                        {mandatoryCriteria.length > 0 && (
                          <span className="rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                            {mandatoryCriteria.length} tiêu chí bắt buộc
                          </span>
                        )}
                      </div>
                      <span className="text-xs text-slate-500">
                        Thẩm định minh chứng đính kèm và kiểm tra điểm số theo từng tiêu chí
                      </span>
                    </div>

                    {detail?.criteria?.map((crit: any) => {
                      const item = scoringDetails.items.find(
                        (i: any) => i.criterion.code === crit.code,
                      );
                      const matchedAch = item?.matchedAch;
                      const isCollapsed = collapsedCards[crit.code] ?? false;
                      const currentStatus =
                        (matchedAch && localReviewStatuses[matchedAch.sourceAchievementId]) ||
                        matchedAch?.reviewStatus ||
                        'PENDING';
                      const isSupplementRequested = currentStatus === 'NEEDS_SUPPLEMENT';
                      const snap = matchedAch?.snapshot || {};

                      return (
                        <div
                          key={crit.id || crit.code}
                          className={`overflow-hidden rounded-2xl border bg-white shadow-xs transition-colors ${
                            crit.isMandatory
                              ? 'border-slate-300 ring-1 ring-rose-100'
                              : 'border-slate-200'
                          }`}
                        >
                          {/* Criterion Card Header */}
                          <div
                            onClick={() => toggleCardCollapse(crit.code)}
                            className="flex cursor-pointer items-center justify-between p-4 transition-colors hover:bg-slate-50/80"
                          >
                            <div className="flex items-center gap-3">
                              <span
                                className={`rounded-lg p-2 ${
                                  crit.isMandatory
                                    ? 'bg-rose-50 text-rose-700'
                                    : 'bg-[#e9efff] text-[#002b6b]'
                                }`}
                              >
                                <FileCheck2 className="size-4" />
                              </span>
                              <div>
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
                                <span className="text-[11px] font-semibold text-slate-500">
                                  Điểm tối đa: {crit.maxScore}đ
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center gap-3 sm:gap-4">
                              {/* Evaluation Status Badge */}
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
                                  {currentStatus === 'APPROVED'
                                    ? 'Đã duyệt đạt'
                                    : currentStatus === 'NEEDS_SUPPLEMENT'
                                      ? 'Cần bổ sung'
                                      : currentStatus === 'REJECTED'
                                        ? 'Không đạt'
                                        : 'Chờ thẩm định'}
                                </span>
                              ) : (
                                <span
                                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap ${
                                    crit.isMandatory
                                      ? 'border border-rose-200 bg-rose-50 font-bold text-rose-700'
                                      : 'border border-slate-200 bg-slate-100 text-slate-500'
                                  }`}
                                >
                                  {crit.isMandatory ? 'Thiếu minh chứng' : 'Không nộp'}
                                </span>
                              )}

                              <div className="flex items-center gap-1.5">
                                <span className="text-xs text-slate-500">Điểm:</span>
                                <span className="font-mono text-sm font-bold text-[#002b6b]">
                                  {item?.activeScore.toFixed(2)}đ
                                </span>
                              </div>
                              <button type="button" className="text-slate-400 hover:text-slate-600">
                                {isCollapsed ? (
                                  <ChevronDown className="size-4" />
                                ) : (
                                  <ChevronUp className="size-4" />
                                )}
                              </button>
                            </div>
                          </div>

                          {/* Criterion Body */}
                          {!isCollapsed && (
                            <div className="space-y-4 border-t border-slate-100 p-5">
                              {/* Scoring Controls for this Criterion */}
                              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/80 p-3 text-xs">
                                <div className="flex items-center gap-2">
                                  <Sparkles className="size-4 text-[#002b6b]" />
                                  <span className="font-semibold text-slate-700">
                                    Chế độ chấm điểm:
                                  </span>
                                  <label className="ml-2 inline-flex cursor-pointer items-center gap-1.5">
                                    <input
                                      type="radio"
                                      name={`scoring-mode-${crit.code}`}
                                      checked={autoScoring[crit.code] !== false}
                                      onChange={() =>
                                        setAutoScoring((prev) => ({
                                          ...prev,
                                          [crit.code]: true,
                                        }))
                                      }
                                      disabled={isReadOnly}
                                      className="text-[#002b6b]"
                                    />
                                    <span className="font-medium text-slate-800">
                                      Tự động tính ({item?.autoScore.toFixed(2)}đ)
                                    </span>
                                  </label>
                                  <label className="ml-3 inline-flex cursor-pointer items-center gap-1.5">
                                    <input
                                      type="radio"
                                      name={`scoring-mode-${crit.code}`}
                                      checked={autoScoring[crit.code] === false}
                                      onChange={() =>
                                        setAutoScoring((prev) => ({
                                          ...prev,
                                          [crit.code]: false,
                                        }))
                                      }
                                      disabled={isReadOnly}
                                      className="text-[#002b6b]"
                                    />
                                    <span className="font-medium text-slate-800">
                                      Tùy chỉnh điểm
                                    </span>
                                  </label>
                                </div>

                                {autoScoring[crit.code] === false && (
                                  <div className="flex items-center gap-2">
                                    <span className="text-slate-600">Nhập điểm:</span>
                                    <input
                                      type="number"
                                      min={0}
                                      max={crit.maxScore}
                                      step={0.1}
                                      value={manualScores[crit.code] ?? 0}
                                      onChange={(e) =>
                                        setManualScores((prev) => ({
                                          ...prev,
                                          [crit.code]: Number(e.target.value),
                                        }))
                                      }
                                      disabled={isReadOnly}
                                      className="h-8 w-20 rounded-md border border-slate-300 bg-white px-2 text-xs font-bold text-[#002b6b] focus:border-[#002b6b] focus:outline-none"
                                    />
                                    <span className="text-slate-500">/ {crit.maxScore}đ</span>
                                  </div>
                                )}
                              </div>

                              {/* Student Submission Data for this Criterion */}
                              {!matchedAch ? (
                                <div className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-400">
                                  Sinh viên không nộp minh chứng cho tiêu chí này.
                                </div>
                              ) : (
                                <div className="space-y-4">
                                  {/* Itemized Calculation Details for Custom Criteria */}
                                  {Boolean(
                                    (item?.details && item.details.length > 0) ||
                                    detail.scoreBreakdown?.find(
                                      (b: any) => b.criterionCode === crit.code,
                                    )?.details?.length > 0,
                                  ) && (
                                    <div className="space-y-2 rounded-xl border border-blue-100 bg-blue-50/50 p-3.5">
                                      <div className="flex items-center gap-1.5 text-xs font-bold text-[#002b6b]">
                                        <Sparkles className="size-3.5" />
                                        <span>Chi tiết điểm thành phần:</span>
                                      </div>
                                      <div className="grid gap-2 sm:grid-cols-2">
                                        {(
                                          item?.details ||
                                          detail.scoreBreakdown?.find(
                                            (b: any) => b.criterionCode === crit.code,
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
                                            <span className="font-mono font-bold text-[#002b6b]">
                                              +{d.awardedPoints}đ
                                            </span>
                                          </div>
                                        ))}
                                      </div>
                                    </div>
                                  )}

                                  {/* Snapshot Attributes */}
                                  <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
                                    <span className="block text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                                      Thông tin minh chứng sinh viên khai báo
                                    </span>
                                    <div className="grid gap-3 text-xs sm:grid-cols-2">
                                      {snap.title && (
                                        <div className="sm:col-span-2">
                                          <span className="block text-[11px] font-medium text-slate-500">
                                            Tiêu đề / Tên thành tích:
                                          </span>
                                          <span className="mt-0.5 block font-bold text-slate-900">
                                            {snap.title}
                                          </span>
                                        </div>
                                      )}
                                      {snap.level && (
                                        <div>
                                          <span className="block text-[11px] font-medium text-slate-500">
                                            Cấp độ / Xếp loại:
                                          </span>
                                          <span className="mt-0.5 block font-semibold text-slate-800">
                                            {formatLevel(snap.level)}
                                          </span>
                                        </div>
                                      )}
                                      {snap.numericValue !== undefined &&
                                        snap.numericValue !== null && (
                                          <div>
                                            <span className="block text-[11px] font-medium text-slate-500">
                                              Giá trị số:
                                            </span>
                                            <span className="mt-0.5 block font-mono font-bold text-[#002b6b]">
                                              {snap.numericValue}
                                            </span>
                                          </div>
                                        )}
                                      {snap.attributes &&
                                        Object.entries(snap.attributes).map(([k, v]) => (
                                          <div key={k}>
                                            <span className="block text-[11px] font-medium text-slate-500">
                                              {getFieldLabel(k, achievementTypes)}:
                                            </span>
                                            <span className="mt-0.5 block font-semibold text-slate-800">
                                              {String(v)}
                                            </span>
                                          </div>
                                        ))}
                                    </div>
                                  </div>

                                  {/* Attached Files with Preview & Download */}
                                  <div className="flex flex-wrap items-center gap-3">
                                    <span className="shrink-0 text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                                      Tệp tài liệu minh chứng đính kèm:
                                    </span>
                                    {!snap.files || snap.files.length === 0 ? (
                                      <span className="text-xs text-slate-400 italic">
                                        Không có tệp minh chứng đính kèm.
                                      </span>
                                    ) : (
                                      <div className="flex flex-wrap items-center gap-2">
                                        {snap.files.map((file: any) => {
                                          return (
                                            <div
                                              key={file.fileId}
                                              className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-1.5 text-xs transition-colors hover:bg-slate-100"
                                            >
                                              <div className="flex max-w-[280px] min-w-0 items-center gap-2 sm:max-w-md">
                                                <FileText className="size-4 shrink-0 text-[#002b6b]" />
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
                                                  disabled={loadingPreviewId === file.fileId}
                                                  onClick={() => void handlePreviewFile(file)}
                                                  className="grid size-7 cursor-pointer place-items-center rounded-lg border border-slate-200 bg-white text-[#002b6b] transition-colors hover:bg-[#edf3ff] disabled:opacity-50"
                                                  title="Xem trực tiếp tệp"
                                                >
                                                  {loadingPreviewId === file.fileId ? (
                                                    <LoaderCircle className="size-3.5 animate-spin" />
                                                  ) : (
                                                    <Eye className="size-3.5" />
                                                  )}
                                                </button>
                                                <button
                                                  type="button"
                                                  onClick={() => void handleDownloadFile(file)}
                                                  className="grid size-7 cursor-pointer place-items-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
                                                  title="Tải về"
                                                >
                                                  <Download className="size-3.5" />
                                                </button>
                                              </div>
                                            </div>
                                          );
                                        })}
                                      </div>
                                    )}
                                  </div>

                                  {/* Appraisal Section */}
                                  <div className="border-t border-slate-100 pt-3">
                                    {!isReadOnly ? (
                                      <div className="space-y-2">
                                        <div className="flex flex-wrap items-center gap-3">
                                          <span className="shrink-0 text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                                            Thẩm định minh chứng:
                                          </span>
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
                                                  achId: matchedAch.sourceAchievementId,
                                                  appId: detail.id,
                                                  comment:
                                                    localComments[matchedAch.sourceAchievementId],
                                                  status: newStatus,
                                                });
                                              }
                                            }}
                                            className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold focus:border-[#002b6b] focus:outline-none"
                                          >
                                            <option value="PENDING">Chờ duyệt</option>
                                            <option value="APPROVED">Duyệt đạt</option>
                                            <option value="NEEDS_SUPPLEMENT">
                                              Yêu cầu bổ sung
                                            </option>
                                            <option value="REJECTED">Không đạt</option>
                                          </select>
                                          <span className="text-xs text-slate-500">
                                            {currentStatus === 'APPROVED' &&
                                              'Minh chứng đã được xác nhận hợp lệ.'}
                                          </span>
                                        </div>

                                        {isSupplementRequested && (
                                          <div className="flex flex-col gap-2 pt-1 sm:flex-row sm:items-center">
                                            <input
                                              type="text"
                                              placeholder="Ghi chú lý do / yêu cầu bổ sung cho sinh viên..."
                                              value={
                                                localComments[matchedAch.sourceAchievementId] ?? ''
                                              }
                                              onChange={(e) =>
                                                setLocalComments((prev) => ({
                                                  ...prev,
                                                  [matchedAch.sourceAchievementId]: e.target.value,
                                                }))
                                              }
                                              className="h-9 flex-1 rounded-lg border border-amber-300 bg-amber-50/40 px-3 text-xs focus:border-[#002b6b] focus:outline-none"
                                            />
                                            <Button
                                              type="button"
                                              size="sm"
                                              onClick={() =>
                                                reviewAchievementMutation.mutate({
                                                  achId: matchedAch.sourceAchievementId,
                                                  appId: detail.id,
                                                  comment:
                                                    localComments[matchedAch.sourceAchievementId],
                                                  status: 'NEEDS_SUPPLEMENT',
                                                })
                                              }
                                              disabled={reviewAchievementMutation.isPending}
                                              className="h-9 bg-amber-600 px-3 text-xs font-semibold text-white hover:bg-amber-700"
                                            >
                                              Lưu ghi chú
                                            </Button>
                                          </div>
                                        )}
                                      </div>
                                    ) : (
                                      <div className="flex items-center gap-2 text-xs font-semibold">
                                        <span className="shrink-0 text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                                          Thẩm định minh chứng:
                                        </span>
                                        <span
                                          className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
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
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* RIGHT COLUMN: Score Summary & Decision Panel */}
                <div className="scrollbar-thin space-y-6 overflow-y-auto border-t border-slate-200 bg-slate-50/50 p-6 xl:border-t-0 xl:border-l">
                  {/* Total Score Summary Card */}
                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                    <span className="block text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                      Tổng hợp điểm xét tuyển
                    </span>

                    <div className="mt-4 flex items-baseline justify-between">
                      <span className="text-xs font-semibold text-slate-600">Điểm tổng kết:</span>
                      <span className="font-mono text-3xl font-bold text-[#002b6b]">
                        {scoringDetails.totalScore.toFixed(2)}
                      </span>
                    </div>

                    {cycle.minimumRequiredScore && (
                      <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs">
                        <div className="flex items-center justify-between font-semibold">
                          <span className="text-slate-500">Điểm sàn yêu cầu:</span>
                          <span className="text-slate-800">{cycle.minimumRequiredScore} điểm</span>
                        </div>
                        <div className="mt-1.5 flex items-center gap-1.5 font-bold">
                          {scoringDetails.totalScore >= Number(cycle.minimumRequiredScore) ? (
                            <span className="flex items-center gap-1 text-emerald-700">
                              <CheckCircle2 className="size-3.5" /> Đạt điểm sàn yêu cầu
                            </span>
                          ) : (
                            <span className="flex items-center gap-1 text-rose-700">
                              <XCircle className="size-3.5" /> Dưới điểm sàn yêu cầu
                            </span>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Breakdown table */}
                    <div className="mt-4 space-y-2 border-t border-slate-100 pt-3">
                      <span className="block text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                        Chi tiết theo tiêu chí
                      </span>
                      <div className="space-y-1.5 text-xs">
                        {scoringDetails.items.map((item: any) => (
                          <div
                            key={item.criterion.code}
                            className="flex items-center justify-between gap-2"
                          >
                            <span
                              className="flex min-w-0 items-center gap-1.5 truncate text-slate-600"
                              title={item.criterion.name}
                            >
                              <span className="truncate">{item.criterion.name}</span>
                              {item.criterion.isMandatory && (
                                <span className="py-0.2 shrink-0 rounded border border-rose-200 bg-rose-50 px-1 text-[9px] font-bold text-rose-700 uppercase">
                                  Bắt buộc
                                </span>
                              )}
                            </span>
                            <span className="shrink-0 font-mono font-bold text-slate-900">
                              {item.activeScore.toFixed(2)}đ
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Decision Panel */}
                  <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="block text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                        Quyết định phê duyệt hồ sơ
                      </span>
                    </div>

                    {!isReadOnly ? (
                      <div className="space-y-3">
                        {/* If adjusting, show banner */}
                        {isAdjusting && (
                          <div className="flex items-center justify-between rounded-xl border border-blue-200 bg-blue-50 p-2.5 text-xs text-blue-900">
                            <span className="font-semibold">Đang điều chỉnh kết quả</span>
                            <button
                              type="button"
                              onClick={() => setIsAdjusting(false)}
                              className="text-[11px] font-bold text-blue-700 underline hover:text-blue-900"
                            >
                              Hủy
                            </button>
                          </div>
                        )}

                        {/* Informational / Warning banner */}
                        {hasFailedMandatory ? (
                          <div className="rounded-xl border border-rose-300 bg-rose-50/90 p-3.5 text-xs text-rose-900 shadow-xs">
                            <div className="flex items-start gap-2">
                              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-rose-600" />
                              <div className="space-y-1">
                                <span className="font-bold text-rose-950">
                                  Có tiêu chí bắt buộc không đạt:
                                </span>
                                <p className="text-[11px] leading-relaxed text-rose-800">
                                  Hồ sơ có tiêu chí bắt buộc chưa đạt hoặc thiếu minh chứng. Không
                                  thể &quot;Phê duyệt đạt&quot;. Bạn có thể chọn{' '}
                                  <strong>Không đạt</strong> để kết thúc xét tuyển.
                                </p>
                              </div>
                            </div>
                          </div>
                        ) : hasUnreviewedMandatory ? (
                          <div className="rounded-xl border border-amber-300 bg-amber-50/90 p-3.5 text-xs text-amber-900 shadow-xs">
                            <div className="flex items-start gap-2">
                              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" />
                              <div className="space-y-1">
                                <span className="font-bold text-amber-950">
                                  Chưa thẩm định hết tiêu chí bắt buộc:
                                </span>
                                <p className="text-[11px] leading-relaxed text-amber-800">
                                  Để <strong>Phê duyệt đạt</strong>, cần thẩm định đầy đủ tất cả các
                                  tiêu chí bắt buộc. Nếu hồ sơ không hợp lệ, bạn có thể chọn{' '}
                                  <strong>Không đạt</strong> ngay mà không cần thẩm định tiếp.
                                </p>
                                <div className="space-y-1 pt-1">
                                  <span className="block text-[10px] font-bold text-amber-900 uppercase">
                                    Tiêu chí bắt buộc chưa thẩm định:
                                  </span>
                                  <div className="flex flex-wrap gap-1.5">
                                    {pendingMandatoryCriteria.map((c: any) => (
                                      <button
                                        type="button"
                                        key={c.code}
                                        onClick={() => {
                                          setCollapsedCards((prev) => ({
                                            ...prev,
                                            [c.code]: false,
                                          }));
                                        }}
                                        className="shadow-3xs inline-flex cursor-pointer items-center gap-1 rounded-md border border-amber-300 bg-white px-2 py-0.5 text-[10px] font-bold text-amber-900 hover:bg-amber-100"
                                        title="Bấm để mở tiêu chí này"
                                      >
                                        <span>{c.name}</span>
                                      </button>
                                    ))}
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>
                        ) : null}

                        <label
                          className={`flex items-center gap-2.5 rounded-xl border border-slate-200 p-3 transition-colors ${
                            hasUnreviewedMandatory || hasFailedMandatory
                              ? 'cursor-not-allowed bg-slate-50/70 opacity-60'
                              : 'cursor-pointer hover:bg-slate-50'
                          }`}
                        >
                          <input
                            type="radio"
                            name="app-decision"
                            value="APPROVED"
                            disabled={hasUnreviewedMandatory || hasFailedMandatory}
                            checked={appStatus === 'APPROVED'}
                            onChange={(e) => setAppStatus(e.target.value)}
                            className="text-emerald-600 focus:ring-emerald-500 disabled:opacity-50"
                          />
                          <div>
                            <span className="block text-xs font-bold text-emerald-800">
                              Phê duyệt đạt
                            </span>
                            <span className="text-[11px] text-slate-500">
                              {hasUnreviewedMandatory
                                ? 'Cần thẩm định hết các tiêu chí bắt buộc trước.'
                                : hasFailedMandatory
                                  ? 'Không thể duyệt Đạt do có tiêu chí bắt buộc không đạt hoặc thiếu minh chứng.'
                                  : 'Hồ sơ hợp lệ và đủ điều kiện xét tuyển KSTN.'}
                            </span>
                          </div>
                        </label>

                        <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 p-3 transition-colors hover:bg-slate-50">
                          <input
                            type="radio"
                            name="app-decision"
                            value="NEEDS_SUPPLEMENT"
                            checked={appStatus === 'NEEDS_SUPPLEMENT'}
                            onChange={(e) => setAppStatus(e.target.value)}
                            className="text-amber-600 focus:ring-amber-500"
                          />
                          <div>
                            <span className="block text-xs font-bold text-amber-800">
                              Yêu cầu bổ sung
                            </span>
                            <span className="text-[11px] text-slate-500">
                              Yêu cầu sinh viên tải lại hoặc bổ sung minh chứng.
                            </span>
                          </div>
                        </label>

                        <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 p-3 transition-colors hover:bg-slate-50">
                          <input
                            type="radio"
                            name="app-decision"
                            value="REJECTED"
                            checked={appStatus === 'REJECTED'}
                            onChange={(e) => setAppStatus(e.target.value)}
                            className="text-rose-600 focus:ring-rose-500"
                          />
                          <div>
                            <span className="block text-xs font-bold text-rose-800">Không đạt</span>
                            <span className="text-[11px] text-slate-500">
                              Hồ sơ không đáp ứng điều kiện hoặc tiêu chuẩn KSTN.
                            </span>
                          </div>
                        </label>

                        {(appStatus === 'REJECTED' || appStatus === 'NEEDS_SUPPLEMENT') && (
                          <div>
                            <label
                              className="block text-[11px] font-bold tracking-wider text-slate-500 uppercase"
                              htmlFor="decision-reason"
                            >
                              Lý do {isRosterCycle && <span className="text-rose-600">*</span>}
                            </label>
                            <textarea
                              id="decision-reason"
                              value={decisionReason}
                              onChange={(e) => setDecisionReason(e.target.value)}
                              rows={3}
                              placeholder="Nêu rõ lý do để sinh viên biết cần bổ sung gì hoặc vì sao không đạt..."
                              className="mt-1.5 w-full rounded-xl border border-slate-200 p-3 text-xs focus:border-[#002b6b] focus:outline-none"
                            />
                          </div>
                        )}

                        <Button
                          type="button"
                          onClick={handleSaveEvaluation}
                          disabled={
                            updateAppStatusMutation.isPending ||
                            !appStatus ||
                            (appStatus === 'APPROVED' &&
                              (hasUnreviewedMandatory || hasFailedMandatory))
                          }
                          className="h-10 w-full cursor-pointer bg-[#002b6b] text-xs font-semibold text-white shadow-xs hover:bg-[#1a428a] disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <CheckCircle2 className="mr-1.5 size-4" />
                          {updateAppStatusMutation.isPending
                            ? 'Đang lưu...'
                            : 'Lưu quyết định phê duyệt'}
                        </Button>
                      </div>
                    ) : (
                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2 font-semibold text-slate-700">
                            <Lock className="size-4 text-slate-500" />
                            <span>Trạng thái phê duyệt:</span>
                          </div>
                          {!isCycleLocked && canApprove && (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => setIsAdjusting(true)}
                              className="h-7 border-slate-300 bg-white text-xs font-semibold text-[#002b6b] hover:bg-slate-100"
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
                        {detail?.status === 'REJECTED' && (
                          <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
                            Hồ sơ đã được đánh giá <strong>Không đạt</strong> và đã hoàn tất thẩm
                            định. Nhấn &quot;Điều chỉnh&quot; nếu cần mở lại để sửa quyết định.
                          </p>
                        )}
                        {detail?.status === 'APPROVED' && (
                          <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
                            Hồ sơ đã được <strong>Phê duyệt đạt</strong> và đã hoàn tất thẩm định.
                            Nhấn &quot;Điều chỉnh&quot; nếu cần mở lại.
                          </p>
                        )}
                        {!isEvaluated && isCycleLocked && cycleStatus === 'OPEN' && (
                          <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-[11px] leading-relaxed text-amber-800">
                            Đợt xét duyệt đang mở nhận hồ sơ. Chức năng thẩm định và chấm điểm sẽ mở
                            khi đợt chuyển sang trạng thái <strong>Đang thẩm định</strong>{' '}
                            (UNDER_REVIEW).
                          </p>
                        )}
                        {!isEvaluated &&
                          isCycleLocked &&
                          (cycleStatus === 'DRAFT' || cycleStatus === 'SCHEDULED') && (
                            <p className="mt-2 rounded-lg border border-slate-200 bg-slate-100 p-2.5 text-[11px] leading-relaxed text-slate-600">
                              Đợt xét duyệt chưa bắt đầu hoặc chưa đến giai đoạn thẩm định.
                            </p>
                          )}
                        {!isEvaluated && !isCycleLocked && !canApprove && (
                          <p className="mt-2 rounded-lg border border-slate-200 bg-slate-100 p-2.5 text-[11px] leading-relaxed text-slate-600">
                            Tài khoản hiện tại ở chế độ xem, không có quyền thẩm định và phê duyệt
                            hồ sơ.
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ========================================================================= */}
        {/* FILE PREVIEW LIGHTBOX MODAL */}
        {/* ========================================================================= */}
        {previewFile && (
          <div
            role="dialog"
            aria-modal="true"
            className="animate-in fade-in fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
            onClick={closePreview}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="animate-in zoom-in-95 flex max-h-[100vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
                <div className="flex min-w-0 items-center gap-2">
                  <FileText className="size-4 shrink-0 text-[#002b6b]" />
                  <span className="truncate text-xs font-bold text-slate-800">
                    {previewFile.originalName}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <a
                    href={previewFile.url}
                    download={previewFile.originalName}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    <Download className="size-3.5" /> Tải về
                  </a>
                  <button
                    type="button"
                    onClick={closePreview}
                    className="grid size-8 cursor-pointer place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  >
                    <X className="size-4" />
                  </button>
                </div>
              </div>

              <div className="flex min-h-[400px] flex-1 items-center justify-center overflow-auto bg-slate-100 p-4">
                {previewFile.originalName.toLowerCase().endsWith('.pdf') ? (
                  <iframe
                    src={previewFile.url}
                    title={previewFile.originalName}
                    className="h-[600px] w-full rounded-xl border border-slate-200 bg-white"
                  />
                ) : /\.(jpe?g|png|webp|gif|svg)$/i.test(previewFile.originalName) ? (
                  <img
                    src={previewFile.url}
                    alt={previewFile.originalName}
                    className="max-h-[70vh] rounded-xl object-contain shadow-xs"
                  />
                ) : (
                  <div className="p-8 text-center">
                    <FileText className="mx-auto size-12 text-slate-400" />
                    <p className="mt-2 text-sm font-semibold text-slate-700">
                      Định dạng tệp này không hỗ trợ xem trước trực tiếp.
                    </p>
                    <a
                      href={previewFile.url}
                      download={previewFile.originalName}
                      className="mt-3 inline-flex items-center gap-2 rounded-lg bg-[#002b6b] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1a428a]"
                    >
                      <Download className="size-4" /> Tải về để xem
                    </a>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* PAPER APPLICATION CREATION DIALOG (NHẬP HỘ HỒ SƠ GIẤY) */}
        {/* ========================================================================= */}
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

        {/* ========================================================================= */}
        {/* PAPER RECEIPT CONFIRMATION MODAL */}
        {/* ========================================================================= */}
        {confirmApp && (
          <div
            role="dialog"
            aria-modal="true"
            className="animate-in fade-in fixed inset-0 z-50 flex items-center justify-center bg-[#191c1e]/50 p-4 backdrop-blur-xs"
            onClick={() => setConfirmApp(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="animate-in zoom-in-95 w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-2xl"
            >
              <h3 className="text-base font-bold text-slate-900">
                Xác nhận đã nhận Đơn xin xét tuyển bản giấy
              </h3>
              <p className="text-xs leading-relaxed text-slate-600">
                Xác nhận thí sinh{' '}
                <strong className="font-mono text-slate-900">{confirmApp.studentId}</strong> đã nộp
                bản cứng đơn xin xét tuyển tại Văn phòng Khoa.
              </p>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Tải lên bản scan đơn đã ký (Tùy chọn)
                </label>
                <div className="mt-1.5 flex items-center gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50">
                    <UploadCloud className="size-3.5 text-[#002b6b]" />
                    <span>{confirmScanFile ? confirmScanFile.name : 'Chọn tệp scan'}</span>
                    <input
                      type="file"
                      accept=".pdf,.png,.jpg,.jpeg"
                      onChange={handleConfirmScanUpload}
                      className="hidden"
                    />
                  </label>
                  {isUploadingScan && (
                    <LoaderCircle className="size-4 animate-spin text-[#002b6b]" />
                  )}
                  {confirmAttachmentId && (
                    <span className="text-xs font-semibold text-emerald-700">✓ Đã tải</span>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Ghi chú tiếp nhận
                </label>
                <input
                  type="text"
                  value={confirmNote}
                  onChange={(e) => setConfirmNote(e.target.value)}
                  placeholder="Ghi chú thêm..."
                  className="mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 text-xs focus:border-[#002b6b] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setConfirmApp(null)}
                  disabled={confirmPaperMutation.isPending || isUploadingScan}
                >
                  Hủy
                </Button>
                <Button
                  type="button"
                  onClick={() => void confirmPaperMutation.mutate()}
                  disabled={confirmPaperMutation.isPending || isUploadingScan}
                  className="bg-[#002b6b] text-white hover:bg-[#1a428a]"
                >
                  {confirmPaperMutation.isPending ? 'Đang lưu...' : 'Xác nhận tiếp nhận'}
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* STATUS TRANSITION CONFIRMATION MODAL */}
        {/* ========================================================================= */}
        <ConfirmationModal
          isOpen={Boolean(statusTarget)}
          onClose={() => {
            setStatusTarget(null);
            setCapacityError(null);
          }}
          onConfirm={() => {
            if (statusTarget) {
              statusMutation.mutate(statusTarget);
            }
          }}
          isLoading={statusMutation.isPending}
          variant={statusTarget === 'CANCELLED' || capacityError ? 'danger' : 'warning'}
          title={
            statusTarget === 'OPEN'
              ? 'Mở nhận hồ sơ xét tuyển?'
              : statusTarget === 'CLOSED'
                ? 'Đóng nhận hồ sơ xét tuyển?'
                : statusTarget === 'UNDER_REVIEW'
                  ? 'Bắt đầu xét duyệt hồ sơ?'
                  : statusTarget === 'RESULT_READY'
                    ? 'Chốt kết quả xét duyệt?'
                    : statusTarget === 'PUBLISHED'
                      ? 'Công bố kết quả xét duyệt?'
                      : statusTarget === 'SCHEDULED'
                        ? 'Lên lịch mở đợt xét duyệt?'
                        : 'Hủy đợt xét duyệt này?'
          }
          description={
            statusTarget === 'OPEN'
              ? 'Khi mở đợt, sinh viên đủ điều kiện sẽ có thể đăng ký và nộp hồ sơ xét tuyển.'
              : statusTarget === 'CLOSED'
                ? 'Khi đóng đợt, sinh viên sẽ không thể nộp thêm hồ sơ hoặc chỉnh sửa hồ sơ nữa.'
                : statusTarget === 'UNDER_REVIEW'
                  ? 'Bắt đầu xét duyệt hồ sơ và thẩm định điểm minh chứng.'
                  : statusTarget === 'RESULT_READY'
                    ? 'Sau khi chốt, kết quả duyệt sẽ được khóa cố định. Bạn có thể công bố kết quả chính thức.'
                    : statusTarget === 'PUBLISHED'
                      ? isRosterCycle
                        ? 'Kết quả sẽ được áp dụng cho đúng danh sách đã chốt. Lớp và khóa của sinh viên không thay đổi.'
                        : 'Sinh viên trúng tuyển sẽ được ghi nhận và tự động xếp vào các lớp KSTN còn chỗ.'
                      : statusTarget === 'CANCELLED'
                        ? 'Đợt xét duyệt sẽ bị hủy bỏ và không thể mở lại.'
                        : 'Đợt xét duyệt sẽ chuyển sang trạng thái đã lên lịch.'
          }
          confirmText="Xác nhận thay đổi"
        >
          {capacityError && (
            <div className="mt-3 space-y-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800">
              <div className="flex items-start gap-2 font-semibold">
                <AlertCircle className="mt-0.5 size-4 shrink-0 text-rose-600" />
                <span>{capacityError.message}</span>
              </div>
              {cycle?.programId && (
                <div className="pt-1">
                  <Link
                    href={`/dashboard/programs/${cycle.programId}`}
                    className="inline-flex items-center gap-1.5 font-bold text-[#002b6b] hover:underline"
                  >
                    <span>Đi đến trang Chương trình để cấu hình lớp / sĩ số</span> &rarr;
                  </Link>
                </div>
              )}
            </div>
          )}

          {!capacityError && statusTarget === 'RESULT_READY' && unresolvedAppsCount > 0 && (
            <div
              className={`mt-3 rounded-xl border p-3 text-xs ${
                isRosterCycle
                  ? 'border-rose-200 bg-rose-50 text-rose-800'
                  : 'border-amber-200 bg-amber-50 text-amber-800'
              }`}
            >
              <p>
                Hiện có <strong>{unresolvedAppsCount}</strong> hồ sơ chưa có quyết định Đạt hoặc
                Không đạt.{' '}
                {isRosterCycle
                  ? 'Cần xử lý hết các hồ sơ này trước khi chốt kết quả.'
                  : 'Khi chốt kết quả, các hồ sơ này sẽ tự động chuyển thành "Không đạt".'}
              </p>
            </div>
          )}

          {!capacityError && statusTarget === 'PUBLISHED' && publicationSummaryQuery.data && (
            <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs sm:grid-cols-3">
              {isRosterCycle ? (
                <>
                  <div>
                    <span className="block text-[11px] text-slate-500">
                      {cycle.type === 'COMPLETION' ? 'Hoàn thành' : 'Tiếp tục học'}
                    </span>
                    <strong className="text-sm text-emerald-700">
                      {cycle.type === 'COMPLETION'
                        ? publicationSummaryQuery.data.completedCount
                        : publicationSummaryQuery.data.continuingCount}
                    </strong>
                  </div>
                  <div>
                    <span className="block text-[11px] text-slate-500">Bị loại</span>
                    <strong className="text-sm text-rose-700">
                      {publicationSummaryQuery.data.removedCount}
                    </strong>
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <span className="block text-[11px] text-slate-500">Trúng tuyển</span>
                    <strong className="text-sm text-emerald-700">
                      {publicationSummaryQuery.data.admittedCount}
                    </strong>
                  </div>
                  <div>
                    <span className="block text-[11px] text-slate-500">Không trúng tuyển</span>
                    <strong className="text-sm text-rose-700">
                      {publicationSummaryQuery.data.notAdmittedCount}
                    </strong>
                  </div>
                </>
              )}
              <div>
                <span className="block text-[11px] text-slate-500">Tổng hồ sơ</span>
                <strong className="text-sm text-slate-800">
                  {publicationSummaryQuery.data.totalCount}
                </strong>
              </div>
            </div>
          )}
        </ConfirmationModal>

        {/* ========================================================================= */}
        {/* DELETE CYCLE CONFIRMATION MODAL */}
        {/* ========================================================================= */}
        <ConfirmationModal
          isOpen={isDeleteModalOpen}
          onClose={() => {
            setIsDeleteModalOpen(false);
            setDeleteAdminReason('');
          }}
          onConfirm={() => {
            if (isSystemAdmin && !deleteAdminReason.trim()) {
              notification.error('Vui lòng nhập lý do xóa.');
              return;
            }
            deleteMutation.mutate(isSystemAdmin ? deleteAdminReason.trim() : undefined);
          }}
          isLoading={deleteMutation.isPending}
          variant="danger"
          title="Xóa đợt xét duyệt?"
          description={`Bạn có chắc chắn muốn xóa đợt xét duyệt "${cycle.name}"? Thao tác này không thể hoàn tác.`}
          confirmText="Xác nhận xóa"
        >
          <div className="space-y-3 pt-2">
            <div className="rounded-xl border border-amber-200/80 bg-amber-50/80 p-3.5 text-xs text-amber-900">
              <p className="font-semibold">
                {applications.length > 0
                  ? `Đợt xét tuyển này hiện có ${applications.length} hồ sơ sẽ bị xóa cùng với đợt.`
                  : 'Đợt xét tuyển này hiện chưa có hồ sơ nào.'}
              </p>
              <p className="mt-1 leading-relaxed text-amber-800">
                Thành tích gốc và minh chứng của sinh viên vẫn được bảo lưu an toàn trong hệ thống,
                nhưng sinh viên sẽ phải nộp lại hồ sơ mới nếu tham gia xét tuyển đợt khác.
              </p>
            </div>

            {isSystemAdmin && (
              <div className="space-y-1.5">
                <label
                  htmlFor="delete-cycle-admin-reason"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Lý do xóa (bắt buộc đối với Quản trị hệ thống){' '}
                  <span className="text-rose-600">*</span>
                </label>
                <textarea
                  id="delete-cycle-admin-reason"
                  rows={3}
                  value={deleteAdminReason}
                  onChange={(e) => setDeleteAdminReason(e.target.value)}
                  placeholder="Nhập lý do xóa đợt xét tuyển..."
                  className="w-full rounded-xl border border-slate-200 p-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#002b6b] focus:ring-1 focus:ring-[#002b6b] focus:outline-none"
                />
              </div>
            )}
          </div>
        </ConfirmationModal>

        {/* ========================================================================= */}
        {/* EDIT / EXTENSION MODAL */}
        {/* ========================================================================= */}
        {isEditDialogOpen && (
          <div
            role="dialog"
            aria-modal="true"
            className="animate-in fade-in fixed inset-0 z-50 flex items-center justify-center bg-[#191c1e]/50 p-4 backdrop-blur-xs"
            onClick={() => setIsEditDialogOpen(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="animate-in zoom-in-95 max-h-[90vh] w-full max-w-lg space-y-4 overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
            >
              <h3 className="text-base font-bold text-slate-900">
                Chỉnh sửa / Gia hạn đợt xét tuyển
              </h3>
              <p className="text-xs text-slate-600">
                Cập nhật thời hạn nhận hồ sơ, chỉ tiêu tuyển, mô tả hoặc thay đổi phiên bản bộ tiêu
                chí xét tuyển.
              </p>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Thời hạn kết thúc nhận hồ sơ mới
                </label>
                <input
                  type="datetime-local"
                  value={editApplicationEndAt}
                  onChange={(e) => setEditApplicationEndAt(e.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 text-xs focus:border-[#002b6b] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Chỉ tiêu (SV)</label>
                <input
                  type="number"
                  min={1}
                  value={editQuota}
                  onChange={(e) => setEditQuota(e.target.value)}
                  placeholder="Để trống nếu không giới hạn"
                  className="mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 text-xs focus:border-[#002b6b] focus:outline-none"
                />
              </div>

              {['DRAFT', 'SCHEDULED', 'OPEN'].includes(cycle.status) &&
                availableScoringVersions.length > 0 && (
                  <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/50 p-3.5">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700">
                        Phiên bản bộ tiêu chí xét tuyển
                      </label>
                      <select
                        value={editScoringRuleSetVersionId}
                        onChange={(e) => setEditScoringRuleSetVersionId(e.target.value)}
                        className="mt-1 h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs focus:border-[#002b6b] focus:outline-none"
                      >
                        {availableScoringVersions.map((v) => (
                          <option key={v.id} value={v.id}>
                            Phiên bản v{v.versionNumber}{' '}
                            {v.id === cycle.scoringRuleSetVersionId ? '(Đang áp dụng)' : ''}
                          </option>
                        ))}
                      </select>
                    </div>

                    {editScoringRuleSetVersionId !== cycle.scoringRuleSetVersionId && (
                      <div className="space-y-3 pt-1">
                        <div>
                          <label className="block text-xs font-semibold text-slate-700">
                            Lý do thay đổi bộ tiêu chí <span className="text-rose-600">*</span>
                          </label>
                          <textarea
                            value={editReplacementReason}
                            onChange={(e) => setEditReplacementReason(e.target.value)}
                            rows={2}
                            placeholder="Nhập lý do thay đổi phiên bản tiêu chí xét tuyển..."
                            className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2.5 text-xs focus:border-[#002b6b] focus:outline-none"
                          />
                        </div>

                        {applications.length > 0 && (
                          <div className="space-y-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                            <div className="flex items-start gap-2 font-semibold">
                              <AlertCircle className="mt-0.5 size-4 shrink-0 text-amber-600" />
                              <span>
                                Đợt xét tuyển này hiện có {applications.length} hồ sơ đã đăng ký.
                              </span>
                            </div>
                            <p className="leading-relaxed text-amber-800">
                              Khi thay đổi phiên bản bộ tiêu chí, toàn bộ tiêu chí đã chọn trong các
                              hồ sơ sẽ được đặt lại và chuyển sang trạng thái yêu cầu thí sinh/cán
                              bộ cập nhật lại theo bộ tiêu chí mới.
                            </p>
                            <label className="flex cursor-pointer items-start gap-2 pt-1 font-medium text-slate-800">
                              <input
                                type="checkbox"
                                checked={confirmApplicationReset}
                                onChange={(e) => setConfirmApplicationReset(e.target.checked)}
                                className="mt-0.5 rounded border-slate-300 text-[#002b6b] focus:ring-[#002b6b]"
                              />
                              <span>
                                Tôi hiểu và đồng ý đặt lại lựa chọn tiêu chí của các hồ sơ hiện có
                              </span>
                            </label>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Mô tả / Ghi chú
                </label>
                <textarea
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  rows={3}
                  className="mt-1 w-full rounded-lg border border-slate-300 p-2.5 text-xs focus:border-[#002b6b] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsEditDialogOpen(false)}
                  disabled={editMutation.isPending}
                >
                  Hủy
                </Button>
                <Button
                  type="button"
                  onClick={() => {
                    const isChangingCriteriaVersion =
                      Boolean(editScoringRuleSetVersionId) &&
                      editScoringRuleSetVersionId !== cycle.scoringRuleSetVersionId;

                    if (isChangingCriteriaVersion) {
                      if (!editReplacementReason.trim()) {
                        notification.error('Vui lòng nhập lý do thay đổi bộ tiêu chí.');
                        return;
                      }
                      if (applications.length > 0 && !confirmApplicationReset) {
                        notification.error(
                          'Vui lòng xác nhận đồng ý đặt lại lựa chọn tiêu chí của các hồ sơ hiện có.',
                        );
                        return;
                      }
                    }

                    editMutation.mutate({
                      applicationEndAt: editApplicationEndAt
                        ? new Date(editApplicationEndAt).toISOString()
                        : undefined,
                      description: editDescription.trim() || undefined,
                      quota: editQuota ? Number(editQuota) : undefined,
                      ...(isChangingCriteriaVersion
                        ? {
                            scoringRuleSetVersionId: editScoringRuleSetVersionId,
                            currentScoringRuleSetVersionId: cycle.scoringRuleSetVersionId,
                            replacementReason: editReplacementReason.trim(),
                            confirmApplicationReset,
                          }
                        : {}),
                    });
                  }}
                  disabled={editMutation.isPending}
                  className="bg-[#002b6b] text-white hover:bg-[#1a428a]"
                >
                  {editMutation.isPending ? 'Đang lưu...' : 'Lưu thay đổi'}
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
