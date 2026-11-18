'use client';

import { create } from 'zustand';

import {
  clearWorkspaceSessionStorage,
  getOrCreateBrowserSessionId,
  loadWorkspaceSessionState,
  saveWorkspaceSessionState,
} from './lib/browser-session-storage';
import { resolveWorkspaceRouteMeta } from './lib/route-meta';
import {
  MAX_WORKSPACE_TABS,
  type WorkspaceFormKey,
  type WorkspacePersistedState,
  type WorkspaceTab,
} from './types';

export interface OpenNewTabOptions {
  activate?: boolean;
  openerTabId?: string | null;
  insertAfterActive?: boolean;
}

export interface WorkspaceTabsStoreState {
  userId: string | null;
  browserSessionId: string;
  tabs: WorkspaceTab[];
  activeTabId: string;
  drafts: WorkspacePersistedState['drafts'];
  isHydrated: boolean;
  hydrateForUser: (userId: string, initialHref: string) => void;
  syncActiveTabRoute: (href: string) => void;
  openNewTab: (href: string, options?: OpenNewTabOptions) => WorkspaceTab | null;
  activateTab: (tabId: string) => string | null;
  closeTab: (tabId: string) => { closed: boolean; nextHref: string | null };
  reorderTab: (fromTabId: string, toTabId: string) => void;
  setTabCustomTitle: (tabId: string, title: string) => void;
  setFormDraft: (tabId: string, formKey: WorkspaceFormKey, data: unknown) => void;
  clearFormDraft: (tabId: string, formKey: WorkspaceFormKey) => void;
  resetOnLogout: (userId?: string | null) => void;
}

function makeTabId(): string {
  return (
    globalThis.crypto?.randomUUID?.() ??
    `tab-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  );
}

function createTabObject(href: string, openerTabId: string | null = null): WorkspaceTab {
  const safeHref = href || '/dashboard';
  const meta = resolveWorkspaceRouteMeta(safeHref);
  return {
    id: makeTabId(),
    href: safeHref,
    title: meta.title,
    iconKey: meta.iconKey,
    openerTabId,
  };
}

function persistState(state: {
  userId: string | null;
  browserSessionId: string;
  activeTabId: string;
  tabs: WorkspaceTab[];
  drafts: WorkspacePersistedState['drafts'];
}): void {
  if (!state.userId || !state.browserSessionId) {
    return;
  }
  saveWorkspaceSessionState(state.userId, {
    browserSessionId: state.browserSessionId,
    activeTabId: state.activeTabId,
    tabs: state.tabs,
    drafts: state.drafts,
  });
}

export const useWorkspaceTabsStore = create<WorkspaceTabsStoreState>()((set, get) => ({
  userId: null,
  browserSessionId: '',
  tabs: [],
  activeTabId: '',
  drafts: {},
  isHydrated: false,

  hydrateForUser: (userId, initialHref) => {
    if (!userId) {
      return;
    }
    const current = get();
    if (current.isHydrated && current.userId === userId && current.tabs.length > 0) {
      return;
    }

    const saved = loadWorkspaceSessionState(userId);
    if (saved && saved.tabs.length > 0) {
      const validActiveId = saved.tabs.some((tab) => tab.id === saved.activeTabId)
        ? saved.activeTabId
        : saved.tabs[0].id;

      set({
        userId,
        browserSessionId: saved.browserSessionId,
        tabs: saved.tabs,
        activeTabId: validActiveId,
        drafts: saved.drafts ?? {},
        isHydrated: true,
      });
      return;
    }

    const browserSessionId = getOrCreateBrowserSessionId();
    const firstTab = createTabObject(initialHref || '/dashboard', null);
    const nextState = {
      userId,
      browserSessionId,
      tabs: [firstTab],
      activeTabId: firstTab.id,
      drafts: {},
      isHydrated: true,
    };

    set(nextState);
    persistState(nextState);
  },

  syncActiveTabRoute: (href) => {
    const state = get();
    if (!state.isHydrated || state.tabs.length === 0) {
      return;
    }

    const targetIndex = state.tabs.findIndex((tab) => tab.id === state.activeTabId);
    if (targetIndex === -1) {
      return;
    }

    const activeTab = state.tabs[targetIndex];
    if (activeTab.href === href) {
      return;
    }

    const meta = resolveWorkspaceRouteMeta(href);
    const updatedTab: WorkspaceTab = {
      ...activeTab,
      href,
      title: meta.title,
      iconKey: meta.iconKey,
      customTitle: undefined,
    };

    const nextTabs = state.tabs.map((tab, index) => (index === targetIndex ? updatedTab : tab));
    set({ tabs: nextTabs });
    persistState({ ...state, tabs: nextTabs });
  },

  openNewTab: (href, options) => {
    const state = get();
    if (state.tabs.length >= MAX_WORKSPACE_TABS) {
      return null;
    }

    const openerTabId = options?.openerTabId !== undefined ? options.openerTabId : null;
    const newTab = createTabObject(href, openerTabId);

    let nextTabs: WorkspaceTab[];
    if (options?.insertAfterActive) {
      const activeIndex = state.tabs.findIndex((tab) => tab.id === state.activeTabId);
      if (activeIndex >= 0) {
        nextTabs = [
          ...state.tabs.slice(0, activeIndex + 1),
          newTab,
          ...state.tabs.slice(activeIndex + 1),
        ];
      } else {
        nextTabs = [...state.tabs, newTab];
      }
    } else {
      nextTabs = [...state.tabs, newTab];
    }

    const nextActiveTabId = options?.activate === false ? state.activeTabId : newTab.id;
    set({ tabs: nextTabs, activeTabId: nextActiveTabId });
    persistState({ ...state, tabs: nextTabs, activeTabId: nextActiveTabId });

    return newTab;
  },

  activateTab: (tabId) => {
    const state = get();
    const target = state.tabs.find((tab) => tab.id === tabId);
    if (!target) {
      return null;
    }
    if (state.activeTabId !== tabId) {
      set({ activeTabId: tabId });
      persistState({ ...state, activeTabId: tabId });
    }
    return target.href;
  },

  closeTab: (tabId) => {
    const state = get();
    if (state.tabs.length <= 1) {
      return { closed: false, nextHref: null };
    }

    const closingIndex = state.tabs.findIndex((tab) => tab.id === tabId);
    if (closingIndex === -1) {
      return { closed: false, nextHref: null };
    }

    const closingTab = state.tabs[closingIndex];
    const remainingTabs = state.tabs.filter((tab) => tab.id !== tabId);
    const nextDrafts = { ...state.drafts };
    delete nextDrafts[tabId];

    if (state.activeTabId !== tabId) {
      set({ tabs: remainingTabs, drafts: nextDrafts });
      persistState({ ...state, tabs: remainingTabs, drafts: nextDrafts });
      return { closed: true, nextHref: null };
    }

    const parentTab = closingTab.openerTabId
      ? remainingTabs.find((tab) => tab.id === closingTab.openerTabId)
      : undefined;
    const fallbackTab =
      remainingTabs[closingIndex] ?? remainingTabs[closingIndex - 1] ?? remainingTabs[0];
    const nextActiveTab = parentTab ?? fallbackTab;

    set({
      tabs: remainingTabs,
      activeTabId: nextActiveTab.id,
      drafts: nextDrafts,
    });
    persistState({
      ...state,
      tabs: remainingTabs,
      activeTabId: nextActiveTab.id,
      drafts: nextDrafts,
    });

    return { closed: true, nextHref: nextActiveTab.href };
  },

  reorderTab: (fromTabId, toTabId) => {
    const state = get();
    if (!fromTabId || !toTabId || fromTabId === toTabId) {
      return;
    }
    const fromIndex = state.tabs.findIndex((tab) => tab.id === fromTabId);
    const toIndex = state.tabs.findIndex((tab) => tab.id === toTabId);
    if (fromIndex === -1 || toIndex === -1) {
      return;
    }

    const nextTabs = [...state.tabs];
    const [movedTab] = nextTabs.splice(fromIndex, 1);
    nextTabs.splice(toIndex, 0, movedTab);

    set({ tabs: nextTabs });
    persistState({ ...state, tabs: nextTabs });
  },

  setTabCustomTitle: (tabId, title) => {
    const state = get();
    const trimmed = title.trim();
    const target = state.tabs.find((tab) => tab.id === tabId);
    if (!target) {
      return;
    }
    const nextCustomTitle = trimmed || undefined;
    if (target.customTitle === nextCustomTitle) {
      return;
    }

    const nextTabs = state.tabs.map((tab) =>
      tab.id === tabId ? { ...tab, customTitle: nextCustomTitle } : tab,
    );
    set({ tabs: nextTabs });
    persistState({ ...state, tabs: nextTabs });
  },

  setFormDraft: (tabId, formKey, data) => {
    const state = get();
    if (!tabId) {
      return;
    }
    const nextTabDrafts = {
      ...(state.drafts[tabId] ?? {}),
      [formKey]: data,
    };
    const nextDrafts = {
      ...state.drafts,
      [tabId]: nextTabDrafts,
    };
    set({ drafts: nextDrafts });
    persistState({ ...state, drafts: nextDrafts });
  },

  clearFormDraft: (tabId, formKey) => {
    const state = get();
    const existingTabDrafts = state.drafts[tabId];
    if (!tabId || !existingTabDrafts || !(formKey in existingTabDrafts)) {
      return;
    }

    const nextTabDrafts = { ...existingTabDrafts };
    delete nextTabDrafts[formKey];

    const nextDrafts = { ...state.drafts };
    if (Object.keys(nextTabDrafts).length === 0) {
      delete nextDrafts[tabId];
    } else {
      nextDrafts[tabId] = nextTabDrafts;
    }

    set({ drafts: nextDrafts });
    persistState({ ...state, drafts: nextDrafts });
  },

  resetOnLogout: (userId) => {
    const targetUserId = userId ?? get().userId;
    clearWorkspaceSessionStorage(targetUserId);
    set({
      userId: null,
      browserSessionId: '',
      tabs: [],
      activeTabId: '',
      drafts: {},
      isHydrated: false,
    });
  },
}));
