import type { Model } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import type {
  AiCitation,
  AiConversationSummary,
  AiConversationTurn,
  AiSuggestedAction,
  AiVisualGuide,
} from './ai-assistant.types';
import { mapConversationSummaryRow } from './ai-assistant-prompt.helper';
import type { SendAiMessageDto } from './dto/ai-assistant.dto';
import type { AiChatMessageEntity } from './schemas/ai-chat-message.schema';

export interface AssistantMessagePersistPayload {
  citations?: AiCitation[];
  content: string;
  followUpPrompts?: string[];
  latencyMs?: number;
  model?: string | null;
  provider?: AiChatMessageEntity['provider'];
  suggestedActions: AiSuggestedAction[];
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
      citations: [],
      clientMessageId: dto.clientMessageId,
      content: dto.content,
      conversationId,
      currentPath: dto.currentPath ?? null,
      feedback: null,
      followUpPrompts: [],
      latencyMs: null,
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
    citations: output.citations ?? [],
    clientMessageId: null,
    content: output.content,
    conversationId,
    currentPath: currentPath ?? null,
    feedback: null,
    followUpPrompts: output.followUpPrompts ?? [],
    latencyMs: output.latencyMs ?? null,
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
