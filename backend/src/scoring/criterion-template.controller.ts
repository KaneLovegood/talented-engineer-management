import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import type { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RequirePermission } from '../auth/decorators/permissions.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { CriterionTemplateService } from './criterion-template.service';
import { CriterionTemplateDto } from './dto/criterion-template.dto';
import type { CriterionTemplateResponse } from './scoring.types';

@ApiTags('Scoring Criterion Templates')
@ApiBearerAuth('bearer-auth')
@Controller('scoring/criterion-templates')
export class CriterionTemplateController {
  constructor(private readonly templates: CriterionTemplateService) {}

  @Get()
  @Roles('MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR', 'FACULTY_ADMINISTRATOR', 'SYSTEM_ADMINISTRATOR')
  @RequirePermission('CRITERIA_READ')
  list(@CurrentUser() user: AuthUser): Promise<CriterionTemplateResponse[]> {
    return this.templates.list(user);
  }

  @Get(':id')
  @Roles('MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR', 'FACULTY_ADMINISTRATOR', 'SYSTEM_ADMINISTRATOR')
  @RequirePermission('CRITERIA_READ')
  get(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<CriterionTemplateResponse> {
    return this.templates.get(user, id);
  }

  @Post()
  @Roles('MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR', 'SYSTEM_ADMINISTRATOR')
  @RequirePermission('CRITERIA_CREATE')
  create(
    @CurrentUser() user: AuthUser,
    @Body() dto: CriterionTemplateDto,
  ): Promise<CriterionTemplateResponse> {
    return this.templates.create(user, dto);
  }

  @Put(':id')
  @Roles('MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR', 'SYSTEM_ADMINISTRATOR')
  @RequirePermission('CRITERIA_UPDATE')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: CriterionTemplateDto,
  ): Promise<CriterionTemplateResponse> {
    return this.templates.update(user, id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles('MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR', 'SYSTEM_ADMINISTRATOR')
  @RequirePermission('CRITERIA_DELETE')
  remove(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<null> {
    return this.templates.remove(user, id);
  }
}
