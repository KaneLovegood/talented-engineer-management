import {
  getMyApplication,
  saveApplicationDraft,
} from '@/features/achievements/api/achievements.api';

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
  for (const selection of app.selections ?? []) {
    merged.set(selection.criterionCode, [...selection.achievementIds]);
  }
  const previous = merged.get(criterionCode) ?? [];
  merged.set(criterionCode, [...previous, ...ids.filter((id) => !previous.includes(id))]);
  await saveApplicationDraft(cycleId, {
    // Bỏ qua (undefined) thay vì gửi {} để backend giữ nguyên giá trị đã có:
    // gửi {} sẽ ghi đè studyPlan/applicationForm thành object rỗng không có
    // items, khiến trang hồ sơ crash khi đọc studyPlan.items.
    applicationForm: (app.applicationForm as Record<string, unknown> | null) ?? undefined,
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
