import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import { ADMIN_ROLE_CODES } from '../auth/admin-roles.constants';
import { type AuthUser } from '../auth/auth.types';
import { AuthorizationEngineService } from '../auth/authorization-engine.service';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RequireAnyPermission, RequirePermission } from '../auth/decorators/permissions.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { CreateCycleDto } from './dto/create-cycle.dto';
import { CycleCreationOptionsQueryDto } from './dto/cycle-creation-options-query.dto';
import { CycleCreationProgramsQueryDto } from './dto/cycle-creation-programs-query.dto';
import {
  DecideCycleProposalDto,
  ForwardCycleProposalDto,
  ReturnCycleProposalResultDto,
  SubmitCycleProposalDto,
} from './dto/cycle-proposal.dto';
import { DeleteCycleDto } from './dto/delete-cycle.dto';
import { ListCyclesQueryDto } from './dto/list-cycles-query.dto';
import {
  ConfirmPaperApplicationDto,
  RecordPaperApplicationDto,
} from './dto/record-paper-application.dto';
import { RemindUnsubmittedDto } from './dto/remind-unsubmitted.dto';
import { UpdateCycleDto } from './dto/update-cycle.dto';
import { UpdateCycleStatusDto } from './dto/update-cycle-status.dto';
import { UpdateIntakePausedDto } from './dto/update-intake-paused.dto';
import { ProgramCyclesService } from './program-cycles.service';

@ApiTags('Student Profile Reviews')
@ApiBearerAuth('bearer-auth')
@Controller('program-cycles')
@Roles(...ADMIN_ROLE_CODES)
export class ProgramCyclesController {
  constructor(
    private readonly cyclesService: ProgramCyclesService,
    private readonly authorization: AuthorizationEngineService,
  ) {}

  @Get('creation-programs')
  @RequirePermission('PROGRAM_CYCLE_READ')
  creationPrograms(@CurrentUser() user: AuthUser, @Query() query: CycleCreationProgramsQueryDto) {
    return this.cyclesService.getCreationPrograms(user, query);
  }

  @Get('creation-options')
  @RequirePermission('PROGRAM_CYCLE_READ')
  creationOptions(@CurrentUser() user: AuthUser, @Query() query: CycleCreationOptionsQueryDto) {
    return this.cyclesService.getCreationOptions(user, query);
  }

  @Get('roster-preview')
  @RequirePermission('PROGRAM_CYCLE_READ')
  rosterPreview(
    @CurrentUser() user: AuthUser,
    @Query('programId', new ParseUUIDPipe({ version: '7' })) programId: string,
  ) {
    return this.cyclesService.getRosterPreview(user, programId);
  }

  @Get('proposals')
  @RequireAnyPermission('PROPOSAL_READ', 'PROPOSAL_APPROVE')
  listProposals(@CurrentUser() user: AuthUser) {
    return this.cyclesService.listCycleProposals(user);
  }

  @Get()
  @RequirePermission('PROGRAM_CYCLE_READ')
  list(@CurrentUser() user: AuthUser, @Query() query: ListCyclesQueryDto) {
    return this.cyclesService.listCycles(user, query);
  }

  @Get(':id')
  @RequirePermission('PROGRAM_CYCLE_READ')
  get(@CurrentUser() user: AuthUser, @Param('id', new ParseUUIDPipe({ version: '7' })) id: string) {
    return this.cyclesService.getCycle(user, id);
  }

  @Post()
  @RequirePermission('PROGRAM_CYCLE_CREATE')
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateCycleDto) {
    return this.cyclesService.createCycle(user, dto);
  }

  @Patch(':id')
  @RequirePermission('PROGRAM_CYCLE_UPDATE')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe({ version: '7' })) id: string,
    @Body() dto: UpdateCycleDto,
  ) {
    return this.cyclesService.updateCycle(user, id, dto);
  }

  @Patch(':id/status')
  @RequirePermission('PROGRAM_CYCLE_UPDATE')
  updateStatus(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe({ version: '7' })) id: string,
    @Body() dto: UpdateCycleStatusDto,
  ) {
    return this.cyclesService.updateStatus(
      user,
      id,
      dto.status,
      dto.applicationEndAt,
      dto.reviewEndAt,
    );
  }

  @Patch(':id/intake-paused')
  @RequirePermission('PROGRAM_CYCLE_UPDATE')
  updateIntakePaused(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe({ version: '7' })) id: string,
    @Body() dto: UpdateIntakePausedDto,
  ) {
    return this.cyclesService.updateIntakePaused(user, id, dto.intakePaused);
  }

  @Delete(':id')
  @RequirePermission('PROGRAM_CYCLE_DELETE')
  async remove(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe({ version: '7' })) id: string,
    @Body() dto?: DeleteCycleDto,
  ) {
    if (
      dto?.finalizePromotion &&
      !(await this.authorization.checkAccess(user, 'PROGRAM_CYCLE_UPDATE'))
    ) {
      throw new ForbiddenException('Bạn không có quyền chốt kết quả đợt xét duyệt.');
    }
    return this.cyclesService.deleteCycle(user, id, dto?.adminReason, dto?.finalizePromotion);
  }

  @Get(':id/applications')
  @RequirePermission('PROGRAM_CYCLE_READ')
  applications(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe({ version: '7' })) id: string,
  ) {
    return this.cyclesService.listApplications(user, id);
  }

  @Get(':id/end-summary')
  @RequirePermission('PROGRAM_CYCLE_READ')
  endSummary(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe({ version: '7' })) id: string,
  ) {
    return this.cyclesService.getEndSummary(user, id);
  }

  @Post(':id/remind-unsubmitted')
  @RequireAnyPermission('PROGRAM_CYCLE_UPDATE', 'PROGRAM_CYCLE_APPROVE')
  remindUnsubmitted(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe({ version: '7' })) id: string,
    @Body() dto: RemindUnsubmittedDto,
  ) {
    return this.cyclesService.remindUnsubmitted(user, id, dto);
  }

  @Post(':id/paper-applications')
  @RequireAnyPermission('PROGRAM_CYCLE_APPROVE', 'PROGRAM_CYCLE_UPDATE', 'STUDENT_UPDATE')
  recordPaper(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe({ version: '7' })) id: string,
    @Body() dto: RecordPaperApplicationDto,
  ) {
    return this.cyclesService.recordPaperApplication(user, id, dto);
  }

  @Post(':id/applications/:applicationId/confirm-paper')
  @RequireAnyPermission('PROGRAM_CYCLE_APPROVE', 'PROGRAM_CYCLE_UPDATE', 'STUDENT_UPDATE')
  confirmPaper(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe({ version: '7' })) id: string,
    @Param('applicationId', new ParseUUIDPipe({ version: '7' })) applicationId: string,
    @Body() dto: ConfirmPaperApplicationDto,
  ) {
    return this.cyclesService.confirmPaper(user, id, applicationId, dto);
  }

  @Put(':id/form-template')
  @RequirePermission('PROGRAM_CYCLE_UPDATE')
  updateFormTemplate(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe({ version: '7' })) id: string,
    @Body() body: Record<string, unknown>,
  ) {
    return this.cyclesService.updateFormTemplate(user, id, body);
  }

  @Get(':id/proposal')
  @RequireAnyPermission('PROPOSAL_READ', 'PROPOSAL_APPROVE')
  getProposal(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe({ version: '7' })) id: string,
  ) {
    return this.cyclesService.getCycleProposal(user, id);
  }

  @Post(':id/proposal/submit')
  @RequirePermission('PROPOSAL_CREATE')
  submitProposal(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe({ version: '7' })) id: string,
    @Body() dto: SubmitCycleProposalDto,
  ) {
    return this.cyclesService.submitCycleProposal(user, id, dto);
  }

  @Post(':id/proposal/forward-to-rector')
  @RequirePermission('PROPOSAL_APPROVE')
  forwardProposal(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe({ version: '7' })) id: string,
    @Body() dto: ForwardCycleProposalDto,
  ) {
    return this.cyclesService.forwardCycleProposalToRector(user, id, dto);
  }

  @Post(':id/proposal/rector-decision')
  @RequirePermission('PROPOSAL_APPROVE')
  decideProposal(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe({ version: '7' })) id: string,
    @Body() dto: DecideCycleProposalDto,
  ) {
    return this.cyclesService.decideCycleProposalByRector(user, id, dto);
  }

  @Post(':id/proposal/return-result')
  @RequirePermission('PROPOSAL_APPROVE')
  returnProposalResult(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe({ version: '7' })) id: string,
    @Body() dto: ReturnCycleProposalResultDto,
  ) {
    return this.cyclesService.returnCycleProposalResult(user, id, dto);
  }

  @Post(':id/proposal/publish')
  @RequireAnyPermission('PROPOSAL_CREATE', 'PROPOSAL_APPROVE')
  publishProposal(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe({ version: '7' })) id: string,
  ) {
    return this.cyclesService.publishCycleProposal(user, id);
  }
}
