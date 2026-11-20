import { ConflictException, Injectable, Logger, Optional } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import type { AuthUser } from '../auth/auth.types';
import { SystemConfigService } from '../system-config/system-config.service';
import { AiAgentToolsService } from './ai-agent-tools.service';
import type {
  AiConversationSummary,
  AiConversationTurn,
  AiHistoryResponse,
  AiStatusResponse,
  AiSuggestedAction,
  AiVisualGuide,
  SendAiMessageResponse,
} from './ai-assistant.types';
import {
  buildAssistantSystemPrompt,
  buildCompactSnapshotText,
  buildSystemFallbackReply,
  mapAiChatMessage,
  mergePermittedActions,
} from './ai-assistant-prompt.helper';
import { AiCacheService } from './ai-cache.service';
import {
  buildQuickPrompts,
  filterPermittedGuides,
  isGreetingOrIdentityQuery,
} from './ai-knowledge.data';
import { AiLocalFallbackService } from './ai-local-fallback.service';
import { AiProviderClient } from './ai-provider.client';
import {
  computeUserScopeSummary,
  detectSecurityViolation,
  sanitizeAssistantOutput,
} from './ai-security-guard';
import type { AiHistoryQueryDto, SendAiMessageDto } from './dto/ai-assistant.dto';
import { AiChatMessageEntity } from './schemas/ai-chat-message.schema';

const mapMessage = mapAiChatMessage;

@Injectable()
export class AiAssistantService {
  private readonly logger = new Logger(AiAssistantService.name);

  constructor(
    @InjectModel(AiChatMessageEntity.name)
    private readonly messageModel: Model<AiChatMessageEntity>,
    private readonly toolsService: AiAgentToolsService,
    private readonly providerClient: AiProviderClient,
    private readonly fallbackService: AiLocalFallbackService,
    private readonly systemConfigService: SystemConfigService,
    @Optional() private readonly cacheService?: AiCacheService,
  ) {}

  getStatus(user: AuthUser): AiStatusResponse {
    const providerInfo = this.providerClient.getStatusInfo();
    const isStudent = user.roleCodes.includes('STUDENT');

    return {
      available: true,
      isExternalLlmConfigured: providerInfo.isExternalLlmConfigured,
      mode: providerInfo.mode,
      model: providerInfo.model,
      provider: providerInfo.provider,
      providerLabel: providerInfo.providerLabel,
      quickPrompts: buildQuickPrompts(user),
      roleLabel: computeUserScopeSummary(user),
      userAudience: isStudent ? 'STUDENT' : 'STAFF',
    };
  }

  async listConversations(user: AuthUser): Promise<AiConversationSummary[]> {
    const rows = await this.messageModel
      .aggregate<{
        _id: string;
        firstUserMessage: string | null;
        lastMessage: AiChatMessageEntity;
        messageCount: number;
      }>([
        { $match: { userId: user.id } },
        { $sort: { createdAt: 1 } },
        {
          $group: {
            _id: '$conversationId',
            firstUserMessage: {
              $first: {
                $cond: [{ $eq: ['$role', 'user'] }, '$content', null],
              },
            },
            lastMessage: { $last: '$$ROOT' },
            messageCount: { $sum: 1 },
          },
        },
        { $sort: { 'lastMessage.createdAt': -1 } },
        { $limit: 20 },
      ])
      .exec();

    return rows.map((row) => {
      const src = (row.firstUserMessage ?? row.lastMessage.content).trim();
      const preview = row.lastMessage.content.trim();
      return {
        conversationId: row._id,
        lastMessagePreview: preview.length > 90 ? `${preview.slice(0, 90)}...` : preview,
        messageCount: row.messageCount,
        title: (src.length > 56 ? `${src.slice(0, 56)}...` : src) || 'Cuộc trò chuyện hỗ trợ',
        updatedAt: row.lastMessage.createdAt.toISOString(),
      };
    });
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

    return {
      conversationId,
      messages: rows.reverse().map(mapMessage),
    };
  }

  async deleteConversation(user: AuthUser, conversationId: string): Promise<void> {
    await this.messageModel.deleteMany({ conversationId, userId: user.id }).exec();
  }

  async sendMessage(user: AuthUser, dto: SendAiMessageDto): Promise<SendAiMessageResponse> {
    return this.sendMessageStream(user, dto, () => {});
  }

  async sendMessageStream(
    user: AuthUser,
    dto: SendAiMessageDto,
    onDelta: (delta: string) => void,
  ): Promise<SendAiMessageResponse> {
    const existing = await this.messageModel
      .findOne({ clientMessageId: dto.clientMessageId, role: 'user', userId: user.id })
      .lean()
      .exec();

    if (existing) {
      const res = await this.handleExistingIdempotentSend(user, existing, dto.content);
      onDelta(res.assistantMessage.content);
      return res;
    }

    const conversationId = dto.conversationId ?? uuidv7();
    const recentHistory = await this.loadConversationTurns(user.id, conversationId);
    const userDoc = await this.createUserMessageSafe(user.id, conversationId, dto);
    const agentOutput = await this.runAgent(
      user,
      dto.content,
      recentHistory,
      dto.currentPath,
      onDelta,
    );
    const assistantDoc = await this.createAssistantMessageDoc(
      user.id,
      conversationId,
      dto.currentPath,
      agentOutput,
    );

    return {
      assistantMessage: mapMessage(assistantDoc),
      conversationId,
      userMessage: mapMessage(userDoc),
    };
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

    const agentOutput = await this.runAgent(
      user,
      content,
      [],
      existingUserMsg.currentPath ?? undefined,
    );
    const createdReply = await this.createAssistantMessageDoc(
      user.id,
      existingUserMsg.conversationId,
      existingUserMsg.currentPath,
      agentOutput,
    );

    return {
      assistantMessage: mapMessage(createdReply),
      conversationId: existingUserMsg.conversationId,
      userMessage: mapMessage(existingUserMsg),
    };
  }

  private async createAssistantMessageDoc(
    userId: string,
    conversationId: string,
    currentPath: string | null | undefined,
    output: {
      content: string;
      model?: string | null;
      provider?: AiChatMessageEntity['provider'];
      suggestedActions: AiSuggestedAction[];
      toolsUsed: string[];
      visualGuide?: AiVisualGuide | null;
    },
  ): Promise<AiChatMessageEntity> {
    const doc = await this.messageModel.create({
      _id: uuidv7(),
      clientMessageId: null,
      content: output.content,
      conversationId,
      currentPath: currentPath ?? null,
      model: output.model ?? null,
      provider: output.provider ?? null,
      role: 'assistant',
      suggestedActions: output.suggestedActions,
      toolsUsed: output.toolsUsed,
      userId,
      visualGuide: output.visualGuide ?? null,
    });
    return doc.toObject();
  }

  private async createUserMessageSafe(
    userId: string,
    conversationId: string,
    dto: SendAiMessageDto,
  ): Promise<AiChatMessageEntity> {
    try {
      const created = await this.messageModel.create({
        _id: uuidv7(),
        clientMessageId: dto.clientMessageId,
        content: dto.content,
        conversationId,
        currentPath: dto.currentPath ?? null,
        model: null,
        provider: null,
        role: 'user',
        suggestedActions: [],
        toolsUsed: [],
        userId,
        visualGuide: null,
      });
      return created.toObject();
    } catch (error) {
      if ((error as { code?: number }).code === 11000) {
        const found = await this.messageModel
          .findOne({ clientMessageId: dto.clientMessageId, role: 'user', userId })
          .lean()
          .exec();
        if (found) {
          return found;
        }
      }
      throw error;
    }
  }

  private async loadConversationTurns(
    userId: string,
    conversationId: string,
  ): Promise<AiConversationTurn[]> {
    const rows = await this.messageModel
      .find({ conversationId, userId })
      .sort({ createdAt: -1 })
      .limit(10)
      .select({ content: 1, role: 1 })
      .lean()
      .exec();
    return rows.reverse().map((row) => ({ content: row.content, role: row.role }));
  }

  private async runAgent(
    user: AuthUser,
    userMessage: string,
    history: AiConversationTurn[],
    currentPath?: string,
    onDelta?: (delta: string) => void,
  ) {
    const violation = detectSecurityViolation(user, userMessage);
    if (violation) {
      this.logger.warn(
        `Blocked AI security/scope policy violation (${violation.category}) for user ${user.id}`,
      );
      onDelta?.(violation.reply);
      return buildSystemFallbackReply(violation.reply, 'kstn-security-guard');
    }

    const config = await this.systemConfigService?.getConfig?.().catch(() => null);
    if (config?.assistantConfig?.enabled === false) {
      const disabledMsg = buildSystemFallbackReply(
        'Trợ lý ảo hiện đang tạm thời tắt theo cấu hình hệ thống. Vui lòng liên hệ Quản trị viên để được hỗ trợ.',
        'kstn-system',
      );
      onDelta?.(disabledMsg.content);
      return disabledMsg;
    }

    if (isGreetingOrIdentityQuery(userMessage)) {
      const fb = await this.fallbackService.answer(
        user,
        userMessage,
        config?.assistantConfig?.assistantName,
      );
      onDelta?.(fb.content);
      return fb;
    }

    const toolsUsed = new Set<string>();
    const collectedActions: AiSuggestedAction[] = [];
    let resolvedVisualGuide: AiVisualGuide | null = null;
    const permittedHrefs = new Set(filterPermittedGuides(user).map((g) => g.href));
    const audience: 'STUDENT' | 'STAFF' = user.roleCodes.includes('STUDENT') ? 'STUDENT' : 'STAFF';
    const isCacheableStatic =
      this.cacheService?.isStaticCacheableQuery(userMessage, history.length) ?? false;

    if (isCacheableStatic && this.cacheService) {
      const cached = await this.cacheService.getStaticQaResponse(audience, userMessage);
      if (cached) {
        mergePermittedActions(collectedActions, cached.suggestedActions, permittedHrefs);
        onDelta?.(cached.content);
        return {
          ...cached,
          suggestedActions: collectedActions.slice(0, 3),
          toolsUsed: Array.from(new Set([...cached.toolsUsed, 'redis_qa_cache'])),
        };
      }
    }

    const systemPrompt = buildAssistantSystemPrompt(user, currentPath, config?.assistantConfig);
    const toolDeclarations = this.toolsService.getDeclarations(user);

    const llmResult = await this.providerClient.runWithFallback({
      customInstructions: config?.assistantConfig?.systemInstructions,
      history,
      modelOverride: config?.assistantConfig?.modelOverride,
      onDelta,
      onToolCall: async (name, args) => {
        toolsUsed.add(name);
        const result = await this.toolsService.executeTool(user, name, args);
        mergePermittedActions(collectedActions, result.suggestedActions, permittedHrefs);
        if (result.visualGuide && !resolvedVisualGuide) {
          resolvedVisualGuide = result.visualGuide;
        }
        return result;
      },
      preloadContext: async () => {
        const snapshot = await this.buildGroundedSnapshot(
          user,
          userMessage,
          toolsUsed,
          collectedActions,
          permittedHrefs,
        );
        if (snapshot.visualGuide && !resolvedVisualGuide) {
          resolvedVisualGuide = snapshot.visualGuide;
        }
        return snapshot.text;
      },
      systemPrompt,
      temperature: config?.assistantConfig?.temperature,
      tools: toolDeclarations,
      userMessage,
    });

    if (llmResult) {
      const safeContent = sanitizeAssistantOutput(llmResult.content);
      if (!safeContent) {
        const fb = await this.fallbackService.answer(user, userMessage);
        onDelta?.(fb.content);
        return fb;
      }

      if (collectedActions.length === 0 || !resolvedVisualGuide) {
        const navResult = await this.toolsService.executeTool(user, 'get_app_navigation_guide', {
          topic: userMessage,
        });
        const navData = navResult.data as { hasExactMatch?: boolean };
        mergePermittedActions(collectedActions, navResult.suggestedActions, permittedHrefs);
        if (navData.hasExactMatch && !resolvedVisualGuide && navResult.visualGuide) {
          resolvedVisualGuide = navResult.visualGuide;
        }
      }
      const finalResult = {
        content: safeContent,
        model: llmResult.model,
        provider: llmResult.provider,
        suggestedActions: collectedActions.slice(0, 3),
        toolsUsed: Array.from(toolsUsed),
        visualGuide: resolvedVisualGuide,
      };
      if (isCacheableStatic && this.cacheService) {
        void this.cacheService.setStaticQaResponse(audience, userMessage, finalResult);
      }
      return finalResult;
    }

    const fallbackAns = await this.fallbackService.answer(user, userMessage);
    onDelta?.(fallbackAns.content);
    return fallbackAns;
  }

  private async buildGroundedSnapshot(
    user: AuthUser,
    userMessage: string,
    toolsUsed: Set<string>,
    collectedActions: AiSuggestedAction[],
    permittedHrefs: Set<string>,
  ): Promise<{ text: string; visualGuide: AiVisualGuide | null }> {
    const isStudent = user.roleCodes.includes('STUDENT');
    const statusTool = isStudent ? 'get_student_status' : 'get_staff_workspace_overview';
    const [statusRes, guideRes, navRes, kbRes] = await Promise.all([
      this.toolsService.executeTool(user, statusTool),
      this.toolsService.executeTool(user, 'get_system_guide_and_rules'),
      this.toolsService.executeTool(user, 'get_app_navigation_guide', { topic: userMessage }),
      this.toolsService.executeTool(user, 'search_knowledge_base', { query: userMessage }),
    ]);

    toolsUsed.add(statusTool);
    toolsUsed.add('get_app_navigation_guide');
    mergePermittedActions(collectedActions, statusRes.suggestedActions, permittedHrefs);

    const navData = navRes.data as {
      guides?: Array<{ label: string; steps: string[] }>;
      hasExactMatch?: boolean;
    };
    if (navData.hasExactMatch) {
      mergePermittedActions(collectedActions, navRes.suggestedActions, permittedHrefs);
    }

    const kbHits =
      (kbRes.data as { hits?: Array<{ excerpt: string; heading: string }> }).hits ?? [];
    if (kbHits.length > 0) {
      toolsUsed.add('search_knowledge_base');
    }

    const guideData = guideRes.data as {
      allowedEvidenceExtensions?: string;
      contactEmail?: string;
      maxEvidenceFileSizeMb?: number;
    };

    return {
      text: buildCompactSnapshotText({
        guides: navData.guides ?? [],
        hasExactGuideMatch: Boolean(navData.hasExactMatch),
        kbHits,
        rules: guideData,
        statusData: statusRes.data,
      }),
      visualGuide: navData.hasExactMatch ? (navRes.visualGuide ?? null) : null,
    };
  }
}
