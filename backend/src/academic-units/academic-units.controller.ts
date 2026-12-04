import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Query,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';

import { ADMIN_ROLE_CODES } from '../auth/admin-roles.constants';
import type { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RequirePermission } from '../auth/decorators/permissions.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { AcademicUnitsService } from './academic-units.service';
import { AcademicUnitsExcelService } from './academic-units-excel.service';
import { CreateFacultyDto, UpdateFacultyDto } from './dto/faculty.dto';
import { ListLecturersQueryDto, ListStudentsQueryDto } from './dto/list-query.dto';
import { CreateMajorDto, UpdateMajorDto } from './dto/major.dto';
import { CreateStudentDto, ImportStudentsDto, UpdateStudentDto } from './dto/student.dto';

interface UploadedExcelFile {
  buffer: Buffer;
  mimetype?: string;
  originalname?: string;
  size?: number;
}

@ApiTags('Academic Units')
@ApiBearerAuth('bearer-auth')
@Controller('academic-units')
@Roles(...ADMIN_ROLE_CODES)
export class AcademicUnitsController {
  constructor(
    private readonly academicUnitsService: AcademicUnitsService,
    private readonly excelService: AcademicUnitsExcelService,
  ) {}

  // ---------------- Faculties ----------------
  @Get('faculties')
  @RequirePermission('FACULTY_READ')
  getFaculties(@CurrentUser() user: AuthUser) {
    return this.academicUnitsService.getFaculties(user);
  }

  @Post('faculties')
  @RequirePermission('FACULTY_CREATE')
  createFaculty(@CurrentUser() user: AuthUser, @Body() dto: CreateFacultyDto) {
    return this.academicUnitsService.createFaculty(user, dto);
  }

  @Put('faculties/:code')
  @RequirePermission('FACULTY_UPDATE')
  updateFaculty(
    @CurrentUser() user: AuthUser,
    @Param('code') code: string,
    @Body() dto: UpdateFacultyDto,
  ) {
    return this.academicUnitsService.updateFaculty(user, code, dto);
  }

  @Delete('faculties/:code')
  @RequirePermission('FACULTY_DELETE')
  deleteFaculty(@CurrentUser() user: AuthUser, @Param('code') code: string) {
    return this.academicUnitsService.deleteFaculty(user, code);
  }

  // ---------------- Majors ----------------
  @Get('majors')
  @RequirePermission('MAJOR_READ')
  getMajors(@CurrentUser() user: AuthUser, @Query('facultyCode') facultyCode?: string) {
    return this.academicUnitsService.getMajors(user, facultyCode);
  }

  @Post('majors')
  @RequirePermission('MAJOR_CREATE')
  createMajor(@CurrentUser() user: AuthUser, @Body() dto: CreateMajorDto) {
    return this.academicUnitsService.createMajor(user, dto);
  }

  @Put('majors/:code')
  @RequirePermission('MAJOR_UPDATE')
  updateMajor(
    @CurrentUser() user: AuthUser,
    @Param('code') code: string,
    @Body() dto: UpdateMajorDto,
  ) {
    return this.academicUnitsService.updateMajor(user, code, dto);
  }

  @Delete('majors/:code')
  @RequirePermission('MAJOR_DELETE')
  deleteMajor(@CurrentUser() user: AuthUser, @Param('code') code: string) {
    return this.academicUnitsService.deleteMajor(user, code);
  }

  // ---------------- Lecturers ----------------
  @Get('lecturers')
  @RequirePermission('USER_READ')
  getLecturers(@CurrentUser() user: AuthUser, @Query() query: ListLecturersQueryDto) {
    return this.academicUnitsService.getLecturers(user, query);
  }

  // ---------------- Students ----------------
  @Get('students')
  @RequirePermission('MAJOR_READ')
  getStudents(@CurrentUser() user: AuthUser, @Query() query: ListStudentsQueryDto) {
    return this.academicUnitsService.getStudents(user, query);
  }

  @Post('majors/:majorCode/students')
  @Roles('SYSTEM_ADMINISTRATOR', 'MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR')
  @RequirePermission('MAJOR_READ')
  createStudent(
    @CurrentUser() user: AuthUser,
    @Param('majorCode') majorCode: string,
    @Body() dto: CreateStudentDto,
  ) {
    return this.academicUnitsService.createStudent(user, majorCode, dto);
  }

  @Put('majors/:majorCode/students/:studentCode')
  @Roles('SYSTEM_ADMINISTRATOR', 'MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR')
  @RequirePermission('MAJOR_READ')
  updateStudent(
    @CurrentUser() user: AuthUser,
    @Param('majorCode') majorCode: string,
    @Param('studentCode') studentCode: string,
    @Body() dto: UpdateStudentDto,
  ) {
    return this.academicUnitsService.updateStudent(user, majorCode, studentCode, dto);
  }

  @Delete('majors/:majorCode/students/:studentCode')
  @Roles('SYSTEM_ADMINISTRATOR', 'MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR')
  @RequirePermission('MAJOR_READ')
  deleteStudent(
    @CurrentUser() user: AuthUser,
    @Param('majorCode') majorCode: string,
    @Param('studentCode') studentCode: string,
  ) {
    return this.academicUnitsService.deleteStudent(user, majorCode, studentCode);
  }

  // ---------------- Import & Export ----------------
  @Post('majors/:majorCode/students/import-json')
  @Roles('SYSTEM_ADMINISTRATOR', 'MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR')
  @RequirePermission('MAJOR_READ')
  importStudentsJson(
    @CurrentUser() user: AuthUser,
    @Param('majorCode') majorCode: string,
    @Body() dto: ImportStudentsDto,
  ) {
    return this.academicUnitsService.importStudents(user, majorCode, dto.students);
  }

  @Post('majors/:majorCode/students/import-excel')
  @Roles('SYSTEM_ADMINISTRATOR', 'MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR')
  @RequirePermission('MAJOR_READ')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 10 * 1024 * 1024 } }))
  async importStudentsExcel(
    @CurrentUser() user: AuthUser,
    @Param('majorCode') majorCode: string,
    @UploadedFile() file?: UploadedExcelFile,
  ) {
    if (!file?.buffer) {
      throw new BadRequestException('Vui lòng tải lên file Excel (.xlsx).');
    }
    const rows = await this.excelService.parseStudentImport(file.buffer);
    return this.academicUnitsService.importStudents(user, majorCode, rows);
  }

  @Get('majors/:majorCode/students/export')
  @RequirePermission('MAJOR_READ')
  async exportStudents(
    @CurrentUser() user: AuthUser,
    @Param('majorCode') majorCode: string,
    @Res() res: Response,
  ) {
    const buffer = await this.academicUnitsService.exportStudents(user, majorCode);
    const filename = `Danh_sach_sinh_vien_${majorCode.toUpperCase()}.xlsx`;

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.end(buffer);
  }
}
