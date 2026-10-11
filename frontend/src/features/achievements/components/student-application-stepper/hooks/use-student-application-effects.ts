import { useEffect, useRef } from 'react';

import { achievementQueryKeys } from '@/features/achievements/hooks/achievements.queries';
import { isAchievementMatchingCriterion } from '@/features/achievements/components/achievement-selector';
import { isAchievementBelowFloor } from '@/features/achievements/utils/criterion-floor';
import {
  consumePendingCriterionSelections,
  CRITERION_PENDING_SELECTION_KEY,
} from '@/features/scoring/utils/criterion-preview';
import { notification } from '@/lib/notification';

import { collectPrefillDefaults } from '../lib/prefill-snapshot';
import { STEP_NUMBER_BY_ID, type CachedApplicationDraft } from '../lib/step-definitions';
import type { StudentApplicationScreenData } from './use-student-application-data';

export function useStudentApplicationEffects(data: StudentApplicationScreenData) {
  const {
    activeTab,
    application,
    applicationCriteria,
    applicationForm,
    applicationQuery,
    canEditSubmitted,
    cycleId,
    dispatch,
    draftCacheKey,
    editingSubmitted,
    effectiveAchievements,
    initialTab,
    isHistory,
    prefill,
    profileQuery,
    queryClient,
    readOnly,
    screen,
    selections,
    setActiveTab,
    setEditingSubmitted,
    setExpandedCriteria,
    studentProfile,
    studyPlan,
    cycle,
    viewState,
  } = data;

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab, setActiveTab]);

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
    dispatch,
    draftCacheKey,
    isHistory,
    queryClient,
    readOnly,
    screen.initialized,
    setExpandedCriteria,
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
    dispatch,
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
      applicationForm: screen.applicationForm,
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
  }, [cycleId, dispatch, isHistory, queryClient, screen.initialized, selections]);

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
  }, [applicationForm, dispatch, prefill, readOnly, screen.initialized, studentProfile]);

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
  }, [cycle, dispatch, readOnly, screen.initialized, studentProfile, studyPlan]);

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
    if (
      !profileQuery.isLoading &&
      viewState?.profileBlocked &&
      !readOnly &&
      activeTab === 'APPLY_STEPPER'
    ) {
      setActiveTab('CRITERIA_INFO');
    }
  }, [activeTab, profileQuery.isLoading, readOnly, setActiveTab, viewState?.profileBlocked]);
}
