'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { getApiErrorMessage } from '@/lib/api-error';
import { notification } from '@/lib/notification';
import { useAuthSessionStore } from '@/stores/auth.store';

import {
  AiStreamHttpError,
  confirmAiPersonalAction,
  type ConfirmAiPersonalActionInput,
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
import type { AiChatMessage, AiHistoryResponse } from './types';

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

function appendUniqueMessages(
  existing: AiChatMessage[],
  incoming: AiChatMessage[],
): AiChatMessage[] {
  const result = [...existing];
  for (const msg of incoming) {
    const idx = result.findIndex((item) => item.id === msg.id);
    if (idx >= 0) {
      result[idx] = msg;
    } else {
      result.push(msg);
    }
  }
  return result;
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
      const incoming = [data.userMessage, data.assistantMessage];
      const convKey = ['ai-assistant', userId, 'history', data.conversationId];
      const latestKey = ['ai-assistant', userId, 'history', 'latest'];

      const mergeHistory = (prev: AiHistoryResponse | undefined): AiHistoryResponse => {
        const baseMessages =
          prev && prev.conversationId === data.conversationId ? prev.messages : [];
        return {
          conversationId: data.conversationId,
          messages: appendUniqueMessages(baseMessages, incoming),
        };
      };

      // Synchronously inject finalized messages BEFORE clearing optimistic/streaming UI -> zero flicker!
      queryClient.setQueryData<AiHistoryResponse>(convKey, mergeHistory);
      queryClient.setQueryData<AiHistoryResponse>(latestKey, mergeHistory);

      useAiAssistantStore.getState().setActiveConversationId(data.conversationId);
      void queryClient.invalidateQueries({
        queryKey: ['ai-assistant', userId, 'conversations'],
      });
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
    onMutate: async (input) => {
      const optimisticFeedback = {
        comment: input.comment ?? null,
        rating: input.rating,
        updatedAt: new Date().toISOString(),
      };
      queryClient.setQueriesData<AiHistoryResponse>(
        { queryKey: ['ai-assistant', userId, 'history'] },
        (prev) => {
          if (!prev) {
            return prev;
          }
          return {
            ...prev,
            messages: prev.messages.map((msg) =>
              msg.id === input.messageId ? { ...msg, feedback: optimisticFeedback } : msg,
            ),
          };
        },
      );
    },
    onSuccess: (updatedMsg) => {
      queryClient.setQueriesData<AiHistoryResponse>(
        { queryKey: ['ai-assistant', userId, 'history'] },
        (prev) => {
          if (!prev) {
            return prev;
          }
          return {
            ...prev,
            messages: prev.messages.map((msg) => (msg.id === updatedMsg.id ? updatedMsg : msg)),
          };
        },
      );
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

export function useConfirmAiAction() {
  const userId = useAuthSessionStore((state) => state.user?.id);
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: ConfirmAiPersonalActionInput) => confirmAiPersonalAction(input),
    onError: (error) => {
      notification.error(
        getApiErrorMessage(error, { fallback: 'Không thể tạo mục cá nhân. Vui lòng thử lại.' }),
      );
    },
    onSuccess: (res) => {
      queryClient.setQueriesData<AiHistoryResponse>(
        { queryKey: ['ai-assistant', userId, 'history'] },
        (prev) => {
          if (!prev) {
            return prev;
          }
          return {
            ...prev,
            messages: prev.messages.map((msg) => (msg.id === res.message.id ? res.message : msg)),
          };
        },
      );
      void queryClient.invalidateQueries({ queryKey: ['companion'] });
      notification.success(
        res.type === 'CREATE_TASK' ? 'Đã thêm vào Nhiệm vụ cá nhân.' : 'Đã thêm vào Lịch cá nhân.',
      );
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
