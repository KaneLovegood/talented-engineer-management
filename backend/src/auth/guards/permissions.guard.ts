import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';

import type { AuthUser } from '../auth.types';
import { AuthorizationEngineService, type ResourceContext } from '../authorization-engine.service';
import {
  PermissionRequirement,
  REQUIRED_PERMISSIONS_KEY,
} from '../decorators/permissions.decorator';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';

interface AuthenticatedRequest extends Request {
  user?: AuthUser;
}

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly authEngine: AuthorizationEngineService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const requiredPermissions = this.reflector.getAllAndOverride<PermissionRequirement[]>(
      REQUIRED_PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!requiredPermissions || requiredPermissions.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const user = request.user;

    if (!user?.roleCodes || user.roleCodes.length === 0) {
      throw new ForbiddenException('Bạn chưa đăng nhập hoặc không có quyền truy cập.');
    }

    const resourceContext = this.extractResourceContext(request);

    for (const req of requiredPermissions) {
      const candidates = req.anyOf && req.anyOf.length > 0 ? req.anyOf : [req.permission];
      let allowed = false;
      let lastReason: string | undefined;

      for (const perm of candidates) {
        const parts = perm.split('_');
        const resource = parts[0] ?? 'GENERAL';
        const action = parts.slice(1).join('_') ?? 'READ';

        const result = await this.authEngine.evaluate({
          action,
          context: resourceContext,
          ownershipRequired: req.scopeRequired === 'OWN',
          permissionCode: perm,
          resource,
          user,
        });

        if (result.allowed) {
          allowed = true;
          break;
        } else {
          lastReason = result.reason;
        }
      }

      if (!allowed) {
        throw new ForbiddenException(
          lastReason ??
            `Bạn không có quyền thực hiện thao tác này (yêu cầu: ${candidates.join(' hoặc ')}).`,
        );
      }
    }

    return true;
  }

  private extractResourceContext(request: AuthenticatedRequest): ResourceContext {
    const params = request.params || {};
    const query = request.query || {};
    const body = request.body || {};
    const url = request.originalUrl || request.url || '';

    const isUserEndpoint = url.includes('/users') || url.includes('/auth/users');
    const isProgramEndpoint = url.includes('/programs') && !url.includes('/roles');

    return {
      facultyCode: (params.facultyCode || query.facultyCode || body.facultyCode) as
        string | undefined,
      majorCode: (params.majorCode || query.majorCode || body.majorCode) as string | undefined,
      programCode: (params.programCode ||
        (isProgramEndpoint ? params.code : undefined) ||
        query.programCode ||
        body.programCode) as string | undefined,
      programId: (params.programId ||
        (isProgramEndpoint ? params.id : undefined) ||
        query.programId ||
        body.programId) as string | undefined,
      ownerId: (params.ownerId || query.ownerId || body.ownerId || body.createdByUserId) as
        string | undefined,
      studentId: (params.studentId || query.studentId || body.studentId) as string | undefined,
      targetUserId: (params.userId || (isUserEndpoint ? params.id : undefined)) as
        string | undefined,
    };
  }
}
