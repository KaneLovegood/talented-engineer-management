import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { AuditLogEntity, AuditLogSchema } from '../database/schemas/audit-log.schema';
import {
  CriteriaProfileEntity,
  CriteriaProfileSchema,
} from '../programs/schemas/criteria-profile.schema';
import {
  EvaluationCriterionEntity,
  EvaluationCriterionSchema,
} from './schemas/evaluation-criterion.schema';
import { ScoringRuleEntity, ScoringRuleSchema } from './schemas/scoring-rule.schema';
import { ScoringRuleSetEntity, ScoringRuleSetSchema } from './schemas/scoring-rule-set.schema';
import {
  ScoringRuleSetVersionEntity,
  ScoringRuleSetVersionSchema,
} from './schemas/scoring-rule-set-version.schema';
import { ScoringRuleEntity, ScoringRuleSchema } from './schemas/scoring-rule.schema';
import {
  ProgramVersionEntity,
  ProgramVersionSchema,
} from '../programs/schemas/program-version.schema';
import { ProgramEntity, ProgramSchema } from '../programs/schemas/program.schema';
import { FacultyEntity, FacultySchema } from '../programs/schemas/faculty.schema';
import { MajorEntity, MajorSchema } from '../programs/schemas/major.schema';
import {
  EvaluationCycleEntity,
  EvaluationCycleSchema,
} from '../achievements/schemas/evaluation-cycle.schema';
import {
  ApplicationEntity,
  ApplicationSchema,
} from '../achievements/schemas/application.schema';
import { ScoringController } from './scoring.controller';
import { ScoringService } from './scoring.service';
import { ScoringValidatorService } from './scoring-validator.service';


@Module({
  imports: [
    MongooseModule.forFeature([
      { name: ScoringRuleSetEntity.name, schema: ScoringRuleSetSchema },
      { name: ScoringRuleSetVersionEntity.name, schema: ScoringRuleSetVersionSchema },
      { name: EvaluationCriterionEntity.name, schema: EvaluationCriterionSchema },
      { name: ScoringRuleEntity.name, schema: ScoringRuleSchema },
      { name: AuditLogEntity.name, schema: AuditLogSchema },
      { name: ProgramVersionEntity.name, schema: ProgramVersionSchema },
      { name: ProgramEntity.name, schema: ProgramSchema },
      { name: FacultyEntity.name, schema: FacultySchema },
      { name: MajorEntity.name, schema: MajorSchema },
      { name: EvaluationCycleEntity.name, schema: EvaluationCycleSchema },
      { name: ApplicationEntity.name, schema: ApplicationSchema },
    ]),
  ],
  controllers: [ScoringController],
  providers: [ScoringService, ScoringValidatorService],
})
export class ScoringModule {}
