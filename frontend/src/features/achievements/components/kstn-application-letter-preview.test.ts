import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import type {
  ActiveCycle,
  StudentAchievement,
} from '@/features/achievements/types/achievement.types';
import type { CanvasDocumentBlock } from '@/features/admission-cycles/types/application-form-template.types';

import { KstnApplicationLetterPreview } from './kstn-application-letter-preview';

describe('KstnApplicationLetterPreview', () => {
  it('applies saved field label visibility to submitted achievement values', () => {
    const block: CanvasDocumentBlock = {
      id: 'language',
      type: 'ACHIEVEMENT_LANGUAGE',
      content: 'Chứng chỉ ngoại ngữ: {{criterion:LANGUAGE}}',
      style: {
        align: 'left',
        fontSize: 12,
        fontWeight: 'normal',
        fontStyle: 'normal',
        textDecoration: 'none',
      },
      hiddenFieldLabels: { LANGUAGE: ['TYPE'] },
    };
    const cycle = {
      name: 'Đợt xét tuyển',
      criteria: [
        {
          code: 'LANGUAGE',
          name: 'Chứng chỉ',
          inputSchema: [
            { key: 'TYPE', label: 'Loại chứng chỉ', type: 'select' },
            { key: 'SCORE', label: 'Điểm chứng chỉ', type: 'number' },
          ],
        },
      ],
      applicationFormTemplate: { blocks: [block] },
    } as unknown as ActiveCycle;
    const achievement = {
      id: 'evidence-1',
      attributes: { TYPE: 'IELTS', SCORE: 6.5 },
    } as unknown as StudentAchievement;

    const html = renderToStaticMarkup(
      createElement(KstnApplicationLetterPreview, {
        achievements: [achievement],
        applicationForm: {},
        cycle,
        selections: { LANGUAGE: ['evidence-1'] },
      }),
    );

    expect(html).toContain('Chứng chỉ ngoại ngữ:');
    expect(html).toContain('IELTS');
    expect(html).toContain('Điểm chứng chỉ:');
    expect(html).not.toContain('Loại chứng chỉ:');
  });

  it('renders assigned criteria without hidden field labels instead of heuristic fallback', () => {
    const block: CanvasDocumentBlock = {
      id: 'academic',
      type: 'ACHIEVEMENT_ACADEMIC',
      content: 'Kết quả học tập: {{criterion:GPA}}',
      style: {
        align: 'left',
        fontSize: 12,
        fontWeight: 'normal',
        fontStyle: 'normal',
        textDecoration: 'none',
      },
    };
    const cycle = {
      name: 'Đợt xét tuyển',
      criteria: [
        {
          code: 'GPA',
          name: 'Điểm trung bình',
          inputSchema: [{ key: 'GPA_SCORE', label: 'Điểm GPA', type: 'number' }],
        },
      ],
      applicationFormTemplate: { blocks: [block] },
    } as unknown as ActiveCycle;
    const achievement = {
      id: 'evidence-1',
      attributes: { GPA_SCORE: 3.2 },
    } as unknown as StudentAchievement;

    const html = renderToStaticMarkup(
      createElement(KstnApplicationLetterPreview, {
        achievements: [achievement],
        applicationForm: {},
        cycle,
        selections: { GPA: ['evidence-1'] },
      }),
    );

    // Hiển thị đúng field đã cấu hình, không rớt về heuristic ("tín chỉ tích lũy").
    expect(html).toContain('Kết quả học tập:');
    expect(html).toContain('Điểm GPA:');
    expect(html).toContain('3.2');
    expect(html).not.toContain('tín chỉ tích lũy');
    // Nhãn mục không in đậm, chỉ giá trị in đậm.
    expect(html).toContain('shrink-0 font-normal');
  });

  it('falls back to heuristic text when the block has no assigned criterion', () => {
    const block: CanvasDocumentBlock = {
      id: 'academic',
      type: 'ACHIEVEMENT_ACADEMIC',
      content: 'Kết quả học tập:',
      style: {
        align: 'left',
        fontSize: 12,
        fontWeight: 'normal',
        fontStyle: 'normal',
        textDecoration: 'none',
      },
    };
    const cycle = {
      name: 'Đợt xét tuyển',
      criteria: [],
      applicationFormTemplate: { blocks: [block] },
    } as unknown as ActiveCycle;

    const html = renderToStaticMarkup(
      createElement(KstnApplicationLetterPreview, {
        achievements: [],
        applicationForm: { academicResult: 'Tự khai GPA 3.5' },
        cycle,
        selections: {},
      }),
    );

    expect(html).toContain('Kết quả học tập:');
    expect(html).toContain('Tự khai GPA 3.5');
  });
});
