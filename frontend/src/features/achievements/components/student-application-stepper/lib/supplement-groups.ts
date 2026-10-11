import type { StudentApplication } from '@/features/achievements/types/achievement.types';

export interface SupplementGroup {
  criterionCode: string;
  criterionName: string;
  comments: string[];
  evidenceCount: number;
}

/**
 * Nhóm các minh chứng bị giảng viên đánh dấu NEEDS_SUPPLEMENT theo từng
 * tiêu chí để panel bổ sung hiển thị đúng tên tiêu chí + nhận xét.
 */
export function buildSupplementGroups(input: {
  application: StudentApplication | null;
  criteria: Array<{ code: string; name: string }>;
}): SupplementGroup[] {
  const { application, criteria } = input;
  const groups = new Map<string, SupplementGroup>();
  for (const selection of application?.selections ?? []) {
    const items = ((selection.items ?? []) as Array<Record<string, unknown>>).filter(
      (item) => item.reviewStatus === 'NEEDS_SUPPLEMENT',
    );
    if (items.length === 0) {
      continue;
    }
    const fallbackName =
      criteria.find((criterion) => criterion.code === selection.criterionCode)?.name ??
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
}
