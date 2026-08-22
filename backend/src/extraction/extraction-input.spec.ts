import { buildWorkerExtractionInput } from './extraction-input';

const CLASSIFICATION_PROFILE = {
  hash: 'profile-hash',
  id: 'profile',
  indicatorPatterns: [],
  margin: 0.15,
  negativePatterns: [],
  requiredPatterns: [],
  threshold: 0.8,
  version: 1,
};

describe('buildWorkerExtractionInput', () => {
  it('builds the worker catalog from the pinned snapshot and persisted achievement types', () => {
    const input = buildWorkerExtractionInput(
      {
        catalogHash: 'catalog-hash',
        definitions: [
          {
            definitionHash: 'toeic-hash',
            definitionId: 'TOEIC_SCORE_REPORT',
            version: 2,
          },
          {
            definitionHash: 'transcript-hash',
            definitionId: 'SEMESTER_TRANSCRIPT',
            version: 5,
          },
        ],
        snapshotId: 'catalog-2026-08-15',
      },
      [
        {
          achievementTypeCode: 'ACADEMIC_TRANSCRIPT',
          classificationProfile: CLASSIFICATION_PROFILE,
          definitionHash: 'transcript-hash',
          definitionId: 'SEMESTER_TRANSCRIPT',
          fields: [
            {
              anchors: ['TB các môn'],
              key: 'numeric_value',
              required: false,
              strategy: 'nearest_right',
              type: 'decimal',
            },
          ],
          version: 5,
        },
        {
          achievementTypeCode: 'CERTIFICATE',
          classificationProfile: CLASSIFICATION_PROFILE,
          definitionHash: 'toeic-hash',
          definitionId: 'TOEIC_SCORE_REPORT',
          fields: [
            {
              anchors: ['Total Score'],
              key: 'numeric_value',
              required: false,
              strategy: 'nearest_right',
              type: 'integer',
            },
          ],
          version: 2,
        },
        {
          achievementTypeCode: 'CERTIFICATE',
          definitionHash: 'draft-hash',
          definitionId: 'DRAFT_DEFINITION',
          fields: [],
          version: 1,
        },
      ],
      [
        {
          _id: 'type-certificate',
          attributesSchema: [{ key: 'certificateCode', label: 'Mã chứng chỉ', type: 'text' }],
          classificationAliases: ['Score report', 'Language certificate'],
          code: 'CERTIFICATE',
          currentSchemaVersion: 3,
          description: 'Chứng chỉ ngoại ngữ hoặc chuyên môn',
          name: 'Chứng chỉ',
        },
        {
          _id: 'type-transcript',
          attributesSchema: [{ key: 'semesterAverage', label: 'TB các môn', type: 'number' }],
          classificationAliases: ['Semester grade report'],
          code: 'ACADEMIC_TRANSCRIPT',
          currentSchemaVersion: 1,
          description: 'Phiếu điểm và bảng điểm học tập',
          name: 'Phiếu điểm học kỳ',
        },
      ],
    );

    expect(input.catalog).toMatchObject({
      hash: 'catalog-hash',
      snapshotId: 'catalog-2026-08-15',
    });
    expect(input.catalog.definitions).toEqual([
      expect.objectContaining({
        achievementTypeId: 'type-certificate',
        definitionId: 'TOEIC_SCORE_REPORT',
        version: 2,
      }),
      expect.objectContaining({
        achievementTypeId: 'type-transcript',
        definitionId: 'SEMESTER_TRANSCRIPT',
        version: 5,
      }),
    ]);
    expect(input.achievementTypes).toEqual([
      {
        attributesSchema: [{ key: 'certificateCode', label: 'Mã chứng chỉ', type: 'text' }],
        classificationAliases: ['Score report', 'Language certificate'],
        code: 'CERTIFICATE',
        currentSchemaVersion: 3,
        description: 'Chứng chỉ ngoại ngữ hoặc chuyên môn',
        id: 'type-certificate',
        name: 'Chứng chỉ',
      },
      {
        attributesSchema: [{ key: 'semesterAverage', label: 'TB các môn', type: 'number' }],
        classificationAliases: ['Semester grade report'],
        code: 'ACADEMIC_TRANSCRIPT',
        currentSchemaVersion: 1,
        description: 'Phiếu điểm và bảng điểm học tập',
        id: 'type-transcript',
        name: 'Phiếu điểm học kỳ',
      },
    ]);
  });

  it('resolves a legacy definition category to the single compatible type code', () => {
    const input = buildWorkerExtractionInput(
      {
        catalogHash: 'catalog-hash',
        definitions: [
          { definitionHash: 'legacy-hash', definitionId: 'LEGACY_LANGUAGE', version: 1 },
        ],
        snapshotId: 'legacy-catalog',
      },
      [
        {
          category: 'ENGLISH_CERTIFICATE',
          classificationProfile: CLASSIFICATION_PROFILE,
          definitionHash: 'legacy-hash',
          definitionId: 'LEGACY_LANGUAGE',
          fields: [],
          version: 1,
        },
      ],
      [
        {
          _id: 'type-certificate',
          attributesSchema: [],
          classificationAliases: [],
          code: 'CERTIFICATE',
          currentSchemaVersion: 1,
          description: '',
          name: 'Chứng chỉ',
        },
        {
          _id: 'type-award',
          attributesSchema: [],
          classificationAliases: [],
          code: 'ACADEMIC_AWARD',
          currentSchemaVersion: 1,
          description: '',
          name: 'Giải thưởng',
        },
      ],
    );

    expect(input.catalog.definitions[0].achievementTypeId).toBe('type-certificate');
  });
});
