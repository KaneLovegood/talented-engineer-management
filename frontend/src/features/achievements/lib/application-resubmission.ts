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

interface CriterionMeta {
  code: string;
  name?: string;
}

interface AchievementMeta {
  id: string;
  title?: string;
}

function readSubmittedCriterionName(
  name: string | undefined,
  normalizedCode: string,
): string | undefined {
  // Hồ sơ cũ có thể trả mã thay cho tên nếu không tìm thấy tiêu chí.
  const trimmed = name?.trim();
  return trimmed && trimmed.toUpperCase() !== normalizedCode ? trimmed : undefined;
}

function buildMetaLookups(input: {
  achievements?: AchievementMeta[];
  application?: StudentApplication | null;
  criteria?: CriterionMeta[];
}) {
  const criterionNameByCode = new Map<string, string>();
  for (const criterion of input.criteria ?? []) {
    const code = criterion.code.trim().toUpperCase();
    const name = criterion.name?.trim();
    if (name) {
      criterionNameByCode.set(code, name);
    }
  }
  const achievementTitleById = new Map<string, string>();
  for (const achievement of input.achievements ?? []) {
    if (achievement.id && achievement.title?.trim()) {
      achievementTitleById.set(achievement.id, achievement.title);
    }
  }
  for (const selection of input.application?.selections ?? []) {
    const code = selection.criterionCode.trim().toUpperCase();
    const name = readSubmittedCriterionName(selection.criterionName, code);
    if (name && !criterionNameByCode.has(code)) {
      criterionNameByCode.set(code, name);
    }
    for (const item of (selection.items ?? []) as Array<Record<string, unknown>>) {
      const sourceId = String(item.sourceAchievementId ?? item.id ?? '');
      const title = snapshotTitle(item);
      if (sourceId && title && !achievementTitleById.has(sourceId)) {
        achievementTitleById.set(sourceId, title);
      }
    }
  }
  return { achievementTitleById, criterionNameByCode };
}

/**
 * Danh sách thành tích sẽ mất hiệu lực duyệt sau khi nộp lại, dùng cho modal
 * xác nhận trước nộp. Server mới là nơi quyết định cuối cùng bằng fingerprint;
 * helper này chỉ suy luận hiển thị từ selection nháp so với bản đã nộp.
 */
export function describeResubmissionImpact(input: {
  achievements?: AchievementMeta[];
  application: StudentApplication;
  criteria?: CriterionMeta[];
  draftSelections: StudentApplicationSelection[];
  explicitResubmitIds: string[];
}): ResubmissionImpactLine[] {
  const { achievements, application, criteria, draftSelections, explicitResubmitIds } = input;
  const { achievementTitleById, criterionNameByCode } = buildMetaLookups({
    achievements,
    application,
    criteria,
  });
  const submittedByKey = new Map<string, { item: Record<string, unknown>; name?: string }>();
  for (const selection of application.selections ?? []) {
    const code = selection.criterionCode.trim().toUpperCase();
    for (const item of (selection.items ?? []) as Array<Record<string, unknown>>) {
      const sourceId = String(item.sourceAchievementId ?? item.id ?? '');
      if (!sourceId) {
        continue;
      }
      submittedByKey.set(`${code}::${sourceId}`, {
        item,
        name:
          readSubmittedCriterionName(selection.criterionName, code) ??
          criterionNameByCode.get(code),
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
        title: snapshotTitle(item) ?? achievementTitleById.get(sourceAchievementId),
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
        title: snapshotTitle(item) ?? achievementTitleById.get(sourceAchievementId),
      });
    }
  }
  // Dòng mới thêm luôn chờ duyệt nhưng không làm mất hiệu lực dòng khác.
  for (const key of draftKeys) {
    if (!submittedByKey.has(key)) {
      const [criterionCode, sourceAchievementId] = key.split('::');
      impact.push({
        criterionCode,
        criterionName: criterionNameByCode.get(criterionCode),
        kind: 'ADDED',
        previousReviewStatus: null,
        sourceAchievementId,
        title: achievementTitleById.get(sourceAchievementId),
      });
    }
  }
  return impact;
}

/** Các dòng mới nộp thêm (lần nộp trước chưa có). */
export function addedImpactLines(lines: ResubmissionImpactLine[]): ResubmissionImpactLine[] {
  return lines.filter((line) => line.kind === 'ADDED');
}

/**
 * Ghép danh sách thành tích bị hủy hiệu lực do server trả về với các dòng mới
 * nộp thêm suy ra từ bản nháp hiện tại để modal xác nhận hiển thị đủ thông tin.
 */
export function mergeServerResubmissionImpact(input: {
  achievements?: AchievementMeta[];
  affectedAchievements: Array<Record<string, unknown>>;
  application?: StudentApplication | null;
  criteria?: CriterionMeta[];
  draftSelections: StudentApplicationSelection[];
  explicitResubmitIds: string[];
}): ResubmissionImpactLine[] {
  const {
    achievements,
    affectedAchievements,
    application,
    criteria,
    draftSelections,
    explicitResubmitIds,
  } = input;
  const { achievementTitleById, criterionNameByCode } = buildMetaLookups({
    achievements,
    application,
    criteria,
  });
  const serverLines: ResubmissionImpactLine[] = affectedAchievements.map((item) => {
    const criterionCode = String(item.criterionCode ?? '')
      .trim()
      .toUpperCase();
    const sourceAchievementId = String(item.sourceAchievementId ?? '');
    return {
      criterionCode,
      criterionName: criterionNameByCode.get(criterionCode),
      kind: 'CHANGED',
      previousReviewStatus: String(item.previousReviewStatus ?? 'PENDING'),
      sourceAchievementId,
      title: achievementTitleById.get(sourceAchievementId),
    };
  });
  if (!application) {
    return serverLines;
  }
  const seenKeys = new Set(
    serverLines.map((line) => `${line.criterionCode}::${line.sourceAchievementId}`),
  );
  const clientAdded = addedImpactLines(
    describeResubmissionImpact({
      achievements,
      application,
      criteria,
      draftSelections,
      explicitResubmitIds,
    }),
  ).filter((line) => !seenKeys.has(`${line.criterionCode}::${line.sourceAchievementId}`));
  return [...serverLines, ...clientAdded];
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
