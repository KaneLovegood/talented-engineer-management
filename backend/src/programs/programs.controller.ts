import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import { type AuthUser, ROLE_CODES } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { CreateProgramDto } from './dto/create-program.dto';
import { UpdateProgramStatusDto } from './dto/update-program-status.dto';
import { UpdateClassCapacityDto } from './dto/update-class-capacity.dto';
import { ProgramsService } from './programs.service';

@ApiTags('Programs & Cohorts')
@ApiBearerAuth('bearer-auth')
@Controller('programs')
export class ProgramsController {
  constructor(private readonly programsService: ProgramsService) {}

  @Get('creation-options')
  @Roles('MAJOR_HEAD', 'FACULTY_ADMINISTRATOR', 'SYSTEM_ADMINISTRATOR')
  getCreationOptions(@CurrentUser() user: AuthUser) {
    return this.programsService.getCreationOptions(user);
  }

  @Get()
  @Roles(...ROLE_CODES)
  listPrograms(@CurrentUser() user: AuthUser) {
    return this.programsService.listPrograms(user);
  }

  @Post()
  @Roles('MAJOR_HEAD', 'SYSTEM_ADMINISTRATOR')
  createProgram(@Body() dto: CreateProgramDto, @CurrentUser() user: AuthUser) {
    return this.programsService.createProgram(dto, user);
  }

  @Patch(':id/status')
  @Roles('MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR', 'SYSTEM_ADMINISTRATOR')
  updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateProgramStatusDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.programsService.updateStatus(id, dto.status, user);
  }

  @Delete(':id')
  @Roles('MAJOR_HEAD', 'SYSTEM_ADMINISTRATOR')
  deleteProgram(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
    @Body('adminReason') adminReason?: string,
  ) {
    return this.programsService.deleteProgram(id, user, adminReason);
  }

  @Patch(':id/class-capacity')
  @Roles('MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR')
  updateClassCapacity(
    @Param('id') id: string,
    @Body() dto: UpdateClassCapacityDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.programsService.updateClassCapacity(id, dto.studentsPerClass, user);
  }
}
