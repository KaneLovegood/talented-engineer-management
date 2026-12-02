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
  earlyRejectPendingCount?: number,
): string {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);

  act(() => {
    root?.render(
      createElement(DetailModals, {
        cycle: null,
        detail: {},
        earlyRejectPendingCount,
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
        rejectedMandatoryList:
          reviewDecision === 'REJECTED' ? [{ code: 'GPA', name: 'Điểm học tập' }] : [],
        rejectedOptionalList:
          reviewDecision === 'NEEDS_SUPPLEMENT'
            ? [{ code: 'EXTRA', name: 'Hoạt động ngoại khóa' }]
            : [],
        reviewDecision,
        reviewOutcomeReason: reason,
        reviewedCriteriaCount: 4,
        selections: {},
        sendEmail,
        showFinishModal: true,
        showLetter: false,
        showPlan: false,
        supplementList:
          reviewDecision === 'NEEDS_SUPPLEMENT'
            ? [{ code: 'GPA', name: 'Điểm học tập', comment: reason }]
            : [],
        validTotalScore: 140,
      }),
    );
  });

  return document.body.innerHTML;
}

describe('finish review confirmation', () => {
  it('confirms APPROVED with optional email checkbox without requiring failure reason', () => {
    renderFinishModal('APPROVED', '', true);

    expect(document.body.textContent).toContain('Gửi thêm qua email');
    const checkbox = document.body.querySelector<HTMLInputElement>('input[type="checkbox"]');
    expect(checkbox?.checked).toBe(true);
    expect(document.body.querySelector('textarea')).toBeNull();
    const confirmBtn = Array.from(document.body.querySelectorAll('button')).find(
      (b) => b.textContent === 'Gửi kết quả',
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
      expect(html).toContain('Gửi thêm qua email');
      expect(document.body.querySelector('textarea')).toBeNull();
      const disabledButtons = Array.from(document.body.querySelectorAll('button')).filter(
        (b) => b.disabled,
      );
      expect(disabledButtons).toHaveLength(0);
    },
  );

  it('shows the full review summary when the outcome needs supplements', () => {
    renderFinishModal('NEEDS_SUPPLEMENT', 'Bổ sung bảng điểm học kỳ 2.');

    const dialog = document.body.querySelector('[role="dialog"]');
    expect(dialog?.querySelector('h2')?.textContent).toBe('Duyệt xong hồ sơ');
    const summary = dialog?.querySelector('[aria-label="Tổng quan kết quả duyệt"]');
    expect(summary?.querySelector('dd')?.textContent).toBe('Cần bổ sung');
    expect(summary?.textContent).toContain('140 điểm');
    const counts = summary?.querySelectorAll('[aria-label="Tiêu chí đã chấm"] dd') ?? [];
    expect(Array.from(counts, (count) => count.textContent)).toEqual(['2', '1', '1']);
    expect(dialog?.querySelector('li')?.textContent).toContain('Bổ sung bảng điểm học kỳ 2.');
    const buttonLabels = Array.from(
      dialog?.querySelectorAll('button') ?? [],
      (button) => button.textContent,
    );
    expect(buttonLabels).toContain('Gửi kết quả');
  });

  it('blocks confirmation when no criterion reason is available for fail decisions', () => {
    renderFinishModal('NEEDS_SUPPLEMENT', '');
    const disabledButtons = Array.from(document.body.querySelectorAll('button')).filter(
      (b) => b.disabled,
    );
    expect(disabledButtons.length).toBeGreaterThan(0);
  });

  it('shows the reason and pending count when rejecting early', () => {
    renderFinishModal('REJECTED', 'Không đáp ứng chuẩn bắt buộc', true, 4);

    expect(document.body.textContent).toContain('Xác nhận chốt không đạt');
    expect(document.body.textContent).toContain('Còn 4 tiêu chí chưa chấm.');
    expect(document.body.textContent).toContain('Không đáp ứng chuẩn bắt buộc');
    expect(document.body.textContent).not.toContain('Điểm đã duyệt');
    const confirmButton = Array.from(document.body.querySelectorAll('button')).find(
      (button) => button.textContent === 'Chốt không đạt',
    );
    expect(confirmButton?.disabled).toBe(false);
  });
});
