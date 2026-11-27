import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import type { AuthUser } from '../../auth/auth.types';
import { type AuthUserDocument, AuthUserEntity } from '../../auth/schemas/auth-user.schema';
import { MailerService } from '../../notifications/mailer.service';
import { NotificationsService } from '../../notifications/notifications.service';
import { type FacultyDocument, FacultyEntity } from '../../programs/schemas/faculty.schema';
import { type ProgramDocument, ProgramEntity } from '../../programs/schemas/program.schema';
import type {
  CreateRuleSetAccessRequestDto,
  ReviewRuleSetAccessRequestDto,
} from '../dto/rule-set-access-request.dto';
import type { UpdateRuleSetSharingDto } from '../dto/sharing-rule-set.dto';
import {
  type EmbeddedAccessRequest,
  PublicationScope,
  type ScoringAccessRequestRecord,
  type ScoringRuleSetDocument,
  ScoringRuleSetEntity,
} from '../schemas/scoring-set.schema';
import {
  COLLABORATIVE_SCORING_ROLES,
  isCollaborativeScoringUser,
  type RuleSetPermissions,
  ScoringAccess,
} from './scoring-access';
import {
  isUserWithinPublicationScope,
  resolveUserOrganizationScope,
} from './scoring-publication-scope';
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
  role: 'EDITOR' | 'COMMENTER';
}

export interface RuleSetSharingResponse {
  ruleSetId: string;
  ruleSetName: string;
  publicationScope: PublicationScope;
  managingDepartment?: string;
  majorCode?: string;
  majorName?: string;
  currentUserPermissions: RuleSetPermissions;
  owner: { id: string; name: string; email: string; institutionalCode: string };
  editorCodes: string[];
  commenterCodes: string[];
  viewerCodes?: string[];
  canAnyoneEdit: boolean;
  canAnyoneComment: boolean;
  collaborators: RuleSetCollaborator[];
  pendingRequestsCount: number;
}

function toPlainObject<T extends object>(value: T): T {
  const maybeDoc = value as T & { toObject?: () => T };
  return typeof maybeDoc.toObject === 'function' ? maybeDoc.toObject() : { ...value };
}

function isAllowedCollaboratorRecord(user?: { role?: unknown; roleCodes?: unknown }): boolean {
  if (!user) {
    return false;
  }
  const roles = [
    ...(typeof user.role === 'string' ? [user.role] : []),
    ...(Array.isArray(user.roleCodes)
      ? user.roleCodes.filter((r): r is string => typeof r === 'string')
      : []),
  ];
  return (
    !roles.includes('STUDENT') &&
    roles.some((r) => (COLLABORATIVE_SCORING_ROLES as readonly string[]).includes(r))
  );
}

@Injectable()
export class ScoringSharingService {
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
  } {
    const editorSet = new Set<string>();
    const commenterSet = new Set<string>();
    const pushIfValid = (target: Set<string>, rawCode: unknown, skipSet?: Set<string>) => {
      const code = typeof rawCode === 'string' ? rawCode.trim() : '';
      if (code && !skipSet?.has(code)) {
        target.add(code);
      }
    };

    (ruleSet.editorCodes ?? []).forEach((code) => pushIfValid(editorSet, code));
    for (const item of ruleSet.allowedCoordinatorIds ?? []) {
      if (typeof item === 'object' && item !== null && item.role === 3) {
        pushIfValid(editorSet, item.code);
      }
    }
    (ruleSet.commenterCodes ?? []).forEach((code) => pushIfValid(commenterSet, code, editorSet));
    for (const item of ruleSet.allowedCoordinatorIds ?? []) {
      if (typeof item === 'object' && item !== null && item.role === 2) {
        pushIfValid(commenterSet, item.code, editorSet);
      }
    }

    return {
      editorCodes: Array.from(editorSet),
      commenterCodes: Array.from(commenterSet),
    };
  }

  async getSharing(ruleSetId: string, user: AuthUser): Promise<RuleSetSharingResponse> {
    const ruleSet = await this.findRuleSetOrThrow(ruleSetId);
    this.access.assertRuleSetViewer(user);

    const orgScope = await resolveUserOrganizationScope(user, this.programModel, this.facultyModel);
    const isWithinPublicationScope = isUserWithinPublicationScope(orgScope, ruleSet);
    const currentUserPermissions = this.access.evaluateRuleSetPermissions(user, ruleSet, {
      isWithinPublicationScope,
    });

    const ownerUser = ruleSet.ownerMajorHeadId
      ? await this.authUserModel.findById(ruleSet.ownerMajorHeadId).lean().exec()
      : null;
    const { editorCodes, commenterCodes } = this.extractCollaboratorCodes(ruleSet);
    const uniqueCodes = Array.from(new Set([...editorCodes, ...commenterCodes]));

    const users =
      uniqueCodes.length > 0
        ? await this.authUserModel
            .find({ institutionalCode: { $in: uniqueCodes } })
            .lean()
            .exec()
        : [];
    const userMap = new Map(users.map((u) => [u.institutionalCode?.trim(), u]));

    const mapCollabs = (codes: string[], role: 'EDITOR' | 'COMMENTER'): RuleSetCollaborator[] =>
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
    ];
    const pendingRequestsCount = (ruleSet.accessRequests ?? []).filter(
      (request) => request.status === 'PENDING',
    ).length;

    return {
      ruleSetId,
      ruleSetName: ruleSet.name,
      publicationScope: ruleSet.publicationScope ?? PublicationScope.DEPARTMENT,
      managingDepartment: ruleSet.managingDepartment,
      majorCode: ruleSet.majorCode,
      majorName: ruleSet.majorName,
      currentUserPermissions,
      owner: {
        id: ownerUser?._id ? ownerUser._id.toString() : ruleSet.ownerMajorHeadId,
        name: ownerUser?.name ?? 'Chủ sở hữu',
        email: ownerUser?.institutionalEmail ?? (ownerUser as { email?: string })?.email ?? '',
        institutionalCode: ownerUser?.institutionalCode ?? '',
      },
      editorCodes,
      commenterCodes,
      viewerCodes: [],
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

    if (dto.collaborators?.some((c) => c.role === 1) || (dto.viewerCodes?.length ?? 0) > 0) {
      throw new BadRequestException(
        'Bộ tiêu chí chỉ hỗ trợ cấp quyền Bình luận hoặc Chỉnh sửa; quyền xem được quy định theo phạm vi công bố.',
      );
    }

    const hasCollabUpdate =
      dto.collaborators !== undefined ||
      dto.editorCodes !== undefined ||
      dto.commenterCodes !== undefined ||
      dto.viewerCodes !== undefined;

    if (hasCollabUpdate) {
      const ownerUser = ruleSet.ownerMajorHeadId
        ? await this.authUserModel.findById(ruleSet.ownerMajorHeadId).lean().exec()
        : null;
      const ownerCodeLower = (ownerUser?.institutionalCode?.trim() || '').toLowerCase();

      const rawEditors =
        dto.collaborators !== undefined
          ? dto.collaborators.filter((c) => c.role === 3).map((c) => c.code)
          : (dto.editorCodes ?? ruleSet.editorCodes ?? []);
      const rawCommenters =
        dto.collaborators !== undefined
          ? dto.collaborators.filter((c) => c.role === 2).map((c) => c.code)
          : (dto.commenterCodes ?? ruleSet.commenterCodes ?? []);

      const cleanCodes = (codes: string[]) => {
        const seen = new Map<string, string>();
        for (const raw of codes) {
          const trimmed = typeof raw === 'string' ? raw.trim() : '';
          const lower = trimmed.toLowerCase();
          if (trimmed && lower !== ownerCodeLower && !seen.has(lower)) {
            seen.set(lower, trimmed);
          }
        }
        return seen;
      };

      const editorMap = cleanCodes(rawEditors);
      const commenterMap = cleanCodes(rawCommenters);
      for (const key of editorMap.keys()) {
        commenterMap.delete(key);
      }

      let finalEditors = Array.from(editorMap.values());
      let finalCommenters = Array.from(commenterMap.values());
      const allTargetCodes = [...finalEditors, ...finalCommenters];
      if (allTargetCodes.length > 0) {
        const queryCodes = Array.from(
          new Set([...allTargetCodes, ...allTargetCodes.map((code) => code.toLowerCase())]),
        );
        const foundUsers = await this.authUserModel
          .find({ institutionalCode: { $in: queryCodes } })
          .lean()
          .exec();
        const userByLowerCode = new Map(
          foundUsers
            .filter((u) => Boolean(u.institutionalCode?.trim()))
            .map((u) => [u.institutionalCode.trim().toLowerCase(), u]),
        );
        if (
          allTargetCodes.some(
            (code) => !isAllowedCollaboratorRecord(userByLowerCode.get(code.toLowerCase())),
          )
        ) {
          throw new BadRequestException(
            'Chỉ có thể chia sẻ quyền Bình luận hoặc Chỉnh sửa cho Chủ nhiệm ngành và Người phụ trách chương trình.',
          );
        }
        finalEditors = finalEditors.map((code) =>
          userByLowerCode.get(code.toLowerCase())!.institutionalCode.trim(),
        );
        finalCommenters = finalCommenters.map((code) =>
          userByLowerCode.get(code.toLowerCase())!.institutionalCode.trim(),
        );
      }

      ruleSet.editorCodes = finalEditors;
      ruleSet.commenterCodes = finalCommenters;
      ruleSet.viewerCodes = [];
      ruleSet.allowedCoordinatorIds = [
        ...finalEditors.map((code) => ({ code, role: 3 as const })),
        ...finalCommenters.map((code) => ({ code, role: 2 as const })),
      ];
    }

    if (dto.canAnyoneEdit !== undefined) {
      ruleSet.canAnyoneEdit = dto.canAnyoneEdit;
    }
    if (dto.canAnyoneComment !== undefined) {
      ruleSet.canAnyoneComment = dto.canAnyoneComment;
    }
    if (ruleSet.canAnyoneEdit === true) {
      ruleSet.canAnyoneComment = true;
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
    if (!user.roleCodes.includes('SYSTEM_ADMINISTRATOR') && !isCollaborativeScoringUser(user)) {
      throw new ForbiddenException(
        'Chỉ Chủ nhiệm ngành và Người phụ trách chương trình mới có thể yêu cầu quyền bình luận hoặc chỉnh sửa.',
      );
    }

    const ruleSet = await this.findRuleSetOrThrow(ruleSetId);
    const userId = this.getEffectiveUserId(user);
    const existingRequests = ruleSet.accessRequests ?? [];

    const hasExistingPending = existingRequests.some(
      (item) => item.requesterId === userId && item.status === 'PENDING',
    );
    if (hasExistingPending) {
      throw new BadRequestException('Bạn đã gửi yêu cầu cho bộ tiêu chí này và đang chờ duyệt.');
    }

    const now = new Date();
    const userEmail = user.institutionalEmail || user.email || '';
    const request: EmbeddedAccessRequest = {
      _id: uuidv7(),
      requesterId: userId,
      requesterCode: (user.institutionalCode || '').trim(),
      requesterEmail: userEmail.trim().toLowerCase(),
      requesterName: (user.name || userEmail).trim(),
      requestType: dto.requestType,
      note: (dto.note || '').trim(),
      status: 'PENDING',
      reviewedBy: null,
      reviewedAt: null,
      createdAt: now,
      updatedAt: now,
    };

    ruleSet.accessRequests = [...existingRequests, request];
    if (typeof ruleSet.markModified === 'function') {
      ruleSet.markModified('accessRequests');
    }
    await ruleSet.save();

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
      requestId: request._id,
    };
  }

  async listAccessRequests(
    ruleSetId: string,
    user: AuthUser,
  ): Promise<ScoringAccessRequestRecord[]> {
    const ruleSet = await this.findRuleSetOrThrow(ruleSetId);
    this.assertOwnerOrAdmin(user, ruleSet);

    return [...(ruleSet.accessRequests ?? [])]
      .sort((a, b) => new Date(b.createdAt ?? 0).getTime() - new Date(a.createdAt ?? 0).getTime())
      .map((item) => ({
        ...toPlainObject(item),
        ruleSetId,
      }));
  }

  async reviewAccessRequest(
    ruleSetId: string,
    requestId: string,
    dto: ReviewRuleSetAccessRequestDto,
    user: AuthUser,
  ): Promise<{ message: string }> {
    const ruleSet = await this.findRuleSetOrThrow(ruleSetId);
    this.assertOwnerOrAdmin(user, ruleSet);

    const request = (ruleSet.accessRequests ?? []).find((item) => item._id === requestId);
    if (!request) {
      throw new NotFoundException('Yêu cầu truy cập không tồn tại.');
    }
    if (request.status !== 'PENDING') {
      throw new BadRequestException('Yêu cầu này đã được xử lý trước đó.');
    }

    const now = new Date();
    const userId = this.getEffectiveUserId(user);
    request.status = dto.action === 'APPROVE' ? 'APPROVED' : 'REJECTED';
    request.reviewedBy = userId;
    request.reviewedAt = now;
    request.updatedAt = now;

    if (dto.action === 'APPROVE') {
      const requesterCode = (request.requesterCode || '').trim();
      if (requesterCode) {
        const roleNum = request.requestType === 'EDIT' ? 3 : 2;
        const currentList = (ruleSet.allowedCoordinatorIds || []).filter((item) =>
          typeof item === 'object' && item !== null
            ? item.code !== requesterCode && item.role !== 1
            : item !== requesterCode,
        );
        currentList.push({ code: requesterCode, role: roleNum });
        ruleSet.allowedCoordinatorIds = currentList;
        ruleSet.viewerCodes = [];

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
        } else if (request.requestType === 'COMMENT') {
          if (!ruleSet.commenterCodes) {
            ruleSet.commenterCodes = [];
          }
          if (!ruleSet.commenterCodes.includes(requesterCode)) {
            ruleSet.commenterCodes.push(requesterCode);
          }
        }
      }
    }

    if (typeof ruleSet.markModified === 'function') {
      ruleSet.markModified('accessRequests');
    }
    await ruleSet.save();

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
