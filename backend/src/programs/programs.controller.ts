import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import { ADMIN_ROLE_CODES } from '../auth/admin-roles.constants';
import { type AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RequirePermission } from '../auth/decorators/permissions.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { CreateProgramDto } from './dto/create-program.dto';
import { DeleteProgramDto } from './dto/delete-program.dto';
import { ListProgramsQueryDto } from './dto/list-programs-query.dto';
import { UpdateProgramDto } from './dto/update-program.dto';
import { UpdateProgramStatusDto } from './dto/update-program-status.dto';
import { ProgramsService } from './programs.service';

@ApiTags('Programs & Cohorts')
@ApiBearerAuth('bearer-auth')
@Controller('programs')
@Roles(...ADMIN_ROLE_CODES)
export class ProgramsController {
  constructor(private readonly programsService: ProgramsService) {}

  @Get('creation-options')
  @RequirePermission('PROGRAM_READ')
  getCreationOptions(@CurrentUser() user: AuthUser) {
    return this.programsService.getCreationOptions(user);
  }

  @Get()
  @RequirePermission('PROGRAM_READ')
  listPrograms(@CurrentUser() user: AuthUser, @Query() query: ListProgramsQueryDto) {
    return this.programsService.listPrograms(user, query);
  }

  @Patch(':id/archive')
  @RequirePermission('PROGRAM_UPDATE')
  archiveProgram(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.programsService.setArchived(id, user, true);
  }

  @Patch(':id/restore')
  @RequirePermission('PROGRAM_UPDATE')
  restoreProgram(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.programsService.setArchived(id, user, false);
  }

  @Post()
  @RequirePermission('PROGRAM_CREATE')
  createProgram(@Body() dto: CreateProgramDto, @CurrentUser() user: AuthUser) {
    return this.programsService.createProgram(dto, user);
  }

  @Patch(':id')
  @RequirePermission('PROGRAM_UPDATE')
  updateProgramDetails(
    @Param('id') id: string,
    @Body() dto: UpdateProgramDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.programsService.updateProgramDetails(id, dto, user);
  }

  @Patch(':id/status')
  @RequirePermission('PROGRAM_UPDATE')
  updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateProgramStatusDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.programsService.updateStatus(id, dto.status, user);
  }

  @Delete(':id')
  @RequirePermission('PROGRAM_DELETE')
  deleteProgram(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: DeleteProgramDto,
  ) {
    return this.programsService.deleteProgram(id, user, dto);
  }

  @Get(':id/deletion-impact')
  @RequirePermission('PROGRAM_DELETE')
  getDeletionImpact(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.programsService.getDeletionImpact(id, user);
  }

  @Patch(':id/talented-engineer-year')
  @RequirePermission('PROGRAM_UPDATE')
  updateTalentedEngineerYear(
    @Param('id') id: string,
    @Body('talentedEngineerYear') talentedEngineerYear: number,
    @CurrentUser() user: AuthUser,
  ) {
    return this.programsService.updateTalentedEngineerYear(id, Number(talentedEngineerYear), user);
  }

  @Patch(':id/talented-engineer-year/increment')
  @RequirePermission('PROGRAM_INCREMENT_TALENTED_ENGINEER_YEAR')
  incrementTalentedEngineerYear(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.programsService.incrementTalentedEngineerYear(id, user);
  }
}
