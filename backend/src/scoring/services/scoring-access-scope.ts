import { ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import type { Model } from 'mongoose';

import type { ApplicationDocument } from '../../achievements/schemas/application.schema';
import type { EvaluationCycleDocument } from '../../achievements/schemas/program-cycle.schema';
import type { AuthUser } from '../../auth/auth.types';
import type { AuthUserDocument } from '../../auth/schemas/auth-user.schema';
import type { FacultyDocument } from '../../programs/schemas/faculty.schema';
import type { ProgramDocument } from '../../programs/schemas/program.schema';
import {
  PublicationScope,
  type ScoringRuleSetDocument,
  type ScoringRuleSetEntity,
} from '../schemas/scoring-set.schema';
import type { ScoringRuleSetVersionDocument } from '../schemas/scoring-set-version.schema';
import {
  evaluateRuleSetPermissions,
  isCollaborativeScoringUser,
  type ScoringAccess,
} from './scoring-access';
import {
  isUserWithinPublicationScope,
  resolveUserOrganizationScope,
  type UserOrganizationScope,
} from './scoring-publication-scope';
import type { VersionUsage } from './scoring-version-usage';

export type RuleSetPermissionTarget = Partial<
  Pick<
    ScoringRuleSetEntity,
    | '_id'
    | 'ownerMajorHeadId'
    | 'publicationScope'
    | 'managingDepartment'
    | 'majorCode'
    | 'allowedCoordinatorIds'
    | 'editorCodes'
    | 'commenterCodes'
    | 'canAnyoneEdit'
    | 'canAnyoneComment'
  >
>;

function toPermissionTarget(ruleSet: RuleSetPermissionTarget): ScoringRuleSetEntity {
  return {
    _id: ruleSet._id ?? '',
    entryCohortCode: null,
    ownerMajorHeadId: ruleSet.ownerMajorHeadId ?? '',
    name: '',
    description: '',
    publicationScope: ruleSet.publicationScope ?? PublicationScope.DEPARTMENT,
    managingDepartment: ruleSet.managingDepartment,
    majorCode: ruleSet.majorCode,
    isActive: true,
    deletedAt: null,
    isSystemTemplate: false,
    templateCode: null,
    templateKind: null,
    allowedCoordinatorIds: ruleSet.allowedCoordinatorIds ?? [],
    editorCodes: ruleSet.editorCodes ?? [],
    commenterCodes: ruleSet.commenterCodes ?? [],
    viewerCodes: [],
    canAnyoneEdit: Boolean(ruleSet.canAnyoneEdit),
    canAnyoneComment: Boolean(ruleSet.canAnyoneComment),
    applicationFormTemplate: null,
    createdAt: new Date(0),
    updatedAt: new Date(0),
  };
}

function evaluateTargetPermissions(
  user: AuthUser,
  ruleSet: RuleSetPermissionTarget,
  userOrgScope?: UserOrganizationScope,
) {
  const target = toPermissionTarget(ruleSet);
  const withinScope = userOrgScope ? isUserWithinPublicationScope(userOrgScope, target) : false;
  return evaluateRuleSetPermissions(user, target, {
    isWithinPublicationScope: withinScope,
  });
}

/** Phạm vi xem/quản lý rule-set + version, tách từ scoring.service.ts (không đổi logic). */
export class ScoringAccessScope {
  constructor(
    private readonly ruleSetModel: Model<ScoringRuleSetDocument>,
    private readonly versionModel: Model<ScoringRuleSetVersionDocument>,
    private readonly programModel: Model<ProgramDocument>,
    private readonly facultyModel: Model<FacultyDocument>,
    private readonly evaluationCycleModel: Model<EvaluationCycleDocument>,
    private readonly applicationModel: Model<ApplicationDocument>,
    private readonly authUserModel: Model<AuthUserDocument>,
    private readonly access: ScoringAccess,
    private readonly usage: VersionUsage,
  ) {}

  async requireVisibleRuleSet(user: AuthUser, id: string): Promise<ScoringRuleSetDocument> {
    this.access.assertRuleSetViewer(user);
    const scopeFilter = await this.getRuleSetScopeFilter(user);
    const ruleSet = await this.ruleSetModel
      .findOne({
        _id: id,
        ...scopeFilter,
        deletedAt: null,
      })
      .exec();
    if (!ruleSet) {
      throw new NotFoundException('Không tìm thấy bộ quy tắc trong phạm vi của bạn.');
    }
    return ruleSet;
  }

  async getProgramLinkedRuleSetIds(user: AuthUser): Promise<Set<string>> {
    let programIds = user.programIds ?? [];
    if (user.majorCodes?.length) {
      const progs = await this.programModel
        .find({ majorCode: { $in: user.majorCodes } })
        .select({ _id: 1 })
        .lean()
        .exec();
      programIds = [...new Set([...programIds, ...progs.map((p) => p._id.toString())])];
    }
    if (!programIds.length) {
      return new Set();
    }
    const cycles = await this.evaluationCycleModel
      .find({ programId: { $in: programIds } })
      .select({ scoringRuleSetVersionId: 1 })
      .lean()
      .exec();
    const versionIds = [
      ...new Set(cycles.map((cycle) => cycle.scoringRuleSetVersionId).filter(Boolean)),
    ];
    if (!versionIds.length) {
      return new Set();
    }
    const versions = await this.versionModel
      .find({ _id: { $in: versionIds } })
      .select({ scoringRuleSetId: 1 })
      .lean()
      .exec();
    return new Set(versions.map((v) => v.scoringRuleSetId));
  }

  canManageRuleSet(
    user: AuthUser,
    ruleSet: RuleSetPermissionTarget,
    userOrgScope?: UserOrganizationScope,
  ): boolean {
    return evaluateTargetPermissions(user, ruleSet, userOrgScope).canEdit;
  }

  canCollaborateRuleSet(
    user: AuthUser,
    ruleSet: RuleSetPermissionTarget,
    userOrgScope?: UserOrganizationScope,
  ): boolean {
    return evaluateTargetPermissions(user, ruleSet, userOrgScope).canComment;
  }

  async isRuleSetManageableByUser(
    user: AuthUser,
    ruleSet: RuleSetPermissionTarget,
    userOrgScope?: UserOrganizationScope,
  ): Promise<boolean> {
    if (this.canManageRuleSet(user, ruleSet, userOrgScope)) {
      return true;
    }
    if (!userOrgScope && ruleSet.canAnyoneEdit === true && isCollaborativeScoringUser(user)) {
      const resolvedScope = await this.getUserOrganizationScope(user);
      return this.canManageRuleSet(user, ruleSet, resolvedScope);
    }
    return false;
  }

  resolveAccessScope(
    user: AuthUser,
    ruleSet: RuleSetPermissionTarget,
    canManage: boolean,
    programLinkedRuleSetIds?: Set<string>,
  ): 'OWN' | 'DELEGATED' | 'PROGRAM_ASSIGNED' | 'MAJOR_WIDE' | 'SYSTEM' | 'VIEW_ONLY' {
    if (user.roleCodes.includes('SYSTEM_ADMINISTRATOR')) {
      return 'SYSTEM';
    }
    const userId = (user as { userId?: string }).userId ?? user.id;
    if (Boolean(userId) && ruleSet.ownerMajorHeadId === userId) {
      return 'OWN';
    }
    if (canManage) {
      return 'DELEGATED';
    }
    if (ruleSet._id && programLinkedRuleSetIds?.has(ruleSet._id)) {
      return 'PROGRAM_ASSIGNED';
    }
    if (
      (user.roleCodes.includes('MAJOR_HEAD') ||
        user.roleCodes.includes('KSTN_PROGRAM_COORDINATOR')) &&
      ruleSet.majorCode &&
      user.majorCodes?.includes(ruleSet.majorCode)
    ) {
      return 'MAJOR_WIDE';
    }
    return 'VIEW_ONLY';
  }

  async requireOwnedRuleSet(user: AuthUser, id: string): Promise<ScoringRuleSetDocument> {
    this.access.assertRuleSetViewer(user);
    const ruleSet = await this.ruleSetModel.findOne({ _id: id, deletedAt: null }).exec();
    if (!ruleSet) {
      throw new NotFoundException('Không tìm thấy bộ quy tắc.');
    }
    const canManage = await this.isRuleSetManageableByUser(user, ruleSet);
    if (!canManage) {
      throw new ForbiddenException('Bạn không có quyền chỉnh sửa bộ tiêu chí này.');
    }
    return ruleSet;
  }

  async requireOwnedVersion(user: AuthUser, id: string): Promise<ScoringRuleSetVersionDocument> {
    this.access.assertRuleSetViewer(user);
    const version = await this.versionModel.findById(id).exec();
    if (!version) {
      throw new NotFoundException('Không tìm thấy phiên bản.');
    }
    await this.requireOwnedRuleSet(user, version.scoringRuleSetId);
    return version;
  }

  async requireVersionLifecycleScope(
    user: AuthUser,
    versionId: string,
  ): Promise<ScoringRuleSetVersionDocument> {
    this.access.assertRuleSetViewer(user);
    const version = await this.versionModel.findById(versionId).exec();
    if (!version) {
      throw new NotFoundException('Không tìm thấy phiên bản.');
    }
    const ruleSet = await this.ruleSetModel
      .findOne({ _id: version.scoringRuleSetId, deletedAt: null })
      .exec();
    if (!ruleSet || !(await this.isRuleSetManageableByUser(user, ruleSet))) {
      throw new NotFoundException('Không tìm thấy phiên bản.');
    }
    return version;
  }

  async requireEditableVersion(user: AuthUser, id: string): Promise<ScoringRuleSetVersionDocument> {
    const version = await this.requireOwnedVersion(user, id);
    if (version.status === 'DRAFT') {
      return version;
    }
    if (version.status === 'ARCHIVED') {
      throw new ConflictException('Phiên bản đã lưu trữ không thể chỉnh sửa.');
    }
    if (version.editingForActiveCycles === true) {
      return version;
    }
    if (version.isActive === false) {
      throw new ConflictException(
        'Phiên bản đã dừng hoạt động. Hãy kích hoạt lại hoặc tạo phiên bản mới để chỉnh sửa.',
      );
    }
    const usage = await this.usage.getVersionUsage(id);
    if (usage.isInUse) {
      throw new ConflictException({
        statusCode: 409,
        code: 'SCORING_RULE_SET_VERSION_EDIT_BLOCKED',
        message:
          'Bộ tiêu chí đang được sử dụng bởi đợt xét tuyển chưa kết thúc. Hãy mở khóa chỉnh sửa hoặc nhân bản phiên bản mới.',
        blockers: usage,
      });
    }
    return version;
  }

  async requireDraftVersion(user: AuthUser, id: string): Promise<ScoringRuleSetVersionDocument> {
    const version = await this.requireOwnedVersion(user, id);
    if (version.status !== 'DRAFT') {
      throw new ConflictException('Chỉ có thể công bố phiên bản nháp.');
    }
    return version;
  }

  assertRuleSetIsActive(ruleSet: Pick<ScoringRuleSetDocument, 'isActive'>): void {
    if (ruleSet.isActive === false) {
      throw new ConflictException('Bộ tiêu chí đã ngừng hoạt động và không thể chỉnh sửa.');
    }
  }

  async requireActiveOwnedVersion(
    user: AuthUser,
    versionId: string,
  ): Promise<ScoringRuleSetVersionDocument> {
    const version = await this.requireOwnedVersion(user, versionId);
    const ruleSet = await this.requireOwnedRuleSet(user, version.scoringRuleSetId);
    this.assertRuleSetIsActive(ruleSet);
    return version;
  }

  async getRuleSetScopeFilter(user: AuthUser): Promise<Record<string, unknown>> {
    if (
      user.roleCodes.includes('SYSTEM_ADMINISTRATOR') ||
      user.roleCodes.includes('SCHOOL_LEADERSHIP') ||
      user.roleCodes.includes('ACADEMIC_AFFAIRS_REPRESENTATIVE')
    ) {
      return {};
    }

    const scope = await this.getUserOrganizationScope(user);
    const departments = [...new Set([...scope.facultyCodes, ...scope.departmentNames])];
    const linkedRuleSetIds = await this.getProgramLinkedRuleSetIds(user);
    const userCode = (user.institutionalCode || '').trim();
    const effectiveUserId = (user as { userId?: string }).userId ?? user.id;

    return {
      $or: [
        { publicationScope: PublicationScope.SCHOOL_WIDE },
        {
          publicationScope: PublicationScope.DEPARTMENT,
          managingDepartment: { $in: departments },
        },
        {
          publicationScope: PublicationScope.SECTOR,
          managingDepartment: { $in: departments },
          majorCode: { $in: scope.majorCodes },
        },
        { majorCode: { $in: scope.majorCodes } },
        { ownerMajorHeadId: effectiveUserId },
        { allowedCoordinatorIds: effectiveUserId },
        ...(userCode ? [{ 'allowedCoordinatorIds.code': userCode }] : []),
        { _id: { $in: [...linkedRuleSetIds] } },
        ...(userCode ? [{ editorCodes: userCode }, { commenterCodes: userCode }] : []),
      ],
    };
  }

  async getUserOrganizationScope(user: AuthUser): Promise<UserOrganizationScope> {
    return resolveUserOrganizationScope(user, this.programModel, this.facultyModel);
  }
}
