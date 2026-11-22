// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, createElement, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type * as AchievementsApi from '@/features/achievements/api/achievements.api';
import type * as AdmissionCyclesApi from '@/features/admission-cycles/api/admission-cycles.api';
import { AdmissionCycleApplicationsView } from '@/features/admission-cycles/components/admission-cycle-applications-view';
import { AdmissionCycleDetailView } from '@/features/admission-cycles/components/admission-cycle-detail-view';
import type { AdmissionCyclesViewModel } from '@/features/admission-cycles/components/admission-cycles-view/hooks/use-admission-cycles-view';
import { AdmissionCyclesActionMenu } from '@/features/admission-cycles/components/admission-cycles-view/ui/admission-cycles-action-menu';
import { AdmissionCyclesListMode } from '@/features/admission-cycles/components/admission-cycles-view/ui/admission-cycles-list-mode';
import { saveCycleApplicationsReturnState } from '@/features/admission-cycles/components/cycle-applications/lib/cycle-applications-helpers';
import type * as ProgramsApi from '@/features/programs/api/programs.api';

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

const navState = vi.hoisted(() => ({
  cycleId: 'cycle-1',
  permissions: {
    PROGRAM_CYCLE: true,
    PROGRAM: true,
  } as Record<string, boolean>,
  push: vi.fn((href: string) => {
    const url = new URL(href, 'http://localhost');
    navState.search = url.search.startsWith('?') ? url.search.slice(1) : url.search;
    window.history.replaceState(null, '', url.pathname + url.search);
  }),
  search: '',
}));

const apiMocks = vi.hoisted(() => ({
  failCountQuery: false,
  getAdmissionCycle: vi.fn(),
  getCycleCriteriaAppraisal: vi.fn(),
  getCycleEndSummary: vi.fn(),
  getCycleProposal: vi.fn(),
  getReviewerApplicationDetail: vi.fn(),
  getReviewerApplicationStats: vi.fn(),
  getReviewerApplicationsPage: vi.fn(),
  listProgramClasses: vi.fn(),
  listPrograms: vi.fn(),
  updateAdmissionCycle: vi.fn(),
}));

vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode }) =>
    createElement('a', { href, ...props }, children),
}));

vi.mock('next/navigation', () => ({
  useParams: () => ({ cycleId: navState.cycleId }),
  useRouter: () => ({
    back: vi.fn(),
    push: navState.push,
    replace: vi.fn(),
  }),
  useSearchParams: () => new URLSearchParams(navState.search),
}));

vi.mock('@/features/auth/hooks/use-rbac', () => ({
  useRbac: () => ({
    canApprove: () => true,
    canRead: (resource: string) => Boolean(navState.permissions[resource]),
    canUpdate: () => true,
    isSystemAdmin: false,
    user: { id: 'u1', roleCodes: ['MAJOR_HEAD'], majorCodes: ['CNTT'] },
  }),
}));

vi.mock('@/features/admission-cycles/api/admission-cycles.api', async (importOriginal) => {
  const actual = await importOriginal<typeof AdmissionCyclesApi>();
  return {
    ...actual,
    getAdmissionCycle: apiMocks.getAdmissionCycle,
    getCycleCreationOptions: vi.fn(async () => []),
    getCycleEndSummary: apiMocks.getCycleEndSummary,
    getCycleProposal: apiMocks.getCycleProposal,
    updateAdmissionCycle: apiMocks.updateAdmissionCycle,
  };
});

vi.mock('@/features/achievements/api/achievements.api', async (importOriginal) => {
  const actual = await importOriginal<typeof AchievementsApi>();
  return {
    ...actual,
    getCycleCriteriaAppraisal: apiMocks.getCycleCriteriaAppraisal,
    getReviewerApplicationDetails: apiMocks.getReviewerApplicationDetail,
    getReviewerApplicationStats: apiMocks.getReviewerApplicationStats,
    getReviewerApplicationsPage: apiMocks.getReviewerApplicationsPage,
  };
});

vi.mock('@/features/programs/api/programs.api', async (importOriginal) => {
  const actual = await importOriginal<typeof ProgramsApi>();
  return {
    ...actual,
    getPrograms: apiMocks.listPrograms,
    listProgramClasses: apiMocks.listProgramClasses,
  };
});

const sampleCycle = {
  id: 'cycle-1',
  name: 'Xét tuyển đầu vào Năm 1 - KSTN KTPM K21',
  type: 'ENTRY',
  roundNumber: 1,
  academicYear: '2026-2027',
  eligibleUniversityYear: 1,
  quota: 5,
  status: 'IN_PROGRESS',
  intakePaused: false,
  programId: 'prog-1',
  scoringRuleSetVersionId: 'ver-1',
  allowPaperSubmission: true,
  applicationStartAt: '2026-11-09T10:49:00.000Z',
  applicationEndAt: '2026-11-23T10:49:00.000Z',
  description: '',
};

const samplePendingApps = Array.from({ length: 25 }, (_, i) => ({
  id: `app-${i + 1}`,
  cycleId: 'cycle-1',
  studentId: `stu-${i + 1}`,
  studentCode: `22680${String(i + 1).padStart(3, '0')}`,
  studentName: i === 0 ? 'Dương Thị Lan' : `Sinh viên ${i + 1}`,
  status: 'PENDING',
  submissionMethod: 'ONLINE',
  submittedAt: '2026-11-15T10:00:00.000Z',
  totalScore: 120 + i,
}));

const sampleDecidedApps = [
  {
    id: 'app-dec-1',
    cycleId: 'cycle-1',
    studentId: 'stu-d1',
    studentCode: '22689001',
    studentName: 'Nguyễn Lan Anh',
    status: 'APPROVED',
    submissionMethod: 'ONLINE',
    submittedAt: '2026-11-14T09:00:00.000Z',
    totalScore: 140,
  },
];

async function flushUi() {
  for (let i = 0; i < 6; i += 1) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
  }
}

describe('AdmissionCycleDetailView navigation integration', () => {
  let container: HTMLDivElement;
  let root: Root | null = null;
  let queryClient: QueryClient;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    window.sessionStorage.clear();
    navState.cycleId = 'cycle-1';
    navState.search = '';
    navState.permissions = { PROGRAM_CYCLE: true, PROGRAM: true };
    navState.push.mockClear();
    window.history.replaceState(null, '', '/dashboard/admission-cycles/cycle-1');
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {});

    apiMocks.failCountQuery = false;
    apiMocks.getAdmissionCycle.mockResolvedValue(sampleCycle);
    apiMocks.getCycleProposal.mockResolvedValue(null);
    apiMocks.getCycleEndSummary.mockResolvedValue(null);
    apiMocks.listPrograms.mockResolvedValue([
      { id: 'prog-1', name: 'KSTN - KTPM K21', code: 'FIT_SE_K21', majorCode: 'CNTT' },
    ]);
    apiMocks.listProgramClasses.mockResolvedValue([{ id: 'cls-1', name: 'Lớp KSTN' }]);
    apiMocks.getCycleCriteriaAppraisal.mockResolvedValue({ criteria: [], rows: [] });
    apiMocks.getReviewerApplicationDetail.mockResolvedValue({
      id: 'app-2',
      status: 'PENDING',
      studentName: 'Bùi Thị Hằng',
      criteria: [],
      achievements: [],
    });
    apiMocks.getReviewerApplicationStats.mockResolvedValue({
      byCycle: [{ count: 20, cycleId: 'cycle-1' }],
      byStatus: { APPROVED: 9, CLASS_ASSIGNED: 2, NEEDS_SUPPLEMENT: 2, PENDING: 5, REJECTED: 2 },
      bySubmissionMethod: { ONLINE: 16, PAPER: 4 },
      total: 20,
      unsubmittedCount: 0,
    });
    apiMocks.getReviewerApplicationsPage.mockImplementation(
      async (params: { decisionGroup?: string; limit?: number; cursor?: string; q?: string }) => {
        if (!params.decisionGroup && params.limit === 1) {
          if (apiMocks.failCountQuery) {
            throw new Error('Count query failed');
          }
          return { items: [], total: 20, nextCursor: null };
        }
        const source = params.decisionGroup === 'DECIDED' ? sampleDecidedApps : samplePendingApps;
        const query = params.q?.toLowerCase() ?? '';
        const filtered = query
          ? source.filter((a) => a.studentName.toLowerCase().includes(query))
          : source;
        const start = params.cursor ? Number(params.cursor) : 0;
        const limit = params.limit ?? 20;
        const items = filtered.slice(start, start + limit);
        const nextCursor = start + limit < filtered.length ? String(start + limit) : null;
        return { items, total: filtered.length, nextCursor };
      },
    );

    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false, staleTime: 0 } },
    });
  });

  afterEach(() => {
    if (root) {
      act(() => {
        root?.unmount();
      });
      root = null;
    }
    container.remove();
    vi.restoreAllMocks();
  });

  function renderNode(node: ReactNode) {
    root ??= createRoot(container);
    act(() => {
      root?.render(createElement(QueryClientProvider, { client: queryClient }, node));
    });
  }

  function findTab(label: string): HTMLButtonElement {
    const tabs = Array.from(container.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
    const match = tabs.find((tab) => tab.textContent?.includes(label));
    if (!match) {
      throw new Error(`Tab "${label}" not found`);
    }
    return match;
  }

  it('defaults to Thông tin đợt with reliable cycle count (20), clears return state from list click, and removes page dots', async () => {
    saveCycleApplicationsReturnState('cycle-1', { appListTab: 'DECIDED', page: 2 });

    const listVm = {
      cycles: [sampleCycle],
      programMap: new Map([
        ['prog-1', { code: 'FIT_SE_K21', majorName: 'CNTT', entryCohortCode: 'K21' }],
      ]),
      sortField: 'name',
      sortOrder: 'asc',
      handleToggleSort: vi.fn(),
      canUpdatePermission: true,
      canDeletePermission: false,
      canManageCycle: () => true,
      canDeleteCycle: () => false,
      handleOpenEditModal: vi.fn(),
      statusMutation: { isPending: false, mutate: vi.fn() },
      intakePausedMutation: { isPending: false, mutate: vi.fn() },
      setTargetCycle: vi.fn(),
      setIsDeleteModalOpen: vi.fn(),
      viewMode: 'list',
    } as unknown as AdmissionCyclesViewModel;

    renderNode(createElement(AdmissionCyclesListMode, { vm: listVm }));
    await flushUi();

    const row = container.querySelector('tbody tr');
    expect(row).not.toBeNull();
    act(() => {
      row?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(navState.push).toHaveBeenCalledWith('/dashboard/admission-cycles/cycle-1');
    expect(window.sessionStorage.getItem('cycle:returnApps:cycle-1')).toBeNull();

    expect(navState.push).toHaveBeenCalledWith('/dashboard/admission-cycles/cycle-1');
    expect(window.sessionStorage.getItem('cycle:returnApps:cycle-1')).toBeNull();

    renderNode(createElement(AdmissionCycleDetailView));
    await flushUi();

    const overviewTab = findTab('Thông tin đợt');
    const appsTab = findTab('Hồ sơ xét tuyển');
    expect(overviewTab.getAttribute('aria-selected')).toBe('true');
    expect(appsTab.getAttribute('aria-selected')).toBe('false');
    // Independent of cycle.quota (5)
    expect(appsTab.textContent).toContain('20');
    // Navigation dots removed completely
    expect(container.querySelector('[aria-label*="Chuyển nhanh"]')).toBeNull();

    // Open action menu and verify "Xem hồ sơ" opens ?view=applications and clears stale return state
    saveCycleApplicationsReturnState('cycle-1', { appListTab: 'DECIDED', page: 2 });
    renderNode(
      createElement(AdmissionCyclesActionMenu, {
        cycle: sampleCycle as never,
        isOpen: true,
        vm: listVm,
      }),
    );
    await flushUi();

    const trigger = container.querySelector<HTMLButtonElement>('button[aria-label*="Tùy chọn"]');
    expect(trigger).not.toBeNull();

    const menuItems = Array.from(document.body.querySelectorAll<HTMLElement>('[role="menuitem"]'));
    const viewAppsItem = menuItems.find((item) => item.textContent?.includes('Xem hồ sơ'));
    expect(viewAppsItem).toBeDefined();
    act(() => {
      viewAppsItem?.click();
    });
    expect(navState.push).toHaveBeenCalledWith(
      '/dashboard/admission-cycles/cycle-1?view=applications',
    );
    expect(window.sessionStorage.getItem('cycle:returnApps:cycle-1')).toBeNull();

    renderNode(createElement(AdmissionCycleDetailView));
    await flushUi();
    expect(findTab('Hồ sơ xét tuyển').getAttribute('aria-selected')).toBe('true');
  });

  it('omits count on tab when permission is missing or count fails', async () => {
    navState.permissions = { PROGRAM_CYCLE: false, PROGRAM: true };
    renderNode(createElement(AdmissionCycleDetailView));
    await flushUi();

    const appsTab = findTab('Hồ sơ xét tuyển');
    expect(appsTab.textContent?.trim()).toBe('Hồ sơ xét tuyển');
    expect(appsTab.textContent).not.toContain('0');

    navState.permissions = { PROGRAM_CYCLE: true, PROGRAM: true };
    apiMocks.failCountQuery = true;
    queryClient.clear();
    renderNode(createElement(AdmissionCycleDetailView));
    await flushUi();

    expect(findTab('Hồ sơ xét tuyển').textContent?.trim()).toBe('Hồ sơ xét tuyển');
  });

  it('opens Hồ sơ xét tuyển directly from ?view=applications, /applications fallback, and notification deep links', async () => {
    navState.search = 'view=applications';
    renderNode(createElement(AdmissionCycleDetailView));
    await flushUi();

    expect(findTab('Hồ sơ xét tuyển').getAttribute('aria-selected')).toBe('true');
    expect(container.textContent).toContain('Xét tuyển đầu vào Năm 1 - KSTN KTPM K21');

    // Notification ?appTab=decided & ?id=app-2
    queryClient.clear();
    navState.search = 'appTab=decided&id=app-2';
    renderNode(createElement(AdmissionCycleApplicationsView));
    await flushUi();

    expect(findTab('Hồ sơ xét tuyển').getAttribute('aria-selected')).toBe('true');
    expect(findTab('Đã duyệt').getAttribute('aria-selected')).toBe('true');
    expect(apiMocks.getReviewerApplicationDetail).toHaveBeenCalledWith('app-2');
  });

  it('supports keyboard tab navigation and never switches tabs on boundary scroll/wheel', async () => {
    renderNode(createElement(AdmissionCycleDetailView));
    await flushUi();

    const overviewTab = findTab('Thông tin đợt');
    const appsTab = findTab('Hồ sơ xét tuyển');

    act(() => {
      overviewTab.focus();
      overviewTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(appsTab.getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(appsTab);
    expect(window.location.search).toBe('?view=applications');

    // Scroll/wheel boundary events must NOT switch back to Overview
    const appsPanel = container.querySelector('#cycle-detail-panel-applications');
    expect(appsPanel).not.toBeNull();
    act(() => {
      appsPanel?.dispatchEvent(new WheelEvent('wheel', { deltaY: -400, bubbles: true }));
      appsPanel?.dispatchEvent(new Event('scroll', { bubbles: true }));
    });
    expect(appsTab.getAttribute('aria-selected')).toBe('true');

    act(() => {
      appsTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
    });
    expect(overviewTab.getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(overviewTab);
    expect(window.location.search).toBe('');
  });

  it('saves table group, filter, and page when opening an application and restores them upon return', async () => {
    navState.search = 'view=applications';
    renderNode(createElement(AdmissionCycleDetailView));
    await flushUi();

    // Switch to Đã duyệt and search 'Lan'
    act(() => {
      findTab('Đã duyệt').click();
    });
    await flushUi();

    const searchInput = container.querySelector<HTMLInputElement>(
      'input[placeholder*="MSSV"], input[type="search"]',
    );
    expect(searchInput).not.toBeNull();
    act(() => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
      setter?.call(searchInput, 'Lan');
      searchInput?.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await flushUi();

    // Open an application row -> persists return state to sessionStorage
    const appRow = container.querySelector('#cycle-detail-panel-applications tbody tr');
    expect(appRow).not.toBeNull();
    act(() => {
      appRow?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    expect(navState.push).toHaveBeenCalledWith(
      '/dashboard/admission-cycles/cycle-1/applications/app-dec-1',
    );
    const savedRaw = window.sessionStorage.getItem('cycle:returnApps:cycle-1');
    expect(savedRaw).toContain('"appListTab":"DECIDED"');
    expect(savedRaw).toContain('"searchQuery":"Lan"');

    // Unmount and re-mount back on clean cycle URL (simulating router.back() / navigation return)
    act(() => {
      root?.unmount();
    });
    root = null;
    navState.search = '';
    queryClient.clear();
    renderNode(createElement(AdmissionCycleDetailView));
    await flushUi();

    expect(findTab('Hồ sơ xét tuyển').getAttribute('aria-selected')).toBe('true');
    expect(findTab('Đã duyệt').getAttribute('aria-selected')).toBe('true');
    const restoredSearch = container.querySelector<HTMLInputElement>(
      'input[placeholder*="MSSV"], input[type="search"]',
    );
    expect(restoredSearch?.value).toBe('Lan');
  });

  it('saves and restores pagination page 2 when navigating into an application and returning', async () => {
    navState.search = 'view=applications';
    renderNode(createElement(AdmissionCycleDetailView));
    await flushUi();

    const page2Btn = container.querySelector<HTMLButtonElement>('button[aria-label="Trang 2"]');
    expect(page2Btn).not.toBeNull();
    act(() => {
      page2Btn?.click();
    });
    await flushUi();

    expect(container.textContent).toContain('Sinh viên 21');
    const rowOnPage2 = container.querySelector('#cycle-detail-panel-applications tbody tr');
    expect(rowOnPage2).not.toBeNull();
    act(() => {
      rowOnPage2?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(navState.push).toHaveBeenCalledWith(
      '/dashboard/admission-cycles/cycle-1/applications/app-21',
    );

    act(() => {
      root?.unmount();
    });
    root = null;
    navState.search = '';
    queryClient.clear();
    renderNode(createElement(AdmissionCycleDetailView));
    await flushUi();

    expect(findTab('Hồ sơ xét tuyển').getAttribute('aria-selected')).toBe('true');
    expect(
      container.querySelector('button[aria-label="Trang 2"]')?.getAttribute('aria-current'),
    ).toBe('page');
    expect(container.textContent).toContain('Sinh viên 21');
  });
});
