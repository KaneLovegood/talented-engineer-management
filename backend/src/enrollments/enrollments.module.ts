import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { ProgramEntity, ProgramSchema } from '../programs/schemas/program.schema';
import { EnrollmentsRepository } from './enrollments.repository';
import { EnrollmentsService } from './enrollments.service';
import {
  ProgramEnrollmentEntity,
  ProgramEnrollmentSchema,
} from './schemas/program-enrollment.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: ProgramEnrollmentEntity.name, schema: ProgramEnrollmentSchema },
      { name: ProgramEntity.name, schema: ProgramSchema },
    ]),
  ],
  providers: [EnrollmentsRepository, EnrollmentsService],
  exports: [EnrollmentsService],
})
export class EnrollmentsModule {}
