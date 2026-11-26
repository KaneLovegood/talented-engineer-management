import { ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import type { Model } from 'mongoose';

import type { ApplicationDocument } from '../../achievements/schemas/application.schema';
import type { EvaluationCycleDocument } from '../../achievements/schemas/program-cycle.schema';
import type { AuthUser } from '../../auth/auth.types';
import type { AuthUserDocument } from '../../auth/schemas/auth-user.schema';
import { type FacultyDocument, flattenFacultyMajors } from '../../programs/schemas/faculty.schema';
import type { ProgramDocument } from '../../programs/schemas/program.schema';
import { PublicationScope, type ScoringRuleSetDocument } from '../schemas/scoring-set.schema';
import type { ScoringRuleSetVersionDocument } from '../schemas/scoring-set-version.schema';
import type { ScoringAccess } from './scoring-access';
import type { VersionUsage } from './scoring-version-usage';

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
    ruleSet: Pick<
      ScoringRuleSetDocument,
      '_id' | 'ownerMajorHeadId' | 'entryCohortCode' | 'majorCode' | 'allowedCoordinatorIds'
    > & {
      editorCodes?: string[];
      canAnyoneEdit?: boolean;
    },
    programLinkedRuleSetIds?: Set<string>,
  ): boolean {
    if (user.roleCodes.includes('SYSTEM_ADMINISTRATOR')) {
      return true;
    }
    const userCode = (user.institutionalCode || '').trim();
    const hasDirectEdit =
      Array.isArray(ruleSet.allowedCoordinatorIds) &&
      ruleSet.allowedCoordinatorIds.some((item: any) =>
        typeof item === 'object' && item !== null
          ? item.code === userCode && Number(item.role) >= 3
          : item === user.id,
      );

    if (
      ruleSet.canAnyoneEdit === true ||
      hasDirectEdit ||
      (Boolean(userCode) &&
        Array.isArray(ruleSet.editorCodes) &&
        ruleSet.editorCodes.includes(userCode))
    ) {
      return true;
    }
    if (user.roleCodes.includes('MAJOR_HEAD')) {
      if (ruleSet.ownerMajorHeadId === user.id) {
        return true;
      }
      if (ruleSet.majorCode && user.majorCodes.includes(ruleSet.majorCode)) {
        return true;
      }
      return false;
    }
    if (user.roleCodes.includes('KSTN_PROGRAM_COORDINATOR')) {
      if (ruleSet.ownerMajorHeadId === user.id) {
        return true;
      }
      if (
        ruleSet.allowedCoordinatorIds &&
        ruleSet.allowedCoordinatorIds.some((item: any) =>
          typeof item === 'object' && item !== null
            ? item.code === userCode && Number(item.role) >= 3
            : item === user.id,
        )
      ) {
        return true;
      }
      if (programLinkedRuleSetIds?.has(ruleSet._id)) {
        return true;
      }
      if (ruleSet.majorCode && user.majorCodes?.includes(ruleSet.majorCode)) {
        return true;
      }
      return false;
    }
    return false;
  }

  canCollaborateRuleSet(
    user: AuthUser,
    ruleSet: {
      editorCodes?: string[];
      commenterCodes?: string[];
      viewerCodes?: string[];
      canAnyoneEdit?: boolean;
      canAnyoneComment?: boolean;
      allowedCoordinatorIds?: Array<{ code: string; role: 1 | 2 | 3 } | string>;
    },
  ): boolean {
    if (user.roleCodes.includes('STUDENT')) {
      return false;
    }
    const userCode = (user.institutionalCode || '').trim();
    const hasDirectCollab =
      Array.isArray(ruleSet.allowedCoordinatorIds) &&
      ruleSet.allowedCoordinatorIds.some((item: any) =>
        typeof item === 'object' && item !== null
          ? item.code === userCode && Number(item.role) >= 1
          : item === user.id,
      );

    return (
      ruleSet.canAnyoneEdit === true ||
      ruleSet.canAnyoneComment === true ||
      hasDirectCollab ||
      (Boolean(userCode) &&
        ((Array.isArray(ruleSet.editorCodes) && ruleSet.editorCodes.includes(userCode)) ||
          (Array.isArray(ruleSet.commenterCodes) && ruleSet.commenterCodes.includes(userCode)) ||
          (Array.isArray(ruleSet.viewerCodes) && ruleSet.viewerCodes.includes(userCode))))
    );
  }

  async isRuleSetManageableByUser(
    user: AuthUser,
    ruleSet: Pick<
      ScoringRuleSetDocument,
      '_id' | 'ownerMajorHeadId' | 'entryCohortCode' | 'majorCode' | 'allowedCoordinatorIds'
    > & {
      editorCodes?: string[];
      canAnyoneEdit?: boolean;
    },
    programLinkedRuleSetIds?: Set<string>,
  ): Promise<boolean> {
    const directCheck = this.canManageRuleSet(user, ruleSet, programLinkedRuleSetIds);
    if (directCheck) {
      return true;
    }

    if (user.roleCodes.includes('MAJOR_HEAD')) {
      const owner = await this.authUserModel.findById(ruleSet.ownerMajorHeadId).exec();
      if (
        owner &&
        owner.role === 'KSTN_PROGRAM_COORDINATOR' &&
        (owner.majorCodes?.some((code) => user.majorCodes.includes(code)) ||
          owner.facultyCodes?.some((code) => user.facultyCodes.includes(code)))
      ) {
        return true;
      }
    }

    if (user.roleCodes.includes('KSTN_PROGRAM_COORDINATOR') && !programLinkedRuleSetIds) {
      const linkedIds = await this.getProgramLinkedRuleSetIds(user);
      if (linkedIds.has(ruleSet._id)) {
        return true;
      }
    }

    return false;
  }

  resolveAccessScope(
    user: AuthUser,
    ruleSet: Pick<
      ScoringRuleSetDocument,
      '_id' | 'ownerMajorHeadId' | 'entryCohortCode' | 'majorCode' | 'allowedCoordinatorIds'
    > & {
      editorCodes?: string[];
      canAnyoneEdit?: boolean;
    },
    canManage: boolean,
    programLinkedRuleSetIds?: Set<string>,
  ): 'OWN' | 'DELEGATED' | 'PROGRAM_ASSIGNED' | 'MAJOR_WIDE' | 'SYSTEM' | 'VIEW_ONLY' {
    if (user.roleCodes.includes('SYSTEM_ADMINISTRATOR')) {
      return 'SYSTEM';
    }
    if (ruleSet.ownerMajorHeadId === user.id) {
      return 'OWN';
    }
    const userCode = (user.institutionalCode || '').trim();
    const hasDirectEdit =
      Array.isArray(ruleSet.allowedCoordinatorIds) &&
      ruleSet.allowedCoordinatorIds.some((item: any) =>
        typeof item === 'object' && item !== null
          ? item.code === userCode && Number(item.role) >= 3
          : item === user.id,
      );
    if (
      ruleSet.canAnyoneEdit ||
      hasDirectEdit ||
      (userCode && Array.isArray(ruleSet.editorCodes) && ruleSet.editorCodes.includes(userCode))
    ) {
      return 'DELEGATED';
    }
    if (user.roleCodes.includes('MAJOR_HEAD')) {
      if (ruleSet.majorCode && user.majorCodes.includes(ruleSet.majorCode)) {
        return 'MAJOR_WIDE';
      }
      return canManage ? 'MAJOR_WIDE' : 'VIEW_ONLY';
    }
    if (user.roleCodes.includes('KSTN_PROGRAM_COORDINATOR')) {
      if (
        ruleSet.allowedCoordinatorIds &&
        ruleSet.allowedCoordinatorIds.some((item: any) =>
          typeof item === 'object' && item !== null
            ? item.code === userCode && Number(item.role) >= 3
            : item === user.id,
        )
      ) {
        return 'DELEGATED';
      }
      if (programLinkedRuleSetIds?.has(ruleSet._id)) {
        return 'PROGRAM_ASSIGNED';
      }
      if (ruleSet.majorCode && user.majorCodes?.includes(ruleSet.majorCode)) {
        return 'MAJOR_WIDE';
      }
      return 'VIEW_ONLY';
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
    if (version.isActive === false) {
      throw new ConflictException(
        'Phiên bản đã dừng hoạt động. Hãy tạo phiên bản mới để chỉnh sửa.',
      );
    }
    if (version.status === 'DRAFT') {
      return version;
    }
    if (version.status === 'ARCHIVED') {
      throw new ConflictException('Phiên bản đã lưu trữ không thể chỉnh sửa.');
    }
    const usage = await this.usage.getVersionUsage(id);
    if (usage.isInUse) {
      throw new ConflictException({
        statusCode: 409,
        code: 'SCORING_RULE_SET_VERSION_EDIT_BLOCKED',
        message:
          'Bộ tiêu chí đã được gắn cho chương trình hoặc đợt xét tuyển nên là bất biến. Hãy nhân bản phiên bản mới.',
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
      user.roleCodes.includes('SCHOOL_LEADERSHIP')
    ) {
      return {};
    }

    const scope = await this.getUserOrganizationScope(user);
    const departments = [...new Set([...scope.facultyCodes, ...scope.departmentNames])];
    const linkedRuleSetIds = await this.getProgramLinkedRuleSetIds(user);
    const userCode = (user.institutionalCode || '').trim();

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
        { ownerMajorHeadId: user.id },
        { allowedCoordinatorIds: user.id },
        ...(userCode ? [{ 'allowedCoordinatorIds.code': userCode }] : []),
        { _id: { $in: [...linkedRuleSetIds] } },
        ...(userCode
          ? [{ editorCodes: userCode }, { commenterCodes: userCode }, { viewerCodes: userCode }]
          : []),
        { canAnyoneEdit: true },
        { canAnyoneComment: true },
      ],
    };
  }

  async getUserOrganizationScope(
    user: AuthUser,
  ): Promise<{ departmentNames: string[]; facultyCodes: string[]; majorCodes: string[] }> {
    const assignedPrograms = user.programIds.length
      ? await this.programModel
          .find({ _id: { $in: user.programIds } })
          .select({ facultyCode: 1, majorCode: 1 })
          .lean()
          .exec()
      : [];
    const facultyCodes = new Set(user.facultyCodes.map((code) => code.trim().toUpperCase()));
    const majorCodes = new Set(user.majorCodes.map((code) => code.trim().toUpperCase()));
    for (const program of assignedPrograms) {
      if (program.facultyCode) {
        facultyCodes.add(program.facultyCode.trim().toUpperCase());
      }
      if (program.majorCode) {
        majorCodes.add(program.majorCode.trim().toUpperCase());
      }
    }
    if (majorCodes.size && typeof this.facultyModel?.find === 'function') {
      const majorFaculties = await this.facultyModel
        .find({ 'majors.code': { $in: Array.from(majorCodes) } })
        .select({ code: 1, majors: 1 })
        .lean()
        .exec();
      for (const major of flattenFacultyMajors(majorFaculties ?? [])) {
        if (majorCodes.has(major.code)) {
          facultyCodes.add(major.facultyCode);
        }
      }
    }
    const facultyDocs = facultyCodes.size
      ? await this.facultyModel
          .find({ code: { $in: Array.from(facultyCodes) } })
          .select({ name: 1 })
          .lean()
          .exec()
      : [];
    const departmentNames = facultyDocs
      .map((f) => f.name?.trim())
      .filter((n): n is string => Boolean(n));

    return {
      departmentNames,
      facultyCodes: Array.from(facultyCodes),
      majorCodes: Array.from(majorCodes),
    };
  }
}
