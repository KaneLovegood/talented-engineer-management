import { getMyApplication } from '@/features/achievements/api/achievements.api';

export const APPROVED_DECLARATION_MESSAGE =
  'Thành tích đã duyệt đạt không thể chỉnh sửa hoặc nộp lại.';

interface DeclarationSelection {
  achievementIds: string[];
  criterionCode: string;
  items?: Array<Record<string, unknown>>;
}

function findSelection(
  selections: DeclarationSelection[],
  criterionCode: string,
): DeclarationSelection | undefined {
  const code = criterionCode.trim().toUpperCase();
  return selections.find((item) => item.criterionCode.trim().toUpperCase() === code);
}

export function criterionHasApprovedDeclaration(
  selections: DeclarationSelection[],
  criterionCode: string,
): boolean {
  return (
    findSelection(selections, criterionCode)?.items?.some(
      (item) => item.reviewStatus === 'APPROVED',
    ) ?? false
  );
}

/**
 * Only an approved submitted declaration is immutable. Other declarations may
 * be replaced, and a previously undeclared criterion may be added.
 */
export async function getCriterionDeclarationBlock(
  cycleId: string,
  criterionCode: string,
): Promise<string | null> {
  if (!cycleId || !criterionCode) {
    return null;
  }
  let app: Awaited<ReturnType<typeof getMyApplication>>;
  try {
    app = await getMyApplication(cycleId);
  } catch {
    // Không đọc được hồ sơ: để backend chặn ở bước lưu nháp/nộp.
    return null;
  }
  if (!app) {
    return null;
  }
  const submitted = app.selections ?? [];
  const approved = criterionHasApprovedDeclaration(submitted, criterionCode);
  return approved ? APPROVED_DECLARATION_MESSAGE : null;
}
