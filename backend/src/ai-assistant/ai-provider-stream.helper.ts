export interface StreamChatMessage {
  content: string;
  role: 'system' | 'user' | 'assistant';
}

export interface StreamOllamaParams {
  baseUrl: string;
  maxTokens: number;
  messages: StreamChatMessage[];
  model: string;
  onDelta?: (delta: string) => void;
  signal?: AbortSignal;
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

export async function runOllamaNativeChat(params: StreamOllamaParams): Promise<string> {
  const url = normalizeOllamaChatUrl(params.baseUrl);
  const isStreaming = Boolean(params.onDelta);
  const { cleanup, controller, reset } = createIdleAbortController(params.timeoutMs, params.signal);

  try {
    const res = await fetch(url, {
      body: JSON.stringify({
        keep_alive: '60m',
        messages: params.messages,
        model: params.model,
        options: {
          num_ctx: 2048,
          num_predict: params.maxTokens,
          num_thread: 2,
          repeat_penalty: 1.1,
          temperature: 0.25,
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
