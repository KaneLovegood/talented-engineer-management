import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  type OnModuleDestroy,
  type OnModuleInit,
  Optional,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import type { AuthUser } from '../auth/auth.types';
import type { SystemConfigDocument } from '../system-config/schemas/system-config.schema';
import { SystemConfigService } from '../system-config/system-config.service';
import { CalendarService } from '../user-workspace/services/calendar.service';
import { TasksService } from '../user-workspace/services/tasks.service';
import { AiAgentToolsService } from './ai-agent-tools.service';
import type {
  AiChatMessageResponse,
  AiCitation,
  AiConversationSummary,
  AiConversationTurn,
  AiHistoryResponse,
  AiImageAttachmentInput,
  AiStatusResponse,
  AiStreamStatusEvent,
  AiSuggestedAction,
  SendAiMessageResponse,
} from './ai-assistant.types';
import {
  buildFollowUpPrompts,
  buildSystemFallbackReply,
  mapAiChatMessage,
  mergePermittedActions,
} from './ai-assistant-prompt.helper';
import { AiCacheService } from './ai-cache.service';
import { parseEntityFromPath } from './ai-entity-context.helper';
import {
  buildQuickPrompts,
  filterPermittedGuides,
  isGreetingOrIdentityQuery,
} from './ai-knowledge.data';
import { AiLocalFallbackService } from './ai-local-fallback.service';
import {
  createAssistantMessageRecord,
  createUserMessageDocSafe,
  executeConfirmedPersonalAction,
  listUserConversations,
  loadRecentConversationTurns,
} from './ai-message-store.helper';
import { polishGroundedOutput, runOrchestratedLlmTurn } from './ai-orchestrator.helper';
import { AiProviderClient } from './ai-provider.client';
import {
  computeScopeCacheFingerprint,
  computeUserScopeSummary,
  detectSecurityViolation,
  sanitizeAssistantOutput,
} from './ai-security-guard';
import type {
  AiHistoryQueryDto,
  ConfirmAiPersonalActionDto,
  SendAiMessageDto,
  SubmitAiFeedbackDto,
} from './dto/ai-assistant.dto';
import { AiChatMessageEntity } from './schemas/ai-chat-message.schema';

export interface StreamCallbacks {
  onDelta?: (delta: string) => void;
  onStatus?: (status: AiStreamStatusEvent) => void;
  signal?: AbortSignal;
}

const CONFIG_L1_TTL_MS = 15_000;
const mapMessage = mapAiChatMessage;
const STATIC_SAFE_TOOLS = new Set([
  'get_app_navigation_guide',
  'get_system_guide_and_rules',
  'search_knowledge_base',
]);
const canCacheReply = (toolsUsed: ReadonlySet<string>, content: string, user: AuthUser) => {
  if (Array.from(toolsUsed).some((tool) => !STATIC_SAFE_TOOLS.has(tool))) {
    return false;
  }
  const lower = content.toLowerCase();
  return ![user.institutionalCode, user.name].some(
    (v) => v && v.trim().length >= 4 && lower.includes(v.trim().toLowerCase()),
  );
};

@Injectable()
export class AiAssistantService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(AiAssistantService.name);
  private cachedConfig: SystemConfigDocument | null = null;
  private configCachedAt = 0;
  private unsubscribeConfigListener: (() => void) | null = null;

  constructor(
    @InjectModel(AiChatMessageEntity.name)
    private readonly messageModel: Model<AiChatMessageEntity>,
    private readonly toolsService: AiAgentToolsService,
    private readonly providerClient: AiProviderClient,
    private readonly fallbackService: AiLocalFallbackService,
    private readonly systemConfigService: SystemConfigService,
    @Optional() private readonly cacheService?: AiCacheService,
    @Optional() private readonly tasksService?: TasksService,
    @Optional() private readonly calendarService?: CalendarService,
  ) {}

  onModuleInit(): void {
    this.unsubscribeConfigListener =
      this.systemConfigService?.registerUpdateListener?.(() => {
        this.cachedConfig = null;
        this.configCachedAt = 0;
      }) ?? null;
  }

  onModuleDestroy(): void {
    this.unsubscribeConfigListener?.();
    this.unsubscribeConfigListener = null;
  }

  getStatus(user: AuthUser, currentPath?: string): AiStatusResponse {
    const providerInfo = this.providerClient.getStatusInfo(this.cachedConfig?.assistantConfig);
    const isStudent = user.roleCodes.includes('STUDENT');

    return {
      available: true,
      isExternalLlmConfigured: providerInfo.isExternalLlmConfigured,
      mode: providerInfo.mode,
      model: providerInfo.model,
      provider: providerInfo.provider,
      providerLabel: providerInfo.providerLabel,
      quickPrompts: buildQuickPrompts(user, currentPath),
      roleLabel: computeUserScopeSummary(user),
      userAudience: isStudent ? 'STUDENT' : 'STAFF',
    };
  }

  async listConversations(user: AuthUser): Promise<AiConversationSummary[]> {
    return listUserConversations(this.messageModel, user.id);
  }

  async getHistory(user: AuthUser, query: AiHistoryQueryDto): Promise<AiHistoryResponse> {
    let conversationId = query.conversationId ?? null;
    if (!conversationId) {
      const latest = await this.messageModel
        .findOne({ userId: user.id })
        .sort({ createdAt: -1 })
        .select({ conversationId: 1 })
        .lean()
        .exec();
      conversationId = latest?.conversationId ?? null;
    }

    if (!conversationId) {
      return { conversationId: null, messages: [] };
    }

    const limit = query.limit ?? 50;
    const rows = await this.messageModel
      .find({ conversationId, userId: user.id })
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean()
      .exec();

    return { conversationId, messages: rows.reverse().map(mapMessage) };
  }

  async deleteConversation(user: AuthUser, conversationId: string): Promise<void> {
    await this.messageModel.deleteMany({ conversationId, userId: user.id }).exec();
  }

  async submitFeedback(
    user: AuthUser,
    messageId: string,
    dto: SubmitAiFeedbackDto,
  ): Promise<AiChatMessageResponse> {
    const updated = await this.messageModel
      .findOneAndUpdate(
        { _id: messageId, role: 'assistant', userId: user.id },
        {
          $set: {
            feedback: {
              comment: dto.comment?.trim() || null,
              rating: dto.rating,
              updatedAt: new Date(),
            },
          },
        },
        { returnDocument: 'after' },
      )
      .lean()
      .exec();

    if (!updated) {
      throw new NotFoundException('Không tìm thấy câu trả lời của Trợ lý ảo để đánh giá.');
    }

    return mapMessage(updated);
  }

  async confirmPersonalAction(
    user: AuthUser,
    dto: ConfirmAiPersonalActionDto,
  ): Promise<{ createdId: string; message: AiChatMessageResponse; type: string }> {
    return executeConfirmedPersonalAction({
      calendarService: this.calendarService,
      dto,
      messageModel: this.messageModel,
      tasksService: this.tasksService,
      user,
    });
  }

  async sendMessage(user: AuthUser, dto: SendAiMessageDto): Promise<SendAiMessageResponse> {
    return this.sendMessageStream(user, dto, {});
  }

  async sendMessageStream(
    user: AuthUser,
    dto: SendAiMessageDto,
    callbacksOrOnDelta: StreamCallbacks | ((delta: string) => void),
  ): Promise<SendAiMessageResponse> {
    const callbacks: StreamCallbacks =
      typeof callbacksOrOnDelta === 'function'
        ? { onDelta: callbacksOrOnDelta }
        : callbacksOrOnDelta;

    const existing = await this.messageModel
      .findOne({ clientMessageId: dto.clientMessageId, role: 'user', userId: user.id })
      .lean()
      .exec();

    if (existing) {
      const res = await this.handleExistingIdempotentSend(user, existing, dto.content);
      callbacks.onDelta?.(res.assistantMessage.content);
      return res;
    }

    const startedAt = Date.now();
    const conversationId = dto.conversationId ?? uuidv7();
    const [rawHistory, userDoc, preloadedConfig] = await Promise.all([
      dto.conversationId
        ? loadRecentConversationTurns(this.messageModel, user.id, conversationId)
        : Promise.resolve<AiConversationTurn[]>([]),
      createUserMessageDocSafe(this.messageModel, user.id, conversationId, dto),
      this.getCachedSystemConfig(),
    ]);
    const recentHistory =
      rawHistory.at(-1)?.role === 'user' && rawHistory.at(-1)?.content === dto.content
        ? rawHistory.slice(0, -1)
        : rawHistory;
    const agentOutput = await this.runAgent(
      user,
      dto.content,
      recentHistory,
      dto.currentPath,
      callbacks,
      dto.attachment,
      preloadedConfig,
    );
    const assistantDoc = await createAssistantMessageRecord(
      this.messageModel,
      user.id,
      conversationId,
      dto.currentPath,
      { ...agentOutput, latencyMs: Date.now() - startedAt },
    );

    return {
      assistantMessage: mapMessage(assistantDoc),
      conversationId,
      userMessage: mapMessage(userDoc),
    };
  }

  private async getCachedSystemConfig(): Promise<SystemConfigDocument | null> {
    const now = Date.now();
    if (this.cachedConfig && now - this.configCachedAt < CONFIG_L1_TTL_MS) {
      return this.cachedConfig;
    }
    try {
      const config = await this.systemConfigService?.getConfig?.();
      if (config) {
        this.cachedConfig = config;
        this.configCachedAt = now;
        return config;
      }
    } catch {
      // Ignore transient config read errors
    }
    return null;
  }

  private async handleExistingIdempotentSend(
    user: AuthUser,
    existingUserMsg: AiChatMessageEntity,
    content: string,
  ): Promise<SendAiMessageResponse> {
    if (existingUserMsg.content !== content) {
      throw new ConflictException('Mã tin nhắn đã được sử dụng cho nội dung khác.');
    }

    const reply = await this.messageModel
      .findOne({
        conversationId: existingUserMsg.conversationId,
        createdAt: { $gte: existingUserMsg.createdAt },
        role: 'assistant',
        userId: user.id,
      })
      .sort({ createdAt: 1 })
      .lean()
      .exec();

    if (reply) {
      return {
        assistantMessage: mapMessage(reply),
        conversationId: existingUserMsg.conversationId,
        userMessage: mapMessage(existingUserMsg),
      };
    }

    const startedAt = Date.now();
    const agentOutput = await this.runAgent(
      user,
      content,
      [],
      existingUserMsg.currentPath ?? undefined,
      {},
    );
    const createdReply = await createAssistantMessageRecord(
      this.messageModel,
      user.id,
      existingUserMsg.conversationId,
      existingUserMsg.currentPath,
      { ...agentOutput, latencyMs: Date.now() - startedAt },
    );

    return {
      assistantMessage: mapMessage(createdReply),
      conversationId: existingUserMsg.conversationId,
      userMessage: mapMessage(existingUserMsg),
    };
  }

  private async runAgent(
    user: AuthUser,
    userMessage: string,
    history: AiConversationTurn[],
    currentPath: string | undefined,
    callbacks: StreamCallbacks,
    attachment?: AiImageAttachmentInput,
    preloadedConfig?: SystemConfigDocument | null,
  ) {
    const { onDelta, onStatus, signal } = callbacks;
    const violation = detectSecurityViolation(user, userMessage);
    if (violation) {
      this.logger.warn(
        `Blocked AI security/scope policy violation (${violation.category}) for user ${user.id}`,
      );
      onDelta?.(violation.reply);
      return buildSystemFallbackReply(violation.reply, 'kstn-security-guard');
    }

    const config =
      preloadedConfig !== undefined ? preloadedConfig : await this.getCachedSystemConfig();

    if (config?.assistantConfig?.enabled === false) {
      const disabledMsg = buildSystemFallbackReply(
        'Trợ lý ảo hiện đang tạm thời tắt theo cấu hình hệ thống. Vui lòng liên hệ Quản trị viên để được hỗ trợ.',
        'kstn-system',
      );
      onDelta?.(disabledMsg.content);
      return disabledMsg;
    }

    if (!attachment && isGreetingOrIdentityQuery(userMessage)) {
      const fb = await this.fallbackService.answer(
        user,
        userMessage,
        config?.assistantConfig?.assistantName,
        currentPath,
      );
      onDelta?.(fb.content);
      return fb;
    }

    const toolsUsed = new Set<string>();
    const collectedActions: AiSuggestedAction[] = [];
    const collectedCitations: AiCitation[] = [];
    const permittedHrefs = new Set(filterPermittedGuides(user).map((g) => g.href));
    const scopeCacheKey = computeScopeCacheFingerprint(user);
    const isCacheableStatic =
      !attachment &&
      !parseEntityFromPath(currentPath) &&
      (this.cacheService?.isStaticCacheableQuery(userMessage, history.length) ?? false);
    const cached =
      isCacheableStatic && this.cacheService
        ? await this.cacheService.getStaticQaResponse(scopeCacheKey, userMessage)
        : null;

    if (cached) {
      mergePermittedActions(collectedActions, cached.suggestedActions, permittedHrefs);
      onDelta?.(cached.content);
      return {
        ...cached,
        suggestedActions: collectedActions.slice(0, 3),
        toolsUsed: Array.from(new Set([...cached.toolsUsed, 'redis_qa_cache'])),
      };
    }

    let streamedAnything = false;
    const wrappedOnDelta = onDelta
      ? (delta: string) => {
          streamedAnything = true;
          onDelta(delta);
        }
      : undefined;

    const orchestrated = await runOrchestratedLlmTurn({
      assistantConfig: config?.assistantConfig,
      attachment,
      collectedActions,
      collectedCitations,
      currentPath,
      history,
      onDelta: wrappedOnDelta,
      onStatus,
      permittedHrefs,
      providerClient: this.providerClient,
      signal,
      toolsService: this.toolsService,
      toolsUsed,
      user,
      userMessage,
    });
    const { llmResult, pendingAction } = orchestrated;
    let resolvedVisualGuide = orchestrated.visualGuide;

    if (llmResult) {
      const safeContent = polishGroundedOutput(sanitizeAssistantOutput(llmResult.content));
      if (!safeContent) {
        const fb = await this.fallbackService.answer(user, userMessage, undefined, currentPath);
        onDelta?.(fb.content);
        return fb;
      }

      if (!streamedAnything) {
        onDelta?.(safeContent);
      }

      if (
        collectedActions.length === 0 &&
        !toolsUsed.has('get_app_navigation_guide') &&
        !toolsUsed.has('get_cycle_details_and_criteria') &&
        !toolsUsed.has('estimate_student_score')
      ) {
        const navResult = await this.toolsService.executeTool(
          user,
          'get_app_navigation_guide',
          { topic: userMessage },
          currentPath,
        );
        const navData = navResult.data as { hasExactMatch?: boolean };
        mergePermittedActions(collectedActions, navResult.suggestedActions, permittedHrefs);
        if (navData.hasExactMatch && !resolvedVisualGuide && navResult.visualGuide) {
          resolvedVisualGuide = navResult.visualGuide;
        }
      }

      const toolsList = Array.from(toolsUsed);
      const isStudent = user.roleCodes.includes('STUDENT');
      const finalResult = {
        citations: collectedCitations.slice(0, 4),
        content: safeContent,
        followUpPrompts: buildFollowUpPrompts({ isStudent, toolsUsed: toolsList, userMessage }),
        model: llmResult.model,
        pendingAction,
        provider: llmResult.provider,
        suggestedActions: collectedActions.slice(0, 3),
        tokenUsage: llmResult.usage ?? null,
        toolsUsed: toolsList,
        visualGuide: resolvedVisualGuide,
      };
      if (isCacheableStatic && !pendingAction && canCacheReply(toolsUsed, safeContent, user)) {
        void this.cacheService?.setStaticQaResponse(scopeCacheKey, userMessage, finalResult);
      }
      return finalResult;
    }

    const fallbackAns = await this.fallbackService.answer(
      user,
      userMessage,
      config?.assistantConfig?.assistantName,
      currentPath,
    );
    onDelta?.(fallbackAns.content);
    return fallbackAns;
  }
}
