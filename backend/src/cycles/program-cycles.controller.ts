import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import { type AuthUser, ROLE_CODES } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RequirePermission } from '../auth/decorators/permissions.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { CreateCycleDto } from './dto/create-cycle.dto';
import { ListCyclesQueryDto } from './dto/list-cycles-query.dto';
import {
  ConfirmPaperApplicationDto,
  RecordPaperApplicationDto,
} from './dto/record-paper-application.dto';
import { UpdateCycleDto } from './dto/update-cycle.dto';
import { UpdateCycleStatusDto } from './dto/update-cycle-status.dto';
import { ProgramCyclesService } from './program-cycles.service';

@ApiTags('Admission Cycles')
@ApiBearerAuth('bearer-auth')
@Controller('program-cycles')
export class ProgramCyclesController {
  constructor(private readonly cyclesService: ProgramCyclesService) {}

  @Get('creation-options')
  @Roles('MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR', 'SYSTEM_ADMINISTRATOR')
  @RequirePermission('CYCLE_CREATE')
  creationOptions(@CurrentUser() user: AuthUser, @Query('academicYear') academicYear?: string) {
    return this.cyclesService.getCreationOptions(user, academicYear);
  }

  @Get()
  @Roles(...ROLE_CODES)
  @RequirePermission('CYCLE_READ')
  list(@CurrentUser() user: AuthUser, @Query() query: ListCyclesQueryDto) {
    return this.cyclesService.listCycles(user, query);
  }

  @Get(':id')
  @Roles(...ROLE_CODES)
  @RequirePermission('CYCLE_READ')
  get(@CurrentUser() user: AuthUser, @Param('id', new ParseUUIDPipe({ version: '7' })) id: string) {
    return this.cyclesService.getCycle(user, id);
  }

  @Post()
  @Roles('MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR')
  @RequirePermission('CYCLE_CREATE')
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateCycleDto) {
    return this.cyclesService.createCycle(user, dto);
  }

  @Patch(':id')
  @Roles('MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR')
  @RequirePermission('CYCLE_UPDATE')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe({ version: '7' })) id: string,
    @Body() dto: UpdateCycleDto,
  ) {
    return this.cyclesService.updateCycle(user, id, dto);
  }

  @Patch(':id/status')
  @Roles('MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR')
  @RequirePermission('CYCLE_UPDATE')
  updateStatus(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe({ version: '7' })) id: string,
    @Body() dto: UpdateCycleStatusDto,
  ) {
    return this.cyclesService.updateStatus(user, id, dto.status);
  }

  @Delete(':id')
  @Roles('MAJOR_HEAD')
  @RequirePermission('CYCLE_DELETE')
  remove(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe({ version: '7' })) id: string,
    @Body('adminReason') adminReason?: string,
  ) {
    return this.cyclesService.deleteCycle(user, id, adminReason);
  }

  @Get(':id/applications')
  @Roles(
    'MAJOR_HEAD',
    'KSTN_PROGRAM_COORDINATOR',
    'SYSTEM_ADMINISTRATOR',
    'FACULTY_LEADERSHIP_REPRESENTATIVE',
    'FACULTY_ADMINISTRATOR',
    'ACADEMIC_AFFAIRS_REPRESENTATIVE',
    'SCHOOL_LEADERSHIP',
  )
  @RequirePermission('CYCLE_READ')
  applications(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe({ version: '7' })) id: string,
  ) {
    return this.cyclesService.listApplications(user, id);
  }

  @Post(':id/paper-applications')
  @Roles(
    'ACADEMIC_AFFAIRS_REPRESENTATIVE',
    'FACULTY_ADMINISTRATOR',
    'MAJOR_HEAD',
    'KSTN_PROGRAM_COORDINATOR',
  )
  @RequirePermission('CYCLE_UPDATE')
  recordPaper(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe({ version: '7' })) id: string,
    @Body() dto: RecordPaperApplicationDto,
  ) {
    return this.cyclesService.recordPaperApplication(user, id, dto);
  }

  @Post(':id/applications/:applicationId/confirm-paper')
  @Roles(
    'ACADEMIC_AFFAIRS_REPRESENTATIVE',
    'FACULTY_ADMINISTRATOR',
    'MAJOR_HEAD',
    'KSTN_PROGRAM_COORDINATOR',
  )
  @RequirePermission('CYCLE_UPDATE')
  confirmPaper(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe({ version: '7' })) id: string,
    @Param('applicationId', new ParseUUIDPipe({ version: '7' })) applicationId: string,
    @Body() dto: ConfirmPaperApplicationDto,
  ) {
    return this.cyclesService.confirmPaper(user, id, applicationId, dto);
  }

  @Put(':id/form-template')
  @Roles('MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR')
  @RequirePermission('CYCLE_UPDATE')
  updateFormTemplate(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe({ version: '7' })) id: string,
    @Body() body: Record<string, unknown>,
  ) {
    return this.cyclesService.updateFormTemplate(user, id, body);
  }
}
