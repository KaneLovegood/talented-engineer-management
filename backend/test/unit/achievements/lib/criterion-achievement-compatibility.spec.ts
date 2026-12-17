import type { AchievementAttributeField } from '../../../../src/achievements/achievement.types';
import { evaluateCriterionCompatibility } from '../../../../src/achievements/lib/criterion-achievement-compatibility';

const scoreField: AchievementAttributeField = {
  key: 'OVERALL',
  label: 'Điểm tổng',
  type: 'number',
  required: true,
  mapsTo: 'CERTIFICATE_SCORE',
  validation: { min: 0, max: 9 },
};
const target = (fields: AchievementAttributeField[] = [scoreField]) => ({
  code: 'LANGUAGE',
  achievementTypeId: 'language-type',
  inputSchema: fields,
});
const source = (attributes: Record<string, unknown> = { OVERALL: 6.5 }) => ({
  achievementTypeId: 'language-type',
  attributes,
});

describe('criterion achievement compatibility', () => {
  it('accepts a matching form while ignoring unrelated source attributes', () => {
    const result = evaluateCriterionCompatibility(
      target(),
      source({ OVERALL: 6.5, OLD: 'unused' }),
    );
    expect(result.matches).toBe(true);
    expect(result.prefill.attributes).toEqual({ OVERALL: 6.5 });
    expect(result.reusedFields).toEqual(['OVERALL']);
  });

  it('reuses explicit semantic bindings across different field keys', () => {
    const result = evaluateCriterionCompatibility(target(), source({ SCORE: 7 }), [
      { key: 'SCORE', label: 'Score', type: 'number', mapsTo: 'CERTIFICATE_SCORE' },
    ]);
    expect(result.matches).toBe(true);
    expect(result.prefill.attributes).toEqual({ OVERALL: 7 });
  });

  it('accepts decimal values between configured input increments', () => {
    const result = evaluateCriterionCompatibility(
      target([{ ...scoreField, validation: { min: 0, max: 4, step: 0.1 } }]),
      source({ OVERALL: 3.21 }),
    );

    expect(result.matches).toBe(true);
    expect(result.prefill.attributes).toEqual({ OVERALL: 3.21 });
  });

  it('keeps invalid suggested data for correction and explains the field error', () => {
    const result = evaluateCriterionCompatibility(target(), source({ OVERALL: 99 }));
    expect(result.matches).toBe(false);
    expect(result.requiresConfirmation).toBe(true);
    expect(result.prefill.attributes.OVERALL).toBe(99);
    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ fieldKey: 'OVERALL', code: 'MAX_VALUE_VIOLATION' }),
      ]),
    );
  });

  it('does not guess from similar labels or reuse the same key with a different meaning', () => {
    const result = evaluateCriterionCompatibility(
      target(),
      source({ OVERALL: 6.5, IELTS_SCORE: 8 }),
      [
        { key: 'OVERALL', label: 'Điểm tổng', type: 'number', mapsTo: 'GPA' },
        { key: 'IELTS_SCORE', label: 'Điểm tổng', type: 'number' },
      ],
    );
    expect(result.matches).toBe(false);
    expect(result.prefill.attributes).toEqual({});
    expect(result.issues).toEqual(
      expect.arrayContaining([expect.objectContaining({ fieldKey: 'OVERALL' })]),
    );
  });

  it('does not reuse same-key data with a known incompatible source type', () => {
    const result = evaluateCriterionCompatibility(target(), source({ OVERALL: 'IELTS' }), [
      { key: 'OVERALL', label: 'Loại chứng chỉ', type: 'select', options: ['IELTS'] },
    ]);
    expect(result.prefill.attributes).toEqual({});
    expect(result.matches).toBe(false);
  });

  it('reports wrong achievement type but still supplies trustworthy suggested values', () => {
    const result = evaluateCriterionCompatibility(target(), {
      ...source(),
      achievementTypeId: 'other',
    });
    expect(result.matches).toBe(false);
    expect(result.prefill.attributes.OVERALL).toBe(6.5);
    expect(result.issues[0].code).toBe('ACHIEVEMENT_TYPE_MISMATCH');
  });

  it('preserves zero and false instead of treating them as missing', () => {
    const fields: AchievementAttributeField[] = [
      scoreField,
      { key: 'ANSWER', label: 'Xác nhận', type: 'select', required: true, options: ['false'] },
    ];
    const result = evaluateCriterionCompatibility(
      target(fields),
      source({ OVERALL: 0, ANSWER: false }),
    );
    expect(result.matches).toBe(true);
    expect(result.prefill.attributes).toEqual({ OVERALL: 0, ANSWER: false });
  });

  it('validates selected options and dates instead of only checking presence', () => {
    const fields: AchievementAttributeField[] = [
      { key: 'CERT', label: 'Chứng chỉ', type: 'select', options: ['IELTS'], required: true },
      { key: 'DATE', label: 'Ngày thi', type: 'date', required: true },
    ];
    const result = evaluateCriterionCompatibility(
      target(fields),
      source({ CERT: 'TOEIC', DATE: '2026-02-30' }),
    );
    expect(result.matches).toBe(false);
    expect(result.issues.map((issue) => issue.fieldKey)).toEqual(['CERT', 'DATE']);
  });

  it('does not treat whitespace, empty arrays or objects as completed required fields', () => {
    const fields: AchievementAttributeField[] = [
      { key: 'TEXT', label: 'Tên', type: 'text', required: true },
      { key: 'CHOICE', label: 'Lựa chọn', type: 'select', required: true },
      { key: 'NUM', label: 'Số', type: 'number', required: true },
    ];
    const result = evaluateCriterionCompatibility(
      target(fields),
      source({ TEXT: '  ', CHOICE: [], NUM: {} }),
    );
    expect(result.matches).toBe(false);
    expect(result.issues).toHaveLength(3);
  });

  it('rejects object-shaped select values even when an administrator allows other choices', () => {
    const fields: AchievementAttributeField[] = [
      {
        key: 'CHOICE',
        label: 'Lựa chọn',
        type: 'select',
        required: true,
        validation: { allowOther: true },
      },
    ];
    expect(
      evaluateCriterionCompatibility(target(fields), source({ CHOICE: { forged: true } })).matches,
    ).toBe(false);
  });

  it('requires real linked evidence rather than file IDs inside attributes', () => {
    const field: AchievementAttributeField = {
      key: 'FILE',
      label: 'Chứng chỉ',
      type: 'file',
      required: true,
    };
    const result = evaluateCriterionCompatibility(
      target([field]),
      source({ FILE: 'forged-file-id' }),
    );
    expect(result.matches).toBe(false);
    expect(result.prefill.attributes).toEqual({});
    expect(result.issues[0].code).toBe('CRITERION_EVIDENCE_REQUIRED');
  });

  it('checks file category, size and count against the target form', () => {
    const field: AchievementAttributeField = {
      key: 'FILE',
      label: 'Chứng chỉ',
      type: 'file',
      required: true,
      validation: { maxFiles: 1, maxFileSizeMb: 1, allowedFileTypes: ['pdf'] },
    };
    const result = evaluateCriterionCompatibility(target([field]), {
      ...source({}),
      evidence: [
        { fileId: 'a', mimeType: 'image/png', sizeBytes: 2 * 1024 * 1024 },
        { fileId: 'b', mimeType: 'application/pdf', sizeBytes: 20 },
      ],
    });
    expect(result.matches).toBe(false);
    expect(result.issues.map((issue) => issue.code)).toEqual(
      expect.arrayContaining(['MAX_FILES_VIOLATION', 'FILE_SIZE_VIOLATION', 'FILE_TYPE_VIOLATION']),
    );
  });

  it('accepts valid linked evidence and supports explicit extension constraints', () => {
    const field: AchievementAttributeField = {
      key: 'FILE',
      label: 'Chứng chỉ',
      type: 'file',
      required: true,
      validation: { allowedFileTypes: ['.pdf'] },
    };
    expect(
      evaluateCriterionCompatibility(target([field]), {
        ...source({}),
        evidence: [{ fileId: 'a', mimeType: 'application/pdf', sizeBytes: 20 }],
      }).matches,
    ).toBe(true);
  });

  it('validates PDF and image evidence against their own question bindings', () => {
    const fields: AchievementAttributeField[] = [
      {
        key: 'CERT',
        label: 'Chứng chỉ',
        type: 'file',
        required: true,
        validation: { allowedFileTypes: ['pdf'], maxFiles: 1 },
      },
      {
        key: 'PHOTO',
        label: 'Ảnh',
        type: 'file',
        required: true,
        validation: { allowedFileTypes: ['image'], maxFiles: 1 },
      },
    ];
    const result = evaluateCriterionCompatibility(target(fields), {
      ...source({}),
      evidence: [
        { fileId: 'a', fieldKey: 'CERT', mimeType: 'application/pdf', sizeBytes: 20 },
        { fileId: 'b', fieldKey: 'PHOTO', mimeType: 'image/png', sizeBytes: 20 },
      ],
    });
    expect(result.matches).toBe(true);
    expect(result.issues).toEqual([]);
  });

  it('does not satisfy a required file question with another question or untagged file', () => {
    const fields: AchievementAttributeField[] = [
      { key: 'CERT', label: 'Chứng chỉ', type: 'file', required: true },
      { key: 'PHOTO', label: 'Ảnh', type: 'file', required: true },
    ];
    const result = evaluateCriterionCompatibility(target(fields), {
      ...source({}),
      evidence: [
        { fileId: 'a', fieldKey: 'CERT', mimeType: 'application/pdf', sizeBytes: 20 },
        { fileId: 'b', mimeType: 'image/png', sizeBytes: 20 },
      ],
    });
    expect(result.matches).toBe(false);
    expect(result.issues).toEqual([
      expect.objectContaining({ code: 'CRITERION_EVIDENCE_REQUIRED', fieldKey: 'PHOTO' }),
    ]);
  });

  it('retains pooled evidence checks for legacy files without question bindings', () => {
    const fields: AchievementAttributeField[] = [
      { key: 'CERT', label: 'Chứng chỉ', type: 'file', required: true },
      { key: 'PHOTO', label: 'Ảnh', type: 'file', required: true },
    ];
    expect(
      evaluateCriterionCompatibility(target(fields), {
        ...source({}),
        evidence: [{ fileId: 'a', mimeType: 'application/pdf', sizeBytes: 20 }],
      }).matches,
    ).toBe(true);
  });
});
