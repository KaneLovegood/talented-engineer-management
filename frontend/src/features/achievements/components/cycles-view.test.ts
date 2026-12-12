// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { CyclesView } from './cycles-view';

const mocks = vi.hoisted(() => ({
  getAdmissionCycle: vi.fn(),
  getAdmissionCycles: vi.fn(),
  getMyApplications: vi.fn(),
  replace: vi.fn(),
  replaceWorkspaceUrl: vi.fn(),
  stepper: vi.fn(() => null),
  warning: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mocks.replace }),
  useSearchParams: () => new URLSearchParams(window.location.search),
}));
vi.mock('@/features/auth/hooks/use-rbac', () => ({
  useRbac: () => ({ user: { id: 'student', roleCodes: ['STUDENT'] }, canRead: () => true }),
}));
vi.mock('@/features/achievements/api/achievements.api', () => ({
  getAdmissionCycle: mocks.getAdmissionCycle,
  getAdmissionCycles: mocks.getAdmissionCycles,
  getMyAchievements: async () => [],
  getMyApplications: mocks.getMyApplications,
}));
vi.mock('@/features/workspace-tabs/lib/sync-route-query', () => ({
  replaceWorkspaceUrl: mocks.replaceWorkspaceUrl,
}));
vi.mock('@/lib/notification', () => ({ notification: { warning: mocks.warning } }));
vi.mock('./admission-cycle-list', () => ({ AdmissionCycleList: () => 'Danh sách' }));
vi.mock('./student-application-stepper', () => ({ StudentApplicationStepper: mocks.stepper }));

const storageKey = 'kstn_last_active_cycle_student';
let root: Root;
let client: QueryClient;
let host: HTMLDivElement;

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getAdmissionCycles.mockResolvedValue([{ id: 'open' }]);
  mocks.getMyApplications.mockResolvedValue([]);
  mocks.getAdmissionCycle.mockResolvedValue({ id: 'open' });
  mocks.replaceWorkspaceUrl.mockImplementation((href: string) => {
    window.history.replaceState(null, '', href);
  });
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  host = document.createElement('div');
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  client.clear();
  localStorage.clear();
  window.history.replaceState(null, '', '/');
});

async function openCycles(search = '') {
  window.history.replaceState(null, '', `/dashboard/cycles${search}`);
  await act(async () => {
    root.render(createElement(QueryClientProvider, { client }, createElement(CyclesView)));
  });
}

it('ignores a stale remembered cycle without requesting it or deleting drafts', async () => {
  localStorage.setItem(storageKey, 'old');
  localStorage.setItem('kstn_draft_cache_old_student', 'draft');
  await openCycles();
  await vi.waitFor(() => expect(localStorage.getItem(storageKey)).toBeNull());
  expect(localStorage.getItem('kstn_draft_cache_old_student')).toBe('draft');
  expect(mocks.getAdmissionCycle).not.toHaveBeenCalled();
  expect(mocks.replaceWorkspaceUrl).not.toHaveBeenCalled();
});

it('restores an open cycle with a draft', async () => {
  localStorage.setItem(storageKey, 'open');
  mocks.getMyApplications.mockResolvedValue([{ cycleId: 'open', status: 'DRAFT' }]);
  await openCycles();
  await vi.waitFor(() =>
    expect(mocks.replaceWorkspaceUrl).toHaveBeenCalledWith('/dashboard/cycles?cycleId=open'),
  );
});

it('clears an explicit 404 from the workspace without retrying or mounting the form', async () => {
  localStorage.setItem(storageKey, 'old');
  mocks.getAdmissionCycle.mockRejectedValue({
    isAxiosError: true,
    response: { status: 404, data: {}, headers: {} },
  });
  await openCycles('?cycleId=old&tab=APPLY_STEPPER&step=3');
  await vi.waitFor(() => expect(mocks.warning).toHaveBeenCalled());
  expect(mocks.getAdmissionCycle).toHaveBeenCalledTimes(1);
  expect(mocks.replaceWorkspaceUrl).toHaveBeenCalledWith('/dashboard/cycles');
  expect(localStorage.getItem(storageKey)).toBeNull();
  expect(mocks.stepper).not.toHaveBeenCalled();
});

it('opens submitted history even when the cycle is no longer in the open list', async () => {
  mocks.getMyApplications.mockResolvedValue([{ cycleId: 'old', status: 'PENDING', id: 'app' }]);
  await openCycles('?cycleId=old');
  await vi.waitFor(() =>
    expect(mocks.replace).toHaveBeenCalledWith('/dashboard/applications?id=app&cycleId=old'),
  );
  expect(mocks.getAdmissionCycle).not.toHaveBeenCalled();
});
