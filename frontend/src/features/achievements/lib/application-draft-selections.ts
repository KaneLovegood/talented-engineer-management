import type { StudentApplication } from '@/features/achievements/types/achievement.types';

export const singleAchievementIds = (ids: string[]): string[] => [...new Set(ids)].slice(-1);

/** Recover old accumulated choices while retaining every approved submitted line. */
export function getApplicationDraftSelections(
  application: Pick<StudentApplication, 'draft' | 'selections'>,
): Array<{ criterionCode: string; achievementIds: string[] }> {
  const selections = new Map(
    (application.draft?.selections ?? application.selections ?? []).map((selection) => [
      selection.criterionCode,
      singleAchievementIds(selection.achievementIds),
    ]),
  );
  for (const submitted of application.selections ?? []) {
    const approvedIds = (submitted.items ?? [])
      .filter((item) => item.reviewStatus === 'APPROVED')
      .map((item) => String(item.sourceAchievementId ?? ''))
      .filter(Boolean);
    if (approvedIds.length > 0) {
      selections.set(submitted.criterionCode, [...new Set(approvedIds)]);
    }
  }
  return [...selections].map(([criterionCode, achievementIds]) => ({
    criterionCode,
    achievementIds,
  }));
}
