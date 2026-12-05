import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { AchievementsModule } from '../achievements/achievements.module';
import { ApplicationEntity, ApplicationSchema } from '../achievements/schemas/application.schema';
import { FileEntity, FileSchema } from '../achievements/schemas/file.schema';
import {
  EvaluationCycleEntity,
  EvaluationCycleSchema,
} from '../achievements/schemas/program-cycle.schema';
import {
  StudentAchievementEntity,
  StudentAchievementSchema,
} from '../achievements/schemas/student-achievement.schema';
import { AuthModule } from '../auth/auth.module';
import { AuthUserEntity, AuthUserSchema } from '../auth/schemas/auth-user.schema';
import { AuditLogEntity, AuditLogSchema } from '../database/schemas/audit-log.schema';
import {
  ProgramEnrollmentEntity,
  ProgramEnrollmentSchema,
} from '../enrollments/schemas/program-enrollment.schema';
import { NotificationsModule } from '../notifications/notifications.module';
import { ProgramsModule } from '../programs/programs.module';
import { FacultyEntity, FacultySchema } from '../programs/schemas/faculty.schema';
import { ProgramEntity, ProgramSchema } from '../programs/schemas/program.schema';
import { ScoringRuleSetEntity, ScoringRuleSetSchema } from '../scoring/schemas/scoring-set.schema';
import {
  ScoringRuleSetVersionEntity,
  ScoringRuleSetVersionSchema,
} from '../scoring/schemas/scoring-set-version.schema';
import { ProgramCyclesController } from './program-cycles.controller';
import { ProgramCyclesService } from './program-cycles.service';
import { PublicCyclesController } from './public-cycles.controller';
import { PublicCyclesService } from './services/public-cycles.service';

@Module({
  imports: [
    AchievementsModule,
    AuthModule,
    ProgramsModule,
    NotificationsModule,
    MongooseModule.forFeature([
      { name: EvaluationCycleEntity.name, schema: EvaluationCycleSchema },
      { name: ApplicationEntity.name, schema: ApplicationSchema },
      { name: StudentAchievementEntity.name, schema: StudentAchievementSchema },
      { name: FileEntity.name, schema: FileSchema },
      { name: ProgramEntity.name, schema: ProgramSchema },
      { name: FacultyEntity.name, schema: FacultySchema },
      { name: ScoringRuleSetEntity.name, schema: ScoringRuleSetSchema },
      { name: ScoringRuleSetVersionEntity.name, schema: ScoringRuleSetVersionSchema },
      { name: AuthUserEntity.name, schema: AuthUserSchema },
      { name: AuditLogEntity.name, schema: AuditLogSchema },
      { name: ProgramEnrollmentEntity.name, schema: ProgramEnrollmentSchema },
    ]),
  ],
  controllers: [PublicCyclesController, ProgramCyclesController],
  providers: [ProgramCyclesService, PublicCyclesService],
  exports: [ProgramCyclesService],
})
export class CyclesModule {}
