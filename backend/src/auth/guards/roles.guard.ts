import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';

import { ADMIN_ROLE_CODES, isStaffRoleCode } from '../admin-roles.constants';
import type { AuthUser, RoleCode } from '../auth.types';
import {
  type PermissionRequirement,
  REQUIRED_PERMISSIONS_KEY,
} from '../decorators/permissions.decorator';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { REQUIRED_ROLES_KEY } from '../decorators/roles.decorator';

interface AuthenticatedRequest extends Request {
  user?: AuthUser;
}

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const requiredRoles = this.reflector.getAllAndOverride<RoleCode[]>(REQUIRED_ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!requiredRoles?.length) {
      return true;
    }

    const user = context.switchToHttp().getRequest<AuthenticatedRequest>().user;
    const allowsAnyAdminStaffRole =
      !requiredRoles.includes('STUDENT') &&
      ADMIN_ROLE_CODES.every((adminRole) => requiredRoles.includes(adminRole));
    const hasRole =
      user?.roleCodes.some(
        (rc) => requiredRoles.includes(rc) || (allowsAnyAdminStaffRole && isStaffRoleCode(rc)),
      ) ?? false;
    const requiredPermissions = this.reflector.getAllAndOverride<PermissionRequirement[]>(
      REQUIRED_PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()],
    );
    const effectivePermissions = new Set(user?.permissions ?? []);
    const hasExplicitPermissionOverride = Boolean(
      user &&
      requiredPermissions?.length &&
      requiredPermissions.every((requirement) => {
        const candidates = requirement.anyOf?.length ? requirement.anyOf : [requirement.permission];
        return candidates.some((permission) => effectivePermissions.has(permission));
      }),
    );

    // @Roles defines the default role boundary. An account-specific permission
    // grant can cross it only when the endpoint also declares that permission;
    // PermissionsGuard then enforces the permission and its scope.
    const isAllowed = hasRole || hasExplicitPermissionOverride;

    if (!isAllowed) {
      throw new ForbiddenException('Bạn không có quyền thực hiện thao tác này.');
    }

    return true;
  }
}
