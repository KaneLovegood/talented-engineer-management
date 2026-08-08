import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';

import type { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { CriterionDto } from './dto/criterion.dto';
import { CopyCriteriaDto } from './dto/copy-criteria.dto';
import { CreateRuleSetDto } from './dto/create-rule-set.dto';
import { PublishVersionDto } from './dto/publish-version.dto';
import { ScoringService } from './scoring.service';
import type {
  EvaluationCriterionResponse,
  CriterionCatalogResponse,
  RuleSetVersionResponse,
  ScoringRuleSetResponse,
  SystemScoringTemplateResponse,
} from './scoring.types';

const UUID_V7_PIPE = new ParseUUIDPipe({ version: '7' });

@Controller('scoring')
export class ScoringController {
  constructor(private readonly scoringService: ScoringService) {}

  @Get('criterion-catalog')
  getCriterionCatalog(
    @CurrentUser() user: AuthUser,
  ): CriterionCatalogResponse[] {
    return this.scoringService.getCriterionCatalog(user);
  }

  @Get('rule-sets')
  listRuleSets(@CurrentUser() user: AuthUser): Promise<ScoringRuleSetResponse[]> {
    return this.scoringService.listRuleSets(user);
  }

  @Post('rule-sets')
  createRuleSet(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateRuleSetDto,
  ): Promise<ScoringRuleSetResponse> {
    return this.scoringService.createRuleSet(user, dto);
  }

  @Get('system-templates')
  listSystemTemplates(
    @CurrentUser() user: AuthUser,
  ): Promise<SystemScoringTemplateResponse[]> {
    return this.scoringService.listSystemTemplates(user);
  }

  @Get('system-templates/:id/criteria')
  listSystemTemplateCriteria(
    @CurrentUser() user: AuthUser,
    @Param('id', UUID_V7_PIPE) id: string,
  ): Promise<EvaluationCriterionResponse[]> {
    return this.scoringService.listSystemTemplateCriteria(user, id);
  }

  @Post('rule-sets/:id/deactivate')
  deactivateRuleSet(
    @CurrentUser() user: AuthUser,
    @Param('id', UUID_V7_PIPE) id: string,
  ): Promise<ScoringRuleSetResponse> {
    return this.scoringService.deactivateRuleSet(user, id);
  }

  @Post('rule-sets/:id/activate')
  activateRuleSet(
    @CurrentUser() user: AuthUser,
    @Param('id', UUID_V7_PIPE) id: string,
  ): Promise<ScoringRuleSetResponse> {
    return this.scoringService.activateRuleSet(user, id);
  }

  @Delete('rule-sets/:id')
  deleteRuleSet(
    @CurrentUser() user: AuthUser,
    @Param('id', UUID_V7_PIPE) id: string,
  ): Promise<null> {
    return this.scoringService.deleteRuleSet(user, id);
  }

  @Get('rule-sets/:id/versions')
  listVersions(
    @CurrentUser() user: AuthUser,
    @Param('id', UUID_V7_PIPE) id: string,
  ): Promise<RuleSetVersionResponse[]> {
    return this.scoringService.listVersions(user, id);
  }

  @Post('rule-sets/:id/versions')
  cloneVersion(
    @CurrentUser() user: AuthUser,
    @Param('id', UUID_V7_PIPE) id: string,
  ): Promise<RuleSetVersionResponse> {
    return this.scoringService.cloneVersion(user, id);
  }

  @Get('versions/:versionId/criteria')
  listCriteria(
    @CurrentUser() user: AuthUser,
    @Param('versionId', UUID_V7_PIPE) versionId: string,
  ): Promise<EvaluationCriterionResponse[]> {
    return this.scoringService.listCriteria(user, versionId);
  }

  @Post('versions/:versionId/criteria')
  createCriterion(
    @CurrentUser() user: AuthUser,
    @Param('versionId', UUID_V7_PIPE) versionId: string,
    @Body() dto: CriterionDto,
  ): Promise<EvaluationCriterionResponse> {
    return this.scoringService.createCriterion(user, versionId, dto);
  }

  @Post('versions/:versionId/criteria/copy')
  copyCriteria(
    @CurrentUser() user: AuthUser,
    @Param('versionId', UUID_V7_PIPE) versionId: string,
    @Body() dto: CopyCriteriaDto,
  ): Promise<EvaluationCriterionResponse[]> {
    return this.scoringService.copyCriteria(user, versionId, dto.criterionIds);
  }

  @Put('criteria/:criterionId')
  updateCriterion(
    @CurrentUser() user: AuthUser,
    @Param('criterionId', UUID_V7_PIPE) criterionId: string,
    @Body() dto: CriterionDto,
  ): Promise<EvaluationCriterionResponse> {
    return this.scoringService.updateCriterion(user, criterionId, dto);
  }

  @Delete('criteria/:criterionId')
  deleteCriterion(
    @CurrentUser() user: AuthUser,
    @Param('criterionId', UUID_V7_PIPE) criterionId: string,
  ): Promise<null> {
    return this.scoringService.deleteCriterion(user, criterionId);
  }

  @Post('versions/:versionId/publish')
  publishVersion(
    @CurrentUser() user: AuthUser,
    @Param('versionId', UUID_V7_PIPE) versionId: string,
    @Body() dto: PublishVersionDto,
  ): Promise<RuleSetVersionResponse> {
    return this.scoringService.publishVersion(user, versionId, dto.expectedUpdatedAt);
  }
}
