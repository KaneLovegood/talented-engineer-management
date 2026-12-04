import { Injectable, Optional } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';

import type { AuthUser } from '../auth/auth.types';
import { SystemConfigService } from '../system-config/system-config.service';
import type { AiAdminAnalyticsResponse, AiPlaygroundResponse } from './ai-assistant.types';
import { buildAssistantSystemPrompt, buildCompactSnapshotText } from './ai-assistant-prompt.helper';
import { AiCacheService } from './ai-cache.service';
import { filterPermittedGuides, matchGuidesByTopic } from './ai-knowledge.data';
import { AiKnowledgeBaseService } from './ai-knowledge-base.service';
import { AiProviderClient } from './ai-provider.client';
import { detectSecurityViolation, sanitizeAssistantOutput } from './ai-security-guard';
import { resolveVisualGuideForEntry } from './ai-visual-guides.data';
import type { AiPlaygroundDto } from './dto/ai-assistant.dto';
import { AiChatMessageEntity } from './schemas/ai-chat-message.schema';

function buildSimulatedUser(audience: 'STUDENT' | 'STAFF'): AuthUser {
  if (audience === 'STUDENT') {
    return {
      createdAt: null,
      email: 'playground-student@student.iuh.edu.vn',
      facultyCodes: ['FIT'],
      id: 'playground-student',
      institutionalCode: '21000000',
      majorCodes: ['SE'],
      name: 'Sinh viên kiểm thử',
      permissions: ['ACHIEVEMENT_READ', 'ACHIEVEMENT_CREATE'],
      programIds: [],
      roleCodes: ['STUDENT'],
    };
  }
  return {
    createdAt: null,
    email: 'playground-staff@iuh.edu.vn',
    facultyCodes: ['FIT'],
    id: 'playground-staff',
    institutionalCode: 'GV000',
    majorCodes: ['SE'],
    name: 'Giảng viên kiểm thử',
    permissions: [
      'PROGRAM_READ',
      'PROGRAM_CYCLE_READ',
      'CRITERIA_READ',
      'COORDINATOR_READ',
      'SYSTEM_CONFIG_READ',
    ],
    programIds: [],
    roleCodes: ['KSTN_PROGRAM_COORDINATOR'],
  };
}

@Injectable()
export class AiAdminOpsService {
  constructor(
    @InjectModel(AiChatMessageEntity.name)
    private readonly messageModel: Model<AiChatMessageEntity>,
    private readonly knowledgeBaseService: AiKnowledgeBaseService,
    private readonly providerClient: AiProviderClient,
    private readonly systemConfigService: SystemConfigService,
    @Optional() private readonly cacheService?: AiCacheService,
  ) {}

  async getAdminAnalytics(): Promise<AiAdminAnalyticsResponse> {
    const since = new Date(Date.now() - 30 * 86_400_000);
    const providerInfo = this.providerClient.getStatusInfo();
    const candidates = this.providerClient.getProviderHealthSnapshot();

    const [cacheStats, kbStats, usageRows, feedbackCounts, recentDownRows] = await Promise.all([
      this.cacheService
        ? this.cacheService.getCacheStats()
        : Promise.resolve({ hits: 0, localEntries: 0, misses: 0, redisReady: false, version: 1 }),
      this.knowledgeBaseService.getStats(),
      this.messageModel
        .aggregate<{
          avgLatencyMs: number | null;
          conversations: string[];
          totalAssistantReplies: number;
          totalUserMessages: number;
        }>([
          { $match: { createdAt: { $gte: since } } },
          {
            $group: {
              _id: null,
              avgLatencyMs: {
                $avg: {
                  $cond: [
                    { $and: [{ $eq: ['$role', 'assistant'] }, { $gt: ['$latencyMs', 0] }] },
                    '$latencyMs',
                    null,
                  ],
                },
              },
              conversations: { $addToSet: '$conversationId' },
              totalAssistantReplies: { $sum: { $cond: [{ $eq: ['$role', 'assistant'] }, 1, 0] } },
              totalUserMessages: { $sum: { $cond: [{ $eq: ['$role', 'user'] }, 1, 0] } },
            },
          },
        ])
        .exec(),
      this.messageModel
        .aggregate<{ _id: 'up' | 'down'; count: number }>([
          { $match: { 'feedback.rating': { $in: ['up', 'down'] }, role: 'assistant' } },
          { $group: { _id: '$feedback.rating', count: { $sum: 1 } } },
        ])
        .exec(),
      this.messageModel
        .find({ 'feedback.rating': 'down', role: 'assistant' })
        .sort({ 'feedback.updatedAt': -1, createdAt: -1 })
        .limit(10)
        .select({ _id: 1, content: 1, conversationId: 1, createdAt: 1, feedback: 1 })
        .lean()
        .exec(),
    ]);

    const usage = usageRows[0];
    const upCount = feedbackCounts.find((r) => r._id === 'up')?.count ?? 0;
    const downCount = feedbackCounts.find((r) => r._id === 'down')?.count ?? 0;
    const totalRated = upCount + downCount;

    const recentDownvoted = await Promise.all(
      recentDownRows.map(async (row) => {
        const prevUser = await this.messageModel
          .findOne({
            conversationId: row.conversationId,
            createdAt: { $lte: row.createdAt },
            role: 'user',
          })
          .sort({ createdAt: -1 })
          .select({ content: 1 })
          .lean()
          .exec();

        return {
          assistantExcerpt:
            row.content.length > 180 ? `${row.content.slice(0, 180)}...` : row.content,
          comment: row.feedback?.comment ?? null,
          createdAt: row.createdAt.toISOString(),
          messageId: row._id,
          userQuestion: prevUser?.content?.slice(0, 180) ?? '(Không tìm thấy câu hỏi gốc)',
        };
      }),
    );

    return {
      cache: cacheStats,
      feedback: {
        downCount,
        recentDownvoted,
        satisfactionRate: totalRated > 0 ? Math.round((upCount / totalRated) * 1000) / 10 : null,
        upCount,
      },
      knowledgeBase: kbStats,
      provider: {
        activeModel: providerInfo.model,
        activeProvider: providerInfo.provider,
        candidates,
        isExternalLlmConfigured: providerInfo.isExternalLlmConfigured,
        mode: providerInfo.mode,
      },
      usageLast30Days: {
        avgLatencyMs:
          typeof usage?.avgLatencyMs === 'number' ? Math.round(usage.avgLatencyMs) : null,
        totalAssistantReplies: usage?.totalAssistantReplies ?? 0,
        totalConversations: usage?.conversations?.length ?? 0,
        totalUserMessages: usage?.totalUserMessages ?? 0,
      },
    };
  }

  async clearCache(): Promise<{ cleared: boolean; version: number }> {
    await this.knowledgeBaseService.invalidate();
    const version = (await this.cacheService?.getVersion()) ?? 1;
    return { cleared: true, version };
  }

  async runPlayground(dto: AiPlaygroundDto): Promise<AiPlaygroundResponse> {
    const startMs = Date.now();
    const simUser = buildSimulatedUser(dto.audience);
    const securityVerdict = detectSecurityViolation(simUser, dto.query);
    const permittedGuides = filterPermittedGuides(simUser);
    const matched = matchGuidesByTopic(permittedGuides, dto.query).slice(0, 4);
    const topEntry = matched[0];
    const visualGuide = topEntry
      ? resolveVisualGuideForEntry(topEntry.topic, topEntry.audience)
      : null;

    const kbHits = await this.knowledgeBaseService.searchByAudience(
      dto.audience,
      dto.query,
      5,
      dto.currentPath,
    );

    let llmReply: AiPlaygroundResponse['llmReply'] = null;
    if (dto.runLlm && !securityVerdict) {
      const config = await this.systemConfigService.getConfig().catch(() => null);
      const systemPrompt = buildAssistantSystemPrompt(
        simUser,
        dto.currentPath,
        config?.assistantConfig,
      );
      const snapshot = buildCompactSnapshotText({
        guides: matched.map((g) => ({ label: g.label, steps: g.steps })),
        hasExactGuideMatch: matched.length > 0,
        kbHits,
        rules: {
          allowedEvidenceExtensions: config?.allowedEvidenceExtensions,
          contactEmail: config?.contactEmail,
          maxEvidenceFileSizeMb: config?.maxEvidenceFileSizeMb,
        },
      });

      const result = await this.providerClient.runWithFallback({
        customInstructions: config?.assistantConfig?.systemInstructions,
        history: [],
        modelOverride: config?.assistantConfig?.modelOverride,
        onToolCall: async (name) => ({ data: { hits: kbHits }, name }),
        preloadContext: async () => snapshot,
        systemPrompt: `${systemPrompt}\n<du_lieu_he_thong_chi_doc>\n${snapshot}\n</du_lieu_he_thong_chi_doc>`,
        temperature: config?.assistantConfig?.temperature,
        tools: [],
        userMessage: dto.query,
      });

      if (result) {
        const safe = sanitizeAssistantOutput(result.content);
        if (safe) {
          llmReply = {
            content: safe,
            model: result.model,
            provider: result.provider,
            toolsUsed: ['playground_rag'],
          };
        }
      }
    }

    return {
      kbHits,
      latencyMs: Date.now() - startMs,
      llmReply,
      matchedGuides: matched.map((g) => ({ href: g.href, label: g.label, topic: g.topic })),
      securityVerdict,
      visualGuide,
    };
  }
}
