import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { Types, type ClientSession, type Connection, type Model } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import type { AuthUser } from '../auth/auth.types';
import { AuditLogEntity, type AuditLogDocument } from '../database/schemas/audit-log.schema';
import { CriterionDto } from './dto/criterion.dto';
import { CreateRuleSetDto } from './dto/create-rule-set.dto';
import type {
  EvaluationCriterionResponse,
  RuleSetVersionResponse,
  ScoringRuleResponse,
  ScoringRuleSetResponse,
} from './scoring.types';
import { ScoringValidatorService } from './scoring-validator.service';
import {
  EvaluationCriterionEntity,
  type EvaluationCriterionDocument,
} from './schemas/evaluation-criterion.schema';
import {
  ScoringRuleSetEntity,
  type ScoringRuleSetDocument,
} from './schemas/scoring-rule-set.schema';
import {
  ScoringRuleSetVersionEntity,
  type ScoringRuleSetVersionDocument,
} from './schemas/scoring-rule-set-version.schema';
import { ScoringRuleEntity, type ScoringRuleDocument } from './schemas/scoring-rule.schema';
import {
  CriteriaProfileEntity,
  type CriteriaProfileDocument,
} from '../programs/schemas/criteria-profile.schema';

@Injectable()
export class ScoringService {
  constructor(
    @InjectConnection() private readonly connection: Connection,
    @InjectModel(ScoringRuleSetEntity.name)
    private readonly ruleSetModel: Model<ScoringRuleSetDocument>,
    @InjectModel(ScoringRuleSetVersionEntity.name)
    private readonly versionModel: Model<ScoringRuleSetVersionDocument>,
    @InjectModel(EvaluationCriterionEntity.name)
    private readonly criterionModel: Model<EvaluationCriterionDocument>,
    @InjectModel(ScoringRuleEntity.name)
    private readonly ruleModel: Model<ScoringRuleDocument>,
    @InjectModel(AuditLogEntity.name)
    private readonly auditModel: Model<AuditLogDocument>,
    @InjectModel(CriteriaProfileEntity.name)
    private readonly criteriaProfileModel: Model<CriteriaProfileDocument>,
    private readonly validator: ScoringValidatorService,
  ) {}

  async listRuleSets(user: AuthUser): Promise<ScoringRuleSetResponse[]> {
    this.assertCriteriaManager(user);
    const ruleSets = await this.ruleSetModel
      .find({ ownerMajorHeadId: user.id })
      .sort({ updatedAt: -1 })
      .lean()
      .exec();
    const versions = await this.versionModel
      .find({ scoringRuleSetId: { $in: ruleSets.map((item) => item._id) } })
      .sort({ versionNumber: -1 })
      .lean()
      .exec();
    const latestBySet = new Map<string, Record<string, any>>();
    for (const version of versions) {
      if (!latestBySet.has(version.scoringRuleSetId)) {
        latestBySet.set(version.scoringRuleSetId, version);
      }
    }
    return ruleSets.map((ruleSet) => ({
      id: ruleSet._id,
      programId: ruleSet.programId,
      name: ruleSet.name,
      description: ruleSet.description,
      createdAt: ruleSet.createdAt.toISOString(),
      updatedAt: ruleSet.updatedAt.toISOString(),
      latestVersion: latestBySet.has(ruleSet._id)
        ? this.mapVersion(latestBySet.get(ruleSet._id)!)
        : null,
    }));
  }

  async createRuleSet(user: AuthUser, dto: CreateRuleSetDto): Promise<ScoringRuleSetResponse> {
    this.assertCriteriaManager(user);
    const reuseCriterionIds = dto.reuseCriterionIds ?? [];
    const systemCriterionCodes = dto.systemCriterionCodes ?? [];
    if (reuseCriterionIds.length && dto.systemCriteriaProfileId) {
      throw new BadRequestException(
        'Chỉ được chọn một nguồn tiêu chí: bộ tiêu chí cá nhân hoặc mẫu hệ thống.',
      );
    }
    const sourceCriteria = reuseCriterionIds.length
      ? await this.criterionModel.find({ _id: { $in: reuseCriterionIds } }).lean().exec()
      : [];
    if (sourceCriteria.length !== reuseCriterionIds.length) {
      throw new NotFoundException('Một hoặc nhiều tiêu chí dùng lại không còn tồn tại.');
    }
    const sourceCodes = sourceCriteria.map((criterion) => criterion.code);
    const duplicateSourceCodes = sourceCodes.filter(
      (code, index) => sourceCodes.indexOf(code) !== index,
    );
    if (duplicateSourceCodes.length) {
      throw new ConflictException(
        `Không thể dùng lại nhiều tiêu chí cùng mã: ${[...new Set(duplicateSourceCodes)].join(', ')}.`,
      );
    }
    for (const criterion of sourceCriteria) {
      await this.requireOwnedVersion(user, criterion.scoringRuleSetVersionId);
    }
    const systemProfile = dto.systemCriteriaProfileId
      ? await this.criteriaProfileModel
        .findOne({
          _id: dto.systemCriteriaProfileId,
          isActive: true,
          validationStatus: 'VALID',
        })
        .lean()
        .exec()
      : null;
    if (dto.systemCriteriaProfileId && !systemProfile) {
      throw new NotFoundException('Mẫu tiêu chí hệ thống không còn khả dụng.');
    }
    const systemItems = systemProfile
      ? this.resolveSystemCriteria(systemProfile, systemCriterionCodes)
      : [];
    const sourceRules = reuseCriterionIds.length
      ? await this.ruleModel
        .find({ evaluationCriterionId: { $in: reuseCriterionIds } })
        .lean()
        .exec()
      : [];
    const ruleSetId = uuidv7();
    const versionId = uuidv7();
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        await this.ruleSetModel.create(
          [{
            _id: ruleSetId,
            programId: dto.programId.trim(),
            ownerMajorHeadId: user.id,
            name: dto.name.trim(),
            description: dto.description.trim(),
          }],
          { session },
        );
        await this.versionModel.create(
          [{ _id: versionId, scoringRuleSetId: ruleSetId, versionNumber: 1, status: 'DRAFT' }],
          { session },
        );
        for (const sourceCriterion of sourceCriteria) {
          const criterionId = uuidv7();
          await this.criterionModel.create(
            [{
              _id: criterionId,
              scoringRuleSetVersionId: versionId,
              code: sourceCriterion.code,
              name: sourceCriterion.name,
              description: sourceCriterion.description,
              maxScore: sourceCriterion.maxScore,
              weight: sourceCriterion.weight,
              fallbackScore: sourceCriterion.fallbackScore,
            }],
            { session },
          );
          const rules = sourceRules.filter(
            (rule) => rule.evaluationCriterionId === sourceCriterion._id,
          );
          if (rules.length) {
            await this.ruleModel.insertMany(
              rules.map((rule) => ({
                _id: uuidv7(),
                evaluationCriterionId: criterionId,
                ruleType: rule.ruleType,
                metricCode: rule.metricCode,
                minValue: rule.minValue,
                minInclusive: rule.minInclusive,
                maxValue: rule.maxValue,
                maxInclusive: rule.maxInclusive,
                categoryValue: rule.categoryValue,
                convertedScore: rule.convertedScore,
              })),
              { session },
            );
          }
        }
        for (const systemItem of systemItems) {
          await this.criterionModel.create(
            [{
              _id: uuidv7(),
              scoringRuleSetVersionId: versionId,
              code: systemItem.code,
              name: systemItem.name,
              description: this.systemCriterionDescription(systemItem),
              maxScore: Types.Decimal128.fromString('0'),
              weight: Types.Decimal128.fromString('1'),
              fallbackScore: Types.Decimal128.fromString('0'),
            }],
            { session },
          );
        }
        await this.createAudit(
          user,
          'CREATE',
          'ScoringRuleSet',
          ruleSetId,
          {
            reusedCriterionIds: reuseCriterionIds,
            systemCriteriaProfileId: dto.systemCriteriaProfileId ?? null,
            systemCriterionCodes,
          },
          session,
        );
      });
    } catch (error) {
      if ((error as { code?: number }).code === 11000) {
        throw new ConflictException('Bộ tiêu chí cùng tên đã tồn tại trong chương trình.');
      }
      throw error;
    } finally {
      await session.endSession();
    }
    return (await this.listRuleSets(user)).find((item) => item.id === ruleSetId)!;
  }

  async listVersions(user: AuthUser, ruleSetId: string): Promise<RuleSetVersionResponse[]> {
    await this.requireOwnedRuleSet(user, ruleSetId);
    const versions = await this.versionModel
      .find({ scoringRuleSetId: ruleSetId })
      .sort({ versionNumber: -1 })
      .lean()
      .exec();
    return versions.map((version) => this.mapVersion(version));
  }

  async cloneVersion(user: AuthUser, ruleSetId: string): Promise<RuleSetVersionResponse> {
    await this.requireOwnedRuleSet(user, ruleSetId);
    const session = await this.connection.startSession();
    let newVersionId = '';
    try {
      await session.withTransaction(async () => {
        const source = await this.versionModel
          .findOne({ scoringRuleSetId: ruleSetId })
          .sort({ versionNumber: -1 })
          .session(session)
          .lean()
          .exec();
        if (!source) throw new NotFoundException('Bộ quy tắc chưa có phiên bản.');
        newVersionId = uuidv7();
        await this.versionModel.create(
          [{
            _id: newVersionId,
            scoringRuleSetId: ruleSetId,
            versionNumber: source.versionNumber + 1,
            status: 'DRAFT',
          }],
          { session },
        );
        const criteria = await this.criterionModel
          .find({ scoringRuleSetVersionId: source._id })
          .session(session)
          .lean()
          .exec();
        for (const criterion of criteria) {
          const newCriterionId = uuidv7();
          await this.criterionModel.create(
            [{
              _id: newCriterionId,
              scoringRuleSetVersionId: newVersionId,
              code: criterion.code,
              name: criterion.name,
              description: criterion.description,
              maxScore: criterion.maxScore,
              weight: criterion.weight,
              fallbackScore: criterion.fallbackScore,
            }],
            { session },
          );
          const rules = await this.ruleModel
            .find({ evaluationCriterionId: criterion._id })
            .session(session)
            .lean()
            .exec();
          if (rules.length) {
            await this.ruleModel.insertMany(
              rules.map((rule) => ({
                _id: uuidv7(),
                evaluationCriterionId: newCriterionId,
                ruleType: rule.ruleType,
                metricCode: rule.metricCode,
                minValue: rule.minValue,
                minInclusive: rule.minInclusive,
                maxValue: rule.maxValue,
                maxInclusive: rule.maxInclusive,
                categoryValue: rule.categoryValue,
                convertedScore: rule.convertedScore,
              })),
              { session },
            );
          }
        }
        await this.createAudit(
          user,
          'CLONE',
          'ScoringRuleSetVersion',
          newVersionId,
          { sourceVersionId: source._id },
          session,
        );
      });
    } finally {
      await session.endSession();
    }
    const version = await this.versionModel.findById(newVersionId).lean().exec();
    if (!version) throw new ConflictException('Không thể tạo phiên bản mới.');
    return this.mapVersion(version);
  }

  async listCriteria(user: AuthUser, versionId: string): Promise<EvaluationCriterionResponse[]> {
    await this.requireOwnedVersion(user, versionId);
    const criteria = await this.criterionModel
      .find({ scoringRuleSetVersionId: versionId })
      .sort({ createdAt: 1 })
      .lean()
      .exec();
    const rules = await this.ruleModel
      .find({ evaluationCriterionId: { $in: criteria.map((item) => item._id) } })
      .sort({ createdAt: 1 })
      .lean()
      .exec();
    const rulesByCriterion = new Map<string, ScoringRuleResponse[]>();
    for (const rule of rules) {
      const items = rulesByCriterion.get(rule.evaluationCriterionId) ?? [];
      items.push(this.mapRule(rule));
      rulesByCriterion.set(rule.evaluationCriterionId, items);
    }
    return criteria.map((criterion) => this.mapCriterion(
      criterion,
      rulesByCriterion.get(criterion._id) ?? [],
    ));
  }

  async createCriterion(
    user: AuthUser,
    versionId: string,
    dto: CriterionDto,
  ): Promise<EvaluationCriterionResponse> {
    const version = await this.requireEditableVersion(user, versionId);
    this.validator.validateCriterion(dto);
    const criterionId = uuidv7();
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        await this.criterionModel.create(
          [{
            _id: criterionId,
            scoringRuleSetVersionId: versionId,
            ...this.criterionFields(dto),
          }],
          { session },
        );
        await this.insertRules(criterionId, dto, session);
        await this.touchVersion(version._id, session);
        await this.createAudit(user, 'CREATE', 'EvaluationCriterion', criterionId, {}, session);
      });
    } catch (error) {
      if ((error as { code?: number }).code === 11000) {
        throw new ConflictException('Mã tiêu chí đã tồn tại trong phiên bản.');
      }
      throw error;
    } finally {
      await session.endSession();
    }
    return (await this.listCriteria(user, versionId)).find((item) => item.id === criterionId)!;
  }

  async copyCriteria(
    user: AuthUser,
    targetVersionId: string,
    criterionIds: string[],
  ): Promise<EvaluationCriterionResponse[]> {
    await this.requireEditableVersion(user, targetVersionId);
    const sourceCriteria = await this.criterionModel
      .find({ _id: { $in: criterionIds } })
      .lean()
      .exec();
    if (sourceCriteria.length !== criterionIds.length) {
      throw new NotFoundException('Một hoặc nhiều tiêu chí nguồn không còn tồn tại.');
    }
    for (const criterion of sourceCriteria) {
      await this.requireOwnedVersion(user, criterion.scoringRuleSetVersionId);
    }

    const existingCodes = await this.criterionModel
      .find({
        scoringRuleSetVersionId: targetVersionId,
        code: { $in: sourceCriteria.map((criterion) => criterion.code) },
      })
      .distinct('code')
      .exec();
    if (existingCodes.length) {
      throw new ConflictException(
        `Mã tiêu chí đã tồn tại trong phiên bản đích: ${existingCodes.join(', ')}.`,
      );
    }

    const sourceRules = await this.ruleModel
      .find({ evaluationCriterionId: { $in: criterionIds } })
      .lean()
      .exec();
    const copiedCriterionIds: string[] = [];
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        for (const sourceCriterion of sourceCriteria) {
          const copiedCriterionId = uuidv7();
          copiedCriterionIds.push(copiedCriterionId);
          await this.criterionModel.create(
            [{
              _id: copiedCriterionId,
              scoringRuleSetVersionId: targetVersionId,
              code: sourceCriterion.code,
              name: sourceCriterion.name,
              description: sourceCriterion.description,
              maxScore: sourceCriterion.maxScore,
              weight: sourceCriterion.weight,
              fallbackScore: sourceCriterion.fallbackScore,
            }],
            { session },
          );
          const rules = sourceRules.filter(
            (rule) => rule.evaluationCriterionId === sourceCriterion._id,
          );
          if (rules.length) {
            await this.ruleModel.insertMany(
              rules.map((rule) => ({
                _id: uuidv7(),
                evaluationCriterionId: copiedCriterionId,
                ruleType: rule.ruleType,
                metricCode: rule.metricCode,
                minValue: rule.minValue,
                minInclusive: rule.minInclusive,
                maxValue: rule.maxValue,
                maxInclusive: rule.maxInclusive,
                categoryValue: rule.categoryValue,
                convertedScore: rule.convertedScore,
              })),
              { session },
            );
          }
        }
        await this.touchVersion(targetVersionId, session);
        await this.createAudit(
          user,
          'COPY',
          'ScoringRuleSetVersion',
          targetVersionId,
          { sourceCriterionIds: criterionIds, copiedCriterionIds },
          session,
        );
      });
    } catch (error) {
      if ((error as { code?: number }).code === 11000) {
        throw new ConflictException('Một hoặc nhiều mã tiêu chí đã tồn tại trong phiên bản đích.');
      }
      throw error;
    } finally {
      await session.endSession();
    }

    const targetCriteria = await this.listCriteria(user, targetVersionId);
    return targetCriteria.filter((criterion) => copiedCriterionIds.includes(criterion.id));
  }

  async updateCriterion(
    user: AuthUser,
    criterionId: string,
    dto: CriterionDto,
  ): Promise<EvaluationCriterionResponse> {
    const criterion = await this.requireOwnedCriterion(user, criterionId);
    await this.requireEditableVersion(user, criterion.scoringRuleSetVersionId);
    this.validator.validateCriterion(dto);
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        await this.criterionModel.updateOne(
          { _id: criterionId },
          { $set: this.criterionFields(dto) },
          { session },
        );
        await this.ruleModel.deleteMany({ evaluationCriterionId: criterionId }, { session });
        await this.insertRules(criterionId, dto, session);
        await this.touchVersion(criterion.scoringRuleSetVersionId, session);
        await this.createAudit(user, 'UPDATE', 'EvaluationCriterion', criterionId, {}, session);
      });
    } catch (error) {
      if ((error as { code?: number }).code === 11000) {
        throw new ConflictException('Mã tiêu chí đã tồn tại trong phiên bản.');
      }
      throw error;
    } finally {
      await session.endSession();
    }
    return (await this.listCriteria(user, criterion.scoringRuleSetVersionId))
      .find((item) => item.id === criterionId)!;
  }

  async deleteCriterion(user: AuthUser, criterionId: string): Promise<null> {
    const criterion = await this.requireOwnedCriterion(user, criterionId);
    await this.requireEditableVersion(user, criterion.scoringRuleSetVersionId);
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        await this.ruleModel.deleteMany({ evaluationCriterionId: criterionId }, { session });
        await this.criterionModel.deleteOne({ _id: criterionId }, { session });
        await this.touchVersion(criterion.scoringRuleSetVersionId, session);
        await this.createAudit(user, 'DELETE', 'EvaluationCriterion', criterionId, {}, session);
      });
    } finally {
      await session.endSession();
    }
    return null;
  }

  async publishVersion(
    user: AuthUser,
    versionId: string,
    expectedUpdatedAt: string,
  ): Promise<RuleSetVersionResponse> {
    const version = await this.requireEditableVersion(user, versionId);
    const criteria = await this.listCriteria(user, versionId);
    if (criteria.length === 0) {
      throw new ConflictException('Cần ít nhất một tiêu chí trước khi công bố.');
    }
    criteria.forEach((criterion) =>
      this.validator.validateCriterion({
        ...criterion,
        rules: criterion.rules.map((rule) => ({
          ruleType: rule.ruleType,
          metricCode: rule.metricCode,
          minValue: rule.minValue ?? undefined,
          minInclusive: rule.minInclusive ?? undefined,
          maxValue: rule.maxValue ?? undefined,
          maxInclusive: rule.maxInclusive ?? undefined,
          categoryValue: rule.categoryValue ?? undefined,
          convertedScore: rule.convertedScore,
        })),
      }),
    );
    const expected = new Date(expectedUpdatedAt);
    if (Number.isNaN(expected.getTime()) || version.updatedAt.getTime() !== expected.getTime()) {
      throw new ConflictException('Phiên bản đã thay đổi. Vui lòng tải lại trước khi công bố.');
    }
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        const result = await this.versionModel.updateOne(
          { _id: versionId, status: 'DRAFT', updatedAt: expected },
          { $set: { status: 'PUBLISHED', publishedAt: new Date() } },
          { session },
        );
        if (result.modifiedCount !== 1) {
          throw new ConflictException('Phiên bản vừa được công bố hoặc thay đổi bởi người khác.');
        }
        await this.createAudit(user, 'PUBLISH', 'ScoringRuleSetVersion', versionId, {}, session);
      });
    } finally {
      await session.endSession();
    }
    const published = await this.versionModel.findById(versionId).lean().exec();
    return this.mapVersion(published!);
  }

  private assertCriteriaManager(user: AuthUser): void {
    const canManage = user.roleCodes.some((roleCode) =>
      ['MAJOR_HEAD', 'FACULTY_ADMINISTRATOR'].includes(roleCode),
    );
    if (!canManage) {
      throw new ForbiddenException(
        'Chỉ Chủ nhiệm ngành hoặc Quản trị khoa được cấu hình tiêu chí đánh giá.',
      );
    }
  }

  private async requireOwnedRuleSet(user: AuthUser, id: string): Promise<ScoringRuleSetDocument> {
    this.assertCriteriaManager(user);
    const ruleSet = await this.ruleSetModel.findOne({ _id: id, ownerMajorHeadId: user.id }).exec();
    if (!ruleSet) throw new NotFoundException('Không tìm thấy bộ quy tắc.');
    return ruleSet;
  }

  private async requireOwnedVersion(
    user: AuthUser,
    id: string,
  ): Promise<ScoringRuleSetVersionDocument> {
    this.assertCriteriaManager(user);
    const version = await this.versionModel.findById(id).exec();
    if (!version) throw new NotFoundException('Không tìm thấy phiên bản.');
    await this.requireOwnedRuleSet(user, version.scoringRuleSetId);
    return version;
  }

  private async requireEditableVersion(
    user: AuthUser,
    id: string,
  ): Promise<ScoringRuleSetVersionDocument> {
    const version = await this.requireOwnedVersion(user, id);
    if (version.status === 'PUBLISHED') {
      throw new ConflictException('Phiên bản đã công bố là bất biến. Hãy nhân bản phiên bản mới.');
    }
    return version;
  }

  private async requireOwnedCriterion(
    user: AuthUser,
    id: string,
  ): Promise<EvaluationCriterionDocument> {
    const criterion = await this.criterionModel.findById(id).exec();
    if (!criterion) throw new NotFoundException('Không tìm thấy tiêu chí.');
    await this.requireOwnedVersion(user, criterion.scoringRuleSetVersionId);
    return criterion;
  }

  private criterionFields(dto: CriterionDto): Record<string, unknown> {
    return {
      code: dto.code.trim().toUpperCase(),
      name: dto.name.trim(),
      description: dto.description.trim(),
      maxScore: Types.Decimal128.fromString(String(dto.maxScore)),
      weight: Types.Decimal128.fromString(String(dto.weight)),
      fallbackScore: Types.Decimal128.fromString(String(dto.fallbackScore)),
    };
  }

  private resolveSystemCriteria(
    profile: Pick<CriteriaProfileDocument, 'items'>,
    requestedCodes: string[],
  ) {
    const itemsByCode = new Map(profile.items.map((item) => [item.code, item]));
    const selectedItems = requestedCodes.map((code) => itemsByCode.get(code.trim().toUpperCase()));
    if (selectedItems.some((item) => !item)) {
      throw new NotFoundException('Một hoặc nhiều tiêu chí hệ thống không còn khả dụng.');
    }
    return selectedItems as NonNullable<(typeof selectedItems)[number]>[];
  }

  private systemCriterionDescription(
    item: CriteriaProfileDocument['items'][number],
  ): string {
    return [
      `Mẫu hệ thống. Điều kiện: ${item.condition}`,
      `Điểm nguồn: ${item.pointsDescription}`,
      `Minh chứng: ${item.evidence}`,
      'Cần cấu hình điểm tối đa và quy tắc trước khi công bố.',
    ].join(' ');
  }

  private async insertRules(
    criterionId: string,
    dto: CriterionDto,
    session: ClientSession,
  ): Promise<void> {
    if (!dto.rules.length) return;
    await this.ruleModel.insertMany(
      dto.rules.map((rule) => ({
        _id: uuidv7(),
        evaluationCriterionId: criterionId,
        ruleType: rule.ruleType,
        metricCode: rule.metricCode.trim().toUpperCase(),
        minValue:
          rule.minValue === undefined ? null : Types.Decimal128.fromString(String(rule.minValue)),
        minInclusive: rule.minInclusive ?? null,
        maxValue:
          rule.maxValue === undefined ? null : Types.Decimal128.fromString(String(rule.maxValue)),
        maxInclusive: rule.maxInclusive ?? null,
        categoryValue: rule.categoryValue?.trim() || null,
        convertedScore: Types.Decimal128.fromString(String(rule.convertedScore)),
      })),
      { session },
    );
  }

  private async touchVersion(id: string, session: ClientSession): Promise<void> {
    await this.versionModel.updateOne({ _id: id }, { $set: { updatedAt: new Date() } }, { session });
  }

  private async createAudit(
    actor: AuthUser,
    action: string,
    entityType: string,
    entityId: string,
    details: Record<string, unknown>,
    session: ClientSession,
  ): Promise<void> {
    await this.auditModel.create(
      [{
        _id: uuidv7(),
        actorUserId: actor.id,
        actorRole: actor.roleCodes[0],
        action,
        entityType,
        entityId,
        metadata: details,
      }],
      { session },
    );
  }

  private mapVersion(version: Record<string, any>): RuleSetVersionResponse {
    return {
      id: version._id,
      ruleSetId: version.scoringRuleSetId,
      versionNumber: version.versionNumber,
      status: version.status,
      createdAt: new Date(version.createdAt).toISOString(),
      updatedAt: new Date(version.updatedAt).toISOString(),
      publishedAt: version.publishedAt ? new Date(version.publishedAt).toISOString() : null,
    };
  }

  private mapCriterion(
    criterion: Record<string, any>,
    rules: ScoringRuleResponse[],
  ): EvaluationCriterionResponse {
    return {
      id: criterion._id,
      versionId: criterion.scoringRuleSetVersionId,
      code: criterion.code,
      name: criterion.name,
      description: criterion.description,
      maxScore: Number(criterion.maxScore.toString()),
      weight: Number(criterion.weight.toString()),
      fallbackScore: Number(criterion.fallbackScore.toString()),
      rules,
      createdAt: new Date(criterion.createdAt).toISOString(),
      updatedAt: new Date(criterion.updatedAt).toISOString(),
    };
  }

  private mapRule(rule: Record<string, any>): ScoringRuleResponse {
    return {
      id: rule._id,
      ruleType: rule.ruleType,
      metricCode: rule.metricCode,
      minValue: rule.minValue ? Number(rule.minValue.toString()) : null,
      minInclusive: rule.minInclusive ?? null,
      maxValue: rule.maxValue ? Number(rule.maxValue.toString()) : null,
      maxInclusive: rule.maxInclusive ?? null,
      categoryValue: rule.categoryValue ?? null,
      convertedScore: Number(rule.convertedScore.toString()),
    };
  }
}
