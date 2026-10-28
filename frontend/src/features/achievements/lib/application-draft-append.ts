import {
  getMyApplication,
  saveApplicationDraft,
} from '@/features/achievements/api/achievements.api';
import { getApplicationDraftSelections } from '@/features/achievements/lib/application-draft-selections';
import {
  type PendingCriterionSelection,
  pushPendingCriterionSelection,
} from '@/features/scoring/utils/criterion-preview';

interface DeclarationWriteOutcome {
  baseDraftRevision?: number;
  draftRevision?: number;
  result: 'appended' | 'skipped';
}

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
  let written: Pick<PendingCriterionSelection, 'baseDraftRevision' | 'draftRevision'> = {};
  try {
    const outcome = await saveDeclaredSelection(cycleId, criterionCode, ids);
    written = {
      baseDraftRevision: outcome.baseDraftRevision,
      draftRevision: outcome.draftRevision,
    };
    return outcome.result;
  } finally {
    // Notify after the server write settles. Keep the marker on failure so the
    // created evidence stays selectable; provenance fields are only present when
    // the write actually succeeded, so a failed write can never hand out a
    // revision the form did not reconcile with.
    pushPendingCriterionSelection({
      achievementIds: ids.slice(0, 1),
      createdAt: Date.now(),
      criterionCode,
      cycleId,
      ...written,
    });
  }
}

async function saveDeclaredSelection(
  cycleId: string,
  criterionCode: string,
  ids: string[],
): Promise<DeclarationWriteOutcome> {
  let app;
  try {
    app = await getMyApplication(cycleId);
  } catch {
    return { result: 'skipped' };
  }
  if (!app) {
    return { result: 'skipped' };
  }
  const merged = new Map<string, string[]>();
  for (const selection of getApplicationDraftSelections(app)) {
    merged.set(selection.criterionCode, [...selection.achievementIds]);
  }
  merged.set(criterionCode, ids.slice(0, 1));
  const saved = await saveApplicationDraft(cycleId, {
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
  return {
    baseDraftRevision: typeof app.draftRevision === 'number' ? app.draftRevision : undefined,
    draftRevision: typeof saved?.draftRevision === 'number' ? saved.draftRevision : undefined,
    result: 'appended',
  };
}
