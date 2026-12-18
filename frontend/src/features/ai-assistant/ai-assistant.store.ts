'use client';

import { create } from 'zustand';

import { useChatStore } from '@/features/chat/chat.store';
import { useCompanionPanelStore } from '@/features/companion-panel/stores/companion-panel.store';
import { syncCurrentWindowHrefToActiveTab } from '@/features/workspace-tabs/lib/sync-route-query';
import { useWorkspaceTabsStore } from '@/features/workspace-tabs/workspace-tabs.store';
import { notification } from '@/lib/notification';

import type { AiVisualGuide, AiVisualStep } from './types';

export interface AiAssistantStoreState {
  activeConversationId: string | null;
  activeTour: AiVisualGuide | null;
  autoSendPrompt: string | null;
  draftPrompt: string | null;
  isExpanded: boolean;
  isMinimized: boolean;
  isOpen: boolean;
  tourStepIndex: number;
  tourTabId: string | null;
  clearAutoSendPrompt: () => void;
  closeAi: () => void;
  minimizeAi: () => void;
  nextTourStep: () => void;
  insertTourSteps: (steps: AiVisualStep[]) => void;
  openAi: (initialPrompt?: string, options?: { autoSend?: boolean }) => void;
  prevTourStep: () => void;
  restoreAi: () => void;
  setActiveConversationId: (conversationId: string | null) => void;
  setDraftPrompt: (prompt: string | null) => void;
  setTourStepIndex: (index: number) => void;
  startNewConversation: () => void;
  startTour: (guide: AiVisualGuide, stepIndex?: number, conversationId?: string | null) => void;
  stopTour: (reopenAi?: boolean) => void;
  toggleAi: () => void;
  toggleExpanded: () => void;
}

function dismissCompetingPanels() {
  useCompanionPanelStore.getState().closeDrawer();
  const chatState = useChatStore.getState();
  if (chatState.isOpen && !chatState.isMinimized) {
    chatState.minimizeChat();
  }
}

export const useAiAssistantStore = create<AiAssistantStoreState>()((set) => ({
  activeConversationId: null,
  activeTour: null,
  autoSendPrompt: null,
  draftPrompt: null,
  isExpanded: false,
  isMinimized: false,
  isOpen: false,
  tourStepIndex: 0,
  tourTabId: null,
  clearAutoSendPrompt: () => set({ autoSendPrompt: null }),
  closeAi: () => set({ isMinimized: false, isOpen: false }),
  minimizeAi: () => set((state) => (state.isOpen ? { isMinimized: true } : state)),
  insertTourSteps: (steps) =>
    set((state) => {
      if (!state.activeTour || !steps.length) {
        return state;
      }
      const at = state.tourStepIndex + 1;
      const merged = [
        ...state.activeTour.steps.slice(0, at),
        ...steps,
        ...state.activeTour.steps.slice(at),
      ];
      return {
        activeTour: {
          ...state.activeTour,
          steps: merged.map((step, i) => ({ ...step, stepNumber: i + 1 })),
        },
        tourStepIndex: at,
      };
    }),
  nextTourStep: () =>
    set((state) => {
      if (!state.activeTour) {
        return state;
      }
      const nextIdx = state.tourStepIndex + 1;
      if (nextIdx >= state.activeTour.steps.length) {
        return { activeTour: null, tourStepIndex: 0 };
      }
      return { tourStepIndex: nextIdx };
    }),
  openAi: (initialPrompt, options) => {
    dismissCompetingPanels();
    const shouldAutoSend = Boolean(options?.autoSend && initialPrompt?.trim());
    set((state) => ({
      activeTour: null,
      autoSendPrompt: shouldAutoSend ? (initialPrompt?.trim() ?? null) : null,
      draftPrompt: shouldAutoSend ? null : (initialPrompt ?? state.draftPrompt),
      isMinimized: false,
      isOpen: true,
    }));
  },
  prevTourStep: () =>
    set((state) => ({
      tourStepIndex: Math.max(0, state.tourStepIndex - 1),
    })),
  restoreAi: () => {
    dismissCompetingPanels();
    set({ activeTour: null, isMinimized: false, isOpen: true });
  },
  setActiveConversationId: (conversationId) => set({ activeConversationId: conversationId }),
  setDraftPrompt: (prompt) => set({ draftPrompt: prompt }),
  setTourStepIndex: (index) => set({ tourStepIndex: Math.max(0, index) }),
  startNewConversation: () => set({ activeConversationId: null }),
  startTour: (guide, stepIndex = 0, conversationId) => {
    const index = Math.max(0, Math.min(stepIndex, guide.steps.length - 1));
    const step = guide.steps[index];
    if (!step) {
      return;
    }
    const workspace = useWorkspaceTabsStore.getState();
    if (!workspace.isHydrated) {
      return;
    }
    syncCurrentWindowHrefToActiveTab();
    const tab = workspace.openNewTab(step.href, {
      activate: true,
      openerTabId: workspace.activeTabId,
      insertAfterActive: true,
    });
    if (!tab) {
      notification.warning('Hãy đóng bớt tab trước khi mở hướng dẫn mới.');
      return;
    }
    dismissCompetingPanels();
    const validConversationId =
      conversationId && conversationId !== 'pending' && conversationId !== 'streaming'
        ? conversationId
        : null;
    set((state) => ({
      activeConversationId: validConversationId ?? state.activeConversationId,
      activeTour: guide,
      tourTabId: tab.id,
      isMinimized: false,
      isOpen: false,
      tourStepIndex: Math.max(0, Math.min(stepIndex, Math.max(0, guide.steps.length - 1))),
    }));
  },
  stopTour: (reopenAi = false) =>
    set({
      activeTour: null,
      isMinimized: false,
      isOpen: reopenAi,
      tourStepIndex: 0,
    }),
  toggleAi: () =>
    set((state) => {
      if (!state.isOpen || state.isMinimized) {
        dismissCompetingPanels();
        return { activeTour: null, isMinimized: false, isOpen: true };
      }
      return { activeTour: null, isMinimized: false, isOpen: false };
    }),
  toggleExpanded: () => set((state) => ({ isExpanded: !state.isExpanded })),
}));

export function openAiAssistant(initialPrompt?: string, options?: { autoSend?: boolean }): void {
  useAiAssistantStore.getState().openAi(initialPrompt, options);
}

export function closeAiAssistant(): void {
  useAiAssistantStore.getState().closeAi();
}

export function minimizeAiAssistant(): void {
  useAiAssistantStore.getState().minimizeAi();
}
