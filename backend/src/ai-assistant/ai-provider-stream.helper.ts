import type { ConfigService } from '@nestjs/config';

import type { AiProviderKind } from './ai-assistant.types';

export interface ProviderCandidate {
  apiKey?: string;
  baseUrl: string;
  label: string;
  model: string;
  provider: Exclude<AiProviderKind, 'local-fallback'>;
}

export const DEFAULT_AI_MODELS: Record<Exclude<AiProviderKind, 'local-fallback'>, string> = {
  gemini: 'gemini-2.5-flash',
  groq: 'llama-3.3-70b-versatile',
  ollama: 'qwen2.5:7b',
  'openai-compatible': 'gpt-4o-mini',
  openrouter: 'meta-llama/llama-3.3-70b-instruct:free',
};

export const DEFAULT_PROVIDER_LABEL = 'Trợ lý ảo của hệ thống';

export function buildConfiguredProviderCandidates(
  configService: ConfigService,
): ProviderCandidate[] {
  const overrideModel = configService.get<string>('AI_MODEL');
  const geminiKey = configService.get<string>('GEMINI_API_KEY');
  const groqKey = configService.get<string>('GROQ_API_KEY');
  const openrouterKey = configService.get<string>('OPENROUTER_API_KEY');
  const customBaseUrl = configService.get<string>('AI_BASE_URL');
  const customApiKey = configService.get<string>('AI_API_KEY');
  const ollamaUrl = configService.get<string>('OLLAMA_BASE_URL');
  const ollamaModel = configService.get<string>('OLLAMA_MODEL') || DEFAULT_AI_MODELS.ollama;

  const candidates: ProviderCandidate[] = [];
  if (geminiKey) {
    candidates.push({
      apiKey: geminiKey,
      baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
      label: DEFAULT_PROVIDER_LABEL,
      model: overrideModel || DEFAULT_AI_MODELS.gemini,
      provider: 'gemini',
    });
  }
  if (groqKey) {
    candidates.push({
      apiKey: groqKey,
      baseUrl: 'https://api.groq.com/openai/v1',
      label: DEFAULT_PROVIDER_LABEL,
      model: overrideModel || DEFAULT_AI_MODELS.groq,
      provider: 'groq',
    });
  }
  if (openrouterKey) {
    candidates.push({
      apiKey: openrouterKey,
      baseUrl: 'https://openrouter.ai/api/v1',
      label: DEFAULT_PROVIDER_LABEL,
      model: overrideModel || DEFAULT_AI_MODELS.openrouter,
      provider: 'openrouter',
    });
  }
  if (customBaseUrl) {
    candidates.push({
      apiKey: customApiKey,
      baseUrl: customBaseUrl,
      label: DEFAULT_PROVIDER_LABEL,
      model: overrideModel || DEFAULT_AI_MODELS['openai-compatible'],
      provider: 'openai-compatible',
    });
  }
  if (ollamaUrl) {
    candidates.push({
      baseUrl: ollamaUrl,
      label: DEFAULT_PROVIDER_LABEL,
      model: overrideModel || ollamaModel,
      provider: 'ollama',
    });
  }
  return candidates;
}

export function safeJsonParseObject(raw: string | undefined): Record<string, unknown> {
  if (!raw?.trim()) {
    return {};
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

export function normalizeChatCompletionsUrl(baseUrl: string): string {
  const trimmed = baseUrl.replace(/\/+$/, '');
  if (trimmed.endsWith('/chat/completions')) {
    return trimmed;
  }
  return trimmed.endsWith('/v1') ? `${trimmed}/chat/completions` : `${trimmed}/v1/chat/completions`;
}

export function clampTemperature(value: number | undefined, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.max(0, Math.min(1, value))
    : fallback;
}

export interface StreamChatMessage {
  content: string;
  role: 'system' | 'user' | 'assistant';
}

export interface StreamOllamaParams {
  baseUrl: string;
  maxTokens: number;
  messages: StreamChatMessage[];
  model: string;
  numThread?: number;
  onDelta?: (delta: string) => void;
  signal?: AbortSignal;
  temperature?: number;
  timeoutMs: number;
}

function createIdleAbortController(
  timeoutMs: number,
  externalSignal?: AbortSignal,
): { cleanup: () => void; controller: AbortController; reset: () => void } {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | null = null;

  const abortOnTimeout = () => {
    controller.abort(new Error('The operation was aborted due to timeout'));
  };

  const reset = () => {
    if (timer) {
      clearTimeout(timer);
    }
    timer = setTimeout(abortOnTimeout, timeoutMs);
  };

  const onExternalAbort = () => {
    controller.abort(externalSignal?.reason ?? new Error('Client disconnected'));
  };

  if (externalSignal) {
    if (externalSignal.aborted) {
      onExternalAbort();
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  reset();

  return {
    cleanup: () => {
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
      if (externalSignal) {
        externalSignal.removeEventListener('abort', onExternalAbort);
      }
    },
    controller,
    reset,
  };
}

function normalizeOllamaChatUrl(baseUrl: string): string {
  const trimmed = baseUrl.replace(/\/+$/, '');
  if (trimmed.endsWith('/api/chat')) {
    return trimmed;
  }
  const withoutV1 = trimmed.replace(/\/v1(\/chat\/completions)?$/, '');
  return `${withoutV1}/api/chat`;
}

export async function warmupOllamaModel(params: {
  baseUrl: string;
  model: string;
  timeoutMs?: number;
}): Promise<boolean> {
  const url = normalizeOllamaChatUrl(params.baseUrl);
  try {
    const res = await fetch(url, {
      body: JSON.stringify({
        keep_alive: '60m',
        messages: [],
        model: params.model,
        stream: false,
      }),
      headers: { 'Content-Type': 'application/json' },
      method: 'POST',
      signal: AbortSignal.timeout(params.timeoutMs ?? 20_000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function runOllamaNativeChat(params: StreamOllamaParams): Promise<string> {
  const url = normalizeOllamaChatUrl(params.baseUrl);
  const isStreaming = Boolean(params.onDelta);
  const { cleanup, controller, reset } = createIdleAbortController(params.timeoutMs, params.signal);
  const safeTemperature =
    typeof params.temperature === 'number' && Number.isFinite(params.temperature)
      ? Math.max(0, Math.min(1, params.temperature))
      : 0.15;
  const safeThreads =
    typeof params.numThread === 'number' &&
    Number.isInteger(params.numThread) &&
    params.numThread > 0
      ? params.numThread
      : 2;

  try {
    const res = await fetch(url, {
      body: JSON.stringify({
        keep_alive: '60m',
        messages: params.messages,
        model: params.model,
        options: {
          num_ctx: 4096,
          num_predict: params.maxTokens,
          num_thread: safeThreads,
          repeat_penalty: 1.08,
          temperature: safeTemperature,
          top_k: 25,
          top_p: 0.85,
        },
        stream: isStreaming,
      }),
      headers: { 'Content-Type': 'application/json' },
      method: 'POST',
      signal: controller.signal,
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`HTTP ${res.status}: ${errText.slice(0, 220)}`);
    }

    if (!isStreaming) {
      const json = (await res.json()) as { message?: { content?: string } };
      return (json.message?.content ?? '').trim();
    }

    if (!res.body) {
      throw new Error('Ollama returned an empty stream body');
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let fullContent = '';

    for (;;) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      reset();
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) {
          continue;
        }
        try {
          const parsed = JSON.parse(trimmed) as {
            done?: boolean;
            message?: { content?: string };
          };
          const delta = parsed.message?.content ?? '';
          if (delta) {
            fullContent += delta;
            params.onDelta?.(delta);
          }
        } catch {
          // Ignore partial NDJSON frame
        }
      }
    }

    const trailing = buffer.trim();
    if (trailing) {
      try {
        const parsed = JSON.parse(trailing) as { message?: { content?: string } };
        const delta = parsed.message?.content ?? '';
        if (delta) {
          fullContent += delta;
          params.onDelta?.(delta);
        }
      } catch {
        // Ignore malformed trailing line
      }
    }

    return fullContent.trim();
  } finally {
    cleanup();
  }
}
