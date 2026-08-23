import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { InjectModel } from '@nestjs/mongoose';
import type { Request } from 'express';
import type { Model } from 'mongoose';

import type { AuthUser } from '../auth.types';
import {
  PermissionRequirement,
  REQUIRED_PERMISSIONS_KEY,
} from '../decorators/permissions.decorator';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import {
  RolePermissionDocument,
  RolePermissionEntity,
} from '../schemas/role-permission.schema';

interface AuthenticatedRequest extends Request {
  user?: AuthUser;
}

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @InjectModel(RolePermissionEntity.name)
    private readonly rolePermissionModel: Model<RolePermissionDocument>,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const requiredPermissions = this.reflector.getAllAndOverride<
      PermissionRequirement[]
    >(REQUIRED_PERMISSIONS_KEY, [context.getHandler(), context.getClass()]);

    if (!requiredPermissions || requiredPermissions.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const user = request.user;

    if (!user || !user.roleCodes || user.roleCodes.length === 0) {
      throw new ForbiddenException('Bạn chưa đăng nhập hoặc không có vai trò hợp lệ.');
    }

    const userRoleCodes = user.roleCodes;
    let rolePermissions = await this.rolePermissionModel.find({
      roleCode: { $in: userRoleCodes },
    });

    if (rolePermissions.length === 0 && userRoleCodes.includes('SYSTEM_ADMINISTRATOR')) {
      return true;
    }

    for (const req of requiredPermissions) {
      const match = rolePermissions.find((rp) => rp.permissionCode === req.permission);
      if (!match) {
        throw new ForbiddenException(
          `Bạn không có quyền thực hiện thao tác này (yêu cầu: ${req.permission}).`,
        );
      }

      // Check scope if required
      if (req.scopeRequired && match.scope !== 'ALL') {
        const allowedScopes = ['ALL'];
        if (req.scopeRequired === 'FACULTY') allowedScopes.push('FACULTY');
        if (req.scopeRequired === 'MAJOR') allowedScopes.push('FACULTY', 'MAJOR');
        if (req.scopeRequired === 'OWN') allowedScopes.push('FACULTY', 'MAJOR', 'OWN');

        if (!allowedScopes.includes(match.scope)) {
          throw new ForbiddenException(
            `Phạm vi truy cập không hợp lệ cho quyền ${req.permission}.`,
          );
        }
      }
    }

    return true;
  }
}
