// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { MAX_WORKSPACE_TABS } from '@/features/workspace-tabs/types';
import { useWorkspaceTabsStore } from '@/features/workspace-tabs/workspace-tabs.store';

import { useAiAssistantStore } from './ai-assistant.store';
import type { AiVisualGuide } from './types';

vi.mock('@/features/chat/chat.store', () => ({
  useChatStore: { getState: () => ({ isOpen: false }) },
}));
vi.mock('@/features/companion-panel/stores/companion-panel.store', () => ({
  useCompanionPanelStore: { getState: () => ({ closeDrawer: vi.fn() }) },
}));
vi.mock('@/lib/notification', () => ({ notification: { warning: vi.fn() } }));

const guide: AiVisualGuide = {
  diagramId: '',
  summary: '',
  title: 'Programs',
  topic: 'manage_program',
  steps: [
    {
      title: 'Programs',
      description: '',
      hotspotLabel: '',
      href: '/dashboard/programs',
      targetArea: 'main',
      stepNumber: 1,
    },
  ],
};

beforeEach(() => {
  useWorkspaceTabsStore.getState().resetOnLogout();
  useAiAssistantStore.getState().stopTour();
  window.history.replaceState(null, '', '/dashboard/programs?search=existing');
  useWorkspaceTabsStore.getState().hydrateForUser('tour-test', window.location.pathname);
});

describe('tour workspace isolation', () => {
  it('opens and selects a new tab while preserving the original route and drafts', () => {
    const previous = useWorkspaceTabsStore.getState().activeTabId;
    useWorkspaceTabsStore.getState().setFormDraft(previous, 'program-edit', { name: 'Unsaved' });
    useAiAssistantStore.getState().startTour(guide);
    const workspace = useWorkspaceTabsStore.getState();
    expect(workspace.tabs).toHaveLength(2);
    expect(workspace.activeTabId).not.toBe(previous);
    expect(workspace.tabs.find((tab) => tab.id === previous)?.href).toBe(
      '/dashboard/programs?search=existing',
    );
    expect(workspace.tabs.find((tab) => tab.id === workspace.activeTabId)?.openerTabId).toBe(
      previous,
    );
    expect(useAiAssistantStore.getState().tourTabId).toBe(workspace.activeTabId);
    expect(workspace.drafts[previous]['program-edit']).toEqual({ name: 'Unsaved' });
    useAiAssistantStore.getState().nextTourStep();
    expect(workspace.tabs).toHaveLength(2);
  });

  it('does not replace the active tab or start a tour when the tab limit is reached', () => {
    while (useWorkspaceTabsStore.getState().tabs.length < MAX_WORKSPACE_TABS) {
      useWorkspaceTabsStore.getState().openNewTab('/dashboard');
    }
    const previous = useWorkspaceTabsStore.getState().activeTabId;
    useAiAssistantStore.getState().startTour(guide);
    expect(useWorkspaceTabsStore.getState().activeTabId).toBe(previous);
    expect(useAiAssistantStore.getState().activeTour).toBeNull();
  });
});
