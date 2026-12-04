import type { AppRouterInstance } from 'next/dist/shared/lib/app-router-context.shared-runtime';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { resolveStackedBackTab } from '@/features/workspace-tabs/lib/stacked-tab';
import { MAX_WORKSPACE_TABS } from '@/features/workspace-tabs/types';
import { useWorkspaceTabsStore } from '@/features/workspace-tabs/workspace-tabs.store';
import { notification } from '@/lib/notification';

import { openDraftCycleInWorkspaceTab } from './program-create-utils';

vi.mock('@/lib/notification', () => ({
  notification: {
    error: vi.fn(),
    info: vi.fn(),
    success: vi.fn(),
    warning: vi.fn(),
  },
}));

function createMockRouter() {
  const push = vi.fn();
  const refresh = vi.fn();
  return {
    push,
    refresh,
    router: { push, refresh } as unknown as AppRouterInstance,
  };
}

describe('openDraftCycleInWorkspaceTab', () => {
  beforeEach(() => {
    useWorkspaceTabsStore.getState().resetOnLogout();
    vi.clearAllMocks();
  });

  it('switches the current tab to the created program and opens the draft cycle in a new child tab', () => {
    useWorkspaceTabsStore.getState().hydrateForUser('user-1', '/dashboard/programs/new');
    const programTabId = useWorkspaceTabsStore.getState().activeTabId;
    const siblingTab = useWorkspaceTabsStore.getState().openNewTab('/dashboard/users', {
      activate: false,
    });
    const { push, refresh, router } = createMockRouter();

    openDraftCycleInWorkspaceTab({
      cycleEditHref: '/dashboard/admission-cycles/cycle-1/edit',
      programDetailHref: '/dashboard/programs/prog-1',
      router,
    });

    const state = useWorkspaceTabsStore.getState();
    expect(state.tabs).toHaveLength(3);
    expect(state.tabs[0]).toMatchObject({
      href: '/dashboard/programs/prog-1',
      id: programTabId,
      title: 'Chi tiết chương trình',
    });
    expect(state.tabs[1]).toMatchObject({
      href: '/dashboard/admission-cycles/cycle-1/edit',
      openerTabId: programTabId,
      title: 'Chỉnh sửa đợt xét tuyển',
    });
    expect(state.tabs[2]?.id).toBe(siblingTab?.id);
    expect(state.activeTabId).toBe(state.tabs[1]?.id);

    // Stacked peek and closing the cycle tab both return directly to the program tab.
    expect(resolveStackedBackTab(state.tabs, state.activeTabId, state.drafts)?.id).toBe(
      programTabId,
    );
    const closeResult = useWorkspaceTabsStore.getState().closeTab(state.activeTabId);
    expect(closeResult).toEqual({
      closed: true,
      nextHref: '/dashboard/programs/prog-1',
    });

    expect(push).toHaveBeenCalledWith('/dashboard/admission-cycles/cycle-1/edit');
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(notification.warning).not.toHaveBeenCalled();
  });

  it('warns and navigates in the current tab when MAX_WORKSPACE_TABS is already open', () => {
    useWorkspaceTabsStore.getState().hydrateForUser('user-1', '/dashboard/programs/new');
    while (useWorkspaceTabsStore.getState().tabs.length < MAX_WORKSPACE_TABS) {
      useWorkspaceTabsStore.getState().openNewTab('/dashboard/users', { activate: false });
    }
    const { push, refresh, router } = createMockRouter();

    openDraftCycleInWorkspaceTab({
      cycleEditHref: '/dashboard/admission-cycles/cycle-2/edit',
      programDetailHref: '/dashboard/programs/prog-2',
      router,
    });

    expect(useWorkspaceTabsStore.getState().tabs).toHaveLength(MAX_WORKSPACE_TABS);
    expect(notification.warning).toHaveBeenCalledTimes(1);
    expect(push).toHaveBeenCalledWith('/dashboard/admission-cycles/cycle-2/edit');
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('falls back to router navigation when workspace tabs are not hydrated', () => {
    const { push, refresh, router } = createMockRouter();

    openDraftCycleInWorkspaceTab({
      cycleEditHref: '/dashboard/admission-cycles/cycle-3/edit',
      programDetailHref: '/dashboard/programs/prog-3',
      router,
    });

    expect(useWorkspaceTabsStore.getState().tabs).toEqual([]);
    expect(push).toHaveBeenCalledWith('/dashboard/admission-cycles/cycle-3/edit');
    expect(refresh).toHaveBeenCalledTimes(1);
  });
});
