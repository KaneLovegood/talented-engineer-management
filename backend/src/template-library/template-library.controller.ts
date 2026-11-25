import {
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
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import { ADMIN_ROLE_CODES } from '../auth/admin-roles.constants';
import type { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RequirePermission } from '../auth/decorators/permissions.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import {
  CopyTemplateLibraryDto,
  CreateTemplateLibraryDto,
  UpdateTemplateLibraryDto,
} from './dto/template-library.dto';
import { TemplateLibraryService } from './template-library.service';

@ApiTags('Template Library')
@ApiBearerAuth('bearer-auth')
@Controller('template-library')
@Roles(...ADMIN_ROLE_CODES)
export class TemplateLibraryController {
  constructor(private readonly templateLibrary: TemplateLibraryService) {}

  @Get()
  @RequirePermission('CRITERIA_READ')
  list(@CurrentUser() user: AuthUser, @Query('includeArchived') includeArchived?: string) {
    return this.templateLibrary.list(user, includeArchived === 'true');
  }

  @Post()
  @RequirePermission('CRITERIA_CREATE')
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateTemplateLibraryDto) {
    return this.templateLibrary.create(user, dto);
  }

  @Post(':id/copy')
  @RequirePermission('CRITERIA_CREATE')
  copy(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe({ version: '7' })) id: string,
    @Body() dto: CopyTemplateLibraryDto,
  ) {
    return this.templateLibrary.copy(user, id, dto);
  }

  @Patch(':id')
  @RequirePermission('CRITERIA_UPDATE')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe({ version: '7' })) id: string,
    @Body() dto: UpdateTemplateLibraryDto,
  ) {
    return this.templateLibrary.update(user, id, dto);
  }

  @Post(':id/archive')
  @RequirePermission('CRITERIA_UPDATE')
  archive(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe({ version: '7' })) id: string,
  ) {
    return this.templateLibrary.setActive(user, id, false);
  }

  @Post(':id/restore')
  @RequirePermission('CRITERIA_UPDATE')
  restore(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe({ version: '7' })) id: string,
  ) {
    return this.templateLibrary.setActive(user, id, true);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles('SYSTEM_ADMINISTRATOR')
  @RequirePermission('CRITERIA_DELETE')
  async remove(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe({ version: '7' })) id: string,
  ): Promise<void> {
    await this.templateLibrary.remove(user, id);
  }
}
