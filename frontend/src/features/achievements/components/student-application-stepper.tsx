'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronUp,
  Clock,
  Download,
  Eye,
  FileText,
  LoaderCircle,
  Printer,
  RotateCcw,
  Send,
  Sparkles,
  User,
} from 'lucide-react';
import Link from 'next/link';
import React, { useEffect, useMemo, useReducer, useState } from 'react';

import { BackButton } from '@/components/ui/back-button';
import { Button } from '@/components/ui/button';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import { FilePreviewModal, type PreviewFile } from '@/components/ui/file-preview-modal';
import { ApplicationSkeleton } from '@/components/ui/skeleton';
import {
  reapplyApplication,
  saveApplicationDraft,
  submitApplication,
  uploadAchievementAttachment,
  withdrawApplication,
} from '@/features/achievements/api/achievements.api';
import { AchievementSelector } from '@/features/achievements/components/achievement-selector';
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
  myApplicationQueryOptions,
} from '@/features/achievements/hooks/achievements.queries';
import type {
  StudentAchievement,
  StudentApplication,
  StudyPlanData,
} from '@/features/achievements/types/achievement.types';
import { isAchievementBelowFloor } from '@/features/achievements/utils/criterion-floor';
import { exportApplicationAndStudyPlanPdf } from '@/features/achievements/utils/export-application-pdf';
import { IntakePausedBadge } from '@/features/admission-cycles/components/admission-cycle-status-badge';
import { apiClient } from '@/features/auth/api/auth.api';
import { myProfileQueryOptions } from '@/features/programs/hooks/programs.queries';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification } from '@/lib/notification';

interface ApplicationScreenState {
  applicationForm: Partial<ApplicationFormData>;
  studyPlan: StudyPlanData;
  initialized: boolean;
  message: { error: boolean; text: string } | null;
  selections: Record<string, string[]>;
  step: number;
  submissionMethod: 'ONLINE' | 'PAPER';
}

type ApplicationScreenAction =
  | { application: StudentApplication; type: 'initialize' }
  | { criterionCode: string; ids: string[]; type: 'select' }
  | { field: keyof ApplicationFormData; type: 'form_field'; value: unknown }
  | { form: Partial<ApplicationFormData>; type: 'form_prefill' }
  | { plan: StudyPlanData; type: 'study_plan' }
  | { message: ApplicationScreenState['message']; type: 'message' }
  | { method: 'ONLINE' | 'PAPER'; type: 'submission_method' }
  | { step: number; type: 'step' };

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
      const selectionsMap = Object.fromEntries(
        app.selections.map((item) => [item.criterionCode, item.achievementIds]),
      );
      const isSubmitted = Boolean(
        app.status &&
        app.status !== 'DRAFT' &&
        app.status !== 'AWAITING_SUBMISSION' &&
        !app.requiresCriteriaResubmission,
      );
      return {
        ...state,
        applicationForm:
          (app.applicationForm as Partial<ApplicationFormData>) || state.applicationForm,
        studyPlan: (app.studyPlan as StudyPlanData) || state.studyPlan,
        initialized: true,
        selections: selectionsMap,
        step: isSubmitted ? 4 : app.requiresCriteriaResubmission ? 2 : state.step,
        submissionMethod: app.submissionMethod || 'ONLINE',
      };
    }
    case 'form_prefill':
      return {
        ...state,
        applicationForm: {
          ...action.form,
          ...state.applicationForm,
        },
      };
    case 'form_field':
      return {
        ...state,
        applicationForm: {
          ...state.applicationForm,
          [action.field]: action.value,
        },
      };
    case 'study_plan':
      return { ...state, studyPlan: action.plan };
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
    case 'submission_method':
      return { ...state, submissionMethod: action.method };
    case 'step':
      return { ...state, step: Math.max(1, Math.min(4, action.step)) };
  }
}

const STEP_LABELS = [
  'Xác nhận thông tin',
  'Chọn thành tích',
  'Kế hoạch học tập',
  'Kiểm tra và nộp',
];

export function StudentApplicationStepper({
  cycleId,
  achievements,
  initialTab = 'CRITERIA_INFO',
  onApplicationChanged,
  onClose,
}: {
  achievements: StudentAchievement[];
  cycleId: string;
  initialTab?: 'CRITERIA_INFO' | 'APPLY_STEPPER';
  onApplicationChanged: () => Promise<void>;
  onClose?: () => void;
}) {
  const queryClient = useQueryClient();
  const cycleQuery = useQuery(admissionCycleQueryOptions(cycleId));
  const applicationQuery = useQuery(myApplicationQueryOptions(cycleId));
  const prefillQuery = useQuery(applicationFormPrefillQueryOptions(cycleId));
  const myAchievementsQuery = useQuery(myAchievementsQueryOptions(true));
  const profileQuery = useQuery(myProfileQueryOptions(true));
  const rawAchievements = myAchievementsQuery.data ?? achievements;
  const studentProfile = profileQuery.data ?? null;

  const hasPhone = Boolean(studentProfile?.phone?.trim());
  const hasDob = Boolean(studentProfile?.dateOfBirth?.trim());
  const hasClass = Boolean(studentProfile?.className?.trim());
  const isProfileComplete = hasPhone && hasDob && hasClass;

  const [screen, dispatch] = useReducer(applicationScreenReducer, initialScreenState);
  const [activeTab, setActiveTab] = useState<'CRITERIA_INFO' | 'APPLY_STEPPER'>(initialTab);
  const [isWithdrawModalOpen, setIsWithdrawModalOpen] = useState(false);
  const [expandedCriteria, setExpandedCriteria] = useState<Record<string, boolean>>({});
  const [showFormErrors, setShowFormErrors] = useState(false);
  const [isSubmittingApplication, setIsSubmittingApplication] = useState(false);

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  const cycle = cycleQuery.data ?? null;
  const application = applicationQuery.data ?? null;

  const effectiveAchievements = useMemo(() => {
    const list: StudentAchievement[] = [...rawAchievements];
    if (application?.selections) {
      for (const sel of application.selections as any[]) {
        if (sel.items) {
          for (const item of sel.items) {
            const id = item.sourceAchievementId || item.id;
            if (id && !list.some((a) => a.id === id)) {
              list.push({
                id,
                title: item.title || item.snapshot?.title || 'Thành tích',
                achievementTypeName: item.snapshot?.achievementTypeName || 'Thành tích',
                category: item.snapshot?.category,
                numericValue: item.snapshot?.numericValue,
                textValue: item.snapshot?.textValue,
                level: item.snapshot?.level,
                attributes: item.snapshot?.attributes || {},
                status: item.reviewStatus,
                reviewerComment: item.reviewerComment,
                evidenceFiles: item.snapshot?.evidenceFiles || item.snapshot?.files || [],
                ...item.snapshot,
              });
            }
          }
        }
      }
    }
    return list;
  }, [rawAchievements, application?.selections]);

  const prefill = prefillQuery.data ?? null;
  const { applicationForm, message, selections, step, studyPlan, submissionMethod } = screen;
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [pdfPreviewFile, setPdfPreviewFile] = useState<PreviewFile | null>(null);

  const saveDraftMutation = useMutation({
    mutationFn: (input: {
      applicationForm?: Record<string, unknown>;
      studyPlan?: StudyPlanData | Record<string, unknown>;
      applicationPdfFileId?: string;
      selections: StudentApplication['selections'];
      submissionMethod?: 'ONLINE' | 'PAPER';
    }) => saveApplicationDraft(cycleId, input),
    onSuccess: (saved) => {
      queryClient.setQueryData(achievementQueryKeys.application(cycleId), saved);
      void queryClient.invalidateQueries({ queryKey: achievementQueryKeys.applications() });
    },
  });

  const submitMutation = useMutation({
    mutationFn: async (input: {
      applicationForm?: Record<string, unknown>;
      studyPlan?: StudyPlanData | Record<string, unknown>;
      applicationPdfFileId?: string;
      selections: StudentApplication['selections'];
      submissionMethod?: 'ONLINE' | 'PAPER';
    }) => {
      await saveApplicationDraft(cycleId, input);
      return submitApplication(cycleId);
    },
    onSuccess: (submittedApp) => {
      queryClient.setQueryData(achievementQueryKeys.application(cycleId), submittedApp);
      void queryClient.invalidateQueries({ queryKey: achievementQueryKeys.applications() });
    },
  });

  const reapplyMutation = useMutation({
    mutationFn: () => reapplyApplication(cycleId),
    onSuccess: (updated) => {
      queryClient.setQueryData(achievementQueryKeys.application(cycleId), updated);
      void queryClient.invalidateQueries({ queryKey: achievementQueryKeys.applications() });
      void onApplicationChanged();
      notification.success('Hồ sơ đã được mở lại để bạn cập nhật và đăng ký xét tuyển.');
      setActiveTab('APPLY_STEPPER');
      dispatch({ application: updated, type: 'initialize' });
      dispatch({ step: 1, type: 'step' });
    },
    onError: (err) => {
      notification.error(getApiErrorMessage(err, { fallback: 'Không thể xét tuyển lại.' }));
    },
  });

  const withdrawMutation = useMutation({
    mutationFn: () => withdrawApplication(cycleId),
    onSuccess: () => {
      queryClient.setQueryData(achievementQueryKeys.application(cycleId), null);
      void queryClient.invalidateQueries({ queryKey: achievementQueryKeys.applications() });
      notification.success('Đã rút hồ sơ nháp thành công.');
      setIsWithdrawModalOpen(false);
      onClose?.();
    },
    onError: (err) => {
      notification.error(getApiErrorMessage(err, { fallback: 'Không thể rút hồ sơ nháp.' }));
    },
  });

  // Sync application state
  useEffect(() => {
    if (application && !screen.initialized) {
      dispatch({ application, type: 'initialize' });
      // Keep activeTab as 'CRITERIA_INFO' by default per requirement
    } else if (!application && applicationQuery.isFetched && !screen.initialized) {
      dispatch({
        application: {
          _id: '',
          applicationForm: {},
          cycleId,
          historicalVersions: [],
          selections: [],
          status: 'DRAFT',
          studentId: '',
          submissionMethod: 'ONLINE',
          version: 1,
        } as unknown as StudentApplication,
        type: 'initialize',
      });
    }
  }, [application, applicationQuery.isFetched, cycleId, screen.initialized]);

  // Apply prefill once prefill data arrives and if fields are not filled
  useEffect(() => {
    if (
      prefill &&
      screen.initialized &&
      (!applicationForm.fullName || !applicationForm.studentCode)
    ) {
      const prefilled: Partial<ApplicationFormData> = {};
      (Object.keys(prefill) as Array<keyof typeof prefill>).forEach((k) => {
        if (prefill[k]?.value !== null && prefill[k]?.value !== undefined) {
          (prefilled as any)[k] = prefill[k].value;
        }
      });

      if (studentProfile) {
        if (!prefilled.className && studentProfile.className) {
          prefilled.className = studentProfile.className;
        }
        if (!prefilled.phone && studentProfile.phone) {
          prefilled.phone = studentProfile.phone;
        }
        if (!prefilled.dateOfBirth && studentProfile.dateOfBirth) {
          prefilled.dateOfBirth = studentProfile.dateOfBirth;
        }
        if (!prefilled.placeOfBirth && studentProfile.placeOfBirth) {
          prefilled.placeOfBirth = studentProfile.placeOfBirth;
        }
        if (!prefilled.specialization && studentProfile.specialization) {
          prefilled.specialization = studentProfile.specialization;
        }
      }

      // Nếu ngành đang gán từ đợt tuyển là "Kỹ thuật phần mềm" hoặc sinh viên học lớp DHKTPM,
      // theo cơ cấu đào tạo thì Ngành của sinh viên là "Công nghệ thông tin", Chuyên ngành là "Kỹ thuật phần mềm"
      if (
        (prefilled.majorName === 'Kỹ thuật phần mềm' || prefilled.className?.includes('KTPM')) &&
        !prefilled.specialization
      ) {
        prefilled.majorName = 'Công nghệ thông tin';
        prefilled.specialization = 'Kỹ thuật phần mềm';
      }

      dispatch({ form: prefilled, type: 'form_prefill' });
    }
  }, [
    prefill,
    screen.initialized,
    applicationForm.fullName,
    applicationForm.studentCode,
    studentProfile,
  ]);

  // Also sync profile fields if they are missing in applicationForm and user hasn't typed them yet
  useEffect(() => {
    if (
      studentProfile &&
      screen.initialized &&
      (!application ||
        application.status === 'DRAFT' ||
        application.status === 'AWAITING_SUBMISSION')
    ) {
      const updates: Partial<ApplicationFormData> = {};
      if (!applicationForm.className?.trim() && studentProfile.className?.trim()) {
        updates.className = studentProfile.className.trim();
      }
      if (!applicationForm.phone?.trim() && studentProfile.phone?.trim()) {
        updates.phone = studentProfile.phone.trim();
      }
      if (!applicationForm.dateOfBirth?.trim() && studentProfile.dateOfBirth?.trim()) {
        updates.dateOfBirth = studentProfile.dateOfBirth.trim();
      }
      if (!applicationForm.placeOfBirth?.trim() && studentProfile.placeOfBirth?.trim()) {
        updates.placeOfBirth = studentProfile.placeOfBirth.trim();
      }
      if (!applicationForm.specialization?.trim() && studentProfile.specialization?.trim()) {
        updates.specialization = studentProfile.specialization.trim();
      }
      if (Object.keys(updates).length > 0) {
        dispatch({ form: updates, type: 'form_prefill' });
      }
    }
  }, [
    studentProfile,
    screen.initialized,
    application,
    applicationForm.className,
    applicationForm.phone,
    applicationForm.dateOfBirth,
    applicationForm.placeOfBirth,
    applicationForm.specialization,
  ]);

  // Apply study plan defaults if not filled
  useEffect(() => {
    if (cycle && screen.initialized && (!studyPlan.programName || !studyPlan.academicYear)) {
      const currentProgramName = cycle.programName || cycle.name || '';
      const currentAcademicYear = cycle.academicYear || '';
      const currentCohortCode = studentProfile?.cohort || '';
      const hasExistingItems = studyPlan.items && studyPlan.items.length > 0;

      dispatch({
        plan: {
          ...studyPlan,
          programName: studyPlan.programName || currentProgramName,
          academicYear: studyPlan.academicYear || currentAcademicYear,
          cohortCode: studyPlan.cohortCode || currentCohortCode,
          items: hasExistingItems
            ? studyPlan.items
            : [
                {
                  id: 'stage-1',
                  stage: 'Học kỳ 5 (Năm 3)',
                  goals: '',
                  expectedOutcome: '',
                  notes: '',
                },
                {
                  id: 'stage-2',
                  stage: 'Học kỳ 6 (Năm 3)',
                  goals: '',
                  expectedOutcome: '',
                  notes: '',
                },
              ],
        },
        type: 'study_plan',
      });
    }
  }, [cycle, screen.initialized, studentProfile, studyPlan]);

  const isEnded = cycle ? cycle.status === 'ENDED' : false;
  const expired = cycle
    ? isEnded || Date.now() > new Date(cycle.applicationEndAt).getTime()
    : false;
  const isIntakePaused = Boolean(cycle?.intakePaused && cycle?.status === 'IN_PROGRESS');
  const isSupplementMode = application?.status === 'NEEDS_SUPPLEMENT';
  const isRejected = application?.status === 'REJECTED' || application?.result === 'NOT_ADMITTED';
  // A promotion/completion roster row is created for the student up front and
  // behaves like a draft until they submit it.
  const isDraft = application?.status === 'DRAFT' || application?.status === 'AWAITING_SUBMISSION';
  const isUnderReview = application?.status === 'UNDER_REVIEW';
  const isResubmitted = application?.status === 'RESUBMITTED';
  const requiresCriteriaResubmission = Boolean(application?.requiresCriteriaResubmission);
  const submitted = Boolean(
    application && !isDraft && !isSupplementMode && !isRejected && !requiresCriteriaResubmission,
  );
  const readOnly = expired || (submitted && !requiresCriteriaResubmission) || isRejected;

  useEffect(() => {
    if (
      !profileQuery.isLoading &&
      !isProfileComplete &&
      !submitted &&
      !isRejected &&
      !isSupplementMode &&
      activeTab === 'APPLY_STEPPER'
    ) {
      setActiveTab('CRITERIA_INFO');
    }
  }, [
    profileQuery.isLoading,
    isProfileComplete,
    submitted,
    isRejected,
    isSupplementMode,
    activeTab,
  ]);

  const mandatoryStudentCriteria = useMemo(() => {
    if (!cycle) {
      return [];
    }
    return cycle.criteria.filter((c) => c.isMandatory && c.requiresStudentSelection);
  }, [cycle]);

  const missingMandatory = useMemo(() => {
    return mandatoryStudentCriteria.filter((criterion) => {
      const ids = selections[criterion.code] ?? [];
      if (ids.length === 0) {
        return true;
      }
      const selectedAchs = effectiveAchievements.filter((a) => ids.includes(a.id));
      const validAchs = selectedAchs.filter((a) => !isAchievementBelowFloor(a, criterion).isBelow);
      return validAchs.length === 0;
    });
  }, [mandatoryStudentCriteria, selections, effectiveAchievements]);

  const payloadSelections = useMemo(
    () =>
      Object.entries(selections)
        .filter(([, achievementIds]) => achievementIds.length)
        .map(([criterionCode, achievementIds]) => ({ criterionCode, achievementIds })),
    [selections],
  );

  const getStep1MissingFields = () => {
    const missing: string[] = [];
    if (!applicationForm.fullName?.trim()) {
      missing.push('Họ và tên');
    }
    if (!applicationForm.dateOfBirth?.trim()) {
      missing.push('Ngày sinh');
    }
    if (!applicationForm.studentCode?.trim()) {
      missing.push('MSSV');
    }
    if (!applicationForm.className?.trim()) {
      missing.push('Lớp');
    }
    if (!applicationForm.cohortCode?.trim()) {
      missing.push('Khóa học');
    }
    if (!applicationForm.majorName?.trim()) {
      missing.push('Ngành');
    }
    if (!applicationForm.facultyName?.trim()) {
      missing.push('Khoa / Viện');
    }
    if (!applicationForm.commitmentAccepted) {
      missing.push('Cam kết tính trung thực');
    }
    return missing;
  };

  const isStep1Complete = useMemo(() => {
    return Boolean(
      applicationForm.fullName?.trim() &&
      applicationForm.dateOfBirth?.trim() &&
      applicationForm.studentCode?.trim() &&
      applicationForm.className?.trim() &&
      applicationForm.cohortCode?.trim() &&
      applicationForm.majorName?.trim() &&
      applicationForm.facultyName?.trim() &&
      applicationForm.commitmentAccepted,
    );
  }, [applicationForm]);

  const isStep2Complete = useMemo(() => {
    return missingMandatory.length === 0;
  }, [missingMandatory]);

  const isStep3Complete = useMemo(() => {
    return Boolean(
      studyPlan.items &&
      studyPlan.items.length > 0 &&
      studyPlan.items.some((item) => item.goals?.trim()),
    );
  }, [studyPlan]);

  const handleNext = () => {
    if (step === 1) {
      const missing = getStep1MissingFields();
      if (missing.length > 0) {
        setShowFormErrors(true);
        notification.error(`Vui lòng hoàn thiện các mục bắt buộc: ${missing.join(', ')}.`);
        return;
      }
      setShowFormErrors(false);
      dispatch({ step: 2, type: 'step' });
      return;
    }
    if (step === 2) {
      if (missingMandatory.length > 0) {
        notification.error(
          `Vui lòng chọn minh chứng đạt điểm sàn cho các tiêu chí bắt buộc: ${missingMandatory.map((c) => c.name).join(', ')}.`,
        );
        return;
      }
      if (cycle) {
        for (const sel of payloadSelections) {
          const crit = cycle.criteria.find((c) => c.code === sel.criterionCode);
          if (crit) {
            const achs = effectiveAchievements.filter((a) => sel.achievementIds.includes(a.id));
            for (const a of achs) {
              const check = isAchievementBelowFloor(a, crit);
              if (check.isBelow) {
                notification.error(
                  `Tiêu chí "${crit.name}" có minh chứng "${a.title}" không đạt điểm sàn tối thiểu (${check.floor}). Vui lòng bỏ chọn hoặc thay thế.`,
                );
                return;
              }
            }
          }
        }
      }
      dispatch({ step: 3, type: 'step' });
      return;
    }
    if (step === 3) {
      if (!isStep3Complete) {
        setShowFormErrors(true);
        notification.error('Vui lòng thêm ít nhất một nội dung trong Kế hoạch học tập.');
        return;
      }
      setShowFormErrors(false);
      dispatch({ step: 4, type: 'step' });
    }
  };

  async function handleSaveDraft() {
    dispatch({ message: null, type: 'message' });
    try {
      await saveDraftMutation.mutateAsync({
        applicationForm: applicationForm as Record<string, unknown>,
        studyPlan,
        applicationPdfFileId: application?.applicationPdfFileId || undefined,
        selections: payloadSelections,
        submissionMethod,
      });
      dispatch({
        message: {
          error: false,
          text: 'Đã lưu hồ sơ nháp, thông tin đơn xét tuyển và kế hoạch học tập thành công.',
        },
        type: 'message',
      });
      await onApplicationChanged();
      notification.success('Đã lưu hồ sơ nháp.');
    } catch (error) {
      const errText = getApiErrorMessage(error, {
        fallback: 'Không thể lưu hồ sơ nháp. Vui lòng thử lại.',
      });
      dispatch({ message: { error: true, text: errText }, type: 'message' });
      notification.error(errText);
    }
  }

  const handleExportPdf = async () => {
    try {
      setIsExportingPdf(true);
      const letterEl = document.getElementById('kstn-application-letter');
      const planEl = document.getElementById('kstn-study-plan-document');
      const { download } = await exportApplicationAndStudyPlanPdf(
        [letterEl, planEl],
        `Don_xet_tuyen_va_Lo_trinh_KSTN_${applicationForm.studentCode || 'SV'}.pdf`,
      );
      download();
      notification.success('Đã xuất và tải xuống file PDF hồ sơ.');
    } catch (err) {
      notification.error('Không thể xuất file PDF. Vui lòng thử lại hoặc dùng nút In hồ sơ.');
    } finally {
      setIsExportingPdf(false);
    }
  };

  async function handleSubmit() {
    if (busy || isSubmittingApplication) {
      return;
    }

    if (expired) {
      notification.error('Đợt xét tuyển đã kết thúc. Không thể nộp hoặc bổ sung hồ sơ.');
      return;
    }

    if (isIntakePaused && !isSupplementMode && !requiresCriteriaResubmission) {
      notification.error('Đợt xét tuyển đang tạm dừng nhận hồ sơ mới.');
      return;
    }

    if (!isStep1Complete) {
      setShowFormErrors(true);
      dispatch({
        message: {
          error: true,
          text: 'Vui lòng hoàn thiện tất cả các trường thông tin bắt buộc (*) và xác nhận cam kết trong Đơn xin xét tuyển (Bước 1).',
        },
        type: 'message',
      });
      dispatch({ step: 1, type: 'step' });
      notification.error('Vui lòng hoàn thiện tất cả thông tin bắt buộc trong Đơn xin xét tuyển.');
      return;
    }

    if (missingMandatory.length) {
      dispatch({
        message: {
          error: true,
          text: `Còn thiếu tiêu chí bắt buộc hoặc minh chứng chưa đạt điểm sàn: ${missingMandatory.map((item) => item.name).join(', ')}.`,
        },
        type: 'message',
      });
      dispatch({ step: 2, type: 'step' });
      notification.error(
        `Còn thiếu tiêu chí bắt buộc hoặc minh chứng chưa đạt điểm sàn: ${missingMandatory.map((item) => item.name).join(', ')}.`,
      );
      return;
    }

    if (cycle) {
      for (const sel of payloadSelections) {
        const crit = cycle.criteria.find((c) => c.code === sel.criterionCode);
        if (crit) {
          const achs = effectiveAchievements.filter((a) => sel.achievementIds.includes(a.id));
          for (const a of achs) {
            const check = isAchievementBelowFloor(a, crit);
            if (check.isBelow) {
              const msg = `Tiêu chí "${crit.name}" có minh chứng "${a.title}" không đạt điểm sàn tối thiểu (${check.floor}). Vui lòng kiểm tra lại trước khi nộp.`;
              dispatch({ message: { error: true, text: msg }, type: 'message' });
              dispatch({ step: 2, type: 'step' });
              notification.error(msg);
              return;
            }
          }
        }
      }
    }

    if (!isStep3Complete) {
      setShowFormErrors(true);
      dispatch({
        message: {
          error: true,
          text: 'Vui lòng thêm ít nhất một nội dung trong Kế hoạch học tập (Bước 3).',
        },
        type: 'message',
      });
      dispatch({ step: 3, type: 'step' });
      notification.error('Vui lòng hoàn thiện Kế hoạch học tập trước khi nộp.');
      return;
    }

    setIsSubmittingApplication(true);
    dispatch({ message: null, type: 'message' });

    let generatedPdfFileId = application?.applicationPdfFileId || undefined;
    try {
      const letterEl = document.getElementById('kstn-application-letter');
      const planEl = document.getElementById('kstn-study-plan-document');
      if (letterEl && planEl) {
        const { file: pdfFile } = await exportApplicationAndStudyPlanPdf(
          [letterEl, planEl],
          `Don_xet_tuyen_va_Ke_hoach_hoc_tap_KSTN_${applicationForm.studentCode || 'SV'}.pdf`,
        );
        // Kiểm tra dung lượng PDF <= 9.5MB tránh vượt ngưỡng Multer (10MB)
        if (pdfFile.size <= 9.5 * 1024 * 1024) {
          const uploaded = await uploadAchievementAttachment(pdfFile);
          generatedPdfFileId = uploaded.id;
        } else {
          console.warn(`PDF size ${pdfFile.size} exceeds safe limit, skipping auto-upload.`);
        }
      }
    } catch (pdfErr) {
      console.warn('Could not auto-generate PDF file on submit:', pdfErr);
    }

    try {
      await submitMutation.mutateAsync({
        applicationForm: applicationForm as Record<string, unknown>,
        studyPlan,
        applicationPdfFileId: generatedPdfFileId,
        selections: payloadSelections,
        submissionMethod,
      });
      dispatch({ step: 4, type: 'step' });
      dispatch({
        message: {
          error: false,
          text:
            submissionMethod === 'PAPER'
              ? 'Đã nộp hồ sơ xét tuyển thành công! Vui lòng in đơn kèm kế hoạch học tập và nộp kèm minh chứng tại Văn phòng Khoa để được xác nhận.'
              : 'Đã nộp hồ sơ xét tuyển và kế hoạch học tập trực tuyến thành công.',
        },
        type: 'message',
      });
      await onApplicationChanged();
      notification.success('Đã nộp hồ sơ xét tuyển thành công!');
    } catch (error: any) {
      const errResponse = error?.response?.data;
      const errCode = errResponse?.code;
      const errText = getApiErrorMessage(error, {
        fallback: 'Không thể nộp hồ sơ. Vui lòng kiểm tra lại.',
      });
      dispatch({ message: { error: true, text: errText }, type: 'message' });
      notification.error(errText);

      if (errCode === 'APPLICATION_FORM_INCOMPLETE') {
        dispatch({ step: 1, type: 'step' });
        setShowFormErrors(true);
      } else {
        dispatch({ step: 2, type: 'step' });
        if (errResponse?.criterionCode) {
          setExpandedCriteria((prev) => ({ ...prev, [errResponse.criterionCode]: true }));
        }
      }
    } finally {
      setIsSubmittingApplication(false);
    }
  }

  const loading = cycleQuery.isPending || applicationQuery.isPending;
  const busy =
    isSubmittingApplication ||
    saveDraftMutation.isPending ||
    submitMutation.isPending ||
    withdrawMutation.isPending;

  if (loading || !cycle) {
    return (
      <div className="space-y-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-xs">
          <ApplicationSkeleton />
        </div>
      </div>
    );
  }

  const mandatoryCount = cycle.criteria.filter((item) => item.isMandatory).length;

  return (
    <div className="animate-in fade-in space-y-4 duration-150">
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        {/* Page Header */}
        <div className="border-b border-slate-200 bg-slate-50/70 p-6 sm:p-7">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              {onClose && (
                <BackButton
                  onClick={onClose}
                  title="Quay lại danh sách hồ sơ"
                  className="mt-0.5 size-8 shrink-0 rounded-[8px] border border-slate-200 bg-white text-slate-600 shadow-none transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
                />
              )}
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md bg-blue-100 px-2.5 py-0.5 text-[11px] font-bold text-blue-900">
                    Đợt {cycle.roundNumber} {cycle.roundNumber > 1 ? '(Bổ sung)' : ''}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      expired
                        ? 'border border-rose-200 bg-rose-50 text-rose-700'
                        : requiresCriteriaResubmission
                          ? 'border border-orange-300 bg-orange-50 text-orange-700'
                          : isSupplementMode
                            ? 'border border-orange-300 bg-orange-50 text-orange-700'
                            : isRejected
                              ? 'border border-rose-200 bg-rose-50 text-rose-700'
                              : isResubmitted
                                ? 'border border-blue-200 bg-blue-50 text-blue-700'
                                : isUnderReview
                                  ? 'border border-indigo-200 bg-indigo-50 text-indigo-700'
                                  : application?.status === 'APPROVED'
                                    ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
                                    : application?.status === 'SCORED'
                                      ? 'border border-teal-200 bg-teal-50 text-teal-700'
                                      : submitted
                                        ? 'border border-blue-200 bg-blue-50 text-blue-700'
                                        : isDraft
                                          ? 'border border-amber-200 bg-amber-50 text-amber-700'
                                          : 'border border-blue-200 bg-blue-50 text-blue-700'
                    }`}
                  >
                    <span
                      className={`size-1.5 rounded-full ${
                        expired
                          ? 'bg-rose-500'
                          : requiresCriteriaResubmission || isSupplementMode
                            ? 'animate-pulse bg-orange-500'
                            : isRejected
                              ? 'bg-rose-500'
                              : isResubmitted
                                ? 'bg-blue-500'
                                : isUnderReview
                                  ? 'animate-pulse bg-indigo-500'
                                  : submitted
                                    ? 'bg-emerald-500'
                                    : isDraft
                                      ? 'bg-amber-500'
                                      : 'bg-blue-500'
                      }`}
                    />
                    {expired
                      ? 'Đã kết thúc'
                      : requiresCriteriaResubmission
                        ? 'Cần nộp lại tiêu chí'
                        : isSupplementMode
                          ? 'Cần bổ sung hồ sơ'
                          : isRejected
                            ? 'Hồ sơ không đạt'
                            : isResubmitted
                              ? 'Đã nộp lại bổ sung'
                              : isUnderReview
                                ? 'Đang xét duyệt'
                                : submitted
                                  ? 'Đã nộp hồ sơ'
                                  : isDraft
                                    ? 'Đang soạn nháp'
                                    : 'Đang nhận hồ sơ'}
                  </span>
                  {isIntakePaused && <IntakePausedBadge />}
                </div>

                <h2
                  id="cycle-page-title"
                  className="mt-3 font-[family-name:var(--font-hanken)] text-2xl font-bold text-slate-900"
                >
                  {cycle.name}
                </h2>

                <p className="mt-1.5 flex items-center gap-1.5 text-xs text-slate-500">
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
                </p>
              </div>
            </div>

            {/* Top-Right Action Area */}
            <div className="flex shrink-0 items-center gap-3">
              {profileQuery.isLoading ? (
                <div className="flex items-center gap-2 text-xs text-slate-400">
                  <LoaderCircle className="size-4 animate-spin" /> Đang kiểm tra thông tin...
                </div>
              ) : activeTab === 'CRITERIA_INFO' ? (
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
                      {!expired && (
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
                      onClick={() => setActiveTab('APPLY_STEPPER')}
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
                      ) : application ? (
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
              ) : (
                <Button
                  variant="outline"
                  onClick={() => setActiveTab('CRITERIA_INFO')}
                  className="cursor-pointer border-slate-300 font-semibold text-slate-700 shadow-xs hover:bg-slate-100"
                >
                  <BookOpen className="text-accent mr-2 size-4" />
                  Xem danh sách tiêu chí
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* Page Body */}
        <div className="p-6 sm:p-7">
          {requiresCriteriaResubmission && !expired && (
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

          {activeTab === 'CRITERIA_INFO' ||
          (!isProfileComplete && !submitted && !isRejected && !isSupplementMode) ? (
            <div className="space-y-6">
              {!profileQuery.isLoading &&
                !isProfileComplete &&
                !submitted &&
                !isRejected &&
                !isSupplementMode && (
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
                          ) tại trang Hồ sơ cá nhân. Hiện tại bạn chỉ có thể xem chi tiết thông tin
                          và danh sách các tiêu chí đánh giá của đợt xét tuyển.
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
                              dispatch({ step: stepNum, type: 'step' });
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

              {expired && (
                <div
                  role="alert"
                  className="border-danger-soft bg-danger-soft text-danger flex gap-2 rounded-lg border p-3 text-sm"
                >
                  <AlertCircle aria-hidden="true" className="size-5 shrink-0" />
                  Đợt xét tuyển đã kết thúc thời gian đăng ký. Hồ sơ được chuyển sang chế độ chỉ
                  xem.
                </div>
              )}

              {isSupplementMode && !expired && (
                <div
                  role="alert"
                  className="flex gap-2 rounded-lg border border-orange-300 bg-orange-50 p-3.5 text-sm text-orange-900"
                >
                  <AlertCircle aria-hidden="true" className="size-5 shrink-0 text-orange-600" />
                  <div>
                    <span className="font-semibold">
                      Hồ sơ được yêu cầu bổ sung thông tin hoặc minh chứng:
                    </span>{' '}
                    Vui lòng cập nhật các trường thông tin hoặc bổ sung minh chứng cần thiết, sau đó
                    bấm <strong>Nộp lại hồ sơ bổ sung</strong> ở bước 3.
                    {application?.reviewerComment && (
                      <div className="mt-2 rounded-lg border border-orange-200 bg-white/80 p-2.5 text-xs text-orange-950">
                        <strong>Nhận xét từ Hội đồng:</strong> {application.reviewerComment}
                      </div>
                    )}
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
                    {!expired && (
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <Button
                          type="button"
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
                          Xét tuyển lại đợt này
                        </Button>
                        <span className="text-xs text-rose-700">
                          (Nhấn để làm mới hồ sơ và nộp lại)
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {message && (
                <div
                  role={message.error ? 'alert' : 'status'}
                  className={`rounded-lg p-3 text-sm ${
                    message.error ? 'bg-danger-soft text-danger' : 'bg-ok-soft text-ok'
                  }`}
                >
                  {message.text}
                </div>
              )}

              {/* BƯỚC 1: Đơn xin xét tuyển */}
              {step === 1 && (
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
              {step === 2 && (
                <div className="space-y-4">
                  {/* Step 2 Overview Banner */}
                  <div className="shadow-3xs flex flex-col justify-between gap-4 rounded-2xl border border-blue-100 bg-gradient-to-r from-blue-50/90 to-indigo-50/60 p-4 text-xs text-blue-950 sm:flex-row sm:items-center sm:p-5">
                    <div className="space-y-1">
                      <h4 className="text-accent flex items-center gap-2 text-sm font-bold">
                        <Sparkles className="text-accent size-4" />
                        {readOnly
                          ? 'Minh chứng đính kèm theo từng tiêu chí'
                          : 'Đối chiếu minh chứng theo từng tiêu chí'}
                      </h4>
                      <p className="max-w-xl leading-relaxed text-slate-600">
                        {readOnly
                          ? 'Dưới đây là các minh chứng đã được đính kèm trong hồ sơ xét tuyển đã nộp. Nhấn vào tiêu chí để xem chi tiết.'
                          : 'Mỗi tiêu chí bên dưới đã được lọc chính xác theo loại thành tích tương ứng. Nhấn vào tiêu chí để mở rộng xem chi tiết và tích chọn minh chứng phù hợp.'}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <div className="shadow-3xs rounded-xl border border-blue-200/80 bg-white/90 px-3.5 py-2 text-center">
                        <span className="block text-[10px] font-bold text-slate-500 uppercase">
                          Bắt buộc
                        </span>
                        <span
                          className={`text-sm font-bold ${missingMandatory.length === 0 ? 'text-emerald-700' : 'text-amber-700'}`}
                        >
                          {mandatoryStudentCriteria.length - missingMandatory.length} /{' '}
                          {mandatoryStudentCriteria.length}
                        </span>
                      </div>

                      <div className="shadow-3xs rounded-xl border border-blue-200/80 bg-white/90 px-3.5 py-2 text-center">
                        <span className="block text-[10px] font-bold text-slate-500 uppercase">
                          Đã gắn
                        </span>
                        <span className="text-accent text-sm font-bold">
                          {payloadSelections.length} tiêu chí
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Expand / Collapse All Quick Toolbar */}
                  <div className="flex items-center justify-between px-1">
                    <span className="text-xs font-medium text-slate-500">
                      Danh sách {cycle.criteria.length} tiêu chí xét tuyển:
                    </span>
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          const all: Record<string, boolean> = {};
                          cycle.criteria.forEach((c) => {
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
                    {cycle.criteria.map((criterion) => (
                      <AchievementSelector
                        key={criterion.code}
                        criterion={criterion}
                        achievements={effectiveAchievements}
                        disabled={readOnly || !criterion.requiresStudentSelection}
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
                      />
                    ))}
                  </div>
                </div>
              )}

              {/* BƯỚC 3: Kế hoạch học tập */}
              {step === 3 && (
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
              {step === 4 && (
                <div className="space-y-6">
                  {/* PDF Download / Print Toolbar */}
                  <div className="shadow-3xs flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
                    <div>
                      <h4 className="text-xs font-bold text-slate-900">
                        Xem trước Hồ sơ xét tuyển & Kế hoạch học tập
                      </h4>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        Hồ sơ gồm Đơn xin xét tuyển (Phụ lục 1) và Bản Kế hoạch học tập đính kèm.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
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

                  {/* Combined printable document container */}
                  <div id="kstn-combined-application-document" className="space-y-8">
                    {/* 1. Official KSTN Application Letter Preview (Phụ lục 1) */}
                    <KstnApplicationLetterPreview
                      cycle={cycle}
                      applicationForm={applicationForm}
                      selections={selections}
                      achievements={effectiveAchievements}
                      submittedAt={application?.submittedAt}
                      readOnly={readOnly}
                    />

                    {/* 2. Official Study Plan Document (Phụ lục đính kèm) */}
                    <StudyPlanDocument
                      studyPlan={studyPlan}
                      studentName={applicationForm.fullName || studentProfile?.name || ''}
                      studentCode={applicationForm.studentCode || studentProfile?.studentCode || ''}
                      submittedAt={application?.submittedAt}
                      defaultProgramName={cycle.programName || cycle.name}
                      defaultAcademicYear={cycle.academicYear || ''}
                      defaultCohortCode={studentProfile?.cohort || ''}
                    />
                  </div>

                  {/* If submitted */}
                  {submitted && (
                    <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-900">
                      <CheckCircle2 className="size-5 shrink-0 text-emerald-600" />
                      <div>
                        <p className="text-sm font-bold">Hồ sơ đã được nộp thành công!</p>
                        <p className="mt-1">
                          Hình thức nộp:{' '}
                          <strong>
                            {application?.submissionMethod === 'PAPER'
                              ? 'Hồ sơ giấy tại Khoa'
                              : 'Trực tuyến'}
                          </strong>
                        </p>
                        {application?.submissionMethod === 'PAPER' && (
                          <p className="mt-1">
                            Trạng thái tiếp nhận bản giấy:{' '}
                            <strong>
                              {application.paperReceivedAt
                                ? `Đã tiếp nhận ngày ${new Date(application.paperReceivedAt).toLocaleDateString('vi-VN')}`
                                : 'Đang chờ tiếp nhận tại Văn phòng Khoa'}
                            </strong>
                          </p>
                        )}
                      </div>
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

                  {expired && (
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
              {(!readOnly || step < 4) && (
                <footer className="border-line flex flex-col gap-3 border-t pt-4 sm:flex-row sm:items-center">
                  {!readOnly && step > 1 && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => dispatch({ step: step - 1, type: 'step' })}
                      className="border-slate-300"
                    >
                      <ArrowLeft className="mr-1.5 size-4" /> Quay lại
                    </Button>
                  )}

                  <div className="flex items-center gap-2 sm:ml-auto">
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
                        disabled={
                          busy ||
                          missingMandatory.length > 0 ||
                          (isIntakePaused && !isSupplementMode && !requiresCriteriaResubmission)
                        }
                        onClick={() => void handleSubmit()}
                        className="bg-accent hover:bg-accent-strong text-white"
                      >
                        {busy ? (
                          <LoaderCircle className="mr-1.5 size-4 animate-spin" />
                        ) : (
                          <Send className="mr-1.5 size-4" />
                        )}
                        {requiresCriteriaResubmission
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

        {/* Withdraw Draft Confirmation Modal */}
        <ConfirmationModal
          isOpen={isWithdrawModalOpen}
          onClose={() => setIsWithdrawModalOpen(false)}
          onConfirm={() => withdrawMutation.mutate()}
          isLoading={withdrawMutation.isPending}
          variant="danger"
          title="Rút hồ sơ nháp?"
          description="Thao tác này sẽ hủy hồ sơ nháp hiện tại của bạn trong đợt xét tuyển này. Bạn vẫn có thể đăng ký lại sau."
          confirmText="Xác nhận rút hồ sơ"
        />

        {/* File Preview Modal for PDF */}
        <FilePreviewModal file={pdfPreviewFile} onClose={() => setPdfPreviewFile(null)} />
      </div>
    </div>
  );
}
