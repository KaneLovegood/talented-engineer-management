import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import { ApiCookieAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';

import { AuthService } from '../auth/auth.service';
import type { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import {
  ChatHistoryQuery,
  ChatPeerParams,
  ReadChatMessagesDto,
  SendChatMessageDto,
} from './chat.dto';
import { ChatService } from './chat.service';
import { ChatDirectoryService } from './chat-directory.service';
import { ChatStreamService } from './chat-stream.service';

@ApiTags('Chat')
@ApiCookieAuth('access_token')
@Controller('chat')
export class ChatController {
  constructor(
    private readonly chat: ChatService,
    private readonly directory: ChatDirectoryService,
    private readonly stream: ChatStreamService,
    private readonly auth: AuthService,
  ) {}

  @Get('contacts')
  contacts(@CurrentUser() user: AuthUser) {
    return this.directory.list(user);
  }

  @Get('conversations')
  conversations(@CurrentUser() user: AuthUser) {
    return this.chat.conversations(user);
  }

  @Get('peers/:peerId/messages')
  history(
    @CurrentUser() user: AuthUser,
    @Param() params: ChatPeerParams,
    @Query() query: ChatHistoryQuery,
  ) {
    return this.chat.history(user, params.peerId, query.before);
  }

  @Post('peers/:peerId/messages')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  send(
    @CurrentUser() user: AuthUser,
    @Param() params: ChatPeerParams,
    @Body() dto: SendChatMessageDto,
  ) {
    return this.chat.send(user, params.peerId, dto);
  }

  @Patch('peers/:peerId/read')
  @HttpCode(204)
  read(
    @CurrentUser() user: AuthUser,
    @Param() params: ChatPeerParams,
    @Body() dto: ReadChatMessagesDto,
  ) {
    return this.chat.markRead(user, params.peerId, dto.throughMessageId);
  }

  @Get('stream')
  events(@CurrentUser() user: AuthUser, @Req() request: Request, @Res() response: Response): void {
    const cookie = request.headers.cookie
      ?.split(';')
      .map((part) => part.trim())
      .find((part) => part.startsWith('access_token='));
    const token = cookie ? decodeURIComponent(cookie.slice('access_token='.length)) : '';
    response.set({
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });
    response.flushHeaders();
    response.write('retry: 3000\ndata: {"type":"chat.connected"}\n\n');
    const disconnect = this.stream.connect(user.id, response);
    let validating = false;
    const heartbeat = setInterval(() => {
      if (validating || response.writableEnded) {
        return;
      }
      validating = true;
      void this.auth
        .authenticateAccessToken(token)
        .then(() => {
          if (!response.writableEnded) {
            response.write(': ping\n\n');
          }
        })
        .catch(() => response.end())
        .finally(() => {
          validating = false;
        });
    }, 25_000);
    response.on('close', () => {
      clearInterval(heartbeat);
      disconnect();
    });
  }
}
