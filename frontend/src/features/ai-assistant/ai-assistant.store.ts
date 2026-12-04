'use client';

import { create } from 'zustand';

import { useChatStore } from '@/features/chat/chat.store';
import { useCompanionPanelStore } from '@/features/companion-panel/stores/companion-panel.store';

import type { AiVisualGuide } from './types';

export interface AiAssistantStoreState {
  activeConversationId: string | null;
  activeTour: AiVisualGuide | null;
  autoSendPrompt: string | null;
  draftPrompt: string | null;
  isExpanded: boolean;
  isMinimized: boolean;
  isOpen: boolean;
  tourStepIndex: number;
  clearAutoSendPrompt: () => void;
  closeAi: () => void;
  minimizeAi: () => void;
  nextTourStep: () => void;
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
  clearAutoSendPrompt: () => set({ autoSendPrompt: null }),
  closeAi: () => set({ isMinimized: false, isOpen: false }),
  minimizeAi: () => set((state) => (state.isOpen ? { isMinimized: true } : state)),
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
    dismissCompetingPanels();
    const validConversationId =
      conversationId && conversationId !== 'pending' && conversationId !== 'streaming'
        ? conversationId
        : null;
    set((state) => ({
      activeConversationId: validConversationId ?? state.activeConversationId,
      activeTour: guide,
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
