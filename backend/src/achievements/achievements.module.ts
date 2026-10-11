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
import { AchievementsController } from './achievements.controller';
import { AchievementsService } from './achievements.service';
import { AttachmentsController } from './attachments.controller';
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
    AchievementTypesController,
    AchievementsController,
    AttachmentsController,
    AchievementEvidenceController,
    StudentApplicationsController,
    ReviewerApplicationsController,
  ],
  providers: [
    AchievementsService,
    AchievementAttributesValidatorService,
    AchievementEditPolicyService,
  ],
  exports: [AchievementsService],
})
export class AchievementsModule {}
