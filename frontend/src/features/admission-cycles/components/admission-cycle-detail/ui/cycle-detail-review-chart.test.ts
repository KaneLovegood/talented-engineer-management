// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { CycleDetailReviewChart } from './cycle-detail-review-chart';

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

describe('CycleDetailReviewChart', () => {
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

  it('renders centered callout donut with leader lines, uses "duyệt" wording, and forwards slice click to target tab', () => {
    const onOpenApplications = vi.fn();
    act(() => {
      root?.render(
        createElement(CycleDetailReviewChart, {
          allowPaperSubmission: true,
          isLoading: false,
          isRosterCycle: false,
          onOpenApplications,
          quota: 20,
          stats: {
            byCycle: [{ count: 20, cycleId: 'cycle-1' }],
            byStatus: {
              APPROVED: 9,
              CLASS_ASSIGNED: 2,
              NEEDS_SUPPLEMENT: 2,
              PENDING: 5,
              REJECTED: 2,
            },
            bySubmissionMethod: { ONLINE: 16, PAPER: 4 },
            total: 20,
            unsubmittedCount: 0,
          },
        }),
      );
    });

    expect(container.textContent).toContain('Tiến độ duyệt hồ sơ');
    expect(container.textContent).toContain('65%');
    expect(container.textContent).toContain('Đạt chỉ tiêu: 11 / 20');
    expect(container.textContent).toContain('Trực tuyến 16');
    expect(container.textContent).toContain('Bản giấy 4');
    expect(container.textContent?.toLowerCase()).not.toContain('thẩm định');
    expect(container.querySelectorAll('polyline').length).toBe(5);

    const approvedSlice = container.querySelector<SVGGElement>(
      'g[role="button"][aria-label*="Đã duyệt đạt"]',
    );
    const pendingSlice = container.querySelector<SVGGElement>(
      'g[role="button"][aria-label*="Chờ duyệt"]',
    );
    expect(approvedSlice).not.toBeNull();
    expect(pendingSlice).not.toBeNull();

    act(() => {
      approvedSlice?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(onOpenApplications).toHaveBeenCalledWith('DECIDED');

    act(() => {
      pendingSlice?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(onOpenApplications).toHaveBeenCalledWith('PENDING');
  });

  it('renders honest empty state when there are no applications yet', () => {
    act(() => {
      root?.render(
        createElement(CycleDetailReviewChart, {
          allowPaperSubmission: false,
          isLoading: false,
          isRosterCycle: false,
          onOpenApplications: vi.fn(),
          quota: 20,
          stats: { byCycle: [], byStatus: {}, total: 0 },
        }),
      );
    });

    expect(container.textContent).toContain('Chưa có hồ sơ trong đợt này');
    expect(container.querySelectorAll('polyline').length).toBe(0);
  });
});
