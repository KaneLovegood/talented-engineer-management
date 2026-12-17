// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, createElement, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';

import type { StudentAchievement } from '@/features/achievements/types/achievement.types';

import { AchievementSelector } from './achievement-selector';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

const evidence: StudentAchievement = {
  achievementType: {
    attributesSchema: [],
    code: 'ENG',
    description: '',
    id: 'english-type',
    name: 'Chứng chỉ tiếng Anh',
  },
  attributes: {},
  createdAt: '',
  evidence: [],
  id: 'certificate',
  issuedDate: '2026-01-01',
  issuer: 'Trung tâm ngoại ngữ',
  level: null,
  locked: false,
  numericValue: null,
  reviewerComment: null,
  sourceFlow: 'MANUAL',
  status: 'PENDING',
  textValue: null,
  title: 'Chứng chỉ tiếng Anh',
  updatedAt: '',
};

let root: Root | undefined;
let host: HTMLDivElement | undefined;
let client: QueryClient | undefined;

function mountSelector(
  isMandatory: boolean,
  { disabled = false, submittedIds = [] }: { disabled?: boolean; submittedIds?: string[] } = {},
) {
  const onChange = vi.fn();
  function Fixture() {
    const [selectedIds, setSelectedIds] = useState([evidence.id]);
    return createElement(AchievementSelector, {
      achievements: [evidence],
      criterion: {
        achievementTypeId: 'english-type',
        code: 'ENG',
        condition: '',
        evidence: '',
        isMandatory,
        name: 'Chứng chỉ tiếng Anh',
        pointsDescription: '',
        requiresStudentSelection: true,
      },
      cycleId: 'cycle',
      disabled,
      selectedIds,
      submittedIds,
      supplement: { comments: ['Cần bổ sung chứng chỉ'], evidenceCount: 1, returnedIds: [] },
      onChange: (ids) => {
        onChange(ids);
        setSelectedIds(ids);
      },
    });
  }
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client = queryClient;
  act(() => {
    root?.render(
      createElement(QueryClientProvider, { client: queryClient }, createElement(Fixture)),
    );
  });
  return onChange;
}

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  client?.clear();
});

function clickCheck() {
  const check = host!.querySelector<HTMLElement>('[role="checkbox"][aria-checked="true"]');
  expect(check).not.toBeNull();
  act(() => check!.click());
}

function clickDialogButton(label: string) {
  const button = [...document.querySelectorAll<HTMLButtonElement>('[role="dialog"] button')].find(
    (candidate) => candidate.textContent === label,
  );
  expect(button).toBeDefined();
  act(() => button!.click());
}

it('keeps the optional criterion selected until its omission is confirmed', () => {
  const onChange = mountSelector(false);
  expect(host?.textContent).not.toContain('Không nộp tiêu chí này');
  clickCheck();
  expect(document.querySelector('[role="dialog"]')?.textContent).toContain('Chứng chỉ tiếng Anh');
  expect(onChange).not.toHaveBeenCalled();

  clickDialogButton('Giữ lại');
  expect(onChange).not.toHaveBeenCalled();
  clickCheck();
  clickDialogButton('Bỏ tiêu chí');

  expect(onChange).toHaveBeenCalledExactlyOnceWith([]);
  expect(host?.querySelector('[role="checkbox"]')?.getAttribute('aria-checked')).toBe('false');
});

it('warns instead of omitting when clicking check on a mandatory submitted criterion', () => {
  const onChange = mountSelector(true);
  clickCheck();
  const dialogText = document.querySelector('[role="dialog"]')?.textContent ?? '';
  expect(dialogText).toContain('Không thể bỏ nộp tiêu chí bắt buộc');
  expect(dialogText).toContain('Nộp minh chứng mới');
  expect(onChange).not.toHaveBeenCalled();

  clickDialogButton('Đóng');
  expect(document.querySelector('[role="dialog"]')).toBeNull();
  expect(host?.querySelector('[role="checkbox"]')?.getAttribute('aria-checked')).toBe('true');
});

it.each([
  { disabled: false, submittedIds: [evidence.id], label: 'Đã nộp' },
  { disabled: true, submittedIds: [evidence.id], label: 'Đã nộp' },
  { disabled: false, submittedIds: ['previous-certificate'], label: 'Sẽ nộp' },
  { disabled: true, submittedIds: [], label: 'Sẽ nộp' },
])('shows "$label" from submission data with disabled=$disabled', ({ label, ...options }) => {
  mountSelector(false, options);
  expect(host?.textContent).toContain(`${label} (1)`);
  expect(host?.textContent).not.toContain(label === 'Đã nộp' ? 'Sẽ nộp' : 'Đã nộp');
});

it('shows only the currently selected achievement card when multiple declarations match the criterion', () => {
  const first: StudentAchievement = {
    ...evidence,
    id: 'first-decl',
    title: 'Bản khai cũ',
    declarationCycleId: 'cycle',
    declarationCriterionCode: 'ENG',
  };
  const second: StudentAchievement = {
    ...evidence,
    id: 'second-decl',
    title: 'Bản khai đang dùng',
    declarationCycleId: 'cycle',
    declarationCriterionCode: 'ENG',
  };
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client = queryClient;
  act(() => {
    root?.render(
      createElement(
        QueryClientProvider,
        { client: queryClient },
        createElement(AchievementSelector, {
          achievements: [first, second],
          criterion: {
            achievementTypeId: 'english-type',
            code: 'ENG',
            condition: '',
            evidence: '',
            isMandatory: true,
            name: 'Chứng chỉ tiếng Anh',
            pointsDescription: '',
            requiresStudentSelection: true,
          },
          cycleId: 'cycle',
          disabled: false,
          selectedIds: [second.id],
          onChange: vi.fn(),
        }),
      ),
    );
  });

  const cards = host.querySelectorAll('[role="checkbox"]');
  expect(cards).toHaveLength(1);
  expect(host.textContent).toContain('Bản khai đang dùng');
  expect(host.textContent).not.toContain('Bản khai cũ');
});
