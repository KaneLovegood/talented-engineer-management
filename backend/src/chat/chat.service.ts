import { ConflictException, ForbiddenException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';

import type { AuthUser } from '../auth/auth.types';
import type { SendChatMessageDto } from './chat.dto';
import {
  type ChatConversation,
  type ChatHistory,
  type ChatMessage,
  chatPairKey,
} from './chat.types';
import { ChatDirectoryService } from './chat-directory.service';
import { ChatMessageEntity } from './chat-message.schema';
import { ChatStreamService } from './chat-stream.service';

function messageResponse(message: ChatMessageEntity): ChatMessage {
  return {
    id: message._id.toString(),
    senderId: message.senderId,
    recipientId: message.recipientId,
    content: message.content,
    clientMessageId: message.clientMessageId,
    createdAt: message.createdAt.toISOString(),
    readAt: message.readAt?.toISOString() ?? null,
  };
}

@Injectable()
export class ChatService {
  constructor(
    @InjectModel(ChatMessageEntity.name) private readonly messages: Model<ChatMessageEntity>,
    private readonly directory: ChatDirectoryService,
    private readonly stream: ChatStreamService,
  ) {}

  async conversations(user: AuthUser): Promise<ChatConversation[]> {
    const rows = await this.messages
      .aggregate<{
        _id: string;
        lastMessage: ChatMessageEntity;
        unreadCount: number;
      }>([
        { $match: { $or: [{ senderId: user.id }, { recipientId: user.id }] } },
        { $sort: { _id: -1 } },
        {
          $group: {
            _id: { $cond: [{ $eq: ['$senderId', user.id] }, '$recipientId', '$senderId'] },
            lastMessage: { $first: '$$ROOT' },
            unreadCount: {
              $sum: {
                $cond: [
                  { $and: [{ $eq: ['$recipientId', user.id] }, { $eq: ['$readAt', null] }] },
                  1,
                  0,
                ],
              },
            },
          },
        },
        { $sort: { 'lastMessage._id': -1 } },
      ])
      .exec();
    return Promise.all(
      rows.map(async (row) => ({
        peer: await this.directory.peer(user, row._id),
        lastMessage: messageResponse(row.lastMessage),
        unreadCount: row.unreadCount,
      })),
    );
  }

  async history(user: AuthUser, peerId: string, before?: string): Promise<ChatHistory> {
    const peer = await this.directory.peer(user, peerId);
    const pairKey = chatPairKey(user.id, peerId);
    // Removed assignments retain their own history, but cannot create a new exchange.
    if (!peer.canMessage && !(await this.messages.exists({ pairKey }).exec())) {
      throw new ForbiddenException('Bạn không có quyền truy cập hội thoại này.');
    }
    const rows = await this.messages
      .find({ pairKey, ...(before ? { _id: { $lt: new Types.ObjectId(before) } } : {}) })
      .sort({ _id: -1 })
      .limit(51)
      .lean()
      .exec();
    const page = rows.slice(0, 50);
    return {
      peer,
      messages: page.map(messageResponse).reverse(),
      nextCursor: rows.length > 50 ? (page.at(-1)?._id.toString() ?? null) : null,
    };
  }

  async send(user: AuthUser, peerId: string, dto: SendChatMessageDto): Promise<ChatMessage> {
    await this.directory.requireRecipient(user, peerId);
    const filter = { senderId: user.id, clientMessageId: dto.clientMessageId };
    let message: ChatMessageEntity;
    try {
      message = await this.messages
        .findOneAndUpdate(
          filter,
          {
            $setOnInsert: {
              ...filter,
              recipientId: peerId,
              pairKey: chatPairKey(user.id, peerId),
              content: dto.content,
              readAt: null,
              createdAt: new Date(),
              updatedAt: new Date(),
            },
          },
          {
            upsert: true,
            new: true,
            returnDocument: 'after',
            runValidators: true,
            timestamps: false,
          },
        )
        .lean()
        .exec();
    } catch (error) {
      if ((error as { code?: number }).code !== 11000) {
        throw error;
      }
      const existing = await this.messages.findOne(filter).lean().exec();
      if (!existing) {
        throw error;
      }
      message = existing;
    }
    if (message.recipientId !== peerId || message.content !== dto.content) {
      throw new ConflictException('Mã tin nhắn đã được sử dụng cho nội dung khác.');
    }
    this.stream.notify([user.id, peerId]);
    return messageResponse(message);
  }

  async markRead(user: AuthUser, peerId: string, throughMessageId: string): Promise<void> {
    // A cursor belonging to someone else's exchange cannot acknowledge this exchange.
    const through = await this.messages
      .findOne({
        _id: new Types.ObjectId(throughMessageId),
        pairKey: chatPairKey(user.id, peerId),
      })
      .lean()
      .exec();
    if (!through) {
      throw new ForbiddenException('Tin nhắn không thuộc hội thoại này.');
    }
    await this.messages
      .updateMany(
        {
          senderId: peerId,
          recipientId: user.id,
          readAt: null,
          _id: { $lte: through._id },
        },
        { $set: { readAt: new Date() } },
      )
      .exec();
    this.stream.notify([user.id, peerId]);
  }
}
