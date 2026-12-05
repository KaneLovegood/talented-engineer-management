import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';

import { proxy } from '@/proxy';

function makeToken(role: string): string {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const payload = Buffer.from(
    JSON.stringify({
      authVersion: 1,
      exp: Math.floor(Date.now() / 1000) + 3600,
      role,
      sessionId: 'test-session-id',
      sub: 'test-user-id',
      tokenType: 'access',
    }),
  ).toString('base64url');
  return `${header}.${payload}.signature`;
}

function createRequest(
  pathname: string,
  options?: { token?: string; userAgent?: string } | string,
): NextRequest {
  const url = `http://localhost:4000${pathname}`;
  const headers = new Headers();
  const token = typeof options === 'string' ? options : options?.token;
  const userAgent = typeof options === 'string' ? undefined : options?.userAgent;

  if (token) {
    headers.set('cookie', `access_token=${token}`);
  }
  if (userAgent) {
    headers.set('user-agent', userAgent);
  }
  return new NextRequest(url, { headers });
}

describe('proxy middleware routing', () => {
  it('allows unauthenticated web browser to open / (landing page)', () => {
    const webRes = proxy(
      createRequest('/', {
        userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/134.0.0.0',
      }),
    );
    expect(webRes.headers.get('location')).toBeNull();

    const mobileBrowserRes = proxy(
      createRequest('/', {
        userAgent:
          'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/134.0.0.0 Mobile Safari/537.36',
      }),
    );
    expect(mobileBrowserRes.headers.get('location')).toBeNull();
  });

  it('redirects unauthenticated Capacitor mobile app from / straight to /login', () => {
    const mobileAppRootRes = proxy(
      createRequest('/', {
        userAgent:
          'Mozilla/5.0 (Linux; Android 15; Pixel 9; wv) AppleWebKit/537.36 Mobile Safari/537.36 KSTNMobile/1.0',
      }),
    );
    expect(mobileAppRootRes.status).toBe(307);
    expect(mobileAppRootRes.headers.get('location')).toBe('http://localhost:4000/login');

    const mobileAppLoginRes = proxy(
      createRequest('/login', {
        userAgent:
          'Mozilla/5.0 (Linux; Android 15; Pixel 9; wv) AppleWebKit/537.36 Mobile Safari/537.36 KSTNMobile/1.0',
      }),
    );
    expect(mobileAppLoginRes.headers.get('location')).toBeNull();
  });

  it('redirects unauthenticated user from /dashboard to login', () => {
    const req = createRequest('/dashboard');
    const res = proxy(req);
    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe('http://localhost:4000/login?redirect=%2Fdashboard');
  });

  describe('STUDENT role', () => {
    const studentToken = makeToken('STUDENT');

    it('redirects / and /login to /dashboard', () => {
      const resRoot = proxy(createRequest('/', studentToken));
      expect(resRoot.status).toBe(307);
      expect(resRoot.headers.get('location')).toBe('http://localhost:4000/dashboard');

      const resLogin = proxy(createRequest('/login', studentToken));
      expect(resLogin.status).toBe(307);
      expect(resLogin.headers.get('location')).toBe('http://localhost:4000/dashboard');
    });

    it('allows access to valid student routes without redirect', () => {
      const allowed = [
        '/dashboard',
        '/dashboard/my-class',
        '/dashboard/achievements',
        '/dashboard/cycles',
      ];
      for (const path of allowed) {
        const res = proxy(createRequest(path, studentToken));
        expect(res.headers.get('location')).toBeNull();
      }
    });

    it('redirects away from staff routes to /dashboard', () => {
      const forbidden = [
        '/dashboard/programs',
        '/dashboard/users',
        '/dashboard/scoring',
        '/dashboard/admission-cycles',
      ];
      for (const path of forbidden) {
        const res = proxy(createRequest(path, studentToken));
        expect(res.status).toBe(307);
        expect(res.headers.get('location')).toBe('http://localhost:4000/dashboard');
      }
    });
  });

  describe('Staff roles (FACULTY_ADMINISTRATOR, MAJOR_HEAD, etc.)', () => {
    const staffRoles = [
      'FACULTY_ADMINISTRATOR',
      'MAJOR_HEAD',
      'KSTN_PROGRAM_COORDINATOR',
      'ACADEMIC_AFFAIRS_REPRESENTATIVE',
      'SCHOOL_LEADERSHIP',
      'FACULTY_LEADERSHIP_REPRESENTATIVE',
    ];

    for (const role of staffRoles) {
      it(`allows ${role} to access /dashboard as default start hub`, () => {
        const token = makeToken(role);
        const res = proxy(createRequest('/dashboard', token));
        expect(res.headers.get('location')).toBeNull();
      });

      it(`redirects ${role} from / and /login to /dashboard`, () => {
        const token = makeToken(role);
        const resRoot = proxy(createRequest('/', token));
        expect(resRoot.status).toBe(307);
        expect(resRoot.headers.get('location')).toBe('http://localhost:4000/dashboard');
      });

      it(`allows ${role} to access /dashboard/programs without redirect loop`, () => {
        const token = makeToken(role);
        const res = proxy(createRequest('/dashboard/programs', token));
        // Must NOT redirect /dashboard/programs to /dashboard/programs!
        expect(res.headers.get('location')).toBeNull();
      });

      it(`allows ${role} to access protected staff routes`, () => {
        const token = makeToken(role);
        const staffRoutes = [
          '/dashboard/programs',
          '/dashboard/admission-cycles',
          '/dashboard/cycles',
          '/dashboard/applications',
          '/dashboard/users',
          '/dashboard/scoring',
        ];
        for (const path of staffRoutes) {
          const res = proxy(createRequest(path, token));
          expect(res.headers.get('location')).toBeNull();
        }
      });

      it(`redirects ${role} away from student-only routes to /dashboard`, () => {
        const token = makeToken(role);
        const res = proxy(createRequest('/dashboard/my-class', token));
        expect(res.status).toBe(307);
        expect(res.headers.get('location')).toBe('http://localhost:4000/dashboard');
      });
    }
  });
});
