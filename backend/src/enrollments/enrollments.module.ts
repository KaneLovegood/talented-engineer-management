import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import {
  EnrollmentProgressionHistoryEntity,
  EnrollmentProgressionHistorySchema,
} from './schemas/enrollment-progression-history.schema';
import { ProgramEnrollmentEntity, ProgramEnrollmentSchema } from './schemas/program-enrollment.schema';
import { EnrollmentsRepository } from './enrollments.repository';
import { EnrollmentsService } from './enrollments.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: ProgramEnrollmentEntity.name, schema: ProgramEnrollmentSchema },
      { name: EnrollmentProgressionHistoryEntity.name, schema: EnrollmentProgressionHistorySchema },
    ]),
  ],
  providers: [EnrollmentsRepository, EnrollmentsService],
  exports: [EnrollmentsService],
})
export class EnrollmentsModule {}
