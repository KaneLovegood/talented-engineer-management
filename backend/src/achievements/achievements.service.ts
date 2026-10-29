import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { Readable } from 'node:stream';

import { Injectable, Logger, OnModuleInit, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { type ClientSession, Connection, Model } from 'mongoose';

import type { AuthUser } from '../auth/auth.types';
import { type AuthUserDocument, AuthUserEntity } from '../auth/schemas/auth-user.schema';
import { type StudentDocument, StudentEntity } from '../auth/schemas/student.schema';
import { type AuditLogDocument, AuditLogEntity } from '../database/schemas/audit-log.schema';
import { EnrollmentsService } from '../enrollments/enrollments.service';
import {
  type ProgramEnrollmentDocument,
  ProgramEnrollmentEntity,
} from '../enrollments/schemas/program-enrollment.schema';
import { NotificationsService } from '../notifications/notifications.service';
import { type FacultyDocument, FacultyEntity } from '../programs/schemas/faculty.schema';
import { type MajorDocument, MajorEntity } from '../programs/schemas/major.schema';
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
import { MinioStorageService } from '../storage/minio-storage.service';
import type {
  AchievementAttachmentResponse,
  AchievementEvidenceResponse,
  AchievementSourceFlow,
  AchievementTypeResponse,
  ActiveCycleResponse,
  EvidenceDownload,
  StudentAchievementResponse,
  StudentApplicationResponse,
  UploadedFile,
} from './achievement.types';
import { type EligibilityBlockedReasonCode } from './application-eligibility';
import { type SubmitApplicationPayload } from './application-submission';
import { CreateAchievementDto } from './dto/create-achievement.dto';
import { CreateAchievementTypeDto } from './dto/create-achievement-type.dto';
import type { ReviewAchievementDto } from './dto/review-achievement.dto';
import { SaveApplicationDraftDto } from './dto/save-application-draft.dto';
import type { SubmitApplicationDto } from './dto/submit-application.dto';
import { UpdateAchievementDto } from './dto/update-achievement.dto';
import { UpdateAchievementTypeDto } from './dto/update-achievement-type.dto';
import type {
  ApplicationReviewDecision,
  ScoreBreakdownRowDto,
} from './dto/update-application-decision.dto';
import { assertStudent } from './lib/achievement-utils';
import { assertReviewCanProceed, assertReviewRevisionMatch } from './lib/review-guards';
import {
  type AchievementFileDocument,
  AchievementFileEntity,
} from './schemas/achievement-file.schema';
import {
  type AchievementHistoryDocument,
  AchievementHistoryEntity,
} from './schemas/achievement-history.schema';
import {
  type AchievementTypeDocument,
  AchievementTypeEntity,
} from './schemas/achievement-type.schema';
import { type ApplicationDocument, ApplicationEntity } from './schemas/application.schema';
import {
  type ApplicationAchievementDocument,
  ApplicationAchievementEntity,
} from './schemas/application-achievement.schema';
import {
  type ApplicationStatusTransitionDocument,
  ApplicationStatusTransitionEntity,
  type ApplicationStatusTransitionStatus,
} from './schemas/application-status-transition.schema';
import {
  type ApplicationSubmissionDocument,
  ApplicationSubmissionEntity,
} from './schemas/application-submission.schema';
import { type FileDocument, FileEntity } from './schemas/file.schema';
import {
  type EvaluationCycleDocument,
  EvaluationCycleEntity,
} from './schemas/program-cycle.schema';
import {
  type StudentAchievementDocument,
  StudentAchievementEntity,
} from './schemas/student-achievement.schema';
import {
  type StudentSubmissionLockDocument,
  StudentSubmissionLockEntity,
} from './schemas/student-submission-lock.schema';
import { AchievementAttributesValidatorService } from './services/achievement-attributes-validator.service';
import { AchievementEditPolicyService } from './services/achievement-edit-policy.service';
import { AchievementEvidenceService } from './services/achievement-evidence.service';
import { AchievementFileStorageService } from './services/achievement-file-storage.service';
import { AchievementTypeService } from './services/achievement-type.service';
import { AchievementWarehouseService } from './services/achievement-warehouse.service';
import { ApplicationDraftService } from './services/application-draft.service';
import {
  ApplicationLockService,
  type SubmissionLockOperation,
} from './services/application-lock.service';
import { ApplicationLookupService } from './services/application-lookup.service';
import { ApplicationMaintenanceService } from './services/application-maintenance.service';
import { ApplicationReapplyService } from './services/application-reapply.service';
import { ApplicationSubmitService } from './services/application-submit.service';
import { ApplicationTransitionHistoryService } from './services/application-transition-history.service';
import { ApplicationViewService } from './services/application-view.service';
import { CriteriaAppraisalService } from './services/criteria-appraisal.service';
import { CriteriaAppraisalPageService } from './services/criteria-appraisal-page.service';
import { ReviewAchievementService } from './services/review-achievement.service';
import { ReviewConfirmService } from './services/review-confirm.service';
import { ReviewDecisionService } from './services/review-decision.service';
import { ReviewEnrollService } from './services/review-enroll.service';
import { ReviewScoreService } from './services/review-score.service';
import { type CriterionScoreMode, ReviewScoringService } from './services/review-scoring.service';
import { ReviewUndoService } from './services/review-undo.service';
import { ReviewerApplicationsService } from './services/reviewer-applications.service';
import { ReviewerListEnrichService } from './services/reviewer-list-enrich.service';
import { ReviewerListQueryService } from './services/reviewer-list-query.service';
import { ReviewerScopeService } from './services/reviewer-scope.service';
import { StudentAchievementService } from './services/student-achievement.service';
import { StudentAchievementWriteService } from './services/student-achievement-write.service';
import { StudentApplicationQueryService } from './services/student-application-query.service';
import { SubmissionContentService } from './services/submission-content.service';
import { SubmissionLinesService } from './services/submission-lines.service';
import { SubmissionValidationService } from './services/submission-validation.service';

export type { EvidenceDownload, UploadedFile } from './achievement.types';
export type { CriterionScoreMode } from './services/review-scoring.service';

@Injectable()
export class AchievementsService implements OnModuleInit {
  private readonly logger = new Logger(AchievementsService.name);
  private readonly uploadDirectory: string;
  private readonly isMinio: boolean;

  /**
   * Domain services are composed lazily so tests replacing model mocks on the
   * facade instance keep working: every composition reads the current fields.
   */
  private get achievementTypes(): AchievementTypeService {
    return new AchievementTypeService(
      this.achievementTypeModel,
      this.studentAchievementModel,
      this.attributesValidator,
    );
  }

  private get fileStorage(): AchievementFileStorageService {
    return new AchievementFileStorageService(
      this.configService,
      this.minioStorageService,
      this.fileModel,
      this.achievementFileModel,
      this.applicationModel,
      this.applicationAchievementModel,
    );
  }

  private get studentAchievements(): StudentAchievementService {
    return new StudentAchievementService(
      this.studentAchievementModel,
      this.achievementFileModel,
      this.applicationAchievementModel,
      this.applicationModel,
      this.fileModel,
      this.achievementTypeModel,
      this.achievementTypes,
    );
  }

  private get achievementWrites(): StudentAchievementWriteService {
    return new StudentAchievementWriteService(
      this.studentAchievementModel,
      this.achievementFileModel,
      this.achievementHistoryModel,
      this.fileModel,
      this.connection,
      this.attributesValidator,
      this.editPolicy,
      this.achievementTypes,
      this.studentAchievements,
      this.fileStorage,
      new AchievementWarehouseService(
        this.studentAchievementModel,
        this.studentSubmissionLockModel,
        this.connection,
        this.studentAchievements,
      ),
    );
  }

  private get evidence(): AchievementEvidenceService {
    return new AchievementEvidenceService(
      this.configService,
      this.connection,
      this.editPolicy,
      this.fileModel,
      this.achievementFileModel,
      this.studentAchievementModel,
      this.applicationAchievementModel,
      this.applicationModel,
      this.evaluationCycleModel,
      this.programModel,
      this.minioStorageService,
      this.fileStorage,
      this.studentAchievements,
      this.applicationLocks,
    );
  }

  private get applicationLocks(): ApplicationLockService {
    return new ApplicationLockService(this.studentSubmissionLockModel, this.evaluationCycleModel);
  }

  private get applicationLookups(): ApplicationLookupService {
    return new ApplicationLookupService(
      this.evaluationCycleModel,
      this.applicationModel,
      this.programModel,
      this.programEnrollmentModel,
      this.criterionModel,
      this.connection,
      this.studentModel,
    );
  }

  private get applicationViews(): ApplicationViewService {
    return new ApplicationViewService(
      this.applicationAchievementModel,
      this.evaluationCycleModel,
      this.ruleSetVersionModel,
      this.ruleSetModel,
      this.programModel,
      this.facultyModel,
      this.criterionModel,
      this.programEnrollmentModel,
      this.applicationLookups,
    );
  }

  private get studentApplicationQueries(): StudentApplicationQueryService {
    return new StudentApplicationQueryService(
      this.applicationModel,
      this.evaluationCycleModel,
      this.programModel,
      this.majorModel,
      this.facultyModel,
      this.studentAchievementModel,
      this.achievementTypeModel,
      this.ruleSetModel,
      this.ruleSetVersionModel,
      this.connection,
      this.applicationLookups,
      this.applicationViews,
    );
  }

  private get applicationDrafts(): ApplicationDraftService {
    return new ApplicationDraftService(
      this.applicationModel,
      this.evaluationCycleModel,
      this.studentAchievementModel,
      this.applicationAchievementModel,
      this.achievementFileModel,
      this.fileModel,
      this.connection,
      this.applicationLookups,
      this.applicationLocks,
      this.applicationViews,
    );
  }

  private get submissionLines(): SubmissionLinesService {
    return new SubmissionLinesService(
      this.studentAchievementModel,
      this.achievementFileModel,
      this.fileModel,
      this.applicationAchievementModel,
    );
  }

  private get submissionValidation(): SubmissionValidationService {
    return new SubmissionValidationService(this.achievementFileModel, this.fileModel);
  }

  private get submissionContent(): SubmissionContentService {
    return new SubmissionContentService(
      this.applicationAchievementModel,
      this.applicationModel,
      this.applicationSubmissionModel,
    );
  }

  private get applicationSubmits(): ApplicationSubmitService {
    return new ApplicationSubmitService(
      this.applicationModel,
      this.applicationAchievementModel,
      this.evaluationCycleModel,
      this.ruleSetVersionModel,
      this.connection,
      this.notificationsService,
      this.applicationLookups,
      this.applicationLocks,
      this.submissionLines,
      this.submissionValidation,
      this.applicationViews,
      this.submissionContent,
    );
  }

  private get applicationReapplies(): ApplicationReapplyService {
    return new ApplicationReapplyService(
      this.applicationModel,
      this.applicationAchievementModel,
      this.connection,
      this.applicationLookups,
      this.applicationLocks,
      this.applicationViews,
    );
  }

  private get reviewerScope(): ReviewerScopeService {
    return new ReviewerScopeService(
      this.evaluationCycleModel,
      this.applicationModel,
      this.programModel,
      this.applicationAchievementModel,
      this.criterionModel,
    );
  }

  private get reviewScoring(): ReviewScoringService {
    return new ReviewScoringService(
      this.ruleSetVersionModel,
      this.criterionModel,
      this.applicationModel,
      this.applicationAchievementModel,
    );
  }

  private get transitionHistory(): ApplicationTransitionHistoryService {
    return new ApplicationTransitionHistoryService(
      this.applicationTransitionModel,
      this.auditModel,
    );
  }

  private get reviewerListQuery(): ReviewerListQueryService {
    return new ReviewerListQueryService(
      this.authUserModel,
      this.applicationModel,
      this.reviewerScope,
    );
  }

  private get reviewerListEnrich(): ReviewerListEnrichService {
    return new ReviewerListEnrichService(
      this.authUserModel,
      this.evaluationCycleModel,
      this.programModel,
      this.facultyModel,
      this.applicationAchievementModel,
      this.programEnrollmentModel,
      this.criterionModel,
    );
  }

  private get reviewerApplications(): ReviewerApplicationsService {
    return new ReviewerApplicationsService(
      this.applicationModel,
      this.applicationAchievementModel,
      this.evaluationCycleModel,
      this.authUserModel,
      this.criterionModel,
      this.achievementTypeModel,
      this.reviewerScope,
      this.reviewerListQuery,
      this.reviewerListEnrich,
      this.reviewScoring,
      this.transitionHistory,
    );
  }

  private get appraisalPage(): CriteriaAppraisalPageService {
    return new CriteriaAppraisalPageService(
      this.authUserModel,
      this.applicationModel,
      this.reviewerScope,
    );
  }

  private get criteriaAppraisal(): CriteriaAppraisalService {
    return new CriteriaAppraisalService(
      this.applicationModel,
      this.applicationAchievementModel,
      this.evaluationCycleModel,
      this.authUserModel,
      this.criterionModel,
      this.achievementTypeModel,
      this.ruleSetVersionModel,
      this.reviewerScope,
      this.reviewScoring,
      this.appraisalPage,
    );
  }

  private get reviewScores(): ReviewScoreService {
    return new ReviewScoreService(
      this.applicationModel,
      this.evaluationCycleModel,
      this.criterionModel,
      this.connection,
      this.reviewerScope,
      this.reviewScoring,
      this.applicationLocks,
    );
  }

  private get reviewAchievements(): ReviewAchievementService {
    return new ReviewAchievementService(
      this.applicationModel,
      this.applicationAchievementModel,
      this.evaluationCycleModel,
      this.connection,
      this.reviewerScope,
      this.applicationLocks,
      this.transitionHistory,
    );
  }

  private get reviewDecisions(): ReviewDecisionService {
    return new ReviewDecisionService(
      this.applicationModel,
      this.applicationAchievementModel,
      this.evaluationCycleModel,
      this.criterionModel,
      this.connection,
      this.notificationsService,
      this.reviewerScope,
      this.reviewScoring,
      this.applicationLocks,
      this.transitionHistory,
      this.reviewerApplications,
    );
  }

  private get reviewConfirms(): ReviewConfirmService {
    return new ReviewConfirmService(
      this.applicationModel,
      this.evaluationCycleModel,
      this.programEnrollmentModel,
      this.connection,
      this.enrollmentsService,
      this.reviewerScope,
      this.applicationLocks,
      this.transitionHistory,
      this.reviewerApplications,
    );
  }

  private get reviewUndos(): ReviewUndoService {
    return new ReviewUndoService(
      this.applicationModel,
      this.evaluationCycleModel,
      this.applicationTransitionModel,
      this.programEnrollmentModel,
      this.connection,
      this.enrollmentsService,
      this.reviewerScope,
      this.applicationLocks,
      this.transitionHistory,
      this.reviewerApplications,
    );
  }

  private get reviewEnrolls(): ReviewEnrollService {
    return new ReviewEnrollService(
      this.applicationModel,
      this.evaluationCycleModel,
      this.connection,
      this.enrollmentsService,
      this.reviewerScope,
      this.applicationLocks,
      this.transitionHistory,
    );
  }

  private get maintenance(): ApplicationMaintenanceService {
    return new ApplicationMaintenanceService(
      this.applicationModel,
      this.applicationAchievementModel,
      this.connection,
    );
  }

  constructor(
    @InjectConnection() private readonly connection: Connection,
    @InjectModel(AchievementTypeEntity.name)
    private readonly achievementTypeModel: Model<AchievementTypeDocument>,
    @InjectModel(StudentAchievementEntity.name)
    private readonly studentAchievementModel: Model<StudentAchievementDocument>,
    @InjectModel(FileEntity.name)
    private readonly fileModel: Model<FileDocument>,
    @InjectModel(AchievementFileEntity.name)
    private readonly achievementFileModel: Model<AchievementFileDocument>,
    @InjectModel(AchievementHistoryEntity.name)
    private readonly achievementHistoryModel: Model<AchievementHistoryDocument>,
    @InjectModel(ApplicationEntity.name)
    private readonly applicationModel: Model<ApplicationDocument>,
    @InjectModel(ApplicationAchievementEntity.name)
    private readonly applicationAchievementModel: Model<ApplicationAchievementDocument>,
    @InjectModel(ApplicationSubmissionEntity.name)
    private readonly applicationSubmissionModel: Model<ApplicationSubmissionDocument>,
    @InjectModel(StudentSubmissionLockEntity.name)
    private readonly studentSubmissionLockModel: Model<StudentSubmissionLockDocument>,
    @InjectModel(ApplicationStatusTransitionEntity.name)
    private readonly applicationTransitionModel: Model<ApplicationStatusTransitionDocument>,
    @InjectModel(EvaluationCycleEntity.name)
    private readonly evaluationCycleModel: Model<EvaluationCycleDocument>,
    @InjectModel(ProgramEntity.name)
    private readonly programModel: Model<ProgramDocument>,
    @InjectModel(EvaluationCriterionEntity.name)
    private readonly criterionModel: Model<EvaluationCriterionDocument>,
    @InjectModel(ScoringRuleSetEntity.name)
    private readonly ruleSetModel: Model<ScoringRuleSetDocument>,
    @InjectModel(ScoringRuleSetVersionEntity.name)
    private readonly ruleSetVersionModel: Model<ScoringRuleSetVersionDocument>,
    private readonly attributesValidator: AchievementAttributesValidatorService,
    private readonly editPolicy: AchievementEditPolicyService,
    private readonly minioStorageService: MinioStorageService,
    private readonly configService: ConfigService,
    @InjectModel(AuthUserEntity.name)
    private readonly authUserModel: Model<AuthUserDocument>,
    @InjectModel(FacultyEntity.name)
    private readonly facultyModel: Model<FacultyDocument>,
    @InjectModel(MajorEntity.name)
    private readonly majorModel: Model<MajorDocument>,
    @InjectModel(AuditLogEntity.name)
    private readonly auditModel: Model<AuditLogDocument>,
    @InjectModel(ProgramEnrollmentEntity.name)
    private readonly programEnrollmentModel: Model<ProgramEnrollmentDocument>,
    private readonly notificationsService: NotificationsService,
    private readonly enrollmentsService: EnrollmentsService,
    @Optional()
    @InjectModel(StudentEntity.name)
    private readonly studentModel?: Model<StudentDocument>,
  ) {
    this.uploadDirectory =
      this.configService.get<string>('ACHIEVEMENT_UPLOAD_DIR') ??
      join(process.cwd(), 'uploads', 'achievements');
    this.isMinio =
      (this.configService.get<string>('STORAGE_PROVIDER') ?? 'local').toLowerCase() === 'minio';
  }

  async onModuleInit(): Promise<void> {
    await mkdir(this.uploadDirectory, { recursive: true });
    await this.achievementTypes.seedDefaultTypes();
    await this.maintenance.onModuleInit();
  }

  async listTypes(user: AuthUser): Promise<AchievementTypeResponse[]> {
    return this.achievementTypes.listTypes(user);
  }

  async listMine(user: AuthUser): Promise<StudentAchievementResponse[]> {
    return this.studentAchievements.listMine(user);
  }

  async getMineById(user: AuthUser, id: string): Promise<StudentAchievementResponse> {
    return this.studentAchievements.getMineById(user, id);
  }

  async storeAttachment(
    user: AuthUser,
    uploadedFile: UploadedFile,
  ): Promise<AchievementAttachmentResponse> {
    return this.fileStorage.storeAttachment(user, uploadedFile);
  }

  async getOwnedAttachmentDownload(
    user: AuthUser,
    attachmentId: string,
  ): Promise<EvidenceDownload> {
    return this.evidence.getOwnedAttachmentDownload(user, attachmentId);
  }

  private async resolveStudentCohort(user: AuthUser): Promise<string | null> {
    return this.applicationLookups.resolveStudentCohort(user);
  }

  async getAdmissionCycles(user: AuthUser): Promise<ActiveCycleResponse[]> {
    return this.studentApplicationQueries.getAdmissionCycles(user);
  }

  async getAdmissionCycle(user: AuthUser, cycleId: string): Promise<ActiveCycleResponse> {
    return this.studentApplicationQueries.getAdmissionCycle(user, cycleId);
  }

  async getMyApplications(user: AuthUser): Promise<StudentApplicationResponse[]> {
    return this.studentApplicationQueries.getMyApplications(user);
  }

  async getMyApplication(user: AuthUser, cycleId: string): Promise<StudentApplicationResponse> {
    return this.studentApplicationQueries.getMyApplication(user, cycleId);
  }

  /**
   * Opens one exact record for history, including a rejected attempt that is no
   * longer current. Ownership is checked against the application id as well as the
   * student id, so a guessed id cannot reach another student's profile.
   */
  async getMyApplicationById(
    user: AuthUser,
    applicationId: string,
  ): Promise<StudentApplicationResponse> {
    return this.studentApplicationQueries.getMyApplicationById(user, applicationId);
  }

  async saveApplicationDraft(
    user: AuthUser,
    cycleId: string,
    dto: SaveApplicationDraftDto,
  ): Promise<StudentApplicationResponse> {
    return this.applicationDrafts.saveApplicationDraft(user, cycleId, dto);
  }

  async submitApplication(
    user: AuthUser,
    cycleId: string,
    dto: SubmitApplicationDto | SubmitApplicationPayload = {},
  ): Promise<StudentApplicationResponse> {
    return this.applicationSubmits.submitApplication(user, cycleId, dto);
  }

  async withdrawApplication(user: AuthUser, cycleId: string): Promise<null> {
    return this.applicationReapplies.withdrawApplication(user, cycleId);
  }

  /**
   * "Xét tuyển lại" never reopens a rejected record. It copies the editable data
   * into a new draft with the next attempt number, so the rejected record keeps
   * its result, review notes, evidence, scores and submission time. One
   * re-application per cycle is allowed.
   */
  async reapplyApplication(user: AuthUser, cycleId: string): Promise<StudentApplicationResponse> {
    return this.applicationReapplies.reapplyApplication(user, cycleId);
  }

  async create(user: AuthUser, dto: CreateAchievementDto): Promise<StudentAchievementResponse> {
    return this.achievementWrites.create(user, dto);
  }

  async createSubmitted(
    user: AuthUser,
    dto: CreateAchievementDto,
    options: {
      attachmentId: string;
      sourceFlow?: AchievementSourceFlow;
      aiJobId?: string | null;
    },
  ): Promise<StudentAchievementResponse> {
    return this.achievementWrites.createSubmitted(user, dto, options);
  }

  async update(
    user: AuthUser,
    id: string,
    dto: UpdateAchievementDto,
  ): Promise<StudentAchievementResponse> {
    return this.achievementWrites.update(user, id, dto);
  }

  async remove(user: AuthUser, id: string): Promise<null> {
    return this.achievementWrites.remove(user, id);
  }

  async submit(user: AuthUser, id: string): Promise<StudentAchievementResponse> {
    return this.achievementWrites.submit(user, id);
  }

  async uploadEvidence(
    user: AuthUser,
    achievementId: string,
    documentType: string,
    uploadedFile: UploadedFile | undefined,
  ): Promise<AchievementEvidenceResponse> {
    return this.evidence.uploadEvidence(user, achievementId, documentType, uploadedFile);
  }

  async deleteEvidence(user: AuthUser, fileId: string): Promise<null> {
    return this.evidence.deleteEvidence(user, fileId);
  }

  async getEvidenceDownload(user: AuthUser, fileId: string): Promise<EvidenceDownload> {
    return this.evidence.getEvidenceDownload(user, fileId);
  }

  private assertStudent(user: AuthUser): void {
    assertStudent(user);
  }

  async getApplicationFormPrefill(user: AuthUser, cycleId: string) {
    return this.studentApplicationQueries.getApplicationFormPrefill(user, cycleId);
  }

  async loadCycleForStudent(
    user: AuthUser,
    cycleId: string,
    options?: {
      allowSupplement?: boolean;
      checkUniqueActiveProgramApplication?: boolean;
      allowClosed?: boolean;
    },
  ): Promise<EvaluationCycleDocument> {
    return this.applicationLookups.loadCycleForStudent(user, cycleId, options);
  }

  private async getCycleCriteria(cycle: EvaluationCycleDocument) {
    return this.applicationLookups.getCycleCriteria(cycle);
  }

  /**
   * The attempt the student is working on: the highest attempt number inside the
   * cycle. Deliberately not ordered by updatedAt, because a historical record can
   * be touched by unrelated work.
   */
  private async findCurrentApplication(
    cycleId: string,
    studentId: string,
    options?: { select?: Record<string, 1>; session?: ClientSession },
  ) {
    return this.applicationLookups.findCurrentApplication(cycleId, studentId, options);
  }

  /**
   * A record can be corrected while it is a draft, while a supplement is awaited,
   * while it is submitted and awaiting review, or while it holds a decision that
   * is still reopenable (approved / needs-supplement / rejected) inside a
   * running cycle. A confirmed record (class assigned / continued / completed)
   * never re-enters editing.
   */
  private isApplicationEditable(application: {
    requiresCriteriaResubmission?: boolean;
    status: string;
  }) {
    return this.applicationLookups.isApplicationEditable(application);
  }

  /**
   * Phân lớp KSTN hiện hành của sinh viên: enrollment ACTIVE có classId trỏ tới
   * lớp còn tồn tại trong database. Không dùng lastClassId, lịch sử từng xếp
   * lớp hay application.status. Dữ liệu lịch sử không nhất
   * quán (classId trỏ lớp đã xóa) không được coi là phân lớp hiện hành và được
   * báo trong migration dry-run để xử lý theo nguồn phân lớp chuẩn.
   */
  private async findCurrentClassAssignment(
    studentId: string,
    session?: ClientSession,
  ): Promise<{ classId: string; enrollmentId: string; programId: string } | null> {
    return this.applicationLookups.findCurrentClassAssignment(studentId, session);
  }

  /**
   * Tuần tự hóa thao tác nộp ADMISSION và xếp lớp theo studentId trong
   * transaction (tái sử dụng khóa nếu đã có). Chỉ đọc enrollment trong
   * transaction không đủ chống hai thao tác đồng thời ở hai đợt khác nhau.
   */
  private async lockStudentSubmission(studentId: string, session: ClientSession): Promise<void> {
    return this.applicationLocks.lockStudentSubmission(studentId, session);
  }

  /**
   * Capability hiển thị cho frontend: quyền sửa/nộp do backend tính, tách
   * quyền đọc lịch sử khỏi quyền ghi.
   */
  private async resolveStudentCapability(
    user: AuthUser,
    cycle: { _id: string; programId: string; status: string; type: string },
    application: { status: string } | null,
    program: { facultyCode?: string | null; majorCode: string } | null,
  ): Promise<{
    blockedReasonCode: EligibilityBlockedReasonCode | null;
    canEdit: boolean;
    canSubmit: boolean;
  }> {
    return this.applicationLookups.resolveStudentCapability(user, cycle, application, program);
  }

  /**
   * Revision hiện tại của hồ sơ đã nộp, cùng quyền với detail. Kênh phát hiện
   * bản mới cho màn hình duyệt, không phụ thuộc gửi notification thành công.
   */
  async getApplicationRevision(
    user: AuthUser,
    id: string,
  ): Promise<{ reviewRevision: number; submissionRevision: number; submittedAt: string | null }> {
    return this.reviewerApplications.getApplicationRevision(user, id);
  }

  private async mapApplication(
    application: Record<string, any>,
    options?: { user?: AuthUser },
  ): Promise<StudentApplicationResponse> {
    return this.applicationViews.mapApplication(application, options);
  }

  private async mapActiveCycle(
    cycle: EvaluationCycleDocument,
    profile: Record<string, any>,
    ruleSet?: Record<string, any> | null,
    version?: Record<string, any> | null,
  ): Promise<ActiveCycleResponse> {
    return this.applicationViews.mapActiveCycle(cycle, profile, ruleSet, version);
  }

  async removeUnreferencedFiles(fileIds: string[]): Promise<void> {
    return this.fileStorage.removeUnreferencedFiles(fileIds);
  }

  private async removeUnreferencedFile(fileId: string): Promise<void> {
    return this.fileStorage.removeUnreferencedFile(fileId);
  }

  private async resolveFileStream(file: {
    storageKey: string;
    storageProvider?: string;
  }): Promise<Readable> {
    return this.fileStorage.resolveFileStream(file);
  }

  private async detectMimeType(path: string, originalName?: string): Promise<string> {
    return this.fileStorage.detectMimeType(path, originalName);
  }

  private async calculateChecksum(path: string): Promise<string> {
    return this.fileStorage.calculateChecksum(path);
  }

  private async moveFile(source: string, destination: string): Promise<void> {
    return this.fileStorage.moveFile(source, destination);
  }

  private async safeUnlink(path: string): Promise<void> {
    return this.fileStorage.safeUnlink(path);
  }

  async getTypeById(user: AuthUser, id: string): Promise<AchievementTypeResponse> {
    return this.achievementTypes.getTypeById(user, id);
  }

  async createType(
    user: AuthUser,
    dto: CreateAchievementTypeDto,
  ): Promise<AchievementTypeResponse> {
    return this.achievementTypes.createType(user, dto);
  }

  async updateType(
    user: AuthUser,
    id: string,
    dto: UpdateAchievementTypeDto,
  ): Promise<AchievementTypeResponse> {
    return this.achievementTypes.updateType(user, id, dto);
  }

  async publishTypeSchema(user: AuthUser, id: string): Promise<AchievementTypeResponse> {
    return this.achievementTypes.publishTypeSchema(user, id);
  }

  async deleteType(user: AuthUser, id: string): Promise<{ success: boolean; message: string }> {
    return this.achievementTypes.deleteType(user, id);
  }

  async listApplicationsForReviewer(
    user: AuthUser,
    query: {
      programId?: string;
      cycleId?: string;
      status?: string;
      q?: string;
      submissionMethod?: string;
      sortBy?: string;
      order?: string;
      limit?: number;
      cursor?: string;
      decisionGroup?: string;
      criterionCode?: string;
      criterionStatus?: string;
    },
  ): Promise<any[] | { items: any[]; nextCursor: string | null; hasMore: boolean; total: number }> {
    return this.reviewerApplications.listApplicationsForReviewer(user, query);
  }

  /**
   * Thống kê nhẹ số lượng hồ sơ cho dashboard: chỉ chạy count/group trên DB
   * (dùng index sẵn có), không tải danh sách hồ sơ về client.
   */
  async getReviewerApplicationStats(
    user: AuthUser,
    query: { programId?: string; cycleId?: string },
  ): Promise<{
    total: number;
    byStatus: Record<string, number>;
    byCycle: Array<{ cycleId: string; count: number }>;
  }> {
    return this.reviewerScope.getReviewerApplicationStats(user, query);
  }

  async getApplicationDetails(user: AuthUser, id: string): Promise<any> {
    return this.reviewerApplications.getApplicationDetails(user, id);
  }

  async getCriteriaAppraisalForReviewer(
    user: AuthUser,
    cycleId: string,
    applicationIds?: string[],
    pageQuery?: {
      q?: string;
      reviewStatus?: string;
      sortBy?: string;
      order?: string;
      limit?: number;
      cursor?: string;
      criterionCode?: string;
    },
  ): Promise<any> {
    return this.criteriaAppraisal.getCriteriaAppraisalForReviewer(
      user,
      cycleId,
      applicationIds,
      pageQuery,
    );
  }

  async updateSingleCriterionScore(
    user: AuthUser,
    applicationId: string,
    criterionCode: string,
    dto: { score?: number; isAutoScored: boolean },
  ): Promise<any> {
    return this.reviewScores.updateSingleCriterionScore(user, applicationId, criterionCode, dto);
  }

  async updateAchievementReviewStatus(
    user: AuthUser,
    id: string,
    achievementId: string,
    dto: ReviewAchievementDto & {
      status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'NEEDS_SUPPLEMENT';
      comment?: string;
    },
  ): Promise<any> {
    return this.reviewAchievements.updateAchievementReviewStatus(user, id, achievementId, dto);
  }

  /**
   * Guard chống ghi đè khi giảng viên duyệt/chốt trên bản cũ: so revision
   * client đã xem với revision hiện tại, trả 409 khi dữ liệu cũ.
   */
  private assertReviewRevisionMatch(
    application: Record<string, any>,
    expected: { expectedReviewRevision?: number; expectedSubmissionRevision?: number },
  ): void {
    assertReviewRevisionMatch(application, expected);
  }

  async updateApplicationStatus(
    user: AuthUser,
    id: string,
    dto: {
      status: ApplicationReviewDecision;
      reason?: string;
      decisionReason?: string;
      /** @deprecated Legacy alias, use `totalScore`. */
      score?: number;
      /** Canonical total score, service resolves `totalScore ?? score`. */
      totalScore?: number;
      scoreBreakdown?: ScoreBreakdownRowDto[];
      expectedSubmissionRevision?: number;
      expectedReviewRevision?: number;
    },
  ): Promise<any> {
    return this.reviewDecisions.updateApplicationStatus(user, id, dto);
  }

  private snapshotApplicationState(app: {
    decisionEffect?: unknown;
    decisionReason?: string | null;
    enrollmentId?: string | null;
    scoreBreakdown?: unknown;
    status: string;
    outcomeStatus?: string | null;
    totalScore?: unknown;
  }): Record<string, unknown> {
    return this.transitionHistory.snapshotApplicationState(app);
  }

  private async recordApplicationTransition(
    input: {
      action: 'BASELINE' | 'DECISION' | 'CONFIRM_OUTCOME' | 'UNASSIGN_CLASS' | 'UNDO';
      actorUserId?: string | null;
      applicationId: string;
      applicationVersion?: number | null;
      fromStatus: ApplicationStatusTransitionStatus;
      reason?: string | null;
      revertsTransitionId?: string | null;
      snapshot?: Record<string, unknown>;
      toStatus: ApplicationStatusTransitionStatus;
    },
    session?: ClientSession,
  ) {
    return this.transitionHistory.recordApplicationTransition(input, session);
  }

  /**
   * Thao tác mới nhất còn hiệu lực của hồ sơ (bỏ qua BASELINE và các bản ghi
   * UNDO). Sau mỗi lần hoàn tác, thao tác trước đó tự trở thành đối tượng
   * hoàn tác tiếp theo nếu trạng thái và dữ liệu phụ thuộc vẫn khớp.
   */
  private async getUndoableTransition(
    applicationId: string,
    session?: ClientSession,
  ): Promise<ApplicationStatusTransitionDocument | null> {
    return this.transitionHistory.getUndoableTransition(applicationId, session);
  }

  private presentUndoableTransition(
    transition: ApplicationStatusTransitionDocument | null,
  ): Record<string, unknown> | null {
    return this.transitionHistory.presentUndoableTransition(transition);
  }

  /**
   * Bước xác nhận riêng sau APPROVED theo loại đợt: xét tuyển thì xếp lớp
   * (CLASS_ASSIGNED), tiếp tục học thì ghi progression (CONTINUED), hoàn
   * thành thì chuyển enrollment sang COMPLETED. Hồ sơ, enrollment,
   * progression và lịch sử chuyển trạng thái nằm cùng một transaction;
   * thông báo chỉ gửi sau commit.
   */
  async confirmApplicationOutcome(user: AuthUser, id: string): Promise<any> {
    return this.reviewConfirms.confirmApplicationOutcome(user, id);
  }

  /**
   * Xác nhận xếp lớp cho đợt xét tuyển: ghi danh + phân lớp (tái dùng logic
   * "Cho vào lớp"), cập nhật CLASS_ASSIGNED, enrollmentId và liên kết
   * admissionApplicationId trong cùng transaction.
   *
   * Tái trúng tuyển sau khi bị loại: enrollment REMOVED cũ giữ nguyên lịch sử,
   * tạo enrollment ACTIVE mới liên kết hồ sơ/đợt mới; nếu đang có enrollment
   * ACTIVE chưa có lớp thì tái sử dụng enrollment đó (ghi lịch sử nguồn tuyển
   * sinh trước khi cập nhật liên kết). Bảo đảm một enrollment ACTIVE cho mỗi
   * student/program (unique index) và kiểm tra sức chứa lớp trong transaction.
   */

  /**
   * Hoàn tác thao tác mới nhất còn hiệu lực của hồ sơ: khôi phục đúng trạng
   * thái trước thao tác (không cố định về APPROVED) cùng kết quả, điểm,
   * enrollment và progression liên quan. Lý do tùy chọn, lịch sử luôn ghi.
   *
   * Chặn 409 khi sinh viên đã nộp bổ sung, có lần nộp mới hoặc có quyết định
   * tiếp theo phụ thuộc (trạng thái hiện tại lệch khỏi trạng thái sau thao
   * tác, hoặc dữ liệu phụ thuộc đã đổi); không ghi đè dữ liệu mới.
   */
  async undoApplicationTransition(
    user: AuthUser,
    id: string,
    dto?: { reason?: string; transitionId?: string },
  ): Promise<any> {
    return this.reviewUndos.undoApplicationTransition(user, id, dto);
  }

  /**
   * Cho sinh viên đã duyệt đạt vào lớp (ghi danh + phân lớp). Duyệt đạt không
   * tự ghi danh nữa nên bước này chạy riêng theo nút "Cho vào lớp".
   */
  async enrollApplication(user: AuthUser, id: string): Promise<any> {
    return this.reviewEnrolls.enrollApplication(user, id);
  }

  private async calculateCriterionScores(
    applicationId: string,
    versionId: string,
    mode: CriterionScoreMode,
    options?: {
      app?: any;
      criteria?: any[];
      achievements?: any[];
      policy?: 'LEGACY' | 'SUBMITTED_ONLY';
    },
  ): Promise<any[]> {
    return this.reviewScoring.calculateCriterionScores(applicationId, versionId, mode, options);
  }

  /**
   * Guard cho cán bộ: đợt chưa mở (DRAFT hoặc chưa tới ngày nhận hồ sơ) thì
   * không được xử lý; hết hạn hoặc ENDED không chặn duyệt, xác nhận, hoàn tác.
   */
  private assertReviewCanProceed(
    application: ApplicationDocument,
    cycle: EvaluationCycleDocument,
    allowFinalDecision = false,
  ): void {
    assertReviewCanProceed(application, cycle, allowFinalDecision);
  }

  private async canReviewProgram(user: AuthUser, programId: string): Promise<boolean> {
    return this.reviewerScope.canReviewProgram(user, programId);
  }

  /**
   * Khóa chu trình cho thao tác của cán bộ trong transaction: đợt đã mở
   * (không phải DRAFT, đã tới ngày nhận hồ sơ) thì khóa được kể cả khi đã
   * hết hạn hoặc ENDED. Sinh viên dùng lockCycleSubmission chặt hơn.
   */
  private async lockCycleReview(cycleId: string, session: ClientSession): Promise<void> {
    return this.applicationLocks.lockCycleReview(cycleId, session);
  }

  private async readCycleReviewRevision(
    cycleId: string,
    session: ClientSession,
  ): Promise<number | null> {
    return this.applicationLocks.readCycleReviewRevision(cycleId, session);
  }

  /**
   * The gate every student write passes through inside its transaction.
   * - Hồ sơ mới (nộp lần đầu, lưu nháp khi chưa từng nộp thành công, nộp lại
   *   sau từ chối tạo lượt mới): chỉ khi đợt đang mở nhận hồ sơ. Đợt ENDED
   *   không nhận mới nữa.
   * - Nộp lại / bổ sung minh chứng của hồ sơ đã từng nộp thành công: đợt ENDED
   *   vẫn cho qua để giảng viên duyệt tiếp.
   * A paused intake only blocks a first submission, decided by the submission evidence and
   * not by the operation the caller believes it is performing.
   */
  private async lockCycleSubmission(
    cycleId: string,
    lock: { hasSubmittedSuccessfully: boolean; operation: SubmissionLockOperation },
    session: ClientSession,
  ): Promise<void> {
    return this.applicationLocks.lockCycleSubmission(cycleId, lock, session);
  }

  private async createSystemAdminReviewAudit(
    user: AuthUser,
    input: {
      action: string;
      afterState: Record<string, unknown>;
      beforeState: Record<string, unknown>;
      entityId: string;
      entityType: string;
      metadata?: Record<string, unknown>;
    },
    session?: ClientSession,
  ): Promise<void> {
    return this.transitionHistory.createSystemAdminReviewAudit(user, input, session);
  }

  /**
   * Reconciles embedded applications.attachedAchievements with legacy application_achievements collection.
   * Delegates to ApplicationMaintenanceService (authoritative implementation).
   */
  async reconcileApplicationAttachedAchievements(
    options: {
      cycleId?: string;
      dryRun?: boolean;
      limit?: number;
    } = { dryRun: true },
  ): Promise<{
    authoritativeSource: string;
    totalApplicationsChecked: number;
    inSyncCount: number;
    driftedCount: number;
    repairedCount: number;
    discrepancies: Array<{
      applicationId: string;
      issue: string;
      attachedCount: number;
      legacyCount: number;
    }>;
  }> {
    return this.maintenance.reconcileApplicationAttachedAchievements(options);
  }
}
