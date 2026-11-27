import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type * as ScoringApi from '@/features/scoring/api/scoring.api';
import type {
  EvaluationCriterion,
  RuleSetVersion,
  ScoringRuleSet,
} from '@/features/scoring/types/scoring.types';
import type { RuleSetSharingInfo } from '@/features/scoring/types/scoring-sharing.types';

import { RuleSetDetailView } from './rule-set-detail-view';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const defaultAdminUser = {
  id: 'admin-1',
  institutionalCode: 'admin',
  roleCodes: ['SYSTEM_ADMINISTRATOR'],
};

const defaultSharing: Partial<RuleSetSharingInfo> = {
  canAnyoneComment: false,
  canAnyoneEdit: false,
  commenterCodes: [],
  currentUserPermissions: undefined,
  editorCodes: [],
  owner: {
    email: 'admin@example.com',
    id: 'admin-1',
    institutionalCode: 'admin',
    name: 'Admin',
  },
  pendingRequestsCount: 0,
};

let mockUser = { ...defaultAdminUser };
let mockCanMutate = true;
let mockRuleSetOverride: ScoringRuleSet | null = null;
let mockSharing: Partial<RuleSetSharingInfo> = { ...defaultSharing };

const publishedVersion: RuleSetVersion = {
  id: 'version-1',
  ruleSetId: 'rule-set-1',
  versionNumber: 1,
  status: 'PUBLISHED',
  isActive: true,
  createdAt: '2026-09-10T00:00:00.000Z',
  updatedAt: '2026-09-10T00:00:00.000Z',
  publishedAt: '2026-09-11T00:00:00.000Z',
  archivedAt: null,
  usage: {
    applicationCount: 2,
    evaluationCycleCount: 1,
    externalRuleSourceReferenceCount: 0,
    isInUse: true,
  },
};

const sampleRuleSet: ScoringRuleSet = {
  id: 'rule-set-1',
  entryCohortCode: 'K21',
  name: 'Bộ tiêu chí Tuyển đầu vào - KSTN KTPM K21',
  description: 'Bộ tiêu chí tuyển đầu vào áp dụng cho KSTN KTPM K21.',
  managingDepartment: 'FIT',
  majorCode: 'SE',
  majorName: 'Kỹ thuật Phần mềm',
  publicationScope: 'DEPARTMENT',
  templateKind: 'ADMISSION',
  isActive: true,
  isManageable: true,
  createdAt: '2026-09-10T00:00:00.000Z',
  updatedAt: '2026-09-10T00:00:00.000Z',
  latestVersion: publishedVersion,
};

const sampleCriterion: EvaluationCriterion = {
  id: 'criterion-1',
  versionId: 'version-1',
  code: 'GPA',
  name: 'Điểm trung bình tích lũy',
  description: 'GPA tích lũy',
  maxScore: 40,
  weight: 1,
  isMandatory: true,
  inputSchema: [],
  scoring: { groups: [] },
  createdAt: '2026-09-10T00:00:00.000Z',
  updatedAt: '2026-09-10T00:00:00.000Z',
};

vi.mock('@tanstack/react-query', () => ({
  useMutation: (options: { mutationFn: (value: never) => Promise<unknown> }) => ({
    isPending: false,
    mutateAsync: options.mutationFn,
  }),
  useQuery: (options: { queryKey: string[]; enabled?: boolean }) => {
    if (options.enabled === false) {
      return { data: undefined, error: null, isError: false, isFetching: false, isPending: false };
    }
    switch (options.queryKey[0]) {
      case 'rule-sets':
        return {
          data: { items: [mockRuleSetOverride ?? sampleRuleSet] },
          error: null,
          isError: false,
          isFetching: false,
          isPending: false,
        };
      case 'rule-set':
        return {
          data: mockRuleSetOverride ?? sampleRuleSet,
          error: null,
          isError: false,
          isFetching: false,
          isPending: false,
        };
      case 'versions':
        return {
          data: [publishedVersion],
          error: null,
          isError: false,
          isFetching: false,
          isPending: false,
        };
      case 'criteria':
        return {
          data: [sampleCriterion],
          error: null,
          isError: false,
          isFetching: false,
          isPending: false,
        };
      case 'version-form-template':
        return {
          data: { applicationFormTemplate: null },
          error: null,
          isError: false,
          isFetching: false,
          isPending: false,
          refetch: vi.fn(),
        };
      case 'scoring-sharing':
        return {
          data: mockSharing,
          error: null,
          isError: false,
          isFetching: false,
          isPending: false,
        };
      case 'organization-options':
        return {
          data: {
            faculties: [{ code: 'FIT', name: 'Khoa Công nghệ Thông tin' }],
            majors: [{ code: 'SE', facultyCode: 'FIT', name: 'Kỹ thuật Phần mềm' }],
          },
          error: null,
          isError: false,
          isFetching: false,
          isPending: false,
        };
      default:
        return {
          data: undefined,
          error: null,
          isError: false,
          isFetching: false,
          isPending: false,
        };
    }
  },
  useQueryClient: () => ({
    fetchQuery: vi.fn(),
    invalidateQueries: vi.fn(),
    removeQueries: vi.fn(),
    setQueryData: vi.fn(),
  }),
}));

vi.mock('@/features/auth/hooks/use-rbac', () => ({
  useRbac: () => ({
    user: mockUser,
    canCreate: () => mockCanMutate,
    canRead: () => true,
    canUpdate: () => mockCanMutate,
  }),
}));

vi.mock('@/features/programs/hooks/programs.queries', () => ({
  programCreationOptionsQueryOptions: () => ({ queryKey: ['organization-options'] }),
}));

vi.mock('@/features/scoring/api/scoring.api', async (importOriginal) => ({
  ...(await importOriginal<typeof ScoringApi>()),
  activateVersion: vi.fn(),
  cloneVersion: vi.fn(),
  deactivateVersion: vi.fn(),
  deleteCriterion: vi.fn(),
  deleteVersion: vi.fn(),
  publishVersion: vi.fn(),
  saveCriterion: vi.fn(),
  scoringErrorMessage: vi.fn(() => 'Không thể tải dữ liệu.'),
  updateVersionFormTemplate: vi.fn(),
}));

vi.mock('@/features/scoring/hooks/scoring.queries', () => ({
  criteriaQueryOptions: () => ({ queryKey: ['criteria'] }),
  ruleSetQueryOptions: () => ({ queryKey: ['rule-set'] }),
  ruleSetsQueryOptions: () => ({ queryKey: ['rule-sets'] }),
  scoringQueryKeys: {
    all: ['scoring'],
    criteria: (id: string) => ['criteria', id],
    ruleSet: (id: string) => ['rule-set', id],
    ruleSetFormTemplate: (id: string) => ['rule-set-form-template', id],
    ruleSets: () => ['rule-sets'],
    ruleSetsRoot: () => ['rule-sets'],
    versionFormTemplate: (id: string) => ['version-form-template', id],
    versions: (id: string) => ['versions', id],
  },
  systemTemplatesManagementQueryOptions: () => ({ queryKey: ['system-templates-management'] }),
  versionFormTemplateQueryOptions: () => ({ queryKey: ['version-form-template'] }),
  versionsQueryOptions: () => ({ queryKey: ['versions'] }),
}));

vi.mock('../../application-form-canvas', () => ({
  ApplicationFormCanvas: ({ host }: { host: { editable: boolean } }) => (
    <div data-testid="form-canvas" data-editable={String(host.editable)} />
  ),
}));
vi.mock('../../criterion/scoring-criteria-table', () => ({
  ScoringCriteriaTable: () => <div data-testid="criteria-table" />,
}));
vi.mock('../../criterion/scoring-criterion-form', () => ({
  ScoringCriterionForm: () => null,
}));
vi.mock('../../criterion/scoring-criterion-score-example', () => ({
  ScoringCriterionScoreExampleDialog: () => null,
}));
vi.mock('../../criterion/scoring-criterion-detail-drawer', () => ({
  ScoringCriterionDetailDrawer: () => null,
}));
vi.mock('../../comments/scoring-comments-sidebar', () => ({
  ScoringCommentsSidebar: () => null,
}));
vi.mock('../../dialogs/english-benchmark-modal', () => ({
  EnglishBenchmarkModal: () => null,
}));
vi.mock('../../dialogs/request-access-dialog', () => ({
  RequestAccessDialog: ({
    alreadyCanComment,
    isOpen,
  }: {
    alreadyCanComment?: boolean;
    isOpen: boolean;
  }) => (
    <div
      data-testid="request-access-dialog"
      data-open={String(isOpen)}
      data-already-can-comment={String(Boolean(alreadyCanComment))}
    />
  ),
}));
vi.mock('../../dialogs/scoring-rule-set-share-modal', () => ({
  ScoringRuleSetShareModal: () => null,
}));
vi.mock('../../dialogs/template-form-import-modal', () => ({
  TemplateFormImportModal: () => null,
}));
vi.mock('../../setup/rule-set-setup', () => ({
  RuleSetSetup: ({ layout }: { layout?: string }) => (
    <div data-testid="rule-set-edit-form" data-layout={layout} />
  ),
}));

vi.mock('@/lib/notification', () => ({
  notification: { error: vi.fn(), info: vi.fn(), success: vi.fn(), warning: vi.fn() },
  notifyApiError: vi.fn(),
}));
vi.mock('next/link', () => ({
  default: ({ children }: { children: React.ReactNode }) => children,
}));

describe('RuleSetDetailView (Concept 7 Silent Canvas + Bottom Dock)', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    mockUser = { ...defaultAdminUser };
    mockCanMutate = true;
    mockRuleSetOverride = null;
    mockSharing = { ...defaultSharing };
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    vi.clearAllMocks();
  });

  it('renders clean read-only F-pattern info without duplicating the title and switches tabs via the dock', async () => {
    await act(async () => {
      root.render(<RuleSetDetailView initialRuleSetId="rule-set-1" initialVersionId="version-1" />);
    });

    const headings = container.querySelectorAll('h1');
    expect(headings).toHaveLength(1);
    expect(headings[0]?.textContent).toBe(sampleRuleSet.name);
    expect(container.textContent).toContain('Khoa Công nghệ Thông tin');
    expect(container.textContent).toContain('Kỹ thuật Phần mềm');
    expect(container.textContent).toContain('K21');
    expect(container.textContent).toContain('Tuyển đầu vào');
    expect(container.textContent).toContain('Cấp Khoa / Viện');

    const criteriaTab = container.querySelector<HTMLButtonElement>('#rule-set-tab-criteria');
    const formTab = container.querySelector<HTMLButtonElement>('#rule-set-tab-form');
    expect(criteriaTab?.textContent).toContain('2. Tiêu chí (1)');

    await act(async () => criteriaTab?.click());
    expect(criteriaTab?.getAttribute('aria-selected')).toBe('true');
    expect(container.querySelector('[data-testid="criteria-table"]')).not.toBeNull();

    await act(async () => formTab?.click());
    expect(formTab?.getAttribute('aria-selected')).toBe('true');
    const canvas = container.querySelector('[data-testid="form-canvas"]');
    expect(canvas?.getAttribute('data-editable')).toBe('false');
  });

  it('opens directly on section 3 (Mẫu đơn) when initialOpenDesigner is true', async () => {
    await act(async () => {
      root.render(
        <RuleSetDetailView
          initialRuleSetId="rule-set-1"
          initialVersionId="version-1"
          initialOpenDesigner
        />,
      );
    });

    expect(container.querySelector('#rule-set-tab-form')?.getAttribute('aria-selected')).toBe(
      'true',
    );
    expect(container.querySelector('[data-testid="form-canvas"]')).not.toBeNull();
  });

  it('switches into plain inline edit form when clicking Chỉnh sửa', async () => {
    await act(async () => {
      root.render(<RuleSetDetailView initialRuleSetId="rule-set-1" initialVersionId="version-1" />);
    });

    const editBtn = [...container.querySelectorAll('button')].find((btn) =>
      btn.textContent?.includes('Chỉnh sửa'),
    );
    expect(editBtn).toBeDefined();

    await act(async () => editBtn?.click());
    const editForm = container.querySelector('[data-testid="rule-set-edit-form"]');
    expect(editForm?.getAttribute('data-layout')).toBe('plain');
  });

  it('hides edit, share, and request-access actions for read-only oversight roles', async () => {
    mockUser = {
      id: 'school-lead-1',
      institutionalCode: 'BGH01',
      roleCodes: ['SCHOOL_LEADERSHIP'],
    };
    mockCanMutate = false;
    mockRuleSetOverride = { ...sampleRuleSet, isManageable: false };
    mockSharing = {
      ...defaultSharing,
      currentUserPermissions: {
        isOwner: false,
        canEdit: false,
        canComment: false,
        canManageSharing: false,
        canRequestAccess: false,
      },
    };

    await act(async () => {
      root.render(<RuleSetDetailView initialRuleSetId="rule-set-1" initialVersionId="version-1" />);
    });

    expect(container.textContent).toContain(
      'Bạn đang xem bộ tiêu chí theo phạm vi công bố (chỉ xem).',
    );
    const buttons = [...container.querySelectorAll('button')];
    expect(
      buttons.some((btn) =>
        /Chỉnh sửa|Chia sẻ|Yêu cầu quyền|Xin quyền/.test(
          `${btn.textContent ?? ''} ${btn.getAttribute('aria-label') ?? ''}`,
        ),
      ),
    ).toBe(false);
  });

  it('shows edit-request button and comment-mode banner for in-scope commenter', async () => {
    mockUser = {
      id: 'major-head-2',
      institutionalCode: 'MH02',
      roleCodes: ['MAJOR_HEAD'],
    };
    mockCanMutate = true;
    mockRuleSetOverride = { ...sampleRuleSet, isManageable: false };
    mockSharing = {
      ...defaultSharing,
      canAnyoneComment: true,
      currentUserPermissions: {
        isOwner: false,
        canEdit: false,
        canComment: true,
        canManageSharing: false,
        canRequestAccess: true,
      },
    };

    await act(async () => {
      root.render(<RuleSetDetailView initialRuleSetId="rule-set-1" initialVersionId="version-1" />);
    });

    expect(container.textContent).toContain('Bạn đang ở chế độ xem và nhận xét.');
    const requestBtn = [...container.querySelectorAll('button')].find((btn) =>
      btn.textContent?.includes('Yêu cầu quyền chỉnh sửa'),
    );
    expect(requestBtn).toBeDefined();
    expect(
      container
        .querySelector('[data-testid="request-access-dialog"]')
        ?.getAttribute('data-already-can-comment'),
    ).toBe('true');
  });
});
