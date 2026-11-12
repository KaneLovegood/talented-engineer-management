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
  fetchQuery: vi.fn(),
  invalidateQueries: vi.fn(),
  publishVersion: vi.fn(),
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
      return { data: undefined, error: null, isPending: false };
    }
    const data =
      options.queryKey[0] === 'rule-sets'
        ? { items: [ruleSet] }
        : options.queryKey[0] === 'rule-set'
          ? ruleSet
          : options.queryKey[0] === 'versions'
            ? [draftVersion]
            : options.queryKey[0] === 'criteria'
              ? [criterion]
              : undefined;
    return { data, error: null, isPending: false };
  },
  useQueryClient: () => ({
    fetchQuery: mocks.fetchQuery,
    invalidateQueries: mocks.invalidateQueries,
    removeQueries: vi.fn(),
    setQueryData: mocks.setQueryData,
  }),
}));

vi.mock('@/features/auth/hooks/use-rbac', () => ({
  useRbac: () => ({
    user: { id: 'admin-1', institutionalCode: 'admin', roleCodes: ['SYSTEM_ADMINISTRATOR'] },
    canApprove: () => true,
    canCreate: () => true,
    canDelete: () => false,
    canRead: () => true,
    canUpdate: () => true,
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
    ruleSetFormTemplate: (id: string) => ['rule-set-form-template', id],
    ruleSetsRoot: () => ['rule-sets'],
    systemTemplates: () => ['system-templates'],
    systemTemplatesManagement: () => ['system-templates-management'],
    versions: (id: string) => ['versions', id],
  },
  reusableCriteriaQueryOptions: () => ({ queryKey: ['reusable-criteria'] }),
  reusableCriterionQueryOptions: () => ({ queryKey: ['reusable-criterion'] }),
  reusableSourcesQueryOptions: () => ({ queryKey: ['reusable-sources'] }),
  reusableSourceVersionsQueryOptions: () => ({ queryKey: ['reusable-source-versions'] }),
  systemTemplatesManagementQueryOptions: () => ({ queryKey: ['system-templates-management'] }),
  versionsQueryOptions: () => ({ queryKey: ['versions'] }),
}));

vi.mock(
  '@/features/scoring/components/scoring-criteria/criterion/criterion-error-boundary',
  () => ({
    CriterionErrorBoundary: ({ children }: { children: React.ReactNode }) => children,
  }),
);
vi.mock('@/features/scoring/components/scoring-criteria/criterion/scoring-criterion-card', () => ({
  ScoringCriterionCard: () => null,
}));
vi.mock('@/features/scoring/components/scoring-criteria/criterion/scoring-criteria-table', () => ({
  ScoringCriteriaTable: () => null,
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
  '@/features/scoring/components/scoring-criteria/definitions/scoring-definitions-library-view',
  () => ({
    ScoringDefinitionsLibraryView: () => null,
  }),
);
vi.mock('@/features/scoring/components/scoring-criteria/dialogs/copy-criteria-dialog', () => ({
  CopyCriteriaDialog: () => null,
}));
vi.mock('@/features/scoring/components/scoring-criteria/dialogs/edit-rule-set-dialog', () => ({
  EditRuleSetDialog: () => null,
}));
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
    ScoringCriteriaCreateView: () => null,
    ScoringCriteriaManagerList: ({
      onManage,
    }: {
      onManage: (id: string, versionId: string) => void;
    }) =>
      React.createElement('button', { onClick: () => onManage('rule-set-1', 'version-1') }, 'Open'),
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
  useRouter: () => ({ replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock('next/link', () => ({
  default: ({ children }: { children: React.ReactNode }) => children,
}));

const draftVersion: RuleSetVersion = {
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

const ruleSet: ScoringRuleSet = {
  id: 'rule-set-1',
  entryCohortCode: 'K18',
  name: 'Criteria set',
  description: '',
  isActive: true,
  isManageable: true,
  createdAt: '2026-09-10T00:00:00.000Z',
  updatedAt: '2026-09-10T00:00:00.000Z',
  latestVersion: draftVersion,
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

describe('ScoringCriteriaView publishing', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    mocks.fetchQuery.mockResolvedValue([draftVersion]);
    mocks.invalidateQueries.mockResolvedValue(undefined);
    mocks.publishVersion.mockResolvedValue({ ...draftVersion, status: 'PUBLISHED' });
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    vi.clearAllMocks();
  });

  it('invalidates the rule-set list after publishing from the configuration screen', async () => {
    await act(async () => root.render(<ScoringCriteriaView />));
    await act(async () => {
      container.querySelector('button')?.click();
    });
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
});
