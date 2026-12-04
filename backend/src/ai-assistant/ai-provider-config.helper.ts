import type { ConfigService } from '@nestjs/config';

import type { AiProviderKind } from './ai-assistant.types';

export interface ProviderCandidate {
  apiKey?: string;
  baseUrl: string;
  label: string;
  model: string;
  provider: Exclude<AiProviderKind, 'local-fallback'>;
}

export interface OpenAiToolCall {
  function?: { arguments?: string; name?: string };
  id?: string;
  type?: string;
}

export interface OpenAiMessage {
  content?: string | null;
  role: 'system' | 'user' | 'assistant' | 'tool';
  tool_call_id?: string;
  tool_calls?: OpenAiToolCall[];
}

export interface GeminiPart {
  functionCall?: { args?: Record<string, unknown>; name: string };
  functionResponse?: { name: string; response: { result: unknown } };
  text?: string;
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
  openrouter: 'meta-llama/llama-3.3-70b-instruct:free',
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
      baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
      label: DEFAULT_PROVIDER_LABEL,
      model: pickModel('gemini', DEFAULT_AI_MODELS.gemini),
      provider: 'gemini',
    });
  }
  if (groqKey) {
    candidates.push({
      apiKey: groqKey,
      baseUrl: 'https://api.groq.com/openai/v1',
      label: DEFAULT_PROVIDER_LABEL,
      model: pickModel('groq', DEFAULT_AI_MODELS.groq),
      provider: 'groq',
    });
  }
  if (openrouterKey) {
    candidates.push({
      apiKey: openrouterKey,
      baseUrl: 'https://openrouter.ai/api/v1',
      label: DEFAULT_PROVIDER_LABEL,
      model: pickModel('openrouter', DEFAULT_AI_MODELS.openrouter),
      provider: 'openrouter',
    });
  }
  if (customBaseUrl) {
    candidates.push({
      apiKey: customApiKey,
      baseUrl: customBaseUrl,
      label: DEFAULT_PROVIDER_LABEL,
      model: pickModel('openai-compatible', DEFAULT_AI_MODELS['openai-compatible']),
      provider: 'openai-compatible',
    });
  }
  if (ollamaUrl) {
    candidates.push({
      baseUrl: ollamaUrl,
      label: DEFAULT_PROVIDER_LABEL,
      model: pickModel('ollama', ollamaModel),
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
