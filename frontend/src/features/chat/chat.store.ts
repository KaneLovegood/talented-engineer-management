'use client';

import { create } from 'zustand';

import { useCompanionPanelStore } from '@/features/companion-panel/stores/companion-panel.store';

import type { ChatPeer } from './types';

export const useChatStore = create<{
  peer: ChatPeer | null;
  connection: 'connecting' | 'connected' | 'reconnecting';
}>()(() => ({ peer: null, connection: 'connecting' }));

export function openChat(peer: ChatPeer | null = null): void {
  useChatStore.setState({ peer });
  useCompanionPanelStore.setState({ activeTool: 'messages', isRailHidden: false });
}
