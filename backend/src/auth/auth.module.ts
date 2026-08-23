import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { MongooseModule } from '@nestjs/mongoose';

import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { AccessTokenGuard } from './guards/access-token.guard';
import { LoginAttemptsService } from './login-attempts.service';
import { AuthSessionsRepository } from './repositories/auth-sessions.repository';
import { UsersRepository } from './repositories/users.repository';
import { AuthSessionEntity, AuthSessionSchema } from './schemas/auth-session.schema';
import { AuthUserEntity, AuthUserSchema } from './schemas/auth-user.schema';
import {
  RolePermissionEntity,
  RolePermissionSchema,
} from './schemas/role-permission.schema';

@Module({
  imports: [
    JwtModule.register({}),
    MongooseModule.forFeature([
      { name: AuthSessionEntity.name, schema: AuthSessionSchema },
      { name: AuthUserEntity.name, schema: AuthUserSchema },
      { name: RolePermissionEntity.name, schema: RolePermissionSchema },
    ]),
  ],
  controllers: [AuthController],
  providers: [
    AccessTokenGuard,
    AuthService,
    AuthSessionsRepository,
    LoginAttemptsService,
    UsersRepository,
  ],
  exports: [AccessTokenGuard, AuthService, UsersRepository],
})
export class AuthModule {}
