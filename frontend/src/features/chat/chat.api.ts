import { apiClient } from '@/features/auth/api/auth.api';

import type { ChatConversation, ChatHistory, ChatMessage, ChatPeer } from './types';

export async function getChatContacts(): Promise<ChatPeer[]> {
  return (await apiClient.get<ChatPeer[]>('/chat/contacts')).data;
}

export async function getConversations(): Promise<ChatConversation[]> {
  return (await apiClient.get<ChatConversation[]>('/chat/conversations')).data;
}

export async function getChatHistory(peerId: string, before?: string): Promise<ChatHistory> {
  return (
    await apiClient.get<ChatHistory>(`/chat/peers/${encodeURIComponent(peerId)}/messages`, {
      params: before ? { before } : undefined,
    })
  ).data;
}

export async function sendChatMessage(
  peerId: string,
  input: { content: string; clientMessageId: string },
): Promise<ChatMessage> {
  return (
    await apiClient.post<ChatMessage>(`/chat/peers/${encodeURIComponent(peerId)}/messages`, input)
  ).data;
}

export async function markChatRead(peerId: string, throughMessageId: string): Promise<void> {
  await apiClient.patch(`/chat/peers/${encodeURIComponent(peerId)}/read`, { throughMessageId });
}
