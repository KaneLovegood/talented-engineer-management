import { Body, Controller, Get, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import type { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RequirePermission } from '../auth/decorators/permissions.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import {
  CheckCriterionCompatibilityDto,
  CreateCriterionDeclarationDto,
} from './dto/criterion-declaration.dto';
import { CriterionDeclarationService } from './services/criterion-declaration.service';

@ApiTags('Student Criterion Declarations')
@ApiBearerAuth('bearer-auth')
@Controller('student/admission-cycles/:cycleId/criteria')
@Roles('STUDENT')
export class CriterionDeclarationsController {
  constructor(private readonly declarations: CriterionDeclarationService) {}

  @Get(':criterionCode/declaration-form')
  @RequirePermission('ACHIEVEMENT_READ')
  form(
    @CurrentUser() user: AuthUser,
    @Param('cycleId', new ParseUUIDPipe({ version: '7' })) cycleId: string,
    @Param('criterionCode') code: string,
  ) {
    return this.declarations.form(user, cycleId, code);
  }

  @Post(':criterionCode/compatibility')
  @RequirePermission('ACHIEVEMENT_READ')
  check(
    @CurrentUser() user: AuthUser,
    @Param('cycleId', new ParseUUIDPipe({ version: '7' })) cycleId: string,
    @Param('criterionCode') code: string,
    @Body() dto: CheckCriterionCompatibilityDto,
  ) {
    return this.declarations.check(user, cycleId, code, dto);
  }

  @Post(':criterionCode/declarations')
  @RequirePermission('ACHIEVEMENT_CREATE')
  create(
    @CurrentUser() user: AuthUser,
    @Param('cycleId', new ParseUUIDPipe({ version: '7' })) cycleId: string,
    @Param('criterionCode') code: string,
    @Body() dto: CreateCriterionDeclarationDto,
  ) {
    return this.declarations.create(user, cycleId, code, dto);
  }
}
