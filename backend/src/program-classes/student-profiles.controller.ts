import { Body, Controller, Get, Patch } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import type { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { UpdateMyStudentProfileDto } from './dto/update-my-student-profile.dto';
import { ProgramClassesService } from './program-classes.service';

@ApiTags('Student Profiles')
@ApiBearerAuth('bearer-auth')
@Controller('student-profiles')
export class StudentProfilesController {
  constructor(private readonly programClassesService: ProgramClassesService) {}

  @Get('me')
  @Roles('STUDENT')
  getMyProfile(@CurrentUser() user: AuthUser) {
    return this.programClassesService.getMyProfile(user);
  }

  @Patch('me')
  @Roles('STUDENT')
  updateMyProfile(@CurrentUser() user: AuthUser, @Body() dto: UpdateMyStudentProfileDto) {
    return this.programClassesService.updateMyProfile(user, dto);
  }
}
