import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type {
  ScoringDeleteBlockedState,
  VersionUsageDetailsResponse,
} from '@/features/scoring/types/scoring.types';

import { ScoringDeleteBlockedModal } from './scoring-delete-blocked-modal';

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

const queryState = vi.hoisted(() => ({
  data: undefined as VersionUsageDetailsResponse | undefined,
  error: null as Error | null,
  isPending: false,
  refetch: vi.fn(),
}));

vi.mock('@tanstack/react-query', () => ({
  useQuery: (options: { enabled?: boolean }) =>
    options.enabled === false
      ? { data: undefined, error: null, isPending: false, refetch: queryState.refetch }
      : {
          data: queryState.data,
          error: queryState.error,
          isPending: queryState.isPending,
          refetch: queryState.refetch,
        },
}));

vi.mock('@/features/scoring/hooks/scoring.queries', () => ({
  ruleSetUsageQueryOptions: (_id: string, enabled = true) => ({
    enabled,
    queryKey: ['rule-set-usage'],
  }),
  versionUsageQueryOptions: (_id: string, enabled = true) => ({
    enabled,
    queryKey: ['version-usage'],
  }),
}));

vi.mock('next/link', () => ({
  default: ({
    children,
    href,
    ...props
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock('@/components/ui/confirmation-modal', () => ({
  ConfirmationModal: ({
    children,
    confirmText,
    description,
    isOpen,
    onConfirm,
    title,
  }: {
    children?: ReactNode;
    confirmText?: string;
    description?: ReactNode;
    isOpen: boolean;
    onConfirm?: () => void | Promise<void>;
    title: ReactNode;
  }) =>
    isOpen ? (
      <div role="dialog">
        <h2>{title}</h2>
        <div>{description}</div>
        <div>{children}</div>
        <button type="button" data-testid="modal-confirm" onClick={() => void onConfirm?.()}>
          {confirmText}
        </button>
      </div>
    ) : null,
}));

describe('ScoringDeleteBlockedModal', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    queryState.data = undefined;
    queryState.error = null;
    queryState.isPending = false;
    queryState.refetch.mockReset();
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
  });

  it('renders grouped programs, cycle statuses, deleted/history badges, and external rule sets', async () => {
    const blocked: ScoringDeleteBlockedState = {
      scope: 'version',
      ruleSetId: 'rs-1',
      ruleSetName: 'Bộ tiêu chí Tuyển đầu vào K21',
      entryCohortCode: 'K21',
      versionId: 'v-1',
      versionNumber: 1,
      initialDetails: {
        ruleSetId: 'rs-1',
        versionId: 'v-1',
        usage: {
          evaluationCycleCount: 2,
          applicationCount: 5,
          externalRuleSourceReferenceCount: 1,
          isInUse: true,
        },
        references: [
          {
            cycleId: 'cycle-active',
            cycleName: 'Đợt tuyển đầu vào 1',
            cycleStatus: 'IN_PROGRESS',
            cycleType: 'ADMISSION',
            academicYear: '2026-2027',
            programId: 'prog-1',
            programName: 'Kỹ thuật phần mềm',
            entryCohortCode: 'K21',
            linkType: 'CURRENT',
            isDeleted: false,
            applicationCount: 5,
          },
          {
            cycleId: 'cycle-deleted',
            cycleName: 'Đợt bổ sung cũ',
            cycleStatus: 'ENDED',
            programId: 'prog-1',
            programName: 'Kỹ thuật phần mềm',
            entryCohortCode: 'K21',
            linkType: 'HISTORY',
            isDeleted: true,
            applicationCount: 0,
          },
        ],
        externalReferences: [
          {
            ruleSetId: 'rs-2',
            ruleSetName: 'Bộ tiêu chí Khóa K22',
            entryCohortCode: 'K22',
            versionId: 'v-2',
            versionNumber: 1,
            criterionId: 'crit-2',
            criterionCode: 'GPA',
            criterionName: 'Điểm trung bình tích lũy',
          },
        ],
        unlinkedApplicationCount: 0,
      },
    };

    await act(async () => {
      root.render(<ScoringDeleteBlockedModal blocked={blocked} onClose={vi.fn()} />);
    });

    const text = container.textContent ?? '';
    expect(text).toContain('Không thể xóa phiên bản v1');
    expect(text).toContain('Kỹ thuật phần mềm');
    expect(text).toContain('Đợt tuyển đầu vào 1');
    expect(text).toContain('Đang diễn ra');
    expect(text).toContain('Lịch sử thay thế');
    expect(text).toContain('Đã xóa (lưu lịch sử)');
    expect(text).toContain('Bộ tiêu chí Khóa K22');
    expect(text).toContain('Điểm trung bình tích lũy (GPA)');

    const links = [...container.querySelectorAll('a')].map((a) => a.getAttribute('href'));
    expect(links).toContain('/dashboard/admission-cycles/cycle-active');
    expect(links).not.toContain('/dashboard/admission-cycles/cycle-deleted');
    expect(links).toContain('/dashboard/scoring?ruleSetId=rs-2&versionId=v-2');
  });

  it('offers proceed-to-delete when fresh usage check reveals no remaining links', async () => {
    const onProceedDelete = vi.fn();
    queryState.data = {
      ruleSetId: 'rs-1',
      versionId: 'v-1',
      usage: {
        evaluationCycleCount: 0,
        applicationCount: 0,
        externalRuleSourceReferenceCount: 0,
        isInUse: false,
      },
      references: [],
      externalReferences: [],
      unlinkedApplicationCount: 0,
    };

    const blocked: ScoringDeleteBlockedState = {
      scope: 'version',
      ruleSetId: 'rs-1',
      ruleSetName: 'Bộ tiêu chí K21',
      versionId: 'v-1',
      versionNumber: 1,
    };

    await act(async () => {
      root.render(
        <ScoringDeleteBlockedModal
          blocked={blocked}
          onClose={vi.fn()}
          onProceedDelete={onProceedDelete}
        />,
      );
    });

    expect(container.textContent).toContain('Phiên bản v1 đã sẵn sàng để xóa');
    await act(async () => {
      container.querySelector<HTMLButtonElement>('[data-testid="modal-confirm"]')?.click();
    });
    expect(onProceedDelete).toHaveBeenCalledTimes(1);
  });
});
