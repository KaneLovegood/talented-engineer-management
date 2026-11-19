import { Body, Controller, Delete, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';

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
  @ApiOperation({ summary: 'Lấy trạng thái model AI miễn phí và gợi ý câu hỏi theo vai trò' })
  status(@CurrentUser() user: AuthUser) {
    return this.aiAssistant.getStatus(user);
  }

  @Get('conversations')
  @ApiOperation({ summary: 'Danh sách hội thoại với Trợ lý AI của tài khoản hiện tại' })
  conversations(@CurrentUser() user: AuthUser) {
    return this.aiAssistant.listConversations(user);
  }

  @Get('history')
  @ApiOperation({ summary: 'Lấy lịch sử hội thoại với Trợ lý AI' })
  history(@CurrentUser() user: AuthUser, @Query() query: AiHistoryQueryDto) {
    return this.aiAssistant.getHistory(user, query);
  }

  @Post('messages')
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @ApiOperation({ summary: 'Gửi câu hỏi tới AI Agent hỗ trợ sinh viên và giảng viên' })
  send(@CurrentUser() user: AuthUser, @Body() dto: SendAiMessageDto) {
    return this.aiAssistant.sendMessage(user, dto);
  }

  @Delete('conversations/:conversationId')
  @HttpCode(204)
  @ApiOperation({ summary: 'Xóa một hội thoại Trợ lý AI của tài khoản hiện tại' })
  deleteConversation(
    @CurrentUser() user: AuthUser,
    @Param() params: AiConversationParamsDto,
  ) {
    return this.aiAssistant.deleteConversation(user, params.conversationId);
  }
}
