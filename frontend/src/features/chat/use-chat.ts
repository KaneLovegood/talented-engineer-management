'use client';

import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { getCurrentUser } from '@/features/auth/api/auth.api';
import { useAuthSessionStore } from '@/stores/auth.store';

import {
  getChatContacts,
  getChatHistory,
  getConversations,
  markChatRead,
  sendChatMessage,
} from './chat.api';
import { useChatStore } from './chat.store';

export function useChatContacts() {
  const userId = useAuthSessionStore((state) => state.user?.id);
  return useQuery({
    queryKey: ['chat', userId, 'contacts'],
    queryFn: getChatContacts,
    enabled: Boolean(userId),
    staleTime: 30_000,
  });
}

export function useConversations() {
  const userId = useAuthSessionStore((state) => state.user?.id);
  return useQuery({
    queryKey: ['chat', userId, 'conversations'],
    queryFn: getConversations,
    enabled: Boolean(userId),
    refetchInterval: 30_000,
  });
}

// Mount once in the dashboard shell. Each reconnect reloads durable state, so missed events are harmless.
export function useChatRealtime() {
  const userId = useAuthSessionStore((state) => state.user?.id);
  const client = useQueryClient();
  useEffect(() => {
    useChatStore.setState({ peer: null, connection: 'connecting' });
    if (!userId) {
      return;
    }
    let disposed = false;
    let source: EventSource | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => {
      void client.invalidateQueries({ queryKey: ['chat', userId] });
    };
    const connect = () => {
      if (disposed) {
        return;
      }
      source = new EventSource('/api/chat/stream', { withCredentials: true });
      source.onopen = () => {
        useChatStore.setState({ connection: 'connected' });
        refresh();
      };
      source.onmessage = () => {
        void client.invalidateQueries({ queryKey: ['chat', userId, 'conversations'] });
        void client.invalidateQueries({ queryKey: ['chat', userId, 'messages'] });
      };
      source.onerror = () => {
        source?.close();
        useChatStore.setState({ connection: 'reconnecting' });
        // HTTP 401 permanently closes native EventSource. Refresh the cookie and create a new one.
        void getCurrentUser(true)
          .catch(() => undefined)
          .finally(() => {
            if (!disposed) {
              reconnectTimer = setTimeout(connect, 3000);
            }
          });
      };
    };
    let loadHandler: (() => void) | undefined;
    if (typeof document !== 'undefined' && document.readyState !== 'complete') {
      loadHandler = () => {
        if (!disposed) {
          connect();
        }
      };
      window.addEventListener('load', loadHandler, { once: true });
    } else {
      connect();
    }
    const focus = () => {
      if (!disposed) {
        refresh();
      }
    };
    window.addEventListener('online', focus);
    window.addEventListener('focus', focus);
    return () => {
      disposed = true;
      if (loadHandler) {
        window.removeEventListener('load', loadHandler);
      }
      source?.close();
      clearTimeout(reconnectTimer);
      window.removeEventListener('online', focus);
      window.removeEventListener('focus', focus);
      useChatStore.setState({ peer: null, connection: 'connecting' });
      client.removeQueries({ queryKey: ['chat', userId] });
    };
  }, [client, userId]);
}

export function useChatThread(peerId: string) {
  const userId = useAuthSessionStore((state) => state.user?.id);
  const client = useQueryClient();
  const query = useInfiniteQuery({
    queryKey: ['chat', userId, 'messages', peerId],
    queryFn: ({ pageParam }) => getChatHistory(peerId, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    enabled: Boolean(userId),
    refetchInterval: 30_000,
  });
  const refresh = () => client.invalidateQueries({ queryKey: ['chat', userId] });
  const send = useMutation({
    networkMode: 'always',
    mutationFn: (input: { content: string; clientMessageId: string }) =>
      sendChatMessage(peerId, input),
    onSuccess: refresh,
  });
  const read = useMutation({
    networkMode: 'always',
    mutationFn: (id: string) => markChatRead(peerId, id),
    onSuccess: refresh,
  });
  return { query, send, read, userId };
}
