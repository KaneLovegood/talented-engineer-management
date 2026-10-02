import { Body, Controller, Delete, Get, Param, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import { ADMIN_ROLE_CODES } from '../auth/admin-roles.constants';
import type { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RequirePermission } from '../auth/decorators/permissions.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import {
  LanguageNormalizationService,
  type NormalizationResult,
  type PreviewNormalizationResponse,
} from './services/language-normalization.service';

@ApiTags('Language Normalization')
@ApiBearerAuth('bearer-auth')
@Controller('language-normalization')
export class LanguageNormalizationController {
  constructor(private readonly normalizationService: LanguageNormalizationService) {}

  @Get('languages')
  @RequirePermission('ACHIEVEMENT_READ')
  listLanguages() {
    return this.normalizationService.listLanguages();
  }

  @Get('certificates')
  @RequirePermission('ACHIEVEMENT_READ')
  listCertificates(
    @Query('languageId') languageId?: string,
    @Query('languageCode') languageCode?: string,
  ) {
    return this.normalizationService.listCertificates(languageId, languageCode);
  }

  @Get('schemes')
  @RequirePermission('ACHIEVEMENT_READ')
  listSchemes(
    @Query('certificateId') certificateId?: string,
    @Query('certificateCode') certificateCode?: string,
  ) {
    return this.normalizationService.listSchemes(certificateId, certificateCode);
  }

  @Get('rules')
  @RequirePermission('ACHIEVEMENT_READ')
  listRules(
    @Query('schemeId') schemeId?: string,
    @Query('schemeCode') schemeCode?: string,
    @Query('targetFramework') targetFramework?: string,
  ) {
    return this.normalizationService.listRules(schemeId, schemeCode, targetFramework);
  }

  @Post('preview')
  @RequirePermission('ACHIEVEMENT_READ')
  preview(
    @Body()
    body: {
      schemeId?: string;
      schemeCode?: string;
      value: string | number;
      targetFramework?: string;
    },
  ): Promise<PreviewNormalizationResponse> {
    return this.normalizationService.preview(body);
  }

  @Post('normalize')
  @RequirePermission('ACHIEVEMENT_READ')
  normalize(
    @Body() body: { schemeCode: string; value: string | number; targetFramework?: string },
  ): Promise<NormalizationResult> {
    return this.normalizationService.normalize(body.schemeCode, body.value, body.targetFramework);
  }

  // --- MUTATIONS ---

  @Post('languages')
  @Roles(...ADMIN_ROLE_CODES)
  @RequirePermission('ACHIEVEMENT_CREATE')
  createLanguage(
    @CurrentUser() user: AuthUser,
    @Body() body: { code: string; name: string; description?: string },
  ) {
    return this.normalizationService.createLanguage(user, body);
  }

  @Put('languages/:id')
  @Roles(...ADMIN_ROLE_CODES)
  @RequirePermission('ACHIEVEMENT_UPDATE')
  updateLanguage(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() body: any) {
    return this.normalizationService.updateLanguage(user, id, body);
  }

  @Delete('languages/:id')
  @Roles(...ADMIN_ROLE_CODES)
  @RequirePermission('ACHIEVEMENT_DELETE')
  async deleteLanguage(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    await this.normalizationService.deleteLanguage(user, id);
    return { success: true };
  }

  @Post('certificates')
  @Roles(...ADMIN_ROLE_CODES)
  @RequirePermission('ACHIEVEMENT_CREATE')
  createCertificate(
    @CurrentUser() user: AuthUser,
    @Body()
    body: {
      languageId?: string;
      languageCode: string;
      code: string;
      name: string;
      issuer?: string;
      description?: string;
    },
  ) {
    return this.normalizationService.createCertificate(user, body);
  }

  @Put('certificates/:id')
  @Roles(...ADMIN_ROLE_CODES)
  @RequirePermission('ACHIEVEMENT_UPDATE')
  updateCertificate(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() body: any) {
    return this.normalizationService.updateCertificate(user, id, body);
  }

  @Delete('certificates/:id')
  @Roles(...ADMIN_ROLE_CODES)
  @RequirePermission('ACHIEVEMENT_DELETE')
  async deleteCertificate(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    await this.normalizationService.deleteCertificate(user, id);
    return { success: true };
  }

  @Post('schemes')
  @Roles(...ADMIN_ROLE_CODES)
  @RequirePermission('ACHIEVEMENT_CREATE')
  createScheme(@CurrentUser() user: AuthUser, @Body() body: any) {
    return this.normalizationService.createScheme(user, body);
  }

  @Put('schemes/:id')
  @Roles(...ADMIN_ROLE_CODES)
  @RequirePermission('ACHIEVEMENT_UPDATE')
  updateScheme(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() body: any) {
    return this.normalizationService.updateScheme(user, id, body);
  }

  @Delete('schemes/:id')
  @Roles(...ADMIN_ROLE_CODES)
  @RequirePermission('ACHIEVEMENT_DELETE')
  async deleteScheme(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    await this.normalizationService.deleteScheme(user, id);
    return { success: true };
  }

  @Post('rules')
  @Roles(...ADMIN_ROLE_CODES)
  @RequirePermission('ACHIEVEMENT_UPDATE')
  saveRuleSet(@CurrentUser() user: AuthUser, @Body() body: any) {
    return this.normalizationService.saveRuleSet(user, body);
  }
}
