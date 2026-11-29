// @vitest-environment jsdom
import { act, createElement, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { AdmissionCycleDetailVM } from '@/features/admission-cycles/components/admission-cycle-detail/hooks/use-admission-cycle-detail';
import type { AdmissionCycle } from '@/features/admission-cycles/types/admission-cycle.types';

import { CycleDetailHero } from './cycle-detail-hero';
import { CycleStatusSelector } from './cycle-status-selector';

vi.mock('@/components/ui/tooltip', () => ({
  SimpleTooltip: ({ children }: { children: ReactNode }) => children,
}));

vi.mock('@/components/ui/dropdown-menu', () => ({
  DropdownMenu: ({ children }: { children: ReactNode }) => createElement('div', null, children),
  DropdownMenuTrigger: ({
    children,
    ...props
  }: { children: ReactNode } & Record<string, unknown>) => createElement('button', props, children),
  DropdownMenuContent: ({ children }: { children: ReactNode }) =>
    createElement('div', { 'data-testid': 'cycle-status-menu' }, children),
  DropdownMenuLabel: ({ children }: { children: ReactNode }) =>
    createElement('div', null, children),
  DropdownMenuSeparator: () => createElement('hr'),
  DropdownMenuItem: ({
    children,
    disabled,
    onClick,
  }: {
    children: ReactNode;
    disabled?: boolean;
    onClick?: (event: MouseEvent) => void;
  }) =>
    createElement(
      'button',
      {
        type: 'button',
        disabled: Boolean(disabled),
        onClick: (event: MouseEvent) => {
          if (!disabled) {
            onClick?.(event);
          }
        },
      },
      children,
    ),
}));

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

function createBaseCycle(overrides: Partial<AdmissionCycle> = {}): AdmissionCycle {
  return {
    id: 'cycle-1',
    name: 'Đợt xét tuyển K21',
    type: 'ADMISSION',
    roundNumber: 1,
    academicYear: '2026-2027',
    programId: 'prog-1',
    scoringRuleSetVersionId: 'ver-1',
    scoringRuleSetName: 'Bộ SE K21',
    scoringRuleSetVersionNumber: 1,
    quota: 30,
    minimumRequiredScore: null,
    status: 'IN_PROGRESS',
    intakePaused: true,
    pausedForRuleSetEditVersionId: 'ver-1',
    allowPaperSubmission: true,
    applicationStartAt: '2026-09-01T00:00:00.000Z',
    applicationEndAt: '2026-10-01T00:00:00.000Z',
    reviewStartAt: '2026-10-02T00:00:00.000Z',
    reviewEndAt: '2026-10-15T00:00:00.000Z',
    closedAt: null,
    description: null,
    ...overrides,
  };
}

function createMockVm(
  cycle: AdmissionCycle,
  overrides: Partial<AdmissionCycleDetailVM> = {},
): AdmissionCycleDetailVM {
  return {
    canManageCycle: true,
    cycle,
    editMutation: { isPending: false } as AdmissionCycleDetailVM['editMutation'],
    hasUpdatePermission: true,
    intakePausedMutation: {
      isPending: false,
      mutate: vi.fn(),
    } as unknown as AdmissionCycleDetailVM['intakePausedMutation'],
    setIsEndModalOpen: vi.fn(),
    setStatusTarget: vi.fn(),
    statusMutation: { isPending: false } as AdmissionCycleDetailVM['statusMutation'],
    ...overrides,
  } as AdmissionCycleDetailVM;
}

describe('Cycle pause lock during active rule-set edit', () => {
  let container: HTMLDivElement;
  let root: Root | null = null;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    if (root) {
      await act(async () => {
        root?.unmount();
      });
    }
    container.remove();
  });

  it('renders amber pause banner in CycleDetailHero when pausedForRuleSetEditVersionId is set', async () => {
    const vm = createMockVm(createBaseCycle({ pausedForRuleSetEditVersionId: 'ver-1' }));

    await act(async () => {
      root?.render(createElement(CycleDetailHero, { vm }));
    });

    expect(container.textContent).toContain('Bộ tiêu chí');
    expect(container.textContent).toContain('đang được chỉnh sửa');
    const ruleSetLink = container.querySelector('a[href*="ver-1"]');
    expect(ruleSetLink).not.toBeNull();
  });

  it('disables resume and start transitions in CycleStatusSelector while locked for rule-set edit', async () => {
    const mutatePause = vi.fn();
    const inProgressVm = createMockVm(
      createBaseCycle({
        status: 'IN_PROGRESS',
        intakePaused: true,
        pausedForRuleSetEditVersionId: 'ver-1',
      }),
      {
        intakePausedMutation: {
          isPending: false,
          mutate: mutatePause,
        } as unknown as AdmissionCycleDetailVM['intakePausedMutation'],
      },
    );

    await act(async () => {
      root?.render(createElement(CycleStatusSelector, { vm: inProgressVm }));
    });

    const resumeBtn = [...container.querySelectorAll('button')].find((button) =>
      button.textContent?.includes('Đang diễn ra'),
    );
    expect(resumeBtn).toBeDefined();
    expect(resumeBtn?.disabled).toBe(true);
    await act(async () => resumeBtn?.click());
    expect(mutatePause).not.toHaveBeenCalled();

    const setStatusTarget = vi.fn();
    const draftVm = createMockVm(
      createBaseCycle({
        status: 'DRAFT',
        intakePaused: false,
        pausedForRuleSetEditVersionId: 'ver-1',
      }),
      { setStatusTarget },
    );

    await act(async () => {
      root?.render(createElement(CycleStatusSelector, { vm: draftVm }));
    });

    const startBtn = [...container.querySelectorAll('button')].find((button) =>
      button.textContent?.includes('Bắt đầu'),
    );
    expect(startBtn).toBeDefined();
    expect(startBtn?.disabled).toBe(true);
    await act(async () => startBtn?.click());
    expect(setStatusTarget).not.toHaveBeenCalled();
  });
});
