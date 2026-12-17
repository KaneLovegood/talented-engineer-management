import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';

import { AuthService } from '../auth.service';
import type { AuthUser } from '../auth.types';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';

interface AuthenticatedRequest extends Request {
  user?: AuthUser;
}

@Injectable()
export class AccessTokenGuard implements CanActivate {
  constructor(
    private readonly authService: AuthService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const accessToken = this.readCookie(request, 'access_token');

    if (!accessToken) {
      throw new UnauthorizedException('Thiếu access token.');
    }

    request.user = await this.authService.authenticateAccessToken(accessToken);
    const isStudent = request.user.roleCodes.includes('STUDENT');
    const requestPath = (request.originalUrl ?? request.url ?? '').split('?')[0];
    const isSessionSelfEndpoint =
      requestPath === '/api/auth/me' || requestPath.endsWith('/auth/me');
    if (
      isStudent &&
      !isSessionSelfEndpoint &&
      (await this.authService.isStudentMaintenanceBlocked?.())
    ) {
      throw new ServiceUnavailableException({
        code: 'SYSTEM_MAINTENANCE',
        message: 'Hệ thống hiện đang bảo trì. Sinh viên tạm thời không thể truy cập.',
      });
    }
    return true;
  }

  private readCookie(request: Request, name: string): string | undefined {
    const cookieHeader = request.headers.cookie;

    if (!cookieHeader) {
      return undefined;
    }

    for (const cookie of cookieHeader.split(';')) {
      const separatorIndex = cookie.indexOf('=');

      if (separatorIndex === -1) {
        continue;
      }

      const cookieName = cookie.slice(0, separatorIndex).trim();

      if (cookieName === name) {
        return decodeURIComponent(cookie.slice(separatorIndex + 1).trim());
      }
    }

    return undefined;
  }
}
