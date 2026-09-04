import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { AuthUserEntity, AuthUserSchema } from '../auth/schemas/auth-user.schema';
import { AuditLogEntity, AuditLogSchema } from '../database/schemas/audit-log.schema';
import {
  ProgramEnrollmentEntity,
  ProgramEnrollmentSchema,
} from '../enrollments/schemas/program-enrollment.schema';
import { ProgramEntity, ProgramSchema } from '../programs/schemas/program.schema';
import {
  StudentProfileEntity,
  StudentProfileSchema,
} from '../users/schemas/student-profile.schema';
import { ProgramClassesController } from './program-classes.controller';
import { ProgramClassesRepository } from './program-classes.repository';
import { ProgramClassesService } from './program-classes.service';
import { ProgramClassEntity, ProgramClassSchema } from './schemas/program-class.schema';
import { StudentProfilesController } from './student-profiles.controller';

@Module({
  controllers: [ProgramClassesController, StudentProfilesController],
  imports: [
    MongooseModule.forFeature([
      { name: AuthUserEntity.name, schema: AuthUserSchema },
      { name: AuditLogEntity.name, schema: AuditLogSchema },
      { name: ProgramClassEntity.name, schema: ProgramClassSchema },
      { name: ProgramEnrollmentEntity.name, schema: ProgramEnrollmentSchema },
      { name: ProgramEntity.name, schema: ProgramSchema },
      { name: StudentProfileEntity.name, schema: StudentProfileSchema },
    ]),
  ],
  providers: [ProgramClassesRepository, ProgramClassesService],
})
export class ProgramClassesModule {}
