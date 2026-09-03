import { Body, Controller, Delete, Get, Param, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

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
  @Roles(
    'STUDENT',
    'MAJOR_HEAD',
    'SYSTEM_ADMINISTRATOR',
    'FACULTY_ADMINISTRATOR',
    'KSTN_PROGRAM_COORDINATOR',
  )
  listLanguages() {
    return this.normalizationService.listLanguages();
  }

  @Get('certificates')
  @RequirePermission('ACHIEVEMENT_READ')
  @Roles(
    'STUDENT',
    'MAJOR_HEAD',
    'SYSTEM_ADMINISTRATOR',
    'FACULTY_ADMINISTRATOR',
    'KSTN_PROGRAM_COORDINATOR',
  )
  listCertificates(
    @Query('languageId') languageId?: string,
    @Query('languageCode') languageCode?: string,
  ) {
    return this.normalizationService.listCertificates(languageId, languageCode);
  }

  @Get('schemes')
  @RequirePermission('ACHIEVEMENT_READ')
  @Roles(
    'STUDENT',
    'MAJOR_HEAD',
    'SYSTEM_ADMINISTRATOR',
    'FACULTY_ADMINISTRATOR',
    'KSTN_PROGRAM_COORDINATOR',
  )
  listSchemes(
    @Query('certificateId') certificateId?: string,
    @Query('certificateCode') certificateCode?: string,
  ) {
    return this.normalizationService.listSchemes(certificateId, certificateCode);
  }

  @Get('rules')
  @RequirePermission('ACHIEVEMENT_READ')
  @Roles(
    'STUDENT',
    'MAJOR_HEAD',
    'SYSTEM_ADMINISTRATOR',
    'FACULTY_ADMINISTRATOR',
    'KSTN_PROGRAM_COORDINATOR',
  )
  listRules(
    @Query('schemeId') schemeId?: string,
    @Query('schemeCode') schemeCode?: string,
    @Query('targetFramework') targetFramework?: string,
  ) {
    return this.normalizationService.listRules(schemeId, schemeCode, targetFramework);
  }

  @Post('preview')
  @RequirePermission('ACHIEVEMENT_READ')
  @Roles(
    'STUDENT',
    'MAJOR_HEAD',
    'SYSTEM_ADMINISTRATOR',
    'FACULTY_ADMINISTRATOR',
    'KSTN_PROGRAM_COORDINATOR',
  )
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
  @Roles(
    'STUDENT',
    'MAJOR_HEAD',
    'SYSTEM_ADMINISTRATOR',
    'FACULTY_ADMINISTRATOR',
    'KSTN_PROGRAM_COORDINATOR',
  )
  normalize(
    @Body() body: { schemeCode: string; value: string | number; targetFramework?: string },
  ): Promise<NormalizationResult> {
    return this.normalizationService.normalize(body.schemeCode, body.value, body.targetFramework);
  }

  // --- MUTATIONS ---

  @Post('languages')
  @RequirePermission('ACHIEVEMENT_CREATE')
  @Roles('MAJOR_HEAD', 'SYSTEM_ADMINISTRATOR')
  createLanguage(
    @CurrentUser() user: AuthUser,
    @Body() body: { code: string; name: string; description?: string },
  ) {
    return this.normalizationService.createLanguage(user, body);
  }

  @Put('languages/:id')
  @RequirePermission('ACHIEVEMENT_UPDATE')
  @Roles('MAJOR_HEAD', 'SYSTEM_ADMINISTRATOR')
  updateLanguage(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() body: any) {
    return this.normalizationService.updateLanguage(user, id, body);
  }

  @Delete('languages/:id')
  @RequirePermission('ACHIEVEMENT_DELETE')
  @Roles('MAJOR_HEAD', 'SYSTEM_ADMINISTRATOR')
  async deleteLanguage(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    await this.normalizationService.deleteLanguage(user, id);
    return { success: true };
  }

  @Post('certificates')
  @RequirePermission('ACHIEVEMENT_CREATE')
  @Roles('MAJOR_HEAD', 'SYSTEM_ADMINISTRATOR')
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
  @RequirePermission('ACHIEVEMENT_UPDATE')
  @Roles('MAJOR_HEAD', 'SYSTEM_ADMINISTRATOR')
  updateCertificate(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() body: any) {
    return this.normalizationService.updateCertificate(user, id, body);
  }

  @Delete('certificates/:id')
  @RequirePermission('ACHIEVEMENT_DELETE')
  @Roles('MAJOR_HEAD', 'SYSTEM_ADMINISTRATOR')
  async deleteCertificate(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    await this.normalizationService.deleteCertificate(user, id);
    return { success: true };
  }

  @Post('schemes')
  @RequirePermission('ACHIEVEMENT_CREATE')
  @Roles('MAJOR_HEAD', 'SYSTEM_ADMINISTRATOR')
  createScheme(@CurrentUser() user: AuthUser, @Body() body: any) {
    return this.normalizationService.createScheme(user, body);
  }

  @Put('schemes/:id')
  @RequirePermission('ACHIEVEMENT_UPDATE')
  @Roles('MAJOR_HEAD', 'SYSTEM_ADMINISTRATOR')
  updateScheme(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() body: any) {
    return this.normalizationService.updateScheme(user, id, body);
  }

  @Delete('schemes/:id')
  @RequirePermission('ACHIEVEMENT_DELETE')
  @Roles('MAJOR_HEAD', 'SYSTEM_ADMINISTRATOR')
  async deleteScheme(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    await this.normalizationService.deleteScheme(user, id);
    return { success: true };
  }

  @Post('rules')
  @RequirePermission('ACHIEVEMENT_UPDATE')
  @Roles('MAJOR_HEAD', 'SYSTEM_ADMINISTRATOR')
  saveRuleSet(@CurrentUser() user: AuthUser, @Body() body: any) {
    return this.normalizationService.saveRuleSet(user, body);
  }
}
