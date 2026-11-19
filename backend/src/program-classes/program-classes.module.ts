import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { ApplicationEntity, ApplicationSchema } from '../achievements/schemas/application.schema';
import {
  ApplicationStatusTransitionEntity,
  ApplicationStatusTransitionSchema,
} from '../achievements/schemas/application-status-transition.schema';
import {
  EvaluationCycleEntity,
  EvaluationCycleSchema,
} from '../achievements/schemas/program-cycle.schema';
import { AuthUserEntity, AuthUserSchema } from '../auth/schemas/auth-user.schema';
import { StudentEntity, StudentSchema } from '../auth/schemas/student.schema';
import { AuditLogEntity, AuditLogSchema } from '../database/schemas/audit-log.schema';
import {
  ProgramEnrollmentEntity,
  ProgramEnrollmentSchema,
} from '../enrollments/schemas/program-enrollment.schema';
import { NotificationsModule } from '../notifications/notifications.module';
import { ProgramEntity, ProgramSchema } from '../programs/schemas/program.schema';
import { ProgramClassesController } from './program-classes.controller';
import { ProgramClassesRepository } from './program-classes.repository';
import { ProgramClassesService } from './program-classes.service';
import { ProgramClassEntity, ProgramClassSchema } from './schemas/program-class.schema';
import { StudentClassController } from './student-class.controller';
import { StudentProfilesController } from './student-profiles.controller';

@Module({
  controllers: [ProgramClassesController, StudentClassController, StudentProfilesController],
  imports: [
    NotificationsModule,
    MongooseModule.forFeature([
      { name: ApplicationEntity.name, schema: ApplicationSchema },
      {
        name: ApplicationStatusTransitionEntity.name,
        schema: ApplicationStatusTransitionSchema,
      },
      { name: AuthUserEntity.name, schema: AuthUserSchema },
      { name: AuditLogEntity.name, schema: AuditLogSchema },
      { name: EvaluationCycleEntity.name, schema: EvaluationCycleSchema },
      { name: ProgramClassEntity.name, schema: ProgramClassSchema },
      { name: ProgramEnrollmentEntity.name, schema: ProgramEnrollmentSchema },
      { name: ProgramEntity.name, schema: ProgramSchema },
      { name: StudentEntity.name, schema: StudentSchema },
    ]),
  ],
  providers: [ProgramClassesRepository, ProgramClassesService],
  exports: [ProgramClassesService],
})
export class ProgramClassesModule {}
