import type { AiTokenUsage } from './ai-assistant.types';
import { clampTemperature } from './ai-provider-config.helper';
import { sanitizeStreamingDelta } from './ai-security-guard';

export const DEFAULT_OLLAMA_KEEP_ALIVE = '120m';
export const DEFAULT_OLLAMA_NUM_CTX = 2048;
export const EXTENDED_OLLAMA_NUM_CTX = 4096;

const LONG_PROMPT_CHAR_THRESHOLD = 4800;
const DEFAULT_WARMUP_TIMEOUT_MS = 30_000;

export interface StreamChatMessage {
  content: string;
  images?: string[];
  role: 'system' | 'user' | 'assistant';
}

export interface StreamOllamaParams {
  baseUrl: string;
  keepAlive?: string;
  maxTokens: number;
  messages: StreamChatMessage[];
  model: string;
  numCtx?: number;
  numThread?: number | string;
  onDelta?: (delta: string) => void;
  signal?: AbortSignal;
  temperature?: number;
  timeoutMs: number;
}

export interface WarmupOllamaParams {
  baseUrl: string;
  keepAlive?: string;
  model: string;
  numCtx?: number;
  numThread?: number | string;
  timeoutMs?: number;
}

interface OllamaRunnerOptions {
  num_ctx: number;
  num_thread?: number;
}

interface OllamaChatFrame {
  eval_count?: number;
  message?: { content?: string };
  prompt_eval_count?: number;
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

function resolveKeepAlive(raw?: string): string {
  const trimmed = raw?.trim();
  if (trimmed) {
    return trimmed;
  }
  return DEFAULT_OLLAMA_KEEP_ALIVE;
}

function parsePositiveIntValue(raw?: number | string): number | undefined {
  if (raw === undefined || raw === null) {
    return undefined;
  }
  if (typeof raw === 'string' && raw.trim() === '') {
    return undefined;
  }
  const parsed = Number(raw);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : undefined;
}

function buildOllamaRunnerOptions(params: {
  numCtx?: number | string;
  numThread?: number | string;
}): OllamaRunnerOptions {
  const options: OllamaRunnerOptions = {
    num_ctx: parsePositiveIntValue(params.numCtx) ?? DEFAULT_OLLAMA_NUM_CTX,
  };
  const numThread = parsePositiveIntValue(params.numThread);
  if (numThread !== undefined) {
    options.num_thread = numThread;
  }
  return options;
}

function resolveChatNumCtx(messages: StreamChatMessage[], baseNumCtx?: number): number {
  const base = parsePositiveIntValue(baseNumCtx) ?? DEFAULT_OLLAMA_NUM_CTX;
  let totalChars = 0;
  let hasImages = false;

  for (const message of messages) {
    totalChars += message.content.length;
    if (message.images?.length) {
      hasImages = true;
    }
  }

  if (hasImages || totalChars > LONG_PROMPT_CHAR_THRESHOLD) {
    return Math.max(base, EXTENDED_OLLAMA_NUM_CTX);
  }
  return base;
}

function extractOllamaUsage(frame: OllamaChatFrame): AiTokenUsage | undefined {
  const promptTokens = frame.prompt_eval_count ?? 0;
  const completionTokens = frame.eval_count ?? 0;
  if (promptTokens + completionTokens <= 0) {
    return undefined;
  }
  return {
    completionTokens,
    promptTokens,
    totalTokens: promptTokens + completionTokens,
  };
}

async function readOllamaNdjsonStream(
  body: ReadableStream<Uint8Array>,
  onDelta: ((delta: string) => void) | undefined,
  resetTimeout: () => void,
): Promise<{ content: string; usage?: AiTokenUsage }> {
  const reader = body.getReader();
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
      const parsed = JSON.parse(trimmed) as OllamaChatFrame;
      const delta = sanitizeStreamingDelta(parsed.message?.content ?? '');
      if (delta) {
        fullContent += delta;
        onDelta?.(delta);
      }
      const frameUsage = extractOllamaUsage(parsed);
      if (frameUsage) {
        usage = frameUsage;
      }
    } catch {
      // Ignore partial NDJSON frame
    }
  };

  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      resetTimeout();
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';
      lines.forEach(handleFrame);
    }

    buffer += decoder.decode();
    if (buffer.trim()) {
      handleFrame(buffer);
    }

    return { content: fullContent.trim(), usage };
  } finally {
    reader.releaseLock?.();
  }
}

export async function warmupOllamaModel(params: WarmupOllamaParams): Promise<boolean> {
  const url = normalizeOllamaChatUrl(params.baseUrl);
  const timeoutMs =
    typeof params.timeoutMs === 'number' && params.timeoutMs > 0
      ? params.timeoutMs
      : DEFAULT_WARMUP_TIMEOUT_MS;
  const runnerOptions = buildOllamaRunnerOptions({
    numCtx: params.numCtx,
    numThread: params.numThread,
  });

  try {
    const res = await fetch(url, {
      body: JSON.stringify({
        keep_alive: resolveKeepAlive(params.keepAlive),
        messages: [],
        model: params.model,
        options: runnerOptions,
        stream: false,
      }),
      headers: { 'Content-Type': 'application/json' },
      method: 'POST',
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (typeof res.body?.cancel === 'function') {
      try {
        await res.body.cancel();
      } catch {
        // Ignore stream cancellation errors after warmup
      }
    }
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
  const effectiveNumCtx = resolveChatNumCtx(params.messages, params.numCtx);
  const runnerOptions = buildOllamaRunnerOptions({
    numCtx: effectiveNumCtx,
    numThread: params.numThread,
  });

  try {
    const res = await fetch(url, {
      body: JSON.stringify({
        keep_alive: resolveKeepAlive(params.keepAlive),
        messages: params.messages,
        model: params.model,
        options: {
          ...runnerOptions,
          num_predict: params.maxTokens,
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
      const json = (await res.json()) as OllamaChatFrame;
      return {
        content: (json.message?.content ?? '').trim(),
        usage: extractOllamaUsage(json),
      };
    }

    if (!res.body) {
      throw new Error('Ollama returned an empty stream body');
    }

    const streamed = await readOllamaNdjsonStream(res.body, params.onDelta, reset);
    return streamed;
  } finally {
    cleanup();
  }
}
