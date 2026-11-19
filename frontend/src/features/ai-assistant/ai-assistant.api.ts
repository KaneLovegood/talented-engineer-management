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

export async function streamAiMessage(
  input: {
    clientMessageId: string;
    content: string;
    conversationId?: string | null;
    currentPath?: string;
  },
  onDelta?: (delta: string) => void,
  signal?: AbortSignal,
): Promise<SendAiMessageResponse> {
  const res = await fetch('/api/ai-assistant/messages/stream', {
    body: JSON.stringify({
      clientMessageId: input.clientMessageId,
      content: input.content,
      ...(input.conversationId ? { conversationId: input.conversationId } : {}),
      ...(input.currentPath ? { currentPath: input.currentPath } : {}),
    }),
    headers: { 'Content-Type': 'application/json' },
    method: 'POST',
    signal,
  });

  if (!res.ok) {
    const errorText = await res.text().catch(() => '');
    throw new Error(errorText || `Lỗi máy chủ (${res.status})`);
  }

  if (!res.body) {
    throw new Error('Không nhận được luồng phản hồi từ máy chủ.');
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let finalResponse: SendAiMessageResponse | null = null;

  for (;;) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data:')) {
        continue;
      }
      const jsonStr = trimmed.slice(5).trim();
      if (!jsonStr) {
        continue;
      }
      try {
        const payload = JSON.parse(jsonStr) as
          | { delta: string; type: 'delta' }
          | { response: SendAiMessageResponse; type: 'done' }
          | { message: string; type: 'error' };

        if (payload.type === 'delta' && payload.delta) {
          onDelta?.(payload.delta);
        } else if (payload.type === 'done' && payload.response) {
          finalResponse = payload.response;
        } else if (payload.type === 'error') {
          throw new Error(payload.message || 'Lỗi khi xử lý tin nhắn');
        }
      } catch (err) {
        if (err instanceof Error && !err.message.includes('JSON')) {
          throw err;
        }
      }
    }
  }

  if (!finalResponse) {
    return sendAiMessage(input);
  }

  return finalResponse;
}

export async function deleteAiConversation(conversationId: string): Promise<void> {
  await apiClient.delete(`/ai-assistant/conversations/${encodeURIComponent(conversationId)}`);
}
