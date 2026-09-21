import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { AchievementsModule } from '../achievements/achievements.module';
import { ApplicationEntity, ApplicationSchema } from '../achievements/schemas/application.schema';
import {
  ApplicationAchievementEntity,
  ApplicationAchievementSchema,
} from '../achievements/schemas/application-achievement.schema';
import {
  EvaluationCycleEntity,
  EvaluationCycleSchema,
} from '../achievements/schemas/program-cycle.schema';
import { AuthUserEntity, AuthUserSchema } from '../auth/schemas/auth-user.schema';
import { AuditLogEntity, AuditLogSchema } from '../database/schemas/audit-log.schema';
import {
  EnrollmentProgressionHistoryEntity,
  EnrollmentProgressionHistorySchema,
} from '../enrollments/schemas/enrollment-progression-history.schema';
import {
  ProgramEnrollmentEntity,
  ProgramEnrollmentSchema,
} from '../enrollments/schemas/program-enrollment.schema';
import {
  ProgramClassEntity,
  ProgramClassSchema,
} from '../program-classes/schemas/program-class.schema';
import { ScoringRuleSetEntity, ScoringRuleSetSchema } from '../scoring/schemas/scoring-set.schema';
import {
  ScoringRuleSetVersionEntity,
  ScoringRuleSetVersionSchema,
} from '../scoring/schemas/scoring-set-version.schema';
import { ProgramsController } from './programs.controller';
import { ProgramsRepository } from './programs.repository';
import { ProgramsService } from './programs.service';
import { FacultyEntity, FacultySchema } from './schemas/faculty.schema';
import { MajorEntity, MajorSchema } from './schemas/major.schema';
import { ProgramEntity, ProgramSchema } from './schemas/program.schema';
import { ProgramVersionEntity, ProgramVersionSchema } from './schemas/program-version.schema';

@Module({
  imports: [
    AchievementsModule,
    MongooseModule.forFeature([
      { name: FacultyEntity.name, schema: FacultySchema },
      { name: MajorEntity.name, schema: MajorSchema },
      { name: AuditLogEntity.name, schema: AuditLogSchema },
      { name: AuthUserEntity.name, schema: AuthUserSchema },
      { name: ProgramEntity.name, schema: ProgramSchema },
      { name: ProgramClassEntity.name, schema: ProgramClassSchema },
      { name: ProgramVersionEntity.name, schema: ProgramVersionSchema },
      { name: ScoringRuleSetEntity.name, schema: ScoringRuleSetSchema },
      { name: ScoringRuleSetVersionEntity.name, schema: ScoringRuleSetVersionSchema },
      { name: EvaluationCycleEntity.name, schema: EvaluationCycleSchema },
      { name: ApplicationEntity.name, schema: ApplicationSchema },
      { name: ApplicationAchievementEntity.name, schema: ApplicationAchievementSchema },
      { name: ProgramEnrollmentEntity.name, schema: ProgramEnrollmentSchema },
      { name: EnrollmentProgressionHistoryEntity.name, schema: EnrollmentProgressionHistorySchema },
    ]),
  ],
  controllers: [ProgramsController],
  providers: [ProgramsRepository, ProgramsService],
  exports: [ProgramsService],
})
export class ProgramsModule {}
