import type { ConfigService } from '@nestjs/config';

import type {
  AssistantOrchestrationConfig,
  AssistantProviderConfig,
  AssistantProviderRole,
} from '../system-config/assistant-config.defaults';
import { decryptAssistantSecret } from '../system-config/assistant-secret.util';
import type { AiProviderKind, AiTokenUsage } from './ai-assistant.types';

export interface ProviderCandidate {
  apiKey?: string;
  baseUrl: string;
  id: string;
  label: string;
  model: string;
  provider: Exclude<AiProviderKind, 'local-fallback'>;
  role: AssistantProviderRole;
  source: 'admin' | 'env';
  supportsTools: boolean;
}

export interface OpenAiToolCall {
  function?: { arguments?: string; name?: string };
  id?: string;
  type?: string;
}

export type OpenAiContentPart =
  { text: string; type: 'text' } | { image_url: { url: string }; type: 'image_url' };

export interface OpenAiMessage {
  content?: string | OpenAiContentPart[] | null;
  role: 'system' | 'user' | 'assistant' | 'tool';
  tool_call_id?: string;
  tool_calls?: OpenAiToolCall[];
}

export interface GeminiPart {
  functionCall?: { args?: Record<string, unknown>; name: string };
  functionResponse?: { name: string; response: { result: unknown } };
  inlineData?: { data: string; mimeType: string };
  text?: string;
}

export function extractBase64FromDataUrl(dataUrl: string): string {
  const idx = dataUrl.indexOf(',');
  return idx >= 0 ? dataUrl.slice(idx + 1).trim() : dataUrl.trim();
}

export function mergeTokenUsage(
  base: AiTokenUsage | undefined,
  next: AiTokenUsage | undefined,
): AiTokenUsage | undefined {
  if (!base) {
    return next;
  }
  if (!next) {
    return base;
  }
  return {
    completionTokens: base.completionTokens + next.completionTokens,
    promptTokens: base.promptTokens + next.promptTokens,
    totalTokens: base.totalTokens + next.totalTokens,
  };
}

export interface GeminiContent {
  parts: GeminiPart[];
  role: 'user' | 'model';
}

export const DEFAULT_AI_MODELS: Record<Exclude<AiProviderKind, 'local-fallback'>, string> = {
  gemini: 'gemini-2.5-flash',
  groq: 'llama-3.3-70b-versatile',
  ollama: 'qwen2.5:7b',
  'openai-compatible': 'gpt-4o-mini',
  openrouter: 'google/gemini-2.5-flash',
};

export const DEFAULT_PROVIDER_BASE_URLS: Record<
  Exclude<AiProviderKind, 'local-fallback'>,
  string
> = {
  gemini: 'https://generativelanguage.googleapis.com/v1beta',
  groq: 'https://api.groq.com/openai/v1',
  ollama: 'http://localhost:11434',
  'openai-compatible': 'https://api.openai.com/v1',
  openrouter: 'https://openrouter.ai/api/v1',
};

export const DEFAULT_PROVIDER_LABEL = 'Trợ lý ảo của hệ thống';

export function isModelCompatibleWithProvider(
  provider: Exclude<AiProviderKind, 'local-fallback'>,
  modelName: string,
): boolean {
  const lower = modelName.trim().toLowerCase();
  if (!lower) {
    return false;
  }
  if (provider === 'gemini') {
    return lower.startsWith('gemini-') || lower.startsWith('models/gemini-');
  }
  if (provider === 'ollama') {
    return lower.includes(':') || !lower.includes('/');
  }
  if (provider === 'openrouter') {
    return lower.includes('/');
  }
  if (provider === 'groq') {
    return !lower.includes(':') && !lower.startsWith('gemini-') && !lower.startsWith('gpt-');
  }
  return !lower.includes(':');
}

export function isValidOpenRouterApiKey(value: string | undefined): value is string {
  return Boolean(value && value.trim().startsWith('sk-or-'));
}

export function buildConfiguredProviderCandidates(
  configService: ConfigService,
): ProviderCandidate[] {
  const overrideModel = configService.get<string>('AI_MODEL')?.trim();
  const geminiKey = configService.get<string>('GEMINI_API_KEY');
  const groqKey = configService.get<string>('GROQ_API_KEY');
  const openrouterKey = configService.get<string>('OPENROUTER_API_KEY');
  const customBaseUrl = configService.get<string>('AI_BASE_URL');
  const customApiKey = configService.get<string>('AI_API_KEY');
  const ollamaUrl = configService.get<string>('OLLAMA_BASE_URL');
  const ollamaModel = configService.get<string>('OLLAMA_MODEL') || DEFAULT_AI_MODELS.ollama;

  const pickModel = (provider: Exclude<AiProviderKind, 'local-fallback'>, fallback: string) =>
    overrideModel && isModelCompatibleWithProvider(provider, overrideModel)
      ? overrideModel
      : fallback;

  const candidates: ProviderCandidate[] = [];
  if (geminiKey) {
    candidates.push({
      apiKey: geminiKey,
      baseUrl: DEFAULT_PROVIDER_BASE_URLS.gemini,
      id: 'env:gemini',
      label: 'Google Gemini',
      model: pickModel('gemini', DEFAULT_AI_MODELS.gemini),
      provider: 'gemini',
      role: 'general',
      source: 'env',
      supportsTools: true,
    });
  }
  if (groqKey) {
    candidates.push({
      apiKey: groqKey,
      baseUrl: DEFAULT_PROVIDER_BASE_URLS.groq,
      id: 'env:groq',
      label: 'Groq Cloud',
      model: pickModel('groq', DEFAULT_AI_MODELS.groq),
      provider: 'groq',
      role: 'fast',
      source: 'env',
      supportsTools: true,
    });
  }
  if (isValidOpenRouterApiKey(openrouterKey)) {
    candidates.push({
      apiKey: openrouterKey.trim(),
      baseUrl: DEFAULT_PROVIDER_BASE_URLS.openrouter,
      id: 'env:openrouter',
      label: 'OpenRouter',
      model: pickModel('openrouter', DEFAULT_AI_MODELS.openrouter),
      provider: 'openrouter',
      role: 'general',
      source: 'env',
      supportsTools: true,
    });
  }
  if (customBaseUrl) {
    candidates.push({
      apiKey: customApiKey,
      baseUrl: customBaseUrl,
      id: 'env:openai-compatible',
      label: 'OpenAI API',
      model: pickModel('openai-compatible', DEFAULT_AI_MODELS['openai-compatible']),
      provider: 'openai-compatible',
      role: 'general',
      source: 'env',
      supportsTools: true,
    });
  }
  if (ollamaUrl) {
    candidates.push({
      baseUrl: ollamaUrl,
      id: 'env:ollama',
      label: 'Ollama mặc định',
      model: pickModel('ollama', ollamaModel),
      provider: 'ollama',
      role: 'fast',
      source: 'env',
      supportsTools: false,
    });
  }
  return candidates;
}

function scoreRoleForComplexity(
  role: AssistantProviderRole,
  complexity: 'simple' | 'complex',
): number {
  if (complexity === 'complex') {
    if (role === 'smart') {
      return 0;
    }
    if (role === 'general') {
      return 1;
    }
    return 2;
  }
  if (role === 'fast') {
    return 0;
  }
  if (role === 'general') {
    return 1;
  }
  return 2;
}

export function buildRuntimeProviderCandidates(params: {
  configService: ConfigService;
  orchestration?: AssistantOrchestrationConfig;
  providers?: AssistantProviderConfig[];
  queryComplexity?: 'simple' | 'complex';
}): ProviderCandidate[] {
  const { configService, orchestration, providers, queryComplexity = 'simple' } = params;
  const secretSeed =
    configService.get<string>('AI_SECRET_ENCRYPTION_KEY') ||
    configService.get<string>('JWT_SECRET');

  const adminCandidates: ProviderCandidate[] = [...(providers ?? [])]
    .filter((item) => item.enabled && item.baseUrl.trim() && item.model.trim())
    .sort((a, b) => (a.priority ?? 1) - (b.priority ?? 1))
    .map((item) => {
      const apiKey = decryptAssistantSecret(item.apiKey, secretSeed) || undefined;
      return {
        apiKey,
        baseUrl: item.baseUrl.trim(),
        id: `admin:${item.id}`,
        label: item.label.trim() || item.provider.toUpperCase(),
        model: item.model.trim(),
        provider: item.provider,
        role: item.role ?? 'general',
        source: 'admin' as const,
        supportsTools:
          item.supportsTools !== undefined ? item.supportsTools : item.provider !== 'ollama',
      };
    })
    // Cloud providers without API key cannot run
    .filter((item) => item.provider === 'ollama' || Boolean(item.apiKey));

  const allowEnv = orchestration?.allowEnvFallback !== false;
  const envCandidates = allowEnv ? buildConfiguredProviderCandidates(configService) : [];
  const mode = configService.get<string>('AI_PROVIDER') || 'auto';
  const orderedEnv =
    mode === 'auto' || mode === 'local-fallback'
      ? envCandidates
      : [
          ...envCandidates.filter((c) => c.provider === mode),
          ...envCandidates.filter((c) => c.provider !== mode),
        ];

  const orderedAdmin =
    orchestration?.routingStrategy === 'smart_routing' && adminCandidates.length > 1
      ? [...adminCandidates].sort(
          (a, b) =>
            scoreRoleForComplexity(a.role, queryComplexity) -
            scoreRoleForComplexity(b.role, queryComplexity),
        )
      : adminCandidates;

  const seenKeys = new Set<string>();
  const combined: ProviderCandidate[] = [];
  for (const cand of [...orderedAdmin, ...orderedEnv]) {
    const dedupeKey = `${cand.provider}|${cand.baseUrl.replace(/\/+$/, '')}|${cand.model}`;
    if (!seenKeys.has(dedupeKey)) {
      seenKeys.add(dedupeKey);
      combined.push(cand);
    }
  }
  return combined;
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
