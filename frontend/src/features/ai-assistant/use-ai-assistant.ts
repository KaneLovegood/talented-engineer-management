'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useAuthSessionStore } from '@/stores/auth.store';

import {
  AiStreamHttpError,
  deleteAiConversation,
  getAiAssistantStatus,
  getAiHistory,
  listAiConversations,
  sendAiMessage,
  type SendAiMessageInput,
  type StreamAiCallbacks,
  streamAiMessage,
  submitAiMessageFeedback,
} from './ai-assistant.api';
import { useAiAssistantStore } from './ai-assistant.store';

export function useAiStatus(currentPath?: string, forceEnabled = false) {
  const userId = useAuthSessionStore((state) => state.user?.id);
  const isOpen = useAiAssistantStore((state) => state.isOpen);

  return useQuery({
    enabled: Boolean(userId) && (isOpen || forceEnabled),
    queryFn: () => getAiAssistantStatus(currentPath),
    queryKey: ['ai-assistant', userId, 'status', currentPath ?? ''],
    staleTime: 60_000,
  });
}

export function useAiConversations(forceEnabled = false) {
  const userId = useAuthSessionStore((state) => state.user?.id);
  const isOpen = useAiAssistantStore((state) => state.isOpen);

  return useQuery({
    enabled: Boolean(userId) && (isOpen || forceEnabled),
    queryFn: listAiConversations,
    queryKey: ['ai-assistant', userId, 'conversations'],
    staleTime: 15_000,
  });
}

export function useAiHistory(
  conversationId: string | null,
  isFreshSession: boolean,
  forceEnabled = false,
) {
  const userId = useAuthSessionStore((state) => state.user?.id);
  const isOpen = useAiAssistantStore((state) => state.isOpen);

  return useQuery({
    enabled: Boolean(userId) && (isOpen || forceEnabled) && !isFreshSession,
    queryFn: () => getAiHistory(conversationId),
    queryKey: ['ai-assistant', userId, 'history', conversationId ?? 'latest'],
    staleTime: 10_000,
  });
}

function isAbortError(error: unknown): boolean {
  return (
    (error instanceof DOMException && error.name === 'AbortError') ||
    (error instanceof Error && error.name === 'AbortError')
  );
}

export function useSendAiMessage(
  callbacksOrOnDelta?: StreamAiCallbacks | ((delta: string) => void),
) {
  const userId = useAuthSessionStore((state) => state.user?.id);
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: SendAiMessageInput & { signal?: AbortSignal }) => {
      const { signal, ...payload } = input;
      try {
        return await streamAiMessage(payload, callbacksOrOnDelta, signal);
      } catch (error) {
        if (
          isAbortError(error) ||
          signal?.aborted ||
          (error instanceof AiStreamHttpError && error.status >= 400 && error.status < 500)
        ) {
          throw error;
        }
        return sendAiMessage(payload);
      }
    },
    networkMode: 'always',
    onSuccess: (data) => {
      useAiAssistantStore.getState().setActiveConversationId(data.conversationId);
      void queryClient.invalidateQueries({ queryKey: ['ai-assistant', userId] });
    },
  });
}

export function useSubmitAiFeedback() {
  const userId = useAuthSessionStore((state) => state.user?.id);
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: { comment?: string; messageId: string; rating: 'up' | 'down' }) =>
      submitAiMessageFeedback(input.messageId, {
        comment: input.comment,
        rating: input.rating,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['ai-assistant', userId, 'history'] });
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
