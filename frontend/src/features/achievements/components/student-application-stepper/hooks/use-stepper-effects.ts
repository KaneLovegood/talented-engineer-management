'use client';

import { useQueryClient } from '@tanstack/react-query';
import { type Dispatch, type SetStateAction, useEffect, useRef } from 'react';

import { isAchievementMatchingCriterion } from '@/features/achievements/components/achievement-selector';
import type { ApplicationFormData } from '@/features/achievements/components/application-form-fields';
import { STEP_NUMBER_BY_ID } from '@/features/achievements/components/student-application-stepper/lib/stepper-constants';
import { restoreCachedApplicationDraft } from '@/features/achievements/components/student-application-stepper/lib/stepper-draft-cache';
import {
  adoptDeclaredDraftRevision,
  collectPrefillDefaults,
} from '@/features/achievements/components/student-application-stepper/lib/stepper-helpers';
import type {
  ApplicationScreenAction,
  ApplicationStep,
  CachedApplicationDraft,
} from '@/features/achievements/components/student-application-stepper/lib/stepper-types';
import { achievementQueryKeys } from '@/features/achievements/hooks/achievements.queries';
import { criterionHasApprovedDeclaration } from '@/features/achievements/lib/criterion-declaration-limit';
import type {
  ApplicationFormPrefillResponse,
  StudentAchievement,
  StudyPlanData,
} from '@/features/achievements/types/achievement.types';
import { isAchievementBelowFloor } from '@/features/achievements/utils/criterion-floor';
import {
  consumePendingCriterionSelections,
  CRITERION_PENDING_SELECTION_KEY,
} from '@/features/scoring/utils/criterion-preview';
import { notification } from '@/lib/notification';

interface UseStepperEffectsArgs {
  activeTab: 'CRITERIA_INFO' | 'APPLY_STEPPER';
  application: any;
  applicationForm: Partial<ApplicationFormData>;
  applicationQueryIsSuccess: boolean;
  canEditSubmitted: boolean;
  cycle: any;
  cycleId: string;
  dispatch: Dispatch<ApplicationScreenAction>;
  draftCacheKey: string | null;
  /** Revision of the form being edited, not of the latest refetch. */
  draftRevision: number | undefined;
  editingSubmitted: boolean;
  isHistory: boolean;
  prefill: ApplicationFormPrefillResponse | null;
  profileIsLoading: boolean;
  readOnly: boolean;
  screenInitialized: boolean;
  selections: Record<string, string[]>;
  setActiveTab: (tab: 'CRITERIA_INFO' | 'APPLY_STEPPER') => void;
  setEditingSubmitted: (value: boolean) => void;
  setExpandedCriteria: Dispatch<SetStateAction<Record<string, boolean>>>;
  step: ApplicationStep;
  studentProfile: {
    className?: string | null;
    cohort?: string | null;
    dateOfBirth?: string | null;
    name?: string | null;
    phone?: string | null;
    placeOfBirth?: string | null;
    specialization?: string | null;
    studentCode?: string | null;
  } | null;
  studyPlan: StudyPlanData;
  submissionMethod: 'ONLINE' | 'PAPER';
  viewInitialStep?: ApplicationStep;
  viewProfileBlocked?: boolean;
  effectiveAchievements: StudentAchievement[];
  applicationCriteria: any[];
  explicitResubmitIds: string[];
  setExplicitResubmitIds: Dispatch<SetStateAction<string[]>>;
}

// Toàn bộ useEffect đồng bộ trạng thái màn hình, tách từ
// student-application-stepper.tsx.
export function useStepperEffects(args: UseStepperEffectsArgs) {
  const {
    activeTab,
    application,
    applicationCriteria,
    applicationForm,
    applicationQueryIsSuccess,
    canEditSubmitted,
    cycle,
    cycleId,
    dispatch,
    draftCacheKey,
    draftRevision,
    editingSubmitted,
    effectiveAchievements,
    explicitResubmitIds,
    isHistory,
    prefill,
    profileIsLoading,
    readOnly,
    screenInitialized,
    selections,
    setActiveTab,
    setEditingSubmitted,
    setExpandedCriteria,
    setExplicitResubmitIds,
    step,
    studentProfile,
    studyPlan,
    submissionMethod,
    viewInitialStep,
    viewProfileBlocked,
  } = args;
  const queryClient = useQueryClient();

  // Bước khởi tạo chỉ chạy khi `applicationInitKey` đổi, nên giá trị thời điểm
  // khởi tạo phải đọc qua ref để không dính stale closure.
  const argsRef = useRef(args);
  useEffect(() => {
    argsRef.current = args;
  });

  // Khởi tạo màn hình đúng một lần cho mỗi trạng thái hồ sơ: refetch cùng bản
  // ghi (ví dụ quay lại tab) không được khởi tạo lại giữa chừng khi sinh viên
  // đang sửa. Chỉ đổi bản ghi/trạng thái hồ sơ hoặc quyền sửa mới khởi tạo lại.
  const applicationInitKey =
    applicationQueryIsSuccess && application
      ? [
          cycleId,
          isHistory ? 'history' : 'current',
          application.id ?? 'new',
          application.status ?? '',
          readOnly,
          canEditSubmitted,
          draftCacheKey ?? '',
          viewInitialStep ?? '',
        ].join('|')
      : '';
  const initializedKeyRef = useRef<string | null>(null);

  // Sync application state. Only a successful query may seed the form: a failed
  // one must not manufacture a fake draft.
  useEffect(() => {
    const {
      application,
      applicationQueryIsSuccess,
      canEditSubmitted,
      cycleId,
      draftCacheKey,
      isHistory,
      readOnly,
      viewInitialStep,
    } = argsRef.current;
    if (initializedKeyRef.current === applicationInitKey) {
      return;
    }
    if (!applicationQueryIsSuccess || !application) {
      return;
    }
    initializedKeyRef.current = applicationInitKey;
    const pending = isHistory ? [] : consumePendingCriterionSelections(cycleId);
    let cachedDraft: CachedApplicationDraft | null = null;
    if (
      (!readOnly || canEditSubmitted) &&
      !isHistory &&
      (!application.status || application.status === 'DRAFT' || canEditSubmitted) &&
      draftCacheKey
    ) {
      cachedDraft = restoreCachedApplicationDraft({
        application,
        cacheKey: draftCacheKey,
        canEditSubmitted,
        pending,
      });
    }

    if (cachedDraft?.editingSubmitted && canEditSubmitted) {
      setEditingSubmitted(true);
    }
    const useDraft = (!readOnly || Boolean(cachedDraft?.editingSubmitted)) && !isHistory;
    // A restored draft carries the revision its data was based on; that pair is
    // what keeps a newer server write from being overwritten on the next save.
    const restoredRevision = cachedDraft?.draftRevision;
    const baseRevision =
      typeof restoredRevision === 'number' ? restoredRevision : application.draftRevision;
    dispatch({
      application,
      cachedDraft,
      type: 'initialize',
      useDraft,
    });
    // Lựa chọn minh chứng "nộp lại" nằm trong cache nháp: khôi phục cùng nhau
    // nếu không sinh viên sẽ mất lựa chọn khi quay lại sau khi khai báo thêm.
    setExplicitResubmitIds(useDraft ? (cachedDraft?.explicitResubmitIds ?? []) : []);
    // Gộp marker khai báo mới ngay khi khởi tạo: cache nháp cũ (stale) không
    // được làm mất minh chứng vừa khai báo ở tab/form khác.
    if (!isHistory) {
      if (pending.length > 0) {
        for (const item of pending) {
          if (criterionHasApprovedDeclaration(application.selections ?? [], item.criterionCode)) {
            continue;
          }
          dispatch({
            criterionCode: item.criterionCode,
            ids: item.achievementIds,
            type: 'merge_select',
          });
        }
        notification.info('Đã tự động chọn minh chứng vừa khai báo vào hồ sơ.');
        void Promise.all([
          queryClient.invalidateQueries({ queryKey: achievementQueryKeys.mine() }),
          queryClient.invalidateQueries({
            queryKey: achievementQueryKeys.currentApplication(cycleId),
          }),
        ]).then(() =>
          adoptDeclaredDraftRevision({
            currentRevision: baseRevision,
            cycleId,
            dispatch,
            markers: pending,
            queryClient,
          }),
        );
      }
    }
    const initialStep =
      cachedDraft?.step && cachedDraft.step >= 1 && cachedDraft.step <= 4
        ? cachedDraft.step
        : application.status === 'DRAFT' &&
            application.currentStepId &&
            STEP_NUMBER_BY_ID[application.currentStepId]
          ? STEP_NUMBER_BY_ID[application.currentStepId]
          : (viewInitialStep ?? 1);
    dispatch({ step: initialStep, type: 'step' });
    // Hồ sơ cần bổ sung mở sẵn các tiêu chí bị giảng viên đánh dấu để sinh
    // viên thấy ngay nhận xét và nộp lại minh chứng mới.
    if (!isHistory && application.status === 'NEEDS_SUPPLEMENT') {
      const supplementCodes = (application.selections ?? [])
        .filter((selection: any) =>
          ((selection.items ?? []) as Array<Record<string, unknown>>).some(
            (item) => item.reviewStatus === 'NEEDS_SUPPLEMENT',
          ),
        )
        .map((selection: any): string => selection.criterionCode);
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
    applicationInitKey,
    dispatch,
    queryClient,
    setEditingSubmitted,
    setExpandedCriteria,
    setExplicitResubmitIds,
  ]);

  // Tiêu chí cần bổ sung chỉ giữ đúng 1 minh chứng và tự động tick minh
  // chứng mới nhất: khi chưa chọn gì, hoặc khi sinh viên vừa khai báo thêm
  // minh chứng mới (lựa chọn thủ công của sinh viên được tôn trọng).
  const seenSupplementCandidateIds = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (!screenInitialized || isHistory || readOnly) {
      return;
    }
    if (application?.status !== 'NEEDS_SUPPLEMENT' || effectiveAchievements.length === 0) {
      return;
    }
    const toTime = (value?: string | null): number => {
      const time = new Date(value ?? '').getTime();
      return Number.isNaN(time) ? 0 : time;
    };
    const supplementCodes = new Set<string>(
      (application?.selections ?? [])
        .filter((selection: any) =>
          ((selection.items ?? []) as Array<Record<string, unknown>>).some(
            (item) => item.reviewStatus === 'NEEDS_SUPPLEMENT',
          ),
        )
        .map((selection: any): string => selection.criterionCode),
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
    dispatch,
    effectiveAchievements,
    isHistory,
    readOnly,
    screenInitialized,
    selections,
  ]);

  // Tự động lưu cache nháp trên trình duyệt (client-side cache) khi người dùng đang điền hồ sơ.
  // Giúp bảo lưu thông tin khi chuyển tab, chuyển trang hoặc vô tình reload mà chưa bấm Lưu nháp.
  useEffect(() => {
    if (!draftCacheKey || !screenInitialized || readOnly || isHistory) {
      return;
    }
    if (
      application?.status &&
      application.status !== 'DRAFT' &&
      !(canEditSubmitted && editingSubmitted)
    ) {
      try {
        localStorage.removeItem(draftCacheKey);
      } catch {}
      return;
    }
    const payload: CachedApplicationDraft = {
      editingSubmitted,
      applicationStatus: application?.status,
      applicationForm: applicationForm as Partial<ApplicationFormData>,
      draftRevision,
      explicitResubmitIds,
      selections,
      step,
      studyPlan,
      submissionMethod,
      savedAt: Date.now(),
    };
    try {
      localStorage.setItem(draftCacheKey, JSON.stringify(payload));
    } catch {
      // ignore storage error
    }
  }, [
    application?.status,
    canEditSubmitted,
    editingSubmitted,
    applicationForm,
    draftCacheKey,
    draftRevision,
    explicitResubmitIds,
    isHistory,
    readOnly,
    screenInitialized,
    selections,
    step,
    studyPlan,
    submissionMethod,
  ]);

  // Tab nộp minh chứng báo về qua localStorage marker: gộp id mới tạo vào đúng
  // tiêu chí (cộng thêm, không xóa lựa chọn hiện có) rồi tải lại kho thành tích.
  useEffect(() => {
    if (!screenInitialized || isHistory) {
      return;
    }
    const consumeMarkers = () => {
      const pending = consumePendingCriterionSelections(cycleId);
      if (pending.length === 0) {
        return;
      }
      let mergedAny = false;
      for (const item of pending) {
        if (criterionHasApprovedDeclaration(application?.selections ?? [], item.criterionCode)) {
          continue;
        }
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
      void Promise.all([
        queryClient.invalidateQueries({ queryKey: achievementQueryKeys.mine() }),
        queryClient.invalidateQueries({
          queryKey: achievementQueryKeys.currentApplication(cycleId),
        }),
      ]).then(() =>
        adoptDeclaredDraftRevision({
          currentRevision: draftRevision,
          cycleId,
          dispatch,
          markers: pending,
          queryClient,
        }),
      );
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
  }, [
    application?.selections,
    cycleId,
    dispatch,
    draftRevision,
    isHistory,
    queryClient,
    screenInitialized,
    selections,
  ]);

  // Apply prefill once prefill data arrives and if fields are not filled
  useEffect(() => {
    if (!screenInitialized || readOnly) {
      return;
    }
    const defaults = collectPrefillDefaults({ prefill, studentProfile });
    // Priority: what the student typed > what the saved record holds > prefill >
    // profile fallback. Only empty fields are filled, so a late prefill or a
    // profile refetch can never overwrite their input or a submitted record.
    if (Object.keys(defaults).length > 0) {
      dispatch({ form: defaults, type: 'form_prefill' });
    }
  }, [applicationForm, dispatch, prefill, readOnly, screenInitialized, studentProfile]);

  // Apply study plan defaults if not filled
  useEffect(() => {
    if (!cycle || !screenInitialized || readOnly) {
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
  }, [cycle, dispatch, readOnly, screenInitialized, studentProfile, studyPlan]);

  // Rời khỏi hồ sơ đã nộp (sang bổ sung / duyệt / lịch sử) hoặc mất quyền sửa
  // thì tắt chế độ sửa.
  useEffect(() => {
    if (editingSubmitted && (!canEditSubmitted || application?.status === 'DRAFT')) {
      setEditingSubmitted(false);
    }
  }, [application?.status, canEditSubmitted, editingSubmitted, setEditingSubmitted]);

  // An incomplete personal profile only gates a first submission, never access
  // to a record that already reached intake.
  useEffect(() => {
    if (!profileIsLoading && viewProfileBlocked && !readOnly && activeTab === 'APPLY_STEPPER') {
      setActiveTab('CRITERIA_INFO');
    }
  }, [activeTab, profileIsLoading, readOnly, setActiveTab, viewProfileBlocked]);
}

export type StepperEffects = ReturnType<typeof useStepperEffects>;
