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
  activateRuleSet: vi.fn(),
  activateVersion: vi.fn(),
  archiveRuleSet: vi.fn(),
  archiveVersion: vi.fn(),
  deactivateRuleSet: vi.fn(),
  deactivateVersion: vi.fn(),
  deleteRuleSet: vi.fn(),
  deleteVersion: vi.fn(),
}));

const selectedVersion: RuleSetVersion = {
  id: 'version-selected',
  ruleSetId: 'rule-set-1',
  versionNumber: 2,
  status: 'DRAFT',
  isActive: true,
  createdAt: '2026-08-26T00:00:00.000Z',
  updatedAt: '2026-08-26T00:00:00.000Z',
  publishedAt: null,
  archivedAt: null,
};

const ruleSets: ScoringRuleSetListResponse = {
  items: [
    {
      id: 'rule-set-1',
      entryCohortCode: 'K18',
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
    setQueryData: vi.fn(),
    setQueriesData: vi.fn(),
  }),
}));

vi.mock('@/features/scoring/api/scoring.api', () => ({
  activateRuleSet: mocks.activateRuleSet,
  activateVersion: mocks.activateVersion,
  archiveRuleSet: mocks.archiveRuleSet,
  archiveVersion: mocks.archiveVersion,
  cloneVersion: vi.fn(),
  deactivateRuleSet: mocks.deactivateRuleSet,
  deactivateVersion: mocks.deactivateVersion,
  deleteRuleSet: mocks.deleteRuleSet,
  deleteVersion: mocks.deleteVersion,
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

vi.mock('../setup/rule-set-setup', () => ({
  RuleSetSetup: () => null,
}));

vi.mock('./rule-set-setup', () => ({ RuleSetSetup: () => null }));

describe('ScoringCriteriaManagerList archive action', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    mocks.archiveVersion.mockResolvedValue({ ...selectedVersion, status: 'ARCHIVED' });
    mocks.archiveRuleSet.mockResolvedValue(ruleSets.items[0]);
    mocks.activateRuleSet.mockResolvedValue(ruleSets.items[0]);
    mocks.activateVersion.mockResolvedValue(selectedVersion);
    mocks.deactivateRuleSet.mockResolvedValue(ruleSets.items[0]);
    mocks.deactivateVersion.mockResolvedValue({ ...selectedVersion, isActive: false });
    mocks.deleteVersion.mockResolvedValue(null);
    ruleSets.items[0].isActive = true;
    ruleSets.items[0].latestVersion = selectedVersion;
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

  it('deletes the selected draft version instead of its parent rule set', async () => {
    await act(async () => {
      root.render(
        <ScoringCriteriaManagerList
          canCreate={false}
          canDeactivate
          canDelete
          canManage={false}
          onCreate={vi.fn()}
          onManage={vi.fn()}
          canManageSystemTemplates={false}
          onCreateSystemTemplate={vi.fn()}
          onManageSystemTemplate={vi.fn()}
        />,
      );
    });

    const deleteAction = [...container.querySelectorAll('button')].find((button) =>
      button.getAttribute('aria-label')?.includes('Xóa vĩnh viễn phiên bản'),
    );
    expect(deleteAction).toBeDefined();
    await act(async () => deleteAction?.click());

    const confirm = container.querySelector<HTMLButtonElement>('[data-testid="confirm-archive"]');
    expect(confirm).not.toBeNull();
    await act(async () => confirm?.click());

    expect(mocks.deleteVersion).toHaveBeenCalledWith('version-selected');
    expect(mocks.deleteRuleSet).not.toHaveBeenCalled();
  });

  it('deactivates the selected published version without deactivating its rule set', async () => {
    ruleSets.items[0].isActive = false;
    ruleSets.items[0].latestVersion = { ...selectedVersion, status: 'PUBLISHED' };
    await act(async () => {
      root.render(
        <ScoringCriteriaManagerList
          canCreate={false}
          canDeactivate
          canDelete={false}
          canManage={false}
          onCreate={vi.fn()}
          onManage={vi.fn()}
          canManageSystemTemplates={false}
          onCreateSystemTemplate={vi.fn()}
          onManageSystemTemplate={vi.fn()}
        />,
      );
    });

    const deactivateAction = [...container.querySelectorAll('button')].find((button) =>
      button.textContent?.includes('Dừng hoạt động phiên bản'),
    );
    expect(deactivateAction).toBeDefined();
    await act(async () => deactivateAction?.click());

    const confirm = container.querySelector<HTMLButtonElement>('[data-testid="confirm-archive"]');
    expect(confirm).not.toBeNull();
    await act(async () => confirm?.click());

    expect(mocks.deactivateVersion).toHaveBeenCalledWith('version-selected');
    expect(mocks.deactivateRuleSet).not.toHaveBeenCalled();
  });

  it('reactivates the selected version without activating its rule set', async () => {
    ruleSets.items[0].isActive = false;
    ruleSets.items[0].latestVersion = { ...selectedVersion, status: 'PUBLISHED', isActive: false };
    await act(async () => {
      root.render(
        <ScoringCriteriaManagerList
          canCreate={false}
          canDeactivate
          canDelete={false}
          canManage={false}
          onCreate={vi.fn()}
          onManage={vi.fn()}
          canManageSystemTemplates={false}
          onCreateSystemTemplate={vi.fn()}
          onManageSystemTemplate={vi.fn()}
        />,
      );
    });

    const activateAction = [...container.querySelectorAll('button')].find((button) =>
      button.textContent?.includes('Kích hoạt lại phiên bản'),
    );
    expect(activateAction).toBeDefined();
    await act(async () => activateAction?.click());

    const confirm = container.querySelector<HTMLButtonElement>('[data-testid="confirm-archive"]');
    expect(confirm).not.toBeNull();
    await act(async () => confirm?.click());

    expect(mocks.activateVersion).toHaveBeenCalledWith('version-selected');
    expect(mocks.activateRuleSet).not.toHaveBeenCalled();
  });

  it('shows publish action and does not show deactivate action for draft version', async () => {
    ruleSets.items[0].isActive = true;
    ruleSets.items[0].latestVersion = { ...selectedVersion, status: 'DRAFT', isActive: true };
    await act(async () => {
      root.render(
        <ScoringCriteriaManagerList
          canCreate={false}
          canDeactivate
          canDelete={false}
          canManage={false}
          onCreate={vi.fn()}
          onManage={vi.fn()}
          canManageSystemTemplates={false}
          onCreateSystemTemplate={vi.fn()}
          onManageSystemTemplate={vi.fn()}
        />,
      );
    });

    const publishAction = [...container.querySelectorAll('button')].find((button) =>
      button.textContent?.includes('Công bố phiên bản'),
    );
    const deactivateAction = [...container.querySelectorAll('button')].find((button) =>
      button.textContent?.includes('Dừng hoạt động phiên bản'),
    );
    expect(publishAction).toBeDefined();
    expect(deactivateAction).toBeUndefined();
  });
});
