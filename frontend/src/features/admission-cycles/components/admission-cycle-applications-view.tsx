'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeft,
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  Edit,
  FileCheck,
  FileCheck2,
  FileText,
  GraduationCap,
  Lock,
  PenTool,
  RotateCcw,
  Search,
  Sparkles,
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
import { KstnApplicationLetterPreview } from '@/features/achievements/components/kstn-application-letter-preview';
import { StudyPlanDocument } from '@/features/achievements/components/study-plan-document';
import type {
  AchievementType,
  StudyPlanData,
} from '@/features/achievements/types/achievement.types';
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
import { apiClient } from '@/features/auth/api/auth.api';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { programsQueryOptions } from '@/features/programs/hooks/programs.queries';
import { previewEvidenceStatusCopy } from '@/features/scoring/utils/preview-evidence-status';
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

interface DisplayAttribute {
  key: string;
  label: string;
  value: string;
}

function getCleanStudentAttributes(
  snap: any,
  criterion?: any,
  typeDefinitions?: AchievementType[],
): DisplayAttribute[] {
  if (!snap) {
    return [];
  }

  const rawAttrs: Record<string, unknown> =
    typeof snap.attributes === 'object' &&
    snap.attributes !== null &&
    !Array.isArray(snap.attributes)
      ? snap.attributes
      : {};

  const schemaFields: Array<{
    code?: string;
    key?: string;
    label: string;
    type?: string;
    options?: Array<{ label: string; value: string }>;
  }> = [];

  if (Array.isArray(criterion?.inputSchema)) {
    for (const f of criterion.inputSchema) {
      schemaFields.push(f);
    }
  }

  if (typeDefinitions && snap.achievementTypeId) {
    const typeDef = typeDefinitions.find(
      (t) => t.id === snap.achievementTypeId || (t as any)._id === snap.achievementTypeId,
    );
    if (typeDef?.attributesSchema) {
      for (const f of typeDef.attributesSchema) {
        schemaFields.push(f as any);
      }
    }
    if (typeDef?.schemas) {
      for (const s of typeDef.schemas) {
        if (s.fields) {
          for (const f of s.fields) {
            schemaFields.push(f as any);
          }
        }
      }
    }
  }

  const results: DisplayAttribute[] = [];
  const processedKeys = new Set<string>();

  for (const field of schemaFields) {
    const fieldKey = (field.code || field.key || '').trim();
    if (!fieldKey || processedKeys.has(fieldKey.toLowerCase())) {
      continue;
    }

    const attrKey = Object.keys(rawAttrs).find((k) => k.toLowerCase() === fieldKey.toLowerCase());
    const rawVal = attrKey ? rawAttrs[attrKey] : undefined;

    if (rawVal === undefined || rawVal === null || rawVal === '') {
      continue;
    }
    processedKeys.add(fieldKey.toLowerCase());

    let displayVal = String(rawVal);
    if (field.options && Array.isArray(field.options)) {
      const matchedOpt = field.options.find(
        (opt) => String(opt.value).toLowerCase() === String(rawVal).toLowerCase(),
      );
      if (matchedOpt?.label) {
        displayVal = matchedOpt.label;
      }
    } else if (typeof rawVal === 'number') {
      displayVal = Number.isInteger(rawVal) ? rawVal.toString() : rawVal.toFixed(2);
    }

    results.push({
      key: fieldKey,
      label: field.label || getFieldLabel(fieldKey, typeDefinitions),
      value: displayVal,
    });
  }

  const systemKeys = new Set([
    'id',
    '_id',
    'title',
    'name',
    'category',
    'issuer',
    'issueddate',
    'expirydate',
    'numericvalue',
    'textvalue',
    'status',
    'achievementtypeid',
    'achievementtypename',
    'attributesschemaversion',
    'criterioninputschema',
    'evidencefiles',
    'files',
    'attributes',
    'createdat',
    'updatedat',
  ]);

  for (const [k, v] of Object.entries(rawAttrs)) {
    if (processedKeys.has(k.toLowerCase()) || systemKeys.has(k.toLowerCase())) {
      continue;
    }
    if (v === undefined || v === null || v === '' || typeof v === 'object') {
      continue;
    }

    results.push({
      key: k,
      label: getFieldLabel(k, typeDefinitions),
      value: String(v),
    });
  }

  return results;
}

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
  const { data: achievementTypes = [] } = useQuery({
    queryFn: getAchievementTypes,
    queryKey: ['achievement-types'],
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

  // Filters and search
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState(initialStatusParam);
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

  const isFilterActive =
    Boolean(searchQuery.trim()) || statusFilter !== 'ALL' || methodFilter !== 'ALL';

  const handleResetFilters = () => {
    setSearchQuery('');
    setStatusFilter('ALL');
    setMethodFilter('ALL');
  };

  // Evaluation & Scoring Workspace State
  const [selectedAppId, setSelectedAppId] = useState<string | null>(null);
  const [previewFile, setPreviewFile] = useState<{
    fileId: string;
    originalName: string;
    url: string;
  } | null>(null);

  // Separate Modal states for Xem đơn xét tuyển and Xem kế hoạch học tập
  const [viewingLetterApp, setViewingLetterApp] = useState<{
    studentName: string;
    studentCode: string;
    applicationForm: any;
    submittedAt?: string | null;
  } | null>(null);

  const [viewingPlanApp, setViewingPlanApp] = useState<{
    studentName: string;
    studentCode: string;
    studyPlan: any;
    submittedAt?: string | null;
  } | null>(null);

  const [loadingDocId, setLoadingDocId] = useState<string | null>(null);

  const handleOpenLetter = async (app: any) => {
    if (app.applicationForm) {
      setViewingLetterApp({
        studentName: app.studentName,
        studentCode: app.studentCode,
        applicationForm: app.applicationForm,
        submittedAt: app.submittedAt,
      });
      return;
    }
    setLoadingDocId(app.id);
    try {
      const details = await getReviewerApplicationDetails(app.id);
      setViewingLetterApp({
        studentName: details.studentName || app.studentName,
        studentCode: details.studentCode || app.studentCode,
        applicationForm: details.applicationForm || {},
        submittedAt: details.submittedAt || app.submittedAt,
      });
    } catch {
      notification.error('Không thể tải thông tin đơn xét tuyển.');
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

  const handlePreviewFile = async (file: { fileId: string; originalName: string }) => {
    try {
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
  const isExpired = Boolean(
    cycle?.applicationEndAt && new Date(cycle.applicationEndAt).getTime() <= Date.now(),
  );
  const isCycleLocked = cycleStatus ? cycleStatus !== 'IN_PROGRESS' || isExpired : isExpired;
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
            onClick={() => setActiveCycleTab('APPLICATIONS')}
            className={`flex cursor-pointer items-center gap-2 border-b-2 px-4 py-2.5 text-xs font-bold transition-all sm:text-sm ${
              activeCycleTab === 'APPLICATIONS'
                ? 'border-accent text-accent'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Users className="size-4" />
            <span>Danh sách hồ sơ xét duyệt</span>
            <span
              className={`ml-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                activeCycleTab === 'APPLICATIONS'
                  ? 'bg-accent/10 text-accent'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              {applications.length}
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
                <div className="relative sm:col-span-2 lg:col-span-6">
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
              </div>
            </section>

            {/* Applications Table View (Minimalist Design Matching Programs) */}
            {reviewerAppsQuery.isLoading || cycleApplicationsQuery.isLoading ? (
              <TableSkeleton rows={5} label="Đang tải danh sách hồ sơ..." />
            ) : filteredApps.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center shadow-xs">
                <FileText className="mx-auto size-10 text-slate-400" />
                <p className="mt-3 text-sm font-semibold text-slate-800">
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
                      {filteredApps.map((app: any, index: number) => {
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
                            </td>

                            {/* Thao tác */}
                            <td className="px-4 py-3.5 text-center whitespace-nowrap">
                              <div
                                className="flex items-center justify-center gap-1"
                                onClick={(e) => e.stopPropagation()}
                              >
                                {isPaper && !isPaperReceived && hasUpdatePermission && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setConfirmApp(app);
                                      setConfirmScanFile(null);
                                      setConfirmAttachmentId(null);
                                      setConfirmNote('');
                                    }}
                                    title="Xác nhận tiếp nhận đơn giấy"
                                    aria-label="Xác nhận tiếp nhận đơn giấy"
                                    className="grid size-8 cursor-pointer place-items-center rounded-lg text-amber-600 transition-colors hover:bg-amber-50 hover:text-amber-800"
                                  >
                                    <FileCheck className="size-4" />
                                  </button>
                                )}

                                {app.requiresCriteriaResubmission && hasUpdatePermission && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setPaperStudentCode(
                                        app.studentCode && app.studentCode !== '—'
                                          ? app.studentCode
                                          : '',
                                      );
                                      setIsPaperDialogOpen(true);
                                    }}
                                    title="Cập nhật đơn giấy"
                                    aria-label="Cập nhật đơn giấy"
                                    className="grid size-8 cursor-pointer place-items-center rounded-lg text-orange-600 transition-colors hover:bg-orange-50 hover:text-orange-800"
                                  >
                                    <PenTool className="size-4" />
                                  </button>
                                )}

                                {/* Xem Hồ sơ xét tuyển (A4 riêng) */}
                                <button
                                  type="button"
                                  onClick={() => void handleOpenLetter(app)}
                                  disabled={loadingDocId === app.id}
                                  title="Xem Hồ sơ xét tuyển (xem riêng)"
                                  aria-label={`Xem hồ sơ xét tuyển ${app.studentName || ''}`}
                                  className="text-accent hover:border-accent/40 hover:bg-accent/5 inline-flex h-7.5 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold transition-colors disabled:opacity-50"
                                >
                                  <FileText className="size-3.5" />
                                  <span>Xem hồ sơ</span>
                                </button>

                                {/* Xem Kế hoạch học tập (A4 riêng) */}
                                <button
                                  type="button"
                                  onClick={() => void handleOpenPlan(app)}
                                  disabled={loadingDocId === app.id}
                                  title="Xem Kế hoạch học tập (xem riêng)"
                                  aria-label={`Xem kế hoạch học tập ${app.studentName || ''}`}
                                  className="inline-flex h-7.5 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-emerald-700 transition-colors hover:border-emerald-300 hover:bg-emerald-50 disabled:opacity-50"
                                >
                                  <GraduationCap className="size-3.5 text-emerald-600" />
                                  <span>Xem kế hoạch học tập</span>
                                </button>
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
                  <span className="font-semibold text-slate-900">{filteredApps.length}</span> /{' '}
                  <span className="font-semibold text-slate-900">{applications.length}</span> hồ sơ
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
            {/* Top Workspace Header */}
            <header className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-6 shadow-2xs">
              <div className="flex min-w-0 items-center gap-4">
                <BackButton onClick={() => setSelectedAppId(null)} title="Quay lại danh sách" />
                <div className="h-6 w-px bg-slate-200" />
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    {detail && (
                      <span
                        className={`rounded px-2 py-0.5 text-[10px] font-bold tracking-wider uppercase ${
                          isReadOnly ? 'bg-slate-100 text-slate-700' : 'bg-accent-soft text-accent'
                        }`}
                      >
                        {!isReadOnly
                          ? 'THẨM ĐỊNH HỒ SƠ'
                          : isCycleLocked && cycleStatus === 'DRAFT'
                            ? 'ĐỢT CHƯA MỞ (CHỈ XEM)'
                            : isCycleLocked && (cycleStatus === 'ENDED' || isExpired)
                              ? 'ĐỢT ĐÃ KẾT THÚC (CHỈ XEM)'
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
                          className={`overflow-hidden rounded-2xl border bg-white shadow-2xs transition-colors ${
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
                                    : 'bg-accent-soft text-accent'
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
                                  {crit.isMandatory ? 'Chưa khai báo (Bắt buộc)' : 'Chưa khai báo'}
                                </span>
                              )}

                              <div className="flex items-center gap-1.5">
                                <span className="text-xs text-slate-500">Điểm:</span>
                                {matchedAch || autoScoring[crit.code] === false ? (
                                  <span className="text-accent font-mono text-sm font-bold">
                                    {item?.activeScore.toFixed(2)}đ
                                  </span>
                                ) : (
                                  <span className="font-mono text-xs text-slate-400 italic">
                                    Chưa khai báo
                                  </span>
                                )}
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
                                  <Sparkles className="text-accent size-4" />
                                  <span className="font-semibold text-slate-700">
                                    Chế độ chấm điểm:
                                  </span>
                                  <label className="ml-2 inline-flex cursor-pointer items-center gap-1.5">
                                    <input
                                      type="radio"
                                      name={`scoring-mode-${crit.code}`}
                                      checked={autoScoring[crit.code] !== false}
                                      onChange={() =>
                                        setAutoScoring((prev) => ({ ...prev, [crit.code]: true }))
                                      }
                                      disabled={isReadOnly}
                                      className="text-accent"
                                    />
                                    <span className="text-slate-700">Tự động</span>
                                  </label>
                                  <label className="ml-2 inline-flex cursor-pointer items-center gap-1.5">
                                    <input
                                      type="radio"
                                      name={`scoring-mode-${crit.code}`}
                                      checked={autoScoring[crit.code] === false}
                                      onChange={() =>
                                        setAutoScoring((prev) => ({ ...prev, [crit.code]: false }))
                                      }
                                      disabled={isReadOnly}
                                      className="text-accent"
                                    />
                                    <span className="text-slate-700">Thủ công</span>
                                  </label>
                                </div>

                                <div className="flex items-center gap-2">
                                  {autoScoring[crit.code] === false ? (
                                    <div className="flex items-center gap-2">
                                      <span className="text-slate-600">Nhập điểm:</span>
                                      <input
                                        type="number"
                                        min={0}
                                        max={crit.maxScore}
                                        step={0.1}
                                        disabled={isReadOnly}
                                        value={
                                          manualScores[crit.code] !== undefined
                                            ? manualScores[crit.code]
                                            : item?.activeScore || 0
                                        }
                                        onChange={(e) => {
                                          const val = Math.min(
                                            crit.maxScore,
                                            Math.max(0, Number(e.target.value) || 0),
                                          );
                                          setManualScores((prev) => ({
                                            ...prev,
                                            [crit.code]: val,
                                          }));
                                        }}
                                        className="text-accent focus:border-accent h-8 w-20 rounded-lg border border-slate-300 bg-white px-2 font-mono text-xs font-bold focus:outline-none"
                                      />
                                      <span className="text-slate-500">/ {crit.maxScore}đ</span>
                                    </div>
                                  ) : (
                                    <div className="text-accent flex items-center gap-1 font-mono text-xs font-bold">
                                      <span>Điểm hệ thống:</span>
                                      {matchedAch ? (
                                        <span>{item?.autoScore.toFixed(2)}đ</span>
                                      ) : (
                                        <span className="font-normal text-slate-400 italic">
                                          Chưa khai báo
                                        </span>
                                      )}
                                      <span className="font-normal text-slate-500">
                                        / {crit.maxScore}đ
                                      </span>
                                    </div>
                                  )}
                                </div>
                              </div>

                              {/* Achievement details if present */}
                              {matchedAch ? (
                                <div className="space-y-3 rounded-xl border border-slate-200/80 bg-slate-50/40 p-4">
                                  <div className="flex items-start justify-between gap-3">
                                    <div>
                                      <h5 className="text-xs font-bold text-slate-900">
                                        {snap.title || snap.name || 'Minh chứng đã nộp'}
                                      </h5>
                                      {snap.category && (
                                        <p className="mt-0.5 text-[11px] text-slate-500">
                                          Danh mục: {snap.category}
                                        </p>
                                      )}
                                    </div>
                                    <span className="rounded border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-medium text-slate-600">
                                      {previewEvidenceStatusCopy(currentStatus)}
                                    </span>
                                  </div>

                                  {/* Clean Student Attributes */}
                                  <div className="grid gap-2 text-xs sm:grid-cols-2">
                                    {getCleanStudentAttributes(snap, crit, achievementTypes).map(
                                      (attr) => (
                                        <div
                                          key={attr.key}
                                          className="flex items-center justify-between"
                                        >
                                          <span className="text-slate-500">{attr.label}:</span>
                                          <span className="font-semibold text-slate-800">
                                            {attr.value}
                                          </span>
                                        </div>
                                      ),
                                    )}
                                  </div>

                                  {/* Evidence Files */}
                                  {(matchedAch.files?.length > 0 ||
                                    snap.evidenceFiles?.length > 0) && (
                                    <div className="mt-3 border-t border-slate-200/70 pt-3">
                                      <span className="block text-[11px] font-bold text-slate-700">
                                        Tệp minh chứng đính kèm:
                                      </span>
                                      <div className="mt-2 flex flex-wrap gap-2">
                                        {(matchedAch.files || snap.evidenceFiles || []).map(
                                          (file: any) => (
                                            <div
                                              key={file.fileId || file.id}
                                              className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs"
                                            >
                                              <FileText className="text-accent size-3.5" />
                                              <span className="max-w-[180px] truncate text-[11px] font-medium text-slate-700">
                                                {file.originalName || file.name || 'Tệp đính kèm'}
                                              </span>
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  handlePreviewFile({
                                                    fileId: file.fileId || file.id,
                                                    originalName:
                                                      file.originalName ||
                                                      file.name ||
                                                      'minh-chung',
                                                  })
                                                }
                                                className="text-accent cursor-pointer hover:underline"
                                              >
                                                Xem
                                              </button>
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  handleDownloadFile({
                                                    fileId: file.fileId || file.id,
                                                    originalName:
                                                      file.originalName ||
                                                      file.name ||
                                                      'minh-chung',
                                                  })
                                                }
                                                className="cursor-pointer text-slate-500 hover:text-slate-800"
                                              >
                                                <Download className="size-3" />
                                              </button>
                                            </div>
                                          ),
                                        )}
                                      </div>
                                    </div>
                                  )}

                                  {/* Review Status Selector & Comments */}
                                  {!isReadOnly && (
                                    <div className="mt-4 space-y-3 rounded-xl border border-slate-200 bg-white p-3.5">
                                      <div className="flex flex-wrap items-center justify-between gap-2">
                                        <label className="text-xs font-bold text-slate-800">
                                          Thẩm định minh chứng này:
                                        </label>
                                        <div className="flex items-center gap-1.5">
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setLocalReviewStatuses((prev) => ({
                                                ...prev,
                                                [matchedAch.sourceAchievementId]: 'APPROVED',
                                              }));
                                              reviewAchievementMutation.mutate({
                                                achId: matchedAch.sourceAchievementId,
                                                appId: detail.id,
                                                comment:
                                                  localComments[matchedAch.sourceAchievementId],
                                                status: 'APPROVED',
                                              });
                                            }}
                                            className={`cursor-pointer rounded-lg px-2.5 py-1 text-xs font-semibold transition-all ${
                                              currentStatus === 'APPROVED'
                                                ? 'bg-emerald-600 text-white'
                                                : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-emerald-50 hover:text-emerald-700'
                                            }`}
                                          >
                                            Hợp lệ (Đạt)
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setLocalReviewStatuses((prev) => ({
                                                ...prev,
                                                [matchedAch.sourceAchievementId]:
                                                  'NEEDS_SUPPLEMENT',
                                              }));
                                              reviewAchievementMutation.mutate({
                                                achId: matchedAch.sourceAchievementId,
                                                appId: detail.id,
                                                comment:
                                                  localComments[matchedAch.sourceAchievementId],
                                                status: 'NEEDS_SUPPLEMENT',
                                              });
                                            }}
                                            className={`cursor-pointer rounded-lg px-2.5 py-1 text-xs font-semibold transition-all ${
                                              isSupplementRequested
                                                ? 'bg-amber-500 text-white'
                                                : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-amber-50 hover:text-amber-700'
                                            }`}
                                          >
                                            Cần bổ sung
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setLocalReviewStatuses((prev) => ({
                                                ...prev,
                                                [matchedAch.sourceAchievementId]: 'REJECTED',
                                              }));
                                              reviewAchievementMutation.mutate({
                                                achId: matchedAch.sourceAchievementId,
                                                appId: detail.id,
                                                comment:
                                                  localComments[matchedAch.sourceAchievementId],
                                                status: 'REJECTED',
                                              });
                                            }}
                                            className={`cursor-pointer rounded-lg px-2.5 py-1 text-xs font-semibold transition-all ${
                                              currentStatus === 'REJECTED'
                                                ? 'bg-rose-600 text-white'
                                                : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-rose-50 hover:text-rose-700'
                                            }`}
                                          >
                                            Không hợp lệ
                                          </button>
                                        </div>
                                      </div>

                                      <div>
                                        <input
                                          type="text"
                                          value={
                                            localComments[matchedAch.sourceAchievementId] ?? ''
                                          }
                                          onChange={(e) =>
                                            setLocalComments((prev) => ({
                                              ...prev,
                                              [matchedAch.sourceAchievementId]: e.target.value,
                                            }))
                                          }
                                          onBlur={() => {
                                            if (
                                              localComments[matchedAch.sourceAchievementId] !==
                                              matchedAch.reviewerComment
                                            ) {
                                              reviewAchievementMutation.mutate({
                                                achId: matchedAch.sourceAchievementId,
                                                appId: detail.id,
                                                comment:
                                                  localComments[matchedAch.sourceAchievementId],
                                                status: currentStatus,
                                              });
                                            }
                                          }}
                                          placeholder="Nhập ghi chú phản hồi cho sinh viên..."
                                          className="focus:border-accent h-8 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-800 outline-none"
                                        />
                                      </div>
                                    </div>
                                  )}
                                </div>
                              ) : (
                                <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/50 p-4 text-center">
                                  <p className="text-xs text-slate-500">
                                    Sinh viên chưa khai báo minh chứng cho tiêu chí này.
                                  </p>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* RIGHT COLUMN: Candidate Phụ lục 1 Summary & Final Decision */}
                <div className="flex scrollbar-thin flex-col justify-between border-t border-slate-200 bg-white p-6 xl:border-t-0 xl:border-l">
                  <div className="space-y-5">
                    {/* Student Snapshot Summary */}
                    <div>
                      <h4 className="text-xs font-bold tracking-wider text-slate-900 uppercase">
                        Thông tin ứng viên (Phụ lục 1)
                      </h4>
                      <div className="mt-3 space-y-2 rounded-xl border border-slate-200/80 bg-slate-50/60 p-3.5 text-xs">
                        <div className="flex justify-between">
                          <span className="text-slate-500">Họ và tên:</span>
                          <span className="font-bold text-slate-900">{detail.studentName}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">MSSV:</span>
                          <span className="font-mono font-bold text-slate-900">
                            {detail.studentCode}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Ngành:</span>
                          <span className="font-medium text-slate-800">
                            {detail.majorName || '—'}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Lớp khóa:</span>
                          <span className="font-medium text-slate-800">
                            {detail.className || '—'}
                          </span>
                        </div>
                        {detail.applicationForm?.gpa !== undefined && (
                          <div className="flex justify-between">
                            <span className="text-slate-500">Điểm GPA:</span>
                            <span className="text-accent font-mono font-bold">
                              {detail.applicationForm.gpa}
                            </span>
                          </div>
                        )}
                        {detail.applicationForm?.conductScore !== undefined && (
                          <div className="flex justify-between">
                            <span className="text-slate-500">Điểm rèn luyện:</span>
                            <span className="font-mono font-bold text-slate-900">
                              {detail.applicationForm.conductScore}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Total Score Summary */}
                    <div className="bg-accent-soft rounded-xl border border-blue-200 p-4 text-center">
                      <span className="text-accent text-xs font-bold tracking-wider uppercase">
                        Hệ thống chấm
                      </span>
                      <div className="text-accent mt-1 font-mono text-3xl font-extrabold">
                        {scoringDetails.totalScore.toFixed(2)}đ
                      </div>
                      <p className="mt-1 text-[11px] text-slate-500">
                        {scoringDetails.items.filter((i: any) => !i.isAuto).length > 0
                          ? 'Đã áp dụng điều chỉnh điểm thủ công'
                          : 'Tính điểm hoàn toàn tự động'}
                      </p>
                    </div>

                    {/* Decision Selector */}
                    {!isReadOnly ? (
                      <div className="space-y-4">
                        <div>
                          <label className="block text-xs font-bold text-slate-800">
                            QUYẾT ĐỊNH PHÊ DUYỆT <span className="text-rose-600">*</span>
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
                          <label className="block text-xs font-semibold text-slate-700">
                            LÝ DO / GHI CHÚ QUYẾT ĐỊNH
                          </label>
                          <textarea
                            value={decisionReason}
                            onChange={(e) => setDecisionReason(e.target.value)}
                            rows={3}
                            placeholder="Nhập lý do phê duyệt hoặc yêu cầu sinh viên bổ sung..."
                            className="focus:border-accent mt-1.5 w-full rounded-lg border border-slate-200 p-2.5 text-xs text-slate-900 focus:outline-none"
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
                          className="bg-accent hover:bg-accent-strong h-10 w-full cursor-pointer text-xs font-semibold text-white shadow-2xs disabled:cursor-not-allowed disabled:opacity-50"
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

        {/* FILE PREVIEW LIGHTBOX */}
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
                  <FileText className="text-accent size-4 shrink-0" />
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
                    className="max-h-[70vh] rounded-xl object-contain shadow-2xs"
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
                    achievements={[]}
                    applicationForm={viewingLetterApp.applicationForm as any}
                    cycle={
                      {
                        ...cycle,
                        criteria: (cycle as any)?.criteria?.length
                          ? (cycle as any).criteria
                          : detail?.criteria || [],
                      } as any
                    }
                    selections={{}}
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
