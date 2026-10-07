import { describe, expect, it } from 'vitest';

import {
  buildCriterionPreviewItems,
  buildSubmittedCriterionPreviewItems,
} from './application-form-criterion-preview';

describe('buildCriterionPreviewItems', () => {
  it('keeps criterion and field order while producing separate label and value pairs', () => {
    const criteria = new Map([
      [
        'ACADEMIC',
        {
          code: 'ACADEMIC',
          name: 'Kết quả học tập',
          inputSchema: [
            { key: 'GPA', label: 'GPA', type: 'number' },
            { key: 'CREDITS', label: 'Số tín chỉ', type: 'number' },
          ],
        },
      ],
      [
        'LANGUAGE',
        {
          code: 'LANGUAGE',
          name: 'Ngoại ngữ',
          inputSchema: [
            { key: 'TYPE', label: 'Loại chứng chỉ', type: 'select', options: ['IELTS'] },
            { key: 'SCORE', label: 'Điểm', type: 'number', placeholder: '6.5' },
          ],
        },
      ],
    ]);

    expect(buildCriterionPreviewItems(['LANGUAGE', 'ACADEMIC'], criteria)).toEqual([
      {
        code: 'LANGUAGE',
        name: 'Ngoại ngữ',
        fields: [
          { key: 'TYPE', label: 'Loại chứng chỉ', type: 'select', value: 'IELTS' },
          { key: 'SCORE', label: 'Điểm', type: 'number', value: '6.5' },
        ],
      },
      {
        code: 'ACADEMIC',
        name: 'Kết quả học tập',
        fields: [
          { key: 'GPA', label: 'GPA', type: 'number', value: '3.8' },
          { key: 'CREDITS', label: 'Số tín chỉ', type: 'number', value: '38' },
        ],
      },
    ]);
  });

  it('omits evidence files and unknown values but keeps an empty criterion', () => {
    const criteria = new Map([
      [
        'RESEARCH',
        {
          code: 'RESEARCH',
          name: 'Nghiên cứu',
          inputSchema: [
            { key: 'FILE', label: 'Minh chứng', type: 'file' },
            { key: 'TITLE', label: 'Tên bài báo', type: 'text' },
          ],
        },
      ],
    ]);

    expect(buildCriterionPreviewItems(['RESEARCH', 'MISSING'], criteria)).toEqual([
      { code: 'RESEARCH', name: 'Nghiên cứu', fields: [] },
      { code: 'MISSING', name: 'MISSING', fields: [] },
    ]);
  });

  it('keeps a legacy criterion whose input schema is absent', () => {
    const criteria = new Map([
      ['LEGACY', { code: 'LEGACY', name: 'Tiêu chí cũ', inputSchema: undefined }],
    ]);
    expect(buildCriterionPreviewItems(['LEGACY'], criteria)).toEqual([
      { code: 'LEGACY', name: 'Tiêu chí cũ', fields: [] },
    ]);
  });
});

describe('buildSubmittedCriterionPreviewItems', () => {
  it('uses submitted attribute values with the criterion field labels and preserves zero', () => {
    const criteria = new Map([
      [
        'LANGUAGE',
        {
          code: 'LANGUAGE',
          name: 'Chứng chỉ ngoại ngữ',
          inputSchema: [
            { key: 'TYPE', label: 'Loại chứng chỉ', type: 'select' },
            { key: 'SCORE', label: 'Điểm chứng chỉ', type: 'number' },
            { key: 'FILE', label: 'Minh chứng', type: 'file' },
          ],
        },
      ],
    ]);
    const achievements = new Map([['LANGUAGE', [{ attributes: { type: 'IELTS', SCORE: 0 } }]]]);

    expect(buildSubmittedCriterionPreviewItems(['LANGUAGE'], criteria, achievements)).toEqual([
      {
        code: 'LANGUAGE',
        name: 'Chứng chỉ ngoại ngữ',
        fields: [
          { key: 'TYPE', label: 'Loại chứng chỉ', type: 'select', value: 'IELTS' },
          { key: 'SCORE', label: 'Điểm chứng chỉ', type: 'number', value: '0' },
        ],
      },
    ]);
  });
});
