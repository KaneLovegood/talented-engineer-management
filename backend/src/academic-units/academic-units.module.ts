import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { AuthUserEntity, AuthUserSchema } from '../auth/schemas/auth-user.schema';
import { FacultyEntity, FacultySchema } from '../programs/schemas/faculty.schema';
import { AcademicUnitsController } from './academic-units.controller';
import { AcademicUnitsService } from './academic-units.service';
import { AcademicUnitsExcelService } from './academic-units-excel.service';

@Module({
  controllers: [AcademicUnitsController],
  exports: [AcademicUnitsService],
  imports: [
    MongooseModule.forFeature([
      { name: FacultyEntity.name, schema: FacultySchema },
      { name: AuthUserEntity.name, schema: AuthUserSchema },
    ]),
  ],
  providers: [AcademicUnitsService, AcademicUnitsExcelService],
})
export class AcademicUnitsModule {}
