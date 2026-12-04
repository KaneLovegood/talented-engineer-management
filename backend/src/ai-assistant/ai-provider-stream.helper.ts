import type { AiTokenUsage } from './ai-assistant.types';
import {
  createIdleAbortController,
  runOllamaNativeChat,
  type StreamChatMessage,
  type StreamOllamaParams,
  warmupOllamaModel,
} from './ai-ollama-stream.helper';
import {
  clampTemperature,
  extractBase64FromDataUrl,
  type GeminiContent,
  type GeminiPart,
  mergeTokenUsage,
  normalizeChatCompletionsUrl,
  type OpenAiMessage,
  type OpenAiToolCall,
  type ProviderCandidate,
} from './ai-provider-config.helper';
import { sanitizeStreamingDelta } from './ai-security-guard';

export {
  createIdleAbortController,
  runOllamaNativeChat,
  type StreamChatMessage,
  type StreamOllamaParams,
  warmupOllamaModel,
};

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
  usage?: AiTokenUsage;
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
          maxOutputTokens: 1800,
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
    let usage: AiTokenUsage | undefined;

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
          usageMetadata?: {
            candidatesTokenCount?: number;
            promptTokenCount?: number;
            totalTokenCount?: number;
          };
        };
        if (chunk.usageMetadata) {
          const promptTokens = chunk.usageMetadata.promptTokenCount ?? 0;
          const completionTokens = chunk.usageMetadata.candidatesTokenCount ?? 0;
          usage = {
            completionTokens,
            promptTokens,
            totalTokens: chunk.usageMetadata.totalTokenCount ?? promptTokens + completionTokens,
          };
        }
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

    return { functionCalls, modelParts, text: fullText.trim(), usage };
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
}): Promise<{ content: string; toolCalls: OpenAiToolCall[]; usage?: AiTokenUsage }> {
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
  const includeUsage =
    candidate.provider === 'openrouter' || candidate.provider === 'openai-compatible';

  try {
    const res = await fetch(url, {
      body: JSON.stringify({
        max_tokens: maxTokens,
        messages,
        model: candidate.model,
        stream: true,
        ...(includeUsage ? { stream_options: { include_usage: true } } : {}),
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
    let usage: AiTokenUsage | undefined;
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
          usage?: { completion_tokens?: number; prompt_tokens?: number; total_tokens?: number };
          x_groq?: {
            usage?: { completion_tokens?: number; prompt_tokens?: number; total_tokens?: number };
          };
        };
        const rawUsage = parsed.usage ?? parsed.x_groq?.usage;
        if (
          rawUsage &&
          (rawUsage.total_tokens || rawUsage.prompt_tokens || rawUsage.completion_tokens)
        ) {
          const promptTokens = rawUsage.prompt_tokens ?? 0;
          const completionTokens = rawUsage.completion_tokens ?? 0;
          usage = {
            completionTokens,
            promptTokens,
            totalTokens: rawUsage.total_tokens ?? promptTokens + completionTokens,
          };
        }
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

    return { content: fullContent.trim(), toolCalls, usage };
  } finally {
    cleanup();
  }
}

export async function runGeminiAgentLoop(params: {
  attachment?: { dataUrl: string; mimeType: string };
  candidate: ProviderCandidate;
  history: Array<{ content: string; role: 'user' | 'assistant' }>;
  maxSteps: number;
  onDelta?: (delta: string) => void;
  onStatus?: (status: { label: string; stage: 'generating' }) => void;
  onToolCall: (name: string, args: Record<string, unknown>) => Promise<{ data: unknown }>;
  signal?: AbortSignal;
  systemPrompt: string;
  temperature?: number;
  timeoutMs: number;
  tools: Array<{ description: string; name: string; parameters: unknown }>;
  userMessage: string;
}): Promise<{ content: string; usage?: AiTokenUsage }> {
  const {
    candidate,
    maxSteps,
    onDelta,
    onStatus,
    onToolCall,
    signal,
    systemPrompt,
    temperature,
    timeoutMs,
  } = params;
  const userParts: GeminiPart[] = [{ text: params.userMessage }];
  if (params.attachment?.dataUrl) {
    userParts.push({
      inlineData: {
        data: extractBase64FromDataUrl(params.attachment.dataUrl),
        mimeType: params.attachment.mimeType,
      },
    });
  }
  const contents: GeminiContent[] = [
    ...params.history.map((turn) => ({
      parts: [{ text: turn.content }],
      role: (turn.role === 'assistant' ? 'model' : 'user') as 'user' | 'model',
    })),
    { parts: userParts, role: 'user' },
  ];

  const toolsPayload =
    candidate.supportsTools && params.tools.length > 0
      ? [
          {
            functionDeclarations: params.tools.map((tool) => ({
              description: tool.description,
              name: tool.name,
              parameters: tool.parameters,
            })),
          },
        ]
      : undefined;

  let totalUsage: AiTokenUsage | undefined;
  for (let step = 0; step < maxSteps; step++) {
    const turn = await streamGeminiTurn({
      candidate,
      contents,
      onDelta,
      signal,
      systemPrompt,
      temperature,
      timeoutMs,
      tools: toolsPayload,
    });
    totalUsage = mergeTokenUsage(totalUsage, turn.usage);

    if (turn.functionCalls.length === 0) {
      return { content: turn.text, usage: totalUsage };
    }

    contents.push({ parts: turn.modelParts, role: 'model' });
    const toolResponses = await Promise.all(
      turn.functionCalls.map(async (call) => {
        const result = await onToolCall(call.name, call.args ?? {});
        return {
          functionResponse: {
            name: call.name,
            response: { result: result.data },
          },
        };
      }),
    );
    contents.push({ parts: toolResponses, role: 'user' });
    onStatus?.({ label: 'Đang tổng hợp câu trả lời...', stage: 'generating' });
  }

  const finalTurn = await streamGeminiTurn({
    candidate,
    contents,
    onDelta,
    signal,
    systemPrompt,
    temperature,
    timeoutMs,
  });
  totalUsage = mergeTokenUsage(totalUsage, finalTurn.usage);
  return { content: finalTurn.text, usage: totalUsage };
}
