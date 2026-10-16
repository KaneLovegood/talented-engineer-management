import {
  getMyApplication,
  saveApplicationDraft,
} from '@/features/achievements/api/achievements.api';
import { getApplicationDraftSelections } from '@/features/achievements/lib/application-draft-selections';
import { pushPendingCriterionSelection } from '@/features/scoring/utils/criterion-preview';

/**
 * Gộp achievement vừa tạo vào đúng tiêu chí của bản nháp đã có trên server.
 * Không tự tạo nháp mới: nếu sinh viên chưa có hồ sơ nào thì trả về 'skipped'
 * để trang gọi tự quyết định (check thủ công sau khi quay lại).
 */
export async function appendAchievementsToDraftSelections(
  cycleId: string,
  criterionCode: string,
  ids: string[],
): Promise<'appended' | 'skipped'> {
  if (!cycleId || !criterionCode || ids.length === 0) {
    return 'skipped';
  }
  try {
    return await saveDeclaredSelection(cycleId, criterionCode, ids);
  } finally {
    // Notify after the server write settles so the receiving tab reads the new
    // draft revision. Keep the marker on failure to retain the created evidence.
    pushPendingCriterionSelection({
      achievementIds: ids.slice(0, 1),
      createdAt: Date.now(),
      criterionCode,
      cycleId,
    });
  }
}

async function saveDeclaredSelection(
  cycleId: string,
  criterionCode: string,
  ids: string[],
): Promise<'appended' | 'skipped'> {
  let app;
  try {
    app = await getMyApplication(cycleId);
  } catch {
    return 'skipped';
  }
  if (!app) {
    return 'skipped';
  }
  const merged = new Map<string, string[]>();
  for (const selection of getApplicationDraftSelections(app)) {
    merged.set(selection.criterionCode, [...selection.achievementIds]);
  }
  merged.set(criterionCode, ids.slice(0, 1));
  await saveApplicationDraft(cycleId, {
    expectedDraftRevision: app.draftRevision,
    // Bỏ qua (undefined) thay vì gửi {} để backend giữ nguyên giá trị đã có:
    // gửi {} sẽ ghi đè studyPlan/applicationForm thành object rỗng không có
    // items, khiến trang hồ sơ crash khi đọc studyPlan.items.
    applicationForm: app.draft?.applicationForm ?? app.applicationForm ?? undefined,
    applicationPdfFileId: app.applicationPdfFileId ?? undefined,
    selections: [...merged].map(([code, achievementIds]) => ({
      achievementIds,
      criterionCode: code,
    })),
    studyPlan: app.studyPlan ?? undefined,
    submissionMethod: app.submissionMethod ?? 'ONLINE',
  });
  return 'appended';
}
