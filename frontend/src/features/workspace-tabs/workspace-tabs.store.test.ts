import { beforeEach, describe, expect, it } from 'vitest';

import { loadWorkspaceSessionState } from './lib/browser-session-storage';
import { hasActiveDraftForTab } from './lib/route-meta';
import { MAX_WORKSPACE_TABS, WORKSPACE_SESSION_COOKIE } from './types';
import { useWorkspaceTabsStore } from './workspace-tabs.store';

function resetAll() {
  useWorkspaceTabsStore.getState().resetOnLogout();
  window.localStorage.clear();
  document.cookie = `${WORKSPACE_SESSION_COOKIE}=; path=/; Max-Age=0; SameSite=Lax`;
}

describe('workspace-tabs.store', () => {
  beforeEach(() => {
    resetAll();
  });

  it('hydrates single initial tab when no persisted browser session exists and restores on re-hydrate', () => {
    useWorkspaceTabsStore.getState().hydrateForUser('user-1', '/dashboard/programs');

    const initialState = useWorkspaceTabsStore.getState();
    expect(initialState.isHydrated).toBe(true);
    expect(initialState.tabs).toHaveLength(1);
    expect(initialState.tabs[0].href).toBe('/dashboard/programs');
    expect(initialState.activeTabId).toBe(initialState.tabs[0].id);

    useWorkspaceTabsStore.getState().openNewTab('/dashboard/admission-cycles');
    const savedBeforeReload = useWorkspaceTabsStore.getState().tabs;

    // Simulate closing and reopening app in the same browser session without resetOnLogout
    useWorkspaceTabsStore.setState({
      userId: null,
      browserSessionId: '',
      tabs: [],
      activeTabId: '',
      drafts: {},
      isHydrated: false,
    });

    useWorkspaceTabsStore.getState().hydrateForUser('user-1', '/dashboard/programs');
    expect(useWorkspaceTabsStore.getState().tabs).toEqual(savedBeforeReload);
  });

  it('syncActiveTabRoute updates href/title/iconKey and clears previous customTitle when href changes', () => {
    useWorkspaceTabsStore.getState().hydrateForUser('user-1', '/dashboard/programs');
    const tabId = useWorkspaceTabsStore.getState().activeTabId;

    useWorkspaceTabsStore.getState().setTabCustomTitle(tabId, 'Chương trình K21');
    expect(useWorkspaceTabsStore.getState().tabs[0].customTitle).toBe('Chương trình K21');

    useWorkspaceTabsStore.getState().syncActiveTabRoute('/dashboard/admission-cycles');
    const updated = useWorkspaceTabsStore.getState().tabs[0];
    expect(updated.href).toBe('/dashboard/admission-cycles');
    expect(updated.title).toBe('Đợt xét duyệt');
    expect(updated.customTitle).toBeUndefined();
  });

  it('openNewTab inserts right after active tab when insertAfterActive is true and enforces MAX_WORKSPACE_TABS (8)', () => {
    useWorkspaceTabsStore.getState().hydrateForUser('user-1', '/dashboard/programs');
    const firstId = useWorkspaceTabsStore.getState().activeTabId;

    const third = useWorkspaceTabsStore.getState().openNewTab('/dashboard/templates');
    useWorkspaceTabsStore.getState().activateTab(firstId);

    const middle = useWorkspaceTabsStore.getState().openNewTab('/dashboard/scoring', {
      activate: true,
      openerTabId: firstId,
      insertAfterActive: true,
    });

    expect(middle).not.toBeNull();
    expect(useWorkspaceTabsStore.getState().tabs.map((t) => t.id)).toEqual([
      firstId,
      middle!.id,
      third!.id,
    ]);

    while (useWorkspaceTabsStore.getState().tabs.length < MAX_WORKSPACE_TABS) {
      useWorkspaceTabsStore.getState().openNewTab('/dashboard/users');
    }
    expect(useWorkspaceTabsStore.getState().tabs).toHaveLength(MAX_WORKSPACE_TABS);
    expect(useWorkspaceTabsStore.getState().openNewTab('/dashboard/permissions')).toBeNull();
  });

  it('closeTab refuses to close the last remaining tab', () => {
    useWorkspaceTabsStore.getState().hydrateForUser('user-1', '/dashboard/programs');
    const onlyId = useWorkspaceTabsStore.getState().activeTabId;

    const result = useWorkspaceTabsStore.getState().closeTab(onlyId);
    expect(result).toEqual({ closed: false, nextHref: null });
    expect(useWorkspaceTabsStore.getState().tabs).toHaveLength(1);
  });

  it('closeTab navigates back to openerTabId when parent tab still exists, and falls back to adjacent tab if parent was closed', () => {
    useWorkspaceTabsStore.getState().hydrateForUser('user-1', '/dashboard/admission-cycles/new');
    const parentTabId = useWorkspaceTabsStore.getState().activeTabId;

    const siblingTab = useWorkspaceTabsStore.getState().openNewTab('/dashboard/users');
    useWorkspaceTabsStore.getState().activateTab(parentTabId);

    const childTab = useWorkspaceTabsStore
      .getState()
      .openNewTab('/dashboard/scoring?action=create', {
        activate: true,
        openerTabId: parentTabId,
        insertAfterActive: true,
      });

    const closeChildRes = useWorkspaceTabsStore.getState().closeTab(childTab!.id);
    expect(closeChildRes).toEqual({
      closed: true,
      nextHref: '/dashboard/admission-cycles/new',
    });
    expect(useWorkspaceTabsStore.getState().activeTabId).toBe(parentTabId);

    // Open another child, close parent first, then close child -> should fallback to siblingTab
    const child2 = useWorkspaceTabsStore.getState().openNewTab('/dashboard/templates/new', {
      activate: true,
      openerTabId: parentTabId,
      insertAfterActive: true,
    });
    useWorkspaceTabsStore.getState().closeTab(parentTabId);
    const closeChild2Res = useWorkspaceTabsStore.getState().closeTab(child2!.id);
    expect(closeChild2Res).toEqual({
      closed: true,
      nextHref: '/dashboard/users',
    });
    expect(useWorkspaceTabsStore.getState().activeTabId).toBe(siblingTab!.id);
  });

  it('closeTab deletes drafts[tabId] and persists updated state; resetOnLogout clears store and storage', () => {
    useWorkspaceTabsStore.getState().hydrateForUser('user-1', '/dashboard/programs');
    const child = useWorkspaceTabsStore
      .getState()
      .openNewTab('/dashboard/admission-cycles/new', { activate: true });

    useWorkspaceTabsStore.getState().setFormDraft(child!.id, 'admission-cycle-create', {
      name: 'Đợt tuyển 2026',
    });
    expect(useWorkspaceTabsStore.getState().drafts[child!.id]).toBeDefined();

    useWorkspaceTabsStore.getState().closeTab(child!.id);
    expect(useWorkspaceTabsStore.getState().drafts[child!.id]).toBeUndefined();
    expect(loadWorkspaceSessionState('user-1')?.drafts[child!.id]).toBeUndefined();

    useWorkspaceTabsStore.getState().resetOnLogout('user-1');
    expect(useWorkspaceTabsStore.getState().isHydrated).toBe(false);
    expect(useWorkspaceTabsStore.getState().tabs).toEqual([]);
    expect(loadWorkspaceSessionState('user-1')).toBeNull();
  });

  it('setFormDraft and clearFormDraft update store drafts and switch hasActiveDraftForTab cleanly', () => {
    useWorkspaceTabsStore.getState().hydrateForUser('user-1', '/dashboard/admission-cycles/new');
    const tabId = useWorkspaceTabsStore.getState().activeTabId;

    useWorkspaceTabsStore.getState().setFormDraft(tabId, 'admission-cycle-create', { name: 'K21' });
    let tab = useWorkspaceTabsStore.getState().tabs[0];
    expect(hasActiveDraftForTab(tab, useWorkspaceTabsStore.getState().drafts)).toBe(true);

    // Navigating the same tab to a non-create list hides the active draft indicator without wiping draft data
    useWorkspaceTabsStore.getState().syncActiveTabRoute('/dashboard/admission-cycles');
    tab = useWorkspaceTabsStore.getState().tabs[0];
    expect(hasActiveDraftForTab(tab, useWorkspaceTabsStore.getState().drafts)).toBe(false);
    expect(useWorkspaceTabsStore.getState().drafts[tabId]?.['admission-cycle-create']).toEqual({
      name: 'K21',
    });

    useWorkspaceTabsStore.getState().syncActiveTabRoute('/dashboard/admission-cycles/new');
    useWorkspaceTabsStore.getState().clearFormDraft(tabId, 'admission-cycle-create');
    tab = useWorkspaceTabsStore.getState().tabs[0];
    expect(hasActiveDraftForTab(tab, useWorkspaceTabsStore.getState().drafts)).toBe(false);
  });

  it('reorderTab moves a tab to the target tab position and persists the order', () => {
    useWorkspaceTabsStore.getState().hydrateForUser('user-1', '/dashboard/programs');
    const tab1 = useWorkspaceTabsStore.getState().tabs[0];
    const tab2 = useWorkspaceTabsStore.getState().openNewTab('/dashboard/admission-cycles')!;
    const tab3 = useWorkspaceTabsStore.getState().openNewTab('/dashboard/scoring')!;

    useWorkspaceTabsStore.getState().reorderTab(tab3.id, tab1.id);

    expect(useWorkspaceTabsStore.getState().tabs.map((t) => t.id)).toEqual([
      tab3.id,
      tab1.id,
      tab2.id,
    ]);
    expect(loadWorkspaceSessionState('user-1')?.tabs.map((t) => t.id)).toEqual([
      tab3.id,
      tab1.id,
      tab2.id,
    ]);
  });
});
