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
import { ExtractionModule } from '../extraction/extraction.module';
import {
  ClassificationDecisionEntity,
  ClassificationDecisionSchema,
} from '../extraction/schemas/classification-decision.schema';
import {
  ExtractionJobEntity,
  ExtractionJobSchema,
} from '../extraction/schemas/extraction-job.schema';
import {
  ExtractionResultEntity,
  ExtractionResultSchema,
} from '../extraction/schemas/extraction-result.schema';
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
import { AchievementsController } from './achievements.controller';
import { AchievementsService } from './achievements.service';
import { AiAchievementIntakeController } from './ai-intake/ai-achievement-intake.controller';
import {
  ACHIEVEMENT_INTAKE_GATEWAY,
  AI_INTAKE_STORE,
  AiAchievementIntakeService,
  EXTRACTION_DISPATCH_GATEWAY,
} from './ai-intake/ai-achievement-intake.service';
import { MongooseAiIntakeStore } from './ai-intake/mongoose-ai-intake.store';
import { RabbitMqExtractionDispatcher } from './ai-intake/rabbitmq-extraction-dispatcher';
import { AttachmentsController } from './attachments.controller';
import { LanguageNormalizationController } from './language-normalization.controller';
import { ReviewerApplicationsController } from './reviewer-applications.controller';
import { AchievementFileEntity, AchievementFileSchema } from './schemas/achievement-file.schema';
import {
  AchievementHistoryEntity,
  AchievementHistorySchema,
} from './schemas/achievement-history.schema';
import {
  AchievementIntakeBatchEntity,
  AchievementIntakeBatchSchema,
} from './schemas/achievement-intake-batch.schema';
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
import { LanguageEntity, LanguageSchema } from './schemas/language.schema';
import {
  LanguageCertificateEntity,
  LanguageCertificateSchema,
} from './schemas/language-certificate.schema';
import {
  LanguageCertificateSchemeEntity,
  LanguageCertificateSchemeSchema,
} from './schemas/language-certificate-scheme.schema';
import {
  LanguageNormalizationRuleEntity,
  LanguageNormalizationRuleSchema,
} from './schemas/language-normalization-rule.schema';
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
import { LanguageNormalizationService } from './services/language-normalization.service';
import { StudentApplicationsController } from './student-applications.controller';

@Module({
  imports: [
    AuthModule,
    NotificationsModule,
    ExtractionModule,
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
      { name: AchievementIntakeBatchEntity.name, schema: AchievementIntakeBatchSchema },
      { name: ExtractionJobEntity.name, schema: ExtractionJobSchema },
      { name: ExtractionResultEntity.name, schema: ExtractionResultSchema },
      { name: ClassificationDecisionEntity.name, schema: ClassificationDecisionSchema },
      { name: AuthUserEntity.name, schema: AuthUserSchema },
      { name: StudentEntity.name, schema: StudentSchema },
      { name: AuditLogEntity.name, schema: AuditLogSchema },
      { name: LanguageEntity.name, schema: LanguageSchema },
      { name: LanguageCertificateEntity.name, schema: LanguageCertificateSchema },
      { name: LanguageCertificateSchemeEntity.name, schema: LanguageCertificateSchemeSchema },
      { name: LanguageNormalizationRuleEntity.name, schema: LanguageNormalizationRuleSchema },
    ]),
  ],
  controllers: [
    AchievementTypesController,
    AiAchievementIntakeController,
    AchievementsController,
    AttachmentsController,
    AchievementEvidenceController,
    StudentApplicationsController,
    ReviewerApplicationsController,
    LanguageNormalizationController,
  ],
  providers: [
    AchievementsService,
    AchievementAttributesValidatorService,
    AchievementEditPolicyService,
    AiAchievementIntakeService,
    MongooseAiIntakeStore,
    RabbitMqExtractionDispatcher,
    LanguageNormalizationService,
    { provide: ACHIEVEMENT_INTAKE_GATEWAY, useExisting: AchievementsService },
    { provide: AI_INTAKE_STORE, useExisting: MongooseAiIntakeStore },
    { provide: EXTRACTION_DISPATCH_GATEWAY, useExisting: RabbitMqExtractionDispatcher },
  ],
  exports: [AchievementsService, LanguageNormalizationService],
})
export class AchievementsModule {}
