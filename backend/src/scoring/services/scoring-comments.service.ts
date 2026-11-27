import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import type { AuthUser } from '../../auth/auth.types';
import { type AuthUserDocument, AuthUserEntity } from '../../auth/schemas/auth-user.schema';
import { NotificationTemplates } from '../../notifications/lib/notification-templates';
import { MailerService } from '../../notifications/mailer.service';
import { NotificationsService } from '../../notifications/notifications.service';
import { type FacultyDocument, FacultyEntity } from '../../programs/schemas/faculty.schema';
import { type ProgramDocument, ProgramEntity } from '../../programs/schemas/program.schema';
import type {
  CreateScoringCommentDto,
  ListScoringCommentsQueryDto,
  ReplyScoringCommentDto,
  ToggleResolveCommentDto,
} from '../dto/scoring-comment.dto';
import {
  type EmbeddedScoringComment,
  type ScoringCommentRecord,
  type ScoringRuleSetDocument,
  ScoringRuleSetEntity,
} from '../schemas/scoring-set.schema';
import { isCollaborativeScoringUser, ScoringAccess } from './scoring-access';
import {
  isUserWithinPublicationScope,
  resolveUserOrganizationScope,
} from './scoring-publication-scope';

const MAX_COMMENTS_PER_RULE_SET = 200;

function toPlainComment(ruleSetId: string, comment: EmbeddedScoringComment): ScoringCommentRecord {
  const maybeDoc = comment as EmbeddedScoringComment & { toObject?: () => EmbeddedScoringComment };
  const raw = typeof maybeDoc.toObject === 'function' ? maybeDoc.toObject() : { ...comment };
  return {
    ...raw,
    ruleSetId,
  };
}

@Injectable()
export class ScoringCommentsService {
  private readonly logger = new Logger(ScoringCommentsService.name);

  constructor(
    @InjectModel(ScoringRuleSetEntity.name)
    private readonly ruleSetModel: Model<ScoringRuleSetDocument>,
    @InjectModel(AuthUserEntity.name)
    private readonly authUserModel: Model<AuthUserDocument>,
    private readonly notificationsService: NotificationsService,
    private readonly mailerService: MailerService,
    private readonly access: ScoringAccess,
    @Optional()
    @InjectModel(ProgramEntity.name)
    private readonly programModel?: Model<ProgramDocument>,
    @Optional()
    @InjectModel(FacultyEntity.name)
    private readonly facultyModel?: Model<FacultyDocument>,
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

  private async isWithinRuleSetScope(
    user: AuthUser,
    ruleSet: ScoringRuleSetDocument,
  ): Promise<boolean> {
    const orgScope = await resolveUserOrganizationScope(user, this.programModel, this.facultyModel);
    return isUserWithinPublicationScope(orgScope, ruleSet);
  }

  private async assertCanViewComments(
    user: AuthUser,
    ruleSet: ScoringRuleSetDocument,
  ): Promise<void> {
    this.access.assertRuleSetViewer(user);
    const userId = this.getEffectiveUserId(user);
    if (
      user.roleCodes.includes('SYSTEM_ADMINISTRATOR') ||
      user.roleCodes.includes('SCHOOL_LEADERSHIP') ||
      userId === ruleSet.ownerMajorHeadId
    ) {
      return;
    }

    const userCode = (user.institutionalCode ?? '').trim();
    const matchesUser = (value: unknown): boolean => {
      const trimmed = typeof value === 'string' ? value.trim() : '';
      return Boolean(
        trimmed &&
        ((userCode && trimmed === userCode) ||
          (userId && trimmed === userId) ||
          (user.id && trimmed === user.id)),
      );
    };

    const isExplicitCollaborator =
      isCollaborativeScoringUser(user) &&
      ((ruleSet.editorCodes ?? []).some(matchesUser) ||
        (ruleSet.commenterCodes ?? []).some(matchesUser) ||
        (ruleSet.allowedCoordinatorIds ?? []).some((item) =>
          typeof item === 'object' && item !== null
            ? Number((item as { role?: unknown }).role) >= 2 &&
              matchesUser((item as { code?: unknown }).code)
            : matchesUser(item),
        ));

    if (isExplicitCollaborator || (await this.isWithinRuleSetScope(user, ruleSet))) {
      return;
    }

    throw new NotFoundException('Bộ tiêu chí không tồn tại trong phạm vi của bạn.');
  }

  private async assertCanCommentInScope(
    user: AuthUser,
    ruleSet: ScoringRuleSetDocument,
  ): Promise<void> {
    const isWithinPublicationScope = await this.isWithinRuleSetScope(user, ruleSet);
    this.access.assertRuleSetCommenter(user, ruleSet, { isWithinPublicationScope });
  }

  async listComments(
    ruleSetId: string,
    query: ListScoringCommentsQueryDto,
    user: AuthUser,
  ): Promise<ScoringCommentRecord[]> {
    const ruleSet = await this.findRuleSetOrThrow(ruleSetId);
    await this.assertCanViewComments(user, ruleSet);

    return [...(ruleSet.comments ?? [])]
      .filter((comment) => {
        if (query.versionId && comment.versionId !== query.versionId) {
          return false;
        }
        if (query.targetId && comment.targetId !== query.targetId) {
          return false;
        }
        if (query.targetType && comment.targetType !== query.targetType) {
          return false;
        }
        return true;
      })
      .sort((a, b) => new Date(a.createdAt ?? 0).getTime() - new Date(b.createdAt ?? 0).getTime())
      .map((comment) => toPlainComment(ruleSetId, comment));
  }

  async createComment(
    ruleSetId: string,
    dto: CreateScoringCommentDto,
    user: AuthUser,
  ): Promise<ScoringCommentRecord> {
    const ruleSet = await this.findRuleSetOrThrow(ruleSetId);
    await this.assertCanCommentInScope(user, ruleSet);

    const existingComments = ruleSet.comments ?? [];
    if (existingComments.length >= MAX_COMMENTS_PER_RULE_SET) {
      throw new BadRequestException(
        `Bộ tiêu chí đã đạt giới hạn tối đa ${MAX_COMMENTS_PER_RULE_SET} bình luận.`,
      );
    }

    const userId = this.getEffectiveUserId(user);
    const authorName = user.name || user.institutionalEmail || user.email || 'Người dùng';
    const authorEmail = user.institutionalEmail || user.email || '';
    const authorRole = user.roleCodes?.[0] || 'LECTURER';
    const now = new Date();

    const comment: EmbeddedScoringComment = {
      _id: uuidv7(),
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
      createdAt: now,
      updatedAt: now,
    };

    ruleSet.comments = [...existingComments, comment];
    if (typeof ruleSet.markModified === 'function') {
      ruleSet.markModified('comments');
    }
    await ruleSet.save();

    if (userId !== ruleSet.ownerMajorHeadId) {
      try {
        await this.dispatchCommentCreatedNotification(ruleSet, comment, authorName);
      } catch (err) {
        this.logger.warn(`Failed to dispatch comment notification: ${err}`);
      }
    }

    return toPlainComment(ruleSetId, comment);
  }

  async replyComment(
    ruleSetId: string,
    commentId: string,
    dto: ReplyScoringCommentDto,
    user: AuthUser,
  ): Promise<ScoringCommentRecord> {
    const ruleSet = await this.findRuleSetOrThrow(ruleSetId);
    await this.assertCanCommentInScope(user, ruleSet);

    const comment = (ruleSet.comments ?? []).find((item) => item._id === commentId);
    if (!comment) {
      throw new NotFoundException('Bình luận không tồn tại.');
    }

    const userId = this.getEffectiveUserId(user);
    const authorName = user.name || user.institutionalEmail || user.email || 'Người dùng';
    const authorEmail = user.institutionalEmail || user.email || '';
    const authorRole = user.roleCodes?.[0] || 'LECTURER';
    const now = new Date();

    const reply = {
      _id: uuidv7(),
      author: {
        id: userId,
        name: authorName,
        email: authorEmail,
        roleName: authorRole,
      },
      content: dto.content.trim(),
      createdAt: now,
    };

    comment.replies = [...(comment.replies ?? []), reply];
    comment.updatedAt = now;
    if (typeof ruleSet.markModified === 'function') {
      ruleSet.markModified('comments');
    }
    await ruleSet.save();

    if (comment.author?.id && comment.author.id !== userId) {
      try {
        await this.dispatchCommentRepliedNotification(ruleSet, comment, authorName, reply.content);
      } catch (err) {
        this.logger.warn(`Failed to dispatch reply notification: ${err}`);
      }
    }

    return toPlainComment(ruleSetId, comment);
  }

  async toggleResolveComment(
    ruleSetId: string,
    commentId: string,
    dto: ToggleResolveCommentDto,
    user: AuthUser,
  ): Promise<ScoringCommentRecord> {
    const ruleSet = await this.findRuleSetOrThrow(ruleSetId);
    await this.assertCanCommentInScope(user, ruleSet);

    const comment = (ruleSet.comments ?? []).find((item) => item._id === commentId);
    if (!comment) {
      throw new NotFoundException('Bình luận không tồn tại.');
    }

    comment.isResolved = dto.isResolved;
    comment.updatedAt = new Date();
    if (typeof ruleSet.markModified === 'function') {
      ruleSet.markModified('comments');
    }
    await ruleSet.save();

    return toPlainComment(ruleSetId, comment);
  }

  async deleteComment(
    ruleSetId: string,
    commentId: string,
    user: AuthUser,
  ): Promise<{ message: string }> {
    const ruleSet = await this.findRuleSetOrThrow(ruleSetId);
    const comments = ruleSet.comments ?? [];
    const comment = comments.find((item) => item._id === commentId);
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

    ruleSet.comments = comments.filter((item) => item._id !== commentId);
    if (typeof ruleSet.markModified === 'function') {
      ruleSet.markModified('comments');
    }
    await ruleSet.save();
    return { message: 'Đã xóa bình luận thành công.' };
  }

  async deleteReply(
    ruleSetId: string,
    commentId: string,
    replyId: string,
    user: AuthUser,
  ): Promise<{ message: string }> {
    const ruleSet = await this.findRuleSetOrThrow(ruleSetId);
    const comment = (ruleSet.comments ?? []).find((item) => item._id === commentId);
    if (!comment) {
      throw new NotFoundException('Bình luận không tồn tại.');
    }

    const reply = (comment.replies ?? []).find((r) => r._id === replyId);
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

    comment.replies = (comment.replies ?? []).filter((r) => r._id !== replyId);
    comment.updatedAt = new Date();
    if (typeof ruleSet.markModified === 'function') {
      ruleSet.markModified('comments');
    }
    await ruleSet.save();

    return { message: 'Đã xóa phản hồi thành công.' };
  }

  private async dispatchCommentCreatedNotification(
    ruleSet: ScoringRuleSetDocument,
    comment: EmbeddedScoringComment,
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
    comment: EmbeddedScoringComment,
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
