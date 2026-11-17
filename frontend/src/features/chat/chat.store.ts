'use client';

import { create } from 'zustand';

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
  openChat: (peer = null) =>
    set((state) => ({
      isOpen: true,
      isMinimized: false,
      peer: peer ?? state.peer,
    })),
  closeChat: () => set({ isOpen: false, isMinimized: false }),
  minimizeChat: () => set({ isMinimized: true }),
  maximizeChat: () => set({ isOpen: true, isMinimized: false }),
  toggleMinimize: () => set((state) => ({ isMinimized: !state.isMinimized })),
  toggleChat: (peer = null) =>
    set((state) => {
      if (!state.isOpen) {
        return { isOpen: true, isMinimized: false, peer: peer ?? state.peer };
      }
      if (state.isMinimized) {
        return { isMinimized: false, peer: peer ?? state.peer };
      }
      if (peer && peer.id !== state.peer?.id) {
        return { peer, isMinimized: false };
      }
      return { isOpen: false };
    }),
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
