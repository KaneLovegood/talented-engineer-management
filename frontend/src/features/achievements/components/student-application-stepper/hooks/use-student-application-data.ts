import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useReducer, useState } from 'react';

import type { PreviewFile } from '@/components/ui/file-preview-modal';
import { saveApplicationDraft } from '@/features/achievements/api/achievements.api';
import {
  achievementQueryKeys,
  admissionCycleQueryOptions,
  applicationFormPrefillQueryOptions,
  myAchievementsQueryOptions,
  myApplicationByIdQueryOptions,
  myApplicationQueryOptions,
} from '@/features/achievements/hooks/achievements.queries';
import { preferApplicationAchievementSnapshots } from '@/features/achievements/lib/application-achievement-snapshots';
import type { ResubmissionImpactLine } from '@/features/achievements/lib/application-resubmission';
import { includeHistoricalApplicationCriteria } from '@/features/achievements/lib/historical-application-criteria';
import { deriveStudentApplicationState } from '@/features/achievements/lib/student-application-state';
import {
  findBlockingIssueForStep,
  validateApplicationSteps,
  type ApplicationValidationIssue,
} from '@/features/achievements/lib/student-application-validation';
import { shouldValidateApplicationStep } from '@/features/achievements/lib/student-application-view-policy';
import type {
  StudentAchievement,
} from '@/features/achievements/types/achievement.types';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { myProfileQueryOptions } from '@/features/programs/hooks/programs.queries';
import { notification } from '@/lib/notification';

import { achievementFromSnapshot } from '../lib/prefill-snapshot';
import { buildSupplementGroups } from '../lib/supplement-groups';
import {
  applicationScreenReducer,
  initialScreenState,
  STEP_ID_BY_NUMBER,
  type ApplicationStep,
  type StudentApplicationStepperProps,
} from '../lib/step-definitions';

export interface UseStudentApplicationDataInput {
  achievements: StudentApplicationStepperProps['achievements'];
  applicationId?: string;
  cycleId: string;
  initialTab?: 'CRITERIA_INFO' | 'APPLY_STEPPER';
}

export function useStudentApplicationData({
  applicationId,
  cycleId,
  achievements,
  initialTab = 'CRITERIA_INFO',
}: UseStudentApplicationDataInput) {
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

  const isIntakePaused = Boolean(cycle?.intakePaused && cycle?.status === 'IN_PROGRESS');
  const missingMandatory = validation.missingMandatoryCriteria;

  const mandatoryCount = cycle ? cycle.criteria.filter((item) => item.isMandatory).length : 0;
  const cycleClosed = viewState ? viewState.cycleClosed : false;
  const isIntakeBlocked = viewState ? viewState.isIntakeBlocked : false;
  const isRejected = viewState ? viewState.mode === 'REJECTED' : false;
  // Hồ sơ không đạt nộp lại trên cùng hồ sơ khi backend cho phép (thay cho
  // luồng tạo attempt mới).
  const canReapplyPanel = isRejected && canEditSubmitted && !editingSubmitted;
  const isSupplementMode = viewState ? viewState.mode === 'SUPPLEMENT' : false;
  const requiresCriteriaResubmission = viewState
    ? viewState.mode === 'CRITERIA_RESUBMISSION'
    : false;
  const submitted = viewState ? viewState.hasSubmittedSuccessfully : false;
  const isViewingSubmitted = submitted && !isSupplementMode && !requiresCriteriaResubmission;
  const submissionDate = application?.submittedAt || application?.updatedAt;

  const supplementGroups = useMemo(
    () => buildSupplementGroups({ application, criteria: cycle?.criteria ?? [] }),
    [application, cycle?.criteria],
  );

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

  return {
    activeTab,
    application,
    applicationCriteria,
    applicationForm,
    applicationPayload,
    applicationQuery,
    baseReadOnly,
    canEditSubmitted,
    canReapplyPanel,
    confirmImpact,
    cycle,
    cycleClosed,
    cycleId,
    cycleQuery,
    dispatch,
    draftCacheKey,
    editingSubmitted,
    effectiveAchievements,
    expandedCriteria,
    explicitResubmitIds,
    handleNext,
    hasClass,
    hasDob,
    hasPhone,
    initialTab,
    isExportingPdf,
    isHistory,
    isIntakeBlocked,
    isIntakePaused,
    isProfileComplete,
    isRejected,
    isSubmittingApplication,
    isSupplementMode,
    isViewingSubmitted,
    lastSavedAt,
    mandatoryCount,
    mandatoryStudentCriteria,
    message,
    missingMandatory,
    myAchievementsQuery,
    payloadSelections,
    pdfPreviewFile,
    prefill,
    prefillQuery,
    previewDoc,
    profileQuery,
    queryClient,
    rawAchievements,
    readOnly,
    reportBlockingIssue,
    requiresCriteriaResubmission,
    reviewCriteria,
    reviewExpanded,
    router,
    screen,
    scrollToStepperTop,
    selections,
    setActiveTab,
    setConfirmImpact,
    setEditingSubmitted,
    setExpandedCriteria,
    setExplicitResubmitIds,
    setIsExportingPdf,
    setIsSubmittingApplication,
    setLastSavedAt,
    setPdfPreviewFile,
    setPreviewDoc,
    setReviewExpanded,
    setShowFormErrors,
    setShowResubmitConfirm,
    setShowWithdrawConfirm,
    showFormErrors,
    showResubmitConfirm,
    showWithdrawConfirm,
    step,
    studentProfile,
    studyPlan,
    submissionDate,
    submissionMethod,
    submitted,
    supplementGroups,
    user,
    validation,
    viewState,
  };
}

export type StudentApplicationScreenData = ReturnType<typeof useStudentApplicationData>;
