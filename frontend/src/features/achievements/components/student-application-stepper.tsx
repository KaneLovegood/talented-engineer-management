'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  CalendarRange,
  ChevronUp,
  Clock,
  Download,
  Eye,
  FileText,
  LoaderCircle,
  NotebookPen,
  Pencil,
  Printer,
  RotateCcw,
  Save,
  Send,
  Trash2,
  User,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import React, { useEffect, useMemo, useReducer, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import { FilePreviewModal, type PreviewFile } from '@/components/ui/file-preview-modal';
import { PageHeader } from '@/components/ui/page-header';
import { ApplicationSkeleton } from '@/components/ui/skeleton';
import {
  reapplyApplication,
  saveApplicationDraft,
  submitApplication,
  uploadAchievementAttachment,
  withdrawApplication,
} from '@/features/achievements/api/achievements.api';
import {
  AchievementSelector,
  isAchievementMatchingCriterion,
} from '@/features/achievements/components/achievement-selector';
import {
  type ApplicationFormData,
  ApplicationFormFields,
} from '@/features/achievements/components/application-form-fields';
import { CriterionScoringRulesView } from '@/features/achievements/components/criterion-scoring-rules-view';
import { KstnApplicationLetterPreview } from '@/features/achievements/components/kstn-application-letter-preview';
import { StudyPlanDocument } from '@/features/achievements/components/study-plan-document';
import { StudyPlanForm } from '@/features/achievements/components/study-plan-form';
import {
  achievementQueryKeys,
  admissionCycleQueryOptions,
  applicationFormPrefillQueryOptions,
  myAchievementsQueryOptions,
  myApplicationByIdQueryOptions,
  myApplicationQueryOptions,
} from '@/features/achievements/hooks/achievements.queries';
import { preferApplicationAchievementSnapshots } from '@/features/achievements/lib/application-achievement-snapshots';
import {
  describeResubmissionImpact,
  invalidatedImpactLines,
  type ResubmissionImpactLine,
} from '@/features/achievements/lib/application-resubmission';
import { includeHistoricalApplicationCriteria } from '@/features/achievements/lib/historical-application-criteria';
import { applyEmptyFormDefaults } from '@/features/achievements/lib/student-application-prefill';
import {
  achievementResubmitBadge,
  blockedReasonMessage,
  deriveStudentApplicationState,
  resubmissionBadge,
} from '@/features/achievements/lib/student-application-state';
import {
  type ApplicationValidationIssue,
  findBlockingIssueForStep,
  findFirstBlockingIssue,
  validateApplicationSteps,
} from '@/features/achievements/lib/student-application-validation';
import {
  canShowRejectedReapplyAction,
  shouldShowApplicationCriteriaPanel,
  shouldValidateApplicationStep,
} from '@/features/achievements/lib/student-application-view-policy';
import type {
  ApplicationFormPrefillResponse,
  StudentAchievement,
  StudentApplication,
  StudyPlanData,
  SubmitApplicationInput,
} from '@/features/achievements/types/achievement.types';
import { isAchievementBelowFloor } from '@/features/achievements/utils/criterion-floor';
import { exportApplicationAndStudyPlanPdf } from '@/features/achievements/utils/export-application-pdf';
import { IntakePausedBadge } from '@/features/admission-cycles/components/admission-cycle-status-badge';
import { criterionReviewStatusLabel } from '@/features/admission-cycles/lib/review-status-vocabulary';
import { apiClient } from '@/features/auth/api/auth.api';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { myProfileQueryOptions } from '@/features/programs/hooks/programs.queries';
import {
  consumePendingCriterionSelections,
  CRITERION_PENDING_SELECTION_KEY,
} from '@/features/scoring/utils/criterion-preview';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification } from '@/lib/notification';

/**
 * Fallback values for empty form fields, in the order they are consulted: what
 * the prefill endpoint resolved, then the student's own profile. Callers only
 * apply these to fields the student has not filled in.
 */
function collectPrefillDefaults(input: {
  prefill: ApplicationFormPrefillResponse | null;
  studentProfile: {
    className?: string | null;
    dateOfBirth?: string | null;
    phone?: string | null;
    placeOfBirth?: string | null;
    specialization?: string | null;
  } | null;
}): Partial<ApplicationFormData> {
  const { prefill, studentProfile } = input;
  const defaults: Partial<ApplicationFormData> = {};
  if (prefill) {
    for (const [key, field] of Object.entries(prefill)) {
      if (field?.value !== null && field?.value !== undefined) {
        (defaults as Record<string, unknown>)[key] = field.value;
      }
    }
  }
  const fromProfile: Array<[keyof ApplicationFormData, string | null | undefined]> = [
    ['className', studentProfile?.className],
    ['phone', studentProfile?.phone],
    ['dateOfBirth', studentProfile?.dateOfBirth],
    ['placeOfBirth', studentProfile?.placeOfBirth],
    ['specialization', studentProfile?.specialization],
  ];
  for (const [key, value] of fromProfile) {
    if (!defaults[key] && value?.trim()) {
      (defaults as Record<string, unknown>)[key] = value.trim();
    }
  }
  // Khi đợt tuyển gán ngành "Kỹ thuật phần mềm" hoặc sinh viên học lớp DHKTPM thì
  // theo cơ cấu đào tạo: Ngành là "Công nghệ thông tin", Chuyên ngành là "Kỹ thuật phần mềm".
  if (
    (defaults.majorName === 'Kỹ thuật phần mềm' || defaults.className?.includes('KTPM')) &&
    !defaults.specialization
  ) {
    defaults.majorName = 'Công nghệ thông tin';
    defaults.specialization = 'Kỹ thuật phần mềm';
  }
  return defaults;
}

/**
 * Rebuilds a displayable achievement from the snapshot frozen into an application
 * link, so evidence keeps its shape even when the student deleted the original.
 */
function achievementFromSnapshot(id: string, item: Record<string, unknown>): StudentAchievement {
  const snapshot = (item.snapshot ?? {}) as Record<string, unknown>;
  const files = (snapshot.files ?? []) as Array<Record<string, unknown>>;
  return {
    achievementType: {
      attributesSchema: [],
      code: '',
      description: '',
      id: (snapshot.achievementTypeId as string) ?? '',
      name: (snapshot.achievementTypeName as string) ?? 'Thành tích',
    },
    achievementYear: (snapshot.achievementYear as number | null) ?? null,
    attributes: (snapshot.attributes as Record<string, unknown>) ?? {},
    attributesSchemaVersion: snapshot.attributesSchemaVersion as number | undefined,
    createdAt: '',
    evidence: files.map((file, index) => ({
      documentType: '',
      fileId: (file.fileId as string) ?? '',
      id: `${id}-file-${index}`,
      mimeType: '',
      originalName: (file.originalName as string) ?? '',
      sizeBytes: 0,
      verificationStatus: 'PENDING',
    })),
    id,
    issuedDate: (snapshot.issuedDate as string) ?? '',
    issuer: (snapshot.issuer as string) ?? '',
    level: (snapshot.level as string | null) ?? null,
    locked: true,
    numericValue: (snapshot.numericValue as number | null) ?? null,
    reviewerComment: (item.reviewerComment as string | null) ?? null,
    sourceFlow: 'MANUAL',
    status: (item.reviewStatus as StudentAchievement['status']) ?? 'PENDING',
    textValue: (snapshot.textValue as string | null) ?? null,
    title: (snapshot.title as string) ?? 'Thành tích',
    updatedAt: '',
  };
}

type ApplicationStep = 1 | 2 | 3 | 4;

interface ApplicationScreenState {
  applicationForm: Partial<ApplicationFormData>;
  studyPlan: StudyPlanData;
  initialized: boolean;
  message: { error: boolean; text: string } | null;
  selections: Record<string, string[]>;
  step: ApplicationStep;
  submissionMethod: 'ONLINE' | 'PAPER';
}

export interface StudentApplicationStepperProps {
  achievements: StudentAchievement[];
  /**
   * Opens one exact attempt read-only. Without it the screen loads the current
   * attempt of the cycle, which is the only one that may be edited or submitted.
   */
  applicationId?: string;
  backButton?: React.ReactNode;
  cycleId: string;
  initialTab?: 'CRITERIA_INFO' | 'APPLY_STEPPER';
  onApplicationChanged: () => Promise<void>;
}

export interface CachedApplicationDraft {
  applicationForm?: Partial<ApplicationFormData>;
  selections?: Record<string, string[]>;
  step?: ApplicationStep;
  studyPlan?: StudyPlanData;
  submissionMethod?: 'ONLINE' | 'PAPER';
  savedAt?: number;
}

type ApplicationScreenAction =
  | {
      application: StudentApplication;
      cachedDraft?: CachedApplicationDraft | null;
      type: 'initialize';
    }
  | { criterionCode: string; ids: string[]; type: 'select' }
  | { criterionCode: string; ids: string[]; type: 'merge_select' }
  | { field: keyof ApplicationFormData; type: 'form_field'; value: unknown }
  | { form: Partial<ApplicationFormData>; type: 'form_prefill' }
  | { plan: StudyPlanData; type: 'study_plan' }
  | { message: ApplicationScreenState['message']; type: 'message' }
  | { step: ApplicationStep; type: 'step' };

const initialScreenState: ApplicationScreenState = {
  applicationForm: {},
  studyPlan: {
    programName: '',
    academicYear: '',
    cohortCode: '',
    studyGoals: '',
    items: [],
  },
  initialized: false,
  message: null,
  selections: {},
  step: 1,
  submissionMethod: 'ONLINE',
};

function applicationScreenReducer(
  state: ApplicationScreenState,
  action: ApplicationScreenAction,
): ApplicationScreenState {
  switch (action.type) {
    case 'initialize': {
      const app = action.application;
      const serverPlan = app.studyPlan;
      const cached = action.cachedDraft;

      const baseForm = (app.applicationForm ??
        state.applicationForm) as Partial<ApplicationFormData>;
      const mergedForm = cached?.applicationForm
        ? { ...baseForm, ...cached.applicationForm }
        : baseForm;

      const serverSelections = Object.fromEntries(
        (app.selections ?? []).map((item) => [item.criterionCode, item.achievementIds]),
      );
      const mergedSelections = cached?.selections
        ? { ...serverSelections, ...cached.selections }
        : serverSelections;

      const basePlan: StudyPlanData = {
        ...state.studyPlan,
        ...(serverPlan ?? {}),
        items: Array.isArray(serverPlan?.items) ? serverPlan.items : [],
      };
      const mergedPlan: StudyPlanData = cached?.studyPlan
        ? {
            ...basePlan,
            ...cached.studyPlan,
            items:
              Array.isArray(cached.studyPlan.items) && cached.studyPlan.items.length > 0
                ? cached.studyPlan.items
                : basePlan.items,
          }
        : basePlan;

      return {
        ...state,
        applicationForm: mergedForm as Record<string, unknown>,
        initialized: true,
        selections: mergedSelections,
        studyPlan: mergedPlan,
        submissionMethod: cached?.submissionMethod ?? app.submissionMethod ?? 'ONLINE',
      };
    }
    case 'form_prefill': {
      // Late prefill must never overwrite what the student already typed.
      const merged = applyEmptyFormDefaults(state.applicationForm, action.form);
      if (merged === state.applicationForm) {
        return state;
      }
      return { ...state, applicationForm: merged };
    }
    case 'form_field':
      return {
        ...state,
        applicationForm: {
          ...state.applicationForm,
          [action.field]: action.value,
        },
      };
    case 'study_plan':
      return {
        ...state,
        studyPlan: {
          ...action.plan,
          items: Array.isArray(action.plan?.items) ? action.plan.items : [],
        },
      };
    case 'message':
      return { ...state, message: action.message };
    case 'select':
      return {
        ...state,
        selections: {
          ...state.selections,
          [action.criterionCode]: action.ids,
        },
      };
    case 'merge_select': {
      // Chỉ cộng thêm id mới (từ tab nộp minh chứng), không bao giờ xóa lựa chọn hiện có.
      const previous = state.selections[action.criterionCode] ?? [];
      const next = [...previous, ...action.ids.filter((id) => !previous.includes(id))];
      if (next.length === previous.length) {
        return state;
      }
      return {
        ...state,
        selections: {
          ...state.selections,
          [action.criterionCode]: next,
        },
      };
    }
    case 'step':
      return { ...state, step: Math.max(1, Math.min(4, action.step)) as ApplicationStep };
  }
}

const STEP_LABELS = [
  'Xác nhận thông tin',
  'Chọn thành tích',
  'Kế hoạch học tập',
  'Kiểm tra và nộp',
];

export const STEP_ID_BY_NUMBER: Record<ApplicationStep, string> = {
  1: 'personal-info',
  2: 'achievements',
  3: 'study-plan',
  4: 'review-submit',
};

export const STEP_NUMBER_BY_ID: Record<string, ApplicationStep> = {
  'personal-info': 1,
  achievements: 2,
  'study-plan': 3,
  'review-submit': 4,
};

export const STEP_LABEL_BY_ID: Record<string, string> = {
  'personal-info': 'Xác nhận thông tin',
  achievements: 'Chọn thành tích',
  'study-plan': 'Kế hoạch học tập',
  'review-submit': 'Kiểm tra và nộp',
};

export function StudentApplicationStepper({
  applicationId,
  backButton,
  cycleId,
  achievements,
  initialTab = 'CRITERIA_INFO',
  onApplicationChanged,
}: StudentApplicationStepperProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const isHistory = Boolean(applicationId);
  const cycleQuery = useQuery(admissionCycleQueryOptions(cycleId));
  const currentApplicationQuery = useQuery(myApplicationQueryOptions(cycleId, !isHistory));
  const historyApplicationQuery = useQuery(
    myApplicationByIdQueryOptions(applicationId ?? '', isHistory),
  );
  const applicationQuery = isHistory ? historyApplicationQuery : currentApplicationQuery;
  const prefillQuery = useQuery(applicationFormPrefillQueryOptions(cycleId));
  const myAchievementsQuery = useQuery(myAchievementsQueryOptions(true));
  const profileQuery = useQuery(myProfileQueryOptions(true));
  const { user } = useRbac();
  const rawAchievements = myAchievementsQuery.data ?? achievements;
  const studentProfile = profileQuery.data ?? null;

  const draftCacheKey = useMemo(
    () => (cycleId ? `kstn_draft_cache_${cycleId}_${user?.id ?? 'me'}` : null),
    [cycleId, user?.id],
  );

  const hasPhone = Boolean(studentProfile?.phone?.trim());
  const hasDob = Boolean(studentProfile?.dateOfBirth?.trim());
  const hasClass = Boolean(studentProfile?.className?.trim());
  const isProfileComplete = hasPhone && hasDob && hasClass;

  const [screen, dispatch] = useReducer(applicationScreenReducer, initialScreenState);
  const [activeTab, setActiveTab] = useState<'CRITERIA_INFO' | 'APPLY_STEPPER'>(initialTab);
  const [expandedCriteria, setExpandedCriteria] = useState<Record<string, boolean>>({});
  // Trạng thái mở/rút gọn riêng cho mục xem lại ở bước 4 (mặc định gọn).
  const [reviewExpanded, setReviewExpanded] = useState<Record<string, boolean>>({});
  const [showFormErrors, setShowFormErrors] = useState(false);
  const [isSubmittingApplication, setIsSubmittingApplication] = useState(false);
  // Sinh viên sửa hồ sơ ĐÃ nộp để nộp lại: mặc định vẫn chỉ xem, chỉ mở
  // sửa khi bấm nút "Chỉnh sửa hồ sơ" (giảng viên sẽ thấy nhãn "Nộp lại").
  const [editingSubmitted, setEditingSubmitted] = useState(false);
  // Thành tích đã có kết quả được chủ động chọn duyệt lại (kể cả không sửa).
  const [explicitResubmitIds, setExplicitResubmitIds] = useState<string[]>([]);
  // Modal xác nhận trước nộp khi có kết quả duyệt bị mất hiệu lực.
  const [showResubmitConfirm, setShowResubmitConfirm] = useState(false);
  const [confirmImpact, setConfirmImpact] = useState<ResubmissionImpactLine[]>([]);
  const [showWithdrawConfirm, setShowWithdrawConfirm] = useState(false);

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  const cycle = cycleQuery.data ?? null;
  const application = applicationQuery.data ?? null;

  const effectiveAchievements = useMemo(() => {
    const snapshotItems = (application?.selections ?? []).flatMap(
      (selection) => selection.items ?? [],
    );
    if (isHistory) {
      return preferApplicationAchievementSnapshots({
        fromSnapshot: achievementFromSnapshot,
        items: snapshotItems,
        rawAchievements,
      });
    }
    const list: StudentAchievement[] = [...rawAchievements];
    const knownIds = new Set(list.map((achievement) => achievement.id));
    for (const selection of application?.selections ?? []) {
      for (const item of selection.items ?? []) {
        const id = (item.sourceAchievementId as string) ?? (item.id as string);
        if (!id || knownIds.has(id)) {
          continue;
        }
        knownIds.add(id);
        // A snapshot the student no longer owns is still listed, so a submitted
        // application never loses its evidence from the reviewer screen.
        list.push(achievementFromSnapshot(id, item));
      }
    }
    return list;
  }, [application?.selections, isHistory, rawAchievements]);
  const applicationCriteria = useMemo(
    () =>
      cycle
        ? isHistory
          ? includeHistoricalApplicationCriteria(cycle.criteria, application?.selections ?? [])
          : cycle.criteria
        : [],
    [application?.selections, cycle, isHistory],
  );

  const prefill = prefillQuery.data ?? null;
  const { applicationForm, message, selections, step, studyPlan, submissionMethod } = screen;
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [pdfPreviewFile, setPdfPreviewFile] = useState<PreviewFile | null>(null);
  // Tài liệu đang xem trước ở bước kiểm tra: chỉ hiện 1 lá đơn tại 1 thời điểm.
  const [previewDoc, setPreviewDoc] = useState<'LETTER' | 'STUDY_PLAN'>('LETTER');

  const viewState = useMemo(
    () =>
      cycle
        ? deriveStudentApplicationState({
            application,
            cycle,
            now: Date.now(),
            profileComplete: isProfileComplete,
          })
        : null,
    [application, cycle, isProfileComplete],
  );

  // Opening a past attempt is read-only no matter what its status allows.
  const isDraftRecord = application?.status === 'DRAFT';
  const baseReadOnly = viewState ? viewState.readOnly || (isHistory && !isDraftRecord) : false;
  // Hồ sơ đã nộp (chờ duyệt/bổ sung/đạt/không đạt) được mở sửa để nộp lại trên
  // cùng hồ sơ khi backend cho phép. Mặc định vẫn chỉ xem cho tới khi bấm sửa.
  const canEditSubmitted = Boolean(
    viewState?.canEdit && !isHistory && viewState?.hasSubmittedSuccessfully,
  );
  const readOnly = baseReadOnly && !(canEditSubmitted && editingSubmitted);

  const validation = useMemo(
    () =>
      validateApplicationSteps({
        achievements: effectiveAchievements,
        applicationForm,
        criteria: cycle?.criteria ?? [],
        selections,
        studyPlan,
      }),
    [applicationForm, cycle?.criteria, effectiveAchievements, selections, studyPlan],
  );

  const mandatoryStudentCriteria = useMemo(
    () =>
      cycle
        ? cycle.criteria.filter((item) => item.isMandatory && item.requiresStudentSelection)
        : [],
    [cycle],
  );

  // Bước 4 chỉ hiện tiêu chí đã khai báo để gọn. Tiêu chí bắt buộc còn thiếu
  // vẫn được giữ lại để sinh viên thấy lý do nút Nộp bị khóa.
  const reviewCriteria = useMemo(() => {
    const missingCodes = new Set(
      (validation.missingMandatoryCriteria ?? []).map((item) => item.code),
    );
    return (cycle?.criteria ?? []).filter(
      (criterion) =>
        (selections[criterion.code]?.length ?? 0) > 0 || missingCodes.has(criterion.code),
    );
  }, [cycle?.criteria, selections, validation.missingMandatoryCriteria]);

  const payloadSelections = useMemo(
    () =>
      Object.entries(selections)
        .filter(([, achievementIds]) => achievementIds.length)
        .map(([criterionCode, achievementIds]) => ({ criterionCode, achievementIds })),
    [selections],
  );

  const applicationPayload = {
    applicationForm: applicationForm as Record<string, unknown>,
    applicationPdfFileId: application?.applicationPdfFileId || undefined,
    selections: payloadSelections,
    studyPlan,
    submissionMethod,
  };

  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);

  useEffect(() => {
    if (application?.lastSavedAt) {
      setLastSavedAt(application.lastSavedAt);
    }
  }, [application?.lastSavedAt]);

  const saveDraftMutation = useMutation({
    mutationFn: async () => {
      const currentStepId = STEP_ID_BY_NUMBER[step];
      return saveApplicationDraft(cycleId, {
        ...applicationPayload,
        currentStepId,
        expectedDraftRevision: application?.draftRevision,
      });
    },
    onSuccess: (savedApp) => {
      const savedTime = savedApp.lastSavedAt || new Date().toISOString();
      setLastSavedAt(savedTime);
      queryClient.setQueryData(achievementQueryKeys.currentApplication(cycleId), savedApp);
      void queryClient.invalidateQueries({ queryKey: achievementQueryKeys.applications() });
      notification.success('Đã lưu nháp hồ sơ thành công.');
    },
    onError: (error) => {
      notification.error(getApiErrorMessage(error, { fallback: 'Không thể lưu nháp hồ sơ.' }));
    },
  });

  const submitMutation = useMutation({
    // The draft is saved first on purpose: the submit endpoint only records the
    // intake moment, it does not carry the form data.
    mutationFn: async (input?: { pdfFileId?: string } & SubmitApplicationInput) => {
      const savedApp = await saveApplicationDraft(cycleId, {
        ...applicationPayload,
        currentStepId: 'review-submit',
        applicationPdfFileId: input?.pdfFileId ?? applicationPayload.applicationPdfFileId,
        expectedDraftRevision: application?.draftRevision,
      });
      return submitApplication(cycleId, {
        expectedSubmissionRevision: savedApp.submissionRevision,
        resubmitAchievementIds: input?.resubmitAchievementIds,
        acknowledgeInvalidation: input?.acknowledgeInvalidation,
      });
    },
    onSuccess: (submittedApp) => {
      if (draftCacheKey) {
        try {
          localStorage.removeItem(draftCacheKey);
        } catch {}
      }
      try {
        localStorage.removeItem(`kstn_last_active_cycle_${user?.id ?? 'me'}`);
      } catch {}
      queryClient.setQueryData(achievementQueryKeys.currentApplication(cycleId), submittedApp);
      void queryClient.invalidateQueries({ queryKey: achievementQueryKeys.applications() });
    },
  });

  const withdrawMutation = useMutation({
    mutationFn: () => withdrawApplication(cycleId),
    onSuccess: async () => {
      if (draftCacheKey && typeof window !== 'undefined') {
        try {
          localStorage.removeItem(draftCacheKey);
        } catch {}
      }
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: achievementQueryKeys.currentApplication(cycleId),
        }),
        queryClient.invalidateQueries({
          queryKey: achievementQueryKeys.applications(),
        }),
      ]);
      notification.success('Đã hủy bản nháp hồ sơ xét tuyển thành công.');
      setShowWithdrawConfirm(false);
      if (onApplicationChanged) {
        await onApplicationChanged();
      }
      router.push('/dashboard/applications');
    },
    onError: (error) => {
      notification.error(
        getApiErrorMessage(error, { fallback: 'Không thể hủy bản nháp. Vui lòng thử lại sau.' }),
      );
    },
  });

  const isIntakePausedError = (error: unknown): boolean =>
    (error as { response?: { data?: { code?: string } } })?.response?.data?.code ===
    'CYCLE_INTAKE_PAUSED';

  const isReapplyConflict = (error: unknown): boolean => {
    const code = (error as { response?: { data?: { code?: string } } })?.response?.data?.code;
    return code === 'APPLICATION_REAPPLY_CONFLICT' || code === 'APPLICATION_REAPPLY_LIMIT_REACHED';
  };

  const reapplyMutation = useMutation({
    mutationFn: () => reapplyApplication(cycleId),
    onSuccess: async (created) => {
      if (draftCacheKey) {
        try {
          localStorage.removeItem(draftCacheKey);
        } catch {}
      }
      // The new draft has a new id; the rejected record stays in the history list.
      queryClient.setQueryData(achievementQueryKeys.currentApplication(cycleId), created);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: achievementQueryKeys.applications() }),
        queryClient.invalidateQueries({ queryKey: achievementQueryKeys.cycles() }),
        onApplicationChanged(),
      ]);
      notification.success(
        'Đã tạo hồ sơ xét tuyển lại. Bạn có thể cập nhật và nộp khi đợt nhận hồ sơ.',
      );
      setActiveTab('APPLY_STEPPER');
      dispatch({ application: created, type: 'initialize' });
      dispatch({ step: 1, type: 'step' });
    },
    onError: (error) => {
      if (isReapplyConflict(error)) {
        void queryClient.invalidateQueries({
          queryKey: achievementQueryKeys.currentApplication(cycleId),
        });
      }
      notification.error(getApiErrorMessage(error, { fallback: 'Không thể xét tuyển lại.' }));
    },
  });

  const apiErrorCode = (error: unknown): string | undefined =>
    (error as { response?: { data?: { code?: string } } })?.response?.data?.code;

  /** A paused cycle needs a fresh read; the student's typing stays untouched. */
  const refreshAfterIntakePause = () => {
    void queryClient.invalidateQueries({ queryKey: achievementQueryKeys.cycle(cycleId) });
    void queryClient.invalidateQueries({
      queryKey: achievementQueryKeys.currentApplication(cycleId),
    });
  };

  /** Conflict revision: tải lại có kiểm soát, không tự gửi lại quyết định. */
  const refreshAfterSubmitConflict = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: achievementQueryKeys.cycle(cycleId) }),
      queryClient.invalidateQueries({
        queryKey: achievementQueryKeys.currentApplication(cycleId),
      }),
      queryClient.invalidateQueries({ queryKey: achievementQueryKeys.applications() }),
    ]);
    await onApplicationChanged();
  };

  // Sync application state. Only a successful query may seed the form: a failed
  // one must not manufacture a fake draft.
  useEffect(() => {
    if (screen.initialized || !applicationQuery.isSuccess || !application) {
      return;
    }
    let cachedDraft: CachedApplicationDraft | null = null;
    if (
      !readOnly &&
      !isHistory &&
      (!application.status || application.status === 'DRAFT') &&
      draftCacheKey
    ) {
      try {
        const raw = localStorage.getItem(draftCacheKey);
        if (raw) {
          const parsed = JSON.parse(raw) as CachedApplicationDraft;
          const serverSavedTime = application.lastSavedAt
            ? new Date(application.lastSavedAt).getTime()
            : 0;
          if (!parsed.savedAt || !serverSavedTime || parsed.savedAt >= serverSavedTime) {
            cachedDraft = parsed;
          } else {
            localStorage.removeItem(draftCacheKey);
          }
        }
      } catch {
        // ignore parse/storage error
      }
    }

    dispatch({ application, cachedDraft, type: 'initialize' });
    // Gộp marker khai báo mới ngay khi khởi tạo: cache nháp cũ (stale) không
    // được làm mất minh chứng vừa khai báo ở tab/form khác.
    if (!isHistory) {
      const pending = consumePendingCriterionSelections(cycleId);
      if (pending.length > 0) {
        for (const item of pending) {
          dispatch({
            criterionCode: item.criterionCode,
            ids: item.achievementIds,
            type: 'merge_select',
          });
        }
        notification.info('Đã tự động chọn minh chứng vừa khai báo vào hồ sơ.');
        void queryClient.invalidateQueries({ queryKey: achievementQueryKeys.mine() });
        void queryClient.invalidateQueries({
          queryKey: achievementQueryKeys.currentApplication(cycleId),
        });
      }
    }
    const initialStep =
      cachedDraft?.step && cachedDraft.step >= 1 && cachedDraft.step <= 4
        ? cachedDraft.step
        : application.status === 'DRAFT' &&
            application.currentStepId &&
            STEP_NUMBER_BY_ID[application.currentStepId]
          ? STEP_NUMBER_BY_ID[application.currentStepId]
          : (viewState?.initialStep ?? 1);
    dispatch({ step: initialStep, type: 'step' });
    // Hồ sơ cần bổ sung mở sẵn các tiêu chí bị giảng viên đánh dấu để sinh
    // viên thấy ngay nhận xét và nộp lại minh chứng mới.
    if (!isHistory && application.status === 'NEEDS_SUPPLEMENT') {
      const supplementCodes = (application.selections ?? [])
        .filter((selection) =>
          ((selection.items ?? []) as Array<Record<string, unknown>>).some(
            (item) => item.reviewStatus === 'NEEDS_SUPPLEMENT',
          ),
        )
        .map((selection) => selection.criterionCode);
      if (supplementCodes.length > 0) {
        setExpandedCriteria((previous) => {
          const next = { ...previous };
          let changed = false;
          for (const code of supplementCodes) {
            if (!next[code]) {
              next[code] = true;
              changed = true;
            }
          }
          return changed ? next : previous;
        });
      }
    }
    // `initialStep` is derived from the status the record was initialized from.
  }, [
    application,
    applicationQuery.isSuccess,
    cycleId,
    draftCacheKey,
    isHistory,
    queryClient,
    readOnly,
    screen.initialized,
    viewState?.initialStep,
  ]);

  // Tiêu chí cần bổ sung chỉ giữ đúng 1 minh chứng và tự động tick minh
  // chứng mới nhất: khi chưa chọn gì, hoặc khi sinh viên vừa khai báo thêm
  // minh chứng mới (lựa chọn thủ công của sinh viên được tôn trọng).
  const seenSupplementCandidateIds = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (!screen.initialized || isHistory || readOnly) {
      return;
    }
    if (application?.status !== 'NEEDS_SUPPLEMENT' || effectiveAchievements.length === 0) {
      return;
    }
    const toTime = (value?: string | null): number => {
      const time = new Date(value ?? '').getTime();
      return Number.isNaN(time) ? 0 : time;
    };
    const supplementCodes = new Set(
      (application?.selections ?? [])
        .filter((selection) =>
          ((selection.items ?? []) as Array<Record<string, unknown>>).some(
            (item) => item.reviewStatus === 'NEEDS_SUPPLEMENT',
          ),
        )
        .map((selection) => selection.criterionCode),
    );
    if (supplementCodes.size === 0) {
      return;
    }
    for (const code of supplementCodes) {
      const criterion = applicationCriteria.find((item) => item.code === code);
      if (!criterion) {
        continue;
      }
      const current = selections[code] ?? [];
      const candidates = effectiveAchievements
        .filter(
          (achievement) =>
            isAchievementMatchingCriterion(code, achievement, criterion.achievementTypeId) ||
            current.includes(achievement.id),
        )
        .filter((achievement) => !isAchievementBelowFloor(achievement, criterion).isBelow)
        .sort((a, b) => toTime(b.createdAt) - toTime(a.createdAt));
      if (candidates.length === 0) {
        continue;
      }
      const newestId = candidates[0].id;
      const hasNewArrival = candidates.some(
        (achievement) => !seenSupplementCandidateIds.current.has(achievement.id),
      );
      if (current.length === 0 || (hasNewArrival && !current.includes(newestId))) {
        dispatch({ criterionCode: code, ids: [newestId], type: 'select' });
      }
      for (const achievement of candidates) {
        seenSupplementCandidateIds.current.add(achievement.id);
      }
    }
  }, [
    application,
    applicationCriteria,
    effectiveAchievements,
    isHistory,
    readOnly,
    screen.initialized,
    selections,
  ]);

  // Tự động lưu cache nháp trên trình duyệt (client-side cache) khi người dùng đang điền hồ sơ.
  // Giúp bảo lưu thông tin khi chuyển tab, chuyển trang hoặc vô tình reload mà chưa bấm Lưu nháp.
  useEffect(() => {
    if (!draftCacheKey || !screen.initialized || readOnly || isHistory) {
      return;
    }
    if (application?.status && application.status !== 'DRAFT') {
      try {
        localStorage.removeItem(draftCacheKey);
      } catch {}
      return;
    }
    const payload: CachedApplicationDraft = {
      applicationForm: screen.applicationForm as Partial<ApplicationFormData>,
      selections: screen.selections,
      step: screen.step,
      studyPlan: screen.studyPlan,
      submissionMethod: screen.submissionMethod,
      savedAt: Date.now(),
    };
    try {
      localStorage.setItem(draftCacheKey, JSON.stringify(payload));
    } catch {
      // ignore storage error
    }
  }, [
    application?.status,
    draftCacheKey,
    isHistory,
    readOnly,
    screen.applicationForm,
    screen.initialized,
    screen.selections,
    screen.step,
    screen.studyPlan,
    screen.submissionMethod,
  ]);

  // Tab nộp minh chứng báo về qua localStorage marker: gộp id mới tạo vào đúng
  // tiêu chí (cộng thêm, không xóa lựa chọn hiện có) rồi tải lại kho thành tích.
  useEffect(() => {
    if (!screen.initialized || isHistory) {
      return;
    }
    const consumeMarkers = () => {
      const pending = consumePendingCriterionSelections(cycleId);
      if (pending.length === 0) {
        return;
      }
      let mergedAny = false;
      for (const item of pending) {
        const previous = selections[item.criterionCode] ?? [];
        const fresh = item.achievementIds.filter((id) => !previous.includes(id));
        if (fresh.length === 0) {
          continue;
        }
        mergedAny = true;
        dispatch({
          criterionCode: item.criterionCode,
          ids: fresh,
          type: 'merge_select',
        });
      }
      if (mergedAny) {
        notification.info('Đã tự động chọn minh chứng vừa khai báo vào hồ sơ.');
      }
      void queryClient.invalidateQueries({ queryKey: achievementQueryKeys.mine() });
      void queryClient.invalidateQueries({
        queryKey: achievementQueryKeys.currentApplication(cycleId),
      });
    };
    consumeMarkers();
    const handleStorage = (e: StorageEvent) => {
      if (e.key === CRITERION_PENDING_SELECTION_KEY) {
        consumeMarkers();
      }
    };
    window.addEventListener('storage', handleStorage);
    window.addEventListener('focus', consumeMarkers);
    return () => {
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('focus', consumeMarkers);
    };
  }, [cycleId, isHistory, queryClient, screen.initialized, selections]);

  // Apply prefill once prefill data arrives and if fields are not filled
  useEffect(() => {
    if (!screen.initialized || readOnly) {
      return;
    }
    const defaults = collectPrefillDefaults({ prefill, studentProfile });
    // Priority: what the student typed > what the saved record holds > prefill >
    // profile fallback. Only empty fields are filled, so a late prefill or a
    // profile refetch can never overwrite their input or a submitted record.
    if (Object.keys(defaults).length > 0) {
      dispatch({ form: defaults, type: 'form_prefill' });
    }
  }, [applicationForm, prefill, readOnly, screen.initialized, studentProfile]);

  // Apply study plan defaults if not filled
  useEffect(() => {
    if (!cycle || !screen.initialized || readOnly) {
      return;
    }
    if (studyPlan.programName && studyPlan.academicYear && studyPlan.items.length > 0) {
      return;
    }
    dispatch({
      plan: {
        ...studyPlan,
        academicYear: studyPlan.academicYear || cycle.academicYear || '',
        cohortCode: studyPlan.cohortCode || studentProfile?.cohort || '',
        items:
          studyPlan.items.length > 0
            ? studyPlan.items
            : [
                {
                  endDate: '',
                  expectedOutcome: '',
                  goals: '',
                  id: 'stage-1',
                  notes: '',
                  stage: '',
                  startDate: '',
                  title: '',
                },
              ],
        programName: studyPlan.programName || cycle.programName || cycle.name || '',
      },
      type: 'study_plan',
    });
  }, [cycle, readOnly, screen.initialized, studentProfile, studyPlan]);

  const isIntakePaused = Boolean(cycle?.intakePaused && cycle?.status === 'IN_PROGRESS');
  const missingMandatory = validation.missingMandatoryCriteria;

  // Rời khỏi hồ sơ đã nộp (sang bổ sung / duyệt / lịch sử) hoặc mất quyền sửa
  // thì tắt chế độ sửa.
  useEffect(() => {
    if (editingSubmitted && (!canEditSubmitted || application?.status === 'DRAFT')) {
      setEditingSubmitted(false);
    }
  }, [application?.status, canEditSubmitted, editingSubmitted]);

  // An incomplete personal profile only gates a first submission, never access
  // to a record that already reached intake.
  useEffect(() => {
    if (
      !profileQuery.isLoading &&
      viewState?.profileBlocked &&
      !readOnly &&
      activeTab === 'APPLY_STEPPER'
    ) {
      setActiveTab('CRITERIA_INFO');
    }
  }, [activeTab, profileQuery.isLoading, readOnly, viewState?.profileBlocked]);

  /** Đưa người dùng về đầu trang mỗi khi chuyển bước để không bị kẹt ở cuối trang. */
  const scrollToStepperTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  /** Sends the student to the step that blocks them and reveals the relevant criterion. */
  const reportBlockingIssue = (issue: ApplicationValidationIssue) => {
    dispatch({ message: { error: true, text: issue.message }, type: 'message' });
    dispatch({ step: issue.step, type: 'step' });
    if (issue.criterionCode) {
      setExpandedCriteria((previous) => ({ ...previous, [issue.criterionCode!]: true }));
    }
    if (issue.step === 1 || issue.step === 3) {
      setShowFormErrors(true);
    }
    notification.error(issue.message);
    scrollToStepperTop();
  };

  const handleNext = () => {
    if (step === 4) {
      return;
    }
    // Only the step being left is checked here.
    const issue = shouldValidateApplicationStep({ readOnly })
      ? findBlockingIssueForStep(validation, step)
      : null;
    if (issue) {
      reportBlockingIssue(issue);
      return;
    }
    setShowFormErrors(false);
    const nextStep = (step + 1) as ApplicationStep;
    dispatch({ step: nextStep, type: 'step' });
    scrollToStepperTop();

    if (!readOnly && application?.id && application.status === 'DRAFT') {
      const nextStepId = STEP_ID_BY_NUMBER[nextStep];
      void saveApplicationDraft(cycleId, {
        ...applicationPayload,
        currentStepId: nextStepId,
        expectedDraftRevision: application?.draftRevision,
      })
        .then((savedApp) => {
          queryClient.setQueryData(achievementQueryKeys.currentApplication(cycleId), savedApp);
          void queryClient.invalidateQueries({ queryKey: achievementQueryKeys.applications() });
        })
        .catch(() => {
          // Bỏ qua lỗi ngầm khi tự động đồng bộ bước
        });
    }
  };

  const handleExportPdf = async () => {
    try {
      setIsExportingPdf(true);
      const letterEl = document.getElementById('kstn-application-letter');
      const planEl = document.getElementById('kstn-study-plan-document');
      const elementsToExport = [letterEl, planEl].filter(Boolean) as HTMLElement[];
      const { download } = await exportApplicationAndStudyPlanPdf(
        elementsToExport,
        `Don_xet_tuyen_va_Ke_hoach_hoc_tap_KSTN_${applicationForm.studentCode || 'SV'}.pdf`,
      );
      download();
      notification.success('Đã xuất và tải xuống file PDF hồ sơ xét tuyển.');
    } catch (err) {
      notification.error('Không thể xuất file PDF. Vui lòng thử lại hoặc dùng nút In hồ sơ.');
    } finally {
      setIsExportingPdf(false);
    }
  };

  async function handleSubmit() {
    if (busy) {
      return;
    }

    if (readOnly) {
      notification.error(
        cycle?.status === 'IN_PROGRESS'
          ? 'Hồ sơ này không còn ở trạng thái có thể nộp.'
          : 'Đợt xét tuyển đã kết thúc. Không thể nộp hoặc bổ sung hồ sơ.',
      );
      return;
    }

    // Only a first submission is blocked by a pause. A supplement or a criteria
    // correction keeps working because the record already reached intake.
    if (isIntakeBlocked) {
      notification.error('Đợt xét tuyển đang tạm dừng nhận hồ sơ mới.');
      return;
    }

    // Everything is re-checked here in step order, so data changed after
    // navigating away cannot slip through.
    const issue = findFirstBlockingIssue(validation);
    if (issue) {
      reportBlockingIssue(issue);
      return;
    }

    // Nộp lại có quyết định trước đó bị mất hiệu lực: liệt kê đúng thành tích
    // ảnh hưởng để sinh viên xác nhận, thay vì reset toàn bộ âm thầm.
    if (application && submitted) {
      const preview = describeResubmissionImpact({
        application,
        draftSelections: payloadSelections,
        explicitResubmitIds,
      });
      if (invalidatedImpactLines(preview).length > 0) {
        setConfirmImpact(preview);
        setShowResubmitConfirm(true);
        return;
      }
    }

    await runSubmit();
  }

  async function runSubmit(acknowledgeInvalidation = false) {
    if (busy) {
      return;
    }
    setShowResubmitConfirm(false);
    setIsSubmittingApplication(true);
    dispatch({ message: null, type: 'message' });

    let generatedPdfFileId = application?.applicationPdfFileId || undefined;
    try {
      const letterEl = document.getElementById('kstn-application-letter');
      const planEl = document.getElementById('kstn-study-plan-document');
      const elementsToExport = [letterEl, planEl].filter(Boolean) as HTMLElement[];
      if (elementsToExport.length > 0) {
        const { file: pdfFile } = await exportApplicationAndStudyPlanPdf(
          elementsToExport,
          `Ho_so_xet_tuyen_KSTN_${applicationForm.studentCode || 'SV'}.pdf`,
        );
        // Keep under the 10MB Multer limit.
        if (pdfFile.size <= 9.5 * 1024 * 1024) {
          const uploaded = await uploadAchievementAttachment(pdfFile);
          generatedPdfFileId = uploaded.id;
        } else {
          console.warn(`PDF size ${pdfFile.size} exceeds safe limit, skipping auto-upload.`);
        }
      }
    } catch (pdfError) {
      console.warn('Could not auto-generate PDF file on submit:', pdfError);
    }

    try {
      const submittedApp = await submitMutation.mutateAsync({
        pdfFileId: generatedPdfFileId,
        resubmitAchievementIds: explicitResubmitIds.length > 0 ? explicitResubmitIds : undefined,
        acknowledgeInvalidation: acknowledgeInvalidation || undefined,
      });
      const wasEditingSubmitted = editingSubmitted;
      setEditingSubmitted(false);
      setExplicitResubmitIds([]);
      dispatch({ step: 4, type: 'step' });
      await onApplicationChanged();
      notification.success(
        wasEditingSubmitted
          ? 'Đã nộp lại hồ sơ thành công! Giảng viên sẽ thấy hồ sơ của bạn có nhãn "Nộp lại".'
          : 'Đã nộp hồ sơ xét tuyển thành công!',
      );
      scrollToStepperTop();
      router.push(
        `/dashboard/applications?id=${encodeURIComponent(submittedApp?.id || cycleId)}&cycleId=${encodeURIComponent(cycleId)}`,
      );
    } catch (error: unknown) {
      const response = (error as { response?: { data?: Record<string, unknown> } })?.response?.data;
      const code = response?.code as string | undefined;
      // Conflict revision: tải lại dữ liệu có kiểm soát, không tự gửi lại.
      if (code === 'APPLICATION_SUBMISSION_CHANGED' || code === 'APPLICATION_REVIEW_CHANGED') {
        await refreshAfterSubmitConflict();
        const conflictText =
          'Hồ sơ vừa thay đổi ở nơi khác. Đã tải lại bản mới nhất, vui lòng kiểm tra rồi nộp lại.';
        dispatch({ message: { error: true, text: conflictText }, type: 'message' });
        notification.error(conflictText);
        return;
      }
      // Server yêu cầu xác nhận hủy hiệu lực: mở modal với danh sách server trả.
      if (code === 'RESUBMISSION_CONFIRMATION_REQUIRED') {
        const serverImpact = (
          (response?.affectedAchievements as Array<Record<string, unknown>>) ?? []
        ).map((item) => ({
          criterionCode: String(item.criterionCode ?? ''),
          criterionName: cycle?.criteria.find((c) => c.code === item.criterionCode)?.name,
          kind: 'CHANGED' as const,
          previousReviewStatus: String(item.previousReviewStatus ?? 'PENDING'),
          sourceAchievementId: String(item.sourceAchievementId ?? ''),
        }));
        setConfirmImpact(serverImpact);
        setShowResubmitConfirm(true);
        return;
      }
      if (code === 'APPLICATION_NO_CHANGES') {
        await queryClient.invalidateQueries({
          queryKey: achievementQueryKeys.currentApplication(cycleId),
        });
        notification.info('Hồ sơ không có thay đổi so với bản đã nộp. Không cần nộp lại.');
        return;
      }
      if (code === 'ADMISSION_BLOCKED_BY_CLASS_ASSIGNMENT') {
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: achievementQueryKeys.cycles() }),
          queryClient.invalidateQueries({
            queryKey: achievementQueryKeys.currentApplication(cycleId),
          }),
        ]);
        const blockedText =
          blockedReasonMessage('ADMISSION_BLOCKED_BY_CLASS_ASSIGNMENT') ??
          'Bạn đang có lớp KSTN nên không thể nộp hồ sơ xét tuyển đầu vào.';
        dispatch({ message: { error: true, text: blockedText }, type: 'message' });
        notification.error(blockedText);
        return;
      }
      const errorText = getApiErrorMessage(error, {
        fallback: 'Không thể nộp hồ sơ. Vui lòng kiểm tra lại.',
      });
      dispatch({ message: { error: true, text: errorText }, type: 'message' });
      notification.error(errorText);

      // The cycle may have been paused while the PDF was being generated. Keep
      // the typed data and re-read the cycle instead of jumping to step 2.
      if (isIntakePausedError(error)) {
        refreshAfterIntakePause();
        return;
      }
      if (code === 'APPLICATION_FORM_INCOMPLETE') {
        dispatch({ step: 1, type: 'step' });
        setShowFormErrors(true);
        return;
      }
      if (code === 'CYCLE_CRITERIA_VERSION_CONFLICT' || code === 'APPLICATION_STATUS_CONFLICT') {
        refreshAfterIntakePause();
        return;
      }
      const criterionCode = response?.criterionCode as string | undefined;
      if (criterionCode) {
        setExpandedCriteria((previous) => ({ ...previous, [criterionCode]: true }));
      }
    } finally {
      setIsSubmittingApplication(false);
    }
  }

  const loading = cycleQuery.isPending || applicationQuery.isPending;
  const isSubmitting = isSubmittingApplication || submitMutation.isPending;
  const busy = isSubmitting || saveDraftMutation.isPending;

  if (applicationQuery.isError) {
    const queryErrorCode = apiErrorCode(applicationQuery.error);
    const blockedText =
      queryErrorCode === 'ADMISSION_BLOCKED_BY_CLASS_ASSIGNMENT'
        ? (blockedReasonMessage(queryErrorCode) ?? 'Không thể nộp hồ sơ đợt này.')
        : null;
    return (
      <div className="border-danger-soft bg-danger-soft text-danger rounded-xl border p-4 text-sm">
        <p>{blockedText ?? 'Không tải được hồ sơ. Vui lòng tải lại trang.'}</p>
        {blockedText && (
          <p className="mt-1 text-xs opacity-80">Hồ sơ lịch sử vẫn xem được ở mục Hồ sơ của tôi.</p>
        )}
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="mt-3 cursor-pointer border-slate-300"
          onClick={() => {
            void queryClient.invalidateQueries({ queryKey: achievementQueryKeys.cycles() });
            void applicationQuery.refetch();
          }}
        >
          Tải lại
        </Button>
      </div>
    );
  }

  if (loading || !cycle || !viewState) {
    return (
      <div className="space-y-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-xs">
          <ApplicationSkeleton />
        </div>
      </div>
    );
  }

  const mandatoryCount = cycle.criteria.filter((item) => item.isMandatory).length;
  const cycleClosed = viewState.cycleClosed;
  const canReapply = canShowRejectedReapplyAction({
    canReapply: viewState.canReapply,
    cycleClosed,
    isHistory,
  });
  const isIntakeBlocked = viewState.isIntakeBlocked;
  const isRejected = viewState.mode === 'REJECTED';
  // Hồ sơ không đạt nộp lại trên cùng hồ sơ khi backend cho phép (thay cho
  // luồng tạo attempt mới).
  const canReapplyPanel = isRejected && canEditSubmitted && !editingSubmitted;
  const isSupplementMode = viewState.mode === 'SUPPLEMENT';
  const requiresCriteriaResubmission = viewState.mode === 'CRITERIA_RESUBMISSION';
  const submitted = viewState.hasSubmittedSuccessfully;
  const isViewingSubmitted = submitted && !isSupplementMode && !requiresCriteriaResubmission;
  const submissionDate = application?.submittedAt || application?.updatedAt;

  // Nhóm các minh chứng bị giảng viên đánh dấu NEEDS_SUPPLEMENT theo từng
  // tiêu chí để panel bổ sung hiển thị đúng tên tiêu chí + nhận xét.
  const supplementGroups = (() => {
    const groups = new Map<
      string,
      { criterionCode: string; criterionName: string; comments: string[]; evidenceCount: number }
    >();
    for (const selection of application?.selections ?? []) {
      const items = ((selection.items ?? []) as Array<Record<string, unknown>>).filter(
        (item) => item.reviewStatus === 'NEEDS_SUPPLEMENT',
      );
      if (items.length === 0) {
        continue;
      }
      const fallbackName =
        cycle?.criteria.find((criterion) => criterion.code === selection.criterionCode)?.name ??
        selection.criterionCode;
      const criterionName = String((selection.criterionName as string | undefined) ?? fallbackName);
      const comments = [
        ...new Set(
          items
            .map((item) => String((item.reviewerComment as string | null) ?? '').trim())
            .filter((comment) => comment.length > 0),
        ),
      ];
      groups.set(selection.criterionCode, {
        criterionCode: selection.criterionCode,
        criterionName,
        comments,
        evidenceCount: items.length,
      });
    }
    return [...groups.values()];
  })();

  const statusHeaderAction = submitted ? (
    <div className="flex flex-wrap items-center gap-2 sm:gap-3">
      {application?.submissionMethod === 'PAPER' && (
        <span className="text-xs text-slate-500">
          Hình thức nộp: <strong className="text-slate-700">Hồ sơ giấy tại Khoa</strong>
          {application.paperReceivedAt && (
            <>
              {' ('}
              <strong className="text-slate-700">
                Đã tiếp nhận ngày{' '}
                {new Date(application.paperReceivedAt).toLocaleDateString('vi-VN')}
              </strong>
              {')'}
            </>
          )}
        </span>
      )}
      <div className="flex items-center gap-2">
        <span className="text-xs font-semibold text-slate-500">Trạng thái hồ sơ:</span>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${viewState.statusPresentation.badgeClassName}`}
        >
          <span className={`size-1.5 rounded-full ${viewState.statusPresentation.dotClassName}`} />
          {viewState.statusPresentation.label}
        </span>
      </div>
    </div>
  ) : null;

  const stepperTopActions =
    statusHeaderAction || (isRejected && canReapply) ? (
      <div className="flex shrink-0 flex-wrap items-center gap-3">
        {statusHeaderAction}
        {isRejected && canReapply && (
          <Button
            size="sm"
            disabled={reapplyMutation.isPending}
            onClick={() => reapplyMutation.mutate()}
            className="cursor-pointer bg-rose-700 font-semibold text-white shadow-xs hover:bg-rose-800"
          >
            {reapplyMutation.isPending ? (
              <LoaderCircle className="mr-1.5 size-4 animate-spin" />
            ) : (
              <RotateCcw className="mr-1.5 size-4" />
            )}
            Xét tuyển lại
          </Button>
        )}
      </div>
    ) : undefined;

  const topActions = profileQuery.isLoading ? (
    <div className="flex items-center gap-2 text-xs text-slate-400">
      <LoaderCircle className="size-4 animate-spin" /> Đang kiểm tra thông tin...
    </div>
  ) : activeTab === 'CRITERIA_INFO' ? (
    <div className="flex shrink-0 flex-wrap items-center gap-3">
      {statusHeaderAction}
      <div className="flex flex-wrap items-center gap-2">
        {isRejected ? (
          <>
            <Button
              variant="outline"
              onClick={() => setActiveTab('APPLY_STEPPER')}
              className="cursor-pointer border-slate-300 font-semibold text-slate-700 shadow-xs hover:bg-slate-100"
            >
              <Eye className="text-accent mr-1.5 size-4" /> Xem kết quả hồ sơ
            </Button>
            {canReapply && (
              <Button
                disabled={reapplyMutation.isPending}
                onClick={() => reapplyMutation.mutate()}
                className="cursor-pointer bg-rose-700 font-semibold text-white shadow-xs hover:bg-rose-800"
              >
                {reapplyMutation.isPending ? (
                  <LoaderCircle className="mr-1.5 size-4 animate-spin" />
                ) : (
                  <RotateCcw className="mr-1.5 size-4" />
                )}
                Xét tuyển lại
              </Button>
            )}
          </>
        ) : (
          <Button
            onClick={() => {
              if (submitted && !isSupplementMode && !requiresCriteriaResubmission) {
                router.push(
                  `/dashboard/applications?id=${encodeURIComponent(application?.id || cycleId)}&cycleId=${encodeURIComponent(cycleId)}`,
                );
                return;
              }
              setActiveTab('APPLY_STEPPER');
            }}
            className={`cursor-pointer font-semibold text-white shadow-xs ${
              requiresCriteriaResubmission
                ? 'bg-orange-600 hover:bg-orange-700'
                : isSupplementMode
                  ? 'bg-orange-600 hover:bg-orange-700'
                  : 'bg-accent hover:bg-accent-strong'
            }`}
          >
            {requiresCriteriaResubmission ? (
              <>
                <FileText className="mr-2 size-4" /> Cập nhật tiêu chí & Nộp lại
              </>
            ) : isSupplementMode ? (
              <>
                <FileText className="mr-2 size-4" /> Bổ sung hồ sơ
              </>
            ) : submitted ? (
              <>
                <Send className="mr-2 size-4" /> Xem hồ sơ đã nộp
              </>
            ) : application?.id ? (
              <>
                <Send className="mr-2 size-4" /> Tiếp tục nộp hồ sơ
              </>
            ) : (
              <>
                <Send className="mr-2 size-4" /> Nộp hồ sơ xét tuyển
              </>
            )}
          </Button>
        )}
      </div>
    </div>
  ) : (
    stepperTopActions
  );

  return (
    <div className="animate-in fade-in space-y-6 duration-150">
      <PageHeader
        backButton={backButton}
        icon={CalendarRange}
        title={cycle.name}
        badge={isIntakePaused ? <IntakePausedBadge /> : undefined}
        subtitle={
          isViewingSubmitted ? (
            <span className="flex items-center gap-1.5">
              <Calendar className="size-3.5 text-slate-400" />
              <span>
                Ngày nộp:{' '}
                <strong className="text-slate-700">
                  {submissionDate
                    ? new Intl.DateTimeFormat('vi-VN', {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      }).format(new Date(submissionDate))
                    : '—'}
                </strong>
              </span>
            </span>
          ) : (
            <span className="flex items-center gap-1.5">
              <Clock className="size-3.5 text-slate-400" />
              <span>
                Thời gian nhận hồ sơ:{' '}
                <strong className="text-slate-700">
                  {new Intl.DateTimeFormat('vi-VN', {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  }).format(new Date(cycle.applicationStartAt))}{' '}
                  —{' '}
                  {new Intl.DateTimeFormat('vi-VN', {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  }).format(new Date(cycle.applicationEndAt))}
                </strong>
              </span>
            </span>
          )
        }
        actions={topActions}
      />

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        {/* Page Body */}
        <div className="p-6 sm:p-7">
          {viewState.blockedReasonCode && blockedReasonMessage(viewState.blockedReasonCode) && (
            <div
              role="alert"
              className="mb-6 rounded-xl border border-slate-300 bg-slate-100 p-4 text-slate-800 shadow-xs"
            >
              <div className="flex items-start gap-3">
                <AlertCircle className="mt-0.5 size-5 shrink-0 text-slate-500" />
                <div className="space-y-1">
                  <h4 className="text-sm font-bold text-slate-900">Không thể nộp hồ sơ đợt này</h4>
                  <p className="text-xs leading-relaxed text-slate-700">
                    {blockedReasonMessage(viewState.blockedReasonCode)}
                  </p>
                </div>
              </div>
            </div>
          )}
          {requiresCriteriaResubmission && !cycleClosed && (
            <div
              role="alert"
              className="mb-6 rounded-xl border border-orange-300 bg-orange-50 p-4 text-orange-950 shadow-xs"
            >
              <div className="flex items-start gap-3">
                <AlertTriangle className="mt-0.5 size-5 shrink-0 text-orange-600" />
                <div className="space-y-1">
                  <h4 className="text-sm font-bold text-orange-900">
                    Bộ tiêu chí xét tuyển của đợt này đã được cập nhật
                  </h4>
                  <p className="text-xs leading-relaxed text-orange-800">
                    Ban chủ nhiệm đã thay đổi phiên bản tiêu chí đánh giá cho đợt xét tuyển này. Vui
                    lòng kiểm tra lại đơn đăng ký và lựa chọn lại các thành tích / minh chứng phù
                    hợp theo bộ tiêu chí mới để nộp lại hồ sơ xét tuyển.
                  </p>
                </div>
              </div>
            </div>
          )}

          {shouldShowApplicationCriteriaPanel({
            activeTab,
            isHistory,
            profileBlocked: viewState?.profileBlocked === true,
          }) ? (
            <div className="space-y-6">
              {!profileQuery.isLoading && viewState?.profileBlocked && (
                <div
                  role="alert"
                  className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-950 shadow-xs"
                >
                  <div className="flex items-start gap-3">
                    <AlertTriangle className="mt-0.5 size-5 shrink-0 text-amber-600" />
                    <div className="flex-1 space-y-1.5">
                      <h4 className="text-sm font-bold text-amber-900">
                        Cần cập nhật thông tin cá nhân trước khi nộp hồ sơ xét tuyển
                      </h4>
                      <p className="text-xs leading-relaxed text-amber-800">
                        Để nộp hồ sơ xét tuyển vào đợt này, bạn cần cập nhật đầy đủ các thông tin
                        bắt buộc (
                        {[
                          !hasPhone && 'Số điện thoại',
                          !hasDob && 'Ngày sinh',
                          !hasClass && 'Lớp sinh hoạt',
                        ]
                          .filter(Boolean)
                          .join(', ')}
                        ) tại trang Hồ sơ cá nhân. Hiện tại bạn chỉ có thể xem chi tiết thông tin và
                        danh sách các tiêu chí đánh giá của đợt xét tuyển.
                      </p>
                      <div className="pt-1">
                        <Link href="/dashboard/profile">
                          <Button
                            size="sm"
                            className="cursor-pointer bg-amber-600 font-semibold text-white shadow-xs hover:bg-amber-700"
                          >
                            <User className="mr-1.5 size-4" /> Cập nhật thông tin cá nhân ngay
                          </Button>
                        </Link>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Overview Card */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-sm text-slate-700">
                <p className="font-semibold text-slate-900">{cycle.scoringRuleSet.title}</p>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  Đợt xét tuyển gồm <strong>{cycle.criteria.length} tiêu chí</strong>, trong đó có{' '}
                  <strong className="text-amber-700">{mandatoryCount} tiêu chí bắt buộc</strong>.
                  {cycle.allowPaperSubmission
                    ? ' Đợt này hỗ trợ cả hình thức nộp trực tuyến lẫn in nộp đơn giấy tại Văn phòng Khoa.'
                    : ' Đợt này chỉ nhận hồ sơ trực tuyến.'}
                </p>
              </div>

              {/* Criteria Cards Grid */}
              <div>
                <h3 className="text-sm font-bold tracking-wider text-slate-500 uppercase">
                  Danh sách các tiêu chí đánh giá
                </h3>
                <div className="mt-3 grid gap-3">
                  {cycle.criteria.map((criterion, idx) => {
                    const isExpanded = Boolean(expandedCriteria[criterion.code]);
                    return (
                      <div
                        key={criterion.code}
                        className={`shadow-3xs rounded-xl border bg-white p-4 transition-all duration-200 ${
                          isExpanded
                            ? 'border-accent/40 ring-accent/20 shadow-xs ring-1'
                            : 'hover:border-accent/40 border-slate-200 hover:shadow-2xs'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-2.5">
                            <span className="grid size-6 place-items-center rounded-full bg-slate-100 text-xs font-bold text-slate-700">
                              {idx + 1}
                            </span>
                            <h4 className="text-sm font-semibold text-slate-900">
                              {criterion.name}
                            </h4>
                            {criterion.isMandatory ? (
                              <span className="rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-bold text-rose-700">
                                Bắt buộc
                              </span>
                            ) : (
                              <span className="rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                                Tùy chọn
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedCriteria((prev) => ({
                                  ...prev,
                                  [criterion.code]: !prev[criterion.code],
                                }))
                              }
                              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1 text-xs font-semibold transition-all ${
                                isExpanded
                                  ? 'border-accent bg-accent text-white shadow-2xs'
                                  : 'text-accent hover:border-accent hover:bg-accent-soft border-slate-200 bg-white'
                              }`}
                            >
                              {isExpanded ? (
                                <>
                                  <ChevronUp className="size-3.5" /> Thu gọn
                                </>
                              ) : (
                                <>
                                  <Eye className="size-3.5" /> Xem chi tiết
                                </>
                              )}
                            </button>
                          </div>
                        </div>

                        {/* Expandable Details Panel */}
                        {isExpanded && (
                          <div className="border-t border-slate-100 pt-3">
                            <CriterionScoringRulesView criterion={criterion} />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            /* Application Stepper Form (3 Steps) */
            <div className="space-y-6">
              {/* 4-Step Progress Navigation Header */}
              {(!isViewingSubmitted || editingSubmitted) && (
                <nav aria-label="Tiến trình nộp hồ sơ" className="border-b border-slate-200 pb-4">
                  <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {STEP_LABELS.map((label, idx) => {
                      const stepNum = idx + 1;
                      const isActive = step === stepNum;
                      const isCompleted = step > stepNum || submitted;
                      return (
                        <li key={label} className="min-w-0">
                          <button
                            type="button"
                            disabled={!submitted && stepNum > step && !isCompleted}
                            onClick={() => {
                              if (submitted || stepNum < step) {
                                dispatch({ step: stepNum as ApplicationStep, type: 'step' });
                                scrollToStepperTop();
                              }
                            }}
                            className={`flex w-full items-center gap-2.5 rounded-xl border p-2.5 text-left transition-all ${
                              isActive
                                ? 'shadow-3xs border-accent bg-accent-soft text-accent ring-accent/30 ring-1'
                                : isCompleted
                                  ? 'cursor-pointer border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                                  : 'cursor-not-allowed border-slate-100 bg-slate-50/50 text-slate-400'
                            }`}
                          >
                            <span
                              className={`grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold ${
                                isActive
                                  ? 'bg-accent text-white'
                                  : isCompleted
                                    ? 'bg-emerald-600 text-white'
                                    : 'bg-slate-200 text-slate-500'
                              }`}
                            >
                              {isCompleted && !isActive ? '✓' : stepNum}
                            </span>
                            <div className="min-w-0">
                              <span className="block truncate text-[11px] font-bold">{label}</span>
                              <span className="block text-[9px] text-slate-400 uppercase">
                                {isActive
                                  ? 'Đang thực hiện'
                                  : isCompleted
                                    ? 'Hoàn thành'
                                    : `Bước ${stepNum}`}
                              </span>
                            </div>
                          </button>
                        </li>
                      );
                    })}
                  </ol>
                </nav>
              )}

              {!readOnly &&
                (!isViewingSubmitted || editingSubmitted) &&
                application?.status === 'DRAFT' &&
                (application?.currentStepId || lastSavedAt) && (
                  <div
                    role="region"
                    aria-label="Thông tin bản nháp hồ sơ"
                    className="flex flex-col gap-3 rounded-xl border border-blue-200 bg-blue-50/70 p-4 text-xs text-blue-900 shadow-2xs sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <p className="font-bold text-blue-950">
                        Hồ sơ Kỹ sư tài năng — Bạn đang thực hiện hồ sơ này
                      </p>
                      <p className="mt-1 text-blue-800">
                        Đang làm tới:{' '}
                        <strong className="font-semibold text-blue-950">
                          {application.currentStepId
                            ? (STEP_LABEL_BY_ID[application.currentStepId] ?? STEP_LABELS[step - 1])
                            : STEP_LABELS[step - 1]}
                        </strong>
                        {lastSavedAt && (
                          <span className="ml-2 text-blue-700">
                            • Lưu lần cuối:{' '}
                            <strong className="font-semibold text-blue-900">
                              {new Intl.DateTimeFormat('vi-VN', {
                                hour: '2-digit',
                                minute: '2-digit',
                                day: '2-digit',
                                month: '2-digit',
                                year: 'numeric',
                              }).format(new Date(lastSavedAt))}
                            </strong>
                          </span>
                        )}
                      </p>
                    </div>
                    {application.currentStepId &&
                      STEP_NUMBER_BY_ID[application.currentStepId] &&
                      STEP_NUMBER_BY_ID[application.currentStepId] !== step && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            dispatch({
                              step: STEP_NUMBER_BY_ID[application.currentStepId!],
                              type: 'step',
                            });
                            scrollToStepperTop();
                          }}
                          className="shrink-0 cursor-pointer border-blue-300 bg-white font-semibold text-blue-800 hover:bg-blue-100"
                        >
                          Tiếp tục hồ sơ ({STEP_LABEL_BY_ID[application.currentStepId]})
                        </Button>
                      )}
                  </div>
                )}

              {cycleClosed && (
                <div
                  role="alert"
                  className="border-danger-soft bg-danger-soft text-danger flex gap-2 rounded-lg border p-3 text-sm"
                >
                  <AlertCircle aria-hidden="true" className="size-5 shrink-0" />
                  Đợt xét tuyển đã kết thúc thời gian đăng ký. Hồ sơ được chuyển sang chế độ chỉ
                  xem.
                </div>
              )}

              {isSupplementMode && !cycleClosed && application?.reviewerComment && (
                <div
                  role="alert"
                  className="flex gap-2 rounded-xl border border-orange-300 bg-orange-50 p-3.5 text-sm text-orange-900"
                >
                  <AlertCircle aria-hidden="true" className="size-5 shrink-0 text-orange-600" />
                  <div className="rounded-lg border border-orange-200 bg-white/80 p-2.5 text-xs text-orange-950">
                    <strong>Nhận xét từ Hội đồng:</strong> {application.reviewerComment}
                  </div>
                </div>
              )}

              {isRejected && (
                <div
                  role="alert"
                  className="flex gap-2 rounded-lg border border-rose-300 bg-rose-50 p-3.5 text-sm text-rose-900"
                >
                  <AlertCircle aria-hidden="true" className="size-5 shrink-0 text-rose-600" />
                  <div className="flex-1">
                    <span className="font-semibold">Hồ sơ xét tuyển không đạt yêu cầu:</span> Hồ sơ
                    của bạn không đạt điều kiện xét tuyển ở đợt này. Bạn có thể xét tuyển lại trong
                    thời gian nhận hồ sơ hoặc theo dõi các đợt xét tuyển tiếp theo.
                    {application?.reviewerComment && (
                      <div className="mt-2 rounded-lg border border-rose-200 bg-white/80 p-2.5 text-xs text-rose-950">
                        <strong>Nhận xét từ Hội đồng:</strong> {application.reviewerComment}
                      </div>
                    )}
                    {canReapplyPanel && (
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => {
                            setEditingSubmitted(true);
                            dispatch({ step: 2, type: 'step' });
                            scrollToStepperTop();
                          }}
                          className="cursor-pointer bg-rose-700 font-semibold text-white shadow-xs hover:bg-rose-800"
                        >
                          <Pencil className="mr-1.5 size-4" />
                          Chỉnh sửa & nộp lại hồ sơ
                        </Button>
                        <span className="text-xs text-rose-700">
                          (Nộp lại trên cùng hồ sơ, kết quả cũ được giữ trong lịch sử)
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {message?.error && (
                <div role="alert" className="bg-danger-soft text-danger rounded-lg p-3 text-sm">
                  {message.text}
                </div>
              )}

              {/* BƯỚC 1: Đơn xin xét tuyển */}
              {(!isViewingSubmitted || editingSubmitted) && step === 1 && (
                <ApplicationFormFields
                  formData={applicationForm}
                  onChange={(field, val) => {
                    dispatch({ field, type: 'form_field', value: val });
                  }}
                  prefill={prefill}
                  readOnly={readOnly}
                  showValidationErrors={showFormErrors}
                />
              )}

              {/* BƯỚC 2: Chọn thành tích */}
              {(!isViewingSubmitted || editingSubmitted) && step === 2 && (
                <div className="space-y-4">
                  {/* Expand / Collapse All Quick Toolbar */}
                  <div className="flex items-center justify-between px-1">
                    <span className="text-xs font-medium text-slate-500">
                      Danh sách {applicationCriteria.length} tiêu chí xét tuyển:
                    </span>
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          const all: Record<string, boolean> = {};
                          applicationCriteria.forEach((c) => {
                            all[c.code] = true;
                          });
                          setExpandedCriteria(all);
                        }}
                        className="h-7 border-slate-200 px-2.5 text-xs text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                      >
                        Mở rộng tất cả
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setExpandedCriteria({})}
                        className="h-7 border-slate-200 px-2.5 text-xs text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                      >
                        Thu gọn tất cả
                      </Button>
                    </div>
                  </div>

                  <div className="grid gap-3">
                    {applicationCriteria.map((criterion) => {
                      const supplement = supplementGroups.find(
                        (group) => group.criterionCode === criterion.code,
                      );
                      return (
                        <AchievementSelector
                          key={criterion.code}
                          criterion={criterion}
                          cycleId={cycleId}
                          achievements={effectiveAchievements}
                          disabled={readOnly || !criterion.requiresStudentSelection}
                          immutableIds={(application?.selections ?? [])
                            .flatMap((selection) => selection.items ?? [])
                            .filter((item) => item.reviewStatus === 'APPROVED')
                            .map((item) => String(item.sourceAchievementId ?? ''))}
                          selectedIds={selections[criterion.code] ?? []}
                          isExpanded={Boolean(expandedCriteria[criterion.code])}
                          onToggleExpand={() =>
                            setExpandedCriteria((prev) => ({
                              ...prev,
                              [criterion.code]: !prev[criterion.code],
                            }))
                          }
                          onChange={(ids) =>
                            dispatch({ criterionCode: criterion.code, ids, type: 'select' })
                          }
                          singleSelect={Boolean(supplement) && !readOnly}
                          supplement={
                            supplement && !readOnly
                              ? {
                                  comments: supplement.comments,
                                  evidenceCount: supplement.evidenceCount,
                                }
                              : null
                          }
                        />
                      );
                    })}
                  </div>
                </div>
              )}

              {/* BƯỚC 3: Kế hoạch học tập */}
              {(!isViewingSubmitted || editingSubmitted) && step === 3 && (
                <StudyPlanForm
                  data={studyPlan}
                  onChange={(plan) => dispatch({ plan, type: 'study_plan' })}
                  readOnly={readOnly}
                  defaultProgramName={cycle.programName || cycle.name}
                  defaultAcademicYear={cycle.academicYear || ''}
                  defaultCohortCode={studentProfile?.cohort || ''}
                  studentName={applicationForm.fullName || studentProfile?.name || ''}
                  studentCode={applicationForm.studentCode || studentProfile?.studentCode || ''}
                  showValidationErrors={showFormErrors}
                />
              )}

              {/* BƯỚC 4: Kiểm tra và nộp */}
              {((isViewingSubmitted && !editingSubmitted) || step === 4) && (
                <div className="space-y-6">
                  {/* Sửa + nộp lại hồ sơ đã nộp (VD: thêm thành tích mới) */}
                  {isViewingSubmitted && canEditSubmitted && !editingSubmitted && (
                    <div className="flex flex-col gap-3 rounded-xl border border-blue-200 bg-blue-50/70 p-4 text-xs text-blue-900 shadow-2xs sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <p className="text-sm font-bold text-blue-950">
                          Có thành tích mới muốn thêm vào hồ sơ?
                        </p>
                        <p className="mt-1 leading-relaxed text-blue-800">
                          Bạn có thể chỉnh sửa hồ sơ đã nộp rồi nộp lại để giảng viên duyệt bản mới
                          nhất. Hồ sơ nộp lại sẽ hiện nhãn "Nộp lại" phía giảng viên.
                          {(application?.resubmitCount ?? 0) > 0 && (
                            <span className="mt-1 block font-semibold text-blue-950">
                              Hồ sơ này đã nộp lại {application?.resubmitCount} lần
                              {application?.lastResubmittedAt
                                ? `, lần cuối ngày ${new Intl.DateTimeFormat('vi-VN', {
                                    dateStyle: 'medium',
                                    timeStyle: 'short',
                                  }).format(new Date(application.lastResubmittedAt))}`
                                : ''}
                              .
                            </span>
                          )}
                        </p>
                      </div>
                      <Button
                        type="button"
                        onClick={() => {
                          setEditingSubmitted(true);
                          dispatch({ step: 2, type: 'step' });
                          scrollToStepperTop();
                        }}
                        className="shrink-0 cursor-pointer bg-blue-700 font-semibold text-white shadow-xs hover:bg-blue-800"
                      >
                        <Pencil className="mr-1.5 size-4" /> Chỉnh sửa hồ sơ
                      </Button>
                    </div>
                  )}
                  {editingSubmitted && (
                    <div
                      role="alert"
                      className="flex flex-col gap-3 rounded-xl border border-orange-300 bg-orange-50 p-4 text-sm text-orange-900 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex items-start gap-2">
                        <AlertCircle
                          aria-hidden="true"
                          className="size-5 shrink-0 text-orange-600"
                        />
                        <div>
                          <span className="font-semibold">Bạn đang chỉnh sửa hồ sơ đã nộp:</span>{' '}
                          cập nhật thông tin hoặc thêm minh chứng mới, sau đó bấm{' '}
                          <strong>Nộp lại hồ sơ</strong> ở cuối trang.
                        </div>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setEditingSubmitted(false);
                          dispatch({ step: 4, type: 'step' });
                          scrollToStepperTop();
                        }}
                        className="shrink-0 cursor-pointer border-orange-300 bg-white font-semibold text-orange-800 hover:bg-orange-100"
                      >
                        Hủy chỉnh sửa
                      </Button>
                    </div>
                  )}
                  {/* Xem lại tiêu chí & thành tích đã khai báo (chỉ đọc, gọn trong khung cuộn) */}
                  {editingSubmitted && submitted && application && (
                    <SubmittedReviewPanel
                      application={application}
                      selectedExplicitIds={explicitResubmitIds}
                      onToggleExplicit={(id) =>
                        setExplicitResubmitIds((previous) =>
                          previous.includes(id)
                            ? previous.filter((item) => item !== id)
                            : [...previous, id],
                        )
                      }
                    />
                  )}
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                      <div>
                        <h4 className="text-xs font-bold text-slate-900">
                          Tiêu chí & thành tích đã khai báo ({reviewCriteria.length})
                        </h4>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          Xem lại các minh chứng đã chọn cho từng tiêu chí trước khi nộp hồ sơ cho
                          giảng viên duyệt.
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            const all: Record<string, boolean> = {};
                            reviewCriteria.forEach((c) => {
                              all[c.code] = true;
                            });
                            setReviewExpanded(all);
                          }}
                          className="h-7 border-slate-200 px-2.5 text-xs text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                        >
                          Mở rộng tất cả
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setReviewExpanded({})}
                          className="h-7 border-slate-200 px-2.5 text-xs text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                        >
                          Thu gọn tất cả
                        </Button>
                      </div>
                    </div>

                    <div className="max-h-[420px] overflow-y-auto rounded-xl border border-slate-200 bg-slate-50/50 p-3">
                      {reviewCriteria.length === 0 ? (
                        <p className="p-4 text-center text-xs text-slate-500">
                          Chưa khai báo tiêu chí nào. Vui lòng quay lại bước Chọn thành tích để chọn
                          minh chứng.
                        </p>
                      ) : (
                        <div className="grid gap-3">
                          {reviewCriteria.map((criterion) => (
                            <AchievementSelector
                              key={criterion.code}
                              criterion={criterion}
                              cycleId={cycleId}
                              achievements={effectiveAchievements}
                              disabled
                              selectedIds={selections[criterion.code] ?? []}
                              isExpanded={Boolean(reviewExpanded[criterion.code])}
                              onToggleExpand={() =>
                                setReviewExpanded((prev) => ({
                                  ...prev,
                                  [criterion.code]: !prev[criterion.code],
                                }))
                              }
                              onChange={() => undefined}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* PDF Download / Print Toolbar */}
                  <div className="shadow-3xs flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
                    <div className="min-w-0">
                      <h4 className="text-xs font-bold text-slate-900">
                        {previewDoc === 'LETTER'
                          ? 'Xem trước Đơn xin xét tuyển'
                          : 'Xem trước Kế hoạch học tập'}
                      </h4>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {previewDoc === 'LETTER'
                          ? 'Kiểm tra lại Đơn xin xét tuyển trước khi nộp hồ sơ cho giảng viên duyệt.'
                          : 'Kiểm tra lại Kế hoạch học tập trước khi nộp hồ sơ cho giảng viên duyệt.'}
                      </p>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      <div
                        role="group"
                        aria-label="Chọn tài liệu xem trước"
                        className="flex items-center gap-1 rounded-lg border border-slate-300 bg-slate-50 p-1"
                      >
                        <button
                          type="button"
                          aria-pressed={previewDoc === 'LETTER'}
                          onClick={() => setPreviewDoc('LETTER')}
                          className={`focus-visible:ring-accent/40 inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md px-2.5 text-xs font-semibold transition-colors outline-none focus-visible:ring-2 ${
                            previewDoc === 'LETTER'
                              ? 'bg-accent text-white shadow-2xs'
                              : 'text-slate-500 hover:bg-white hover:text-slate-800'
                          }`}
                        >
                          <FileText className="size-3.5" aria-hidden="true" />
                          Đơn xin xét tuyển
                        </button>
                        <button
                          type="button"
                          aria-pressed={previewDoc === 'STUDY_PLAN'}
                          onClick={() => setPreviewDoc('STUDY_PLAN')}
                          className={`focus-visible:ring-accent/40 inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md px-2.5 text-xs font-semibold transition-colors outline-none focus-visible:ring-2 ${
                            previewDoc === 'STUDY_PLAN'
                              ? 'bg-accent text-white shadow-2xs'
                              : 'text-slate-500 hover:bg-white hover:text-slate-800'
                          }`}
                        >
                          <NotebookPen className="size-3.5" aria-hidden="true" />
                          Kế hoạch học tập
                        </button>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleExportPdf}
                        disabled={isExportingPdf}
                        className="cursor-pointer border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        {isExportingPdf ? (
                          <LoaderCircle className="mr-1.5 size-3.5 animate-spin" />
                        ) : (
                          <Download className="text-accent mr-1.5 size-3.5" />
                        )}
                        Tải file PDF
                      </Button>

                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => window.print()}
                        className="cursor-pointer border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Printer className="text-accent mr-1.5 size-3.5" />
                        In hồ sơ (PDF)
                      </Button>

                      {application?.applicationPdfFileId && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            setPdfPreviewFile({
                              fileId: application.applicationPdfFileId!,
                              originalName: `Don_dang_ky_KSTN_${applicationForm.studentCode || 'SV'}.pdf`,
                              url: `${apiClient.defaults.baseURL}/achievement-evidence/${application.applicationPdfFileId}/download`,
                            })
                          }
                          className="border-accent/40 bg-accent-soft text-accent hover:bg-accent-soft cursor-pointer text-xs font-semibold"
                        >
                          <Eye className="mr-1.5 size-3.5" />
                          Xem PDF đã lưu
                        </Button>
                      )}
                    </div>
                  </div>

                  {/* Printable document container (gồm Đơn xin xét tuyển & Kế hoạch học tập) */}
                  <div id="kstn-combined-application-document" className="space-y-8">
                    {/* Đơn xin xét tuyển (Phụ lục 1) */}
                    <div
                      data-preview-doc="letter"
                      className={previewDoc === 'LETTER' ? undefined : 'hidden print:block'}
                    >
                      <KstnApplicationLetterPreview
                        achievements={effectiveAchievements}
                        applicationForm={applicationForm}
                        cycle={cycle}
                        selections={selections}
                        submittedAt={application?.submittedAt}
                      />
                    </div>

                    {/* Official Study Plan Document (Phụ lục đính kèm) */}
                    <div
                      data-preview-doc="study-plan"
                      className={previewDoc === 'STUDY_PLAN' ? undefined : 'hidden print:block'}
                    >
                      <StudyPlanDocument
                        studyPlan={studyPlan}
                        studentName={applicationForm.fullName || studentProfile?.name || ''}
                        studentCode={
                          applicationForm.studentCode || studentProfile?.studentCode || ''
                        }
                        submittedAt={application?.submittedAt}
                        defaultProgramName={cycle.programName || cycle.name}
                        defaultAcademicYear={cycle.academicYear || ''}
                        defaultCohortCode={studentProfile?.cohort || ''}
                      />
                    </div>
                  </div>

                  {/* Trạng thái hồ sơ */}
                  {submitted && (
                    <div className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-2xs sm:flex-row sm:items-center">
                      <div className="flex items-center gap-2.5">
                        <span className="text-xs font-semibold text-slate-500">
                          Trạng thái hồ sơ:
                        </span>
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${viewState.statusPresentation.badgeClassName}`}
                        >
                          <span
                            className={`size-1.5 rounded-full ${viewState.statusPresentation.dotClassName}`}
                          />
                          {viewState.statusPresentation.label}
                        </span>
                        {application?.outcomeStatus && (
                          <span className="rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-xs font-semibold text-teal-800">
                            {application.outcomeStatus === 'CLASS_ASSIGNED'
                              ? 'Đã xếp lớp'
                              : application.outcomeStatus === 'CONTINUED'
                                ? 'Tiếp tục học'
                                : 'Đã hoàn thành'}
                          </span>
                        )}
                        {resubmissionBadge(application) && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                            {resubmissionBadge(application)}
                          </span>
                        )}
                      </div>
                      {application?.submissionMethod === 'PAPER' && (
                        <div className="text-xs text-slate-500">
                          Hình thức nộp:{' '}
                          <strong className="text-slate-700">Hồ sơ giấy tại Khoa</strong>
                          {application.paperReceivedAt && (
                            <>
                              {' ('}
                              <strong className="text-slate-700">
                                Đã tiếp nhận ngày{' '}
                                {new Date(application.paperReceivedAt).toLocaleDateString('vi-VN')}
                              </strong>
                              {')'}
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {(application?.status === 'REJECTED' ||
                    application?.status === 'NEEDS_SUPPLEMENT') &&
                    application.decisionReason && (
                      <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
                        <strong>
                          {application.status === 'REJECTED'
                            ? 'Lý do từ chối:'
                            : 'Nội dung cần bổ sung:'}
                        </strong>{' '}
                        {application.decisionReason}
                      </div>
                    )}

                  {isIntakePaused && !isSupplementMode && !requiresCriteriaResubmission && (
                    <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
                      <AlertCircle className="mt-0.5 size-4 shrink-0 text-amber-600" />
                      <div>
                        <p className="font-bold">Đợt xét tuyển đang tạm dừng nhận hồ sơ mới</p>
                        <p className="mt-0.5 leading-relaxed text-amber-700">
                          Hệ thống hiện đang tạm dừng tiếp nhận hồ sơ xét tuyển lần đầu. Bạn vẫn có
                          thể hoàn thiện thông tin và lưu bản nháp để nộp sau khi đợt tiếp tục nhận
                          hồ sơ.
                        </p>
                      </div>
                    </div>
                  )}

                  {cycleClosed && (
                    <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-700">
                      <AlertCircle className="mt-0.5 size-4 shrink-0 text-slate-500" />
                      <div>
                        <p className="font-bold">Đợt xét tuyển đã kết thúc</p>
                        <p className="mt-0.5 leading-relaxed text-slate-600">
                          Thời hạn tham gia đợt xét tuyển này đã qua. Hệ thống đã khóa các thao tác
                          nộp mới, bổ sung và chỉnh sửa hồ sơ.
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Stepper Footer Controls */}
              {(!isViewingSubmitted || editingSubmitted) && (!readOnly || step < 4) && (
                <footer className="border-line flex flex-col gap-3 border-t pt-4 sm:flex-row sm:items-center">
                  {!readOnly && step > 1 && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        dispatch({ step: (step - 1) as ApplicationStep, type: 'step' });
                        scrollToStepperTop();
                      }}
                      className="border-slate-300"
                    >
                      <ArrowLeft className="mr-1.5 size-4" /> Quay lại
                    </Button>
                  )}

                  <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
                    {!readOnly && (
                      <div className="flex items-center gap-2">
                        {lastSavedAt && (
                          <span className="text-xs text-slate-500 italic">
                            ✓ Đã lưu nháp lúc{' '}
                            {new Intl.DateTimeFormat('vi-VN', {
                              hour: '2-digit',
                              minute: '2-digit',
                              day: '2-digit',
                              month: '2-digit',
                            }).format(new Date(lastSavedAt))}
                          </span>
                        )}
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => saveDraftMutation.mutate()}
                          disabled={saveDraftMutation.isPending || busy}
                          className="cursor-pointer border-slate-300 text-slate-700 hover:bg-slate-50"
                        >
                          {saveDraftMutation.isPending ? (
                            <LoaderCircle className="mr-1.5 size-4 animate-spin text-slate-500" />
                          ) : (
                            <Save className="mr-1.5 size-4 text-slate-500" />
                          )}
                          Lưu nháp
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => setShowWithdrawConfirm(true)}
                          disabled={busy || withdrawMutation.isPending}
                          className="cursor-pointer border-rose-300 text-rose-600 hover:border-rose-400 hover:bg-rose-50 hover:text-rose-700"
                        >
                          {withdrawMutation.isPending ? (
                            <LoaderCircle className="mr-1.5 size-4 animate-spin text-rose-500" />
                          ) : (
                            <Trash2 className="mr-1.5 size-4 text-rose-500" />
                          )}
                          Hủy bản nháp
                        </Button>
                      </div>
                    )}

                    {step < 4 ? (
                      <Button
                        type="button"
                        onClick={handleNext}
                        className="bg-accent hover:bg-accent-strong text-white"
                      >
                        Tiếp tục <ArrowRight className="ml-1.5 size-4" />
                      </Button>
                    ) : !readOnly ? (
                      <Button
                        type="button"
                        disabled={busy || isIntakeBlocked || missingMandatory.length > 0}
                        onClick={() => void handleSubmit()}
                        className="bg-accent hover:bg-accent-strong text-white"
                      >
                        {isSubmitting ? (
                          <LoaderCircle className="mr-1.5 size-4 animate-spin" />
                        ) : (
                          <Send className="mr-1.5 size-4" />
                        )}
                        {editingSubmitted
                          ? 'Nộp lại hồ sơ'
                          : requiresCriteriaResubmission
                            ? 'Nộp lại hồ sơ theo tiêu chí mới'
                            : isSupplementMode
                              ? 'Nộp lại hồ sơ bổ sung'
                              : 'Nộp hồ sơ xét tuyển'}
                      </Button>
                    ) : null}
                  </div>
                </footer>
              )}
            </div>
          )}
        </div>

        {/* Confirmation Modal for Withdrawing Draft */}
        <ConfirmationModal
          isOpen={showWithdrawConfirm}
          onClose={() => setShowWithdrawConfirm(false)}
          onConfirm={() => withdrawMutation.mutate()}
          isLoading={withdrawMutation.isPending}
          variant="destructive"
          title="Xác nhận hủy bản nháp hồ sơ"
          description="Bạn có chắc chắn muốn hủy bản nháp hồ sơ xét tuyển này không? Dữ liệu bạn đang điền cho đợt tuyển sinh này sẽ bị xóa. Các thành tích và minh chứng cá nhân trong kho của bạn vẫn được giữ nguyên an toàn."
          confirmText="Hủy bản nháp"
          cancelText="Giữ lại"
        />

        {/* File Preview Modal for PDF */}
        <FilePreviewModal file={pdfPreviewFile} onClose={() => setPdfPreviewFile(null)} />

        {/* Modal xác nhận nộp lại: liệt kê đúng thành tích mất hiệu lực */}
        {showResubmitConfirm && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Xác nhận nộp lại hồ sơ"
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
            onClick={() => setShowResubmitConfirm(false)}
          >
            <div
              className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl"
              onClick={(event) => event.stopPropagation()}
            >
              <h3 className="text-base font-bold text-slate-900">Xác nhận nộp lại hồ sơ</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-700">
                Kết quả duyệt trước của các thành tích này sẽ không còn hiệu lực sau khi nộp lại.
                Thành tích chuyển về Chờ duyệt và cần được giảng viên duyệt lại.
              </p>
              <ul className="mt-3 max-h-56 space-y-1.5 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm">
                {invalidatedImpactLines(confirmImpact).map((line) => (
                  <li
                    key={`${line.criterionCode}::${line.sourceAchievementId}`}
                    className="flex items-start justify-between gap-2"
                  >
                    <span className="font-medium text-slate-800">
                      {line.title ?? line.sourceAchievementId}
                      <span className="ml-1.5 text-xs font-normal text-slate-500">
                        ({line.criterionName ?? line.criterionCode})
                      </span>
                    </span>
                    <span className="shrink-0 rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                      {line.previousReviewStatus === 'APPROVED'
                        ? 'Đạt sẽ bị hủy hiệu lực'
                        : criterionReviewStatusLabel(line.previousReviewStatus ?? '')}
                    </span>
                  </li>
                ))}
                {invalidatedImpactLines(confirmImpact).length === 0 && (
                  <li className="text-xs text-slate-500">
                    Không có kết quả duyệt nào bị ảnh hưởng.
                  </li>
                )}
              </ul>
              <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowResubmitConfirm(false)}
                  className="cursor-pointer border-slate-300"
                >
                  Hủy, giữ kết quả cũ
                </Button>
                <Button
                  type="button"
                  disabled={busy}
                  onClick={() => void runSubmit(true)}
                  className="cursor-pointer bg-blue-700 font-semibold text-white hover:bg-blue-800"
                >
                  {isSubmitting ? (
                    <LoaderCircle className="mr-1.5 size-4 animate-spin" />
                  ) : (
                    <Send className="mr-1.5 size-4" />
                  )}
                  Xác nhận nộp lại
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Kết quả bản đã nộp (tách khỏi bản nháp đang sửa): hiển thị trạng thái/nhận
 * xét cho mọi kết quả và cho chọn "Nộp lại để duyệt" với thành tích đã có kết
 * quả, kể cả không sửa nội dung. Sửa nội dung/minh chứng tự được server đánh
 * dấu ảnh hưởng bằng fingerprint.
 */
function SubmittedReviewPanel({
  application,
  onToggleExplicit,
  selectedExplicitIds,
}: {
  application: StudentApplication;
  onToggleExplicit: (id: string) => void;
  selectedExplicitIds: string[];
}) {
  const lines = (application.selections ?? []).flatMap((selection) =>
    ((selection.items ?? []) as Array<Record<string, unknown>>).map((item) => ({
      criterionCode: selection.criterionCode,
      criterionName: selection.criterionName ?? selection.criterionCode,
      id: String(item.id ?? item.sourceAchievementId ?? ''),
      isResubmitted: item.isResubmitted === true,
      reviewStatus: String(item.reviewStatus ?? 'PENDING'),
      reviewerComment:
        typeof item.reviewerComment === 'string' ? (item.reviewerComment as string) : null,
      sourceAchievementId: String(item.sourceAchievementId ?? ''),
      title: (() => {
        const snapshot = item.snapshot as Record<string, unknown> | undefined;
        return typeof snapshot?.title === 'string' ? (snapshot.title as string) : undefined;
      })(),
    })),
  );
  if (lines.length === 0) {
    return null;
  }
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
      <h4 className="text-xs font-bold text-slate-900">Kết quả bản đã nộp</h4>
      <p className="mt-0.5 text-[11px] text-slate-500">
        Bản nháp đang sửa hiển thị ở các bước trên. Kết quả dưới đây chỉ thay đổi sau khi nộp lại
        thành công — nhấn Hủy sẽ không mất kết quả.
      </p>
      {application.decisionReason && (
        <p className="mt-2 rounded-lg border border-slate-200 bg-white p-2.5 text-xs text-slate-700">
          <strong>Nhận xét chung:</strong> {application.decisionReason}
        </p>
      )}
      <ul className="mt-2 space-y-1.5">
        {lines.map((line) => {
          const badge = achievementResubmitBadge({
            isResubmitted: line.isResubmitted,
            reviewStatus: line.reviewStatus,
          });
          const decided =
            line.reviewStatus === 'REJECTED' || line.reviewStatus === 'NEEDS_SUPPLEMENT';
          const checked = selectedExplicitIds.includes(line.id);
          return (
            <li
              key={`${line.criterionCode}::${line.sourceAchievementId}`}
              className="flex flex-col gap-1.5 rounded-lg border border-slate-200 bg-white p-2.5 text-xs sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <span className="font-semibold text-slate-800">
                  {line.title ?? line.sourceAchievementId}
                </span>
                <span className="ml-1.5 text-slate-500">({line.criterionName})</span>
                <span className="ml-1.5 font-medium text-slate-600">
                  · {criterionReviewStatusLabel(line.reviewStatus)}
                </span>
                {badge && (
                  <span className="ml-1.5 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                    {badge}
                  </span>
                )}
                {line.reviewerComment && (
                  <p className="mt-1 text-slate-600">
                    <strong>Nhận xét:</strong> {line.reviewerComment}
                  </p>
                )}
              </div>
              {decided && (
                <label className="flex shrink-0 cursor-pointer items-center gap-1.5 font-medium text-blue-800">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onToggleExplicit(line.id)}
                    className="size-4 cursor-pointer accent-blue-700"
                  />
                  Nộp lại để duyệt
                </label>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
