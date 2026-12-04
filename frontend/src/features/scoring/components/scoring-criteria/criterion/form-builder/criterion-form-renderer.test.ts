// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { AchievementAttributeField } from '@/features/achievements/types/achievement.types';

import { CriterionFormRenderer } from './criterion-form-renderer';

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

const numberField: AchievementAttributeField = {
  key: 'credits',
  label: 'Số tín chỉ',
  required: true,
  type: 'number',
  validation: { integer: true, max: 999, min: 0 },
};

describe('CriterionFormRenderer constraint helper text', () => {
  let container: HTMLDivElement;
  let root: Root | null = null;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    if (root) {
      act(() => {
        root?.unmount();
      });
      root = null;
    }
    container.remove();
  });

  it('hides constraint helper text in student submission mode', () => {
    act(() => {
      root?.render(
        createElement(CriterionFormRenderer, {
          fields: [numberField],
          mode: 'submission',
        }),
      );
    });

    expect(container.textContent).not.toContain('Giới hạn: từ 0 đến 999, số nguyên');
  });

  it('keeps constraint helper text in preview mode', () => {
    act(() => {
      root?.render(
        createElement(CriterionFormRenderer, {
          fields: [numberField],
          mode: 'preview',
        }),
      );
    });

    expect(container.textContent).toContain('Giới hạn: từ 0 đến 999, số nguyên');
  });
});
