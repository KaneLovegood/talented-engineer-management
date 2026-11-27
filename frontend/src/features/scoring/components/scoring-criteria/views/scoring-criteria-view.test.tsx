import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type * as ScoringApi from '@/features/scoring/api/scoring.api';
import type {
  EvaluationCriterion,
  RuleSetVersion,
  ScoringRuleSet,
} from '@/features/scoring/types/scoring.types';

import { ScoringCriteriaView } from './scoring-criteria-view';

const mocks = vi.hoisted(() => ({
  canCreate: vi.fn(() => true),
  canUpdate: vi.fn(() => true),
  createView: vi.fn(),
  currentRuleSet: null as ScoringRuleSet | null,
  currentVersion: null as RuleSetVersion | null,
  fetchQuery: vi.fn(),
  getQueriesData: vi.fn(() => [] as Array<[readonly unknown[], unknown]>),
  getQueryData: vi.fn(() => undefined as unknown),
  getQueryState: vi.fn(
    (_key?: readonly unknown[]) => undefined as { isInvalidated?: boolean } | undefined,
  ),
  invalidateQueries: vi.fn(),
  isSharingError: false,
  isSharingPending: false,
  manageVersionId: null as string | null,
  publishVersion: vi.fn(),
  routerPush: vi.fn(),
  routerReplace: vi.fn(),
  searchParams: new URLSearchParams(),
  setQueryData: vi.fn(),
}));

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

vi.mock('@tanstack/react-query', () => ({
  useMutation: (options: {
    mutationFn: (value: never) => Promise<unknown>;
    onSuccess?: (result: unknown, value: never) => Promise<void> | void;
  }) => ({
    isPending: false,
    mutateAsync: async (value: never) => {
      const result = await options.mutationFn(value);
      await options.onSuccess?.(result, value);
      return result;
    },
  }),
  useQuery: (options: { queryKey: string[]; enabled?: boolean }) => {
    if (options.enabled === false) {
      return { data: undefined, error: null, isError: false, isFetching: false, isPending: false };
    }
    if (options.queryKey[0] === 'scoring-sharing') {
      const sharingData =
        mocks.isSharingPending || mocks.isSharingError
          ? undefined
          : {
              canAnyoneComment: false,
              canAnyoneEdit: false,
              commenterCodes: [],
              editorCodes: [],
              owner: { id: 'admin-1', institutionalCode: 'admin' },
              pendingRequestsCount: 0,
            };
      return {
        data: sharingData,
        error: mocks.isSharingError ? new Error('Sharing error') : null,
        isError: mocks.isSharingError,
        isFetching: false,
        isPending: mocks.isSharingPending,
      };
    }
    let data: unknown;
    switch (options.queryKey[0]) {
      case 'rule-sets':
        data = { items: mocks.currentRuleSet ? [mocks.currentRuleSet] : [] };
        break;
      case 'rule-set':
        data = mocks.currentRuleSet ?? undefined;
        break;
      case 'versions':
        data = mocks.currentVersion ? [mocks.currentVersion] : [];
        break;
      case 'criteria':
        data = [criterion];
        break;
      case 'version-form-template':
        data = { applicationFormTemplate: null };
        break;
      default:
        data = undefined;
    }
    return { data, error: null, isError: false, isFetching: false, isPending: false };
  },
  useQueryClient: () => ({
    fetchQuery: mocks.fetchQuery,
    getQueriesData: mocks.getQueriesData,
    getQueryData: mocks.getQueryData,
    getQueryState: mocks.getQueryState,
    invalidateQueries: mocks.invalidateQueries,
    removeQueries: vi.fn(),
    setQueryData: mocks.setQueryData,
  }),
}));

vi.mock('@/features/auth/hooks/use-rbac', () => ({
  useRbac: () => ({
    user: { id: 'admin-1', institutionalCode: 'admin', roleCodes: ['SYSTEM_ADMINISTRATOR'] },
    canApprove: () => true,
    canCreate: () => mocks.canCreate(),
    canDelete: () => false,
    canRead: () => true,
    canUpdate: () => mocks.canUpdate(),
  }),
}));

vi.mock('@/features/scoring/api/scoring.api', async (importOriginal) => ({
  ...(await importOriginal<typeof ScoringApi>()),
  activateVersion: vi.fn(),
  cloneVersion: vi.fn(),
  deactivateVersion: vi.fn(),
  deleteCriterion: vi.fn(),
  deleteVersion: vi.fn(),
  publishVersion: mocks.publishVersion,
  saveCriterion: vi.fn(),
  scoringErrorMessage: vi.fn(() => 'Không thể tải dữ liệu.'),
}));

vi.mock('@/features/scoring/hooks/scoring.queries', () => ({
  criteriaQueryOptions: () => ({ queryKey: ['criteria'] }),
  ruleSetFormTemplateQueryOptions: () => ({ queryKey: ['rule-set-form-template'] }),
  ruleSetQueryOptions: () => ({ queryKey: ['rule-set'] }),
  ruleSetsQueryOptions: () => ({ queryKey: ['rule-sets'] }),
  scoringQueryKeys: {
    all: ['scoring'],
    criteria: (id: string) => ['criteria', id],
    ruleSet: (id: string) => ['rule-set', id],
    ruleSetFormTemplate: (id: string) => ['rule-set-form-template', id],
    ruleSetUsage: (id: string) => ['rule-set-usage', id],
    ruleSetsRoot: () => ['rule-sets'],
    systemTemplates: () => ['system-templates'],
    systemTemplatesManagement: () => ['system-templates-management'],
    versionFormTemplate: (id: string) => ['version-form-template', id],
    versionUsage: (id: string) => ['version-usage', id],
    versions: (id: string) => ['versions', id],
  },
  reusableCriteriaQueryOptions: () => ({ queryKey: ['reusable-criteria'] }),
  reusableCriterionQueryOptions: () => ({ queryKey: ['reusable-criterion'] }),
  reusableSourcesQueryOptions: () => ({ queryKey: ['reusable-sources'] }),
  reusableSourceVersionsQueryOptions: () => ({ queryKey: ['reusable-source-versions'] }),
  ruleSetUsageQueryOptions: (_id: string, enabled = true) => ({
    enabled,
    queryKey: ['rule-set-usage'],
  }),
  systemTemplatesManagementQueryOptions: () => ({ queryKey: ['system-templates-management'] }),
  versionFormTemplateQueryOptions: (_id: string, enabled = true) => ({
    enabled,
    queryKey: ['version-form-template'],
  }),
  versionUsageQueryOptions: (_id: string, enabled = true) => ({
    enabled,
    queryKey: ['version-usage'],
  }),
  versionsQueryOptions: () => ({ queryKey: ['versions'] }),
}));

vi.mock('@/features/programs/hooks/programs.queries', () => ({
  programCreationOptionsQueryOptions: () => ({ queryKey: ['organization-options'] }),
}));
vi.mock('@/features/scoring/components/scoring-criteria/application-form-canvas', () => ({
  ApplicationFormCanvas: () => <div data-testid="application-form-canvas" />,
}));
vi.mock(
  '@/features/scoring/components/scoring-criteria/dialogs/template-form-import-modal',
  () => ({
    TemplateFormImportModal: () => null,
  }),
);
vi.mock(
  '@/features/scoring/components/scoring-criteria/criterion/criterion-error-boundary',
  () => ({
    CriterionErrorBoundary: ({ children }: { children: React.ReactNode }) => children,
  }),
);
vi.mock('@/features/scoring/components/scoring-criteria/criterion/scoring-criteria-table', () => ({
  ScoringCriteriaTable: () => <div data-testid="scoring-criteria-table" />,
}));
vi.mock('@/features/scoring/components/scoring-criteria/criterion/scoring-criterion-form', () => ({
  ScoringCriterionForm: () => null,
}));
vi.mock(
  '@/features/scoring/components/scoring-criteria/criterion/scoring-criterion-score-example',
  () => ({
    ScoringCriterionScoreExampleDialog: () => null,
  }),
);
vi.mock(
  '@/features/scoring/components/scoring-criteria/dialogs/scoring-rule-set-share-modal',
  () => ({
    ScoringRuleSetShareModal: () => null,
  }),
);
vi.mock('@/features/scoring/components/scoring-criteria/dialogs/request-access-dialog', () => ({
  RequestAccessDialog: () => null,
}));
vi.mock('@/features/scoring/components/scoring-criteria/comments/scoring-comments-sidebar', () => ({
  ScoringCommentsSidebar: () => null,
}));
vi.mock('@/features/scoring/components/scoring-criteria/dialogs/english-benchmark-modal', () => ({
  EnglishBenchmarkModal: () => null,
}));
vi.mock('@/features/scoring/components/scoring-criteria/setup/rule-set-setup', () => ({
  RuleSetSetup: () => null,
}));
vi.mock('@/features/scoring/components/scoring-criteria/setup/system-template-setup', () => ({
  SystemTemplateSetup: () => null,
}));
vi.mock('./scoring-criteria-subviews', async () => {
  const React = await import('react');
  return {
    Page: ({ children }: { children: React.ReactNode }) =>
      React.createElement('main', null, children),
    ScoringCriteriaCreateView: (props: Record<string, unknown>) => {
      mocks.createView(props);
      return React.createElement('div', { 'data-testid': 'create-wizard' });
    },
    ScoringCriteriaManagerList: ({
      onManage,
    }: {
      onManage: (id: string, versionId: string) => void;
    }) =>
      React.createElement(
        'button',
        {
          onClick: () =>
            onManage(
              'rule-set-1',
              mocks.manageVersionId ?? mocks.currentVersion?.id ?? 'version-1',
            ),
        },
        'Open',
      ),
  };
});

vi.mock('@/components/ui/confirmation-modal', () => ({
  ConfirmationModal: ({
    isOpen,
    onConfirm,
  }: {
    isOpen: boolean;
    onConfirm?: () => Promise<void> | void;
  }) => (isOpen ? <button onClick={() => void onConfirm?.()}>Confirm publish</button> : null),
}));

vi.mock('@/lib/notification', () => ({
  notification: { error: vi.fn(), success: vi.fn() },
  notifyApiError: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mocks.routerPush, replace: mocks.routerReplace }),
  useSearchParams: () => mocks.searchParams,
}));
vi.mock('next/link', () => ({
  default: ({ children }: { children: React.ReactNode }) => children,
}));

const v1DraftVersion: RuleSetVersion = {
  id: 'version-1',
  ruleSetId: 'rule-set-1',
  versionNumber: 1,
  status: 'DRAFT',
  isActive: true,
  createdAt: '2026-09-10T00:00:00.000Z',
  updatedAt: '2026-09-10T00:00:00.000Z',
  publishedAt: null,
  archivedAt: null,
};

const v2DraftVersion: RuleSetVersion = {
  ...v1DraftVersion,
  id: 'version-2',
  versionNumber: 2,
};

const publishedVersion: RuleSetVersion = {
  ...v1DraftVersion,
  status: 'PUBLISHED',
  publishedAt: '2026-09-11T00:00:00.000Z',
};

const baseRuleSet: ScoringRuleSet = {
  id: 'rule-set-1',
  entryCohortCode: 'K18',
  name: 'Criteria set',
  description: '',
  isActive: true,
  isManageable: true,
  createdAt: '2026-09-10T00:00:00.000Z',
  updatedAt: '2026-09-10T00:00:00.000Z',
  latestVersion: v1DraftVersion,
};

const criterion: EvaluationCriterion = {
  id: 'criterion-1',
  versionId: 'version-1',
  code: 'GPA',
  name: 'GPA',
  description: '',
  maxScore: 10,
  weight: 1,
  isMandatory: false,
  inputSchema: [],
  scoring: { groups: [] },
  createdAt: '2026-09-10T00:00:00.000Z',
  updatedAt: '2026-09-10T00:00:00.000Z',
};

describe('ScoringCriteriaView routing & publishing', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    mocks.canCreate.mockReturnValue(true);
    mocks.canUpdate.mockReturnValue(true);
    mocks.currentVersion = v1DraftVersion;
    mocks.currentRuleSet = baseRuleSet;
    mocks.isSharingError = false;
    mocks.isSharingPending = false;
    mocks.manageVersionId = null;
    mocks.searchParams = new URLSearchParams();
    mocks.getQueriesData.mockReturnValue([]);
    mocks.getQueryData.mockReturnValue(undefined);
    mocks.getQueryState.mockReturnValue(undefined);
    mocks.fetchQuery.mockResolvedValue([v2DraftVersion]);
    mocks.invalidateQueries.mockResolvedValue(undefined);
    mocks.publishVersion.mockResolvedValue({ ...v2DraftVersion, status: 'PUBLISHED' });
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    vi.clearAllMocks();
  });

  it('invalidates the rule-set list after publishing a v2 draft from the configuration screen', async () => {
    mocks.currentVersion = v2DraftVersion;
    mocks.currentRuleSet = { ...baseRuleSet, latestVersion: v2DraftVersion };

    await act(async () => root.render(<ScoringCriteriaView />));
    await act(async () => {
      container.querySelector('button')?.click();
    });
    expect(mocks.createView).not.toHaveBeenCalled();

    await act(async () => {
      [...container.querySelectorAll('button')]
        .find((button) => button.textContent === 'Công bố')
        ?.click();
    });
    await act(async () => {
      [...container.querySelectorAll('button')]
        .find((button) => button.textContent === 'Confirm publish')
        ?.click();
      await Promise.resolve();
    });

    expect(mocks.invalidateQueries).toHaveBeenCalledWith({ queryKey: ['scoring'] });
  });

  it('opens ScoringCriteriaCreateView when managing a cached manageable v1 DRAFT', async () => {
    mocks.getQueriesData.mockReturnValue([[['rule-sets'], { items: [baseRuleSet] }]]);

    await act(async () => root.render(<ScoringCriteriaView />));
    await act(async () => {
      container.querySelector('button')?.click();
    });

    expect(container.querySelector('[data-testid="create-wizard"]')).not.toBeNull();
    expect(mocks.createView).toHaveBeenCalledWith(
      expect.objectContaining({
        initialRuleSetId: 'rule-set-1',
        initialVersionId: 'version-1',
      }),
    );
    expect(mocks.routerReplace).toHaveBeenCalledWith(
      '/dashboard/scoring?action=create&ruleSetId=rule-set-1&versionId=version-1',
    );
  });

  it('prefers ruleSetsRoot cache over stale ruleSet cache when clicking Open', async () => {
    const publishedRuleSet = { ...baseRuleSet, latestVersion: publishedVersion };
    mocks.currentVersion = publishedVersion;
    mocks.currentRuleSet = publishedRuleSet;
    mocks.getQueriesData.mockReturnValue([[['rule-sets'], { items: [publishedRuleSet] }]]);
    mocks.getQueryData.mockReturnValue(baseRuleSet);

    await act(async () => root.render(<ScoringCriteriaView />));
    await act(async () => {
      container.querySelector('button')?.click();
    });

    expect(mocks.createView).not.toHaveBeenCalled();
    expect(container.querySelector('h1')?.textContent).toBe('Criteria set');
  });

  it('does not fall through from fresh v2 list cache to invalidated v1 DRAFT cache', async () => {
    const v2RuleSet = { ...baseRuleSet, latestVersion: v2DraftVersion };
    mocks.currentVersion = v2DraftVersion;
    mocks.currentRuleSet = v2RuleSet;
    mocks.manageVersionId = 'version-1';
    mocks.getQueriesData.mockReturnValue([[['rule-sets'], { items: [v2RuleSet] }]]);
    mocks.getQueryData.mockReturnValue(baseRuleSet);
    mocks.getQueryState.mockImplementation((key?: readonly unknown[]) =>
      key?.[0] === 'rule-set' ? { isInvalidated: true } : { isInvalidated: false },
    );

    await act(async () => root.render(<ScoringCriteriaView />));
    await act(async () => {
      container.querySelector('button')?.click();
    });

    expect(mocks.routerReplace).not.toHaveBeenCalled();
    expect(mocks.createView).not.toHaveBeenCalled();
    expect(container.querySelector('h1')?.textContent).toBe('Criteria set');
  });

  it('auto-resumes an un-cached v1 DRAFT when opened directly via ?action=manage&ruleSetId=...', async () => {
    mocks.searchParams = new URLSearchParams('action=manage&ruleSetId=rule-set-1');

    await act(async () => root.render(<ScoringCriteriaView />));

    expect(container.querySelector('[data-testid="create-wizard"]')).not.toBeNull();
    expect(mocks.createView).toHaveBeenCalledWith(
      expect.objectContaining({
        initialRuleSetId: 'rule-set-1',
        initialVersionId: 'version-1',
      }),
    );
    expect(mocks.routerReplace).toHaveBeenCalledWith(
      '/dashboard/scoring?action=create&ruleSetId=rule-set-1&versionId=version-1',
    );
  });

  it.each([
    {
      label: 'v2 DRAFT',
      setup: () => {
        mocks.currentVersion = v2DraftVersion;
        mocks.currentRuleSet = { ...baseRuleSet, latestVersion: v2DraftVersion };
      },
    },
    {
      label: 'PUBLISHED version',
      setup: () => {
        mocks.currentVersion = publishedVersion;
        mocks.currentRuleSet = { ...baseRuleSet, latestVersion: publishedVersion };
      },
    },
    {
      label: 'unmanageable v1 DRAFT',
      setup: () => {
        mocks.currentVersion = v1DraftVersion;
        mocks.currentRuleSet = { ...baseRuleSet, isManageable: false };
      },
    },
    {
      label: 'read-only RBAC v1 DRAFT',
      setup: () => {
        mocks.canCreate.mockReturnValue(false);
        mocks.canUpdate.mockReturnValue(false);
      },
    },
    {
      label: 'v1 DRAFT while sharing is pending',
      setup: () => {
        mocks.isSharingPending = true;
      },
    },
    {
      label: 'v1 DRAFT while sharing errors',
      setup: () => {
        mocks.isSharingError = true;
      },
    },
  ])('keeps EvaluationCriteriaManageView mounted for $label', async ({ setup }) => {
    setup();
    await act(async () => root.render(<ScoringCriteriaView />));
    await act(async () => {
      container.querySelector('button')?.click();
    });

    expect(mocks.createView).not.toHaveBeenCalled();
    expect(container.querySelector('[data-testid="create-wizard"]')).toBeNull();
    expect(container.querySelector('h1')?.textContent).toBe('Criteria set');
  });
});
