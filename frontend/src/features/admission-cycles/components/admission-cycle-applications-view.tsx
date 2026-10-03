'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeft,
  Award,
  CheckCircle2,
  Clock,
  Edit,
  ExternalLink,
  Eye,
  FileCheck,
  FileCheck2,
  FileText,
  GraduationCap,
  Lock,
  MoreVertical,
  PenTool,
  RotateCcw,
  Search,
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
  type ApplicationReviewDecision,
  enrollReviewerApplication,
  getCycleCriteriaAppraisal,
  getReviewerApplicationDetails,
  getReviewerApplications,
  updateReviewerApplicationStatus,
  uploadAchievementAttachment,
} from '@/features/achievements/api/achievements.api';
import { KstnApplicationLetterPreview } from '@/features/achievements/components/kstn-application-letter-preview';
import { StudyPlanDocument } from '@/features/achievements/components/study-plan-document';
import type { StudyPlanData } from '@/features/achievements/types/achievement.types';
import {
  admissionCycleErrorMessage,
  confirmPaperApplication,
} from '@/features/admission-cycles/api/admission-cycles.api';
import { ApplicationFormCanvas } from '@/features/admission-cycles/components/application-form-canvas';
import { CriteriaAppraisalTableView } from '@/features/admission-cycles/components/criteria-appraisal-table-view';
import { PaperApplicationDialog } from '@/features/admission-cycles/components/paper-application-dialog';
import {
  admissionCycleQueryKeys,
  admissionCycleQueryOptions,
  cycleApplicationsQueryOptions,
} from '@/features/admission-cycles/hooks/admission-cycles.queries';
import {
  type CycleApplicationSummary,
  isRosterCycleType,
} from '@/features/admission-cycles/types/admission-cycle.types';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { programsQueryOptions } from '@/features/programs/hooks/programs.queries';
import {
  EVIDENCE_REVIEW_RESULT_KEY,
  openEvidenceReviewTab,
} from '@/features/scoring/utils/evidence-review-tab';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification } from '@/lib/notification';
import { formatDateTime } from '@/lib/utils';

const statusDisplayNames: Record<string, string> = {
  APPROVED: 'Đã duyệt',
  AWAITING_SUBMISSION: 'Chưa nộp',
  DRAFT: 'Bản nháp',
  NEEDS_SUPPLEMENT: 'Cần bổ sung',
  PENDING: 'Đang chờ duyệt',
  PUBLISHED: 'Đã kết thúc',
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
  PUBLISHED: 'bg-accent-soft text-accent border border-accent-line',
  REJECTED: 'bg-rose-50 text-rose-800 border border-rose-200',
  SCORED: 'bg-emerald-50 text-emerald-800 border border-emerald-200',
  SUBMITTED: 'bg-amber-50 text-amber-800 border border-amber-200',
  UNDER_REVIEW: 'bg-blue-50 text-blue-800 border border-blue-200',
};

// Hồ sơ đã có quyết định duyệt (đạt / không đạt / cần bổ sung) thì qua tab "Đã duyệt".
const DECIDED_APPLICATION_STATUSES = new Set(['APPROVED', 'REJECTED', 'NEEDS_SUPPLEMENT']);

export function AdmissionCycleApplicationsView() {
  const router = useRouter();
  const params = useParams();
  const queryClient = useQueryClient();
  const cycleId = (params?.cycleId as string) || '';

  const { canRead, canUpdate, canApprove: canApproveRbac } = useRbac();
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
  // Dữ liệu thẩm định theo tiêu chí (chung cache với tab thẩm định) để biết
  // hồ sơ nào đã duyệt hết và hợp lệ hết.
  const criteriaAppraisalQuery = useQuery({
    enabled: hasReadPermission && Boolean(cycleId),
    queryFn: () => getCycleCriteriaAppraisal(cycleId),
    queryKey: ['reviewer', 'cycle-criteria-appraisal', cycleId],
  });

  // Hồ sơ đủ điều kiện cho vào lớp: đã nộp ít nhất 1 tiêu chí, mọi tiêu chí
  // đã nộp đều Hợp lệ (APPROVED), và mọi tiêu chí bắt buộc đều đã nộp.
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

  const [admitApp, setAdmitApp] = useState<any | null>(null);
  const admitMutation = useMutation({
    mutationFn: (app: any) => enrollReviewerApplication(app.id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['reviewer', 'applications', cycleId] });
      void queryClient.invalidateQueries({
        queryKey: admissionCycleQueryKeys.applications(cycleId),
      });
      void queryClient.invalidateQueries({
        queryKey: ['reviewer', 'cycle-criteria-appraisal', cycleId],
      });
      notification.success('Đã cho sinh viên vào lớp.');
      setAdmitApp(null);
    },
    onError: (err) => {
      notification.error(admissionCycleErrorMessage(err));
    },
  });

  const [isBulkAdmitOpen, setIsBulkAdmitOpen] = useState(false);
  const bulkAdmitMutation = useMutation({
    mutationFn: async (apps: any[]) => {
      const settled = await Promise.allSettled(
        apps.map((app) => enrollReviewerApplication(app.id)),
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
        notification.success(`Đã cho ${succeeded} sinh viên đạt vào lớp.`);
      } else if (succeeded === 0) {
        notification.error('Không thể cho sinh viên vào lớp. Vui lòng thử lại.');
      } else {
        notification.warning(
          `Đã cho ${succeeded}/${total} sinh viên vào lớp, ${failed} hồ sơ thất bại.`,
        );
      }
      setIsBulkAdmitOpen(false);
    },
    onError: (err) => {
      notification.error(admissionCycleErrorMessage(err));
    },
  });

  const cycle = cycleQuery.data;
  const program = programsQuery.data?.find((p) => p.id === cycle?.programId);
  const isRosterCycle = cycle ? isRosterCycleType(cycle.type) : false;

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

  const searchParams = useSearchParams();
  const tabParam = searchParams.get('tab');
  const initialStatusParam = searchParams.get('status') || 'ALL';

  const [activeCycleTab, setActiveCycleTab] = useState<
    'APPLICATIONS' | 'CRITERIA_APPRAISAL' | 'FORM_CANVAS'
  >(() => {
    return tabParam === 'template' || tabParam === 'canvas'
      ? 'FORM_CANVAS'
      : tabParam === 'criteria'
        ? 'CRITERIA_APPRAISAL'
        : 'APPLICATIONS';
  });

  useEffect(() => {
    if (tabParam === 'template' || tabParam === 'canvas') {
      setActiveCycleTab('FORM_CANVAS');
    } else if (tabParam === 'criteria') {
      setActiveCycleTab('CRITERIA_APPRAISAL');
    }
  }, [tabParam]);

  const appTabParam = searchParams.get('appTab');
  // Tab con trong danh sách hồ sơ: chờ duyệt / đã duyệt + lọc kết quả ở tab đã duyệt.
  const [appListTab, setAppListTab] = useState<'PENDING' | 'DECIDED'>('PENDING');

  useEffect(() => {
    if (appTabParam === 'decided') {
      setActiveCycleTab('APPLICATIONS');
      setAppListTab('DECIDED');
    }
  }, [appTabParam]);

  // Filters and search
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState(initialStatusParam);
  const [methodFilter, setMethodFilter] = useState('ALL');
  const [outcomeFilter, setOutcomeFilter] = useState<'ALL' | 'PASSED' | 'RESUBMIT'>('ALL');

  // Hồ sơ đã có quyết định thì qua tab "Đã duyệt", còn lại ở "Chờ duyệt".
  const pendingApplications = useMemo(
    () => applications.filter((app: any) => !DECIDED_APPLICATION_STATUSES.has(app.status)),
    [applications],
  );
  const decidedApplications = useMemo(
    () => applications.filter((app: any) => DECIDED_APPLICATION_STATUSES.has(app.status)),
    [applications],
  );

  const matchesBaseFilters = (app: any) => {
    const matchesSearch =
      !searchQuery.trim() ||
      app.studentName?.toLowerCase().includes(searchQuery.toLowerCase().trim()) ||
      app.studentCode?.toLowerCase().includes(searchQuery.toLowerCase().trim()) ||
      app.studentId?.toLowerCase().includes(searchQuery.toLowerCase().trim());

    const matchesStatus =
      statusFilter === 'ALL' ||
      (statusFilter === 'SUBMITTED' && (app.status === 'SUBMITTED' || app.status === 'PENDING')) ||
      app.status === statusFilter;

    const matchesMethod = methodFilter === 'ALL' || app.submissionMethod === methodFilter;

    return matchesSearch && matchesStatus && matchesMethod;
  };

  // Kết quả ở tab đã duyệt: Đạt = đủ điều kiện vào lớp; Nộp lại = cần nộp lại minh chứng.
  const matchesOutcome = (app: any) => {
    if (outcomeFilter === 'PASSED') {
      return readyForClassIds.has(app.id);
    }
    if (outcomeFilter === 'RESUBMIT') {
      return Boolean(app.requiresCriteriaResubmission) || app.status === 'NEEDS_SUPPLEMENT';
    }
    return true;
  };

  const sortByReadyForClass = (list: any[]) =>
    [...list].sort(
      (a: any, b: any) => Number(readyForClassIds.has(b.id)) - Number(readyForClassIds.has(a.id)),
    );

  const filteredPendingApps = useMemo(
    () => sortByReadyForClass(pendingApplications.filter(matchesBaseFilters)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [pendingApplications, searchQuery, statusFilter, methodFilter, readyForClassIds],
  );
  const filteredDecidedApps = useMemo(
    () =>
      sortByReadyForClass(
        decidedApplications.filter((app: any) => matchesBaseFilters(app) && matchesOutcome(app)),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [decidedApplications, searchQuery, statusFilter, methodFilter, outcomeFilter, readyForClassIds],
  );

  const tabSourceApps = appListTab === 'PENDING' ? pendingApplications : decidedApplications;
  const visibleApps = appListTab === 'PENDING' ? filteredPendingApps : filteredDecidedApps;

  // Cho vào lớp là bước riêng sau duyệt đạt: sinh viên đạt (mọi tiêu chí đã
  // nộp đều Hợp lệ + đủ tiêu chí bắt buộc), hồ sơ đã duyệt đạt và chưa vào lớp.
  const canAdmitApp = (app: any) =>
    readyForClassIds.has(app.id) &&
    canApprove &&
    app.status === 'APPROVED' &&
    !app.enrolled;

  // Các sinh viên đạt điều kiện để cho vào lớp hàng loạt (theo tab + bộ lọc
  // đang hiển thị, áp dụng cho cả tab chờ duyệt lẫn tab đã duyệt).
  const bulkAdmitTargets = useMemo(
    () => visibleApps.filter((app: any) => canAdmitApp(app)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [visibleApps, readyForClassIds, canApprove],
  );

  const isFilterActive =
    Boolean(searchQuery.trim()) ||
    statusFilter !== 'ALL' ||
    methodFilter !== 'ALL' ||
    outcomeFilter !== 'ALL';

  const handleResetFilters = () => {
    setSearchQuery('');
    setStatusFilter('ALL');
    setMethodFilter('ALL');
    setOutcomeFilter('ALL');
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
  const cycleStatus = detail?.cycleStatus || cycle?.status;
  const isExpired = Boolean(
    cycle?.applicationEndAt && new Date(cycle.applicationEndAt).getTime() <= Date.now(),
  );
  const isCycleLocked = cycleStatus ? cycleStatus !== 'IN_PROGRESS' || isExpired : isExpired;
  const isReadOnly = isCycleLocked || (isEvaluated && !isAdjusting) || !canApprove;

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
      <main className="bg-bg text-fg mt-16 flex min-h-[calc(100dvh-4rem)] flex-col justify-center py-6 transition-[padding-left] duration-200 sm:py-8 lg:pl-[var(--sidebar-width)]">
        <div className="mx-auto w-full max-w-[1360px] px-4 sm:px-6 lg:px-8">
          <CardGridSkeleton count={2} label="Đang tải danh sách hồ sơ ứng tuyển..." />
        </div>
      </main>
    );
  }

  if (!cycle) {
    return (
      <main className="bg-bg text-fg mt-16 flex min-h-[calc(100dvh-4rem)] flex-col justify-center py-6 transition-[padding-left] duration-200 sm:py-8 lg:pl-[var(--sidebar-width)]">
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
    <main className="bg-bg text-fg min-h-dvh pb-24 transition-[padding-left] duration-200 lg:pb-12 lg:pl-[var(--sidebar-width)]">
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
            <BackButton fallbackUrl={`/dashboard/admission-cycles/${cycleId}`} />

            {cycle.allowPaperSubmission && hasUpdatePermission && (
              <Button
                type="button"
                onClick={() => {
                  setPaperStudentCode('');
                  setIsPaperDialogOpen(true);
                }}
                className="bg-accent hover:bg-accent-strong h-9 px-3.5 text-xs font-semibold text-white shadow-2xs sm:text-sm"
              >
                <UserPlus className="mr-1.5 size-4" /> Tiếp nhận hồ sơ giấy
              </Button>
            )}
          </div>
        </div>

        {/* Tab Selection */}
        <div className="flex items-center gap-2 border-b border-slate-200">
          <button
            type="button"
            onClick={() => {
              setActiveCycleTab('APPLICATIONS');
              setAppListTab('PENDING');
            }}
            className={`flex cursor-pointer items-center gap-2 border-b-2 px-4 py-2.5 text-xs font-bold transition-all sm:text-sm ${
              activeCycleTab === 'APPLICATIONS' && appListTab === 'PENDING'
                ? 'border-accent text-accent'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Users className="size-4" />
            <span>Chờ duyệt</span>
            <span
              className={`ml-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                activeCycleTab === 'APPLICATIONS' && appListTab === 'PENDING'
                  ? 'bg-accent/10 text-accent'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              {pendingApplications.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveCycleTab('APPLICATIONS');
              setAppListTab('DECIDED');
            }}
            className={`flex cursor-pointer items-center gap-2 border-b-2 px-4 py-2.5 text-xs font-bold transition-all sm:text-sm ${
              activeCycleTab === 'APPLICATIONS' && appListTab === 'DECIDED'
                ? 'border-accent text-accent'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <CheckCircle2 className="size-4" />
            <span>Đã duyệt</span>
            <span
              className={`ml-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                activeCycleTab === 'APPLICATIONS' && appListTab === 'DECIDED'
                  ? 'bg-accent/10 text-accent'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              {decidedApplications.length}
            </span>
          </button>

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
            <span>Thẩm định theo tiêu chí</span>
            <span className="ml-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
              Bảng điểm
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveCycleTab('FORM_CANVAS')}
            className={`flex cursor-pointer items-center gap-2 border-b-2 px-4 py-2.5 text-xs font-bold transition-all sm:text-sm ${
              activeCycleTab === 'FORM_CANVAS'
                ? 'border-accent text-accent'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <PenTool className="size-4" />
            <span>Mẫu đơn xét tuyển (Canvas)</span>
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

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
                {/* Search Input */}
                <div
                  className={`relative sm:col-span-2 ${appListTab === 'DECIDED' ? 'lg:col-span-3' : 'lg:col-span-6'}`}
                >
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

                {/* Status Select */}
                <div className="lg:col-span-3">
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    aria-label="Lọc theo trạng thái"
                    className="focus:border-accent h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 outline-none"
                  >
                    <option value="ALL">Tất cả trạng thái</option>
                    <option value="AWAITING_SUBMISSION">Chưa nộp</option>
                    <option value="SUBMITTED">Đang chờ duyệt</option>
                    <option value="UNDER_REVIEW">Đang thẩm định</option>
                    <option value="SCORED">Đã chấm điểm</option>
                    <option value="NEEDS_SUPPLEMENT">Cần bổ sung</option>
                    <option value="APPROVED">Đã duyệt đạt</option>
                    <option value="REJECTED">Không đạt</option>
                  </select>
                </div>

                {/* Method Select */}
                <div className="lg:col-span-3">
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

                {/* Outcome Select (chỉ ở tab Đã duyệt) */}
                {appListTab === 'DECIDED' && (
                  <div className="lg:col-span-3">
                    <select
                      value={outcomeFilter}
                      onChange={(e) =>
                        setOutcomeFilter(e.target.value as 'ALL' | 'PASSED' | 'RESUBMIT')
                      }
                      aria-label="Lọc theo kết quả duyệt"
                      className="focus:border-accent h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 outline-none"
                    >
                      <option value="ALL">Tất cả kết quả</option>
                      <option value="PASSED">Đạt — đủ điều kiện vào lớp</option>
                      <option value="RESUBMIT">Cần nộp lại minh chứng</option>
                    </select>
                  </div>
                )}
              </div>
            </section>

            {/* Nút cho nhanh toàn bộ sinh viên đạt vào lớp (cả 2 tab) */}
            {canApprove && bulkAdmitTargets.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200/80 bg-emerald-50/70 px-4 py-2.5">
                <p className="text-xs text-emerald-900">
                  Có <strong>{bulkAdmitTargets.length}</strong> sinh viên đã duyệt đạt nhưng chưa
                  vào lớp trong danh sách đang hiển thị. Cho tất cả vào lớp cùng lúc.
                </p>
                <button
                  type="button"
                  onClick={() => setIsBulkAdmitOpen(true)}
                  className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-semibold whitespace-nowrap text-white transition-colors hover:bg-emerald-700"
                >
                  <UserPlus className="size-3.5" />
                  Cho sinh viên đạt vào lớp
                </button>
              </div>
            )}

            {/* Applications Table View (Minimalist Design Matching Programs) */}
            {reviewerAppsQuery.isLoading || cycleApplicationsQuery.isLoading ? (
              <TableSkeleton rows={5} label="Đang tải danh sách hồ sơ..." />
            ) : visibleApps.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center shadow-xs">
                <FileText className="mx-auto size-10 text-slate-400" />
                <p className="mt-3 text-sm font-semibold text-slate-800">
                  {tabSourceApps.length === 0
                    ? appListTab === 'PENDING'
                      ? 'Chưa có hồ sơ nào chờ duyệt'
                      : 'Chưa có hồ sơ nào được duyệt'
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
                          Sinh viên
                        </th>
                        <th scope="col" className="w-36 px-4 py-3.5 text-center">
                          Hình thức nộp
                        </th>
                        <th scope="col" className="w-44 px-4 py-3.5 text-center">
                          Thời điểm nộp
                        </th>
                        <th scope="col" className="w-40 px-4 py-3.5 text-center">
                          Hệ thống chấm
                        </th>
                        <th scope="col" className="w-44 px-4 py-3.5 text-center">
                          Trạng thái hồ sơ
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
                        const scoreValue =
                          ((app as any).score !== undefined &&
                            (app as any).score !== null &&
                            !isNaN(Number((app as any).score))) ||
                          ((app as any).totalScore !== undefined &&
                            (app as any).totalScore !== null &&
                            !isNaN(Number((app as any).totalScore)))
                            ? Number((app as any).score ?? (app as any).totalScore).toFixed(2)
                            : null;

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

                            {/* Điểm tổng kết */}
                            <td className="px-4 py-3.5 text-center whitespace-nowrap">
                              {scoreValue !== null ? (
                                <span className="text-accent rounded-md bg-blue-50 px-2.5 py-1 font-mono text-xs font-bold">
                                  {scoreValue}
                                </span>
                              ) : (
                                <span className="text-slate-400">—</span>
                              )}
                            </td>

                            {/* Trạng thái hồ sơ */}
                            <td className="px-4 py-3.5 text-center whitespace-nowrap">
                              <div className="inline-flex flex-col items-center gap-1">
                                {app.enrolled ? (
                                  <span className="inline-block rounded-full border border-emerald-200 bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                                    Đã vào lớp
                                  </span>
                                ) : (
                                  <span
                                    className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                      statusClassNames[app.status] ||
                                      'border border-slate-200 bg-slate-100 text-slate-600'
                                    }`}
                                  >
                                    {statusDisplayNames[app.status] || app.status}
                                  </span>
                                )}
                                {app.requiresCriteriaResubmission && (
                                  <span className="rounded border border-orange-200 bg-orange-100 px-2 py-0.5 text-[10px] font-semibold text-orange-800">
                                    Cần nộp lại tiêu chí
                                  </span>
                                )}
                              </div>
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

                                    {canAdmitApp(app) && (
                                      <>
                                        <DropdownMenuSeparator />
                                        <DropdownMenuItem onClick={() => setAdmitApp(app)}>
                                          <UserPlus className="size-3.5 text-emerald-600" />
                                          <span>Cho vào lớp</span>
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

                {/* Table Bottom Summary */}
                <div className="border-t border-slate-100 bg-slate-50/50 px-4 py-3 text-right text-xs text-slate-500">
                  Hiển thị{' '}
                  <span className="font-semibold text-slate-900">{visibleApps.length}</span> /{' '}
                  <span className="font-semibold text-slate-900">{tabSourceApps.length}</span> hồ sơ
                </div>
              </div>
            )}
          </div>
        ) : activeCycleTab === 'CRITERIA_APPRAISAL' ? (
          <CriteriaAppraisalTableView cycleId={cycleId} cycle={cycle} canApprove={canApprove} />
        ) : (
          <ApplicationFormCanvas cycle={cycle} />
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
                      <strong className="text-slate-700"> Hợp lệ / Yêu cầu nộp lại</strong>. Quay
                      lại tab này, trạng thái từng tiêu chí sẽ tự cập nhật; cuối cùng bấm duyệt ở
                      cuối màn hình để hoàn tất.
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
                            <option value="APPROVED">Phê duyệt đạt</option>
                            <option value="NEEDS_SUPPLEMENT">Yêu cầu bổ sung hồ sơ</option>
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
                          {!isCycleLocked && canApprove && (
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

        {/* ADMIT TO CLASS CONFIRMATION MODAL */}
        <ConfirmationModal
          isOpen={Boolean(admitApp)}
          onClose={() => setAdmitApp(null)}
          onConfirm={() => admitApp && admitMutation.mutate(admitApp)}
          isLoading={admitMutation.isPending}
          title="Cho sinh viên vào lớp"
          description={`Xác nhận cho sinh viên ${admitApp?.studentName || ''} (MSSV: ${admitApp?.studentCode || ''}) vào lớp tài năng? Sinh viên sẽ được gán nhãn đã vào lớp.`}
          confirmText="Cho vào lớp"
          cancelText="Hủy"
        />

        {/* BULK ADMIT TO CLASS CONFIRMATION MODAL */}
        <ConfirmationModal
          isOpen={isBulkAdmitOpen}
          onClose={() => setIsBulkAdmitOpen(false)}
          onConfirm={() => bulkAdmitMutation.mutate(bulkAdmitTargets)}
          isLoading={bulkAdmitMutation.isPending}
          title="Cho sinh viên vào lớp"
          description={`Xác nhận cho ${bulkAdmitTargets.length} sinh viên đã duyệt đạt vào lớp tài năng?`}
          confirmText="Cho vào lớp"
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
      </div>
    </main>
  );
}
