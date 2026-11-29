import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import {
  AchievementTypeEntity,
  AchievementTypeSchema,
} from '../achievements/schemas/achievement-type.schema';
import { ApplicationEntity, ApplicationSchema } from '../achievements/schemas/application.schema';
import {
  ApplicationStatusTransitionEntity,
  ApplicationStatusTransitionSchema,
} from '../achievements/schemas/application-status-transition.schema';
import {
  ApplicationSubmissionEntity,
  ApplicationSubmissionSchema,
} from '../achievements/schemas/application-submission.schema';
import {
  EvaluationCycleEntity,
  EvaluationCycleSchema,
} from '../achievements/schemas/program-cycle.schema';
import {
  StudentAchievementEntity,
  StudentAchievementSchema,
} from '../achievements/schemas/student-achievement.schema';
import { AuthUserEntity, AuthUserSchema } from '../auth/schemas/auth-user.schema';
import { AuditLogEntity, AuditLogSchema } from '../database/schemas/audit-log.schema';
import {
  ProgramEnrollmentEntity,
  ProgramEnrollmentSchema,
} from '../enrollments/schemas/program-enrollment.schema';
import { NotificationsModule } from '../notifications/notifications.module';
import { FacultyEntity, FacultySchema } from '../programs/schemas/faculty.schema';
import { ProgramEntity, ProgramSchema } from '../programs/schemas/program.schema';
import {
  TemplateLibraryEntity,
  TemplateLibrarySchema,
} from '../template-library/schemas/template-library.schema';
import { CriterionTemplateController } from './criterion-template.controller';
import { CriterionTemplateService } from './criterion-template.service';
import {
  CriterionTemplateEntity,
  CriterionTemplateSchema,
} from './schemas/criterion-template.schema';
import { ScoringRuleSetEntity, ScoringRuleSetSchema } from './schemas/scoring-set.schema';
import {
  ScoringRuleSetVersionEntity,
  ScoringRuleSetVersionSchema,
} from './schemas/scoring-set-version.schema';
import { ScoringController } from './scoring.controller';
import { ScoringService } from './scoring.service';
import { ScoringActiveEditController } from './scoring-active-edit.controller';
import { ScoringCommentsController } from './scoring-comments.controller';
import { ScoringValidatorService } from './scoring-validator.service';
import { ScoringAccess } from './services/scoring-access';
import { ScoringActiveEditService } from './services/scoring-active-edit.service';
import { ScoringCommentsService } from './services/scoring-comments.service';
import { ScoringSharingService } from './services/scoring-sharing.service';

@Module({
  imports: [
    NotificationsModule,
    MongooseModule.forFeature([
      { name: ScoringRuleSetEntity.name, schema: ScoringRuleSetSchema },
      { name: ScoringRuleSetVersionEntity.name, schema: ScoringRuleSetVersionSchema },
      { name: CriterionTemplateEntity.name, schema: CriterionTemplateSchema },
      { name: AuditLogEntity.name, schema: AuditLogSchema },
      { name: ProgramEntity.name, schema: ProgramSchema },
      { name: FacultyEntity.name, schema: FacultySchema },
      { name: EvaluationCycleEntity.name, schema: EvaluationCycleSchema },
      { name: ApplicationEntity.name, schema: ApplicationSchema },
      { name: ApplicationSubmissionEntity.name, schema: ApplicationSubmissionSchema },
      { name: ApplicationStatusTransitionEntity.name, schema: ApplicationStatusTransitionSchema },
      { name: StudentAchievementEntity.name, schema: StudentAchievementSchema },
      { name: ProgramEnrollmentEntity.name, schema: ProgramEnrollmentSchema },
      { name: AchievementTypeEntity.name, schema: AchievementTypeSchema },
      { name: AuthUserEntity.name, schema: AuthUserSchema },
      { name: TemplateLibraryEntity.name, schema: TemplateLibrarySchema },
    ]),
  ],
  controllers: [
    ScoringController,
    ScoringActiveEditController,
    CriterionTemplateController,
    ScoringCommentsController,
  ],
  providers: [
    ScoringService,
    ScoringActiveEditService,
    ScoringValidatorService,
    CriterionTemplateService,
    ScoringSharingService,
    ScoringCommentsService,
    ScoringAccess,
  ],
  exports: [ScoringService, ScoringSharingService, ScoringCommentsService],
})
export class ScoringModule {}
