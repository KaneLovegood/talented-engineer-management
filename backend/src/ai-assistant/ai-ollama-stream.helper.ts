import type { AiTokenUsage } from './ai-assistant.types';
import { clampTemperature } from './ai-provider-config.helper';
import { sanitizeStreamingDelta } from './ai-security-guard';

export interface StreamChatMessage {
  content: string;
  images?: string[];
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

export function createIdleAbortController(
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

export async function runOllamaNativeChat(
  params: StreamOllamaParams,
): Promise<{ content: string; usage?: AiTokenUsage }> {
  const url = normalizeOllamaChatUrl(params.baseUrl);
  const isStreaming = Boolean(params.onDelta);
  const { cleanup, controller, reset } = createIdleAbortController(params.timeoutMs, params.signal);
  const safeTemperature = clampTemperature(params.temperature, 0.15);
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
      const json = (await res.json()) as {
        eval_count?: number;
        message?: { content?: string };
        prompt_eval_count?: number;
      };
      const promptTokens = json.prompt_eval_count ?? 0;
      const completionTokens = json.eval_count ?? 0;
      return {
        content: (json.message?.content ?? '').trim(),
        usage:
          promptTokens + completionTokens > 0
            ? { completionTokens, promptTokens, totalTokens: promptTokens + completionTokens }
            : undefined,
      };
    }

    if (!res.body) {
      throw new Error('Ollama returned an empty stream body');
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let fullContent = '';
    let usage: AiTokenUsage | undefined;

    const handleFrame = (rawLine: string) => {
      const trimmed = rawLine.trim();
      if (!trimmed) {
        return;
      }
      try {
        const parsed = JSON.parse(trimmed) as {
          eval_count?: number;
          message?: { content?: string };
          prompt_eval_count?: number;
        };
        const delta = sanitizeStreamingDelta(parsed.message?.content ?? '');
        if (delta) {
          fullContent += delta;
          params.onDelta?.(delta);
        }
        if (parsed.prompt_eval_count || parsed.eval_count) {
          const promptTokens = parsed.prompt_eval_count ?? 0;
          const completionTokens = parsed.eval_count ?? 0;
          usage = { completionTokens, promptTokens, totalTokens: promptTokens + completionTokens };
        }
      } catch {
        // Ignore partial NDJSON frame
      }
    };

    for (;;) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      reset();
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';
      lines.forEach(handleFrame);
    }

    if (buffer.trim()) {
      handleFrame(buffer);
    }

    return { content: fullContent.trim(), usage };
  } finally {
    cleanup();
  }
}
