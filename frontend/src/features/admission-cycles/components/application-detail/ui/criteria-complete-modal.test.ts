// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { findNextPendingCriterionCode } from '@/features/admission-cycles/components/application-detail/lib/detail-helpers';
import { CriteriaCompleteModal } from '@/features/admission-cycles/components/application-detail/ui/criteria-complete-modal';

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

let container: HTMLElement | null = null;
let root: Root | null = null;

afterEach(() => {
  vi.useRealTimers();
  if (root) {
    act(() => {
      root?.unmount();
    });
    root = null;
  }
  container?.remove();
  container = null;
  document.body.innerHTML = '';
});

function mountModal(props: {
  autoCloseMs?: number;
  isOpen: boolean;
  onReturnToOverview: () => void;
  totalCriteriaCount: number;
}) {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root?.render(createElement(CriteriaCompleteModal, props));
  });
}

describe('CriteriaCompleteModal', () => {
  it('renders completion summary and auto-returns to overview after autoCloseMs', () => {
    vi.useFakeTimers();
    const onReturnToOverview = vi.fn();
    mountModal({
      autoCloseMs: 2000,
      isOpen: true,
      onReturnToOverview,
      totalCriteriaCount: 4,
    });

    expect(document.body.textContent).toContain('Đã chấm xong các tiêu chí');
    expect(document.body.textContent).toContain('4/4');
    expect(document.body.textContent).toContain('Duyệt xong');
    expect(onReturnToOverview).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(1999);
    });
    expect(onReturnToOverview).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(onReturnToOverview).toHaveBeenCalledTimes(1);
  });

  it('returns immediately on button click and does not fire again when timer elapses', () => {
    vi.useFakeTimers();
    const onReturnToOverview = vi.fn();
    mountModal({
      autoCloseMs: 2000,
      isOpen: true,
      onReturnToOverview,
      totalCriteriaCount: 3,
    });

    const returnBtn = Array.from(document.body.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Quay về hồ sơ'),
    );
    expect(returnBtn).toBeDefined();

    act(() => {
      returnBtn?.click();
    });
    expect(onReturnToOverview).toHaveBeenCalledTimes(1);

    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(onReturnToOverview).toHaveBeenCalledTimes(1);
  });
});

describe('findNextPendingCriterionCode', () => {
  it('skips reviewed criteria and wraps around to earlier pending criteria', () => {
    const items = [
      { criterion: { code: 'C1' }, hasSubmission: true, reviewStatus: 'PENDING' },
      { criterion: { code: 'C2' }, hasSubmission: true, reviewStatus: 'APPROVED' },
      { criterion: { code: 'C3' }, hasSubmission: true, reviewStatus: 'PENDING' },
    ];

    expect(findNextPendingCriterionCode(items, 'C1')).toBe('C3');
    expect(findNextPendingCriterionCode(items, 'C3')).toBe('C1');
    expect(findNextPendingCriterionCode(items, 'C2')).toBe('C3');
  });

  it('returns null when no other pending criteria remain', () => {
    const onlyCurrentPending = [
      { criterion: { code: 'C1' }, hasSubmission: true, reviewStatus: 'APPROVED' },
      { criterion: { code: 'C2' }, hasSubmission: true, reviewStatus: 'PENDING' },
    ];
    expect(findNextPendingCriterionCode(onlyCurrentPending, 'C2')).toBeNull();

    const allDone = [
      { criterion: { code: 'C1' }, hasSubmission: true, reviewStatus: 'APPROVED' },
      { criterion: { code: 'C2' }, hasSubmission: true, reviewStatus: 'REJECTED' },
    ];
    expect(findNextPendingCriterionCode(allDone, 'C1')).toBeNull();
  });
});
