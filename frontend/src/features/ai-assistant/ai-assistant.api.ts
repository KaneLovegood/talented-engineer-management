import { apiClient } from '@/features/auth/api/auth.api';

import type {
  AiAdminAnalyticsResponse,
  AiChatMessage,
  AiConversationSummary,
  AiHistoryResponse,
  AiPlaygroundResponse,
  AiStatusResponse,
  AiStreamStatusEvent,
  SendAiMessageResponse,
} from './types';

export class AiStreamHttpError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'AiStreamHttpError';
    this.status = status;
  }
}

export interface SendAiMessageInput {
  clientMessageId: string;
  content: string;
  conversationId?: string | null;
  currentPath?: string;
}

export interface StreamAiCallbacks {
  onDelta?: (delta: string) => void;
  onStatus?: (status: AiStreamStatusEvent) => void;
}

export async function getAiAssistantStatus(currentPath?: string): Promise<AiStatusResponse> {
  return (
    await apiClient.get<AiStatusResponse>('/ai-assistant/status', {
      params: currentPath ? { currentPath } : undefined,
    })
  ).data;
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

export async function sendAiMessage(input: SendAiMessageInput): Promise<SendAiMessageResponse> {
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

async function openAiStreamFetch(
  input: SendAiMessageInput,
  signal?: AbortSignal,
): Promise<Response> {
  const doFetch = () =>
    fetch('/api/ai-assistant/messages/stream', {
      body: JSON.stringify({
        clientMessageId: input.clientMessageId,
        content: input.content,
        ...(input.conversationId ? { conversationId: input.conversationId } : {}),
        ...(input.currentPath ? { currentPath: input.currentPath } : {}),
      }),
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      method: 'POST',
      signal,
    });

  const first = await doFetch();
  if (first.status !== 401) {
    return first;
  }

  // Trigger apiClient's cross-tab refresh-token interceptor once on expired access token
  await apiClient.get('/auth/me');
  return doFetch();
}

export async function streamAiMessage(
  input: SendAiMessageInput,
  callbacksOrOnDelta?: StreamAiCallbacks | ((delta: string) => void),
  signal?: AbortSignal,
): Promise<SendAiMessageResponse> {
  const callbacks: StreamAiCallbacks =
    typeof callbacksOrOnDelta === 'function'
      ? { onDelta: callbacksOrOnDelta }
      : (callbacksOrOnDelta ?? {});

  const res = await openAiStreamFetch(input, signal);

  if (!res.ok) {
    const rawText = await res.text().catch(() => '');
    let parsedMessage = rawText;
    try {
      const parsed = JSON.parse(rawText) as { message?: string | string[] };
      if (Array.isArray(parsed.message)) {
        parsedMessage = parsed.message[0] ?? rawText;
      } else if (typeof parsed.message === 'string') {
        parsedMessage = parsed.message;
      }
    } catch {
      // Plain text error body
    }
    throw new AiStreamHttpError(res.status, parsedMessage || `Lỗi máy chủ (${res.status})`);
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
          | { label: string; stage: AiStreamStatusEvent['stage']; type: 'status' }
          | { response: SendAiMessageResponse; type: 'done' }
          | { message: string; type: 'error' };

        if (payload.type === 'delta' && payload.delta) {
          callbacks.onDelta?.(payload.delta);
        } else if (payload.type === 'status' && payload.label) {
          callbacks.onStatus?.({ label: payload.label, stage: payload.stage });
        } else if (payload.type === 'done' && payload.response) {
          finalResponse = payload.response;
        } else if (payload.type === 'error') {
          throw new AiStreamHttpError(500, payload.message || 'Lỗi khi xử lý tin nhắn');
        }
      } catch (err) {
        if (
          err instanceof AiStreamHttpError ||
          (err instanceof Error && !err.message.includes('JSON'))
        ) {
          throw err;
        }
      }
    }
  }

  if (!finalResponse) {
    if (signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }
    return sendAiMessage(input);
  }

  return finalResponse;
}

export async function submitAiMessageFeedback(
  messageId: string,
  payload: { comment?: string; rating: 'up' | 'down' },
): Promise<AiChatMessage> {
  return (
    await apiClient.post<AiChatMessage>(
      `/ai-assistant/messages/${encodeURIComponent(messageId)}/feedback`,
      payload,
    )
  ).data;
}

export async function deleteAiConversation(conversationId: string): Promise<void> {
  await apiClient.delete(`/ai-assistant/conversations/${encodeURIComponent(conversationId)}`);
}

export async function getAiAdminAnalytics(): Promise<AiAdminAnalyticsResponse> {
  return (await apiClient.get<AiAdminAnalyticsResponse>('/ai-assistant/admin/analytics')).data;
}

export async function clearAiAdminCache(): Promise<{ cleared: boolean; version: number }> {
  return (
    await apiClient.post<{ cleared: boolean; version: number }>('/ai-assistant/admin/cache/clear')
  ).data;
}

export async function runAiAdminPlayground(payload: {
  audience: 'STUDENT' | 'STAFF';
  currentPath?: string;
  query: string;
  runLlm?: boolean;
}): Promise<AiPlaygroundResponse> {
  return (
    await apiClient.post<AiPlaygroundResponse>('/ai-assistant/admin/playground', payload, {
      timeout: 65_000,
    })
  ).data;
}
