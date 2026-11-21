import { ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import type { AuthUser } from '../../auth/auth.types';
import { type AuthUserDocument, AuthUserEntity } from '../../auth/schemas/auth-user.schema';
import { NotificationTemplates } from '../../notifications/lib/notification-templates';
import { MailerService } from '../../notifications/mailer.service';
import { NotificationsService } from '../../notifications/notifications.service';
import type {
  CreateScoringCommentDto,
  ListScoringCommentsQueryDto,
  ReplyScoringCommentDto,
  ToggleResolveCommentDto,
} from '../dto/scoring-comment.dto';
import {
  type ScoringRuleSetCommentDocument,
  ScoringRuleSetCommentEntity,
} from '../schemas/scoring-comment.schema';
import { type ScoringRuleSetDocument, ScoringRuleSetEntity } from '../schemas/scoring-set.schema';
import { ScoringAccess } from './scoring-access';

@Injectable()
export class ScoringCommentsService {
  private readonly logger = new Logger(ScoringCommentsService.name);

  constructor(
    @InjectModel(ScoringRuleSetCommentEntity.name)
    private readonly commentModel: Model<ScoringRuleSetCommentDocument>,
    @InjectModel(ScoringRuleSetEntity.name)
    private readonly ruleSetModel: Model<ScoringRuleSetDocument>,
    @InjectModel(AuthUserEntity.name)
    private readonly authUserModel: Model<AuthUserDocument>,
    private readonly notificationsService: NotificationsService,
    private readonly mailerService: MailerService,
    private readonly access: ScoringAccess,
  ) {}

  private getEffectiveUserId(user: AuthUser): string {
    return (user as { userId?: string }).userId ?? user.id;
  }

  private async findRuleSetOrThrow(ruleSetId: string): Promise<ScoringRuleSetDocument> {
    const ruleSet = await this.ruleSetModel.findOne({ _id: ruleSetId, deletedAt: null });
    if (!ruleSet) {
      throw new NotFoundException('Bộ tiêu chí không tồn tại.');
    }
    return ruleSet;
  }

  async listComments(
    ruleSetId: string,
    query: ListScoringCommentsQueryDto,
    user: AuthUser,
  ): Promise<ScoringRuleSetCommentEntity[]> {
    await this.findRuleSetOrThrow(ruleSetId);
    this.access.assertRuleSetViewer(user);

    const filter: Record<string, unknown> = { ruleSetId };
    if (query.versionId) {
      filter.versionId = query.versionId;
    }
    if (query.targetId) {
      filter.targetId = query.targetId;
    }
    if (query.targetType) {
      filter.targetType = query.targetType;
    }

    return this.commentModel.find(filter).sort({ createdAt: 1 }).lean().exec();
  }

  async createComment(
    ruleSetId: string,
    dto: CreateScoringCommentDto,
    user: AuthUser,
  ): Promise<ScoringRuleSetCommentEntity> {
    const ruleSet = await this.findRuleSetOrThrow(ruleSetId);
    this.access.assertRuleSetCommenter(user, ruleSet);

    const userId = this.getEffectiveUserId(user);
    const authorName = user.name || user.institutionalEmail || user.email || 'Người dùng';
    const authorEmail = user.institutionalEmail || user.email || '';
    const authorRole = user.roleCodes?.[0] || 'LECTURER';

    const comment = await this.commentModel.create({
      ruleSetId,
      versionId: dto.versionId ?? null,
      targetType: dto.targetType ?? 'GENERAL',
      targetId: dto.targetId ?? null,
      targetLabel: dto.targetLabel ?? null,
      content: dto.content.trim(),
      author: {
        id: userId,
        name: authorName,
        email: authorEmail,
        roleName: authorRole,
      },
      replies: [],
      isResolved: false,
    });

    if (userId !== ruleSet.ownerMajorHeadId) {
      try {
        await this.dispatchCommentCreatedNotification(ruleSet, comment, authorName);
      } catch (err) {
        this.logger.warn(`Failed to dispatch comment notification: ${err}`);
      }
    }

    return comment.toObject();
  }

  async replyComment(
    ruleSetId: string,
    commentId: string,
    dto: ReplyScoringCommentDto,
    user: AuthUser,
  ): Promise<ScoringRuleSetCommentEntity> {
    const ruleSet = await this.findRuleSetOrThrow(ruleSetId);
    this.access.assertRuleSetCommenter(user, ruleSet);

    const comment = await this.commentModel.findOne({ _id: commentId, ruleSetId });
    if (!comment) {
      throw new NotFoundException('Bình luận không tồn tại.');
    }

    const userId = this.getEffectiveUserId(user);
    const authorName = user.name || user.institutionalEmail || user.email || 'Người dùng';
    const authorEmail = user.institutionalEmail || user.email || '';
    const authorRole = user.roleCodes?.[0] || 'LECTURER';

    const reply = {
      _id: uuidv7(),
      author: {
        id: userId,
        name: authorName,
        email: authorEmail,
        roleName: authorRole,
      },
      content: dto.content.trim(),
      createdAt: new Date(),
    };

    comment.replies.push(reply);
    await comment.save();

    if (comment.author?.id && comment.author.id !== userId) {
      try {
        await this.dispatchCommentRepliedNotification(ruleSet, comment, authorName, reply.content);
      } catch (err) {
        this.logger.warn(`Failed to dispatch reply notification: ${err}`);
      }
    }

    return comment.toObject();
  }

  async toggleResolveComment(
    ruleSetId: string,
    commentId: string,
    dto: ToggleResolveCommentDto,
    user: AuthUser,
  ): Promise<ScoringRuleSetCommentEntity> {
    const ruleSet = await this.findRuleSetOrThrow(ruleSetId);
    this.access.assertRuleSetCommenter(user, ruleSet);

    const comment = await this.commentModel.findOne({ _id: commentId, ruleSetId });
    if (!comment) {
      throw new NotFoundException('Bình luận không tồn tại.');
    }

    comment.isResolved = dto.isResolved;
    await comment.save();

    return comment.toObject();
  }

  async deleteComment(
    ruleSetId: string,
    commentId: string,
    user: AuthUser,
  ): Promise<{ message: string }> {
    const ruleSet = await this.findRuleSetOrThrow(ruleSetId);
    const comment = await this.commentModel.findOne({ _id: commentId, ruleSetId });
    if (!comment) {
      throw new NotFoundException('Bình luận không tồn tại.');
    }

    const userId = this.getEffectiveUserId(user);
    const isAuthor = comment.author?.id === userId;
    const isOwner = ruleSet.ownerMajorHeadId === userId;
    const isAdmin = user.roleCodes.includes('SYSTEM_ADMINISTRATOR');

    if (!isAuthor && !isOwner && !isAdmin) {
      throw new ForbiddenException('Chỉ tác giả hoặc chủ sở hữu mới có quyền xóa bình luận.');
    }

    await this.commentModel.deleteOne({ _id: commentId });
    return { message: 'Đã xóa bình luận thành công.' };
  }

  async deleteReply(
    ruleSetId: string,
    commentId: string,
    replyId: string,
    user: AuthUser,
  ): Promise<{ message: string }> {
    const ruleSet = await this.findRuleSetOrThrow(ruleSetId);
    const comment = await this.commentModel.findOne({ _id: commentId, ruleSetId });
    if (!comment) {
      throw new NotFoundException('Bình luận không tồn tại.');
    }

    const reply = comment.replies.find((r) => r._id === replyId);
    if (!reply) {
      throw new NotFoundException('Phản hồi không tồn tại.');
    }

    const userId = this.getEffectiveUserId(user);
    const isReplyAuthor = reply.author?.id === userId;
    const isCommentAuthor = comment.author?.id === userId;
    const isOwner = ruleSet.ownerMajorHeadId === userId;
    const isAdmin = user.roleCodes.includes('SYSTEM_ADMINISTRATOR');

    if (!isReplyAuthor && !isCommentAuthor && !isOwner && !isAdmin) {
      throw new ForbiddenException('Chỉ tác giả phản hồi hoặc chủ sở hữu mới có quyền xóa.');
    }

    comment.replies = comment.replies.filter((r) => r._id !== replyId);
    await comment.save();

    return { message: 'Đã xóa phản hồi thành công.' };
  }

  private async dispatchCommentCreatedNotification(
    ruleSet: ScoringRuleSetDocument,
    comment: ScoringRuleSetCommentDocument,
    commenterName: string,
  ): Promise<void> {
    const owner = await this.authUserModel.findById(ruleSet.ownerMajorHeadId).lean().exec();
    if (!owner) {
      return;
    }

    const ruleSetId = ruleSet._id.toString();
    const snippet =
      comment.content.length > 50 ? `${comment.content.slice(0, 50)}...` : comment.content;
    const template = NotificationTemplates.ruleSetCommentAdded(
      ruleSet.name,
      commenterName,
      snippet,
    );
    const frontendUrl = (process.env.FRONTEND_URL || 'http://localhost:4000').replace(/\/+$/, '');

    await this.notificationsService.createNotification({
      recipientUserId: owner._id.toString(),
      type: 'RULE_SET_SHARED',
      title: template.title,
      message: template.message,
      data: {
        actionUrl: `/dashboard/scoring?id=${ruleSetId}&commentId=${comment._id}`,
        ruleSetId,
      },
      channel: 'IN_APP',
    });

    const ownerEmail = owner.institutionalEmail || (owner as { email?: string }).email;
    if (ownerEmail) {
      await this.mailerService.sendMail({
        to: ownerEmail,
        subject: `[KSTN] Bình luận mới trên bộ tiêu chí: ${ruleSet.name}`,
        text: `${template.message}\nĐường dẫn: ${frontendUrl}/dashboard/scoring?id=${ruleSetId}`,
        html: `<p>${template.message}</p><p><a href="${frontendUrl}/dashboard/scoring?id=${ruleSetId}">Xem bình luận</a></p>`,
      });
    }
  }

  private async dispatchCommentRepliedNotification(
    ruleSet: ScoringRuleSetDocument,
    comment: ScoringRuleSetCommentDocument,
    replierName: string,
    replyContent: string,
  ): Promise<void> {
    const authorId = comment.author?.id;
    if (!authorId) {
      return;
    }

    const ruleSetId = ruleSet._id.toString();
    const snippet = replyContent.length > 50 ? `${replyContent.slice(0, 50)}...` : replyContent;
    const template = NotificationTemplates.ruleSetCommentReplied(
      ruleSet.name,
      replierName,
      snippet,
    );

    await this.notificationsService.createNotification({
      recipientUserId: authorId,
      type: 'RULE_SET_SHARED',
      title: template.title,
      message: template.message,
      data: {
        actionUrl: `/dashboard/scoring?id=${ruleSetId}&commentId=${comment._id}`,
        ruleSetId,
      },
      channel: 'IN_APP',
    });
  }
}
