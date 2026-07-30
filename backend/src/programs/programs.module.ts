import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { RolesGuard } from '../auth/guards/roles.guard';
import { ProgramsController } from './programs.controller';
import { ProgramsDemoSeed } from './programs-demo.seed';
import { ProgramsRepository } from './programs.repository';
import { ProgramsService } from './programs.service';
import {
  CriteriaProfileEntity,
  CriteriaProfileSchema,
} from './schemas/criteria-profile.schema';
import { FacultyEntity, FacultySchema } from './schemas/faculty.schema';
import { MajorEntity, MajorSchema } from './schemas/major.schema';
import { ProgramAuditEntity, ProgramAuditSchema } from './schemas/program-audit.schema';
import {
  ProgramVersionEntity,
  ProgramVersionSchema,
} from './schemas/program-version.schema';
import { ProgramEntity, ProgramSchema } from './schemas/program.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: CriteriaProfileEntity.name, schema: CriteriaProfileSchema },
      { name: FacultyEntity.name, schema: FacultySchema },
      { name: MajorEntity.name, schema: MajorSchema },
      { name: ProgramAuditEntity.name, schema: ProgramAuditSchema },
      { name: ProgramEntity.name, schema: ProgramSchema },
      { name: ProgramVersionEntity.name, schema: ProgramVersionSchema },
    ]),
  ],
  controllers: [ProgramsController],
  providers: [ProgramsDemoSeed, ProgramsRepository, ProgramsService, RolesGuard],
})
export class ProgramsModule {}
