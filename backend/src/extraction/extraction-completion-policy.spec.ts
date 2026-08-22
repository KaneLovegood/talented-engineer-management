import {
  PinnedSelectionError,
  resolveExtractionTerminalStatus,
  resolvePinnedSelection,
} from './extraction-completion-policy';
import type { WorkerExtractionInput } from './extraction-input';

const PINNED_INPUT: WorkerExtractionInput = {
  catalog: {
    definitions: [
      {
        achievementTypeId: 'type-certificate',
        definitionHash: 'definition-hash',
        definitionId: 'LANGUAGE_SCORE_REPORT',
        version: 3,
      },
    ],
    hash: 'catalog-hash',
    snapshotId: 'catalog-snapshot',
  },
  achievementTypes: [
    {
      attributesSchema: [],
      classificationAliases: ['Score report'],
      code: 'CERTIFICATE',
      currentSchemaVersion: 2,
      description: 'Language or professional certificate',
      id: 'type-certificate',
      name: 'Certificate',
    },
    {
      attributesSchema: [],
      classificationAliases: ['Transcript'],
      code: 'ACADEMIC_TRANSCRIPT',
      currentSchemaVersion: 1,
      description: 'Academic transcript',
      id: 'type-transcript',
      name: 'Transcript',
    },
  ],
};

describe('resolvePinnedSelection', () => {
  it('resolves a definition and type only from the pinned extraction input', () => {
    const result = resolvePinnedSelection(PINNED_INPUT, {
      definitionHash: 'definition-hash',
      selectedAchievementTypeId: 'type-certificate',
      selectedDefinitionId: 'LANGUAGE_SCORE_REPORT',
      selectedDefinitionVersion: 3,
    });

    expect(result.selectedDefinition?.definitionHash).toBe('definition-hash');
    expect(result.selectedAchievementType?.id).toBe('type-certificate');
  });

  it.each([
    [
      'EXTRACTION_DEFINITION_NOT_IN_PINNED_CATALOG',
      { selectedDefinitionId: 'UNPINNED_DEFINITION', selectedDefinitionVersion: 1 },
    ],
    [
      'EXTRACTION_DEFINITION_HASH_MISMATCH',
      {
        definitionHash: 'worker-supplied-hash',
        selectedDefinitionId: 'LANGUAGE_SCORE_REPORT',
        selectedDefinitionVersion: 3,
      },
    ],
    [
      'EXTRACTION_TYPE_DEFINITION_MISMATCH',
      {
        selectedAchievementTypeId: 'type-transcript',
        selectedDefinitionId: 'LANGUAGE_SCORE_REPORT',
        selectedDefinitionVersion: 3,
      },
    ],
  ])('rejects an invalid worker selection with %s', (code, selection) => {
    try {
      resolvePinnedSelection(PINNED_INPUT, selection);
      throw new Error('Expected pinned selection validation to fail');
    } catch (error) {
      expect(error).toBeInstanceOf(PinnedSelectionError);
      expect((error as PinnedSelectionError).code).toBe(code);
    }
  });
});

describe('resolveExtractionTerminalStatus', () => {
  it('keeps type-only generic extraction reviewable even when the worker requests completed', () => {
    expect(
      resolveExtractionTerminalStatus({
        classificationResult: 'MATCH',
        requestedStatus: 'COMPLETED',
        selectedDefinitionId: null,
      }),
    ).toBe('NEEDS_REVIEW');
  });

  it('allows a matched pinned definition to complete', () => {
    expect(
      resolveExtractionTerminalStatus({
        classificationResult: 'MATCH',
        requestedStatus: 'COMPLETED',
        selectedDefinitionId: 'LANGUAGE_SCORE_REPORT',
      }),
    ).toBe('COMPLETED');
  });
});
