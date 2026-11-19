import { apiClient } from '@/features/auth/api/auth.api';

import type {
  AiConversationSummary,
  AiHistoryResponse,
  AiStatusResponse,
  SendAiMessageResponse,
} from './types';

export async function getAiAssistantStatus(): Promise<AiStatusResponse> {
  return (await apiClient.get<AiStatusResponse>('/ai-assistant/status')).data;
}

export async function listAiConversations(): Promise<AiConversationSummary[]> {
  return (await apiClient.get<AiConversationSummary[]>('/ai-assistant/conversations')).data;
}

export async function getAiHistory(conversationId?: string | null): Promise<AiHistoryResponse> {
  return (
    await apiClient.get<AiHistoryResponse>('/ai-assistant/history', {
      params: conversationId ? { conversationId } : undefined,
    })
  ).data;
}

export async function sendAiMessage(input: {
  clientMessageId: string;
  content: string;
  conversationId?: string | null;
  currentPath?: string;
}): Promise<SendAiMessageResponse> {
  return (
    await apiClient.post<SendAiMessageResponse>(
      '/ai-assistant/messages',
      {
        clientMessageId: input.clientMessageId,
        content: input.content,
        ...(input.conversationId ? { conversationId: input.conversationId } : {}),
        ...(input.currentPath ? { currentPath: input.currentPath } : {}),
      },
      { timeout: 65_000 },
    )
  ).data;
}

export async function deleteAiConversation(conversationId: string): Promise<void> {
  await apiClient.delete(`/ai-assistant/conversations/${encodeURIComponent(conversationId)}`);
}
