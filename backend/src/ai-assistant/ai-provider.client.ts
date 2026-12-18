import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import type {
  AssistantConfigData,
  AssistantOrchestrationConfig,
  AssistantProviderConfig,
} from '../system-config/assistant-config.defaults';
import type {
  AiConfiguredMode,
  AiConversationTurn,
  AiImageAttachmentInput,
  AiProviderHealthItem,
  AiProviderKind,
  AiStreamStatusEvent,
  AiTokenUsage,
  AiToolDeclaration,
  AiToolExecutionResult,
} from './ai-assistant.types';
import {
  buildRuntimeProviderCandidates,
  DEFAULT_AI_MODELS,
  DEFAULT_PROVIDER_LABEL,
  extractBase64FromDataUrl,
  isModelCompatibleWithProvider,
  type OpenAiMessage,
  type ProviderCandidate,
} from './ai-provider-config.helper';
import {
  buildGroundedPromptAndHistory,
  DEFAULT_CLOUD_MAX_TOKENS,
  DEFAULT_OLLAMA_NUM_CTX,
  parseNonNegativeInt,
  parsePositiveInt,
  resolveOllamaKeepAlive,
  runGeminiAgentLoop,
  runOllamaNativeChat,
  runOpenAiToolLoop,
  streamOpenAiTurn,
  warmupOllamaModel,
} from './ai-provider-stream.helper';

export { parseNonNegativeInt, parsePositiveInt };

export interface ProviderStatusInfo {
  isExternalLlmConfigured: boolean;
  mode: AiConfiguredMode;
  model: string;
  orchestrationStrategy: 'priority_fallback' | 'smart_routing';
  provider: AiProviderKind;
  providerLabel: string;
}

export interface RunLlmAgentParams {
  attachment?: AiImageAttachmentInput;
  customInstructions?: string;
  history: AiConversationTurn[];
  modelOverride?: string;
  onDelta?: (delta: string) => void;
  onStatus?: (status: AiStreamStatusEvent) => void;
  onToolCall: (name: string, args: Record<string, unknown>) => Promise<AiToolExecutionResult>;
  orchestration?: AssistantOrchestrationConfig;
  preGroundedSnapshot?: string;
  preloadContext: (detailLevel?: 'compact' | 'rich') => Promise<string>;
  queryComplexity?: 'simple' | 'complex';
  runtimeProviders?: AssistantProviderConfig[];
  signal?: AbortSignal;
  systemPrompt: string;
  temperature?: number;
  tools: AiToolDeclaration[];
  userMessage: string;
}

export interface RunLlmAgentOutput {
  content: string;
  model: string;
  provider: AiProviderKind;
  usage?: AiTokenUsage;
}

interface ProviderCircuitState {
  cooldownUntil: number;
  lastError: string;
}

const DEFAULT_MAX_TOOL_ITERATIONS = 3;
const DEFAULT_AI_REQUEST_TIMEOUT_MS = 45_000;
const DEFAULT_OLLAMA_MAX_TOKENS = 512;
const OLLAMA_VISION_MAX_TOKENS = 768;
const COMPACT_SNAPSHOT_REFORMAT_THRESHOLD = 2200;
const COMPACT_SNAPSHOT_FALLBACK_LIMIT = 2000;
const CIRCUIT_COOLDOWN_MS = 60_000;
const TRANSIENT_ERROR_RE = /http (429|500|502|503|504)|timeout|fetch failed|econnrefused/i;
const RETRY_WITHOUT_TOOLS_STATUS_RE = /http (400|404|422)/i;
const RETRY_WITHOUT_TOOLS_HINT_RE = /tool|function|support/i;

@Injectable()
export class AiProviderClient {
  private readonly logger = new Logger(AiProviderClient.name);
  private readonly circuits = new Map<string, ProviderCircuitState>();

  constructor(private readonly configService: ConfigService) {}

  async warmupOllama(): Promise<boolean> {
    const ollamaUrl = this.configService.get<string>('OLLAMA_BASE_URL')?.trim();
    if (!ollamaUrl) {
      return false;
    }
    const overrideModel = this.configService.get<string>('AI_MODEL')?.trim();
    const rawOllamaModel = this.configService.get<string>('OLLAMA_MODEL')?.trim();
    const ollamaModel =
      rawOllamaModel && rawOllamaModel.length > 0 ? rawOllamaModel : DEFAULT_AI_MODELS.ollama;
    const model =
      overrideModel && isModelCompatibleWithProvider('ollama', overrideModel)
        ? overrideModel
        : ollamaModel;
    return warmupOllamaModel({
      baseUrl: ollamaUrl,
      model,
      timeoutMs: this.getTimeoutMs(),
      ...this.getOllamaRuntimeOptions(),
    });
  }

  isPrimaryProviderCompact(
    assistantConfig?: AssistantConfigData | null,
    queryComplexity: 'simple' | 'complex' = 'simple',
  ): boolean {
    return this.getActiveCandidates(assistantConfig, queryComplexity)[0]?.provider === 'ollama';
  }

  getStatusInfo(assistantConfig?: AssistantConfigData | null): ProviderStatusInfo {
    const mode = this.getConfiguredMode();
    const strategy = assistantConfig?.orchestration?.routingStrategy ?? 'priority_fallback';
    const candidates = this.resolveCandidates(assistantConfig);
    if ((mode === 'local-fallback' && !assistantConfig?.providers?.length) || !candidates.length) {
      return {
        isExternalLlmConfigured: false,
        mode,
        model: 'kstn-grounded-agent',
        orchestrationStrategy: strategy,
        provider: 'local-fallback',
        providerLabel: DEFAULT_PROVIDER_LABEL,
      };
    }
    const primary = candidates[0];
    return {
      isExternalLlmConfigured: true,
      mode: primary.source === 'admin' ? strategy : mode,
      model: primary.model,
      orchestrationStrategy: strategy,
      provider: primary.provider,
      providerLabel: primary.label,
    };
  }

  getProviderHealthSnapshot(assistantConfig?: AssistantConfigData | null): AiProviderHealthItem[] {
    const now = Date.now();
    return this.resolveCandidates(assistantConfig).map((candidate) => {
      const state = this.circuits.get(candidate.id);
      const inCooldown = Boolean(state && state.cooldownUntil > now);
      return {
        cooldownUntil: inCooldown && state ? new Date(state.cooldownUntil).toISOString() : null,
        id: candidate.id,
        label: candidate.label,
        lastError: state?.lastError ?? null,
        model: candidate.model,
        provider: candidate.provider,
        role: candidate.role,
        source: candidate.source,
        status: inCooldown ? 'cooldown' : 'healthy',
      };
    });
  }

  async runWithFallback(params: RunLlmAgentParams): Promise<RunLlmAgentOutput | null> {
    const orderedCandidates = this.getActiveCandidates(
      { orchestration: params.orchestration, providers: params.runtimeProviders },
      params.queryComplexity,
    );
    if (orderedCandidates.length === 0) {
      return null;
    }
    const override = params.modelOverride?.trim();

    for (const rawCandidate of orderedCandidates) {
      if (params.signal?.aborted) {
        throw new Error('Yêu cầu đã bị hủy bởi người dùng.');
      }
      // Only apply legacy global modelOverride to .env providers; Admin Studio providers specify exact models
      const candidate =
        rawCandidate.source === 'env' &&
        override &&
        isModelCompatibleWithProvider(rawCandidate.provider, override)
          ? { ...rawCandidate, model: override }
          : rawCandidate;
      try {
        const runOut =
          candidate.provider === 'gemini'
            ? await this.runGeminiAgent(candidate, params)
            : await this.runOpenAiCompatibleAgent(candidate, params);
        if (runOut.content.trim()) {
          this.circuits.delete(candidate.id);
          return {
            content: runOut.content.trim(),
            model: candidate.model,
            provider: candidate.provider,
            usage: runOut.usage,
          };
        }
      } catch (error) {
        if (params.signal?.aborted) {
          throw error;
        }
        const message = error instanceof Error ? error.message : String(error);
        if (TRANSIENT_ERROR_RE.test(message)) {
          this.circuits.set(candidate.id, {
            cooldownUntil: Date.now() + CIRCUIT_COOLDOWN_MS,
            lastError: message.slice(0, 180),
          });
        }
        this.logger.warn(
          `AI provider ${candidate.id} (${candidate.provider}/${candidate.model}) failed: ${message}`,
        );
      }
    }

    return null;
  }

  private getConfiguredMode(): AiConfiguredMode {
    const raw = this.configService.get<string>('AI_PROVIDER')?.trim();
    return raw && raw.length > 0 ? (raw as AiConfiguredMode) : 'auto';
  }

  private resolveCandidates(
    assistantConfig?: Pick<AssistantConfigData, 'orchestration' | 'providers'> | null,
    queryComplexity: 'simple' | 'complex' = 'simple',
  ): ProviderCandidate[] {
    return buildRuntimeProviderCandidates({
      configService: this.configService,
      orchestration: assistantConfig?.orchestration,
      providers: assistantConfig?.providers,
      queryComplexity,
    });
  }

  private getActiveCandidates(
    assistantConfig?: Pick<AssistantConfigData, 'orchestration' | 'providers'> | null,
    queryComplexity: 'simple' | 'complex' = 'simple',
  ): ProviderCandidate[] {
    const hasAdminProviders = Boolean(assistantConfig?.providers?.some((p) => p.enabled));
    if (this.getConfiguredMode() === 'local-fallback' && !hasAdminProviders) {
      return [];
    }
    const candidates = this.resolveCandidates(assistantConfig, queryComplexity);
    if (candidates.length === 0) {
      return [];
    }
    const now = Date.now();
    const healthy = candidates.filter((c) => (this.circuits.get(c.id)?.cooldownUntil ?? 0) <= now);
    return healthy.length > 0 ? healthy : candidates;
  }

  private getTimeoutMs(): number {
    return parsePositiveInt(
      this.configService.get<unknown>('AI_REQUEST_TIMEOUT_MS'),
      DEFAULT_AI_REQUEST_TIMEOUT_MS,
    );
  }

  private getOllamaRuntimeOptions(): { keepAlive: string; numCtx: number; numThread?: number } {
    const numThread = parseNonNegativeInt(this.configService.get<unknown>('OLLAMA_NUM_THREAD'), 0);
    const numCtx = parsePositiveInt(
      this.configService.get<unknown>('OLLAMA_NUM_CTX'),
      DEFAULT_OLLAMA_NUM_CTX,
    );
    return {
      keepAlive: resolveOllamaKeepAlive(this.configService.get<unknown>('OLLAMA_KEEP_ALIVE')),
      numCtx,
      ...(numThread > 0 ? { numThread } : {}),
    };
  }

  private getOllamaMaxTokens(hasAttachment: boolean): number {
    const max = parsePositiveInt(
      this.configService.get<unknown>('OLLAMA_MAX_TOKENS'),
      DEFAULT_OLLAMA_MAX_TOKENS,
    );
    return hasAttachment ? Math.max(max, OLLAMA_VISION_MAX_TOKENS) : max;
  }

  private getMaxIterations(orchestration?: AssistantOrchestrationConfig): number {
    const raw = orchestration?.maxToolIterations;
    return typeof raw === 'number' && Number.isInteger(raw)
      ? Math.max(1, Math.min(6, raw))
      : DEFAULT_MAX_TOOL_ITERATIONS;
  }

  private buildGroundedSystemPrompt(params: RunLlmAgentParams): string {
    const snap = params.preGroundedSnapshot?.trim();
    return snap
      ? `${params.systemPrompt}\n\n<du_lieu_he_thong_chi_doc>\n${snap}\n</du_lieu_he_thong_chi_doc>`
      : params.systemPrompt;
  }

  private buildOpenAiHeaders(candidate: ProviderCandidate): Record<string, string> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (candidate.apiKey) {
      headers.Authorization = `Bearer ${candidate.apiKey}`;
    }
    if (candidate.provider === 'openrouter') {
      const rawUrl = this.configService.get<string>('FRONTEND_URL')?.trim();
      const frontendUrl = rawUrl && rawUrl.length > 0 ? rawUrl : 'http://localhost:4000';
      headers['HTTP-Referer'] = frontendUrl.split(',')[0].trim();
      headers['X-Title'] = 'KSTN IUH AI Support';
    }
    return headers;
  }

  private buildOpenAiUserMessage(params: RunLlmAgentParams): OpenAiMessage {
    const url = params.attachment?.dataUrl;
    if (!url) {
      return { content: params.userMessage, role: 'user' };
    }
    return {
      content: [
        { text: params.userMessage, type: 'text' },
        { image_url: { url }, type: 'image_url' },
      ],
      role: 'user',
    };
  }

  private async runGeminiAgent(
    candidate: ProviderCandidate,
    params: RunLlmAgentParams,
  ): Promise<{ content: string; usage?: AiTokenUsage }> {
    return runGeminiAgentLoop({
      attachment: params.attachment,
      candidate,
      history: params.history.slice(-6),
      maxSteps: this.getMaxIterations(params.orchestration),
      maxTokens: DEFAULT_CLOUD_MAX_TOKENS,
      onDelta: params.onDelta,
      onStatus: params.onStatus,
      onToolCall: params.onToolCall,
      signal: params.signal,
      systemPrompt: this.buildGroundedSystemPrompt(params),
      temperature: params.temperature,
      timeoutMs: this.getTimeoutMs(),
      tools: params.tools,
      userMessage: params.userMessage,
    });
  }

  private async runOpenAiCompatibleAgent(
    candidate: ProviderCandidate,
    params: RunLlmAgentParams,
  ): Promise<{ content: string; usage?: AiTokenUsage }> {
    const isOllama = candidate.provider === 'ollama';
    if (isOllama || !candidate.supportsTools || params.tools.length === 0) {
      const maxTokens = isOllama
        ? this.getOllamaMaxTokens(Boolean(params.attachment?.dataUrl))
        : DEFAULT_CLOUD_MAX_TOKENS;
      return this.runGroundedOpenAiWithoutTools(candidate, params, maxTokens, isOllama);
    }

    const messages: OpenAiMessage[] = [
      { content: this.buildGroundedSystemPrompt(params), role: 'system' },
      ...params.history.slice(-6).map((turn) => ({ content: turn.content, role: turn.role })),
      this.buildOpenAiUserMessage(params),
    ];
    const tools = params.tools.map((tool) => ({
      function: { description: tool.description, name: tool.name, parameters: tool.parameters },
      type: 'function',
    }));

    try {
      return await runOpenAiToolLoop({
        candidate,
        headers: this.buildOpenAiHeaders(candidate),
        maxSteps: this.getMaxIterations(params.orchestration),
        maxTokens: DEFAULT_CLOUD_MAX_TOKENS,
        messages,
        onDelta: params.onDelta,
        onStatus: params.onStatus,
        onToolCall: params.onToolCall,
        signal: params.signal,
        temperature: params.temperature,
        timeoutMs: this.getTimeoutMs(),
        tools,
      });
    } catch (error) {
      if (params.signal?.aborted) {
        throw error;
      }
      const message = error instanceof Error ? error.message : String(error);
      if (
        RETRY_WITHOUT_TOOLS_STATUS_RE.test(message) &&
        RETRY_WITHOUT_TOOLS_HINT_RE.test(message)
      ) {
        return this.runGroundedOpenAiWithoutTools(
          candidate,
          params,
          DEFAULT_CLOUD_MAX_TOKENS,
          false,
        );
      }
      throw error;
    }
  }

  private async runGroundedOpenAiWithoutTools(
    candidate: ProviderCandidate,
    params: RunLlmAgentParams,
    maxTokens: number,
    compactMode = false,
  ): Promise<{ content: string; usage?: AiTokenUsage }> {
    let snapshot = params.preGroundedSnapshot?.trim() ?? '';
    if (!snapshot) {
      params.onStatus?.({
        label: 'Đang tra cứu dữ liệu & tài liệu KSTN...',
        stage: 'searching_kb',
      });
      snapshot = (await params.preloadContext(compactMode ? 'compact' : 'rich')).trim();
      params.onStatus?.({ label: 'Đang tổng hợp câu trả lời...', stage: 'generating' });
    } else if (
      compactMode &&
      params.queryComplexity !== 'complex' &&
      !params.attachment?.dataUrl &&
      snapshot.length > COMPACT_SNAPSHOT_REFORMAT_THRESHOLD
    ) {
      const compacted = (await params.preloadContext('compact')).trim();
      const chosen = compacted.length > 0 ? compacted : snapshot;
      snapshot =
        chosen.length > COMPACT_SNAPSHOT_REFORMAT_THRESHOLD
          ? chosen.slice(0, COMPACT_SNAPSHOT_FALLBACK_LIMIT).trimEnd()
          : chosen;
    }

    const { historyTurns, systemText } = buildGroundedPromptAndHistory({
      compactMode,
      customInstructions: params.customInstructions,
      history: params.history,
      snapshot,
      systemPrompt: params.systemPrompt,
    });

    if (candidate.provider === 'ollama') {
      const ollamaImg = params.attachment?.dataUrl
        ? [extractBase64FromDataUrl(params.attachment.dataUrl)]
        : undefined;
      return runOllamaNativeChat({
        baseUrl: candidate.baseUrl,
        maxTokens,
        messages: [
          { content: systemText, role: 'system' },
          ...historyTurns,
          {
            content: params.userMessage,
            ...(ollamaImg ? { images: ollamaImg } : {}),
            role: 'user',
          },
        ],
        model: candidate.model,
        onDelta: params.onDelta,
        signal: params.signal,
        temperature: params.temperature,
        timeoutMs: this.getTimeoutMs(),
        ...this.getOllamaRuntimeOptions(),
      });
    }

    const streamed = await streamOpenAiTurn({
      candidate,
      headers: this.buildOpenAiHeaders(candidate),
      maxTokens,
      messages: [
        { content: systemText, role: 'system' },
        ...historyTurns,
        this.buildOpenAiUserMessage(params),
      ],
      onDelta: params.onDelta,
      signal: params.signal,
      temperature: params.temperature,
      timeoutMs: this.getTimeoutMs(),
    });
    return { content: streamed.content, usage: streamed.usage };
  }
}
