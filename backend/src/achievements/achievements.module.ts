import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import {
  EvaluationCriterionEntity,
  EvaluationCriterionSchema,
} from '../scoring/schemas/evaluation-criterion.schema';
import {
  ScoringRuleSetVersionEntity,
  ScoringRuleSetVersionSchema,
} from '../scoring/schemas/scoring-rule-set-version.schema';
import {
  ScoringRuleSetEntity,
  ScoringRuleSetSchema,
} from '../scoring/schemas/scoring-rule-set.schema';
import { AchievementEvidenceController } from './achievement-evidence.controller';

import { AchievementsController } from './achievements.controller';
import { AchievementsService } from './achievements.service';
import { AchievementFileEntity, AchievementFileSchema } from './schemas/achievement-file.schema';
import {
  AchievementHistoryEntity,
  AchievementHistorySchema,
} from './schemas/achievement-history.schema';
import { AchievementTypeEntity, AchievementTypeSchema } from './schemas/achievement-type.schema';
import {
  ApplicationAchievementEntity,
  ApplicationAchievementSchema,
} from './schemas/application-achievement.schema';
import { ApplicationEntity, ApplicationSchema } from './schemas/application.schema';
import { EvaluationCycleEntity, EvaluationCycleSchema } from './schemas/evaluation-cycle.schema';
import { FileEntity, FileSchema } from './schemas/file.schema';
import {
  StudentAchievementEntity,
  StudentAchievementSchema,
} from './schemas/student-achievement.schema';
import { AchievementAttributesValidatorService } from './services/achievement-attributes-validator.service';
import { AchievementEditPolicyService } from './services/achievement-edit-policy.service';
import { StudentApplicationsController } from './student-applications.controller';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: AchievementTypeEntity.name, schema: AchievementTypeSchema },
      { name: StudentAchievementEntity.name, schema: StudentAchievementSchema },
      { name: FileEntity.name, schema: FileSchema },
      { name: AchievementFileEntity.name, schema: AchievementFileSchema },
      { name: AchievementHistoryEntity.name, schema: AchievementHistorySchema },
      { name: ApplicationEntity.name, schema: ApplicationSchema },
      { name: ApplicationAchievementEntity.name, schema: ApplicationAchievementSchema },
      { name: EvaluationCycleEntity.name, schema: EvaluationCycleSchema },
      { name: EvaluationCriterionEntity.name, schema: EvaluationCriterionSchema },
      { name: ScoringRuleSetEntity.name, schema: ScoringRuleSetSchema },
      { name: ScoringRuleSetVersionEntity.name, schema: ScoringRuleSetVersionSchema },
    ]),
  ],
  controllers: [
    AchievementsController,
    AchievementEvidenceController,
    StudentApplicationsController,
  ],
  providers: [
    AchievementsService,
    AchievementAttributesValidatorService,
    AchievementEditPolicyService,
  ],
})
export class AchievementsModule {}
