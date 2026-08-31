import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { AuthModule } from '../auth/auth.module';
import { AuthUserEntity, AuthUserSchema } from '../auth/schemas/auth-user.schema';
import { RolePermissionEntity, RolePermissionSchema } from '../auth/schemas/role-permission.schema';
import { AuditLogEntity, AuditLogSchema } from '../database/schemas/audit-log.schema';
import { FacultyEntity, FacultySchema } from '../programs/schemas/faculty.schema';
import { MajorEntity, MajorSchema } from '../programs/schemas/major.schema';
import { ProgramEntity, ProgramSchema } from '../programs/schemas/program.schema';
import {
  ScoringRuleSetEntity,
  ScoringRuleSetSchema,
} from '../scoring/schemas/scoring-set.schema';
import { UsersController } from './users.controller';
import { ProfileController } from './profile.controller';
import { ProfileService } from './profile.service';
import { StaffProfileEntity, StaffProfileSchema } from './schemas/staff-profile.schema';
import { StudentProfileEntity, StudentProfileSchema } from './schemas/student-profile.schema';
import { UsersService } from './users.service';

@Module({
  imports: [
    AuthModule,
    MongooseModule.forFeature([
      { name: AuthUserEntity.name, schema: AuthUserSchema },
      { name: RolePermissionEntity.name, schema: RolePermissionSchema },
      { name: ScoringRuleSetEntity.name, schema: ScoringRuleSetSchema },
      { name: ProgramEntity.name, schema: ProgramSchema },
      { name: FacultyEntity.name, schema: FacultySchema },
      { name: MajorEntity.name, schema: MajorSchema },
      { name: AuditLogEntity.name, schema: AuditLogSchema },
      { name: StudentProfileEntity.name, schema: StudentProfileSchema },
      { name: StaffProfileEntity.name, schema: StaffProfileSchema },
    ]),
  ],
  controllers: [UsersController, ProfileController],
  providers: [UsersService, ProfileService],
  exports: [UsersService],
})
export class UsersModule {}
