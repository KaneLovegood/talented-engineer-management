import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import { type AuthUser, ROLE_CODES } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { CreateProgramClassDto } from './dto/create-program-class.dto';
import { ListClassStudentsQueryDto } from './dto/list-class-students-query.dto';
import { MoveEnrollmentClassDto } from './dto/move-enrollment-class.dto';
import { UpdateClassStudentDto } from './dto/update-class-student.dto';
import { UpdateProgramClassDto } from './dto/update-program-class.dto';
import { ProgramClassesService } from './program-classes.service';

@ApiTags('Program Classes')
@ApiBearerAuth('bearer-auth')
@Controller('programs/:programId')
export class ProgramClassesController {
  constructor(private readonly programClassesService: ProgramClassesService) {}

  @Get('classes')
  @Roles(...ROLE_CODES)
  listClasses(@CurrentUser() user: AuthUser, @Param('programId') programId: string) {
    return this.programClassesService.listClasses(user, programId);
  }

  @Post('classes')
  @Roles('MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR', 'SYSTEM_ADMINISTRATOR')
  createClass(
    @CurrentUser() user: AuthUser,
    @Param('programId') programId: string,
    @Body() dto: CreateProgramClassDto,
  ) {
    return this.programClassesService.createClass(user, programId, dto);
  }

  @Patch('classes/:classId')
  @Roles('MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR', 'SYSTEM_ADMINISTRATOR')
  updateClass(
    @CurrentUser() user: AuthUser,
    @Param('programId') programId: string,
    @Param('classId') classId: string,
    @Body() dto: UpdateProgramClassDto,
  ) {
    return this.programClassesService.updateClass(user, programId, classId, dto);
  }

  @Delete('classes/:classId')
  @Roles('MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR', 'SYSTEM_ADMINISTRATOR')
  deleteClass(
    @CurrentUser() user: AuthUser,
    @Param('programId') programId: string,
    @Param('classId') classId: string,
    @Body('adminReason') adminReason?: string,
  ) {
    return this.programClassesService.deleteClass(user, programId, classId, adminReason);
  }

  @Get('classes/:classId/students')
  @Roles(...ROLE_CODES)
  listClassStudents(
    @CurrentUser() user: AuthUser,
    @Param('programId') programId: string,
    @Param('classId') classId: string,
    @Query() query: ListClassStudentsQueryDto,
  ) {
    return this.programClassesService.listClassStudents(user, programId, classId, query);
  }

  @Get('classes/:classId/students/:studentId')
  @Roles(...ROLE_CODES)
  getClassStudent(
    @CurrentUser() user: AuthUser,
    @Param('programId') programId: string,
    @Param('classId') classId: string,
    @Param('studentId') studentId: string,
  ) {
    return this.programClassesService.getClassStudent(user, programId, classId, studentId);
  }

  @Patch('classes/:classId/students/:studentId')
  @Roles('MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR', 'SYSTEM_ADMINISTRATOR')
  updateClassStudent(
    @CurrentUser() user: AuthUser,
    @Param('programId') programId: string,
    @Param('classId') classId: string,
    @Param('studentId') studentId: string,
    @Body() dto: UpdateClassStudentDto,
  ) {
    return this.programClassesService.updateClassStudent(user, programId, classId, studentId, dto);
  }

  @Patch('enrollments/:enrollmentId/class')
  @Roles('MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR', 'SYSTEM_ADMINISTRATOR')
  moveEnrollment(
    @CurrentUser() user: AuthUser,
    @Param('programId') programId: string,
    @Param('enrollmentId') enrollmentId: string,
    @Body() dto: MoveEnrollmentClassDto,
  ) {
    return this.programClassesService.moveEnrollment(user, programId, enrollmentId, {
      adminReason: dto.adminReason,
      classId: dto.classId ?? null,
      expectedClassId: dto.expectedClassId ?? null,
    });
  }
}
