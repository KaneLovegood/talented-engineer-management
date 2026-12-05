import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test, type TestingModule } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';

import { AppModule } from '../src/app.module';
import { DEMO_PASSWORD } from '../src/auth/demo-users.data';
import { DomainExceptionFilter } from '../src/common/filters/domain-exception.filter';
import {
  DEMO_IDENTIFIERS,
  type RoleSession,
  type RoleSessionKey,
  SCREENSHOT_MATRIX_EXPECTATIONS,
} from './rbac-e2e.helpers';

jest.setTimeout(60_000);

const DUMMY_UUID_V7 = '01900000-0000-7000-8000-000000000000';

describe('RBAC Live Matrix Verification Across All 8 Roles (e2e)', () => {
  let app: NestExpressApplication & INestApplication<App>;
  let originHeader = 'http://localhost:4000';
  const sessions = {} as Record<RoleSessionKey, RoleSession>;

  const apiGet = (role: RoleSessionKey, path: string, ip = '10.10.0.50') =>
    request(app.getHttpServer())
      .get(path)
      .set('Cookie', sessions[role].cookies)
      .set('X-Forwarded-For', ip);

  const apiMutate = (
    role: RoleSessionKey,
    method: 'post' | 'patch' | 'put' | 'delete',
    path: string,
    body?: Record<string, unknown>,
    ip = '10.10.0.50',
  ) => {
    const req = request(app.getHttpServer())
      [method](path)
      .set('Cookie', sessions[role].cookies)
      .set('Origin', originHeader)
      .set('X-Forwarded-For', ip);
    return body ? req.send(body) : req;
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication<NestExpressApplication>() as NestExpressApplication &
      INestApplication<App>;
    const configService = app.get(ConfigService);
    const configuredFrontend = configService.get<string>('FRONTEND_URL') ?? 'http://localhost:4000';
    originHeader = configuredFrontend.split(',')[0].trim();

    app.set('trust proxy', 'loopback');
    app.setGlobalPrefix('api');
    app.useGlobalFilters(new DomainExceptionFilter());
    app.useGlobalPipes(
      new ValidationPipe({
        forbidNonWhitelisted: true,
        transform: true,
        whitelist: true,
      }),
    );
    await app.init();

    let idx = 1;
    for (const [key, identifier] of Object.entries(DEMO_IDENTIFIERS) as Array<
      [RoleSessionKey, string]
    >) {
      const clientIp = `10.10.1.${idx++}`;
      const loginRes = await request(app.getHttpServer())
        .post('/api/auth/login')
        .set('Origin', originHeader)
        .set('X-Forwarded-For', clientIp)
        .send({ identifier, password: DEMO_PASSWORD });
      expect([200, 201]).toContain(loginRes.status);

      const rawCookies = loginRes.headers['set-cookie'];
      let cookieList: string[] = [];
      if (Array.isArray(rawCookies)) {
        cookieList = rawCookies;
      } else if (rawCookies) {
        cookieList = [String(rawCookies)];
      }
      const cookieHeader = cookieList.map((item) => item.split(';')[0]).join('; ');

      const meRes = await request(app.getHttpServer())
        .get('/api/auth/me')
        .set('Cookie', cookieHeader)
        .set('X-Forwarded-For', clientIp)
        .expect(200);

      sessions[key] = {
        cookies: cookieHeader,
        permissions: meRes.body.permissions ?? [],
        roleCodes: meRes.body.roleCodes ?? [],
      };
    }
  });

  afterAll(async () => {
    if (sessions.admin?.cookies) {
      await apiMutate('admin', 'delete', '/api/academic-units/majors/E2EMJ').catch(() => undefined);
      await apiMutate('admin', 'delete', '/api/academic-units/faculties/E2EFC').catch(
        () => undefined,
      );
    }
    if (app) {
      await app.close();
    }
  });

  describe('1. Exact /api/auth/me permission sets vs the 7 screenshots', () => {
    it.each(SCREENSHOT_MATRIX_EXPECTATIONS)('matches $label', ({ checked, role, unchecked }) => {
      const perms = new Set(sessions[role].permissions);
      for (const code of checked) {
        expect(perms.has(code)).toBe(true);
      }
      for (const code of unchecked) {
        expect(perms.has(code)).toBe(false);
      }
    });
  });

  describe('2. Live HTTP read & write matrix enforcement across all 8 roles', () => {
    it('enforces read endpoints across all 7 staff roles and student', async () => {
      const allStaff: RoleSessionKey[] = [
        'admin',
        'schoolLeadership',
        'academicAffairs',
        'facultyLeadership',
        'facultyAdmin',
        'majorHead',
        'coordinator',
      ];

      for (const role of allStaff) {
        await apiGet(role, '/api/programs').expect(200);
        await apiGet(role, '/api/program-cycles').expect(200);
        await apiGet(role, '/api/academic-units/faculties').expect(200);
        await apiGet(role, '/api/academic-units/majors').expect(200);
        await apiGet(role, '/api/academic-units/lecturers').expect(200);
        await apiGet(role, '/api/academic-units/students?majorCode=SE').expect(200);
        await apiGet(role, '/api/achievements/types').expect(200);
      }

      for (const role of [
        'admin',
        'schoolLeadership',
        'academicAffairs',
        'facultyLeadership',
        'majorHead',
        'coordinator',
      ] as RoleSessionKey[]) {
        await apiGet(role, '/api/program-cycles/proposals').expect(200);
        await apiGet(role, '/api/scoring/rule-sets').expect(200);
        await apiGet(role, '/api/scoring/criterion-templates').expect(200);
        await apiGet(role, '/api/template-library').expect(200);
        await apiGet(role, '/api/users/search-share?q=demo').expect(200);
      }
      await apiGet('facultyAdmin', '/api/program-cycles/proposals').expect(403);
      await apiGet('facultyAdmin', '/api/scoring/rule-sets').expect(403);
      await apiGet('facultyAdmin', '/api/scoring/criterion-templates').expect(403);

      for (const role of [
        'admin',
        'schoolLeadership',
        'academicAffairs',
        'facultyLeadership',
        'facultyAdmin',
        'majorHead',
      ] as RoleSessionKey[]) {
        await apiGet(role, '/api/users/coordinators').expect(200);
        await apiGet(role, '/api/users/creation-options').expect(200);
      }
      await apiGet('coordinator', '/api/users/coordinators').expect(403);

      await apiGet('admin', '/api/users').expect(200);
      await apiGet('admin', '/api/roles').expect(200);
      await apiGet('admin', '/api/system-config/admin').expect(200);
      for (const role of [
        'schoolLeadership',
        'academicAffairs',
        'facultyLeadership',
        'majorHead',
        'coordinator',
      ] as RoleSessionKey[]) {
        await apiGet(role, '/api/users').expect(403);
        await apiGet(role, '/api/roles').expect(403);
        await apiGet(role, '/api/system-config/admin').expect(403);
      }
      await apiGet('facultyAdmin', '/api/users').expect(403);
      await apiGet('facultyAdmin', '/api/system-config/admin').expect(403);

      await apiGet('student', '/api/academic-units/students?majorCode=SE').expect(403);
      await apiGet('student', '/api/program-cycles/proposals').expect(403);
      await apiGet('student', '/api/users/coordinators').expect(403);
    });

    it('lets MAJOR_HEAD perform full Major CRUD in scope and blocks forbidden mutations', async () => {
      try {
        const createRes = await apiMutate('majorHead', 'post', '/api/academic-units/majors', {
          code: 'E2EMJ',
          facultyCode: 'FIT',
          name: 'Ngành Kiểm Thử E2E',
        }).expect(201);
        expect(createRes.body.code).toBe('E2EMJ');

        const majorsRes = await apiGet(
          'majorHead',
          '/api/academic-units/majors?facultyCode=FIT',
        ).expect(200);
        expect(majorsRes.body.some((m: { code: string }) => m.code === 'E2EMJ')).toBe(true);

        const updateRes = await apiMutate('majorHead', 'put', '/api/academic-units/majors/E2EMJ', {
          name: 'Ngành Kiểm Thử E2E Cập Nhật',
        }).expect(200);
        expect(updateRes.body.name).toBe('Ngành Kiểm Thử E2E Cập Nhật');

        await apiMutate('majorHead', 'delete', '/api/academic-units/majors/E2EMJ').expect(200);
      } finally {
        await apiMutate('admin', 'delete', '/api/academic-units/majors/E2EMJ').catch(
          () => undefined,
        );
      }

      await apiMutate('majorHead', 'post', '/api/academic-units/faculties', {
        code: 'E2ENO',
        name: 'Khoa Không Được Tạo',
      }).expect(403);
      await apiMutate(
        'majorHead',
        'post',
        `/api/program-cycles/${DUMMY_UUID_V7}/paper-applications`,
        {},
      ).expect(403);
      await apiMutate(
        'majorHead',
        'post',
        `/api/program-cycles/${DUMMY_UUID_V7}/proposal/forward-to-rector`,
        {},
      ).expect(403);
    });

    it('lets FACULTY_LEADERSHIP perform full Faculty CRUD and blocks Major/Student mutations', async () => {
      try {
        const createRes = await apiMutate(
          'facultyLeadership',
          'post',
          '/api/academic-units/faculties',
          { code: 'E2EFC', name: 'Khoa Kiểm Thử E2E' },
        ).expect(201);
        expect(createRes.body.code).toBe('E2EFC');

        const listRes = await apiGet('facultyLeadership', '/api/academic-units/faculties').expect(
          200,
        );
        expect(listRes.body.some((f: { code: string }) => f.code === 'E2EFC')).toBe(true);

        const updateRes = await apiMutate(
          'facultyLeadership',
          'put',
          '/api/academic-units/faculties/E2EFC',
          { name: 'Khoa Kiểm Thử E2E Cập Nhật' },
        ).expect(200);
        expect(updateRes.body.name).toBe('Khoa Kiểm Thử E2E Cập Nhật');

        await apiMutate(
          'facultyLeadership',
          'delete',
          '/api/academic-units/faculties/E2EFC',
        ).expect(200);
      } finally {
        await apiMutate('admin', 'delete', '/api/academic-units/faculties/E2EFC').catch(
          () => undefined,
        );
      }

      await apiMutate('facultyLeadership', 'post', '/api/academic-units/majors', {
        code: 'E2ENO',
        facultyCode: 'FIT',
        name: 'Ngành Cấm',
      }).expect(403);
      await apiMutate(
        'facultyLeadership',
        'post',
        '/api/academic-units/majors/SE/students',
        {},
      ).expect(403);
      await apiMutate(
        'facultyLeadership',
        'post',
        `/api/program-cycles/${DUMMY_UUID_V7}/proposal/rector-decision`,
        {},
      ).expect(403);
    });

    it('enforces mutation boundaries for COORDINATOR, FACULTY_ADMIN, SCHOOL_LEADERSHIP & ACADEMIC_AFFAIRS', async () => {
      await apiMutate('coordinator', 'post', '/api/programs', {}).expect(403);
      await apiMutate('coordinator', 'post', '/api/program-cycles', {}).expect(403);
      await apiMutate('coordinator', 'post', '/api/academic-units/majors', {
        code: 'E2ENO',
        facultyCode: 'FIT',
        name: 'Ngành Cấm',
      }).expect(403);

      await apiMutate('facultyAdmin', 'post', '/api/academic-units/majors/SE/students', {}).expect(
        403,
      );
      await apiMutate(
        'facultyAdmin',
        'delete',
        `/api/academic-units/majors/SE/students/${DUMMY_UUID_V7}`,
      ).expect(403);
      await apiMutate(
        'facultyAdmin',
        'post',
        `/api/program-cycles/${DUMMY_UUID_V7}/proposal/submit`,
        {},
      ).expect(403);

      for (const role of ['schoolLeadership', 'academicAffairs'] as RoleSessionKey[]) {
        await apiMutate(role, 'post', '/api/programs', {}).expect(403);
        await apiMutate(role, 'post', '/api/program-cycles', {}).expect(403);
        await apiMutate(
          role,
          'post',
          `/api/program-cycles/${DUMMY_UUID_V7}/proposal/submit`,
          {},
        ).expect(403);
        await apiMutate(role, 'post', '/api/academic-units/majors/SE/students', {}).expect(403);
      }

      await apiMutate(
        'academicAffairs',
        'post',
        `/api/program-cycles/${DUMMY_UUID_V7}/paper-applications`,
        {},
      ).expect(403);
      await apiMutate(
        'academicAffairs',
        'post',
        `/api/program-cycles/${DUMMY_UUID_V7}/remind-unsubmitted`,
        {},
      ).expect(403);

      const cyclesRes = await apiGet('schoolLeadership', '/api/program-cycles').expect(200);
      const firstCycleId = cyclesRes.body?.[0]?.id as string | undefined;
      if (firstCycleId) {
        const remindRes = await apiMutate(
          'schoolLeadership',
          'post',
          `/api/program-cycles/${firstCycleId}/remind-unsubmitted`,
          { applicationIds: [DUMMY_UUID_V7] },
        );
        expect([200, 201]).toContain(remindRes.status);
      }
    });
  });
});
