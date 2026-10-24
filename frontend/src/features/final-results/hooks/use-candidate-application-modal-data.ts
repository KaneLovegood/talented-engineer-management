import { useMemo } from 'react';

import type {
  ActiveCycle,
  ActiveCycleCriterion,
  StudentAchievement,
} from '@/features/achievements/types/achievement.types';

export function useCandidateApplicationModalData(detail: any) {
  const mappedAchievements: StudentAchievement[] = useMemo(() => {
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

  const selections: Record<string, string[]> = useMemo(() => {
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

  const cycleForPreview: ActiveCycle = useMemo(() => {
    return {
      id: detail?.evaluationCycleId || '',
      name: detail?.cycleName || 'Đợt xét tuyển KSTN',
      type: (detail?.cycleType || 'ADMISSION') as any,
      programId: '',
      roundNumber: 1,
      allowPaperSubmission: true,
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
  }, [detail]);

  const submittedCriteriaItems = useMemo(() => {
    if (!detail?.criteria) {
      return [];
    }
    return detail.criteria
      .map((crit: any) => {
        const matchedAch = (detail.achievements ?? []).find(
          (a: any) => a.criterionCode === crit.code,
        );
        const snap = matchedAch?.snapshot || {};
        const attrs =
          snap.attributes && typeof snap.attributes === 'object' && !Array.isArray(snap.attributes)
            ? snap.attributes
            : {};
        const files = snap.files ?? snap.evidenceFiles ?? [];
        return {
          criterion: crit,
          hasSubmission: Boolean(matchedAch),
          matchedAch,
          attributes: attrs,
          evidenceFiles: Array.isArray(files) ? files : [],
          title: snap.title || matchedAch?.achievementTypeName || crit.name,
        };
      })
      .filter((item: any) => item.hasSubmission);
  }, [detail]);

  return {
    mappedAchievements,
    selections,
    cycleForPreview,
    submittedCriteriaItems,
  };
}
