import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { MongooseModule } from '@nestjs/mongoose';

import { MailerModule } from '../notifications/mailer.module';
import { FacultyEntity, FacultySchema } from '../programs/schemas/faculty.schema';
import { MajorEntity, MajorSchema } from '../programs/schemas/major.schema';
import { ProgramEntity, ProgramSchema } from '../programs/schemas/program.schema';
import { StorageModule } from '../storage/storage.module';
import {
  SystemConfigEntity,
  SystemConfigSchema,
} from '../system-config/schemas/system-config.schema';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { AuthorizationEngineService } from './authorization-engine.service';
import { ForgotPasswordController } from './forgot-password.controller';
import { ForgotPasswordService } from './forgot-password.service';
import { ForgotPasswordStore } from './forgot-password.store';
import { AccessTokenGuard } from './guards/access-token.guard';
import { LoginAttemptsService } from './login-attempts.service';
import { AuthSessionsRepository } from './repositories/auth-sessions.repository';
import { UsersRepository } from './repositories/users.repository';
import { AuthSessionEntity, AuthSessionSchema } from './schemas/auth-session.schema';
import { AuthUserEntity, AuthUserSchema } from './schemas/auth-user.schema';
import { DelegationEntity, DelegationSchema } from './schemas/delegation.schema';
import { RoleEntity, RoleSchema } from './schemas/role.schema';
import { RolePermissionEntity, RolePermissionSchema } from './schemas/role-permission.schema';
import { StudentEntity, StudentSchema } from './schemas/student.schema';
import {
  UserRoleAssignmentEntity,
  UserRoleAssignmentSchema,
} from './schemas/user-role-assignment.schema';
import { StudentRegistrationController } from './student-registration.controller';
import { StudentRegistrationService } from './student-registration.service';
import { StudentRegistrationStore } from './student-registration.store';
import { TokenBlacklistService } from './token-blacklist.service';
import { TurnstileService } from './turnstile.service';
import { UserAppearanceController } from './user-appearance.controller';
import { UserAppearanceService } from './user-appearance.service';

@Module({
  imports: [
    StorageModule,
    MailerModule,
    JwtModule.register({}),
    MongooseModule.forFeature([
      { name: SystemConfigEntity.name, schema: SystemConfigSchema },
      { name: AuthSessionEntity.name, schema: AuthSessionSchema },
      { name: AuthUserEntity.name, schema: AuthUserSchema },
      { name: StudentEntity.name, schema: StudentSchema },
      { name: RoleEntity.name, schema: RoleSchema },
      { name: RolePermissionEntity.name, schema: RolePermissionSchema },
      { name: DelegationEntity.name, schema: DelegationSchema },
      { name: UserRoleAssignmentEntity.name, schema: UserRoleAssignmentSchema },
      { name: ProgramEntity.name, schema: ProgramSchema },
      { name: MajorEntity.name, schema: MajorSchema },
      { name: FacultyEntity.name, schema: FacultySchema },
    ]),
  ],
  controllers: [
    AuthController,
    StudentRegistrationController,
    ForgotPasswordController,
    UserAppearanceController,
  ],
  providers: [
    AccessTokenGuard,
    AuthService,
    AuthorizationEngineService,
    AuthSessionsRepository,
    ForgotPasswordService,
    ForgotPasswordStore,
    LoginAttemptsService,
    StudentRegistrationService,
    StudentRegistrationStore,
    TokenBlacklistService,
    TurnstileService,
    UserAppearanceService,
    UsersRepository,
  ],
  exports: [
    AccessTokenGuard,
    AuthService,
    AuthorizationEngineService,
    UsersRepository,
    AuthSessionsRepository,
    TokenBlacklistService,
    TurnstileService,
  ],
})
export class AuthModule {}
