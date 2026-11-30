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
  currentReviewStatus?: string | null;
  initialComment?: string;
  onConfirmAccept?: (saveAndNext?: boolean) => void;
  onConfirmNotPass?: (requireResubmit: boolean, saveAndNext?: boolean) => void;
}) {
  const onConfirmAccept = options?.onConfirmAccept ?? vi.fn();
  const onConfirmNotPass = options?.onConfirmNotPass ?? vi.fn();
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);

  function Wrapper() {
    const [comment, setComment] = useState(options?.initialComment ?? '');
    return createElement(DecisionPanel, {
      comment,
      currentReviewStatus: options?.currentReviewStatus ?? 'PENDING',
      decisionBusy: null,
      hasNextCriterion: true,
      isDecisionDisabled: false,
      onCommentChange: setComment,
      onConfirmAccept,
      onConfirmNotPass,
    });
  }

  act(() => {
    root?.render(createElement(Wrapper));
  });

  return { onConfirmAccept, onConfirmNotPass };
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
      b.textContent?.includes('Lưu kết quả'),
    );
    act(() => {
      saveBtn?.click();
    });
    expect(onConfirmNotPass).toHaveBeenCalledWith(true, false);

    act(() => {
      checkbox?.click();
    });
    expect(document.body.textContent).toContain(
      'Sinh viên sẽ không thể nộp lại minh chứng cho tiêu chí này',
    );

    act(() => {
      saveBtn?.click();
    });
    expect(onConfirmNotPass).toHaveBeenCalledWith(false, false);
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
});
