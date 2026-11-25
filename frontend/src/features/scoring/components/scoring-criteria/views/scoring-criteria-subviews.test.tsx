import { AxiosError, AxiosHeaders } from 'axios';
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type * as ScoringApi from '@/features/scoring/api/scoring.api';
import type {
  RuleSetVersion,
  ScoringRuleSetListResponse,
  VersionUsageDetailsResponse,
} from '@/features/scoring/types/scoring.types';

import { ScoringCriteriaManagerList } from './scoring-criteria-subviews';

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

const mocks = vi.hoisted(() => ({
  activateRuleSet: vi.fn(),
  activateVersion: vi.fn(),
  deactivateRuleSet: vi.fn(),
  deactivateVersion: vi.fn(),
  deleteRuleSet: vi.fn(),
  deleteVersion: vi.fn(),
  usageData: null as VersionUsageDetailsResponse | null,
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
  useQuery: (options: { queryKey: string[]; enabled?: boolean }) => {
    let data: unknown = [];
    if (options.queryKey[0] === 'rule-sets') {
      data = ruleSets;
    } else if (
      options.queryKey[0] === 'version-usage' ||
      options.queryKey[0] === 'rule-set-usage'
    ) {
      data = options.enabled === false ? undefined : mocks.usageData;
    }
    return {
      data,
      error: null,
      isFetching: false,
      isPending: false,
      refetch: vi.fn(),
    };
  },
  useQueryClient: () => ({
    invalidateQueries: vi.fn(),
    setQueryData: vi.fn(),
    setQueriesData: vi.fn(),
  }),
}));

vi.mock('@/features/scoring/api/scoring.api', async (importOriginal) => {
  const actual = await importOriginal<typeof ScoringApi>();
  return {
    ...actual,
    activateRuleSet: mocks.activateRuleSet,
    activateVersion: mocks.activateVersion,
    cloneVersion: vi.fn(),
    deactivateRuleSet: mocks.deactivateRuleSet,
    deactivateVersion: mocks.deactivateVersion,
    deleteRuleSet: mocks.deleteRuleSet,
    deleteVersion: mocks.deleteVersion,
    publishVersion: vi.fn(),
    scoringErrorMessage: vi.fn(() => 'Không thể tải dữ liệu.'),
  };
});

vi.mock('@/features/scoring/hooks/scoring.queries', () => ({
  ruleSetUsageQueryOptions: (_id: string, enabled = true) => ({
    enabled,
    queryKey: ['rule-set-usage'],
  }),
  ruleSetsQueryOptions: () => ({ queryKey: ['rule-sets'] }),
  scoringQueryKeys: {
    ruleSetsRoot: () => ['rule-sets'],
    versions: (ruleSetId: string) => ['rule-sets', ruleSetId, 'versions'],
  },
  systemTemplatesManagementQueryOptions: () => ({ queryKey: ['system-templates-management'] }),
  systemTemplatesQueryOptions: () => ({ queryKey: ['system-templates'] }),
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
        <span>{title}</span>
        {description ? <div>{description}</div> : null}
        {children ? <div>{children}</div> : null}
        <button data-testid="confirm-dialog" onClick={() => void onConfirm?.()}>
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

describe('ScoringCriteriaManagerList row actions', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    mocks.activateRuleSet.mockResolvedValue(ruleSets.items[0]);
    mocks.activateVersion.mockResolvedValue(selectedVersion);
    mocks.deactivateRuleSet.mockResolvedValue(ruleSets.items[0]);
    mocks.deactivateVersion.mockResolvedValue({ ...selectedVersion, isActive: false });
    mocks.deleteVersion.mockResolvedValue(null);
    mocks.usageData = null;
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

  async function renderList(
    overrides: Partial<React.ComponentProps<typeof ScoringCriteriaManagerList>> = {},
  ) {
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
          {...overrides}
        />,
      );
    });
  }

  it('deletes the selected draft version instead of its parent rule set', async () => {
    await renderList({ canDelete: true, statusTab: 'DRAFT' });

    const deleteAction = [...container.querySelectorAll('button')].find((button) =>
      button.getAttribute('aria-label')?.includes('Xóa vĩnh viễn phiên bản'),
    );
    expect(deleteAction).toBeDefined();
    await act(async () => deleteAction?.click());

    const confirm = container.querySelector<HTMLButtonElement>('[data-testid="confirm-dialog"]');
    expect(confirm).not.toBeNull();
    await act(async () => confirm?.click());

    expect(mocks.deleteVersion).toHaveBeenCalledWith('version-selected');
    expect(mocks.deleteRuleSet).not.toHaveBeenCalled();
  });

  it('deactivates the selected published version without deactivating its rule set', async () => {
    ruleSets.items[0].isActive = false;
    ruleSets.items[0].latestVersion = { ...selectedVersion, status: 'PUBLISHED' };
    await renderList();

    const deactivateAction = [...container.querySelectorAll('button')].find((button) =>
      button.textContent?.includes('Dừng hoạt động phiên bản'),
    );
    expect(deactivateAction).toBeDefined();
    await act(async () => deactivateAction?.click());

    const confirm = container.querySelector<HTMLButtonElement>('[data-testid="confirm-dialog"]');
    expect(confirm).not.toBeNull();
    await act(async () => confirm?.click());

    expect(mocks.deactivateVersion).toHaveBeenCalledWith('version-selected');
    expect(mocks.deactivateRuleSet).not.toHaveBeenCalled();
  });

  it('reactivates the selected version without activating its rule set', async () => {
    ruleSets.items[0].isActive = false;
    ruleSets.items[0].latestVersion = { ...selectedVersion, status: 'PUBLISHED', isActive: false };
    await renderList({ statusTab: 'INACTIVE' });

    const activateAction = [...container.querySelectorAll('button')].find((button) =>
      button.textContent?.includes('Kích hoạt lại phiên bản'),
    );
    expect(activateAction).toBeDefined();
    await act(async () => activateAction?.click());

    const confirm = container.querySelector<HTMLButtonElement>('[data-testid="confirm-dialog"]');
    expect(confirm).not.toBeNull();
    await act(async () => confirm?.click());

    expect(mocks.activateVersion).toHaveBeenCalledWith('version-selected');
    expect(mocks.activateRuleSet).not.toHaveBeenCalled();
  });

  it('shows publish action and does not show deactivate action for draft version', async () => {
    ruleSets.items[0].isActive = true;
    ruleSets.items[0].latestVersion = { ...selectedVersion, status: 'DRAFT', isActive: true };
    await renderList({ statusTab: 'DRAFT' });

    const publishAction = [...container.querySelectorAll('button')].find((button) =>
      button.textContent?.includes('Công bố phiên bản'),
    );
    const deactivateAction = [...container.querySelectorAll('button')].find((button) =>
      button.textContent?.includes('Dừng hoạt động phiên bản'),
    );
    expect(publishAction).toBeDefined();
    expect(deactivateAction).toBeUndefined();
  });

  it('calls onManage when clicking on a table row', async () => {
    ruleSets.items[0].latestVersion = { ...selectedVersion, status: 'PUBLISHED', isActive: true };
    const handleManage = vi.fn();
    await renderList({ canDeactivate: false, canManage: true, onManage: handleManage });

    const row = container.querySelector('tbody tr');
    expect(row).not.toBeNull();
    await act(async () => row?.dispatchEvent(new MouseEvent('click', { bubbles: true })));

    expect(handleManage).toHaveBeenCalledWith(
      ruleSets.items[0].id,
      ruleSets.items[0].latestVersion?.id,
    );
  });

  it('opens usage-blocked modal directly when version is already in use', async () => {
    ruleSets.items[0].latestVersion = {
      ...selectedVersion,
      status: 'PUBLISHED',
      usage: {
        evaluationCycleCount: 1,
        applicationCount: 4,
        externalRuleSourceReferenceCount: 0,
        isInUse: true,
      },
    };
    mocks.usageData = {
      ruleSetId: 'rule-set-1',
      versionId: 'version-selected',
      usage: {
        evaluationCycleCount: 1,
        applicationCount: 4,
        externalRuleSourceReferenceCount: 0,
        isInUse: true,
      },
      references: [
        {
          cycleId: 'cycle-1',
          cycleName: 'Đợt tuyển đầu vào 1',
          cycleStatus: 'IN_PROGRESS',
          programId: 'program-1',
          programName: 'Kỹ thuật phần mềm K21',
          linkType: 'CURRENT',
          isDeleted: false,
          applicationCount: 4,
        },
      ],
      externalReferences: [],
      unlinkedApplicationCount: 0,
    };

    await renderList({ canDelete: true, statusTab: 'PUBLISHED' });

    const deleteBtn = [...container.querySelectorAll('button')].find((b) =>
      b.getAttribute('aria-label')?.includes('Xóa vĩnh viễn phiên bản'),
    );
    await act(async () => deleteBtn?.click());

    const dialog = container.querySelector('[role="dialog"]');
    expect(dialog?.textContent).toContain('Không thể xóa phiên bản v2');
    expect(dialog?.textContent).toContain('Kỹ thuật phần mềm K21');
    expect(dialog?.textContent).not.toContain('chưa được gắn cho đợt xét tuyển');
    expect(mocks.deleteVersion).not.toHaveBeenCalled();
  });

  it('switches to usage-blocked modal on 409 deleteVersion conflict', async () => {
    ruleSets.items[0].latestVersion = {
      ...selectedVersion,
      status: 'PUBLISHED',
      usage: {
        evaluationCycleCount: 0,
        applicationCount: 0,
        externalRuleSourceReferenceCount: 0,
        isInUse: false,
      },
    };
    mocks.deleteVersion.mockRejectedValueOnce(
      new AxiosError('Conflict', 'ERR_BAD_REQUEST', undefined, undefined, {
        status: 409,
        statusText: 'Conflict',
        headers: new AxiosHeaders(),
        config: { headers: new AxiosHeaders() },
        data: {
          code: 'SCORING_RULE_SET_VERSION_DELETE_BLOCKED',
          references: [
            {
              cycleId: 'cycle-2',
              cycleName: 'Đợt 2',
              cycleStatus: 'DRAFT',
              programId: 'program-2',
              programName: 'Khoa học máy tính K21',
              linkType: 'HISTORY',
              isDeleted: false,
              applicationCount: 0,
            },
          ],
          externalReferences: [],
          unlinkedApplicationCount: 0,
          blockers: {
            evaluationCycleCount: 1,
            programCycleCount: 1,
            applicationCount: 0,
            externalRuleSourceReferenceCount: 0,
          },
        },
      }),
    );

    await renderList({ canDelete: true, statusTab: 'PUBLISHED' });

    const deleteBtn = [...container.querySelectorAll('button')].find((b) =>
      b.getAttribute('aria-label')?.includes('Xóa vĩnh viễn phiên bản'),
    );
    await act(async () => deleteBtn?.click());
    await act(async () => {
      container.querySelector<HTMLButtonElement>('[data-testid="confirm-dialog"]')?.click();
    });

    const dialog = container.querySelector('[role="dialog"]');
    expect(dialog?.textContent).toContain('Không thể xóa phiên bản v2');
    expect(dialog?.textContent).toContain('Khoa học máy tính K21');
    expect(dialog?.textContent).toContain('Lịch sử thay thế');
  });
});
