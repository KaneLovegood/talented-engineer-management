import { NotFoundException } from '@nestjs/common';
import type { Model } from 'mongoose';

import type { AuthUser } from '../../auth/auth.types';
import type { ListRuleSetsQueryDto } from '../dto/list-rule-sets-query.dto';
import { PublicationScope, type ScoringRuleSetDocument } from '../schemas/scoring-set.schema';
import type { ScoringRuleSetVersionDocument } from '../schemas/scoring-set-version.schema';
import {
  type RuleSetFormTemplateResponse,
  RuleSetLifecycle,
  type ScoringRuleSetListResponse,
  type ScoringRuleSetResponse,
  type SystemScoringTemplateResponse,
  type VersionUsageDetailsResponse,
} from '../scoring.types';
import type { ScoringAccess } from './scoring-access';
import type { ScoringAccessScope } from './scoring-access-scope';
import type { ScoringLibraryReusable } from './scoring-library-reusable';
import { mapVersion } from './scoring-mappers';
import type { UserOrganizationScope } from './scoring-publication-scope';
import type { VersionUsage } from './scoring-version-usage';

/** Đọc rule-set / template, tách từ scoring.service.ts. */
export class RuleSetsRead {
  constructor(
    private readonly ruleSetModel: Model<ScoringRuleSetDocument>,
    private readonly versionModel: Model<ScoringRuleSetVersionDocument>,
    private readonly access: ScoringAccess,
    private readonly accessScope: ScoringAccessScope,
    private readonly usage: VersionUsage,
    private readonly libraryReusable?: ScoringLibraryReusable,
  ) {}

  async listRuleSets(
    user: AuthUser,
    query?: ListRuleSetsQueryDto,
  ): Promise<ScoringRuleSetListResponse> {
    this.access.assertRuleSetViewer(user);
    const lifecycle = query?.lifecycle ?? RuleSetLifecycle.ACTIVE;
    const page = query?.page ?? 1;
    const limit = query?.limit ?? 20;
    const skip = (page - 1) * limit;
    const deletedAtFilter = lifecycle === RuleSetLifecycle.ARCHIVED ? { $ne: null } : null;
    const scopeFilter = await this.accessScope.getRuleSetScopeFilter(user);
    const filters: Array<Record<string, unknown>> = [
      scopeFilter,
      { deletedAt: deletedAtFilter, isSystemTemplate: { $ne: true } },
    ];
    if (query?.cohort !== undefined) {
      filters.push({ entryCohortCode: `K${query.cohort}` });
    }
    if (query?.templateKind && query.templateKind !== 'ALL') {
      filters.push({ templateKind: query.templateKind });
    }
    if (query?.publicationScope && query.publicationScope !== 'ALL') {
      filters.push({ publicationScope: query.publicationScope });
    }
    if (query?.q?.trim()) {
      const qRegex = new RegExp(query.q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filters.push({
        $or: [
          { name: qRegex },
          { entryCohortCode: qRegex },
          { description: qRegex },
          { managingDepartment: qRegex },
          { majorName: qRegex },
          { majorCode: qRegex },
          { authorName: qRegex },
        ],
      });
    }
    const filter = { $and: filters };
    const [ruleSets, total] = await Promise.all([
      this.ruleSetModel
        .find(filter)
        .select({
          _id: 1,
          entryCohortCode: 1,
          ownerMajorHeadId: 1,
          name: 1,
          description: 1,
          authorName: 1,
          authorRole: 1,
          publicationScope: 1,
          templateKind: 1,
          managingDepartment: 1,
          majorName: 1,
          majorCode: 1,
          allowedCoordinatorIds: 1,
          editorCodes: 1,
          commenterCodes: 1,
          canAnyoneEdit: 1,
          canAnyoneComment: 1,
          isActive: 1,
          deletedAt: 1,
          createdAt: 1,
          updatedAt: 1,
        })
        .sort({ updatedAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit)
        .lean()
        .exec(),
      this.ruleSetModel.countDocuments(filter).exec(),
    ]);
    const [programLinkedRuleSetIds, userOrgScope] = await Promise.all([
      this.accessScope.getProgramLinkedRuleSetIds(user),
      this.accessScope.getUserOrganizationScope(user),
    ]);
    const ruleSetIds = ruleSets.map((item) => item._id);
    const versions = ruleSetIds.length
      ? await this.versionModel
          .find({ scoringRuleSetId: { $in: ruleSetIds } })
          .select({
            _id: 1,
            scoringRuleSetId: 1,
            versionNumber: 1,
            status: 1,
            isActive: 1,
            scoringPolicy: 1,
            createdAt: 1,
            updatedAt: 1,
            publishedAt: 1,
            archivedAt: 1,
          })
          .sort({ versionNumber: -1 })
          .lean()
          .exec()
      : [];
    const versionsBySet = new Map<string, Array<Record<string, any>>>();
    const ruleSetById = new Map(ruleSets.map((ruleSet) => [ruleSet._id, ruleSet]));
    for (const version of versions) {
      const ruleSet = ruleSetById.get(version.scoringRuleSetId);
      if (!ruleSet) {
        continue;
      }
      if (lifecycle === RuleSetLifecycle.ACTIVE) {
        const canManage = this.accessScope.canManageRuleSet(user, ruleSet, userOrgScope);
        const canCollaborate = this.accessScope.canCollaborateRuleSet(user, ruleSet, userOrgScope);
        if (
          version.status === 'ARCHIVED' ||
          (!canManage && !canCollaborate && version.status !== 'PUBLISHED')
        ) {
          continue;
        }
      }
      const list = versionsBySet.get(version.scoringRuleSetId) ?? [];
      list.push(version);
      versionsBySet.set(version.scoringRuleSetId, list);
    }
    const usageByVersion = await this.usage.collectVersionUsage(
      [...versionsBySet.values()].flat().map((version) => version._id as string),
    );
    const itemsNested = await Promise.all(
      ruleSets.map(async (ruleSet) => {
        const canManage = await this.accessScope.isRuleSetManageableByUser(
          user,
          ruleSet,
          userOrgScope,
        );
        const accessScope = this.accessScope.resolveAccessScope(
          user,
          ruleSet,
          canManage,
          programLinkedRuleSetIds,
        );
        const ruleSetVersions = versionsBySet.get(ruleSet._id) ?? [];
        if (!ruleSetVersions.length) {
          return [
            {
              id: ruleSet._id,
              entryCohortCode: ruleSet.entryCohortCode,
              name: ruleSet.name,
              description: ruleSet.description,
              authorName: ruleSet.authorName ?? '',
              authorRole: ruleSet.authorRole ?? '',
              isActive: ruleSet.isActive !== false,
              publicationScope: ruleSet.publicationScope ?? PublicationScope.DEPARTMENT,
              templateKind: ruleSet.templateKind ?? null,
              managingDepartment: ruleSet.managingDepartment,
              majorName: ruleSet.majorName,
              majorCode: ruleSet.majorCode,
              allowedCoordinatorIds: ruleSet.allowedCoordinatorIds ?? [],
              isManageable: canManage,
              accessScope,
              createdAt: new Date(ruleSet.createdAt).toISOString(),
              updatedAt: new Date(ruleSet.updatedAt).toISOString(),
              archivedAt: ruleSet.deletedAt ? new Date(ruleSet.deletedAt).toISOString() : null,
              latestVersion: null,
            },
          ];
        }

        return ruleSetVersions.map((version) => ({
          id: ruleSet._id,
          entryCohortCode: ruleSet.entryCohortCode,
          name: ruleSet.name,
          description: ruleSet.description,
          authorName: ruleSet.authorName ?? '',
          authorRole: ruleSet.authorRole ?? '',
          isActive: ruleSet.isActive !== false,
          publicationScope: ruleSet.publicationScope ?? PublicationScope.DEPARTMENT,
          templateKind: ruleSet.templateKind ?? null,
          managingDepartment: ruleSet.managingDepartment,
          majorName: ruleSet.majorName,
          majorCode: ruleSet.majorCode,
          allowedCoordinatorIds: ruleSet.allowedCoordinatorIds ?? [],
          isManageable: canManage,
          accessScope,
          createdAt: new Date(ruleSet.createdAt).toISOString(),
          updatedAt: new Date(ruleSet.updatedAt).toISOString(),
          archivedAt: ruleSet.deletedAt ? new Date(ruleSet.deletedAt).toISOString() : null,
          latestVersion: mapVersion(version, usageByVersion.get(version._id as string)),
        }));
      }),
    );
    const items = itemsNested.flat();
    const totalCount = Math.max(total, items.length);
    const totalPages = Math.ceil(totalCount / limit);

    return {
      items,
      pagination: {
        page,
        limit,
        total: totalCount,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
      },
    };
  }

  private async resolveCollaborationFlags(
    user: AuthUser,
    ruleSet: ScoringRuleSetDocument,
    existingScope?: UserOrganizationScope,
  ): Promise<{ canManage: boolean; canCollaborate: boolean }> {
    const userOrgScope = existingScope ?? (await this.accessScope.getUserOrganizationScope(user));
    const canManage = await this.accessScope.isRuleSetManageableByUser(
      user,
      ruleSet,
      userOrgScope,
    );
    const canCollaborate = this.accessScope.canCollaborateRuleSet(user, ruleSet, userOrgScope);
    return { canManage, canCollaborate };
  }

  async getRuleSet(user: AuthUser, ruleSetId: string): Promise<ScoringRuleSetResponse> {
    const ruleSet = await this.accessScope.requireVisibleRuleSet(user, ruleSetId);
    const [programLinkedRuleSetIds, userOrgScope] = await Promise.all([
      this.accessScope.getProgramLinkedRuleSetIds(user),
      this.accessScope.getUserOrganizationScope(user),
    ]);
    const { canManage, canCollaborate } = await this.resolveCollaborationFlags(
      user,
      ruleSet,
      userOrgScope,
    );
    const accessScope = this.accessScope.resolveAccessScope(
      user,
      ruleSet,
      canManage,
      programLinkedRuleSetIds,
    );
    const latestVersion = await this.versionModel
      .findOne({
        scoringRuleSetId: ruleSetId,
        ...(canManage || canCollaborate
          ? { status: { $ne: 'ARCHIVED' } }
          : { status: 'PUBLISHED' }),
      })
      .sort({ versionNumber: -1 })
      .lean()
      .exec();

    return {
      id: ruleSet._id,
      entryCohortCode: ruleSet.entryCohortCode,
      name: ruleSet.name,
      description: ruleSet.description,
      authorName: ruleSet.authorName ?? '',
      authorRole: ruleSet.authorRole ?? '',
      isActive: ruleSet.isActive !== false,
      publicationScope: ruleSet.publicationScope ?? PublicationScope.DEPARTMENT,
      templateKind: ruleSet.templateKind ?? null,
      managingDepartment: ruleSet.managingDepartment,
      majorName: ruleSet.majorName,
      majorCode: ruleSet.majorCode,
      allowedCoordinatorIds: ruleSet.allowedCoordinatorIds ?? [],
      isManageable: canManage,
      accessScope,
      createdAt: new Date(ruleSet.createdAt).toISOString(),
      updatedAt: new Date(ruleSet.updatedAt).toISOString(),
      archivedAt: ruleSet.deletedAt ? new Date(ruleSet.deletedAt).toISOString() : null,
      latestVersion: latestVersion
        ? mapVersion(latestVersion, await this.usage.getVersionUsage(latestVersion._id))
        : null,
    };
  }

  async getRuleSetUsageDetails(
    user: AuthUser,
    ruleSetId: string,
  ): Promise<VersionUsageDetailsResponse> {
    await this.accessScope.requireVisibleRuleSet(user, ruleSetId);
    const versions = await this.versionModel
      .find({ scoringRuleSetId: ruleSetId })
      .select({ _id: 1 })
      .lean()
      .exec();
    return this.usage.collectUsageDetails(
      versions.map((v) => v._id),
      { ruleSetId },
    );
  }

  async getRuleSetFormTemplate(
    user: AuthUser,
    ruleSetId: string,
    versionId?: string,
  ): Promise<RuleSetFormTemplateResponse> {
    if (versionId) {
      return this.getVersionFormTemplate(user, versionId);
    }
    let ruleSet: ScoringRuleSetDocument;
    try {
      ruleSet = await this.accessScope.requireVisibleRuleSet(user, ruleSetId);
    } catch (error) {
      if (error instanceof NotFoundException && this.libraryReusable) {
        const libraryForm = await this.libraryReusable.getFormTemplate(user, ruleSetId);
        if (libraryForm) {
          return libraryForm;
        }
      }
      throw error;
    }
    const { canManage, canCollaborate } = await this.resolveCollaborationFlags(user, ruleSet);
    const latestVersion = await this.versionModel
      .findOne({
        scoringRuleSetId: ruleSetId,
        ...(canManage || canCollaborate
          ? { status: { $ne: 'ARCHIVED' } }
          : { status: 'PUBLISHED' }),
      })
      .select({ applicationFormTemplate: 1 })
      .sort({ versionNumber: -1 })
      .lean()
      .exec();
    return {
      applicationFormTemplate:
        ((latestVersion?.applicationFormTemplate ?? ruleSet.applicationFormTemplate) as Record<
          string,
          unknown
        > | null) ?? null,
    };
  }

  async getVersionFormTemplate(
    user: AuthUser,
    versionId: string,
  ): Promise<RuleSetFormTemplateResponse> {
    const version = await this.versionModel
      .findById(versionId)
      .select({ scoringRuleSetId: 1, status: 1, applicationFormTemplate: 1 })
      .lean()
      .exec();
    if (!version) {
      if (this.libraryReusable) {
        this.access.assertRuleSetViewer(user);
        const libraryForm = await this.libraryReusable.getFormTemplate(user, versionId);
        if (libraryForm) {
          return libraryForm;
        }
      }
      throw new NotFoundException('Không tìm thấy phiên bản.');
    }
    const ruleSet = await this.accessScope.requireVisibleRuleSet(user, version.scoringRuleSetId);
    const { canManage, canCollaborate } = await this.resolveCollaborationFlags(user, ruleSet);
    if (!canManage && !canCollaborate && version.status !== 'PUBLISHED') {
      throw new NotFoundException('Không tìm thấy phiên bản trong phạm vi của bạn.');
    }
    return {
      applicationFormTemplate:
        ((version.applicationFormTemplate ?? ruleSet.applicationFormTemplate) as Record<
          string,
          unknown
        > | null) ?? null,
    };
  }

  async listSystemTemplatesForManagement(user: AuthUser): Promise<SystemScoringTemplateResponse[]> {
    this.access.assertSystemAdministrator(user);
    const templates = await this.ruleSetModel
      .find({ deletedAt: null, isSystemTemplate: true })
      .sort({ templateKind: 1, name: 1 })
      .lean()
      .exec();
    if (!templates.length) {
      return [];
    }

    const versions = await this.versionModel
      .find({
        scoringRuleSetId: { $in: templates.map((template) => template._id) },
        status: { $ne: 'ARCHIVED' },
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
          isActive: template.isActive !== false,
          publicationScope: template.publicationScope ?? PublicationScope.SCHOOL_WIDE,
          managingDepartment: template.managingDepartment,
          majorName: template.majorName,
          majorCode: template.majorCode,
          createdAt: new Date(template.createdAt).toISOString(),
          updatedAt: new Date(template.updatedAt).toISOString(),
          archivedAt: template.deletedAt ? new Date(template.deletedAt).toISOString() : null,
          latestVersion: mapVersion(latestVersion, usageByVersion.get(latestVersion._id)),
          criterionCount: latestVersion.criteria?.length ?? 0,
          templateCode: template.templateCode,
          templateKind: template.templateKind,
        },
      ];
    });
  }
}
