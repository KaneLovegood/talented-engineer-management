import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';

import type { AuthUser } from '../../auth/auth.types';
import { type AuthUserDocument, AuthUserEntity } from '../../auth/schemas/auth-user.schema';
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
import {
  dispatchAccessRequestNotification,
  dispatchAccessReviewNotification,
  dispatchShareNotifications,
} from './scoring-sharing-notifications';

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
  owner: { id: string; name: string; email: string; institutionalCode: string };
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

  private extractCollaboratorCodes(ruleSet: ScoringRuleSetEntity): {
    editorCodes: string[];
    commenterCodes: string[];
    viewerCodes: string[];
  } {
    const editorCodes = new Set<string>(ruleSet.editorCodes ?? []);
    const commenterCodes = new Set<string>(ruleSet.commenterCodes ?? []);
    const viewerCodes = new Set<string>(ruleSet.viewerCodes ?? []);

    for (const item of ruleSet.allowedCoordinatorIds ?? []) {
      if (typeof item === 'object' && item !== null && 'code' in item && 'role' in item) {
        const c = String(item.code).trim();
        if (!c) {
          continue;
        }
        if (item.role === 3) {
          editorCodes.add(c);
        } else if (item.role === 2) {
          commenterCodes.add(c);
        } else if (item.role === 1) {
          viewerCodes.add(c);
        }
      }
    }

    return {
      editorCodes: Array.from(editorCodes),
      commenterCodes: Array.from(commenterCodes),
      viewerCodes: Array.from(viewerCodes),
    };
  }

  async getSharing(ruleSetId: string, user: AuthUser): Promise<RuleSetSharingResponse> {
    const ruleSet = await this.findRuleSetOrThrow(ruleSetId);
    this.access.assertRuleSetViewer(user);

    const ownerUser = await this.authUserModel.findById(ruleSet.ownerMajorHeadId).lean().exec();
    const { editorCodes, commenterCodes, viewerCodes } = this.extractCollaboratorCodes(ruleSet);
    const uniqueCodes = Array.from(new Set([...editorCodes, ...commenterCodes, ...viewerCodes]));

    const users =
      uniqueCodes.length > 0
        ? await this.authUserModel
            .find({ institutionalCode: { $in: uniqueCodes } })
            .lean()
            .exec()
        : [];
    const userMap = new Map(users.map((u) => [u.institutionalCode, u]));

    const mapCollabs = (codes: string[], role: 'EDITOR' | 'COMMENTER' | 'VIEWER') =>
      codes.map((code) => {
        const u = userMap.get(code);
        return {
          id: u?._id ? u._id.toString() : '',
          institutionalCode: code,
          name: u?.name ?? code,
          email: u?.institutionalEmail ?? (u as { email?: string })?.email ?? '',
          role,
        };
      });

    const collaborators: RuleSetCollaborator[] = [
      ...mapCollabs(editorCodes, 'EDITOR'),
      ...mapCollabs(commenterCodes, 'COMMENTER'),
      ...mapCollabs(viewerCodes, 'VIEWER'),
    ];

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

    if (dto.collaborators !== undefined) {
      ruleSet.allowedCoordinatorIds = dto.collaborators.map((c) => ({
        code: c.code.trim(),
        role: c.role,
      }));
      ruleSet.editorCodes = dto.collaborators.filter((c) => c.role === 3).map((c) => c.code.trim());
      ruleSet.commenterCodes = dto.collaborators
        .filter((c) => c.role === 2)
        .map((c) => c.code.trim());
      ruleSet.viewerCodes = dto.collaborators.filter((c) => c.role === 1).map((c) => c.code.trim());
    } else {
      const list: Array<{ code: string; role: 1 | 2 | 3 }> = [];
      const editors = dto.editorCodes !== undefined ? dto.editorCodes : (ruleSet.editorCodes ?? []);
      const commenters =
        dto.commenterCodes !== undefined ? dto.commenterCodes : (ruleSet.commenterCodes ?? []);
      const viewers = dto.viewerCodes !== undefined ? dto.viewerCodes : (ruleSet.viewerCodes ?? []);

      editors.forEach((c) => list.push({ code: c.trim(), role: 3 }));
      commenters.forEach((c) => list.push({ code: c.trim(), role: 2 }));
      viewers.forEach((c) => list.push({ code: c.trim(), role: 1 }));

      if (
        dto.editorCodes !== undefined ||
        dto.commenterCodes !== undefined ||
        dto.viewerCodes !== undefined
      ) {
        ruleSet.allowedCoordinatorIds = list;
      }
      if (dto.editorCodes !== undefined) {
        ruleSet.editorCodes = dto.editorCodes;
      }
      if (dto.commenterCodes !== undefined) {
        ruleSet.commenterCodes = dto.commenterCodes;
      }
      if (dto.viewerCodes !== undefined) {
        ruleSet.viewerCodes = dto.viewerCodes;
      }
    }

    if (dto.canAnyoneEdit !== undefined) {
      ruleSet.canAnyoneEdit = dto.canAnyoneEdit;
    }
    if (dto.canAnyoneComment !== undefined) {
      ruleSet.canAnyoneComment = dto.canAnyoneComment;
    }

    await ruleSet.save();

    if (dto.notify !== false && dto.notifiedCodes && dto.notifiedCodes.length > 0) {
      await dispatchShareNotifications(
        ruleSet,
        dto.notifiedCodes,
        user,
        this.notificationsService,
        this.authUserModel,
        dto.message,
      );
    }

    return this.getSharing(ruleSetId, user);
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

    await dispatchAccessRequestNotification(
      ruleSet,
      request,
      user,
      dto.note,
      this.notificationsService,
      this.authUserModel,
      this.mailerService,
    );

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
        const roleNum = request.requestType === 'EDIT' ? 3 : 2;
        const currentList = (ruleSet.allowedCoordinatorIds || []).filter((item) => {
          if (typeof item === 'string') {
            return item !== requesterCode;
          }
          return item.code !== requesterCode;
        });
        currentList.push({ code: requesterCode, role: roleNum });
        ruleSet.allowedCoordinatorIds = currentList;

        if (request.requestType === 'EDIT') {
          if (!ruleSet.editorCodes) {
            ruleSet.editorCodes = [];
          }
          if (!ruleSet.editorCodes.includes(requesterCode)) {
            ruleSet.editorCodes.push(requesterCode);
          }
          ruleSet.commenterCodes = (ruleSet.commenterCodes || []).filter(
            (c) => c !== requesterCode,
          );
          ruleSet.viewerCodes = (ruleSet.viewerCodes || []).filter((c) => c !== requesterCode);
        } else if (request.requestType === 'COMMENT') {
          if (!ruleSet.commenterCodes) {
            ruleSet.commenterCodes = [];
          }
          if (!ruleSet.commenterCodes.includes(requesterCode)) {
            ruleSet.commenterCodes.push(requesterCode);
          }
          ruleSet.viewerCodes = (ruleSet.viewerCodes || []).filter((c) => c !== requesterCode);
        }
        await ruleSet.save();
      }
    }

    await dispatchAccessReviewNotification(
      ruleSet,
      request,
      dto,
      this.notificationsService,
      this.authUserModel,
      this.mailerService,
    );

    return {
      message:
        dto.action === 'APPROVE'
          ? 'Đã phê duyệt yêu cầu và gửi email kèm thông báo hệ thống tới người được cấp quyền.'
          : 'Đã từ chối yêu cầu.',
    };
  }
}
