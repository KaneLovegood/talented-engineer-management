'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useAuthSessionStore } from '@/stores/auth.store';

import {
  deleteAiConversation,
  getAiAssistantStatus,
  getAiHistory,
  listAiConversations,
  sendAiMessage,
  streamAiMessage,
} from './ai-assistant.api';
import { useAiAssistantStore } from './ai-assistant.store';

export function useAiStatus() {
  const userId = useAuthSessionStore((state) => state.user?.id);
  const isOpen = useAiAssistantStore((state) => state.isOpen);

  return useQuery({
    enabled: Boolean(userId) && isOpen,
    queryFn: getAiAssistantStatus,
    queryKey: ['ai-assistant', userId, 'status'],
    staleTime: 60_000,
  });
}

export function useAiConversations() {
  const userId = useAuthSessionStore((state) => state.user?.id);
  const isOpen = useAiAssistantStore((state) => state.isOpen);

  return useQuery({
    enabled: Boolean(userId) && isOpen,
    queryFn: listAiConversations,
    queryKey: ['ai-assistant', userId, 'conversations'],
    staleTime: 15_000,
  });
}

export function useAiHistory(conversationId: string | null, isFreshSession: boolean) {
  const userId = useAuthSessionStore((state) => state.user?.id);
  const isOpen = useAiAssistantStore((state) => state.isOpen);

  return useQuery({
    enabled: Boolean(userId) && isOpen && !isFreshSession,
    queryFn: () => getAiHistory(conversationId),
    queryKey: ['ai-assistant', userId, 'history', conversationId ?? 'latest'],
    staleTime: 10_000,
  });
}

export function useSendAiMessage(onDelta?: (delta: string) => void) {
  const userId = useAuthSessionStore((state) => state.user?.id);
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: {
      clientMessageId: string;
      content: string;
      conversationId?: string | null;
      currentPath?: string;
    }) => streamAiMessage(input, onDelta).catch(() => sendAiMessage(input)),
    networkMode: 'always',
    onSuccess: (data) => {
      useAiAssistantStore.getState().setActiveConversationId(data.conversationId);
      void queryClient.invalidateQueries({ queryKey: ['ai-assistant', userId] });
    },
  });
}

export function useDeleteAiConversation() {
  const userId = useAuthSessionStore((state) => state.user?.id);
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: deleteAiConversation,
    networkMode: 'always',
    onSuccess: (_data, deletedConversationId) => {
      const state = useAiAssistantStore.getState();
      if (state.activeConversationId === deletedConversationId) {
        state.startNewConversation();
      }
      void queryClient.invalidateQueries({ queryKey: ['ai-assistant', userId] });
    },
  });
}

export function subscribeToViewport(listener: () => void) {
  const media = window.matchMedia('(max-width: 1023px)');
  media.addEventListener('change', listener);
  return () => media.removeEventListener('change', listener);
}

export function isMobileViewport(): boolean {
  return window.matchMedia('(max-width: 1023px)').matches;
}
