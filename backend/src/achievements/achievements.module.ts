import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { AuthModule } from '../auth/auth.module';
import { AuthUserEntity, AuthUserSchema } from '../auth/schemas/auth-user.schema';
import { StudentEntity, StudentSchema } from '../auth/schemas/student.schema';
import { AuditLogEntity, AuditLogSchema } from '../database/schemas/audit-log.schema';
import { EnrollmentsModule } from '../enrollments/enrollments.module';
import {
  ProgramEnrollmentEntity,
  ProgramEnrollmentSchema,
} from '../enrollments/schemas/program-enrollment.schema';
import { NotificationsModule } from '../notifications/notifications.module';
import { FacultyEntity, FacultySchema } from '../programs/schemas/faculty.schema';
import { MajorEntity, MajorSchema } from '../programs/schemas/major.schema';
import { ProgramEntity, ProgramSchema } from '../programs/schemas/program.schema';
import {
  EvaluationCriterionEntity,
  EvaluationCriterionSchema,
} from '../scoring/schemas/scoring-criteria.schema';
import { ScoringRuleSetEntity, ScoringRuleSetSchema } from '../scoring/schemas/scoring-set.schema';
import {
  ScoringRuleSetVersionEntity,
  ScoringRuleSetVersionSchema,
} from '../scoring/schemas/scoring-set-version.schema';
import { AchievementEvidenceController } from './achievement-evidence.controller';
import { AchievementTypesController } from './achievement-types.controller';
import { AchievementWarehouseController } from './achievement-warehouse.controller';
import { AchievementsController } from './achievements.controller';
import { AttachmentsController } from './attachments.controller';
import { CriterionDeclarationsController } from './criterion-declarations.controller';
import { ReviewerApplicationsController } from './reviewer-applications.controller';
import { AchievementFileEntity, AchievementFileSchema } from './schemas/achievement-file.schema';
import {
  AchievementHistoryEntity,
  AchievementHistorySchema,
} from './schemas/achievement-history.schema';
import { AchievementTypeEntity, AchievementTypeSchema } from './schemas/achievement-type.schema';
import { ApplicationEntity, ApplicationSchema } from './schemas/application.schema';
import {
  ApplicationAchievementEntity,
  ApplicationAchievementSchema,
} from './schemas/application-achievement.schema';
import {
  ApplicationStatusTransitionEntity,
  ApplicationStatusTransitionSchema,
} from './schemas/application-status-transition.schema';
import {
  ApplicationSubmissionEntity,
  ApplicationSubmissionSchema,
} from './schemas/application-submission.schema';
import { FileEntity, FileSchema } from './schemas/file.schema';
import { EvaluationCycleEntity, EvaluationCycleSchema } from './schemas/program-cycle.schema';
import {
  StudentAchievementEntity,
  StudentAchievementSchema,
} from './schemas/student-achievement.schema';
import {
  StudentSubmissionLockEntity,
  StudentSubmissionLockSchema,
} from './schemas/student-submission-lock.schema';
import { AchievementAttributesValidatorService } from './services/achievement-attributes-validator.service';
import { AchievementEditPolicyService } from './services/achievement-edit-policy.service';
import { AchievementEvidenceService } from './services/achievement-evidence.service';
import { AchievementFileStorageService } from './services/achievement-file-storage.service';
import { AchievementTypeService } from './services/achievement-type.service';
import { AchievementWarehouseService } from './services/achievement-warehouse.service';
import { ApplicationDraftService } from './services/application-draft.service';
import { ApplicationLockService } from './services/application-lock.service';
import { ApplicationLookupService } from './services/application-lookup.service';
import { ApplicationMaintenanceService } from './services/application-maintenance.service';
import { ApplicationReapplyService } from './services/application-reapply.service';
import { ApplicationSubmitService } from './services/application-submit.service';
import { ApplicationTransitionHistoryService } from './services/application-transition-history.service';
import { ApplicationViewService } from './services/application-view.service';
import { CriteriaAppraisalService } from './services/criteria-appraisal.service';
import { CriteriaAppraisalPageService } from './services/criteria-appraisal-page.service';
import { CriterionDeclarationService } from './services/criterion-declaration.service';
import { ReviewAchievementService } from './services/review-achievement.service';
import { ReviewConfirmService } from './services/review-confirm.service';
import { ReviewDecisionService } from './services/review-decision.service';
import { ReviewEnrollService } from './services/review-enroll.service';
import { ReviewScoreService } from './services/review-score.service';
import { ReviewScoringService } from './services/review-scoring.service';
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
import { StudentApplicationsController } from './student-applications.controller';

@Module({
  imports: [
    AuthModule,
    NotificationsModule,
    EnrollmentsModule,
    MongooseModule.forFeature([
      { name: AchievementTypeEntity.name, schema: AchievementTypeSchema },
      { name: StudentAchievementEntity.name, schema: StudentAchievementSchema },
      { name: FileEntity.name, schema: FileSchema },
      { name: AchievementFileEntity.name, schema: AchievementFileSchema },
      { name: AchievementHistoryEntity.name, schema: AchievementHistorySchema },
      { name: ApplicationEntity.name, schema: ApplicationSchema },
      { name: ApplicationStatusTransitionEntity.name, schema: ApplicationStatusTransitionSchema },
      { name: ApplicationAchievementEntity.name, schema: ApplicationAchievementSchema },
      { name: ApplicationSubmissionEntity.name, schema: ApplicationSubmissionSchema },
      { name: StudentSubmissionLockEntity.name, schema: StudentSubmissionLockSchema },
      { name: EvaluationCycleEntity.name, schema: EvaluationCycleSchema },
      { name: EvaluationCriterionEntity.name, schema: EvaluationCriterionSchema },
      { name: ScoringRuleSetEntity.name, schema: ScoringRuleSetSchema },
      { name: ScoringRuleSetVersionEntity.name, schema: ScoringRuleSetVersionSchema },
      { name: ProgramEntity.name, schema: ProgramSchema },
      { name: ProgramEnrollmentEntity.name, schema: ProgramEnrollmentSchema },
      { name: FacultyEntity.name, schema: FacultySchema },
      { name: MajorEntity.name, schema: MajorSchema },
      { name: AuthUserEntity.name, schema: AuthUserSchema },
      { name: StudentEntity.name, schema: StudentSchema },
      { name: AuditLogEntity.name, schema: AuditLogSchema },
    ]),
  ],
  controllers: [
    AchievementWarehouseController,
    CriterionDeclarationsController,
    AchievementTypesController,
    AchievementsController,
    AttachmentsController,
    AchievementEvidenceController,
    StudentApplicationsController,
    ReviewerApplicationsController,
  ],
  providers: [
    AchievementWarehouseService,
    CriterionDeclarationService,
    AchievementAttributesValidatorService,
    AchievementEditPolicyService,
    AchievementTypeService,
    AchievementFileStorageService,
    StudentAchievementService,
    StudentAchievementWriteService,
    AchievementEvidenceService,
    ApplicationLookupService,
    ApplicationLockService,
    ApplicationViewService,
    StudentApplicationQueryService,
    ApplicationDraftService,
    ApplicationSubmitService,
    ApplicationReapplyService,
    SubmissionLinesService,
    SubmissionValidationService,
    SubmissionContentService,
    ReviewerScopeService,
    ReviewScoringService,
    ApplicationTransitionHistoryService,
    ReviewerListQueryService,
    ReviewerListEnrichService,
    ReviewerApplicationsService,
    CriteriaAppraisalPageService,
    CriteriaAppraisalService,
    ReviewScoreService,
    ReviewAchievementService,
    ReviewDecisionService,
    ReviewConfirmService,
    ReviewEnrollService,
    ReviewUndoService,
    ApplicationMaintenanceService,
  ],
  exports: [
    AchievementTypeService,
    AchievementFileStorageService,
    StudentAchievementService,
    StudentAchievementWriteService,
    AchievementEvidenceService,
    ApplicationLookupService,
    ApplicationLockService,
    ApplicationViewService,
    StudentApplicationQueryService,
    ApplicationDraftService,
    ApplicationSubmitService,
    ApplicationReapplyService,
    ReviewerScopeService,
    ReviewScoringService,
    ReviewerApplicationsService,
    CriteriaAppraisalService,
    ReviewScoreService,
    ReviewAchievementService,
    ReviewDecisionService,
    ReviewConfirmService,
    ReviewEnrollService,
    ReviewUndoService,
    ApplicationMaintenanceService,
  ],
})
export class AchievementsModule {}
