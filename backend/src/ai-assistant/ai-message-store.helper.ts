import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { Model } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import type { AuthUser } from '../auth/auth.types';
import type { CalendarService } from '../user-workspace/services/calendar.service';
import type { TasksService } from '../user-workspace/services/tasks.service';
import type {
  AiAdminAnalyticsResponse,
  AiChatMessageResponse,
  AiCitation,
  AiConversationSummary,
  AiConversationTurn,
  AiPendingAction,
  AiSuggestedAction,
  AiTokenUsage,
  AiVisualGuide,
} from './ai-assistant.types';
import { mapAiChatMessage, mapConversationSummaryRow } from './ai-assistant-prompt.helper';
import type { ConfirmAiPersonalActionDto, SendAiMessageDto } from './dto/ai-assistant.dto';
import type { AiChatMessageEntity } from './schemas/ai-chat-message.schema';

export interface AssistantMessagePersistPayload {
  citations?: AiCitation[];
  content: string;
  followUpPrompts?: string[];
  latencyMs?: number;
  model?: string | null;
  pendingAction?: AiPendingAction | null;
  provider?: AiChatMessageEntity['provider'];
  suggestedActions: AiSuggestedAction[];
  tokenUsage?: AiTokenUsage | null;
  toolsUsed: string[];
  visualGuide?: AiVisualGuide | null;
}

export async function listUserConversations(
  messageModel: Model<AiChatMessageEntity>,
  userId: string,
): Promise<AiConversationSummary[]> {
  const rows = await messageModel
    .aggregate<{
      _id: string;
      firstUserMessage: string | null;
      lastMessage: { content: string; createdAt: Date; role: string };
      messageCount: number;
    }>([
      { $match: { userId } },
      { $sort: { createdAt: 1 } },
      {
        $group: {
          _id: '$conversationId',
          firstUserMessage: {
            $first: { $cond: [{ $eq: ['$role', 'user'] }, '$content', null] },
          },
          lastMessage: { $last: { content: '$content', createdAt: '$createdAt', role: '$role' } },
          messageCount: { $sum: 1 },
        },
      },
      { $sort: { 'lastMessage.createdAt': -1 } },
      { $limit: 30 },
    ])
    .exec();

  return rows.map(mapConversationSummaryRow);
}

export async function loadRecentConversationTurns(
  messageModel: Model<AiChatMessageEntity>,
  userId: string,
  conversationId: string,
): Promise<AiConversationTurn[]> {
  const rows = await messageModel
    .find({ conversationId, userId })
    .sort({ createdAt: -1 })
    .limit(10)
    .select({ content: 1, role: 1 })
    .lean()
    .exec();
  return rows.reverse().map((row) => ({ content: row.content, role: row.role }));
}

export async function createUserMessageDocSafe(
  messageModel: Model<AiChatMessageEntity>,
  userId: string,
  conversationId: string,
  dto: SendAiMessageDto,
): Promise<AiChatMessageEntity> {
  try {
    const created = await messageModel.create({
      _id: uuidv7(),
      attachmentName: dto.attachment?.name?.trim() || (dto.attachment ? 'Ảnh minh chứng' : null),
      citations: [],
      clientMessageId: dto.clientMessageId,
      content: dto.content,
      conversationId,
      currentPath: dto.currentPath ?? null,
      feedback: null,
      followUpPrompts: [],
      latencyMs: null,
      model: null,
      pendingAction: null,
      provider: null,
      role: 'user',
      suggestedActions: [],
      tokenUsage: null,
      toolsUsed: [],
      userId,
      visualGuide: null,
    });
    return created.toObject();
  } catch (error) {
    if ((error as { code?: number }).code === 11000) {
      const found = await messageModel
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

export async function createAssistantMessageRecord(
  messageModel: Model<AiChatMessageEntity>,
  userId: string,
  conversationId: string,
  currentPath: string | null | undefined,
  output: AssistantMessagePersistPayload,
): Promise<AiChatMessageEntity> {
  const doc = await messageModel.create({
    _id: uuidv7(),
    attachmentName: null,
    citations: output.citations ?? [],
    clientMessageId: null,
    content: output.content,
    conversationId,
    currentPath: currentPath ?? null,
    feedback: null,
    followUpPrompts: output.followUpPrompts ?? [],
    latencyMs: output.latencyMs ?? null,
    model: output.model ?? null,
    pendingAction: output.pendingAction ?? null,
    provider: output.provider ?? null,
    role: 'assistant',
    suggestedActions: output.suggestedActions,
    tokenUsage: output.tokenUsage ?? null,
    toolsUsed: output.toolsUsed,
    userId,
    visualGuide: output.visualGuide ?? null,
  });
  return doc.toObject();
}

export async function executeConfirmedPersonalAction(params: {
  calendarService?: CalendarService;
  dto: ConfirmAiPersonalActionDto;
  messageModel: Model<AiChatMessageEntity>;
  tasksService?: TasksService;
  user: AuthUser;
}): Promise<{ createdId: string; message: AiChatMessageResponse; type: string }> {
  const { calendarService, dto, messageModel, tasksService, user } = params;
  const existingMsg = await messageModel
    .findOne({ _id: dto.messageId, role: 'assistant', userId: user.id })
    .lean()
    .exec();
  if (!existingMsg) {
    throw new NotFoundException('Không tìm thấy đề xuất hành động của Trợ lý ảo.');
  }
  if (existingMsg.pendingAction?.status === 'confirmed') {
    throw new BadRequestException('Đề xuất nhắc việc này đã được xác nhận tạo trước đó.');
  }

  let createdId = '';
  if (dto.type === 'CREATE_TASK') {
    if (!tasksService) {
      throw new BadRequestException('Dịch vụ Nhiệm vụ cá nhân hiện không khả dụng.');
    }
    const created = await tasksService.create(user, {
      dueDate: dto.dueDate || undefined,
      title: dto.title,
    });
    createdId = created.id;
  } else {
    if (!calendarService) {
      throw new BadRequestException('Dịch vụ Lịch cá nhân hiện không khả dụng.');
    }
    const startIso =
      dto.startTime || dto.dueDate || new Date(Date.now() + 86_400_000).toISOString();
    const endIso = dto.endTime || new Date(new Date(startIso).getTime() + 3_600_000).toISOString();
    const created = await calendarService.createEvent(user, {
      endTime: endIso,
      location: dto.location || undefined,
      startTime: startIso,
      title: dto.title,
    });
    createdId = created.id;
  }

  const updated = await messageModel
    .findOneAndUpdate(
      { _id: dto.messageId, role: 'assistant', userId: user.id },
      {
        $set: {
          pendingAction: {
            ...(existingMsg.pendingAction ?? { id: uuidv7(), title: dto.title, type: dto.type }),
            dueDate: dto.dueDate ?? existingMsg.pendingAction?.dueDate ?? null,
            endTime: dto.endTime ?? existingMsg.pendingAction?.endTime ?? null,
            location: dto.location ?? existingMsg.pendingAction?.location ?? null,
            startTime: dto.startTime ?? existingMsg.pendingAction?.startTime ?? null,
            status: 'confirmed',
            title: dto.title,
            type: dto.type,
          },
        },
      },
      { returnDocument: 'after' },
    )
    .lean()
    .exec();

  return {
    createdId,
    message: mapAiChatMessage(updated ?? existingMsg),
    type: dto.type,
  };
}

export async function aggregateTokenUsageLast30Days(
  messageModel: Model<AiChatMessageEntity>,
  since: Date,
): Promise<AiAdminAnalyticsResponse['tokenUsageLast30Days']> {
  const tokenRows = await messageModel
    .aggregate<{
      _id: { model: string | null; provider: string | null };
      completionTokens: number;
      promptTokens: number;
      requests: number;
      totalTokens: number;
    }>([
      {
        $match: {
          createdAt: { $gte: since },
          role: 'assistant',
          'tokenUsage.totalTokens': { $gt: 0 },
        },
      },
      {
        $group: {
          _id: { model: '$model', provider: '$provider' },
          completionTokens: { $sum: '$tokenUsage.completionTokens' },
          promptTokens: { $sum: '$tokenUsage.promptTokens' },
          requests: { $sum: 1 },
          totalTokens: { $sum: '$tokenUsage.totalTokens' },
        },
      },
      { $sort: { totalTokens: -1 } },
      { $limit: 8 },
    ])
    .exec();

  const summary = tokenRows.reduce(
    (acc, row) => ({
      completionTokens: acc.completionTokens + (row.completionTokens ?? 0),
      promptTokens: acc.promptTokens + (row.promptTokens ?? 0),
      totalTokens: acc.totalTokens + (row.totalTokens ?? 0),
    }),
    { completionTokens: 0, promptTokens: 0, totalTokens: 0 },
  );

  return {
    byModel: tokenRows.map((row) => ({
      model: row._id.model || 'unknown',
      provider: row._id.provider || 'unknown',
      requests: row.requests,
      totalTokens: row.totalTokens,
    })),
    ...summary,
  };
}
