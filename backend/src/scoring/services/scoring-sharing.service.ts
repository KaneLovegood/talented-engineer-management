import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';

import type { AuthUser } from '../../auth/auth.types';
import { type AuthUserDocument, AuthUserEntity } from '../../auth/schemas/auth-user.schema';
import { NotificationTemplates } from '../../notifications/lib/notification-templates';
import { MailerService } from '../../notifications/mailer.service';
import { NotificationsService } from '../../notifications/notifications.service';
import type {
  CreateRuleSetAccessRequestDto,
  ReviewRuleSetAccessRequestDto,
} from '../dto/rule-set-access-request.dto';
import type { UpdateRuleSetSharingDto } from '../dto/sharing-rule-set.dto';
import { type ScoringRuleSetDocument, ScoringRuleSetEntity } from '../schemas/scoring-set.schema';
import {
  type ScoringRuleSetAccessRequestDocument,
  ScoringRuleSetAccessRequestEntity,
} from '../schemas/scoring-set-access-request.schema';
import { ScoringAccess } from './scoring-access';

export interface RuleSetCollaborator {
  id: string;
  institutionalCode: string;
  name: string;
  email: string;
  role: 'EDITOR' | 'COMMENTER' | 'VIEWER';
}

export interface RuleSetSharingResponse {
  ruleSetId: string;
  ruleSetName: string;
  owner: {
    id: string;
    name: string;
    email: string;
    institutionalCode: string;
  };
  editorCodes: string[];
  commenterCodes: string[];
  viewerCodes?: string[];
  canAnyoneEdit: boolean;
  canAnyoneComment: boolean;
  collaborators: RuleSetCollaborator[];
  pendingRequestsCount: number;
}

@Injectable()
export class ScoringSharingService {
  private readonly logger = new Logger(ScoringSharingService.name);

  constructor(
    @InjectModel(ScoringRuleSetEntity.name)
    private readonly ruleSetModel: Model<ScoringRuleSetDocument>,
    @InjectModel(ScoringRuleSetAccessRequestEntity.name)
    private readonly accessRequestModel: Model<ScoringRuleSetAccessRequestDocument>,
    @InjectModel(AuthUserEntity.name)
    private readonly authUserModel: Model<AuthUserDocument>,
    private readonly notificationsService: NotificationsService,
    private readonly mailerService: MailerService,
    private readonly access: ScoringAccess,
  ) {}

  private getEffectiveUserId(user: AuthUser): string {
    return (user as { userId?: string }).userId ?? user.id;
  }

  private assertOwnerOrAdmin(user: AuthUser, ruleSet: ScoringRuleSetEntity): void {
    const userId = this.getEffectiveUserId(user);
    const isOwner = Boolean(userId) && userId === ruleSet.ownerMajorHeadId;
    const isAdmin = user.roleCodes.includes('SYSTEM_ADMINISTRATOR');
    if (!isOwner && !isAdmin) {
      throw new ForbiddenException(
        'Chỉ chủ sở hữu hoặc quản trị viên mới có quyền cập nhật chia sẻ.',
      );
    }
  }

  private async findRuleSetOrThrow(ruleSetId: string): Promise<ScoringRuleSetDocument> {
    const ruleSet = await this.ruleSetModel.findOne({ _id: ruleSetId, deletedAt: null });
    if (!ruleSet) {
      throw new NotFoundException('Bộ tiêu chí không tồn tại.');
    }
    return ruleSet;
  }

  async getSharing(ruleSetId: string, user: AuthUser): Promise<RuleSetSharingResponse> {
    const ruleSet = await this.findRuleSetOrThrow(ruleSetId);
    this.access.assertRuleSetViewer(user);

    const ownerUser = await this.authUserModel.findById(ruleSet.ownerMajorHeadId).lean().exec();

    const editorCodes = ruleSet.editorCodes ?? [];
    const commenterCodes = ruleSet.commenterCodes ?? [];
    const viewerCodes = ruleSet.viewerCodes ?? [];
    const uniqueCodes = Array.from(new Set([...editorCodes, ...commenterCodes, ...viewerCodes]));

    const users =
      uniqueCodes.length > 0
        ? await this.authUserModel
            .find({ institutionalCode: { $in: uniqueCodes } })
            .lean()
            .exec()
        : [];

    const userMap = new Map(users.map((u) => [u.institutionalCode, u]));
    const collaborators: RuleSetCollaborator[] = [];

    for (const code of editorCodes) {
      const u = userMap.get(code);
      collaborators.push({
        id: u?._id ? u._id.toString() : '',
        institutionalCode: code,
        name: u?.name ?? code,
        email: u?.institutionalEmail ?? (u as { email?: string })?.email ?? '',
        role: 'EDITOR',
      });
    }

    for (const code of commenterCodes) {
      const u = userMap.get(code);
      collaborators.push({
        id: u?._id ? u._id.toString() : '',
        institutionalCode: code,
        name: u?.name ?? code,
        email: u?.institutionalEmail ?? (u as { email?: string })?.email ?? '',
        role: 'COMMENTER',
      });
    }

    for (const code of viewerCodes) {
      const u = userMap.get(code);
      collaborators.push({
        id: u?._id ? u._id.toString() : '',
        institutionalCode: code,
        name: u?.name ?? code,
        email: u?.institutionalEmail ?? (u as { email?: string })?.email ?? '',
        role: 'VIEWER',
      });
    }

    const pendingRequestsCount = await this.accessRequestModel.countDocuments({
      ruleSetId,
      status: 'PENDING',
    });

    return {
      ruleSetId,
      ruleSetName: ruleSet.name,
      owner: {
        id: ownerUser?._id ? ownerUser._id.toString() : ruleSet.ownerMajorHeadId,
        name: ownerUser?.name ?? 'Chủ sở hữu',
        email: ownerUser?.institutionalEmail ?? (ownerUser as { email?: string })?.email ?? '',
        institutionalCode: ownerUser?.institutionalCode ?? '',
      },
      editorCodes,
      commenterCodes,
      viewerCodes,
      canAnyoneEdit: Boolean(ruleSet.canAnyoneEdit),
      canAnyoneComment: Boolean(ruleSet.canAnyoneComment),
      collaborators,
      pendingRequestsCount,
    };
  }

  async updateSharing(
    ruleSetId: string,
    dto: UpdateRuleSetSharingDto,
    user: AuthUser,
  ): Promise<RuleSetSharingResponse> {
    const ruleSet = await this.findRuleSetOrThrow(ruleSetId);
    this.assertOwnerOrAdmin(user, ruleSet);

    if (dto.editorCodes !== undefined) {
      ruleSet.editorCodes = dto.editorCodes;
    }
    if (dto.commenterCodes !== undefined) {
      ruleSet.commenterCodes = dto.commenterCodes;
    }
    if (dto.viewerCodes !== undefined) {
      ruleSet.viewerCodes = dto.viewerCodes;
    }
    if (dto.canAnyoneEdit !== undefined) {
      ruleSet.canAnyoneEdit = dto.canAnyoneEdit;
    }
    if (dto.canAnyoneComment !== undefined) {
      ruleSet.canAnyoneComment = dto.canAnyoneComment;
    }

    await ruleSet.save();

    if (dto.notify !== false && dto.notifiedCodes && dto.notifiedCodes.length > 0) {
      await this.dispatchShareNotifications(ruleSet, dto.notifiedCodes, user, dto.message);
    }

    return this.getSharing(ruleSetId, user);
  }

  private async dispatchShareNotifications(
    ruleSet: ScoringRuleSetDocument,
    notifiedCodes: string[],
    sharer: AuthUser,
    customMessage?: string,
  ): Promise<void> {
    try {
      const recipientUsers = await this.authUserModel
        .find({
          $or: [
            { institutionalCode: { $in: notifiedCodes } },
            { email: { $in: notifiedCodes } },
            { institutionalEmail: { $in: notifiedCodes } },
            { _id: { $in: notifiedCodes } },
          ],
        })
        .lean()
        .exec();

      const sharerName =
        sharer.name || sharer.institutionalEmail || sharer.email || 'Người quản lý';
      const ruleSetId = ruleSet._id.toString();

      for (const recipient of recipientUsers) {
        const userCode = recipient.institutionalCode || '';
        let roleLabel = 'chỉnh sửa';
        if (ruleSet.commenterCodes?.includes(userCode)) {
          roleLabel = 'bình luận';
        } else if (ruleSet.viewerCodes?.includes(userCode)) {
          roleLabel = 'xem';
        }

        const template = NotificationTemplates.ruleSetShared(
          ruleSet.name,
          roleLabel,
          sharerName,
          customMessage,
        );

        await this.notificationsService.createNotification({
          recipientUserId: recipient._id.toString(),
          type: 'RULE_SET_SHARED',
          title: template.title,
          message: template.message,
          data: {
            actionUrl: `/dashboard/scoring?id=${ruleSetId}`,
            ruleSetId,
          },
          channel: 'BOTH',
        });
      }
    } catch (err) {
      this.logger.warn(`Failed to dispatch share notifications: ${err}`);
    }
  }

  async createAccessRequest(
    ruleSetId: string,
    dto: CreateRuleSetAccessRequestDto,
    user: AuthUser,
  ): Promise<{ message: string; requestId: string }> {
    if (user.roleCodes.includes('STUDENT')) {
      throw new ForbiddenException('Sinh viên không được phép yêu cầu quyền truy cập.');
    }

    const ruleSet = await this.findRuleSetOrThrow(ruleSetId);
    const userId = this.getEffectiveUserId(user);

    const existingPending = await this.accessRequestModel.findOne({
      ruleSetId,
      requesterId: userId,
      status: 'PENDING',
    });
    if (existingPending) {
      throw new BadRequestException('Bạn đã gửi yêu cầu cho bộ tiêu chí này và đang chờ duyệt.');
    }

    const userEmail = user.institutionalEmail || user.email || '';
    const request = await this.accessRequestModel.create({
      ruleSetId,
      requesterId: userId,
      requesterCode: user.institutionalCode || '',
      requesterEmail: userEmail,
      requesterName: user.name || userEmail,
      requestType: dto.requestType,
      note: dto.note || '',
      status: 'PENDING',
    });

    const roleLabel = dto.requestType === 'EDIT' ? 'chỉnh sửa' : 'bình luận';
    const requesterDesc = `${user.name} (${user.institutionalCode || userEmail})`;
    const template = NotificationTemplates.ruleSetAccessRequested(
      ruleSet.name,
      requesterDesc,
      roleLabel,
    );
    const frontendUrl = (process.env.FRONTEND_URL || 'http://localhost:4000').replace(/\/+$/, '');

    // Gửi in-app notification & email cho chủ sở hữu
    try {
      const owner = await this.authUserModel.findById(ruleSet.ownerMajorHeadId).lean().exec();
      if (owner) {
        const ownerId = (owner._id ?? ruleSet.ownerMajorHeadId).toString();
        const ownerEmail = owner.institutionalEmail || (owner as { email?: string }).email;

        try {
          await this.notificationsService.createNotification({
            recipientUserId: ownerId,
            type: 'RULE_SET_ACCESS_REQUESTED',
            title: template.title,
            message: template.message,
            data: {
              actionUrl: `/dashboard/scoring?id=${ruleSetId}&modal=share`,
              ruleSetId,
              requestId: request._id ? request._id.toString() : undefined,
            },
            channel: 'IN_APP',
          });
        } catch (notifErr) {
          this.logger.warn(`Failed to dispatch in-app notification to owner: ${notifErr}`);
        }

        if (ownerEmail) {
          try {
            await this.mailerService.sendMail({
              to: ownerEmail,
              subject: `[KSTN] Yêu cầu quyền truy cập bộ tiêu chí: ${ruleSet.name}`,
              text: `${template.message}\n${dto.note ? `Lời nhắn: "${dto.note}"\n` : ''}Đường dẫn: ${frontendUrl}/dashboard/scoring?id=${ruleSetId}&modal=share`,
              html: `<p>${template.message}</p>${dto.note ? `<p><strong>Lời nhắn:</strong> <em>${dto.note}</em></p>` : ''}<p><a href="${frontendUrl}/dashboard/scoring?id=${ruleSetId}&modal=share">Xem và duyệt yêu cầu</a></p>`,
            });
          } catch (mailErr) {
            this.logger.warn(`Failed to send email to owner: ${mailErr}`);
          }
        }
      }
    } catch (err) {
      this.logger.warn(`Owner lookup failed during access request creation: ${err}`);
    }

    return {
      message: 'Đã gửi yêu cầu quyền truy cập thành công.',
      requestId: request._id ? request._id.toString() : (request as { id?: string }).id || '',
    };
  }

  async listAccessRequests(
    ruleSetId: string,
    user: AuthUser,
  ): Promise<ScoringRuleSetAccessRequestEntity[]> {
    const ruleSet = await this.findRuleSetOrThrow(ruleSetId);
    this.assertOwnerOrAdmin(user, ruleSet);

    return this.accessRequestModel.find({ ruleSetId }).sort({ createdAt: -1 }).lean().exec();
  }

  async reviewAccessRequest(
    ruleSetId: string,
    requestId: string,
    dto: ReviewRuleSetAccessRequestDto,
    user: AuthUser,
  ): Promise<{ message: string }> {
    const ruleSet = await this.findRuleSetOrThrow(ruleSetId);
    this.assertOwnerOrAdmin(user, ruleSet);

    const request = await this.accessRequestModel.findOne({ _id: requestId, ruleSetId });
    if (!request) {
      throw new NotFoundException('Yêu cầu truy cập không tồn tại.');
    }

    if (request.status !== 'PENDING') {
      throw new BadRequestException('Yêu cầu này đã được xử lý trước đó.');
    }

    const userId = this.getEffectiveUserId(user);
    request.status = dto.action === 'APPROVE' ? 'APPROVED' : 'REJECTED';
    request.reviewedBy = userId;
    request.reviewedAt = new Date();
    await request.save();

    if (dto.action === 'APPROVE') {
      const requesterCode = (request.requesterCode || '').trim();
      if (requesterCode) {
        if (request.requestType === 'EDIT') {
          if (!ruleSet.editorCodes) {
            ruleSet.editorCodes = [];
          }
          if (!ruleSet.editorCodes.includes(requesterCode)) {
            ruleSet.editorCodes.push(requesterCode);
          }
          if (ruleSet.commenterCodes && ruleSet.commenterCodes.includes(requesterCode)) {
            ruleSet.commenterCodes = ruleSet.commenterCodes.filter(
              (code) => code !== requesterCode,
            );
          }
          if (ruleSet.viewerCodes && ruleSet.viewerCodes.includes(requesterCode)) {
            ruleSet.viewerCodes = ruleSet.viewerCodes.filter((code) => code !== requesterCode);
          }
        } else if (request.requestType === 'COMMENT') {
          if (!ruleSet.commenterCodes) {
            ruleSet.commenterCodes = [];
          }
          if (!ruleSet.commenterCodes.includes(requesterCode)) {
            ruleSet.commenterCodes.push(requesterCode);
          }
          if (ruleSet.viewerCodes && ruleSet.viewerCodes.includes(requesterCode)) {
            ruleSet.viewerCodes = ruleSet.viewerCodes.filter((code) => code !== requesterCode);
          }
        }
        await ruleSet.save();
      }
    }

    const actionLabel = dto.action === 'APPROVE' ? 'chấp thuận' : 'từ chối';
    const roleLabel = request.requestType === 'EDIT' ? 'chỉnh sửa' : 'bình luận';
    const template = NotificationTemplates.ruleSetAccessReviewed(
      ruleSet.name,
      roleLabel,
      actionLabel,
      dto.note,
    );
    const frontendUrl = (process.env.FRONTEND_URL || 'http://localhost:4000').replace(/\/+$/, '');

    try {
      await this.notificationsService.createNotification({
        recipientUserId: request.requesterId,
        type: 'RULE_SET_ACCESS_REVIEWED',
        title: template.title,
        message: template.message,
        data: {
          actionUrl: `/dashboard/scoring?id=${ruleSetId}`,
          ruleSetId,
          status: request.status,
        },
        channel: 'IN_APP',
      });
    } catch (notifErr) {
      this.logger.warn(`Failed to dispatch in-app notification to requester: ${notifErr}`);
    }

    if (request.requesterEmail) {
      try {
        await this.mailerService.sendMail({
          to: request.requesterEmail,
          subject: `[KSTN] Yêu cầu quyền truy cập bộ tiêu chí: ${ruleSet.name}`,
          text: `${template.message}\nĐường dẫn: ${frontendUrl}/dashboard/scoring?id=${ruleSetId}`,
          html: `<p>${template.message}</p><p><a href="${frontendUrl}/dashboard/scoring?id=${ruleSetId}">Mở bộ tiêu chí</a></p>`,
        });
      } catch (mailErr) {
        this.logger.warn(`Failed to send email to requester: ${mailErr}`);
      }
    }

    return {
      message:
        dto.action === 'APPROVE' ? 'Đã phê duyệt yêu cầu thành công.' : 'Đã từ chối yêu cầu.',
    };
  }
}
