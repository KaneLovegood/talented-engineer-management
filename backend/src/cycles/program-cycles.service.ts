import { Injectable, Optional } from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { Cron, CronExpression } from '@nestjs/schedule';
import type { ClientSession, Connection, Model } from 'mongoose';

import {
  type AchievementFileDocument,
  AchievementFileEntity,
} from '../achievements/schemas/achievement-file.schema';
import {
  type ApplicationDocument,
  ApplicationEntity,
} from '../achievements/schemas/application.schema';
import {
  type ApplicationAchievementDocument,
  ApplicationAchievementEntity,
} from '../achievements/schemas/application-achievement.schema';
import { type FileDocument, FileEntity } from '../achievements/schemas/file.schema';
import {
  type EvaluationCycleDocument,
  EvaluationCycleEntity,
} from '../achievements/schemas/program-cycle.schema';
import {
  type StudentAchievementDocument,
  StudentAchievementEntity,
} from '../achievements/schemas/student-achievement.schema';
import { AchievementFileStorageService } from '../achievements/services/achievement-file-storage.service';
import { ApplicationLookupService } from '../achievements/services/application-lookup.service';
import type { AuthUser } from '../auth/auth.types';
import { type AuthUserDocument, AuthUserEntity } from '../auth/schemas/auth-user.schema';
import { type AuditLogDocument, AuditLogEntity } from '../database/schemas/audit-log.schema';
import {
  type EnrollmentProgressionHistoryDocument,
  EnrollmentProgressionHistoryEntity,
} from '../enrollments/schemas/enrollment-progression-history.schema';
import {
  type ProgramEnrollmentDocument,
  ProgramEnrollmentEntity,
} from '../enrollments/schemas/program-enrollment.schema';
import { NotificationsService } from '../notifications/notifications.service';
import { ProgramsService } from '../programs/programs.service';
import { type FacultyDocument, FacultyEntity } from '../programs/schemas/faculty.schema';
import { type ProgramDocument, ProgramEntity } from '../programs/schemas/program.schema';
import {
  type EvaluationCriterionDocument,
  EvaluationCriterionEntity,
} from '../scoring/schemas/scoring-criteria.schema';
import {
  type ScoringRuleSetDocument,
  ScoringRuleSetEntity,
} from '../scoring/schemas/scoring-set.schema';
import {
  type ScoringRuleSetVersionDocument,
  ScoringRuleSetVersionEntity,
} from '../scoring/schemas/scoring-set-version.schema';
import type { CycleStatus } from './cycle-status';
import type { CreateCycleDto } from './dto/create-cycle.dto';
import type { CycleCreationOptionsQueryDto } from './dto/cycle-creation-options-query.dto';
import type { CycleCreationProgramsQueryDto } from './dto/cycle-creation-programs-query.dto';
import type {
  DecideCycleProposalDto,
  ForwardCycleProposalDto,
  ReturnCycleProposalResultDto,
  SubmitCycleProposalDto,
} from './dto/cycle-proposal.dto';
import type { ListCyclesQueryDto } from './dto/list-cycles-query.dto';
import type {
  ConfirmPaperApplicationDto,
  RecordPaperApplicationDto,
} from './dto/record-paper-application.dto';
import type { RemindUnsubmittedDto } from './dto/remind-unsubmitted.dto';
import type { UpdateCycleDto } from './dto/update-cycle.dto';
import { CycleAccess } from './services/cycle-access';
import { CycleApplications } from './services/cycle-applications';
import { CycleAudit } from './services/cycle-audit';
import { CycleCriteriaScope } from './services/cycle-criteria-scope';
import { CycleLifecycle } from './services/cycle-lifecycle';
import { mapCycle } from './services/cycle-mapper';
import { CycleMutations } from './services/cycle-mutations';
import { CycleProposalRead } from './services/cycle-proposal-read';
import { CycleProposalWorkflow } from './services/cycle-proposal-workflow';
import { CycleQueries } from './services/cycle-queries';
import { PaperIntake } from './services/paper-intake';

/**
 * Facade giữ nguyên public API + constructor (tương thích spec/controller/module).
 * Logic chi tiết nằm ở ./services/* theo từng miền trách nhiệm.
 */
@Injectable()
export class ProgramCyclesService {
  private readonly access: CycleAccess;
  private readonly audit: CycleAudit;
  private readonly criteriaScope: CycleCriteriaScope;
  private readonly lifecycle: CycleLifecycle;
  private readonly queries: CycleQueries;
  private readonly mutations: CycleMutations;
  private readonly applications: CycleApplications;
  private readonly paper: PaperIntake;
  private readonly proposalRead: CycleProposalRead;
  private readonly proposals: CycleProposalWorkflow;

  constructor(
    @InjectConnection() private readonly connection: Connection,
    @InjectModel(EvaluationCycleEntity.name)
    private readonly cycleModel: Model<EvaluationCycleDocument>,
    @InjectModel(ApplicationEntity.name)
    private readonly applicationModel: Model<ApplicationDocument>,
    @InjectModel(ApplicationAchievementEntity.name)
    private readonly applicationAchievementModel: Model<ApplicationAchievementDocument>,
    @InjectModel(StudentAchievementEntity.name)
    private readonly studentAchievementModel: Model<StudentAchievementDocument>,
    @InjectModel(AchievementFileEntity.name)
    private readonly achievementFileModel: Model<AchievementFileDocument>,
    @InjectModel(FileEntity.name)
    private readonly fileModel: Model<FileDocument>,
    @InjectModel(ProgramEntity.name)
    private readonly programModel: Model<ProgramDocument>,
    @InjectModel(FacultyEntity.name)
    private readonly facultyModel: Model<FacultyDocument>,
    @InjectModel(ScoringRuleSetEntity.name)
    private readonly ruleSetModel: Model<ScoringRuleSetDocument>,
    @InjectModel(ScoringRuleSetVersionEntity.name)
    private readonly ruleSetVersionModel: Model<ScoringRuleSetVersionDocument>,
    @InjectModel(EvaluationCriterionEntity.name)
    private readonly criterionModel: Model<EvaluationCriterionDocument>,
    @InjectModel(AuthUserEntity.name)
    private readonly authUserModel: Model<AuthUserDocument>,
    @InjectModel(AuditLogEntity.name)
    private readonly auditModel: Model<AuditLogDocument>,
    private readonly programsService: ProgramsService,
    private readonly applicationLookups: ApplicationLookupService,
    private readonly fileStorage: AchievementFileStorageService,
    @InjectModel(ProgramEnrollmentEntity.name)
    private readonly enrollmentModel: Model<ProgramEnrollmentDocument>,
    @InjectModel(EnrollmentProgressionHistoryEntity.name)
    private readonly progressionHistoryModel: Model<EnrollmentProgressionHistoryDocument>,
    @Optional()
    private readonly notificationsService?: NotificationsService,
  ) {
    this.audit = new CycleAudit(auditModel);
    this.access = new CycleAccess(cycleModel, programModel);
    this.criteriaScope = new CycleCriteriaScope(
      facultyModel,
      ruleSetModel,
      ruleSetVersionModel,
      criterionModel,
    );
    this.lifecycle = new CycleLifecycle(
      connection,
      cycleModel,
      programModel,
      enrollmentModel,
      applicationModel,
      authUserModel,
      this.access,
      this.audit,
      notificationsService,
      progressionHistoryModel,
    );
    this.queries = new CycleQueries(
      connection,
      cycleModel,
      programModel,
      ruleSetModel,
      ruleSetVersionModel,
      criterionModel,
      programsService,
      this.criteriaScope,
      this.access,
    );
    this.mutations = new CycleMutations(
      connection,
      cycleModel,
      programModel,
      applicationModel,
      applicationAchievementModel,
      enrollmentModel,
      progressionHistoryModel,
      fileStorage,
      this.access,
      this.audit,
      this.criteriaScope,
      this.lifecycle,
      notificationsService,
    );
    this.applications = new CycleApplications(
      applicationModel,
      authUserModel,
      programModel,
      enrollmentModel,
      this.access,
      this.criteriaScope,
      notificationsService,
    );
    this.paper = new PaperIntake(
      connection,
      cycleModel,
      programModel,
      applicationModel,
      applicationAchievementModel,
      studentAchievementModel,
      achievementFileModel,
      fileModel,
      criterionModel,
      authUserModel,
      applicationLookups,
      this.access,
      this.audit,
    );
    this.proposalRead = new CycleProposalRead(
      connection,
      cycleModel,
      programModel,
      facultyModel,
      applicationModel,
      authUserModel,
      applicationAchievementModel,
      enrollmentModel,
      this.access,
    );
    this.proposals = new CycleProposalWorkflow(
      connection,
      cycleModel,
      applicationModel,
      this.access,
      this.audit,
      this.proposalRead,
      notificationsService,
    );
  }

  @Cron(CronExpression.EVERY_MINUTE)
  endExpiredCycles(): Promise<void> {
    return this.lifecycle.endExpiredCycles();
  }

  updateIntakePaused(user: AuthUser, cycleId: string, intakePaused: boolean) {
    return this.lifecycle.updateIntakePaused(user, cycleId, intakePaused);
  }

  getCreationPrograms(user: AuthUser, query: CycleCreationProgramsQueryDto = {}) {
    return this.queries.getCreationPrograms(user, query);
  }

  getCreationOptions(user: AuthUser, query: CycleCreationOptionsQueryDto = {}) {
    return this.queries.getCreationOptions(user, query);
  }

  getRosterPreview(user: AuthUser, programId: string) {
    return this.applications.getRosterPreview(user, programId);
  }

  listCycles(user: AuthUser, query: ListCyclesQueryDto) {
    return this.queries.listCycles(user, query);
  }

  getCycle(user: AuthUser, cycleId: string) {
    return this.queries.getCycle(user, cycleId);
  }

  createCycle(user: AuthUser, dto: CreateCycleDto) {
    return this.mutations.createCycle(user, dto);
  }

  updateCycle(user: AuthUser, cycleId: string, dto: UpdateCycleDto) {
    return this.mutations.updateCycle(user, cycleId, dto);
  }

  updateStatus(
    user: AuthUser,
    cycleId: string,
    status: CycleStatus,
    applicationEndAt?: string,
    reviewEndAt?: string,
  ) {
    return this.lifecycle.updateStatus(user, cycleId, status, applicationEndAt, reviewEndAt);
  }

  deleteCycle(user: AuthUser, cycleId: string, adminReason?: string) {
    return this.mutations.deleteCycle(user, cycleId, adminReason);
  }

  listApplications(user: AuthUser, cycleId: string) {
    return this.applications.listApplications(user, cycleId);
  }

  recordPaperApplication(user: AuthUser, cycleId: string, dto: RecordPaperApplicationDto) {
    return this.paper.recordPaperApplication(user, cycleId, dto);
  }

  confirmPaper(
    user: AuthUser,
    cycleId: string,
    applicationId: string,
    dto: ConfirmPaperApplicationDto,
  ) {
    return this.paper.confirmPaper(user, cycleId, applicationId, dto);
  }

  updateFormTemplate(user: AuthUser, cycleId: string, template: Record<string, unknown>) {
    return this.lifecycle.updateFormTemplate(user, cycleId, template);
  }

  remindUnsubmitted(user: AuthUser, cycleId: string, dto: RemindUnsubmittedDto) {
    return this.applications.remindUnsubmittedApplications(user, cycleId, dto);
  }

  getEndSummary(user: AuthUser, cycleId: string) {
    return this.applications.getEndSummary(user, cycleId);
  }

  getCycleProposal(user: AuthUser, cycleId: string) {
    return this.proposalRead.getCycleProposal(user, cycleId);
  }

  submitCycleProposal(user: AuthUser, cycleId: string, dto: SubmitCycleProposalDto) {
    return this.proposals.submitCycleProposal(user, cycleId, dto);
  }

  forwardCycleProposalToRector(user: AuthUser, cycleId: string, dto: ForwardCycleProposalDto) {
    return this.proposals.forwardCycleProposalToRector(user, cycleId, dto);
  }

  decideCycleProposalByRector(user: AuthUser, cycleId: string, dto: DecideCycleProposalDto) {
    return this.proposals.decideCycleProposalByRector(user, cycleId, dto);
  }

  returnCycleProposalResult(user: AuthUser, cycleId: string, dto: ReturnCycleProposalResultDto) {
    return this.proposals.returnCycleProposalResult(user, cycleId, dto);
  }

  publishCycleProposal(user: AuthUser, cycleId: string) {
    return this.proposals.publishCycleProposal(user, cycleId);
  }

  /**
   * Giữ tương thích với spec hiện tại (gọi qua `service as any`).
   * Không dùng trong production — production đi qua các service con.
   */
  private mapCycle(cycle: Record<string, any>) {
    return mapCycle(cycle);
  }

  private lockPaperIntake(cycleId: string, alreadyReceived: boolean, session: ClientSession) {
    return this.paper.lockPaperIntake(cycleId, alreadyReceived, session);
  }
}
