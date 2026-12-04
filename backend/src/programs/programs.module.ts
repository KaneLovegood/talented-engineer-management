import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { AchievementsModule } from '../achievements/achievements.module';
import { ApplicationEntity, ApplicationSchema } from '../achievements/schemas/application.schema';
import {
  EvaluationCycleEntity,
  EvaluationCycleSchema,
} from '../achievements/schemas/program-cycle.schema';
import { AuthUserEntity, AuthUserSchema } from '../auth/schemas/auth-user.schema';
import { AuditLogEntity, AuditLogSchema } from '../database/schemas/audit-log.schema';
import {
  ProgramEnrollmentEntity,
  ProgramEnrollmentSchema,
} from '../enrollments/schemas/program-enrollment.schema';
import { ScoringRuleSetEntity, ScoringRuleSetSchema } from '../scoring/schemas/scoring-set.schema';
import {
  ScoringRuleSetVersionEntity,
  ScoringRuleSetVersionSchema,
} from '../scoring/schemas/scoring-set-version.schema';
import { ProgramDeletionService } from './program-deletion.service';
import { ProgramPendingActionsService } from './program-pending-actions.service';
import { ProgramsController } from './programs.controller';
import { ProgramsRepository } from './programs.repository';
import { ProgramsService } from './programs.service';
import { FacultyEntity, FacultySchema } from './schemas/faculty.schema';
import { ProgramEntity, ProgramSchema } from './schemas/program.schema';

@Module({
  imports: [
    AchievementsModule,
    MongooseModule.forFeature([
      { name: FacultyEntity.name, schema: FacultySchema },
      { name: AuditLogEntity.name, schema: AuditLogSchema },
      { name: AuthUserEntity.name, schema: AuthUserSchema },
      { name: ProgramEntity.name, schema: ProgramSchema },
      { name: ScoringRuleSetEntity.name, schema: ScoringRuleSetSchema },
      { name: ScoringRuleSetVersionEntity.name, schema: ScoringRuleSetVersionSchema },
      { name: EvaluationCycleEntity.name, schema: EvaluationCycleSchema },
      { name: ApplicationEntity.name, schema: ApplicationSchema },
      { name: ProgramEnrollmentEntity.name, schema: ProgramEnrollmentSchema },
    ]),
  ],
  controllers: [ProgramsController],
  providers: [
    ProgramsRepository,
    ProgramsService,
    ProgramDeletionService,
    ProgramPendingActionsService,
  ],
  exports: [ProgramsService],
})
export class ProgramsModule {}
