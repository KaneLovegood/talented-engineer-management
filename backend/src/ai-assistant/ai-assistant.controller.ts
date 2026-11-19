import { Body, Controller, Delete, Get, HttpCode, Param, Post, Query, Res } from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';

import type { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { AiAssistantService } from './ai-assistant.service';
import {
  AiConversationParamsDto,
  AiHistoryQueryDto,
  SendAiMessageDto,
} from './dto/ai-assistant.dto';

@ApiTags('AI Support Assistant')
@ApiCookieAuth('access_token')
@Controller('ai-assistant')
export class AiAssistantController {
  constructor(private readonly aiAssistant: AiAssistantService) {}

  @Get('status')
  @ApiOperation({ summary: 'Lấy trạng thái Trợ lý ảo và gợi ý câu hỏi theo vai trò' })
  status(@CurrentUser() user: AuthUser) {
    return this.aiAssistant.getStatus(user);
  }

  @Get('conversations')
  @ApiOperation({ summary: 'Danh sách hội thoại với Trợ lý ảo của tài khoản hiện tại' })
  conversations(@CurrentUser() user: AuthUser) {
    return this.aiAssistant.listConversations(user);
  }

  @Get('history')
  @ApiOperation({ summary: 'Lấy lịch sử hội thoại với Trợ lý ảo' })
  history(@CurrentUser() user: AuthUser, @Query() query: AiHistoryQueryDto) {
    return this.aiAssistant.getHistory(user, query);
  }

  @Post('messages')
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @ApiOperation({ summary: 'Gửi câu hỏi tới Trợ lý ảo hỗ trợ sinh viên và giảng viên' })
  send(@CurrentUser() user: AuthUser, @Body() dto: SendAiMessageDto) {
    return this.aiAssistant.sendMessage(user, dto);
  }

  @Post('messages/stream')
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @ApiOperation({ summary: 'Gửi câu hỏi tới Trợ lý ảo với luồng dữ liệu thời gian thực (SSE)' })
  async stream(@CurrentUser() user: AuthUser, @Body() dto: SendAiMessageDto, @Res() res: Response) {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    try {
      const response = await this.aiAssistant.sendMessageStream(user, dto, (delta) => {
        res.write(`data: ${JSON.stringify({ delta, type: 'delta' })}\n\n`);
      });
      res.write(`data: ${JSON.stringify({ response, type: 'done' })}\n\n`);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Lỗi khi xử lý câu hỏi.';
      res.write(`data: ${JSON.stringify({ message, type: 'error' })}\n\n`);
    } finally {
      res.end();
    }
  }

  @Delete('conversations/:conversationId')
  @HttpCode(204)
  @ApiOperation({ summary: 'Xóa một hội thoại Trợ lý ảo của tài khoản hiện tại' })
  deleteConversation(@CurrentUser() user: AuthUser, @Param() params: AiConversationParamsDto) {
    return this.aiAssistant.deleteConversation(user, params.conversationId);
  }
}
