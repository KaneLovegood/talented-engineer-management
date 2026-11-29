import { Injectable } from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { type ClientSession, type Connection, type Model } from 'mongoose';

import {
  type ApplicationDocument,
  ApplicationEntity,
} from '../achievements/schemas/application.schema';
import {
  type EvaluationCycleDocument,
  EvaluationCycleEntity,
} from '../achievements/schemas/program-cycle.schema';
import type { AuthUser } from '../auth/auth.types';
import { type AuthUserDocument, AuthUserEntity } from '../auth/schemas/auth-user.schema';
import { type AuditLogDocument, AuditLogEntity } from '../database/schemas/audit-log.schema';
import { type FacultyDocument, FacultyEntity } from '../programs/schemas/faculty.schema';
import { type ProgramDocument, ProgramEntity } from '../programs/schemas/program.schema';
import type { CopyCriteriaOptions } from './dto/copy-criteria.dto';
import { CreateRuleSetDto } from './dto/create-rule-set.dto';
import { CreateSystemTemplateDto } from './dto/create-system-template.dto';
import {
  CriterionDto,
  PatchCriterionDto,
  type UpdateCriterionDefinitionDto,
} from './dto/criterion.dto';
import { DelegateCoordinatorsDto } from './dto/delegate-coordinators.dto';
import { ListReusableCriteriaQueryDto } from './dto/list-reusable-criteria-query.dto';
import { ListReusableSourcesQueryDto } from './dto/list-reusable-sources-query.dto';
import { ListRuleSetsQueryDto } from './dto/list-rule-sets-query.dto';
import { UpdateRuleSetDto } from './dto/update-rule-set.dto';
import { type ScoringRuleSetDocument, ScoringRuleSetEntity } from './schemas/scoring-set.schema';
import {
  type ScoringRuleSetVersionDocument,
  ScoringRuleSetVersionEntity,
} from './schemas/scoring-set-version.schema';
import {
  type CriterionCatalogResponse,
  type CriterionDefinitionResponse,
  type EvaluationCriterionResponse,
  type ReusableCriteriaListResponse,
  type ReusableSourceListResponse,
  type ReusableSourceVersionsResponse,
  type RuleSetFormTemplateResponse,
  type RuleSetVersionResponse,
  type ScoringRuleSetListResponse,
  type ScoringRuleSetResponse,
  type SystemScoringTemplateResponse,
  type VersionUsageDetailsResponse,
} from './scoring.types';
import { ScoringValidatorService } from './scoring-validator.service';
import { ScoringAccess } from './services/scoring-access';
import { type RuleSetPermissionTarget, ScoringAccessScope } from './services/scoring-access-scope';
import { ScoringAudit } from './services/scoring-audit';
import { createScoringCollaborators } from './services/scoring-composition';
import { ScoringCoordinators } from './services/scoring-coordinators';
import { CriteriaWrite } from './services/scoring-criteria-write';
import { CriterionInput } from './services/scoring-criterion-input';
import { CriterionSnapshot } from './services/scoring-criterion-snapshot';
import type { UserOrganizationScope } from './services/scoring-publication-scope';
import { ScoringReusable } from './services/scoring-reusable';
import { ScoringReusableScope } from './services/scoring-reusable-scope';
import { RuleSetsLifecycle } from './services/scoring-rule-sets-lifecycle';
import { RuleSetsRead } from './services/scoring-rule-sets-read';
import { RuleSetsWrite } from './services/scoring-rule-sets-write';
import { ScoringTemplates } from './services/scoring-templates';
import { ScoringValidationRules } from './services/scoring-validation-rules';
import { VersionUsage } from './services/scoring-version-usage';
import { ScoringVersions } from './services/scoring-versions';

@Injectable()
export class ScoringService {
  private readonly scoringAccess: ScoringAccess;
  private readonly scoringAudit: ScoringAudit;
  private readonly versionUsage: VersionUsage;
  private readonly snapshot: CriterionSnapshot;
  private readonly accessScope: ScoringAccessScope;
  private readonly reusableScope: ScoringReusableScope;
  private readonly ruleSetsRead: RuleSetsRead;
  private readonly ruleSetsWrite: RuleSetsWrite;
  private readonly ruleSetsLifecycle: RuleSetsLifecycle;
  private readonly coordinators: ScoringCoordinators;
  private readonly versions: ScoringVersions;
  private readonly criterionInput: CriterionInput;
  private readonly criteriaWrite: CriteriaWrite;
  private readonly validationRules: ScoringValidationRules;
  private readonly templates: ScoringTemplates;
  private readonly reusable: ScoringReusable;

  constructor(
    @InjectConnection() private readonly connection: Connection,
    @InjectModel(ScoringRuleSetEntity.name)
    private readonly ruleSetModel: Model<ScoringRuleSetDocument>,
    @InjectModel(ScoringRuleSetVersionEntity.name)
    private readonly versionModel: Model<ScoringRuleSetVersionDocument>,
    @InjectModel(AuditLogEntity.name)
    private readonly auditModel: Model<AuditLogDocument>,
    @InjectModel(ProgramEntity.name)
    private readonly programModel: Model<ProgramDocument>,
    @InjectModel(FacultyEntity.name)
    private readonly facultyModel: Model<FacultyDocument>,
    @InjectModel(EvaluationCycleEntity.name)
    private readonly evaluationCycleModel: Model<EvaluationCycleDocument>,
    @InjectModel(ApplicationEntity.name)
    private readonly applicationModel: Model<ApplicationDocument>,
    @InjectModel(AuthUserEntity.name)
    private readonly authUserModel: Model<AuthUserDocument>,
    private readonly validator: ScoringValidatorService,
  ) {
    const c = createScoringCollaborators({
      applicationModel,
      auditModel,
      authUserModel,
      connection,
      evaluationCycleModel,
      facultyModel,
      programModel,
      // Late-bound để test/spec spy `requireOwnedRuleSet` trên facade vẫn chặn được.
      requireOwnedRuleSet: (user, id) => this.requireOwnedRuleSet(user, id),
      ruleSetModel,
      validator,
      versionModel,
    });
    this.scoringAccess = c.scoringAccess;
    this.scoringAudit = c.scoringAudit;
    this.versionUsage = c.versionUsage;
    this.snapshot = c.snapshot;
    this.accessScope = c.accessScope;
    this.reusableScope = c.reusableScope;
    this.ruleSetsRead = c.ruleSetsRead;
    this.ruleSetsWrite = c.ruleSetsWrite;
    this.ruleSetsLifecycle = c.ruleSetsLifecycle;
    this.coordinators = c.coordinators;
    this.validationRules = c.validationRules;
    this.versions = c.versions;
    this.criterionInput = c.criterionInput;
    this.criteriaWrite = c.criteriaWrite;
    this.templates = c.templates;
    this.reusable = c.reusable;
  }

  getCriterionCatalog(user: AuthUser): CriterionCatalogResponse[] {
    return this.reusable.getCriterionCatalog(user);
  }

  async listCriterionDefinitions(user: AuthUser): Promise<CriterionDefinitionResponse[]> {
    return this.reusable.listCriterionDefinitions(user);
  }

  async updateCriterionDefinition(
    user: AuthUser,
    id: string,
    dto: UpdateCriterionDefinitionDto,
  ): Promise<CriterionDefinitionResponse> {
    return this.reusable.updateCriterionDefinition(user, id, dto);
  }

  async listReusableSources(
    user: AuthUser,
    query: ListReusableSourcesQueryDto,
  ): Promise<ReusableSourceListResponse> {
    return this.reusable.listReusableSources(user, query);
  }

  async listReusableSourceVersions(
    user: AuthUser,
    sourceId: string,
    excludeVersionId?: string,
  ): Promise<ReusableSourceVersionsResponse> {
    return this.reusable.listReusableSourceVersions(user, sourceId, excludeVersionId);
  }

  async listReusableCriteria(
    user: AuthUser,
    versionId: string,
    query: ListReusableCriteriaQueryDto,
  ): Promise<ReusableCriteriaListResponse> {
    return this.reusable.listReusableCriteria(user, versionId, query);
  }

  async getReusableCriterion(
    user: AuthUser,
    criterionId: string,
  ): Promise<EvaluationCriterionResponse> {
    return this.reusable.getReusableCriterion(user, criterionId);
  }

  async listRuleSets(
    user: AuthUser,
    query?: ListRuleSetsQueryDto,
  ): Promise<ScoringRuleSetListResponse> {
    return this.ruleSetsRead.listRuleSets(user, query);
  }

  async listSystemTemplates(user: AuthUser): Promise<SystemScoringTemplateResponse[]> {
    return this.templates.listSystemTemplates(user);
  }

  async getRuleSet(user: AuthUser, ruleSetId: string): Promise<ScoringRuleSetResponse> {
    return this.ruleSetsRead.getRuleSet(user, ruleSetId);
  }

  async getRuleSetUsageDetails(
    user: AuthUser,
    ruleSetId: string,
  ): Promise<VersionUsageDetailsResponse> {
    return this.ruleSetsRead.getRuleSetUsageDetails(user, ruleSetId);
  }

  async listSystemTemplatesForManagement(user: AuthUser): Promise<SystemScoringTemplateResponse[]> {
    return this.ruleSetsRead.listSystemTemplatesForManagement(user);
  }

  async createSystemTemplate(
    user: AuthUser,
    dto: CreateSystemTemplateDto,
  ): Promise<SystemScoringTemplateResponse> {
    return this.templates.createSystemTemplate(user, dto);
  }

  async listSystemTemplateCriteria(
    user: AuthUser,
    templateId: string,
  ): Promise<EvaluationCriterionResponse[]> {
    return this.templates.listSystemTemplateCriteria(user, templateId);
  }

  async deactivateRuleSet(user: AuthUser, ruleSetId: string): Promise<ScoringRuleSetResponse> {
    return this.ruleSetsLifecycle.deactivateRuleSet(user, ruleSetId);
  }

  async activateRuleSet(user: AuthUser, ruleSetId: string): Promise<ScoringRuleSetResponse> {
    return this.ruleSetsLifecycle.activateRuleSet(user, ruleSetId);
  }

  async deleteRuleSet(user: AuthUser, ruleSetId: string): Promise<null> {
    return this.ruleSetsLifecycle.deleteRuleSet(user, ruleSetId);
  }

  async archiveRuleSet(user: AuthUser, ruleSetId: string): Promise<ScoringRuleSetResponse> {
    return this.ruleSetsLifecycle.archiveRuleSet(user, ruleSetId);
  }

  async createRuleSet(user: AuthUser, dto: CreateRuleSetDto): Promise<ScoringRuleSetResponse> {
    return this.ruleSetsWrite.createRuleSet(user, dto);
  }

  async updateRuleSet(
    user: AuthUser,
    ruleSetId: string,
    dto: UpdateRuleSetDto,
  ): Promise<ScoringRuleSetResponse> {
    return this.ruleSetsWrite.updateRuleSet(user, ruleSetId, dto);
  }

  async getRuleSetFormTemplate(
    user: AuthUser,
    ruleSetId: string,
    versionId?: string,
  ): Promise<RuleSetFormTemplateResponse> {
    return this.ruleSetsRead.getRuleSetFormTemplate(user, ruleSetId, versionId);
  }

  async updateRuleSetFormTemplate(
    user: AuthUser,
    ruleSetId: string,
    template: Record<string, unknown>,
  ): Promise<RuleSetFormTemplateResponse> {
    return this.ruleSetsWrite.updateRuleSetFormTemplate(user, ruleSetId, template);
  }

  async getVersionFormTemplate(
    user: AuthUser,
    versionId: string,
  ): Promise<RuleSetFormTemplateResponse> {
    return this.ruleSetsRead.getVersionFormTemplate(user, versionId);
  }

  async updateVersionFormTemplate(
    user: AuthUser,
    versionId: string,
    template: Record<string, unknown>,
  ): Promise<RuleSetFormTemplateResponse> {
    return this.ruleSetsWrite.updateVersionFormTemplate(user, versionId, template);
  }

  async listVersions(user: AuthUser, ruleSetId: string): Promise<RuleSetVersionResponse[]> {
    return this.versions.listVersions(user, ruleSetId);
  }

  async cloneVersion(
    user: AuthUser,
    ruleSetId: string,
    sourceVersionId?: string,
  ): Promise<RuleSetVersionResponse> {
    return this.versions.cloneVersion(user, ruleSetId, sourceVersionId);
  }

  async deactivateVersion(user: AuthUser, versionId: string): Promise<RuleSetVersionResponse> {
    return this.versions.deactivateVersion(user, versionId);
  }

  async activateVersion(user: AuthUser, versionId: string): Promise<RuleSetVersionResponse> {
    return this.versions.activateVersion(user, versionId);
  }

  async listCriteria(user: AuthUser, versionId: string): Promise<EvaluationCriterionResponse[]> {
    return this.versions.listCriteria(user, versionId);
  }

  async archiveVersion(user: AuthUser, versionId: string): Promise<RuleSetVersionResponse> {
    return this.versions.archiveVersion(user, versionId);
  }

  async deleteVersion(user: AuthUser, versionId: string): Promise<null> {
    return this.versions.deleteVersion(user, versionId);
  }

  async getVersionUsageDetails(
    user: AuthUser,
    versionId: string,
  ): Promise<VersionUsageDetailsResponse> {
    return this.versions.getVersionUsageDetails(user, versionId);
  }

  async createCriterion(
    user: AuthUser,
    versionId: string,
    dto: CriterionDto,
  ): Promise<EvaluationCriterionResponse> {
    return this.criteriaWrite.createCriterion(user, versionId, dto);
  }

  async copyCriteria(
    user: AuthUser,
    targetVersionId: string,
    criterionIds: string[],
    options: CopyCriteriaOptions = {},
  ): Promise<EvaluationCriterionResponse[]> {
    return this.criteriaWrite.copyCriteria(user, targetVersionId, criterionIds, options);
  }

  async updateCriterion(
    user: AuthUser,
    criterionId: string,
    dto: CriterionDto,
  ): Promise<EvaluationCriterionResponse> {
    return this.criteriaWrite.updateCriterion(user, criterionId, dto);
  }

  async patchCriterion(
    user: AuthUser,
    criterionId: string,
    dto: PatchCriterionDto,
  ): Promise<EvaluationCriterionResponse> {
    return this.criteriaWrite.patchCriterion(user, criterionId, dto);
  }

  async deleteCriterion(user: AuthUser, criterionId: string): Promise<null> {
    return this.criteriaWrite.deleteCriterion(user, criterionId);
  }

  async publishVersion(
    user: AuthUser,
    versionId: string,
    expectedUpdatedAt: string,
  ): Promise<RuleSetVersionResponse> {
    return this.versions.publishVersion(user, versionId, expectedUpdatedAt);
  }

  async delegateCoordinators(
    user: AuthUser,
    ruleSetId: string,
    dto: DelegateCoordinatorsDto,
  ): Promise<ScoringRuleSetResponse> {
    return this.coordinators.delegateCoordinators(user, ruleSetId, dto);
  }

  async getRuleSetCoordinators(
    user: AuthUser,
    ruleSetId: string,
  ): Promise<Array<{ email: string; id: string; majorCodes: string[]; name: string }>> {
    return this.coordinators.getRuleSetCoordinators(user, ruleSetId);
  }

  private async getProgramLinkedRuleSetIds(user: AuthUser): Promise<Set<string>> {
    return this.accessScope.getProgramLinkedRuleSetIds(user);
  }

  private canManageRuleSet(
    user: AuthUser,
    ruleSet: RuleSetPermissionTarget,
    userOrgScope?: UserOrganizationScope,
  ): boolean {
    return this.accessScope.canManageRuleSet(user, ruleSet, userOrgScope);
  }

  private async requireOwnedRuleSet(user: AuthUser, id: string): Promise<ScoringRuleSetDocument> {
    return this.accessScope.requireOwnedRuleSet(user, id);
  }

  async findActiveRuleSetsForCoordinators(coordinatorIds: string[]): Promise<
    Array<{
      _id: string;
      allowedCoordinatorIds?: Array<string | { code: string; role: 1 | 2 | 3 }>;
      name: string;
      entryCohortCode: string | null;
    }>
  > {
    return this.coordinators.findActiveRuleSetsForCoordinators(coordinatorIds);
  }

  async findRuleSetsForCoordinatorOptions(
    isAllScope: boolean,
    userFacultyCodes: string[],
    userMajorCodes: string[],
    userId: string,
  ): Promise<
    Array<{ _id: string; majorCode?: string; name: string; entryCohortCode?: string | null }>
  > {
    return this.coordinators.findRuleSetsForCoordinatorOptions(
      isAllScope,
      userFacultyCodes,
      userMajorCodes,
      userId,
    );
  }

  async syncCoordinatorRuleSets(
    coordinatorId: string,
    targetRuleSetIds: string[],
    user: AuthUser,
    isAllScope: boolean,
    session?: ClientSession,
  ): Promise<void> {
    return this.coordinators.syncCoordinatorRuleSets(
      coordinatorId,
      targetRuleSetIds,
      user,
      isAllScope,
      session,
    );
  }

  async removeCoordinatorFromAllRuleSets(
    coordinatorId: string,
    session?: ClientSession,
  ): Promise<void> {
    return this.coordinators.removeCoordinatorFromAllRuleSets(coordinatorId, session);
  }

  async verifyOwnedPublishedVersion(
    user: AuthUser,
    versionId: string,
  ): Promise<{ ruleSet: ScoringRuleSetDocument; version: ScoringRuleSetVersionDocument }> {
    const version = await this.accessScope.requireOwnedVersion(user, versionId);
    const ruleSet = await this.requireOwnedRuleSet(user, version.scoringRuleSetId);
    return { ruleSet, version };
  }

  async getVersionUsageSummary(versionId: string, session?: ClientSession) {
    return this.versionUsage.getVersionUsage(versionId, session);
  }
}
