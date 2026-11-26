import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import { ADMIN_ROLE_CODES } from '../auth/admin-roles.constants';
import { type AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RequirePermission } from '../auth/decorators/permissions.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { CloneVersionDto } from './dto/clone-version.dto';
import { CopyCriteriaDto } from './dto/copy-criteria.dto';
import { CreateRuleSetDto } from './dto/create-rule-set.dto';
import { CreateSystemTemplateDto } from './dto/create-system-template.dto';
import { CriterionDto, PatchCriterionDto } from './dto/criterion.dto';
import { DelegateCoordinatorsDto } from './dto/delegate-coordinators.dto';
import { ListReusableCriteriaQueryDto } from './dto/list-reusable-criteria-query.dto';
import { ListReusableSourceVersionsQueryDto } from './dto/list-reusable-source-versions-query.dto';
import { ListReusableSourcesQueryDto } from './dto/list-reusable-sources-query.dto';
import { ListRuleSetsQueryDto } from './dto/list-rule-sets-query.dto';
import { PublishVersionDto } from './dto/publish-version.dto';
import {
  CreateRuleSetAccessRequestDto,
  ReviewRuleSetAccessRequestDto,
} from './dto/rule-set-access-request.dto';
import { UpdateRuleSetSharingDto } from './dto/sharing-rule-set.dto';
import { UpdateRuleSetDto } from './dto/update-rule-set.dto';
import { UpdateRuleSetFormTemplateDto } from './dto/update-rule-set-form-template.dto';
import { ScoringService } from './scoring.service';
import type {
  CriterionCatalogResponse,
  EvaluationCriterionResponse,
  ReusableCriteriaListResponse,
  ReusableSourceListResponse,
  ReusableSourceVersionsResponse,
  RuleSetFormTemplateResponse,
  RuleSetVersionResponse,
  ScoringRuleSetListResponse,
  ScoringRuleSetResponse,
  SystemScoringTemplateResponse,
  VersionUsageDetailsResponse,
} from './scoring.types';
import { parseLibraryCriterionId } from './services/scoring-library-reusable';
import { ScoringSharingService } from './services/scoring-sharing.service';

const UUID_V7_PIPE = new ParseUUIDPipe({ version: '7' });
const UUID_V7_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

@ApiTags('Scoring Rules & Criteria')
@ApiBearerAuth('bearer-auth')
@Controller('scoring')
@Roles(...ADMIN_ROLE_CODES)
export class ScoringController {
  constructor(
    private readonly scoringService: ScoringService,
    private readonly scoringSharingService: ScoringSharingService,
  ) {}

  @Get('criterion-catalog')
  @RequirePermission('CRITERIA_READ')
  getCriterionCatalog(@CurrentUser() user: AuthUser): CriterionCatalogResponse[] {
    return this.scoringService.getCriterionCatalog(user);
  }

  @Get('reuse/sources')
  @RequirePermission('CRITERIA_READ')
  listReusableSources(
    @CurrentUser() user: AuthUser,
    @Query() query: ListReusableSourcesQueryDto,
  ): Promise<ReusableSourceListResponse> {
    return this.scoringService.listReusableSources(user, query);
  }

  @Get('reuse/sources/:sourceId/versions')
  @RequirePermission('CRITERIA_READ')
  listReusableSourceVersions(
    @CurrentUser() user: AuthUser,
    @Param('sourceId', UUID_V7_PIPE) sourceId: string,
    @Query() query: ListReusableSourceVersionsQueryDto,
  ): Promise<ReusableSourceVersionsResponse> {
    return this.scoringService.listReusableSourceVersions(user, sourceId, query.excludeVersionId);
  }

  @Get('reuse/versions/:versionId/criteria')
  @RequirePermission('CRITERIA_READ')
  listReusableCriteria(
    @CurrentUser() user: AuthUser,
    @Param('versionId', UUID_V7_PIPE) versionId: string,
    @Query() query: ListReusableCriteriaQueryDto,
  ): Promise<ReusableCriteriaListResponse> {
    return this.scoringService.listReusableCriteria(user, versionId, query);
  }

  @Get('reuse/criteria/:criterionId')
  @RequirePermission('CRITERIA_READ')
  getReusableCriterion(
    @CurrentUser() user: AuthUser,
    @Param('criterionId') criterionId: string,
  ): Promise<EvaluationCriterionResponse> {
    if (!UUID_V7_REGEX.test(criterionId) && !parseLibraryCriterionId(criterionId)) {
      throw new BadRequestException('Mã tiêu chí nguồn không hợp lệ.');
    }
    return this.scoringService.getReusableCriterion(user, criterionId);
  }

  @Get('rule-sets')
  @RequirePermission('CRITERIA_READ')
  listRuleSets(
    @CurrentUser() user: AuthUser,
    @Query() query: ListRuleSetsQueryDto,
  ): Promise<ScoringRuleSetListResponse> {
    return this.scoringService.listRuleSets(user, query);
  }

  @Get('rule-sets/:id')
  @RequirePermission('CRITERIA_READ')
  getRuleSet(
    @CurrentUser() user: AuthUser,
    @Param('id', UUID_V7_PIPE) id: string,
  ): Promise<ScoringRuleSetResponse> {
    return this.scoringService.getRuleSet(user, id);
  }

  @Get('rule-sets/:id/usage')
  @RequirePermission('CRITERIA_READ')
  getRuleSetUsageDetails(
    @CurrentUser() user: AuthUser,
    @Param('id', UUID_V7_PIPE) id: string,
  ): Promise<VersionUsageDetailsResponse> {
    return this.scoringService.getRuleSetUsageDetails(user, id);
  }

  @Post('rule-sets')
  @RequirePermission('CRITERIA_CREATE')
  createRuleSet(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateRuleSetDto,
  ): Promise<ScoringRuleSetResponse> {
    return this.scoringService.createRuleSet(user, dto);
  }

  @Put('rule-sets/:id')
  @RequirePermission('CRITERIA_UPDATE')
  updateRuleSet(
    @CurrentUser() user: AuthUser,
    @Param('id', UUID_V7_PIPE) id: string,
    @Body() dto: UpdateRuleSetDto,
  ): Promise<ScoringRuleSetResponse> {
    return this.scoringService.updateRuleSet(user, id, dto);
  }

  @Get('rule-sets/:id/form-template')
  @RequirePermission('CRITERIA_READ')
  getRuleSetFormTemplate(
    @CurrentUser() user: AuthUser,
    @Param('id', UUID_V7_PIPE) id: string,
    @Query('versionId') versionId?: string,
  ): Promise<RuleSetFormTemplateResponse> {
    return this.scoringService.getRuleSetFormTemplate(user, id, versionId);
  }

  @Put('rule-sets/:id/form-template')
  @RequirePermission('CRITERIA_UPDATE')
  updateRuleSetFormTemplate(
    @CurrentUser() user: AuthUser,
    @Param('id', UUID_V7_PIPE) id: string,
    @Body() dto: UpdateRuleSetFormTemplateDto,
  ): Promise<RuleSetFormTemplateResponse> {
    return this.scoringService.updateRuleSetFormTemplate(user, id, dto.applicationFormTemplate);
  }

  @Get('versions/:versionId/form-template')
  @RequirePermission('CRITERIA_READ')
  getVersionFormTemplate(
    @CurrentUser() user: AuthUser,
    @Param('versionId', UUID_V7_PIPE) versionId: string,
  ): Promise<RuleSetFormTemplateResponse> {
    return this.scoringService.getVersionFormTemplate(user, versionId);
  }

  @Put('versions/:versionId/form-template')
  @RequirePermission('CRITERIA_UPDATE')
  updateVersionFormTemplate(
    @CurrentUser() user: AuthUser,
    @Param('versionId', UUID_V7_PIPE) versionId: string,
    @Body() dto: UpdateRuleSetFormTemplateDto,
  ): Promise<RuleSetFormTemplateResponse> {
    return this.scoringService.updateVersionFormTemplate(
      user,
      versionId,
      dto.applicationFormTemplate,
    );
  }

  @Get('system-templates')
  @RequirePermission('CRITERIA_READ')
  listSystemTemplates(@CurrentUser() user: AuthUser): Promise<SystemScoringTemplateResponse[]> {
    return this.scoringService.listSystemTemplates(user);
  }

  @Get('system-templates/manage')
  @RequirePermission('CRITERIA_READ')
  listSystemTemplatesForManagement(
    @CurrentUser() user: AuthUser,
  ): Promise<SystemScoringTemplateResponse[]> {
    return this.scoringService.listSystemTemplatesForManagement(user);
  }

  @Post('system-templates')
  @RequirePermission('CRITERIA_CREATE')
  createSystemTemplate(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateSystemTemplateDto,
  ): Promise<SystemScoringTemplateResponse> {
    return this.scoringService.createSystemTemplate(user, dto);
  }

  @Get('system-templates/:id/criteria')
  @RequirePermission('CRITERIA_READ')
  listSystemTemplateCriteria(
    @CurrentUser() user: AuthUser,
    @Param('id', UUID_V7_PIPE) id: string,
  ): Promise<EvaluationCriterionResponse[]> {
    return this.scoringService.listSystemTemplateCriteria(user, id);
  }

  @Post('rule-sets/:id/deactivate')
  @RequirePermission('CRITERIA_UPDATE')
  deactivateRuleSet(
    @CurrentUser() user: AuthUser,
    @Param('id', UUID_V7_PIPE) id: string,
  ): Promise<ScoringRuleSetResponse> {
    return this.scoringService.deactivateRuleSet(user, id);
  }

  @Post('rule-sets/:id/activate')
  @RequirePermission('CRITERIA_UPDATE')
  activateRuleSet(
    @CurrentUser() user: AuthUser,
    @Param('id', UUID_V7_PIPE) id: string,
  ): Promise<ScoringRuleSetResponse> {
    return this.scoringService.activateRuleSet(user, id);
  }

  @Post('rule-sets/:id/archive')
  @RequirePermission('CRITERIA_UPDATE')
  archiveRuleSet(
    @CurrentUser() user: AuthUser,
    @Param('id', UUID_V7_PIPE) id: string,
  ): Promise<ScoringRuleSetResponse> {
    return this.scoringService.archiveRuleSet(user, id);
  }

  @Delete('rule-sets/:id')
  @RequirePermission('CRITERIA_DELETE')
  @HttpCode(HttpStatus.NO_CONTENT)
  deleteRuleSet(
    @CurrentUser() user: AuthUser,
    @Param('id', UUID_V7_PIPE) id: string,
  ): Promise<null> {
    return this.scoringService.deleteRuleSet(user, id);
  }

  @Get('rule-sets/:id/versions')
  @RequirePermission('CRITERIA_READ')
  listVersions(
    @CurrentUser() user: AuthUser,
    @Param('id', UUID_V7_PIPE) id: string,
  ): Promise<RuleSetVersionResponse[]> {
    return this.scoringService.listVersions(user, id);
  }

  @Post('rule-sets/:id/versions')
  @RequirePermission('CRITERIA_CREATE')
  cloneVersion(
    @CurrentUser() user: AuthUser,
    @Param('id', UUID_V7_PIPE) id: string,
    @Body() dto: CloneVersionDto,
  ): Promise<RuleSetVersionResponse> {
    return this.scoringService.cloneVersion(user, id, dto.sourceVersionId);
  }

  @Post('versions/:versionId/deactivate')
  @RequirePermission('CRITERIA_UPDATE')
  deactivateVersion(
    @CurrentUser() user: AuthUser,
    @Param('versionId', UUID_V7_PIPE) versionId: string,
  ): Promise<RuleSetVersionResponse> {
    return this.scoringService.deactivateVersion(user, versionId);
  }

  @Post('versions/:versionId/activate')
  @RequirePermission('CRITERIA_UPDATE')
  activateVersion(
    @CurrentUser() user: AuthUser,
    @Param('versionId', UUID_V7_PIPE) versionId: string,
  ): Promise<RuleSetVersionResponse> {
    return this.scoringService.activateVersion(user, versionId);
  }

  @Get('versions/:versionId/criteria')
  @RequirePermission('CRITERIA_READ')
  listCriteria(
    @CurrentUser() user: AuthUser,
    @Param('versionId', UUID_V7_PIPE) versionId: string,
  ): Promise<EvaluationCriterionResponse[]> {
    return this.scoringService.listCriteria(user, versionId);
  }

  @Post('versions/:versionId/archive')
  @RequirePermission('CRITERIA_UPDATE')
  archiveVersion(
    @CurrentUser() user: AuthUser,
    @Param('versionId', UUID_V7_PIPE) versionId: string,
  ): Promise<RuleSetVersionResponse> {
    return this.scoringService.archiveVersion(user, versionId);
  }

  @Get('versions/:versionId/usage')
  @RequirePermission('CRITERIA_READ')
  getVersionUsageDetails(
    @CurrentUser() user: AuthUser,
    @Param('versionId', UUID_V7_PIPE) versionId: string,
  ): Promise<VersionUsageDetailsResponse> {
    return this.scoringService.getVersionUsageDetails(user, versionId);
  }

  @Delete('versions/:versionId')
  @RequirePermission('CRITERIA_DELETE')
  deleteVersion(
    @CurrentUser() user: AuthUser,
    @Param('versionId', UUID_V7_PIPE) versionId: string,
  ): Promise<null> {
    return this.scoringService.deleteVersion(user, versionId);
  }

  @Post('versions/:versionId/criteria')
  @RequirePermission('CRITERIA_CREATE')
  createCriterion(
    @CurrentUser() user: AuthUser,
    @Param('versionId', UUID_V7_PIPE) versionId: string,
    @Body() dto: CriterionDto,
  ): Promise<EvaluationCriterionResponse> {
    return this.scoringService.createCriterion(user, versionId, dto);
  }

  @Post('versions/:versionId/criteria/copy')
  @RequirePermission('CRITERIA_CREATE')
  copyCriteria(
    @CurrentUser() user: AuthUser,
    @Param('versionId', UUID_V7_PIPE) versionId: string,
    @Body() dto: CopyCriteriaDto,
  ): Promise<EvaluationCriterionResponse[]> {
    return this.scoringService.copyCriteria(user, versionId, dto.criterionIds, dto);
  }

  @Put('criteria/:criterionId')
  @RequirePermission('CRITERIA_UPDATE')
  updateCriterion(
    @CurrentUser() user: AuthUser,
    @Param('criterionId', UUID_V7_PIPE) criterionId: string,
    @Body() dto: CriterionDto,
  ): Promise<EvaluationCriterionResponse> {
    return this.scoringService.updateCriterion(user, criterionId, dto);
  }

  @Patch('criteria/:criterionId')
  @RequirePermission('CRITERIA_UPDATE')
  patchCriterion(
    @CurrentUser() user: AuthUser,
    @Param('criterionId', UUID_V7_PIPE) criterionId: string,
    @Body() dto: PatchCriterionDto,
  ): Promise<EvaluationCriterionResponse> {
    return this.scoringService.patchCriterion(user, criterionId, dto);
  }

  @Delete('criteria/:criterionId')
  @RequirePermission('CRITERIA_DELETE')
  deleteCriterion(
    @CurrentUser() user: AuthUser,
    @Param('criterionId', UUID_V7_PIPE) criterionId: string,
  ): Promise<null> {
    return this.scoringService.deleteCriterion(user, criterionId);
  }

  @Post('versions/:versionId/publish')
  @RequirePermission('CRITERIA_UPDATE')
  publishVersion(
    @CurrentUser() user: AuthUser,
    @Param('versionId', UUID_V7_PIPE) versionId: string,
    @Body() dto: PublishVersionDto,
  ): Promise<RuleSetVersionResponse> {
    return this.scoringService.publishVersion(user, versionId, dto.expectedUpdatedAt);
  }

  @Put('rule-sets/:id/coordinators')
  @RequirePermission('CRITERIA_UPDATE')
  delegateCoordinators(
    @CurrentUser() user: AuthUser,
    @Param('id', UUID_V7_PIPE) id: string,
    @Body() dto: DelegateCoordinatorsDto,
  ): Promise<ScoringRuleSetResponse> {
    return this.scoringService.delegateCoordinators(user, id, dto);
  }

  @Get('rule-sets/:id/coordinators')
  @RequirePermission('CRITERIA_READ')
  getRuleSetCoordinators(
    @CurrentUser() user: AuthUser,
    @Param('id', UUID_V7_PIPE) id: string,
  ): Promise<Array<{ email: string; id: string; majorCodes: string[]; name: string }>> {
    return this.scoringService.getRuleSetCoordinators(user, id);
  }

  @Get('rule-sets/:id/sharing')
  @RequirePermission('CRITERIA_READ')
  getSharing(@CurrentUser() user: AuthUser, @Param('id', UUID_V7_PIPE) id: string) {
    return this.scoringSharingService.getSharing(id, user);
  }

  @Put('rule-sets/:id/sharing')
  @RequirePermission('CRITERIA_UPDATE')
  updateSharing(
    @CurrentUser() user: AuthUser,
    @Param('id', UUID_V7_PIPE) id: string,
    @Body() dto: UpdateRuleSetSharingDto,
  ) {
    return this.scoringSharingService.updateSharing(id, dto, user);
  }

  @Post('rule-sets/:id/access-requests')
  createAccessRequest(
    @CurrentUser() user: AuthUser,
    @Param('id', UUID_V7_PIPE) id: string,
    @Body() dto: CreateRuleSetAccessRequestDto,
  ) {
    return this.scoringSharingService.createAccessRequest(id, dto, user);
  }

  @Get('rule-sets/:id/access-requests')
  @RequirePermission('CRITERIA_READ')
  listAccessRequests(@CurrentUser() user: AuthUser, @Param('id', UUID_V7_PIPE) id: string) {
    return this.scoringSharingService.listAccessRequests(id, user);
  }

  @Put('rule-sets/:id/access-requests/:requestId/review')
  @RequirePermission('CRITERIA_UPDATE')
  reviewAccessRequest(
    @CurrentUser() user: AuthUser,
    @Param('id', UUID_V7_PIPE) id: string,
    @Param('requestId') requestId: string,
    @Body() dto: ReviewRuleSetAccessRequestDto,
  ) {
    return this.scoringSharingService.reviewAccessRequest(id, requestId, dto, user);
  }
}
