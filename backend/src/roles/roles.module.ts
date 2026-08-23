import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { AuthModule } from '../auth/auth.module';
import {
  AuthUserEntity,
  AuthUserSchema,
} from '../auth/schemas/auth-user.schema';
import {
  PermissionEntity,
  PermissionSchema,
} from '../auth/schemas/permission.schema';
import {
  RolePermissionEntity,
  RolePermissionSchema,
} from '../auth/schemas/role-permission.schema';
import { RoleEntity, RoleSchema } from '../auth/schemas/role.schema';
import { RolesController } from './roles.controller';
import { RolesService } from './roles.service';

@Module({
  imports: [
    AuthModule,
    MongooseModule.forFeature([
      { name: RoleEntity.name, schema: RoleSchema },
      { name: PermissionEntity.name, schema: PermissionSchema },
      { name: RolePermissionEntity.name, schema: RolePermissionSchema },
      { name: AuthUserEntity.name, schema: AuthUserSchema },
    ]),
  ],
  controllers: [RolesController],
  providers: [RolesService],
  exports: [RolesService],
})
export class RolesModule {}
