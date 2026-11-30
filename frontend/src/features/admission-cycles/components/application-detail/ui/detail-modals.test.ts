// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';

import { DetailModals } from '@/features/admission-cycles/components/application-detail/ui/detail-modals';

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

let container: HTMLElement | null = null;
let root: Root | null = null;

afterEach(() => {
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

function renderFinishModal(
  reviewDecision: string,
  reason = 'Minh chứng chưa đầy đủ',
  sendEmail = true,
): string {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);

  act(() => {
    root?.render(
      createElement(DetailModals, {
        cycle: null,
        detail: {},
        finishPending: false,
        fullName: 'Nguyễn Văn A',
        letterAchievements: [],
        onCloseFinish: () => {},
        onCloseLetter: () => {},
        onClosePlan: () => {},
        onClosePreview: () => {},
        onConfirmFinish: () => {},
        onSendEmailChange: () => {},
        previewFile: null,
        rejectedMandatoryList: [{ code: 'GPA', name: 'Điểm học tập' }],
        rejectedOptionalList: [],
        reviewDecision,
        reviewOutcomeReason: reason,
        selections: {},
        sendEmail,
        showFinishModal: true,
        showLetter: false,
        showPlan: false,
        supplementList: [{ code: 'GPA', name: 'Điểm học tập' }],
        validTotalScore: 140,
      }),
    );
  });

  return document.body.innerHTML;
}

describe('finish review confirmation', () => {
  it('confirms APPROVED with optional email checkbox without requiring failure reason', () => {
    renderFinishModal('APPROVED', '', true);

    expect(document.body.textContent).toContain('Gửi kèm email thông báo cho sinh viên');
    const checkbox = document.body.querySelector<HTMLInputElement>('input[type="checkbox"]');
    expect(checkbox?.checked).toBe(true);
    expect(document.body.querySelector('textarea')).toBeNull();
    const confirmBtn = Array.from(document.body.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Duyệt xong'),
    );
    expect(confirmBtn?.disabled).toBe(false);

    act(() => {
      root?.unmount();
      root = null;
    });
    document.body.innerHTML = '';

    renderFinishModal('APPROVED', '', false);
    const uncheckedBox = document.body.querySelector<HTMLInputElement>('input[type="checkbox"]');
    expect(uncheckedBox?.checked).toBe(false);
  });

  it.each(['NEEDS_SUPPLEMENT', 'REJECTED'])(
    'confirms %s using criterion reasons without asking for another reason',
    (decision) => {
      const html = renderFinishModal(decision);

      expect(html).toContain('Điểm học tập');
      expect(html).toContain('Gửi kèm email thông báo cho sinh viên');
      expect(document.body.querySelector('textarea')).toBeNull();
      const disabledButtons = Array.from(document.body.querySelectorAll('button')).filter(
        (b) => b.disabled,
      );
      expect(disabledButtons).toHaveLength(0);
    },
  );

  it('blocks confirmation when no criterion reason is available for fail decisions', () => {
    renderFinishModal('NEEDS_SUPPLEMENT', '');
    const disabledButtons = Array.from(document.body.querySelectorAll('button')).filter(
      (b) => b.disabled,
    );
    expect(disabledButtons.length).toBeGreaterThan(0);
  });
});
