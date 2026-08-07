import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { AuditLogEntity, AuditLogSchema } from '../database/schemas/audit-log.schema';
import { ScoringController } from './scoring.controller';
import { ScoringService } from './scoring.service';
import { ScoringValidatorService } from './scoring-validator.service';
import {
  EvaluationCriterionEntity,
  EvaluationCriterionSchema,
} from './schemas/evaluation-criterion.schema';
import { ScoringRuleSetEntity, ScoringRuleSetSchema } from './schemas/scoring-rule-set.schema';
import {
  ScoringRuleSetVersionEntity,
  ScoringRuleSetVersionSchema,
} from './schemas/scoring-rule-set-version.schema';
import { ScoringRuleEntity, ScoringRuleSchema } from './schemas/scoring-rule.schema';
import {
  CriteriaProfileEntity,
  CriteriaProfileSchema,
} from '../programs/schemas/criteria-profile.schema';
import {
  ProgramVersionEntity,
  ProgramVersionSchema,
} from '../programs/schemas/program-version.schema';
import { ProgramEntity, ProgramSchema } from '../programs/schemas/program.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: ScoringRuleSetEntity.name, schema: ScoringRuleSetSchema },
      { name: ScoringRuleSetVersionEntity.name, schema: ScoringRuleSetVersionSchema },
      { name: EvaluationCriterionEntity.name, schema: EvaluationCriterionSchema },
      { name: ScoringRuleEntity.name, schema: ScoringRuleSchema },
      { name: AuditLogEntity.name, schema: AuditLogSchema },
      { name: CriteriaProfileEntity.name, schema: CriteriaProfileSchema },
      { name: ProgramVersionEntity.name, schema: ProgramVersionSchema },
      { name: ProgramEntity.name, schema: ProgramSchema },
    ]),
  ],
  controllers: [ScoringController],
  providers: [ScoringService, ScoringValidatorService],
})
export class ScoringModule {}
