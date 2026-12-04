// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ApplicationsStatusTabsBar } from '@/features/admission-cycles/components/applications-filter-card';
import { CycleApplicationRow } from '@/features/admission-cycles/components/cycle-applications/ui/cycle-application-row';

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

describe('ApplicationsStatusTabsBar and row status dots', () => {
  let container: HTMLDivElement;
  let root: Root | null = null;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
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

  it('renders the Tất cả tab first, shows counts, and dispatches ALL/PENDING/DECIDED changes', () => {
    const onAppListTabChange = vi.fn();
    root = createRoot(container);
    act(() => {
      root?.render(
        createElement(ApplicationsStatusTabsBar, {
          allCount: 3,
          appListTab: 'ALL',
          decidedCount: 1,
          onAppListTabChange,
          pendingCount: 2,
        }),
      );
    });

    const tabs = Array.from(container.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
    expect(tabs.map((tab) => tab.textContent?.trim())).toEqual([
      'Tất cả3',
      'Chưa duyệt2',
      'Đã duyệt1',
    ]);
    expect(tabs[0]?.getAttribute('aria-selected')).toBe('true');

    act(() => {
      tabs[2]?.click();
    });
    expect(onAppListTabChange).toHaveBeenCalledWith('DECIDED');
  });

  it('renders emerald dot for NEEDS_SUPPLEMENT and amber dot for PENDING in table rows', () => {
    root = createRoot(container);
    act(() => {
      root?.render(
        createElement(
          'table',
          null,
          createElement(
            'tbody',
            null,
            createElement(CycleApplicationRow, {
              app: {
                id: 'app-decided',
                status: 'NEEDS_SUPPLEMENT',
                studentCode: '22666191',
                studentName: 'Lê Nguyễn Duy Khang',
                submissionMethod: 'ONLINE',
                submittedAt: '2026-11-30T00:10:00.000Z',
                totalScore: 152,
              },
              canConfirmApp: () => false,
              canReviewCriterion: false,
              confirmActionLabel: 'Cho vào lớp',
              criterionDisplayFields: [],
              criterionSubmissionByAppId: new Map(),
              cycleId: 'cycle-1',
              hasUpdatePermission: true,
              isCriterionMode: false,
              loadingDocId: null,
              onConfirmOutcome: vi.fn(),
              onOpenLetter: vi.fn(),
              onOpenPaperDialog: vi.fn(),
              onOpenPlan: vi.fn(),
              onReceiptConfirm: vi.fn(),
              selectedCriterion: null,
              showStatusColumn: true,
            }),
            createElement(CycleApplicationRow, {
              app: {
                id: 'app-pending',
                status: 'PENDING',
                studentCode: '22666192',
                studentName: 'Nguyễn Văn An',
                submissionMethod: 'ONLINE',
                submittedAt: '2026-11-30T00:15:00.000Z',
                totalScore: 120,
              },
              canConfirmApp: () => false,
              canReviewCriterion: true,
              confirmActionLabel: 'Cho vào lớp',
              criterionDisplayFields: [],
              criterionSubmissionByAppId: new Map(),
              cycleId: 'cycle-1',
              hasUpdatePermission: true,
              isCriterionMode: false,
              loadingDocId: null,
              onConfirmOutcome: vi.fn(),
              onOpenLetter: vi.fn(),
              onOpenPaperDialog: vi.fn(),
              onOpenPlan: vi.fn(),
              onReceiptConfirm: vi.fn(),
              selectedCriterion: null,
              showStatusColumn: true,
            }),
          ),
        ),
      );
    });

    const supplementDot = container.querySelector('[aria-label="Đã duyệt (Cần bổ sung)"]');
    expect(supplementDot?.className).toContain('bg-emerald-500');

    const pendingDot = container.querySelector('[aria-label="Chờ duyệt"]');
    expect(pendingDot?.className).toContain('bg-amber-500');
  });
});
