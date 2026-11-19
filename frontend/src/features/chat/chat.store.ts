'use client';

import { create } from 'zustand';

import { useCompanionPanelStore } from '@/features/companion-panel/stores/companion-panel.store';

import type { ChatPeer } from './types';

export interface ChatStoreState {
  isOpen: boolean;
  isMinimized: boolean;
  peer: ChatPeer | null;
  connection: 'connecting' | 'connected' | 'reconnecting';
  openChat: (peer?: ChatPeer | null) => void;
  closeChat: () => void;
  minimizeChat: () => void;
  maximizeChat: () => void;
  toggleMinimize: () => void;
  toggleChat: (peer?: ChatPeer | null) => void;
  setPeer: (peer: ChatPeer | null) => void;
}

export const useChatStore = create<ChatStoreState>()((set) => ({
  isOpen: false,
  isMinimized: false,
  peer: null,
  connection: 'connecting',
  openChat: (peer = null) => {
    useCompanionPanelStore.setState({ activeTool: 'messages', isRailHidden: false });
    set((state) => ({
      isOpen: true,
      isMinimized: false,
      peer: peer ?? state.peer,
    }));
  },
  closeChat: () => {
    if (useCompanionPanelStore.getState().activeTool === 'messages') {
      useCompanionPanelStore.setState({ activeTool: null });
    }
    set({ isOpen: false, isMinimized: false });
  },
  minimizeChat: () => set({ isMinimized: true }),
  maximizeChat: () => set({ isOpen: true, isMinimized: false }),
  toggleMinimize: () => set((state) => ({ isMinimized: !state.isMinimized })),
  toggleChat: (peer = null) => {
    const companion = useCompanionPanelStore.getState();
    const isDrawerOpen = !companion.isRailHidden && companion.activeTool === 'messages';
    const currentPeer = useChatStore.getState().peer;

    if (isDrawerOpen && (!peer || peer.id === currentPeer?.id)) {
      useCompanionPanelStore.setState({ activeTool: null });
      set({ isOpen: false, isMinimized: false });
      return;
    }

    useCompanionPanelStore.setState({ activeTool: 'messages', isRailHidden: false });
    set({ isOpen: true, isMinimized: false, peer: peer ?? currentPeer });
  },
  setPeer: (peer) => set({ peer }),
}));

export function openChat(peer: ChatPeer | null = null): void {
  useChatStore.getState().openChat(peer);
}

export function toggleChat(peer: ChatPeer | null = null): void {
  useChatStore.getState().toggleChat(peer);
}

export function closeChat(): void {
  useChatStore.getState().closeChat();
}

export function toggleMinimize(): void {
  useChatStore.getState().toggleMinimize();
}
