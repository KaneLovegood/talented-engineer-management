import { jwtDecode } from 'jwt-decode';
import { type NextRequest, NextResponse } from 'next/server';

import { canRoleAccessDashboardPath } from '@/features/auth/authorization';
import { isCapacitorMobileUserAgent } from '@/features/auth/mobile-shell';
import { isRoleCode, type RoleCode } from '@/features/auth/types/auth.types';

const ACCESS_TOKEN_COOKIE = 'access_token';
const AUTH_VERSION = 1;

interface AccessTokenClaims {
  authVersion?: unknown;
  exp?: unknown;
  role?: unknown;
  sessionId?: unknown;
  sub?: unknown;
  tokenType?: unknown;
}

function readOptimisticRole(token: string | undefined): RoleCode | null {
  if (!token) {
    return null;
  }

  try {
    // This intentionally decodes only enough state for an early UX redirect.
    // The access JWT may be expired while a refresh session is still valid,
    // and NestJS verifies its signature, expiry, database role, and scope before
    // serving any protected data.
    const claims = jwtDecode<AccessTokenClaims>(token);

    if (
      claims.authVersion !== AUTH_VERSION ||
      claims.tokenType !== 'access' ||
      !isRoleCode(claims.role) ||
      typeof claims.exp !== 'number' ||
      typeof claims.sessionId !== 'string' ||
      !claims.sessionId ||
      typeof claims.sub !== 'string' ||
      !claims.sub
    ) {
      return null;
    }

    return claims.role;
  } catch {
    return null;
  }
}

function loginRedirect(request: NextRequest): NextResponse {
  const loginUrl = new URL('/login', request.url);
  loginUrl.searchParams.set('redirect', `${request.nextUrl.pathname}${request.nextUrl.search}`);

  return NextResponse.redirect(loginUrl);
}

export function proxy(request: NextRequest) {
  const { nextUrl } = request;
  const isDashboardRoute = nextUrl.pathname.startsWith('/dashboard');
  const role = readOptimisticRole(request.cookies.get(ACCESS_TOKEN_COOKIE)?.value);

  if (isDashboardRoute && !role) {
    return loginRedirect(request);
  }

  const defaultHome = '/dashboard';

  if (
    isDashboardRoute &&
    role &&
    nextUrl.pathname !== defaultHome &&
    !canRoleAccessDashboardPath([role], nextUrl.pathname)
  ) {
    return NextResponse.redirect(new URL(defaultHome, request.url));
  }

  if ((nextUrl.pathname === '/' || nextUrl.pathname === '/login') && role) {
    return NextResponse.redirect(new URL(defaultHome, request.url));
  }

  if (
    nextUrl.pathname === '/' &&
    !role &&
    isCapacitorMobileUserAgent(request.headers.get('user-agent'))
  ) {
    return NextResponse.redirect(new URL('/login', request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/', '/login', '/dashboard/:path*'],
};
