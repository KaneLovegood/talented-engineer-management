import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import {
  AchievementTypeEntity,
  AchievementTypeSchema,
} from '../achievements/schemas/achievement-type.schema';
import { ApplicationEntity, ApplicationSchema } from '../achievements/schemas/application.schema';
import {
  EvaluationCycleEntity,
  EvaluationCycleSchema,
} from '../achievements/schemas/program-cycle.schema';
import { AuthUserEntity, AuthUserSchema } from '../auth/schemas/auth-user.schema';
import { AuditLogEntity, AuditLogSchema } from '../database/schemas/audit-log.schema';
import { NotificationsModule } from '../notifications/notifications.module';
import { FacultyEntity, FacultySchema } from '../programs/schemas/faculty.schema';
import { MajorEntity, MajorSchema } from '../programs/schemas/major.schema';
import { ProgramEntity, ProgramSchema } from '../programs/schemas/program.schema';
import { CriterionTemplateController } from './criterion-template.controller';
import { CriterionTemplateService } from './criterion-template.service';
import {
  CriterionTemplateEntity,
  CriterionTemplateSchema,
} from './schemas/criterion-template.schema';
import {
  ScoringRuleSetCommentEntity,
  ScoringRuleSetCommentSchema,
} from './schemas/scoring-comment.schema';
import {
  EvaluationCriterionEntity,
  EvaluationCriterionSchema,
} from './schemas/scoring-criteria.schema';
import { ScoringRuleEntity, ScoringRuleSchema } from './schemas/scoring-rule.schema';
import { ScoringRuleSetEntity, ScoringRuleSetSchema } from './schemas/scoring-set.schema';
import {
  ScoringRuleSetAccessRequestEntity,
  ScoringRuleSetAccessRequestSchema,
} from './schemas/scoring-set-access-request.schema';
import {
  ScoringRuleSetVersionEntity,
  ScoringRuleSetVersionSchema,
} from './schemas/scoring-set-version.schema';
import { ScoringController } from './scoring.controller';
import { ScoringService } from './scoring.service';
import { ScoringCommentsController } from './scoring-comments.controller';
import { ScoringValidatorService } from './scoring-validator.service';
import { ScoringAccess } from './services/scoring-access';
import { ScoringCommentsService } from './services/scoring-comments.service';
import { ScoringSharingService } from './services/scoring-sharing.service';

@Module({
  imports: [
    NotificationsModule,
    MongooseModule.forFeature([
      { name: ScoringRuleSetEntity.name, schema: ScoringRuleSetSchema },
      {
        name: ScoringRuleSetAccessRequestEntity.name,
        schema: ScoringRuleSetAccessRequestSchema,
      },
      { name: ScoringRuleSetVersionEntity.name, schema: ScoringRuleSetVersionSchema },
      { name: EvaluationCriterionEntity.name, schema: EvaluationCriterionSchema },
      { name: CriterionTemplateEntity.name, schema: CriterionTemplateSchema },
      { name: ScoringRuleEntity.name, schema: ScoringRuleSchema },
      { name: ScoringRuleSetCommentEntity.name, schema: ScoringRuleSetCommentSchema },
      { name: AuditLogEntity.name, schema: AuditLogSchema },
      { name: ProgramEntity.name, schema: ProgramSchema },
      { name: FacultyEntity.name, schema: FacultySchema },
      { name: MajorEntity.name, schema: MajorSchema },
      { name: EvaluationCycleEntity.name, schema: EvaluationCycleSchema },
      { name: ApplicationEntity.name, schema: ApplicationSchema },
      { name: AchievementTypeEntity.name, schema: AchievementTypeSchema },
      { name: AuthUserEntity.name, schema: AuthUserSchema },
    ]),
  ],
  controllers: [ScoringController, CriterionTemplateController, ScoringCommentsController],
  providers: [
    ScoringService,
    ScoringValidatorService,
    CriterionTemplateService,
    ScoringSharingService,
    ScoringCommentsService,
    ScoringAccess,
  ],
  exports: [ScoringService, ScoringSharingService, ScoringCommentsService],
})
export class ScoringModule {}
