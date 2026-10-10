import type {
  StudentApplication,
  StudentApplicationSelection,
} from '@/features/achievements/types/achievement.types';

export interface ResubmissionImpactLine {
  criterionCode: string;
  criterionName?: string;
  sourceAchievementId: string;
  title?: string;
  previousReviewStatus: string | null;
  kind: 'CHANGED' | 'ADDED' | 'REMOVED' | 'EXPLICIT';
}

/**
 * Danh sách thành tích sẽ mất hiệu lực duyệt sau khi nộp lại, dùng cho modal
 * xác nhận trước nộp. Server mới là nơi quyết định cuối cùng bằng fingerprint;
 * helper này chỉ suy luận hiển thị từ selection nháp so với bản đã nộp.
 */
export function describeResubmissionImpact(input: {
  application: StudentApplication;
  draftSelections: StudentApplicationSelection[];
  explicitResubmitIds: string[];
}): ResubmissionImpactLine[] {
  const { application, draftSelections, explicitResubmitIds } = input;
  const submittedByKey = new Map<string, { item: Record<string, unknown>; name?: string }>();
  for (const selection of application.selections ?? []) {
    for (const item of (selection.items ?? []) as Array<Record<string, unknown>>) {
      const sourceId = String(item.sourceAchievementId ?? item.id ?? '');
      if (!sourceId) {
        continue;
      }
      submittedByKey.set(`${selection.criterionCode}::${sourceId}`, {
        item,
        name: selection.criterionName,
      });
    }
  }
  const draftKeys = new Set<string>();
  for (const selection of draftSelections ?? []) {
    const code = selection.criterionCode.trim().toUpperCase();
    for (const id of selection.achievementIds ?? []) {
      draftKeys.add(`${code}::${id}`);
    }
  }
  const explicitSet = new Set(explicitResubmitIds ?? []);
  const impact: ResubmissionImpactLine[] = [];
  for (const [key, { item, name }] of submittedByKey) {
    const [criterionCode, sourceAchievementId] = key.split('::');
    const lineId = String((item as { id?: unknown }).id ?? '');
    const stillSelected = draftKeys.has(key);
    const explicitlyRequested = explicitSet.has(lineId) || explicitSet.has(sourceAchievementId);
    if (!stillSelected) {
      impact.push({
        criterionCode,
        criterionName: name,
        kind: 'REMOVED',
        previousReviewStatus: String(
          (item as { reviewStatus?: unknown }).reviewStatus ?? 'PENDING',
        ),
        sourceAchievementId,
        title: snapshotTitle(item),
      });
      continue;
    }
    if (explicitlyRequested) {
      impact.push({
        criterionCode,
        criterionName: name,
        kind: 'EXPLICIT',
        previousReviewStatus: String(
          (item as { reviewStatus?: unknown }).reviewStatus ?? 'PENDING',
        ),
        sourceAchievementId,
        title: snapshotTitle(item),
      });
    }
  }
  // Dòng mới thêm luôn chờ duyệt nhưng không làm mất hiệu lực dòng khác.
  for (const key of draftKeys) {
    if (!submittedByKey.has(key)) {
      const [criterionCode, sourceAchievementId] = key.split('::');
      impact.push({
        criterionCode,
        kind: 'ADDED',
        previousReviewStatus: null,
        sourceAchievementId,
      });
    }
  }
  return impact;
}

/** Các dòng có quyết định trước đó sẽ bị hủy hiệu lực (cần xác nhận). */
export function invalidatedImpactLines(lines: ResubmissionImpactLine[]): ResubmissionImpactLine[] {
  return lines.filter(
    (line) =>
      line.kind !== 'ADDED' &&
      line.previousReviewStatus !== null &&
      line.previousReviewStatus !== 'PENDING',
  );
}

function snapshotTitle(item: Record<string, unknown>): string | undefined {
  const snapshot = item.snapshot as Record<string, unknown> | undefined;
  const title = snapshot?.title;
  return typeof title === 'string' && title.trim() ? title : undefined;
}
