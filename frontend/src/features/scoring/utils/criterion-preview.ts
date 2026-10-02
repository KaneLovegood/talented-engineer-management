import type {
  AchievementAttributeField,
  ActiveCycleCriterion,
} from '@/features/achievements/types/achievement.types';
import { normalizeFormLayout } from '@/features/scoring/components/scoring-criteria/criterion/form-builder/form-layout.adapter';
import type {
  CriterionFormLayout,
  CriterionScoringConfig,
  EvaluationCriterion,
} from '@/features/scoring/types/scoring.types';

export const CRITERION_PREVIEW_STORAGE_KEY = 'kstn_criterion_preview_draft';
export const CRITERION_PENDING_SELECTION_KEY = 'kstn_pending_criterion_selections';

/**
 * Ngữ cảnh nộp chính thức khi dùng tab xem trước làm form đăng ký.
 * Vắng mặt => tab chỉ mô phỏng (builder "Xem thử"), không gọi API.
 */
export interface CriterionOfficialSubmission {
  cycleId: string;
  criterionCode: string;
  achievementTypeId?: string | null;
  /** Cấu hình điểm sàn để tab tự kiểm tra trước khi check vào hồ sơ. */
  floorSource?: {
    scoring?: CriterionScoringConfig;
    inputSchema?: AchievementAttributeField[];
    gpaConfig?: { minimumGpa?: number; scale?: number } | null;
    creditConfig?: { minimumPassedCredits?: number } | null;
    professionalTrainingConfig?: { minimumDurationHours?: number } | null;
  };
}

export interface PendingCriterionSelection {
  cycleId: string;
  criterionCode: string;
  achievementIds: string[];
  createdAt: number;
}

export interface CriterionPreviewDraftData {
  id?: string;
  code?: string;
  fields: AchievementAttributeField[];
  layout?: CriterionFormLayout | null;
  criterionName: string;
  criterionDescription?: string;
  isMandatory?: boolean;
  maxScore?: number;
  weight?: number;
  scoring?: CriterionScoringConfig;
  allowMultipleEvidence?: boolean;
  hasEvidence?: boolean;
  timestamp?: number;
  official?: CriterionOfficialSubmission;
}

export function openCriterionPreviewTab(data: CriterionPreviewDraftData) {
  const fields = data.fields ?? [];
  const normalizedLayout = normalizeFormLayout(data.layout, fields);

  const payload: CriterionPreviewDraftData = {
    ...data,
    fields,
    layout: normalizedLayout,
    timestamp: Date.now(),
  };

  try {
    localStorage.setItem(CRITERION_PREVIEW_STORAGE_KEY, JSON.stringify(payload));
  } catch (err) {
    console.error('Failed to save preview draft to localStorage:', err);
  }

  window.open('/preview/criterion', '_blank', 'noopener,noreferrer');
}

export function openCriterionPreviewFromCriterion(criterion: EvaluationCriterion) {
  const fields = criterion.inputSchema ?? [];
  const hasEvidence =
    fields.some((f) => f.type === 'file') || criterion.allowMultipleEvidence !== undefined;

  openCriterionPreviewTab({
    id: criterion.id,
    code: criterion.code,
    fields,
    layout: criterion.formLayout,
    criterionName: criterion.name,
    criterionDescription: criterion.description,
    isMandatory: criterion.isMandatory,
    maxScore: criterion.maxScore,
    weight: criterion.weight,
    scoring: criterion.scoring,
    allowMultipleEvidence: criterion.allowMultipleEvidence,
    hasEvidence,
  });
}

/**
 * Mở tab nộp minh chứng chính thức cho 1 tiêu chí của đợt xét tuyển.
 * Tận dụng triệt để form xem trước: cùng câu hỏi, cùng engine chấm điểm thử.
 */
export function openOfficialCriterionTab(input: {
  cycleId: string;
  criterion: ActiveCycleCriterion;
}) {
  const { criterion, cycleId } = input;
  const fields = criterion.inputSchema ?? [];

  openCriterionPreviewTab({
    code: criterion.code,
    fields,
    layout: null,
    criterionName: criterion.name,
    criterionDescription: criterion.description || criterion.condition || '',
    isMandatory: criterion.isMandatory,
    maxScore: criterion.maxScore,
    weight: criterion.weight ?? 1,
    scoring: criterion.scoring ?? { groups: [] },
    allowMultipleEvidence: criterion.allowMultipleEvidence,
    hasEvidence:
      fields.some((f) => f.type === 'file') || criterion.allowMultipleEvidence !== undefined,
    official: {
      achievementTypeId: criterion.achievementTypeId ?? null,
      criterionCode: criterion.code,
      cycleId,
      floorSource: {
        scoring: criterion.scoring,
        inputSchema: criterion.inputSchema,
        gpaConfig: criterion.gpaConfig
          ? {
              minimumGpa: criterion.gpaConfig.minimumGpa,
              scale: criterion.gpaConfig.scale,
            }
          : null,
        creditConfig: criterion.creditConfig
          ? { minimumPassedCredits: criterion.creditConfig.minimumPassedCredits }
          : null,
        professionalTrainingConfig: criterion.professionalTrainingConfig
          ? {
              minimumDurationHours: criterion.professionalTrainingConfig.minimumDurationHours,
            }
          : null,
      },
    },
  });
}

function readPendingSelections(): PendingCriterionSelection[] {
  try {
    const raw = localStorage.getItem(CRITERION_PENDING_SELECTION_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw) as PendingCriterionSelection[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/** Tab nộp chính thức gọi sau khi gửi thành công để trang hồ sơ tự check vào. */
export function pushPendingCriterionSelection(selection: PendingCriterionSelection) {
  try {
    const all = readPendingSelections();
    const previousIds =
      all.find(
        (item) =>
          item.cycleId === selection.cycleId && item.criterionCode === selection.criterionCode,
      )?.achievementIds ?? [];
    // Gộp dồn id (không ghi đè): 2 tab khai báo cùng lúc vẫn giữ đủ minh chứng.
    const achievementIds = [...new Set([...previousIds, ...selection.achievementIds])];
    const kept = all.filter(
      (item) =>
        item.cycleId !== selection.cycleId || item.criterionCode !== selection.criterionCode,
    );
    kept.push({ ...selection, achievementIds, createdAt: Date.now() });
    localStorage.setItem(CRITERION_PENDING_SELECTION_KEY, JSON.stringify(kept));
  } catch {
    // Bỏ qua: trang hồ sơ vẫn đọc được nháp từ server.
  }
}

/** Trang hồ sơ gọi khi nhận marker (mount/focus/storage) rồi xóa để khỏi gộp trùng. */
export function consumePendingCriterionSelections(cycleId: string): PendingCriterionSelection[] {
  const matched = readPendingSelections().filter((item) => item.cycleId === cycleId);
  if (matched.length === 0) {
    return [];
  }
  try {
    const rest = readPendingSelections().filter((item) => item.cycleId !== cycleId);
    localStorage.setItem(CRITERION_PENDING_SELECTION_KEY, JSON.stringify(rest));
  } catch {
    // Bỏ qua: lần check trùng sau sẽ bị chặn bởi dedupe phía reducer.
  }
  return matched;
}
