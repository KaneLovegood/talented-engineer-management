import { ConflictException, NotFoundException } from '@nestjs/common';
import type { Connection, Model } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import type { AuthUser } from '../../auth/auth.types';
import type { CreateSystemTemplateDto } from '../dto/create-system-template.dto';
import type { EvaluationCriterionDocument } from '../schemas/scoring-criteria.schema';
import { PublicationScope, type ScoringRuleSetDocument } from '../schemas/scoring-set.schema';
import type { ScoringRuleSetVersionDocument } from '../schemas/scoring-set-version.schema';
import type { EvaluationCriterionResponse, SystemScoringTemplateResponse } from '../scoring.types';
import { DEFAULT_ROLE_LABELS, type ScoringAccess } from './scoring-access';
import type { ScoringAudit } from './scoring-audit';
import { mapCriterion, mapVersion } from './scoring-mappers';
import type { RuleSetsRead } from './scoring-rule-sets-read';
import type { VersionUsage } from './scoring-version-usage';

/** Mẫu hệ thống, tách từ scoring.service.ts (không đổi logic). */
export class ScoringTemplates {
  constructor(
    private readonly connection: Connection,
    private readonly ruleSetModel: Model<ScoringRuleSetDocument>,
    private readonly versionModel: Model<ScoringRuleSetVersionDocument>,
    private readonly criterionModel: Model<EvaluationCriterionDocument>,
    private readonly access: ScoringAccess,
    private readonly audit: ScoringAudit,
    private readonly usage: VersionUsage,
    private readonly read: RuleSetsRead,
  ) {}

  async listSystemTemplates(user: AuthUser): Promise<SystemScoringTemplateResponse[]> {
    this.access.assertRuleSetViewer(user);
    const templates = await this.ruleSetModel
      .find({ deletedAt: null, isActive: true, isSystemTemplate: true })
      .sort({ templateKind: 1, name: 1 })
      .lean()
      .exec();
    if (!templates.length) {
      return [];
    }

    const versions = await this.versionModel
      .find({
        scoringRuleSetId: { $in: templates.map((template) => template._id) },
        status: 'PUBLISHED',
      })
      .sort({ versionNumber: -1 })
      .lean()
      .exec();
    const latestBySet = new Map<string, (typeof versions)[number]>();
    for (const version of versions) {
      if (!latestBySet.has(version.scoringRuleSetId)) {
        latestBySet.set(version.scoringRuleSetId, version);
      }
    }
    const latestVersionIds = [...latestBySet.values()].map((version) => version._id);
    const counts = latestVersionIds.length
      ? await this.criterionModel
          .aggregate<{ _id: string; count: number }>([
            { $match: { scoringRuleSetVersionId: { $in: latestVersionIds } } },
            { $group: { _id: '$scoringRuleSetVersionId', count: { $sum: 1 } } },
          ])
          .exec()
      : [];
    const countByVersion = new Map(counts.map((item) => [item._id, item.count]));
    const usageByVersion = await this.usage.collectVersionUsage(latestVersionIds);

    return templates.flatMap((template) => {
      const latestVersion = latestBySet.get(template._id);
      if (!latestVersion || !template.templateCode || !template.templateKind) {
        return [];
      }
      return [
        {
          id: template._id,
          entryCohortCode: template.entryCohortCode,
          name: template.name,
          description: template.description,
          authorName: template.authorName ?? '',
          authorRole: template.authorRole ?? '',
          isActive: true,
          publicationScope: template.publicationScope ?? PublicationScope.SCHOOL_WIDE,
          managingDepartment: template.managingDepartment,
          majorName: template.majorName,
          majorCode: template.majorCode,
          createdAt: new Date(template.createdAt).toISOString(),
          updatedAt: new Date(template.updatedAt).toISOString(),
          archivedAt: template.deletedAt ? new Date(template.deletedAt).toISOString() : null,
          latestVersion: mapVersion(latestVersion, usageByVersion.get(latestVersion._id)),
          criterionCount: countByVersion.get(latestVersion._id) ?? 0,
          templateCode: template.templateCode,
          templateKind: template.templateKind,
        },
      ];
    });
  }

  async createSystemTemplate(
    user: AuthUser,
    dto: CreateSystemTemplateDto,
  ): Promise<SystemScoringTemplateResponse> {
    this.access.assertSystemAdministrator(user);
    const name = dto.name.trim();
    const description = dto.description.trim();
    const authorName = dto.authorName?.trim() || user.name || '';
    const authorRole =
      dto.authorRole?.trim() ||
      (user.roleCodes?.[0] ? (DEFAULT_ROLE_LABELS[user.roleCodes[0]] ?? user.roleCodes[0]) : '');
    const entryCohortCode = null;
    const deletedTemplate = await this.ruleSetModel
      .findOne({
        ownerMajorHeadId: user.id,
        entryCohortCode,
        templateKind: dto.templateKind,
        name,
        isSystemTemplate: true,
        deletedAt: { $ne: null },
      })
      .sort({ deletedAt: -1 })
      .exec();

    if (deletedTemplate) {
      return this.restoreDeletedSystemTemplate(user, deletedTemplate, {
        name,
        description,
        templateKind: dto.templateKind,
        entryCohortCode,
      });
    }

    const ruleSetId = uuidv7();
    const versionId = uuidv7();
    const templateCode = `KSTN_${dto.templateKind}_${uuidv7().slice(-8).toUpperCase()}`;
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        await this.ruleSetModel.create(
          [
            {
              _id: ruleSetId,
              entryCohortCode,
              ownerMajorHeadId: user.id,
              name,
              description,
              authorName,
              authorRole,
              publicationScope: PublicationScope.SCHOOL_WIDE,
              isSystemTemplate: true,
              templateCode,
              templateKind: dto.templateKind,
            },
          ],
          { session },
        );
        await this.versionModel.create(
          [
            {
              _id: versionId,
              scoringRuleSetId: ruleSetId,
              versionNumber: 1,
              status: 'DRAFT',
              scoringPolicy: 'SUBMITTED_ONLY',
            },
          ],
          { session },
        );
        await this.audit.createAudit(
          user,
          'CREATE',
          'SystemScoringTemplate',
          ruleSetId,
          {
            templateCode,
            templateKind: dto.templateKind,
          },
          session,
        );
      });
    } catch (error) {
      if ((error as { code?: number }).code === 11000) {
        const keyPattern = (error as { keyPattern?: Record<string, unknown> }).keyPattern;
        if (keyPattern?.templateCode) {
          throw new ConflictException('Mã mẫu hệ thống vừa tạo bị trùng. Vui lòng thử lại.');
        }
        throw new ConflictException('Tên mẫu hệ thống đã tồn tại cho loại mẫu này.');
      }
      throw error;
    } finally {
      await session.endSession();
    }
    const template = (await this.read.listSystemTemplatesForManagement(user)).find(
      (item) => item.id === ruleSetId,
    );
    if (!template) {
      throw new ConflictException('Không thể tải lại mẫu hệ thống vừa tạo.');
    }
    return template;
  }

  private async restoreDeletedSystemTemplate(
    user: AuthUser,
    template: ScoringRuleSetDocument,
    input: {
      name: string;
      description: string;
      templateKind: 'ADMISSION' | 'PROMOTION' | 'COMPLETION';
      entryCohortCode: string | null;
    },
  ): Promise<SystemScoringTemplateResponse> {
    const session = await this.connection.startSession();
    let draftVersionId = '';
    let archivedVersionIds: string[] = [];

    try {
      await session.withTransaction(async () => {
        const versions = await this.versionModel
          .find({ scoringRuleSetId: template._id })
          .sort({ versionNumber: -1 })
          .session(session)
          .lean()
          .exec();
        const now = new Date();
        archivedVersionIds = versions
          .filter((version) => version.status !== 'ARCHIVED')
          .map((version) => version._id);
        const latestVersionNumber = versions[0]?.versionNumber ?? 0;
        const nextVersionNumber = latestVersionNumber
          ? (Math.round(latestVersionNumber * 10) + 1) / 10
          : 1;
        draftVersionId = uuidv7();

        if (archivedVersionIds.length) {
          await this.versionModel.updateMany(
            { _id: { $in: archivedVersionIds } },
            { $set: { archivedAt: now, status: 'ARCHIVED' } },
            { session },
          );
        }
        await this.ruleSetModel.updateOne(
          { _id: template._id, deletedAt: { $ne: null } },
          {
            $set: {
              deletedAt: null,
              isActive: true,
              name: input.name,
              description: input.description,
              entryCohortCode: input.entryCohortCode,
              templateKind: input.templateKind,
            },
          },
          { session },
        );
        await this.versionModel.create(
          [
            {
              _id: draftVersionId,
              scoringRuleSetId: template._id,
              versionNumber: nextVersionNumber,
              status: 'DRAFT',
              scoringPolicy: 'SUBMITTED_ONLY',
            },
          ],
          { session },
        );
        await this.audit.createAudit(
          user,
          'RESTORE',
          'SystemScoringTemplate',
          template._id,
          {
            archivedVersionIds,
            newDraftVersionId: draftVersionId,
            restoredFromDeletedAt: template.deletedAt?.toISOString() ?? null,
          },
          session,
        );
      });
    } finally {
      await session.endSession();
    }

    const restored = (await this.read.listSystemTemplatesForManagement(user)).find(
      (item) => item.id === template._id,
    );
    if (!restored) {
      throw new ConflictException('Không thể tải lại mẫu hệ thống vừa khôi phục.');
    }
    return restored;
  }

  async listSystemTemplateCriteria(
    user: AuthUser,
    templateId: string,
  ): Promise<EvaluationCriterionResponse[]> {
    this.access.assertRuleSetViewer(user);
    const template = await this.ruleSetModel
      .findOne({ _id: templateId, deletedAt: null, isActive: true, isSystemTemplate: true })
      .lean()
      .exec();
    if (!template) {
      throw new NotFoundException('Không tìm thấy bộ tiêu chí mẫu của hệ thống.');
    }
    const version = await this.versionModel
      .findOne({ scoringRuleSetId: templateId, status: 'PUBLISHED' })
      .sort({ versionNumber: -1 })
      .lean()
      .exec();
    if (!version) {
      throw new NotFoundException('Bộ tiêu chí mẫu chưa có phiên bản đã công bố.');
    }
    const criteria = await this.criterionModel
      .find({ scoringRuleSetVersionId: version._id })
      .sort({ createdAt: 1 })
      .lean()
      .exec();
    return criteria.map((criterion) => mapCriterion(criterion, []));
  }
}
