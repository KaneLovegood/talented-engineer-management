import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import type { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { ListClassStudentsQueryDto } from './dto/list-class-students-query.dto';
import { ProgramClassesService } from './program-classes.service';

@ApiTags('Student Class')
@ApiBearerAuth('bearer-auth')
@Controller('student/me')
@Roles('STUDENT')
export class StudentClassController {
  constructor(private readonly programClassesService: ProgramClassesService) {}

  @Get('class')
  getMyClass(@CurrentUser() user: AuthUser) {
    return this.programClassesService.getMyClass(user);
  }

  @Get('class/members')
  listMyClassMembers(@CurrentUser() user: AuthUser, @Query() query: ListClassStudentsQueryDto) {
    return this.programClassesService.listMyClassMembers(user, query);
  }
}
