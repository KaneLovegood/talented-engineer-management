// @vitest-environment jsdom
import { act, createElement, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { DecisionPanel } from './decision-panel';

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

function mountInteractivePanel(options?: {
  allCriteriaReviewed?: boolean;
  currentReviewStatus?: string | null;
  hasNextCriterion?: boolean;
  initialComment?: string;
  isLastPendingCriterion?: boolean;
  onAdvanceToNext?: () => void;
  onCompleteAllCriteria?: () => void;
  onConfirmAccept?: (saveAndNext?: boolean) => Promise<boolean> | void;
  onConfirmNotPass?: (requireResubmit: boolean, saveAndNext?: boolean) => Promise<boolean> | void;
  savedComment?: string;
}) {
  const onAdvanceToNext = options?.onAdvanceToNext ?? vi.fn();
  const onCompleteAllCriteria = options?.onCompleteAllCriteria ?? vi.fn();
  const onConfirmAccept = options?.onConfirmAccept ?? vi.fn();
  const onConfirmNotPass = options?.onConfirmNotPass ?? vi.fn();
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);

  function Wrapper() {
    const [comment, setComment] = useState(options?.initialComment ?? '');
    return createElement(DecisionPanel, {
      allCriteriaReviewed: options?.allCriteriaReviewed ?? false,
      comment,
      currentReviewStatus: options?.currentReviewStatus ?? 'PENDING',
      decisionBusy: null,
      hasNextCriterion: options?.hasNextCriterion ?? true,
      isDecisionDisabled: false,
      isLastPendingCriterion: options?.isLastPendingCriterion ?? false,
      onAdvanceToNext,
      onCommentChange: setComment,
      onCompleteAllCriteria,
      onConfirmAccept,
      onConfirmNotPass,
      savedComment: options?.savedComment,
    });
  }

  act(() => {
    root?.render(createElement(Wrapper));
  });

  return { onAdvanceToNext, onCompleteAllCriteria, onConfirmAccept, onConfirmNotPass };
}

describe('criterion decision panel', () => {
  it('shows only Đạt and Không đạt choices without Cần bổ sung or field comments', () => {
    mountInteractivePanel();

    expect(document.body.textContent).toContain('Đạt');
    expect(document.body.textContent).toContain('Không đạt');
    expect(document.body.textContent).not.toContain('Cần bổ sung');
    expect(document.body.textContent).not.toContain('Bình luận từng trường');
  });

  it('defaults Không đạt to requiring resubmission, warns when unchecked, and submits status accurately', () => {
    const { onConfirmNotPass } = mountInteractivePanel({ initialComment: 'Ảnh mờ' });

    const failBtn = Array.from(document.body.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Không đạt'),
    );
    act(() => {
      failBtn?.click();
    });

    const checkbox = document.body.querySelector<HTMLInputElement>('input[type="checkbox"]');
    expect(checkbox?.checked).toBe(true);
    expect(document.body.textContent).not.toContain('Sinh viên sẽ không thể nộp lại');

    const saveBtn = Array.from(document.body.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Lưu & Tiếp theo'),
    );
    act(() => {
      saveBtn?.click();
    });
    expect(onConfirmNotPass).toHaveBeenCalledWith(true, true);

    act(() => {
      checkbox?.click();
    });
    expect(document.body.textContent).toContain(
      'Sinh viên sẽ không thể nộp lại minh chứng cho tiêu chí này',
    );

    act(() => {
      saveBtn?.click();
    });
    expect(onConfirmNotPass).toHaveBeenCalledWith(false, true);
  });

  it('clears failure reason when switching from a failed criterion to Đạt', () => {
    mountInteractivePanel({
      currentReviewStatus: 'NEEDS_SUPPLEMENT',
      initialComment: 'Lý do cần bổ sung cũ',
    });

    const passBtn = Array.from(document.body.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Đạt'),
    );
    act(() => {
      passBtn?.click();
    });

    const passNoteInput = document.body.querySelector<HTMLInputElement>('#criterion-pass-note');
    expect(passNoteInput?.value).toBe('');
  });

  it('shows Lưu & Tiếp theo as the bottom action while criteria remain pending and saves with saveAndNext=true', () => {
    const { onConfirmAccept } = mountInteractivePanel({
      allCriteriaReviewed: false,
      hasNextCriterion: false,
    });

    const passBtn = Array.from(document.body.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Đạt'),
    );
    act(() => {
      passBtn?.click();
    });

    const nextBtn = Array.from(document.body.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Lưu & Tiếp theo'),
    );
    expect(nextBtn).toBeDefined();
    expect(nextBtn?.disabled).toBe(false);

    act(() => {
      nextBtn?.click();
    });
    expect(onConfirmAccept).toHaveBeenCalledWith(true);
  });

  it('advances directly without re-saving when criterion is already saved and unmodified', () => {
    const { onAdvanceToNext, onConfirmAccept } = mountInteractivePanel({
      allCriteriaReviewed: false,
      currentReviewStatus: 'APPROVED',
      hasNextCriterion: true,
      initialComment: 'Đủ minh chứng',
      savedComment: 'Đủ minh chứng',
    });

    const nextBtn = Array.from(document.body.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Lưu & Tiếp theo'),
    );
    expect(nextBtn?.disabled).toBe(false);

    act(() => {
      nextBtn?.click();
    });
    expect(onAdvanceToNext).toHaveBeenCalledTimes(1);
    expect(onConfirmAccept).not.toHaveBeenCalled();
  });

  it('switches bottom action to Xong when all criteria are reviewed and completes directly if unmodified', async () => {
    const { onCompleteAllCriteria, onConfirmAccept } = mountInteractivePanel({
      allCriteriaReviewed: true,
      currentReviewStatus: 'APPROVED',
      initialComment: 'Hợp lệ',
      savedComment: 'Hợp lệ',
    });

    const doneBtn = Array.from(document.body.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Xong',
    );
    expect(doneBtn).toBeDefined();
    expect(doneBtn?.disabled).toBe(false);

    await act(async () => {
      doneBtn?.click();
    });
    expect(onCompleteAllCriteria).toHaveBeenCalledTimes(1);
    expect(onConfirmAccept).not.toHaveBeenCalled();
  });

  it('saves modified decision before triggering completion when clicking Xong', async () => {
    const onConfirmNotPass = vi.fn().mockResolvedValue(true);
    const { onCompleteAllCriteria } = mountInteractivePanel({
      allCriteriaReviewed: true,
      currentReviewStatus: 'APPROVED',
      initialComment: '',
      onConfirmNotPass,
      savedComment: '',
    });

    const failBtn = Array.from(document.body.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Không đạt'),
    );
    act(() => {
      failBtn?.click();
    });

    const doneBtn = Array.from(document.body.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Xong',
    );
    expect(doneBtn?.disabled).toBe(true);

    const textarea = document.body.querySelector<HTMLTextAreaElement>('#criterion-fail-reason');
    act(() => {
      if (textarea) {
        const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set;
        setter?.call(textarea, 'Thiếu dấu mộc');
        textarea.dispatchEvent(new Event('input', { bubbles: true }));
      }
    });

    expect(doneBtn?.disabled).toBe(false);
    await act(async () => {
      doneBtn?.click();
    });
    expect(onConfirmNotPass).toHaveBeenCalledWith(true, false);
    expect(onCompleteAllCriteria).toHaveBeenCalledTimes(1);
  });

  it('shows Xong immediately on the last pending criterion and saves before completing', async () => {
    const onConfirmAccept = vi.fn().mockResolvedValue(true);
    const { onCompleteAllCriteria } = mountInteractivePanel({
      allCriteriaReviewed: false,
      currentReviewStatus: 'PENDING',
      hasNextCriterion: false,
      isLastPendingCriterion: true,
      onConfirmAccept,
    });

    const doneBtn = Array.from(document.body.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Xong',
    );
    expect(doneBtn).toBeDefined();
    expect(doneBtn?.disabled).toBe(true);

    const passBtn = Array.from(document.body.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Đạt'),
    );
    act(() => {
      passBtn?.click();
    });

    expect(doneBtn?.disabled).toBe(false);
    await act(async () => {
      doneBtn?.click();
    });
    expect(onConfirmAccept).toHaveBeenCalledWith(false);
    expect(onCompleteAllCriteria).toHaveBeenCalledTimes(1);
  });
});
