import type { ClassificationResult, ExtractionJobStatus } from './extraction.types';
import type { WorkerExtractionInput } from './extraction-input';

type PinnedDefinition = WorkerExtractionInput['catalog']['definitions'][number];
type PinnedAchievementType = WorkerExtractionInput['achievementTypes'][number];

export type PinnedSelectionErrorCode =
  | 'EXTRACTION_DEFINITION_NOT_IN_PINNED_CATALOG'
  | 'EXTRACTION_DEFINITION_HASH_MISMATCH'
  | 'EXTRACTION_ACHIEVEMENT_TYPE_NOT_IN_PINNED_INPUT'
  | 'EXTRACTION_TYPE_DEFINITION_MISMATCH';

export class PinnedSelectionError extends Error {
  constructor(
    readonly code: PinnedSelectionErrorCode,
    message: string,
  ) {
    super(message);
    this.name = PinnedSelectionError.name;
  }
}

export function resolvePinnedSelection(
  extractionInput: WorkerExtractionInput,
  selection: {
    selectedDefinitionId?: string | null;
    selectedDefinitionVersion?: number | null;
    selectedAchievementTypeId?: string | null;
    definitionHash?: string | null;
  },
): {
  selectedDefinition: PinnedDefinition | null;
  selectedAchievementType: PinnedAchievementType | null;
} {
  const selectedDefinition = selection.selectedDefinitionId
    ? (extractionInput.catalog.definitions.find(
        (definition) =>
          definition.definitionId === selection.selectedDefinitionId &&
          definition.version === (selection.selectedDefinitionVersion ?? 1),
      ) ?? null)
    : null;
  if (selection.selectedDefinitionId && !selectedDefinition) {
    throw new PinnedSelectionError(
      'EXTRACTION_DEFINITION_NOT_IN_PINNED_CATALOG',
      'Định nghĩa tài liệu không thuộc catalog đã gắn với tác vụ.',
    );
  }
  if (
    selectedDefinition &&
    selection.definitionHash &&
    selection.definitionHash !== selectedDefinition.definitionHash
  ) {
    throw new PinnedSelectionError(
      'EXTRACTION_DEFINITION_HASH_MISMATCH',
      'Mã kiểm tra định nghĩa tài liệu không khớp catalog đã gắn với tác vụ.',
    );
  }

  const resolvedTypeId =
    selection.selectedAchievementTypeId ?? selectedDefinition?.achievementTypeId ?? null;
  const selectedAchievementType = resolvedTypeId
    ? (extractionInput.achievementTypes.find((type) => type.id === resolvedTypeId) ?? null)
    : null;
  if (resolvedTypeId && !selectedAchievementType) {
    throw new PinnedSelectionError(
      'EXTRACTION_ACHIEVEMENT_TYPE_NOT_IN_PINNED_INPUT',
      'Loại thành tích không thuộc dữ liệu đầu vào đã gắn với tác vụ.',
    );
  }
  if (
    selection.selectedAchievementTypeId &&
    selectedDefinition?.achievementTypeId &&
    selection.selectedAchievementTypeId !== selectedDefinition.achievementTypeId
  ) {
    throw new PinnedSelectionError(
      'EXTRACTION_TYPE_DEFINITION_MISMATCH',
      'Loại thành tích không khớp định nghĩa tài liệu đã chọn.',
    );
  }

  return { selectedAchievementType, selectedDefinition };
}

export function resolveExtractionTerminalStatus(input: {
  classificationResult: ClassificationResult;
  requestedStatus: 'COMPLETED' | 'NEEDS_REVIEW';
  selectedDefinitionId?: string | null;
}): Extract<ExtractionJobStatus, 'COMPLETED' | 'NEEDS_REVIEW'> {
  return input.classificationResult === 'MATCH' &&
    input.requestedStatus === 'COMPLETED' &&
    Boolean(input.selectedDefinitionId)
    ? 'COMPLETED'
    : 'NEEDS_REVIEW';
}
