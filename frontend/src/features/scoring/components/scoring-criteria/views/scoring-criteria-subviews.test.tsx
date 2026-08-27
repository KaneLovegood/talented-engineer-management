import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type {
  RuleSetVersion,
  ScoringRuleSetListResponse,
} from '@/features/scoring/types/scoring.types';

import { ScoringCriteriaManagerList } from './scoring-criteria-subviews';

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

const mocks = vi.hoisted(() => ({
  archiveRuleSet: vi.fn(),
  archiveVersion: vi.fn(),
}));

const selectedVersion: RuleSetVersion = {
  id: 'version-selected',
  ruleSetId: 'rule-set-1',
  versionNumber: 2,
  status: 'DRAFT',
  createdAt: '2026-08-26T00:00:00.000Z',
  updatedAt: '2026-08-26T00:00:00.000Z',
  publishedAt: null,
  archivedAt: null,
};

const ruleSets: ScoringRuleSetListResponse = {
  items: [
    {
      id: 'rule-set-1',
      programId: 'K18',
      name: 'Bộ tiêu chí có nhiều phiên bản',
      description: '',
      isActive: true,
      isManageable: true,
      createdAt: '2026-08-26T00:00:00.000Z',
      updatedAt: '2026-08-26T00:00:00.000Z',
      latestVersion: selectedVersion,
    },
  ],
  pagination: {
    page: 1,
    limit: 6,
    total: 1,
    totalPages: 1,
    hasNextPage: false,
    hasPreviousPage: false,
  },
};

vi.mock('@tanstack/react-query', () => ({
  useMutation: (options: {
    mutationFn: (value: string) => Promise<unknown>;
    onSuccess?: (result: unknown, value: string) => void | Promise<void>;
  }) => ({
    isPending: false,
    mutate: (value: string) => {
      void options.mutationFn(value).then((result) => options.onSuccess?.(result, value));
    },
    mutateAsync: async (value: string) => {
      const result = await options.mutationFn(value);
      await options.onSuccess?.(result, value);
      return result;
    },
  }),
  useQuery: (options: { queryKey: string[] }) => ({
    data: options.queryKey[0] === 'rule-sets' ? ruleSets : [],
    error: null,
    isFetching: false,
    isPending: false,
  }),
  useQueryClient: () => ({
    invalidateQueries: vi.fn(),
    setQueriesData: vi.fn(),
  }),
}));

vi.mock('@/features/scoring/api/scoring.api', () => ({
  activateRuleSet: vi.fn(),
  archiveRuleSet: mocks.archiveRuleSet,
  archiveVersion: mocks.archiveVersion,
  cloneVersion: vi.fn(),
  deactivateRuleSet: vi.fn(),
  deleteRuleSet: vi.fn(),
  publishVersion: vi.fn(),
  scoringErrorMessage: vi.fn(() => 'Không thể tải dữ liệu.'),
}));

vi.mock('@/features/scoring/hooks/scoring.queries', () => ({
  ruleSetsQueryOptions: () => ({ queryKey: ['rule-sets'] }),
  scoringQueryKeys: {
    ruleSetsRoot: () => ['rule-sets'],
    versions: (ruleSetId: string) => ['rule-sets', ruleSetId, 'versions'],
  },
  systemTemplatesManagementQueryOptions: () => ({ queryKey: ['system-templates-management'] }),
  systemTemplatesQueryOptions: () => ({ queryKey: ['system-templates'] }),
}));

vi.mock('@/features/programs/hooks/programs.queries', () => ({
  criteriaProfilesQueryOptions: () => ({ queryKey: ['criteria-profiles'] }),
}));

vi.mock('@/features/auth/hooks/use-rbac', () => ({
  useRbac: () => ({ canApprove: () => false, canUpdate: () => false }),
}));

vi.mock('@/hooks/use-debounce', () => ({ useDebounce: (value: string) => value }));

vi.mock('@/lib/notification', () => ({
  notification: { success: vi.fn() },
  notifyApiError: vi.fn(),
}));

vi.mock('@/components/ui/confirmation-modal', () => ({
  ConfirmationModal: ({
    confirmText,
    isOpen,
    onConfirm,
    title,
  }: {
    confirmText?: string;
    isOpen: boolean;
    onConfirm?: () => void | Promise<void>;
    title: ReactNode;
  }) =>
    isOpen ? (
      <div role="dialog">
        <span>{title}</span>
        <button data-testid="confirm-archive" onClick={() => void onConfirm?.()}>
          {confirmText}
        </button>
      </div>
    ) : null,
}));

vi.mock('@/components/ui/dropdown-menu', () => ({
  DropdownMenu: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  DropdownMenuContent: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  DropdownMenuItem: ({
    children,
    destructive: _destructive,
    ...props
  }: React.ButtonHTMLAttributes<HTMLButtonElement> & { destructive?: boolean }) => (
    <button type="button" {...props}>
      {children}
    </button>
  ),
  DropdownMenuLabel: ({ children }: { children: ReactNode }) => <span>{children}</span>,
  DropdownMenuSeparator: () => <hr />,
  DropdownMenuTrigger: ({ children, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) => (
    <button type="button" {...props}>
      {children}
    </button>
  ),
}));

vi.mock('../dialogs/assign-coordinators-dialog', () => ({
  AssignCoordinatorsDialog: () => null,
}));

vi.mock('../dialogs/system-template-detail-dialog', () => ({
  SystemTemplateCriteriaDetail: () => null,
}));

vi.mock('../setup/rule-set-setup', () => ({
  RuleSetSetup: () => null,
}));

vi.mock('./assign-coordinators-dialog', () => ({ AssignCoordinatorsDialog: () => null }));
vi.mock('./rule-set-setup', () => ({ RuleSetSetup: () => null }));
vi.mock('./system-template-detail-dialog', () => ({ SystemTemplateCriteriaDetail: () => null }));
vi.mock('@/features/programs/components/criteria-profile-detail-dialog', () => ({
  CriteriaProfileDetailDialog: () => null,
}));

describe('ScoringCriteriaManagerList archive action', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    mocks.archiveVersion.mockResolvedValue({ ...selectedVersion, status: 'ARCHIVED' });
    mocks.archiveRuleSet.mockResolvedValue(ruleSets.items[0]);
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    vi.clearAllMocks();
  });

  it('archives the selected draft version instead of its parent rule set', async () => {
    await act(async () => {
      root.render(
        <ScoringCriteriaManagerList
          canCreate={false}
          canDeactivate
          canDelete={false}
          canManage={false}
          onCreate={vi.fn()}
          onManage={vi.fn()}
          onReuse={vi.fn()}
          canManageSystemTemplates={false}
          onCreateSystemTemplate={vi.fn()}
          onManageSystemTemplate={vi.fn()}
        />,
      );
    });

    const archiveAction = [...container.querySelectorAll('button')].find((button) =>
      button.textContent?.includes('Lưu trữ phiên bản'),
    );
    expect(archiveAction).toBeDefined();
    await act(async () => archiveAction?.click());

    const confirm = container.querySelector<HTMLButtonElement>('[data-testid="confirm-archive"]');
    expect(confirm).not.toBeNull();
    await act(async () => confirm?.click());

    expect(mocks.archiveVersion).toHaveBeenCalledWith('version-selected');
    expect(mocks.archiveRuleSet).not.toHaveBeenCalled();
  });
});
