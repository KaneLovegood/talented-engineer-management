import { BadRequestException, ForbiddenException } from '@nestjs/common';
import type { ClientSession, Connection, Model } from 'mongoose';

import type { AuthUser } from '../../auth/auth.types';
import type { AuthUserDocument } from '../../auth/schemas/auth-user.schema';
import { ValidationDomainError } from '../../common/errors/domain.error';
import { ErrorCode } from '../../common/errors/error-code';
import type { DelegateCoordinatorsDto } from '../dto/delegate-coordinators.dto';
import type { ScoringRuleSetDocument } from '../schemas/scoring-set.schema';
import type { ScoringRuleSetResponse } from '../scoring.types';
import type { ScoringAccess } from './scoring-access';
import type { ScoringAccessScope } from './scoring-access-scope';
import type { ScoringAudit } from './scoring-audit';
import type { RuleSetsRead } from './scoring-rule-sets-read';

/** Ủy quyền điều phối viên, tách từ scoring.service.ts (không đổi logic). */
export class ScoringCoordinators {
  constructor(
    private readonly connection: Connection,
    private readonly ruleSetModel: Model<ScoringRuleSetDocument>,
    private readonly authUserModel: Model<AuthUserDocument>,
    private readonly access: ScoringAccess,
    private readonly accessScope: ScoringAccessScope,
    private readonly audit: ScoringAudit,
    private readonly read: RuleSetsRead,
  ) {}

  async delegateCoordinators(
    user: AuthUser,
    ruleSetId: string,
    dto: DelegateCoordinatorsDto,
  ): Promise<ScoringRuleSetResponse> {
    const isSystemAdmin = user.roleCodes.includes('SYSTEM_ADMINISTRATOR');
    const isMajorHead = user.roleCodes.includes('MAJOR_HEAD');
    if (!isSystemAdmin && !isMajorHead) {
      throw new ForbiddenException(
        'Chỉ Chủ nhiệm ngành hoặc Quản trị hệ thống được phân quyền tiêu chí.',
      );
    }

    await this.accessScope.requireOwnedRuleSet(user, ruleSetId);

    if (isMajorHead && dto.coordinatorIds.length > 0) {
      const coordinators = await this.authUserModel
        .find({
          _id: { $in: dto.coordinatorIds },
          role: 'KSTN_PROGRAM_COORDINATOR',
          $or: [
            { majorCodes: { $in: user.majorCodes } },
            { facultyCodes: { $in: user.facultyCodes } },
          ],
        })
        .exec();
      if (coordinators.length !== dto.coordinatorIds.length) {
        throw new BadRequestException(
          'Một hoặc nhiều Người phụ trách không thuộc ngành/khoa của bạn.',
        );
      }
    }

    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        await this.ruleSetModel.updateOne(
          { _id: ruleSetId },
          { $set: { allowedCoordinatorIds: dto.coordinatorIds } },
          { session },
        );
        await this.audit.createAudit(
          user,
          'DELEGATE_COORDINATORS',
          'ScoringRuleSet',
          ruleSetId,
          { allowedCoordinatorIds: dto.coordinatorIds },
          session,
        );
      });
    } finally {
      await session.endSession();
    }

    return this.read.getRuleSet(user, ruleSetId);
  }

  async getRuleSetCoordinators(
    user: AuthUser,
    ruleSetId: string,
  ): Promise<Array<{ email: string; id: string; majorCodes: string[]; name: string }>> {
    const ruleSet = await this.accessScope.requireVisibleRuleSet(user, ruleSetId);
    const rawIds = ruleSet.allowedCoordinatorIds || [];
    if (rawIds.length === 0) {
      return [];
    }

    const coordinatorUserIds = rawIds
      .map((c) => (typeof c === 'string' ? c : null))
      .filter((id): id is string => Boolean(id));
    const coordinatorCodes = rawIds
      .map((c) => (typeof c === 'object' && c !== null ? c.code : null))
      .filter((code): code is string => Boolean(code));

    const orConditions: Array<Record<string, unknown>> = [];
    if (coordinatorUserIds.length > 0) {
      orConditions.push({ _id: { $in: coordinatorUserIds } });
    }
    if (coordinatorCodes.length > 0) {
      orConditions.push({ institutionalCode: { $in: coordinatorCodes } });
    }
    if (orConditions.length === 0) {
      return [];
    }

    const coordinators = await this.authUserModel
      .find({ $or: orConditions })
      .select({ institutionalCode: 1, institutionalEmail: 1, majorCodes: 1, name: 1 })
      .lean()
      .exec();

    return coordinators.map((c) => ({
      id: c._id.toString(),
      name: c.name,
      email: c.institutionalEmail,
      code: c.institutionalCode,
      majorCodes: c.majorCodes ?? [],
    }));
  }

  async findActiveRuleSetsForCoordinators(coordinatorIds: string[]): Promise<
    Array<{
      _id: string;
      allowedCoordinatorIds?: Array<string | { code: string; role: 1 | 2 | 3 }>;
      name: string;
      entryCohortCode: string | null;
    }>
  > {
    if (!coordinatorIds.length) {
      return [];
    }
    const ruleSets = await this.ruleSetModel
      .find({
        $or: [
          { allowedCoordinatorIds: { $in: coordinatorIds } },
          { 'allowedCoordinatorIds.code': { $in: coordinatorIds } },
        ],
        deletedAt: null,
        isActive: true,
      })
      .select({ _id: 1, allowedCoordinatorIds: 1, name: 1, entryCohortCode: 1 })
      .lean<
        Array<{
          _id: string;
          allowedCoordinatorIds?: Array<string | { code: string; role: 1 | 2 | 3 }>;
          name: string;
          entryCohortCode: string | null;
        }>
      >()
      .exec();
    return ruleSets;
  }

  async findRuleSetsForCoordinatorOptions(
    isAllScope: boolean,
    userFacultyCodes: string[],
    userMajorCodes: string[],
    userId: string,
  ): Promise<
    Array<{ _id: string; majorCode?: string; name: string; entryCohortCode?: string | null }>
  > {
    const query: Record<string, unknown> = {
      deletedAt: null,
      isActive: true,
    };
    if (!isAllScope) {
      const orConditions: Array<Record<string, unknown>> = [];
      if (userFacultyCodes.length) {
        orConditions.push({ facultyCode: { $in: userFacultyCodes } });
      }
      if (userMajorCodes.length) {
        orConditions.push({ majorCode: { $in: userMajorCodes } });
      }
      orConditions.push({ ownerMajorHeadId: userId });
      query.$or = orConditions;
    }
    const ruleSets = await this.ruleSetModel
      .find(query)
      .select({ _id: 1, majorCode: 1, name: 1, entryCohortCode: 1 })
      .sort({ name: 1 })
      .lean<
        Array<{ _id: string; majorCode?: string; name: string; entryCohortCode?: string | null }>
      >()
      .exec();
    return ruleSets;
  }

  async syncCoordinatorRuleSets(
    coordinatorId: string,
    targetRuleSetIds: string[],
    user: AuthUser,
    isAllScope: boolean,
    session?: ClientSession,
  ): Promise<void> {
    if (!isAllScope) {
      const orConditions: Array<Record<string, unknown>> = [];
      if (user.facultyCodes.length) {
        orConditions.push({ facultyCode: { $in: user.facultyCodes } });
      }
      if (user.majorCodes.length) {
        orConditions.push({ majorCode: { $in: user.majorCodes } });
      }
      orConditions.push({ ownerMajorHeadId: user.id });

      const ruleSetsInScope = await this.ruleSetModel
        .find({
          _id: { $in: targetRuleSetIds },
          deletedAt: null,
          $or: orConditions,
        })
        .select({ _id: 1 })
        .session(session ?? null)
        .lean()
        .exec();

      if (ruleSetsInScope.length !== targetRuleSetIds.length) {
        throw new ValidationDomainError(
          ErrorCode.FORBIDDEN_ACTION,
          'Một hoặc nhiều bộ tiêu chí không thuộc thẩm quyền của bạn.',
        );
      }

      await this.ruleSetModel.updateMany(
        {
          _id: { $nin: targetRuleSetIds },
          allowedCoordinatorIds: coordinatorId,
          $or: orConditions,
        },
        { $pull: { allowedCoordinatorIds: coordinatorId } },
        { session: session ?? undefined },
      );
    }

    if (targetRuleSetIds.length) {
      await this.ruleSetModel.updateMany(
        { _id: { $in: targetRuleSetIds } },
        { $addToSet: { allowedCoordinatorIds: coordinatorId } },
        { session: session ?? undefined },
      );
    }
  }

  async removeCoordinatorFromAllRuleSets(
    coordinatorId: string,
    session?: ClientSession,
  ): Promise<void> {
    await this.ruleSetModel.updateMany(
      { allowedCoordinatorIds: coordinatorId },
      { $pull: { allowedCoordinatorIds: coordinatorId } },
      { session: session ?? undefined },
    );
  }
}
