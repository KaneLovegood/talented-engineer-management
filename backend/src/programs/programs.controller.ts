import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';

import type { AuthUser } from '../auth/auth.types';
import { ROLE_CODES } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { RolesGuard } from '../auth/guards/roles.guard';
import { CreateProgramDto } from './dto/create-program.dto';
import { ProgramsService } from './programs.service';

@Controller('programs')
@UseGuards(RolesGuard)
export class ProgramsController {
  constructor(private readonly programsService: ProgramsService) {}

  @Get('creation-options')
  @Roles('MAJOR_HEAD', 'FACULTY_ADMINISTRATOR', 'SYSTEM_ADMINISTRATOR')
  getCreationOptions(@CurrentUser() user: AuthUser) {
    return this.programsService.getCreationOptions(user);
  }

  @Get('criteria-profiles')
  @Roles(...ROLE_CODES)
  listCriteriaProfiles() {
    return this.programsService.listCriteriaProfiles();
  }

  @Get('criteria-profiles/:criteriaProfileId')
  @Roles(...ROLE_CODES)
  getCriteriaProfile(@Param('criteriaProfileId') criteriaProfileId: string) {
    return this.programsService.getCriteriaProfile(criteriaProfileId);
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
}
