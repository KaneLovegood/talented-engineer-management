import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { AchievementsModule } from '../achievements/achievements.module';
import {
  AchievementFileEntity,
  AchievementFileSchema,
} from '../achievements/schemas/achievement-file.schema';
import { ApplicationEntity, ApplicationSchema } from '../achievements/schemas/application.schema';
import {
  ApplicationAchievementEntity,
  ApplicationAchievementSchema,
} from '../achievements/schemas/application-achievement.schema';
import { FileEntity, FileSchema } from '../achievements/schemas/file.schema';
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
import { EnrollmentsModule } from '../enrollments/enrollments.module';
import {
  EnrollmentProgressionHistoryEntity,
  EnrollmentProgressionHistorySchema,
} from '../enrollments/schemas/enrollment-progression-history.schema';
import {
  ProgramEnrollmentEntity,
  ProgramEnrollmentSchema,
} from '../enrollments/schemas/program-enrollment.schema';
import { NotificationsModule } from '../notifications/notifications.module';
import { ProgramsModule } from '../programs/programs.module';
import { FacultyEntity, FacultySchema } from '../programs/schemas/faculty.schema';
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
import { ProgramCyclesController } from './program-cycles.controller';
import { ProgramCyclesService } from './program-cycles.service';

@Module({
  imports: [
    AchievementsModule,
    EnrollmentsModule,
    NotificationsModule,
    ProgramsModule,
    MongooseModule.forFeature([
      { name: EvaluationCycleEntity.name, schema: EvaluationCycleSchema },
      { name: ApplicationEntity.name, schema: ApplicationSchema },
      { name: ApplicationAchievementEntity.name, schema: ApplicationAchievementSchema },
      { name: StudentAchievementEntity.name, schema: StudentAchievementSchema },
      { name: AchievementFileEntity.name, schema: AchievementFileSchema },
      { name: FileEntity.name, schema: FileSchema },
      { name: ProgramEntity.name, schema: ProgramSchema },
      { name: FacultyEntity.name, schema: FacultySchema },
      { name: ScoringRuleSetEntity.name, schema: ScoringRuleSetSchema },
      { name: ScoringRuleSetVersionEntity.name, schema: ScoringRuleSetVersionSchema },
      { name: EvaluationCriterionEntity.name, schema: EvaluationCriterionSchema },
      { name: AuthUserEntity.name, schema: AuthUserSchema },
      { name: AuditLogEntity.name, schema: AuditLogSchema },
      { name: ProgramEnrollmentEntity.name, schema: ProgramEnrollmentSchema },
      { name: EnrollmentProgressionHistoryEntity.name, schema: EnrollmentProgressionHistorySchema },
    ]),
  ],
  controllers: [ProgramCyclesController],
  providers: [ProgramCyclesService],
  exports: [ProgramCyclesService],
})
export class CyclesModule {}
