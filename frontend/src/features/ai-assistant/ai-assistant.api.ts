import { apiClient } from '@/features/auth/api/auth.api';
import type {
  AssistantOrchestrationConfig,
  AssistantProviderConfig,
  AssistantProviderKind,
} from '@/features/system-config/types/system-config.types';

import type {
  AiAdminAnalyticsResponse,
  AiAgentHealthCheckResponse,
  AiChatMessage,
  AiConversationSummary,
  AiDiscoveredModel,
  AiEvalRunResponse,
  AiHistoryResponse,
  AiImageAttachmentInput,
  AiPlaygroundResponse,
  AiProviderTestResult,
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
  attachment?: AiImageAttachmentInput;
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

type AiStreamEventPayload =
  | { delta: string; type: 'delta' }
  | { label: string; stage: AiStreamStatusEvent['stage']; type: 'status' }
  | { response: SendAiMessageResponse; type: 'done' }
  | { message: string; type: 'error' };

function createAbortError(): DOMException {
  return new DOMException('Aborted', 'AbortError');
}

function isAbortError(error: unknown): boolean {
  return (
    (error instanceof DOMException && error.name === 'AbortError') ||
    (error instanceof Error && error.name === 'AbortError')
  );
}

function buildSendMessageBody(input: SendAiMessageInput) {
  return {
    ...(input.attachment ? { attachment: input.attachment } : {}),
    clientMessageId: input.clientMessageId,
    content: input.content,
    ...(input.conversationId ? { conversationId: input.conversationId } : {}),
    ...(input.currentPath ? { currentPath: input.currentPath } : {}),
  };
}

export async function sendAiMessage(
  input: SendAiMessageInput,
  signal?: AbortSignal,
): Promise<SendAiMessageResponse> {
  return (
    await apiClient.post<SendAiMessageResponse>(
      '/ai-assistant/messages',
      buildSendMessageBody(input),
      { signal, timeout: 65_000 },
    )
  ).data;
}

async function openAiStreamFetch(
  input: SendAiMessageInput,
  signal?: AbortSignal,
): Promise<Response> {
  if (signal?.aborted) {
    throw createAbortError();
  }

  const serializedBody = JSON.stringify(buildSendMessageBody(input));
  const doFetch = () =>
    fetch('/api/ai-assistant/messages/stream', {
      body: serializedBody,
      cache: 'no-store',
      credentials: 'same-origin',
      headers: {
        Accept: 'text/event-stream',
        'Content-Type': 'application/json',
      },
      method: 'POST',
      signal,
    });

  const first = await doFetch();
  if (first.status !== 401) {
    return first;
  }

  void first.body?.cancel().catch(() => undefined);

  // Trigger apiClient's cross-tab refresh-token interceptor once on expired access token
  await apiClient.get('/auth/me', { signal });
  if (signal?.aborted) {
    throw createAbortError();
  }
  return doFetch();
}

export async function streamAiMessage(
  input: SendAiMessageInput,
  callbacksOrOnDelta?: StreamAiCallbacks | ((delta: string) => void),
  signal?: AbortSignal,
): Promise<SendAiMessageResponse> {
  if (signal?.aborted) {
    throw createAbortError();
  }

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
  let streamCompleted = false;

  const processSseLine = (line: string) => {
    const trimmed = line.trim();
    if (!trimmed.startsWith('data:')) {
      return;
    }
    const jsonStr = trimmed.slice(5).trim();
    if (!jsonStr) {
      return;
    }

    let payload: AiStreamEventPayload;
    try {
      payload = JSON.parse(jsonStr) as AiStreamEventPayload;
    } catch {
      return;
    }

    if (payload.type === 'delta' && payload.delta) {
      callbacks.onDelta?.(payload.delta);
    } else if (payload.type === 'status' && payload.label) {
      callbacks.onStatus?.({ label: payload.label, stage: payload.stage });
    } else if (payload.type === 'done' && payload.response) {
      finalResponse = payload.response;
    } else if (payload.type === 'error') {
      throw new AiStreamHttpError(500, payload.message || 'Lỗi khi xử lý tin nhắn');
    }
  };

  const handleAbort = () => {
    void reader.cancel().catch(() => undefined);
  };

  if (signal) {
    if (signal.aborted) {
      handleAbort();
      try {
        reader.releaseLock();
      } catch {
        // Already released
      }
      throw createAbortError();
    }
    signal.addEventListener('abort', handleAbort, { once: true });
  }

  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (signal?.aborted) {
        throw createAbortError();
      }
      if (done) {
        streamCompleted = true;
        break;
      }
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() ?? '';

      for (const line of lines) {
        processSseLine(line);
      }
    }

    // Flush any remaining UTF-8 bytes and trailing SSE line without a terminating newline
    const trailing = buffer + decoder.decode();
    if (trailing.trim()) {
      for (const line of trailing.split(/\r?\n/)) {
        processSseLine(line);
      }
    }
  } catch (error) {
    if (signal?.aborted || isAbortError(error)) {
      throw createAbortError();
    }
    throw error;
  } finally {
    signal?.removeEventListener('abort', handleAbort);
    if (!streamCompleted) {
      void reader
        .cancel()
        .catch(() => undefined)
        .finally(() => {
          try {
            reader.releaseLock();
          } catch {
            // Lock already released
          }
        });
    } else {
      try {
        reader.releaseLock();
      } catch {
        // Lock already released
      }
    }
  }

  if (!finalResponse) {
    if (signal?.aborted) {
      throw createAbortError();
    }
    return sendAiMessage(input, signal);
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

export async function testAiAdminProvider(payload: {
  apiKey?: string;
  baseUrl: string;
  existingProviderId?: string;
  model: string;
  provider: AssistantProviderKind;
}): Promise<AiProviderTestResult> {
  return (
    await apiClient.post<AiProviderTestResult>('/ai-assistant/admin/providers/test', payload, {
      timeout: 25_000,
    })
  ).data;
}

export async function listAiAdminProviderModels(payload: {
  apiKey?: string;
  baseUrl?: string;
  existingProviderId?: string;
  provider: AssistantProviderKind;
}): Promise<{ models: AiDiscoveredModel[]; provider: string }> {
  return (
    await apiClient.post<{ models: AiDiscoveredModel[]; provider: string }>(
      '/ai-assistant/admin/providers/models',
      payload,
      { timeout: 20_000 },
    )
  ).data;
}

export async function runAiAdminHealthCheck(payload?: {
  draftOrchestration?: Partial<AssistantOrchestrationConfig>;
  draftProviders?: AssistantProviderConfig[];
}): Promise<AiAgentHealthCheckResponse> {
  return (
    await apiClient.post<AiAgentHealthCheckResponse>(
      '/ai-assistant/admin/health-check',
      payload ?? {},
      { timeout: 35_000 },
    )
  ).data;
}

export interface ConfirmAiPersonalActionInput {
  dueDate?: string;
  endTime?: string;
  location?: string;
  messageId: string;
  startTime?: string;
  title: string;
  type: 'CREATE_TASK' | 'CREATE_CALENDAR_EVENT';
}

export async function confirmAiPersonalAction(
  payload: ConfirmAiPersonalActionInput,
): Promise<{ createdId: string; message: AiChatMessage; type: string }> {
  return (
    await apiClient.post<{ createdId: string; message: AiChatMessage; type: string }>(
      '/ai-assistant/actions/confirm',
      payload,
    )
  ).data;
}

export async function runAiAdminEvalSuite(payload?: {
  runLlm?: boolean;
}): Promise<AiEvalRunResponse> {
  return (
    await apiClient.post<AiEvalRunResponse>('/ai-assistant/admin/eval', payload ?? {}, {
      timeout: 180_000,
    })
  ).data;
}
