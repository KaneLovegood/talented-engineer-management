import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import { type AuthUser, ROLE_CODES } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { CopyCriteriaDto } from './dto/copy-criteria.dto';
import { CreateRuleSetDto } from './dto/create-rule-set.dto';
import { CreateSystemTemplateDto } from './dto/create-system-template.dto';
import { CriterionDto, UpdateCriterionDefinitionDto } from './dto/criterion.dto';
import { DelegateCoordinatorsDto } from './dto/delegate-coordinators.dto';
import { ListReusableCriteriaQueryDto } from './dto/list-reusable-criteria-query.dto';
import { ListReusableSourceVersionsQueryDto } from './dto/list-reusable-source-versions-query.dto';
import { ListReusableSourcesQueryDto } from './dto/list-reusable-sources-query.dto';
import { ListRuleSetsQueryDto } from './dto/list-rule-sets-query.dto';
import { PublishVersionDto } from './dto/publish-version.dto';
import { UpdateRuleSetDto } from './dto/update-rule-set.dto';
import { ScoringService } from './scoring.service';
import type {
  CriterionCatalogResponse,
  CriterionDefinitionResponse,
  EvaluationCriterionResponse,
  ReusableCriteriaListResponse,
  ReusableSourceListResponse,
  ReusableSourceVersionsResponse,
  RuleSetVersionResponse,
  ScoringRuleSetListResponse,
  ScoringRuleSetResponse,
  SystemScoringTemplateResponse,
} from './scoring.types';

const UUID_V7_PIPE = new ParseUUIDPipe({ version: '7' });

@ApiTags('Scoring Rules & Criteria')
@ApiBearerAuth('bearer-auth')
@Controller('scoring')
export class ScoringController {
  constructor(private readonly scoringService: ScoringService) {}

  @Get('criterion-catalog')
  @Roles('MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR', 'FACULTY_ADMINISTRATOR', 'SYSTEM_ADMINISTRATOR')
  getCriterionCatalog(@CurrentUser() user: AuthUser): CriterionCatalogResponse[] {
    return this.scoringService.getCriterionCatalog(user);
  }

  @Get('definitions')
  @Roles('MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR')
  listCriterionDefinitions(@CurrentUser() user: AuthUser): Promise<CriterionDefinitionResponse[]> {
    return this.scoringService.listCriterionDefinitions(user);
  }

  @Put('definitions/:id')
  @Roles('MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR')
  updateCriterionDefinition(
    @CurrentUser() user: AuthUser,
    @Param('id', UUID_V7_PIPE) id: string,
    @Body() dto: UpdateCriterionDefinitionDto,
  ): Promise<CriterionDefinitionResponse> {
    return this.scoringService.updateCriterionDefinition(user, id, dto);
  }

  @Get('reuse/sources')
  @Roles('MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR', 'SYSTEM_ADMINISTRATOR')
  listReusableSources(
    @CurrentUser() user: AuthUser,
    @Query() query: ListReusableSourcesQueryDto,
  ): Promise<ReusableSourceListResponse> {
    return this.scoringService.listReusableSources(user, query);
  }

  @Get('reuse/sources/:sourceId/versions')
  @Roles('MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR', 'SYSTEM_ADMINISTRATOR')
  listReusableSourceVersions(
    @CurrentUser() user: AuthUser,
    @Param('sourceId', UUID_V7_PIPE) sourceId: string,
    @Query() query: ListReusableSourceVersionsQueryDto,
  ): Promise<ReusableSourceVersionsResponse> {
    return this.scoringService.listReusableSourceVersions(user, sourceId, query.excludeVersionId);
  }

  @Get('reuse/versions/:versionId/criteria')
  @Roles('MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR', 'SYSTEM_ADMINISTRATOR')
  listReusableCriteria(
    @CurrentUser() user: AuthUser,
    @Param('versionId', UUID_V7_PIPE) versionId: string,
    @Query() query: ListReusableCriteriaQueryDto,
  ): Promise<ReusableCriteriaListResponse> {
    return this.scoringService.listReusableCriteria(user, versionId, query);
  }

  @Get('reuse/criteria/:criterionId')
  @Roles('MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR', 'SYSTEM_ADMINISTRATOR')
  getReusableCriterion(
    @CurrentUser() user: AuthUser,
    @Param('criterionId', UUID_V7_PIPE) criterionId: string,
  ): Promise<EvaluationCriterionResponse> {
    return this.scoringService.getReusableCriterion(user, criterionId);
  }

  @Get('rule-sets')
  @Roles(...ROLE_CODES)
  listRuleSets(
    @CurrentUser() user: AuthUser,
    @Query() query: ListRuleSetsQueryDto,
  ): Promise<ScoringRuleSetListResponse> {
    return this.scoringService.listRuleSets(user, query);
  }

  @Get('rule-sets/:id')
  @Roles(...ROLE_CODES)
  getRuleSet(
    @CurrentUser() user: AuthUser,
    @Param('id', UUID_V7_PIPE) id: string,
  ): Promise<ScoringRuleSetResponse> {
    return this.scoringService.getRuleSet(user, id);
  }

  @Post('rule-sets')
  @Roles('MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR', 'SYSTEM_ADMINISTRATOR')
  createRuleSet(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateRuleSetDto,
  ): Promise<ScoringRuleSetResponse> {
    return this.scoringService.createRuleSet(user, dto);
  }

  @Put('rule-sets/:id')
  @Roles('MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR', 'SYSTEM_ADMINISTRATOR')
  updateRuleSet(
    @CurrentUser() user: AuthUser,
    @Param('id', UUID_V7_PIPE) id: string,
    @Body() dto: UpdateRuleSetDto,
  ): Promise<ScoringRuleSetResponse> {
    return this.scoringService.updateRuleSet(user, id, dto);
  }

  @Get('system-templates')
  @Roles(...ROLE_CODES)
  listSystemTemplates(@CurrentUser() user: AuthUser): Promise<SystemScoringTemplateResponse[]> {
    return this.scoringService.listSystemTemplates(user);
  }

  @Get('system-templates/manage')
  @Roles('SYSTEM_ADMINISTRATOR')
  listSystemTemplatesForManagement(
    @CurrentUser() user: AuthUser,
  ): Promise<SystemScoringTemplateResponse[]> {
    return this.scoringService.listSystemTemplatesForManagement(user);
  }

  @Post('system-templates')
  @Roles('SYSTEM_ADMINISTRATOR')
  createSystemTemplate(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateSystemTemplateDto,
  ): Promise<SystemScoringTemplateResponse> {
    return this.scoringService.createSystemTemplate(user, dto);
  }

  @Get('system-templates/:id/criteria')
  @Roles(...ROLE_CODES)
  listSystemTemplateCriteria(
    @CurrentUser() user: AuthUser,
    @Param('id', UUID_V7_PIPE) id: string,
  ): Promise<EvaluationCriterionResponse[]> {
    return this.scoringService.listSystemTemplateCriteria(user, id);
  }

  @Post('rule-sets/:id/deactivate')
  @Roles('MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR', 'SYSTEM_ADMINISTRATOR')
  deactivateRuleSet(
    @CurrentUser() user: AuthUser,
    @Param('id', UUID_V7_PIPE) id: string,
  ): Promise<ScoringRuleSetResponse> {
    return this.scoringService.deactivateRuleSet(user, id);
  }

  @Post('rule-sets/:id/activate')
  @Roles('MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR', 'SYSTEM_ADMINISTRATOR')
  activateRuleSet(
    @CurrentUser() user: AuthUser,
    @Param('id', UUID_V7_PIPE) id: string,
  ): Promise<ScoringRuleSetResponse> {
    return this.scoringService.activateRuleSet(user, id);
  }

  @Post('rule-sets/:id/archive')
  @Roles('MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR', 'SYSTEM_ADMINISTRATOR')
  archiveRuleSet(
    @CurrentUser() user: AuthUser,
    @Param('id', UUID_V7_PIPE) id: string,
  ): Promise<ScoringRuleSetResponse> {
    return this.scoringService.archiveRuleSet(user, id);
  }

  @Delete('rule-sets/:id')
  @Roles('MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR', 'SYSTEM_ADMINISTRATOR')
  @HttpCode(HttpStatus.NO_CONTENT)
  deleteRuleSet(
    @CurrentUser() user: AuthUser,
    @Param('id', UUID_V7_PIPE) id: string,
  ): Promise<null> {
    return this.scoringService.deleteRuleSet(user, id);
  }

  @Get('rule-sets/:id/versions')
  @Roles(...ROLE_CODES)
  listVersions(
    @CurrentUser() user: AuthUser,
    @Param('id', UUID_V7_PIPE) id: string,
  ): Promise<RuleSetVersionResponse[]> {
    return this.scoringService.listVersions(user, id);
  }

  @Post('rule-sets/:id/versions')
  @Roles('MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR', 'SYSTEM_ADMINISTRATOR')
  cloneVersion(
    @CurrentUser() user: AuthUser,
    @Param('id', UUID_V7_PIPE) id: string,
  ): Promise<RuleSetVersionResponse> {
    return this.scoringService.cloneVersion(user, id);
  }

  @Get('versions/:versionId/criteria')
  @Roles(...ROLE_CODES)
  listCriteria(
    @CurrentUser() user: AuthUser,
    @Param('versionId', UUID_V7_PIPE) versionId: string,
  ): Promise<EvaluationCriterionResponse[]> {
    return this.scoringService.listCriteria(user, versionId);
  }

  @Post('versions/:versionId/archive')
  @Roles('MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR')
  archiveVersion(
    @CurrentUser() user: AuthUser,
    @Param('versionId', UUID_V7_PIPE) versionId: string,
  ): Promise<RuleSetVersionResponse> {
    return this.scoringService.archiveVersion(user, versionId);
  }

  @Delete('versions/:versionId')
  @Roles('MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR')
  deleteVersion(
    @CurrentUser() user: AuthUser,
    @Param('versionId', UUID_V7_PIPE) versionId: string,
  ): Promise<null> {
    return this.scoringService.deleteVersion(user, versionId);
  }

  @Post('versions/:versionId/criteria')
  @Roles('MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR', 'SYSTEM_ADMINISTRATOR')
  createCriterion(
    @CurrentUser() user: AuthUser,
    @Param('versionId', UUID_V7_PIPE) versionId: string,
    @Body() dto: CriterionDto,
  ): Promise<EvaluationCriterionResponse> {
    return this.scoringService.createCriterion(user, versionId, dto);
  }

  @Post('versions/:versionId/criteria/copy')
  @Roles('MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR', 'SYSTEM_ADMINISTRATOR')
  copyCriteria(
    @CurrentUser() user: AuthUser,
    @Param('versionId', UUID_V7_PIPE) versionId: string,
    @Body() dto: CopyCriteriaDto,
  ): Promise<EvaluationCriterionResponse[]> {
    return this.scoringService.copyCriteria(user, versionId, dto.criterionIds);
  }

  @Put('criteria/:criterionId')
  @Roles('MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR', 'SYSTEM_ADMINISTRATOR')
  updateCriterion(
    @CurrentUser() user: AuthUser,
    @Param('criterionId', UUID_V7_PIPE) criterionId: string,
    @Body() dto: CriterionDto,
  ): Promise<EvaluationCriterionResponse> {
    return this.scoringService.updateCriterion(user, criterionId, dto);
  }

  @Delete('criteria/:criterionId')
  @Roles('MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR', 'SYSTEM_ADMINISTRATOR')
  deleteCriterion(
    @CurrentUser() user: AuthUser,
    @Param('criterionId', UUID_V7_PIPE) criterionId: string,
  ): Promise<null> {
    return this.scoringService.deleteCriterion(user, criterionId);
  }

  @Post('versions/:versionId/publish')
  @Roles('MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR', 'SYSTEM_ADMINISTRATOR')
  publishVersion(
    @CurrentUser() user: AuthUser,
    @Param('versionId', UUID_V7_PIPE) versionId: string,
    @Body() dto: PublishVersionDto,
  ): Promise<RuleSetVersionResponse> {
    return this.scoringService.publishVersion(user, versionId, dto.expectedUpdatedAt);
  }

  @Put('rule-sets/:id/coordinators')
  @Roles('MAJOR_HEAD', 'SYSTEM_ADMINISTRATOR')
  delegateCoordinators(
    @CurrentUser() user: AuthUser,
    @Param('id', UUID_V7_PIPE) id: string,
    @Body() dto: DelegateCoordinatorsDto,
  ): Promise<ScoringRuleSetResponse> {
    return this.scoringService.delegateCoordinators(user, id, dto);
  }

  @Get('rule-sets/:id/coordinators')
  @Roles('MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR', 'SYSTEM_ADMINISTRATOR')
  getRuleSetCoordinators(
    @CurrentUser() user: AuthUser,
    @Param('id', UUID_V7_PIPE) id: string,
  ): Promise<Array<{ email: string; id: string; majorCodes: string[]; name: string }>> {
    return this.scoringService.getRuleSetCoordinators(user, id);
  }
}
