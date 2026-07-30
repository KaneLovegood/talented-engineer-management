import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { ScoringController } from './scoring.controller';
import { ScoringService } from './scoring.service';
import { ScoringValidatorService } from './scoring-validator.service';
import {
  EvaluationCriterionEntity,
  EvaluationCriterionSchema,
} from './schemas/evaluation-criterion.schema';
import { ScoringAuditEntity, ScoringAuditSchema } from './schemas/scoring-audit.schema';
import { ScoringRuleSetEntity, ScoringRuleSetSchema } from './schemas/scoring-rule-set.schema';
import {
  ScoringRuleSetVersionEntity,
  ScoringRuleSetVersionSchema,
} from './schemas/scoring-rule-set-version.schema';
import { ScoringRuleEntity, ScoringRuleSchema } from './schemas/scoring-rule.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: ScoringRuleSetEntity.name, schema: ScoringRuleSetSchema },
      { name: ScoringRuleSetVersionEntity.name, schema: ScoringRuleSetVersionSchema },
      { name: EvaluationCriterionEntity.name, schema: EvaluationCriterionSchema },
      { name: ScoringRuleEntity.name, schema: ScoringRuleSchema },
      { name: ScoringAuditEntity.name, schema: ScoringAuditSchema },
    ]),
  ],
  controllers: [ScoringController],
  providers: [ScoringService, ScoringValidatorService],
})
export class ScoringModule {}
