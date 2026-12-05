import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';

import type { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RequireAnyPermission } from '../auth/decorators/permissions.decorator';
import { AiAdminOpsService } from './ai-admin-ops.service';
import { AiAssistantService } from './ai-assistant.service';
import {
  AiAgentHealthCheckDto,
  AiConversationParamsDto,
  AiHistoryQueryDto,
  AiMessageParamsDto,
  AiPlaygroundDto,
  AiStatusQueryDto,
  ConfirmAiPersonalActionDto,
  ListAiProviderModelsDto,
  RunAiEvalSuiteDto,
  SendAiMessageDto,
  SubmitAiFeedbackDto,
  TestAiProviderDto,
} from './dto/ai-assistant.dto';

@ApiTags('AI Support Assistant')
@ApiCookieAuth('access_token')
@Controller('ai-assistant')
export class AiAssistantController {
  constructor(
    private readonly aiAssistant: AiAssistantService,
    private readonly adminOps: AiAdminOpsService,
  ) {}

  @Get('status')
  @ApiOperation({ summary: 'Lấy trạng thái Trợ lý ảo và gợi ý câu hỏi theo vai trò và trang' })
  status(@CurrentUser() user: AuthUser, @Query() query: AiStatusQueryDto) {
    return this.aiAssistant.getStatus(user, query.currentPath);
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
  async stream(
    @CurrentUser() user: AuthUser,
    @Body() dto: SendAiMessageDto,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    req.socket?.setNoDelay?.(true);
    res.flushHeaders?.();

    const flushableRes = res as Response & { flush?: () => void };
    if (!res.writableEnded) {
      res.write(': open\n\n');
      flushableRes.flush?.();
    }

    const abortController = new AbortController();
    const onClose = () => {
      if (!res.writableEnded) {
        abortController.abort(new Error('Client disconnected'));
      }
    };
    res.on('close', onClose);

    const safeWrite = (payload: Record<string, unknown>) => {
      if (!res.writableEnded && !abortController.signal.aborted) {
        res.write(`data: ${JSON.stringify(payload)}\n\n`);
        flushableRes.flush?.();
      }
    };

    try {
      const response = await this.aiAssistant.sendMessageStream(user, dto, {
        onDelta: (delta) => safeWrite({ delta, type: 'delta' }),
        onStatus: (status) =>
          safeWrite({ label: status.label, stage: status.stage, type: 'status' }),
        signal: abortController.signal,
      });
      safeWrite({ response, type: 'done' });
    } catch (error) {
      if (!abortController.signal.aborted) {
        const message = error instanceof Error ? error.message : 'Lỗi khi xử lý câu hỏi.';
        safeWrite({ message, type: 'error' });
      }
    } finally {
      res.off('close', onClose);
      if (!res.writableEnded) {
        res.end();
      }
    }
  }

  @Post('messages/:messageId/feedback')
  @ApiOperation({ summary: 'Gửi đánh giá hữu ích / chưa chính xác cho câu trả lời Trợ lý ảo' })
  submitFeedback(
    @CurrentUser() user: AuthUser,
    @Param() params: AiMessageParamsDto,
    @Body() dto: SubmitAiFeedbackDto,
  ) {
    return this.aiAssistant.submitFeedback(user, params.messageId, dto);
  }

  @Post('actions/confirm')
  @ApiOperation({
    summary: 'Xác nhận thực thi đề xuất cá nhân an toàn (tạo Nhiệm vụ hoặc Lịch cá nhân)',
  })
  confirmPersonalAction(@CurrentUser() user: AuthUser, @Body() dto: ConfirmAiPersonalActionDto) {
    return this.aiAssistant.confirmPersonalAction(user, dto);
  }

  @Delete('conversations/:conversationId')
  @HttpCode(204)
  @ApiOperation({ summary: 'Xóa một hội thoại Trợ lý ảo của tài khoản hiện tại' })
  deleteConversation(@CurrentUser() user: AuthUser, @Param() params: AiConversationParamsDto) {
    return this.aiAssistant.deleteConversation(user, params.conversationId);
  }

  @Get('admin/analytics')
  @RequireAnyPermission('SYSTEM_CONFIG_READ', 'SYSTEM_CONFIG_UPDATE')
  @ApiOperation({ summary: 'Thống kê chất lượng, bộ nhớ đệm và trạng thái Trợ lý ảo (Quản trị)' })
  adminAnalytics() {
    return this.adminOps.getAdminAnalytics();
  }

  @Post('admin/cache/clear')
  @RequireAnyPermission('SYSTEM_CONFIG_UPDATE')
  @ApiOperation({ summary: 'Xóa bộ nhớ đệm tri thức và Q&A của Trợ lý ảo (Quản trị)' })
  clearCache() {
    return this.adminOps.clearCache();
  }

  @Post('admin/playground')
  @RequireAnyPermission('SYSTEM_CONFIG_UPDATE')
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @ApiOperation({ summary: 'Kiểm thử truy xuất RAG và phản hồi Trợ lý ảo (Quản trị)' })
  playground(@Body() dto: AiPlaygroundDto) {
    return this.adminOps.runPlayground(dto);
  }

  @Post('admin/providers/test')
  @RequireAnyPermission('SYSTEM_CONFIG_UPDATE')
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @ApiOperation({ summary: 'Kiểm tra kết nối trực tiếp tới API LLM đã cấu hình (Quản trị)' })
  testProvider(@Body() dto: TestAiProviderDto) {
    return this.adminOps.testProvider(dto);
  }

  @Post('admin/providers/models')
  @RequireAnyPermission('SYSTEM_CONFIG_UPDATE')
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @ApiOperation({ summary: 'Lấy danh sách model khả dụng từ OpenRouter / Gemini / Groq / Ollama' })
  listProviderModels(@Body() dto: ListAiProviderModelsDto) {
    return this.adminOps.listProviderModels(dto);
  }

  @Post('admin/health-check')
  @RequireAnyPermission('SYSTEM_CONFIG_UPDATE')
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Kiểm tra sức khỏe tổng thể (Health Check) Agent đang dùng hoặc bản nháp sắp dùng',
  })
  healthCheck(@Body() dto: AiAgentHealthCheckDto) {
    return this.adminOps.runAgentHealthCheck(dto);
  }

  @Post('admin/eval')
  @RequireAnyPermission('SYSTEM_CONFIG_UPDATE')
  @Throttle({ default: { limit: 6, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Chạy bộ chấm điểm chất lượng tự động (Golden Eval Suite) cho Trợ lý ảo',
  })
  runEvalSuite(@Body() dto: RunAiEvalSuiteDto) {
    return this.adminOps.runEvalSuite(dto);
  }
}
