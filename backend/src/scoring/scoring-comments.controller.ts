import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import { ADMIN_ROLE_CODES } from '../auth/admin-roles.constants';
import { type AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RequirePermission } from '../auth/decorators/permissions.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import {
  CreateScoringCommentDto,
  ListScoringCommentsQueryDto,
  ReplyScoringCommentDto,
  ToggleResolveCommentDto,
} from './dto/scoring-comment.dto';
import type { ScoringRuleSetCommentEntity } from './schemas/scoring-comment.schema';
import { ScoringCommentsService } from './services/scoring-comments.service';

const UUID_V7_PIPE = new ParseUUIDPipe({ version: '7' });

@ApiTags('Scoring Comments')
@ApiBearerAuth('bearer-auth')
@Controller('scoring')
@Roles(...ADMIN_ROLE_CODES)
export class ScoringCommentsController {
  constructor(private readonly commentsService: ScoringCommentsService) {}

  @RequirePermission('CRITERIA_READ')
  @Get('rule-sets/:ruleSetId/comments')
  async listComments(
    @Param('ruleSetId', UUID_V7_PIPE) ruleSetId: string,
    @Query() query: ListScoringCommentsQueryDto,
    @CurrentUser() user: AuthUser,
  ): Promise<ScoringRuleSetCommentEntity[]> {
    return this.commentsService.listComments(ruleSetId, query, user);
  }

  @RequirePermission('CRITERIA_READ')
  @Post('rule-sets/:ruleSetId/comments')
  async createComment(
    @Param('ruleSetId', UUID_V7_PIPE) ruleSetId: string,
    @Body() dto: CreateScoringCommentDto,
    @CurrentUser() user: AuthUser,
  ): Promise<ScoringRuleSetCommentEntity> {
    return this.commentsService.createComment(ruleSetId, dto, user);
  }

  @RequirePermission('CRITERIA_READ')
  @Post('rule-sets/:ruleSetId/comments/:commentId/replies')
  async replyComment(
    @Param('ruleSetId', UUID_V7_PIPE) ruleSetId: string,
    @Param('commentId', UUID_V7_PIPE) commentId: string,
    @Body() dto: ReplyScoringCommentDto,
    @CurrentUser() user: AuthUser,
  ): Promise<ScoringRuleSetCommentEntity> {
    return this.commentsService.replyComment(ruleSetId, commentId, dto, user);
  }

  @RequirePermission('CRITERIA_READ')
  @Patch('rule-sets/:ruleSetId/comments/:commentId/resolve')
  async toggleResolveComment(
    @Param('ruleSetId', UUID_V7_PIPE) ruleSetId: string,
    @Param('commentId', UUID_V7_PIPE) commentId: string,
    @Body() dto: ToggleResolveCommentDto,
    @CurrentUser() user: AuthUser,
  ): Promise<ScoringRuleSetCommentEntity> {
    return this.commentsService.toggleResolveComment(ruleSetId, commentId, dto, user);
  }

  @RequirePermission('CRITERIA_READ')
  @Delete('rule-sets/:ruleSetId/comments/:commentId')
  async deleteComment(
    @Param('ruleSetId', UUID_V7_PIPE) ruleSetId: string,
    @Param('commentId', UUID_V7_PIPE) commentId: string,
    @CurrentUser() user: AuthUser,
  ): Promise<{ message: string }> {
    return this.commentsService.deleteComment(ruleSetId, commentId, user);
  }

  @RequirePermission('CRITERIA_READ')
  @Delete('rule-sets/:ruleSetId/comments/:commentId/replies/:replyId')
  async deleteReply(
    @Param('ruleSetId', UUID_V7_PIPE) ruleSetId: string,
    @Param('commentId', UUID_V7_PIPE) commentId: string,
    @Param('replyId', UUID_V7_PIPE) replyId: string,
    @CurrentUser() user: AuthUser,
  ): Promise<{ message: string }> {
    return this.commentsService.deleteReply(ruleSetId, commentId, replyId, user);
  }
}
