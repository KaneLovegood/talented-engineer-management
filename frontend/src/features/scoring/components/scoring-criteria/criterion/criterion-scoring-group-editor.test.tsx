import { act, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';

import type { AchievementAttributeField } from '@/features/achievements/types/achievement.types';
import type { ScoringGroup } from '@/features/scoring/types/scoring.types';
import { evaluateGroup } from '@/features/scoring/utils/criterion-scoring';

import { CriterionScoringGroupEditor } from './criterion-scoring-group-editor';

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

it.each(['row', 'column'] as const)(
  'configures independent ranges on the numeric %s',
  async (numericAxis) => {
    const fields: AchievementAttributeField[] = [
      { key: 'SCORE', label: 'Điểm', type: 'number' },
      { key: 'CERTIFICATE', label: 'Tên chứng chỉ', type: 'select', options: ['IELTS', 'TOEIC'] },
    ];
    const primary = numericAxis === 'row' ? fields[0] : fields[1];
    const initial: ScoringGroup = {
      id: 'certificate',
      method: 'MATRIX',
      fieldKey: primary.key,
      secondaryFieldKey: numericAxis === 'row' ? fields[1].key : fields[0].key,
      matrix: [
        {
          row: numericAxis === 'row' ? { min: 5.5, max: 6.5 } : { optionValue: 'IELTS' },
          column: numericAxis === 'column' ? { min: 5.5, max: 6.5 } : { optionValue: 'IELTS' },
          score: 1,
        },
      ],
    };
    const onChange = vi.fn();
    function Editor() {
      const [group, setGroup] = useState(initial);
      return (
        <CriterionScoringGroupEditor
          allFields={fields}
          field={primary}
          group={group}
          onChange={(next) => {
            onChange(next);
            setGroup(next);
          }}
        />
      );
    }
    const container = document.createElement('div');
    document.body.append(container);
    const root = createRoot(container);
    try {
      await act(async () => root.render(<Editor />));
      const ielts = page.getByRole('group', { name: 'Khoảng điểm IELTS' });
      const toeic = page.getByRole('group', { name: 'Khoảng điểm TOEIC' });
      expect(container.querySelector('fieldset select')).toHaveProperty('value', 'range_inc');
      await act(async () => ielts.getByRole('combobox').selectOptions('gte'));
      await act(async () => ielts.getByRole('spinbutton').nth(0).fill('4.5'));
      await act(async () => toeic.getByRole('button', { name: 'Thêm mức' }).click());
      await act(async () => toeic.getByRole('spinbutton').nth(0).fill('450'));
      await act(async () => toeic.getByRole('spinbutton').nth(1).fill('2'));

      const saved = onChange.mock.lastCall?.[0] as ScoringGroup;
      expect(saved.matrix).toHaveLength(2);
      for (const [certificate, score, points] of [
        ['IELTS', 4.49, 0],
        ['IELTS', 4.5, 1],
        ['IELTS', 7, 1],
        ['TOEIC', 449, 0],
        ['TOEIC', 450, 2],
      ] as const) {
        expect(
          evaluateGroup(saved, fields, { SCORE: score, CERTIFICATE: certificate }),
        ).toMatchObject({ score: points, disqualified: false });
      }
      expect(saved.matrix?.every((cell) => !('mode' in cell.row) && !('mode' in cell.column))).toBe(
        true,
      );

      await act(async () => page.getByRole('button', { name: 'Lưu', exact: true }).click());
      await act(async () => page.getByRole('button', { name: 'Chỉnh sửa', exact: true }).click());
      expect(container.querySelector('fieldset input')).toHaveProperty('value', '4.5');
    } finally {
      await act(async () => root.unmount());
      container.remove();
    }
  },
);
