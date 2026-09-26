import { describe, expect, it } from 'vitest';

import type { AchievementAttributeField } from '@/features/achievements/types/achievement.types';
import type { CriterionFormLayout } from '@/features/scoring/types/scoring.types';

import {
  createDefaultLayout,
  normalizeFormLayout,
  slugifyKey,
  validateFormLayout,
} from './form-layout.adapter';

describe('form-layout.adapter', () => {
  const mockFields: AchievementAttributeField[] = [
    { key: 'GPA', label: 'Điểm GPA', type: 'number' },
    {
      key: 'TRAINING_TYPE',
      label: 'Loại hình đào tạo',
      type: 'select',
      options: ['Chính quy', 'Online'],
    },
    { key: 'NOTE', label: 'Ghi chú', type: 'text' },
  ];

  it('slugifyKey converts vietnamese text to uppercase ASCII key', () => {
    expect(slugifyKey('Điểm trung bình GPA')).toBe('DIEM_TRUNG_BINH_GPA');
    expect(slugifyKey('  Loại đào tạo (CQ) ')).toBe('LOAI_DAO_TAO_CQ');
    expect(slugifyKey('123 Number')).toBe('F_123_NUMBER');
  });

  it('createDefaultLayout generates a valid layout for all input fields', () => {
    const layout = createDefaultLayout(mockFields);
    expect(layout.version).toBe(1);
    expect(layout.blocks).toHaveLength(3);

    expect(layout.blocks[0]).toMatchObject({
      type: 'QUESTION',
      fieldKey: 'GPA',
      control: 'default',
    });
    expect(layout.blocks[1]).toMatchObject({
      type: 'QUESTION',
      fieldKey: 'TRAINING_TYPE',
      control: 'radio',
    });
  });

  it('normalizeFormLayout creates default layout if layout is null or empty', () => {
    const layout = normalizeFormLayout(null, mockFields);
    expect(layout.blocks).toHaveLength(3);
    expect(layout.blocks.map((b) => (b.type === 'QUESTION' ? b.fieldKey : null))).toEqual([
      'GPA',
      'TRAINING_TYPE',
      'NOTE',
    ]);
  });

  it('normalizeFormLayout preserves existing sections, text blocks and question order', () => {
    const customLayout: CriterionFormLayout = {
      version: 1,
      blocks: [
        { id: 'sec-1', type: 'SECTION', title: 'Thông tin học tập' },
        { id: 'q-gpa', type: 'QUESTION', fieldKey: 'GPA', control: 'default' },
        { id: 'txt-1', type: 'TEXT', description: 'Lưu ý kiểm tra kỹ' },
        { id: 'q-type', type: 'QUESTION', fieldKey: 'TRAINING_TYPE', control: 'dropdown' },
      ],
    };

    const normalized = normalizeFormLayout(customLayout, mockFields);
    // Note was missing from customLayout, so it should be appended at the end
    expect(normalized.blocks).toHaveLength(5);
    expect(normalized.blocks[0].type).toBe('SECTION');
    expect(normalized.blocks[1]).toMatchObject({
      type: 'QUESTION',
      fieldKey: 'GPA',
    });
    expect(normalized.blocks[2].type).toBe('TEXT');
    expect(normalized.blocks[3]).toMatchObject({
      type: 'QUESTION',
      fieldKey: 'TRAINING_TYPE',
      control: 'dropdown',
    });
    expect(normalized.blocks[4]).toMatchObject({
      type: 'QUESTION',
      fieldKey: 'NOTE',
    });
  });

  it('normalizeFormLayout removes question blocks whose fields were deleted', () => {
    const customLayout: CriterionFormLayout = {
      version: 1,
      blocks: [
        { id: 'q-gpa', type: 'QUESTION', fieldKey: 'GPA' },
        { id: 'q-deleted', type: 'QUESTION', fieldKey: 'DELETED_FIELD' },
      ],
    };

    const normalized = normalizeFormLayout(customLayout, mockFields);
    const questionKeys = normalized.blocks
      .filter((b) => b.type === 'QUESTION')
      .map((b) => (b as any).fieldKey);

    expect(questionKeys).not.toContain('DELETED_FIELD');
    expect(questionKeys).toContain('GPA');
    expect(questionKeys).toContain('TRAINING_TYPE');
    expect(questionKeys).toContain('NOTE');
  });

  it('validateFormLayout detects duplicate block IDs and missing field keys', () => {
    const invalidLayout: CriterionFormLayout = {
      version: 1,
      blocks: [
        { id: 'same-id', type: 'SECTION', title: 'Sec 1' },
        { id: 'same-id', type: 'QUESTION', fieldKey: 'NON_EXISTENT' },
      ],
    };

    const issues = validateFormLayout(invalidLayout, mockFields);
    expect(issues.length).toBeGreaterThanOrEqual(2);
    expect(issues.some((i) => i.includes('bị trùng lặp'))).toBe(true);
    expect(issues.some((i) => i.includes('không tồn tại'))).toBe(true);
  });

  it('guarantees file question blocks are always positioned at the very end', () => {
    const fieldsWithFile: AchievementAttributeField[] = [
      { key: 'FILE_EVIDENCE', label: 'Minh chứng', type: 'file' },
      { key: 'GPA', label: 'Điểm GPA', type: 'number' },
      { key: 'NOTE', label: 'Ghi chú', type: 'text' },
    ];

    const defaultLayout = createDefaultLayout(fieldsWithFile);
    expect(defaultLayout.blocks.map((b) => (b as any).fieldKey)).toEqual([
      'GPA',
      'NOTE',
      'FILE_EVIDENCE',
    ]);

    const mixedLayout: CriterionFormLayout = {
      version: 1,
      blocks: [
        { id: 'q-file', type: 'QUESTION', fieldKey: 'FILE_EVIDENCE' },
        { id: 'q-gpa', type: 'QUESTION', fieldKey: 'GPA' },
        { id: 'q-note', type: 'QUESTION', fieldKey: 'NOTE' },
      ],
    };

    const normalized = normalizeFormLayout(mixedLayout, fieldsWithFile);
    expect(normalized.blocks.map((b) => (b as any).fieldKey)).toEqual([
      'GPA',
      'NOTE',
      'FILE_EVIDENCE',
    ]);
  });
});
