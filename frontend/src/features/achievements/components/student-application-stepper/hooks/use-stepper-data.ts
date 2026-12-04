'use client';

import { useQueries, useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import type { ApplicationFormData } from '@/features/achievements/components/application-form-fields';
import {
  achievementFromSnapshot,
  buildSupplementGroups,
  sortCriteriaMandatoryFirst,
} from '@/features/achievements/components/student-application-stepper/lib/stepper-helpers';
import {
  achievementByIdQueryOptions,
  admissionCycleQueryOptions,
  applicationFormPrefillQueryOptions,
  myAchievementsQueryOptions,
  myApplicationByIdQueryOptions,
  myApplicationQueryOptions,
} from '@/features/achievements/hooks/achievements.queries';
import { preferApplicationAchievementSnapshots } from '@/features/achievements/lib/application-achievement-snapshots';
import { includeHistoricalApplicationCriteria } from '@/features/achievements/lib/historical-application-criteria';
import { deriveStudentApplicationState } from '@/features/achievements/lib/student-application-state';
import { validateApplicationSteps } from '@/features/achievements/lib/student-application-validation';
import { canShowRejectedReapplyAction } from '@/features/achievements/lib/student-application-view-policy';
import type {
  StudentAchievement,
  StudyPlanData,
} from '@/features/achievements/types/achievement.types';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { myProfileQueryOptions } from '@/features/programs/hooks/programs.queries';

interface UseStepperDataArgs {
  achievements: StudentAchievement[];
  applicationForm: Partial<ApplicationFormData>;
  applicationId?: string;
  cycleId: string;
  editingSubmitted: boolean;
  selections: Record<string, string[]>;
  studyPlan: StudyPlanData;
  submissionMethod: 'ONLINE' | 'PAPER';
}

// Queries + dữ liệu dẫn xuất của màn hình nộp hồ sơ, tách từ
// student-application-stepper.tsx (không đổi logic).
export function useStepperData({
  achievements,
  applicationForm,
  applicationId,
  cycleId,
  editingSubmitted,
  selections,
  studyPlan,
  submissionMethod,
}: UseStepperDataArgs) {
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

  const cycle = cycleQuery.data ?? null;
  const application = applicationQuery.data ?? null;

  const knownAchievements = useMemo(() => {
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

  // Minh chứng chỉ dùng cho đợt xét tuyển không xuất hiện trong kho thành tích.
  const selectedAchievements = useQueries({
    queries:
      isHistory && application?.status !== 'DRAFT'
        ? []
        : [...new Set(Object.values(selections).flat())]
            .filter((id) => id && !knownAchievements.some((achievement) => achievement.id === id))
            .map((id) => achievementByIdQueryOptions(id)),
    combine: (results) => ({
      data: results.flatMap((result) => (result.data ? [result.data] : [])),
      isPending: results.some((result) => result.isPending),
    }),
  });
  const effectiveAchievements = useMemo(
    () => [...knownAchievements, ...selectedAchievements.data],
    [knownAchievements, selectedAchievements.data],
  );

  const orderedCriteria = useMemo(
    () => sortCriteriaMandatoryFirst(cycle?.criteria ?? []),
    [cycle?.criteria],
  );

  const applicationCriteria = useMemo(
    () =>
      cycle
        ? sortCriteriaMandatoryFirst(
            isHistory
              ? includeHistoricalApplicationCriteria(cycle.criteria, application?.selections ?? [])
              : cycle.criteria,
          )
        : [],
    [application?.selections, cycle, isHistory],
  );

  const prefill = prefillQuery.data ?? null;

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

  const supplementGroups = useMemo(
    () => buildSupplementGroups(application, cycle?.criteria ?? []),
    [application, cycle?.criteria],
  );

  const validation = useMemo(
    () =>
      validateApplicationSteps({
        achievements: effectiveAchievements,
        applicationForm,
        criteria: cycle?.criteria ?? [],
        returnedCriteria: supplementGroups,
        selections,
        studyPlan,
      }),
    [
      applicationForm,
      cycle?.criteria,
      effectiveAchievements,
      selections,
      studyPlan,
      supplementGroups,
    ],
  );

  // Sau khi tải cả minh chứng ngoài kho, loại ID cũ không còn tồn tại.
  const validAchievementIds = useMemo(
    () => new Set(effectiveAchievements.map((achievement) => achievement.id)),
    [effectiveAchievements],
  );
  const hasAchievementList = effectiveAchievements.length > 0;

  // Bước 4 chỉ hiện tiêu chí đã khai báo để gọn. Tiêu chí bắt buộc còn thiếu
  // vẫn được giữ lại để sinh viên thấy lý do nút Nộp bị khóa.
  const reviewCriteria = useMemo(() => {
    const missingCodes = new Set(
      (validation.missingMandatoryCriteria ?? []).map((item) => item.code),
    );
    return orderedCriteria.filter((criterion) => {
      if (missingCodes.has(criterion.code)) {
        return true;
      }
      const ids = selections[criterion.code] ?? [];
      if (!hasAchievementList) {
        return ids.length > 0;
      }
      return ids.some((id) => validAchievementIds.has(id));
    });
  }, [
    orderedCriteria,
    selections,
    validation.missingMandatoryCriteria,
    validAchievementIds,
    hasAchievementList,
  ]);

  const payloadSelections = useMemo(
    () =>
      Object.entries(selections)
        .map(([criterionCode, achievementIds]) => ({
          achievementIds: hasAchievementList
            ? achievementIds.filter((id) => validAchievementIds.has(id))
            : achievementIds,
          criterionCode,
        }))
        .filter((selection) => selection.achievementIds.length),
    [selections, validAchievementIds, hasAchievementList],
  );

  const applicationPayload = {
    applicationForm: applicationForm as Record<string, unknown>,
    applicationPdfFileId: application?.applicationPdfFileId || undefined,
    selections: payloadSelections,
    studyPlan,
    submissionMethod,
  };

  const loading = cycleQuery.isPending || applicationQuery.isPending;
  const mandatoryCount = cycle?.criteria.filter((item) => item.isMandatory).length ?? 0;
  const cycleClosed = viewState?.cycleClosed ?? false;
  const canReapply = canShowRejectedReapplyAction({
    canReapply: viewState?.canReapply ?? false,
    cycleClosed,
    isHistory,
  });
  const isIntakeBlocked = viewState?.isIntakeBlocked ?? false;
  const isRejected = viewState?.mode === 'REJECTED';
  // Hồ sơ không đạt nộp lại trên cùng hồ sơ khi backend cho phép (thay cho
  // luồng tạo attempt mới).
  const canReapplyPanel = isRejected && canEditSubmitted && !editingSubmitted;
  const isSupplementMode = viewState?.mode === 'SUPPLEMENT';
  const requiresCriteriaResubmission = viewState?.mode === 'CRITERIA_RESUBMISSION';
  const submitted = viewState?.hasSubmittedSuccessfully ?? false;
  const isViewingSubmitted = submitted && !isSupplementMode && !requiresCriteriaResubmission;
  const submissionDate = application?.submittedAt || application?.updatedAt;
  const isIntakePaused = Boolean(cycle?.intakePaused && cycle?.status === 'IN_PROGRESS');
  const missingMandatory = validation.missingMandatoryCriteria;

  return {
    application,
    applicationCriteria,
    applicationPayload,
    applicationQuery,
    baseReadOnly,
    canEditSubmitted,
    canReapply,
    canReapplyPanel,
    cycle,
    cycleClosed,
    cycleQuery,
    draftCacheKey,
    effectiveAchievements,
    hasClass,
    hasDob,
    hasPhone,
    isDraftRecord,
    isHistory,
    isIntakeBlocked,
    isIntakePaused,
    isProfileComplete,
    isRejected,
    isSupplementMode,
    isViewingSubmitted,
    loading,
    mandatoryCount,
    missingMandatory,
    myAchievementsQuery,
    orderedCriteria,
    payloadSelections,
    prefill,
    prefillQuery,
    profileQuery,
    rawAchievements,
    readOnly,
    requiresCriteriaResubmission,
    reviewCriteria,
    selectedEvidencePending: selectedAchievements.isPending,
    studentProfile,
    submissionDate,
    submitted,
    supplementGroups,
    user,
    validation,
    viewState,
  };
}

export type StepperData = ReturnType<typeof useStepperData>;
