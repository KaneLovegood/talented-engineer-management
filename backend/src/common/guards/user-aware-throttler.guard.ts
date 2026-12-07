import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { Request } from 'express';

/**
 * Tracks rate-limit quotas per authenticated user (`sub` claim in access_token cookie
 * or Authorization Bearer token) on non-auth endpoints so multiple students/staff sharing
 * a university NAT/Wi-Fi IP do not exhaust a single IP bucket, while preserving strict
 * per-IP throttling on `/api/auth/*` endpoints.
 */
@Injectable()
export class UserAwareThrottlerGuard extends ThrottlerGuard {
  protected override async getTracker(req: Record<string, any>): Promise<string> {
    const request = req as Request & { cookies?: Record<string, string>; user?: { id?: string } };
    const url = request.originalUrl || request.url || '';

    if (!url.startsWith('/api/auth/')) {
      if (request.user?.id) {
        return `user:${request.user.id}`;
      }
      const userIdFromToken = this.extractSubFromRequest(request);
      if (userIdFromToken) {
        return `user:${userIdFromToken}`;
      }
    }

    const ips = Array.isArray(request.ips) ? request.ips : [];
    return ips.length > 0 ? ips[0] : (request.ip ?? 'unknown-ip');
  }

  private extractSubFromRequest(
    request: Request & { cookies?: Record<string, string> },
  ): string | null {
    let rawToken = request.cookies?.access_token;
    if (!rawToken) {
      const cookieHeader = request.headers?.cookie;
      if (typeof cookieHeader === 'string') {
        const match = /(?:^|;\s*)access_token=([^;]+)/.exec(cookieHeader);
        if (match?.[1]) {
          rawToken = decodeURIComponent(match[1]);
        }
      }
    }
    if (!rawToken) {
      const authHeader = request.headers?.authorization;
      if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
        rawToken = authHeader.slice(7).trim();
      }
    }
    if (!rawToken) {
      return null;
    }

    const parts = rawToken.split('.');
    if (parts.length !== 3 || !parts[1]) {
      return null;
    }
    try {
      const payloadJson = Buffer.from(parts[1], 'base64url').toString('utf8');
      const payload = JSON.parse(payloadJson) as { sub?: unknown; tokenType?: unknown };
      if (
        payload.tokenType === 'access' &&
        typeof payload.sub === 'string' &&
        payload.sub.length > 0 &&
        payload.sub.length <= 128
      ) {
        return payload.sub;
      }
    } catch {
      return null;
    }
    return null;
  }
}
