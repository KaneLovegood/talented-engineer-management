import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import { type AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RequirePermission } from '../auth/decorators/permissions.decorator';
import { CreateProgramDto } from './dto/create-program.dto';
import { UpdateClassCapacityDto } from './dto/update-class-capacity.dto';
import { UpdateProgramDto } from './dto/update-program.dto';
import { UpdateProgramStatusDto } from './dto/update-program-status.dto';
import { ProgramsService } from './programs.service';

@ApiTags('Programs & Cohorts')
@ApiBearerAuth('bearer-auth')
@Controller('programs')
export class ProgramsController {
  constructor(private readonly programsService: ProgramsService) {}

  @Get('creation-options')
  @RequirePermission('PROGRAM_READ')
  getCreationOptions(@CurrentUser() user: AuthUser) {
    return this.programsService.getCreationOptions(user);
  }

  @Get()
  @RequirePermission('PROGRAM_READ')
  listPrograms(@CurrentUser() user: AuthUser) {
    return this.programsService.listPrograms(user);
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
    @Body('adminReason') adminReason?: string,
  ) {
    return this.programsService.deleteProgram(id, user, adminReason);
  }

  @Patch(':id/class-capacity')
  @RequirePermission('PROGRAM_UPDATE')
  updateClassCapacity(
    @Param('id') id: string,
    @Body() dto: UpdateClassCapacityDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.programsService.updateClassCapacity(id, dto.studentsPerClass, user);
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
