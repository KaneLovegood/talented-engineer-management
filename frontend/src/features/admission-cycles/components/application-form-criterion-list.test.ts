import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { ApplicationFormCriterionList } from './application-form-criterion-list';

describe('ApplicationFormCriterionList', () => {
  it('renders distinct criteria with complete values in assignment order', () => {
    const html = renderToStaticMarkup(
      createElement(ApplicationFormCriterionList, {
        sectionLabel: 'Thành tích học thuật, nghiên cứu',
        showItemTitles: true,
        items: [
          {
            code: 'PAPER',
            name: 'Bài báo',
            fields: [{ key: 'RANK', label: 'Xếp hạng', type: 'select', value: 'Q1' }],
          },
          {
            code: 'CONTEST',
            name: 'Cuộc thi',
            fields: [
              {
                key: 'AWARD',
                label: 'Thứ hạng giải',
                type: 'textarea',
                value: 'Giải Nhất quốc tế',
              },
            ],
          },
        ],
      }),
    );

    expect(html).toContain('Thành tích học thuật, nghiên cứu');
    expect(html.indexOf('Bài báo')).toBeLessThan(html.indexOf('Cuộc thi'));
    expect(html).toContain('Xếp hạng');
    expect(html).toContain('Q1');
    expect(html).toContain('Giải Nhất quốc tế');
    expect(html).toContain('break-inside-avoid');
    expect(html).toContain('font-family:inherit;font-size:inherit');
    expect(html).not.toContain('truncate');
  });

  it('keeps an item with no printable fields visible', () => {
    const html = renderToStaticMarkup(
      createElement(ApplicationFormCriterionList, {
        sectionLabel: 'Thành tích',
        showItemTitles: false,
        items: [{ code: 'UNKNOWN', name: 'UNKNOWN', fields: [] }],
      }),
    );
    expect(html).toContain('UNKNOWN');
  });

  it('hides only the selected field label while retaining its value and other labels', () => {
    const html = renderToStaticMarkup(
      createElement(ApplicationFormCriterionList, {
        sectionLabel: 'Chứng chỉ ngoại ngữ',
        showItemTitles: false,
        hiddenFieldLabels: { LANGUAGE: ['TYPE'] },
        items: [
          {
            code: 'LANGUAGE',
            name: 'Chứng chỉ',
            fields: [
              { key: 'TYPE', label: 'Loại chứng chỉ', type: 'select', value: 'IELTS' },
              { key: 'SCORE', label: 'Điểm chứng chỉ', type: 'number', value: '6.5' },
            ],
          },
        ],
      }),
    );

    expect(html).not.toContain('Loại chứng chỉ');
    expect(html).toContain('IELTS');
    expect(html).toContain('Điểm chứng chỉ');
    expect(html).toContain('6.5');
  });

  it('keeps section labels and fields in inline text flow, including long values', () => {
    const html = renderToStaticMarkup(
      createElement(ApplicationFormCriterionList, {
        sectionLabel: 'Nghiên cứu',
        showItemTitles: false,
        items: [
          {
            code: 'PAPER',
            name: 'Bài báo',
            fields: [
              {
                key: 'ROLE',
                label: 'Vai trò tác giả trong công trình nghiên cứu',
                type: 'text',
                value: 'Tác giả chính',
              },
            ],
          },
        ],
      }),
    );
    expect(html).toContain('class="shrink-0 font-normal');
    expect(html).toContain('class="inline min-w-0');
    expect(html).toContain('break-words');
    expect(html).toContain('border-dotted');
    expect(html).not.toContain('grid-cols-2');
  });

  it('renders multiple items inline with commas when inline is true', () => {
    const html = renderToStaticMarkup(
      createElement(ApplicationFormCriterionList, {
        sectionLabel: 'Thành tích học thuật, nghiên cứu',
        showItemTitles: false,
        inline: true,
        items: [
          {
            code: 'AWARD_1',
            name: 'Giải thưởng',
            fields: [{ key: 'TITLE', label: 'Giải', type: 'text', value: 'Giải Nhất Olympic' }],
          },
          {
            code: 'PAPER_1',
            name: 'Bài báo',
            fields: [{ key: 'TITLE', label: 'Bài báo', type: 'text', value: 'Hội nghị Quốc tế' }],
          },
        ],
      }),
    );
    expect(html).toContain('Thành tích học thuật, nghiên cứu:');
    expect(html).toContain('Giải:');
    expect(html).toContain('Giải Nhất Olympic');
    expect(html).toContain('Hội nghị Quốc tế');
    expect(html).not.toContain('space-y-1');
  });
});
