import {
  clampTemperature,
  type GeminiContent,
  type GeminiPart,
  normalizeChatCompletionsUrl,
  type OpenAiMessage,
  type OpenAiToolCall,
  type ProviderCandidate,
} from './ai-provider-config.helper';
import { sanitizeStreamingDelta } from './ai-security-guard';

export {
  buildConfiguredProviderCandidates,
  clampTemperature,
  DEFAULT_AI_MODELS,
  DEFAULT_PROVIDER_LABEL,
  type GeminiContent,
  type GeminiPart,
  isModelCompatibleWithProvider,
  normalizeChatCompletionsUrl,
  type OpenAiMessage,
  type OpenAiToolCall,
  type ProviderCandidate,
  safeJsonParseObject,
} from './ai-provider-config.helper';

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

export async function runOllamaNativeChat(params: StreamOllamaParams): Promise<string> {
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

    const handleFrame = (rawLine: string) => {
      const trimmed = rawLine.trim();
      if (!trimmed) {
        return;
      }
      try {
        const parsed = JSON.parse(trimmed) as { message?: { content?: string } };
        const delta = sanitizeStreamingDelta(parsed.message?.content ?? '');
        if (delta) {
          fullContent += delta;
          params.onDelta?.(delta);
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

    return fullContent.trim();
  } finally {
    cleanup();
  }
}

export async function streamGeminiTurn(params: {
  candidate: ProviderCandidate;
  contents: GeminiContent[];
  onDelta?: (delta: string) => void;
  signal?: AbortSignal;
  systemPrompt: string;
  temperature?: number;
  timeoutMs: number;
  tools?: Array<{ functionDeclarations: unknown[] }>;
}): Promise<{
  functionCalls: Array<NonNullable<GeminiPart['functionCall']>>;
  modelParts: GeminiPart[];
  text: string;
}> {
  const { candidate, contents, onDelta, signal, systemPrompt, temperature, timeoutMs, tools } =
    params;
  const { cleanup, controller, reset } = createIdleAbortController(timeoutMs, signal);
  const url = `${candidate.baseUrl}/models/${encodeURIComponent(candidate.model)}:streamGenerateContent?alt=sse`;

  try {
    const res = await fetch(url, {
      body: JSON.stringify({
        contents,
        generationConfig: {
          maxOutputTokens: 1600,
          temperature: clampTemperature(temperature, 0.2),
          topP: 0.85,
        },
        systemInstruction: { parts: [{ text: systemPrompt }] },
        ...(tools ? { tools } : {}),
      }),
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': candidate.apiKey ?? '',
      },
      method: 'POST',
      signal: controller.signal,
    });

    if (!res.ok) {
      const errorText = await res.text();
      throw new Error(`HTTP ${res.status}: ${errorText.slice(0, 220)}`);
    }
    if (!res.body) {
      throw new Error('Gemini stream returned empty body');
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    const modelParts: GeminiPart[] = [];
    const functionCalls: Array<NonNullable<GeminiPart['functionCall']>> = [];
    let fullText = '';

    const processLine = (line: string) => {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data:')) {
        return;
      }
      const jsonStr = trimmed.slice(5).trim();
      if (!jsonStr || jsonStr === '[DONE]') {
        return;
      }
      try {
        const chunk = JSON.parse(jsonStr) as {
          candidates?: Array<{ content?: { parts?: GeminiPart[] } }>;
        };
        const parts = chunk.candidates?.[0]?.content?.parts ?? [];
        for (const part of parts) {
          modelParts.push(part);
          if (part.functionCall) {
            functionCalls.push(part.functionCall);
          } else if (part.text) {
            const safeDelta = sanitizeStreamingDelta(part.text);
            if (safeDelta) {
              fullText += safeDelta;
              onDelta?.(safeDelta);
            }
          }
        }
      } catch {
        // Ignore partial SSE chunk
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
      lines.forEach(processLine);
    }

    if (buffer.trim()) {
      processLine(buffer);
    }

    return { functionCalls, modelParts, text: fullText.trim() };
  } finally {
    cleanup();
  }
}

export async function streamOpenAiTurn(params: {
  candidate: ProviderCandidate;
  headers: Record<string, string>;
  maxTokens: number;
  messages: OpenAiMessage[];
  onDelta?: (delta: string) => void;
  signal?: AbortSignal;
  temperature?: number;
  timeoutMs: number;
  tools?: unknown[];
}): Promise<{ content: string; toolCalls: OpenAiToolCall[] }> {
  const {
    candidate,
    headers,
    maxTokens,
    messages,
    onDelta,
    signal,
    temperature,
    timeoutMs,
    tools,
  } = params;
  const { cleanup, controller, reset } = createIdleAbortController(timeoutMs, signal);
  const url = normalizeChatCompletionsUrl(candidate.baseUrl);

  try {
    const res = await fetch(url, {
      body: JSON.stringify({
        max_tokens: maxTokens,
        messages,
        model: candidate.model,
        stream: true,
        temperature: clampTemperature(temperature, 0.2),
        top_p: 0.85,
        ...(tools?.length ? { tool_choice: 'auto', tools } : {}),
      }),
      headers,
      method: 'POST',
      signal: controller.signal,
    });

    if (!res.ok) {
      const errorText = await res.text();
      throw new Error(`HTTP ${res.status}: ${errorText.slice(0, 220)}`);
    }
    if (!res.body) {
      throw new Error('OpenAI-compatible stream returned empty body');
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let fullContent = '';
    const toolCallMap = new Map<number, { arguments: string; id: string; name: string }>();

    const processLine = (line: string) => {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data:')) {
        return;
      }
      const jsonStr = trimmed.slice(5).trim();
      if (!jsonStr || jsonStr === '[DONE]') {
        return;
      }
      try {
        const parsed = JSON.parse(jsonStr) as {
          choices?: Array<{
            delta?: {
              content?: string | null;
              tool_calls?: Array<{
                function?: { arguments?: string; name?: string };
                id?: string;
                index?: number;
              }>;
            };
          }>;
        };
        const delta = parsed.choices?.[0]?.delta;
        if (delta?.content) {
          const safeDelta = sanitizeStreamingDelta(delta.content);
          if (safeDelta) {
            fullContent += safeDelta;
            onDelta?.(safeDelta);
          }
        }
        if (delta?.tool_calls?.length) {
          for (const tc of delta.tool_calls) {
            const idx = tc.index ?? 0;
            const entry = toolCallMap.get(idx) ?? { arguments: '', id: '', name: '' };
            if (tc.id) {
              entry.id = tc.id;
            }
            if (tc.function?.name) {
              entry.name += tc.function.name;
            }
            if (tc.function?.arguments) {
              entry.arguments += tc.function.arguments;
            }
            toolCallMap.set(idx, entry);
          }
        }
      } catch {
        // Ignore partial SSE chunk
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
      lines.forEach(processLine);
    }

    if (buffer.trim()) {
      processLine(buffer);
    }

    const toolCalls: OpenAiToolCall[] = Array.from(toolCallMap.entries())
      .sort((a, b) => a[0] - b[0])
      .filter(([, v]) => Boolean(v.name))
      .map(([, v], i) => ({
        function: { arguments: v.arguments, name: v.name },
        id: v.id || `call_stream_${i}_${v.name}`,
        type: 'function',
      }));

    return { content: fullContent.trim(), toolCalls };
  } finally {
    cleanup();
  }
}
