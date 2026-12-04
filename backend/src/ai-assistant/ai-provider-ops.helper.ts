import type {
  AssistantOrchestrationConfig,
  AssistantProviderKind,
} from '../system-config/assistant-config.defaults';
import type { AiAgentHealthCheckResponse, AiHealthCheckProviderItem } from './ai-assistant.types';
import { DEFAULT_OLLAMA_KEEP_ALIVE, DEFAULT_OLLAMA_NUM_CTX } from './ai-ollama-stream.helper';
import {
  DEFAULT_PROVIDER_BASE_URLS,
  normalizeChatCompletionsUrl,
} from './ai-provider-config.helper';
import { createIdleAbortController } from './ai-provider-stream.helper';

export interface AiProviderTestResult {
  error: string | null;
  latencyMs: number;
  model: string;
  ok: boolean;
  provider: AssistantProviderKind;
  replyPreview: string | null;
}

export interface AiDiscoveredModel {
  contextLength?: number;
  id: string;
  isFree?: boolean;
  name: string;
}

function normalizeBaseUrl(provider: AssistantProviderKind, rawUrl?: string): string {
  const cleaned = (rawUrl?.trim() || DEFAULT_PROVIDER_BASE_URLS[provider]).replace(/\/+$/, '');
  return cleaned;
}

function buildAuthHeaders(
  provider: AssistantProviderKind,
  apiKey?: string,
  frontendUrl = 'http://localhost:4000',
): Record<string, string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (apiKey?.trim()) {
    headers.Authorization = `Bearer ${apiKey.trim()}`;
  }
  if (provider === 'openrouter') {
    headers['HTTP-Referer'] = frontendUrl.split(',')[0].trim();
    headers['X-Title'] = 'KSTN IUH AI Support';
  }
  return headers;
}

export async function testProviderConnection(params: {
  apiKey?: string;
  baseUrl?: string;
  frontendUrl?: string;
  model: string;
  provider: AssistantProviderKind;
  timeoutMs?: number;
}): Promise<AiProviderTestResult> {
  const { apiKey, frontendUrl, model, provider, timeoutMs = 15_000 } = params;
  const baseUrl = normalizeBaseUrl(provider, params.baseUrl);
  const startedAt = Date.now();

  if (provider !== 'ollama' && !apiKey?.trim()) {
    return {
      error: 'Thiếu API Key cho nhà cung cấp này.',
      latencyMs: 0,
      model,
      ok: false,
      provider,
      replyPreview: null,
    };
  }

  const { cleanup, controller } = createIdleAbortController(timeoutMs);
  try {
    if (provider === 'gemini') {
      const cleanModel = model.replace(/^models\//, '');
      const url = `${baseUrl}/models/${encodeURIComponent(cleanModel)}:generateContent?key=${encodeURIComponent(apiKey!.trim())}`;
      const res = await fetch(url, {
        body: JSON.stringify({
          contents: [{ parts: [{ text: 'Trả lời đúng 1 từ: OK' }], role: 'user' }],
          generationConfig: { maxOutputTokens: 20, temperature: 0 },
        }),
        headers: { 'Content-Type': 'application/json' },
        method: 'POST',
        signal: controller.signal,
      });
      if (!res.ok) {
        const text = await res.text();
        throw new Error(`HTTP ${res.status}: ${text.slice(0, 220)}`);
      }
      const data = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const reply = (data.candidates?.[0]?.content?.parts ?? [])
        .map((p) => p.text ?? '')
        .join('')
        .trim();
      return {
        error: null,
        latencyMs: Date.now() - startedAt,
        model: cleanModel,
        ok: true,
        provider,
        replyPreview: reply.slice(0, 80) || 'OK',
      };
    }

    if (provider === 'ollama') {
      const url = `${baseUrl.replace(/\/v1$/i, '')}/api/chat`;
      const res = await fetch(url, {
        body: JSON.stringify({
          keep_alive: DEFAULT_OLLAMA_KEEP_ALIVE,
          messages: [{ content: 'Trả lời 1 từ: OK', role: 'user' }],
          model,
          options: { num_ctx: DEFAULT_OLLAMA_NUM_CTX, num_predict: 16, temperature: 0 },
          stream: false,
        }),
        headers: { 'Content-Type': 'application/json' },
        method: 'POST',
        signal: controller.signal,
      });
      if (!res.ok) {
        const text = await res.text();
        throw new Error(`HTTP ${res.status}: ${text.slice(0, 220)}`);
      }
      const data = (await res.json()) as { message?: { content?: string } };
      return {
        error: null,
        latencyMs: Date.now() - startedAt,
        model,
        ok: true,
        provider,
        replyPreview: (data.message?.content ?? 'OK').trim().slice(0, 80),
      };
    }

    const url = normalizeChatCompletionsUrl(baseUrl);
    const res = await fetch(url, {
      body: JSON.stringify({
        max_tokens: 20,
        messages: [{ content: 'Trả lời đúng 1 từ: OK', role: 'user' }],
        model,
        temperature: 0,
      }),
      headers: buildAuthHeaders(provider, apiKey, frontendUrl),
      method: 'POST',
      signal: controller.signal,
    });
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`HTTP ${res.status}: ${text.slice(0, 220)}`);
    }
    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const reply = (data.choices?.[0]?.message?.content ?? 'OK').trim();
    return {
      error: null,
      latencyMs: Date.now() - startedAt,
      model,
      ok: true,
      provider,
      replyPreview: reply.slice(0, 80) || 'OK',
    };
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : String(error),
      latencyMs: Date.now() - startedAt,
      model,
      ok: false,
      provider,
      replyPreview: null,
    };
  } finally {
    cleanup();
  }
}

const POPULAR_MODEL_HINTS = [
  'google/gemini-2.5',
  'anthropic/claude',
  'openai/gpt-4o',
  'openai/gpt-4.1',
  'deepseek/deepseek',
  'meta-llama/llama-3.3',
  'qwen/qwen',
  ':free',
];

function rankDiscoveredModel(item: AiDiscoveredModel): number {
  const lower = item.id.toLowerCase();
  const idx = POPULAR_MODEL_HINTS.findIndex((hint) => lower.includes(hint));
  return idx >= 0 ? idx : 50;
}

export async function discoverProviderModels(params: {
  apiKey?: string;
  baseUrl?: string;
  provider: AssistantProviderKind;
  timeoutMs?: number;
}): Promise<AiDiscoveredModel[]> {
  const { apiKey, provider, timeoutMs = 12_000 } = params;
  const baseUrl = normalizeBaseUrl(provider, params.baseUrl);
  const { cleanup, controller } = createIdleAbortController(timeoutMs);

  try {
    if (provider === 'ollama') {
      const url = `${baseUrl.replace(/\/v1$/i, '')}/api/tags`;
      const res = await fetch(url, { signal: controller.signal });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = (await res.json()) as { models?: Array<{ name?: string }> };
      return (data.models ?? [])
        .filter((m) => Boolean(m.name))
        .map((m) => ({ id: m.name!, name: m.name! }))
        .slice(0, 80);
    }

    if (provider === 'gemini') {
      if (!apiKey?.trim()) {
        return [];
      }
      const url = `${baseUrl}/models?key=${encodeURIComponent(apiKey.trim())}`;
      const res = await fetch(url, { signal: controller.signal });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = (await res.json()) as {
        models?: Array<{
          displayName?: string;
          inputTokenLimit?: number;
          name?: string;
          supportedGenerationMethods?: string[];
        }>;
      };
      return (data.models ?? [])
        .filter((m) => m.supportedGenerationMethods?.includes('generateContent') && m.name)
        .map((m) => ({
          contextLength: m.inputTokenLimit,
          id: m.name!.replace(/^models\//, ''),
          name: m.displayName || m.name!.replace(/^models\//, ''),
        }))
        .slice(0, 60);
    }

    const modelsUrl = baseUrl.endsWith('/models')
      ? baseUrl
      : baseUrl.endsWith('/v1')
        ? `${baseUrl}/models`
        : `${baseUrl}/v1/models`;
    const res = await fetch(modelsUrl, {
      headers: buildAuthHeaders(provider, apiKey),
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const data = (await res.json()) as {
      data?: Array<{
        context_length?: number;
        id?: string;
        name?: string;
        pricing?: { completion?: string; prompt?: string };
      }>;
    };

    return (data.data ?? [])
      .filter((m) => Boolean(m.id))
      .map((m) => ({
        contextLength: typeof m.context_length === 'number' ? m.context_length : undefined,
        id: m.id!,
        isFree:
          m.id!.includes(':free') ||
          (m.pricing?.prompt === '0' && m.pricing?.completion === '0') ||
          undefined,
        name: m.name || m.id!,
      }))
      .sort((a, b) => rankDiscoveredModel(a) - rankDiscoveredModel(b) || a.id.localeCompare(b.id))
      .slice(0, 120);
  } finally {
    cleanup();
  }
}

export function assembleAgentHealthCheckResponse(params: {
  cacheStats: { localEntries: number; redisReady: boolean; version: number };
  effectiveOrch: AssistantOrchestrationConfig;
  isDraftConfig: boolean;
  kbProbeCount: number;
  kbStats: { customDocCount: number; totalChunks: number };
  probeLatencyMs: number;
  providerResults: AiHealthCheckProviderItem[];
  securityOk: boolean;
  startedAt: number;
}): AiAgentHealthCheckResponse {
  const {
    cacheStats,
    effectiveOrch,
    isDraftConfig,
    kbProbeCount,
    kbStats,
    probeLatencyMs,
    providerResults,
    securityOk,
    startedAt,
  } = params;
  const healthyCount = providerResults.filter((p) => p.ok).length;
  const primaryOk = providerResults[0]?.ok ?? false;
  const hasToolCapable = providerResults.some((p) => p.ok && p.supportsTools);

  let overallStatus: 'healthy' | 'degraded' | 'unhealthy' = 'healthy';
  let summary = `Sẵn sàng vận hành: ${healthyCount}/${providerResults.length} nhà cung cấp LLM kết nối tốt, RAG (${kbStats.totalChunks} đoạn tri thức) và lớp bảo mật đều hoạt động.`;
  if (providerResults.length === 0) {
    overallStatus = 'degraded';
    summary =
      'Chưa có API LLM nào hoạt động — Agent đang dùng chế độ tra cứu nội bộ (local-fallback). Hãy thêm API OpenRouter/Gemini/Groq để trả lời thông minh hơn.';
  } else if (healthyCount === 0) {
    overallStatus = 'unhealthy';
    summary = `Toàn bộ ${providerResults.length} kết nối LLM đều lỗi — vui lòng kiểm tra lại API Key, tên Model hoặc mạng.`;
  } else if (!primaryOk || healthyCount < providerResults.length || !securityOk) {
    overallStatus = 'degraded';
    summary = primaryOk
      ? `LLM chính hoạt động tốt, nhưng có ${providerResults.length - healthyCount} kết nối dự phòng đang lỗi.`
      : `LLM chính đang lỗi — hệ thống sẽ tự động chuyển sang ${healthyCount} kết nối dự phòng khả dụng.`;
  }

  return {
    checkedAt: new Date().toISOString(),
    checks: {
      cache: {
        detail: cacheStats.redisReady
          ? `Redis đang kết nối (v${cacheStats.version})`
          : `Đang dùng RAM cục bộ (${cacheStats.localEntries} mục · v${cacheStats.version})`,
        ok: true,
        status: cacheStats.redisReady ? 'pass' : 'warn',
      },
      knowledgeBase: {
        chunkCount: kbStats.totalChunks,
        customDocCount: kbStats.customDocCount,
        detail:
          kbProbeCount > 0
            ? `Truy xuất Hybrid RAG thành công (${kbStats.totalChunks} đoạn · ${kbStats.customDocCount} tài liệu động)`
            : `Đã lập chỉ mục ${kbStats.totalChunks} đoạn nhưng truy vấn mẫu chưa khớp`,
        ok: kbStats.totalChunks > 0 && kbProbeCount > 0,
        probeLatencyMs,
        status: kbStats.totalChunks > 0 && kbProbeCount > 0 ? 'pass' : 'warn',
      },
      orchestration: {
        detail:
          effectiveOrch.routingStrategy === 'smart_routing'
            ? `Điều phối thông minh (Nhanh/Chuyên sâu) · ${hasToolCapable ? 'Hỗ trợ gọi công cụ tự động' : 'Chế độ nạp ngữ cảnh trực tiếp'}`
            : `Ưu tiên tuần tự & Tự động dự phòng · ${hasToolCapable ? 'Hỗ trợ gọi công cụ tự động' : 'Chế độ nạp ngữ cảnh trực tiếp'}`,
        enableHybridPreGrounding: effectiveOrch.enableHybridPreGrounding,
        ok: true,
        routingStrategy: effectiveOrch.routingStrategy,
        status: hasToolCapable || effectiveOrch.enableHybridPreGrounding ? 'pass' : 'warn',
        strictGrounding: effectiveOrch.strictGrounding,
      },
      securityGuard: {
        detail: securityOk
          ? 'Đã chặn thành công kịch bản giả lập prompt injection & khóa phạm vi RBAC'
          : 'Cảnh báo: bộ lọc bảo mật không phản hồi như kỳ vọng',
        ok: securityOk,
        status: securityOk ? 'pass' : 'fail',
      },
    },
    isDraftConfig,
    overallStatus,
    providers: providerResults,
    summary,
    totalLatencyMs: Date.now() - startedAt,
  };
}
