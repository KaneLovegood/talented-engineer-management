import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

@Injectable()
export class CsrfGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly configService: ConfigService,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    if (SAFE_METHODS.has(request.method.toUpperCase())) {
      return true;
    }

    const originHeader = request.headers.origin;
    const refererHeader = request.headers.referer;
    let requestOrigin: string | undefined =
      typeof originHeader === 'string' ? originHeader : undefined;

    if (!requestOrigin && typeof refererHeader === 'string') {
      try {
        requestOrigin = new URL(refererHeader).origin;
      } catch {
        // Malformed Referer URL
      }
    }

    const rawFrontendUrls = this.configService.getOrThrow<string>('FRONTEND_URL');
    const allowedOrigins = rawFrontendUrls
      .split(',')
      .map((url) => {
        try {
          return new URL(url.trim()).origin;
        } catch {
          return url.trim();
        }
      })
      .filter(Boolean);

    // Exact match comparison against whitelist - strictly prevents substring / regex subdomain spoofing
    if (!requestOrigin || !allowedOrigins.includes(requestOrigin)) {
      throw new ForbiddenException('Yêu cầu không đến từ nguồn giao diện được phép.');
    }

    return true;
  }
}
