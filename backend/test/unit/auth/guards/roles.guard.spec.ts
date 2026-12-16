import { type ExecutionContext } from '@nestjs/common';
import type { Reflector } from '@nestjs/core';

import type { AuthUser, RoleCode } from '../../../../src/auth/auth.types';
import { IS_PUBLIC_KEY } from '../../../../src/auth/decorators/public.decorator';
import { REQUIRED_ROLES_KEY } from '../../../../src/auth/decorators/roles.decorator';
import { RolesGuard } from '../../../../src/auth/guards/roles.guard';

function context(user?: AuthUser): ExecutionContext {
  return {
    getClass: () => class TestController {},
    getHandler: () => function handler() {},
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  } as unknown as ExecutionContext;
}

function guard(options: { isPublic?: boolean; roles?: RoleCode[] }): RolesGuard {
  const reflector = {
    getAllAndOverride: jest.fn((key: string) => {
      if (key === IS_PUBLIC_KEY) {
        return options.isPublic;
      }
      if (key === REQUIRED_ROLES_KEY) {
        return options.roles;
      }
      return undefined;
    }),
  };
  return new RolesGuard(reflector as unknown as Reflector);
}

const student: AuthUser = {
  createdAt: null,
  email: 'student@iuh.edu.vn',
  facultyCodes: [],
  id: 'student-id',
  institutionalCode: 'student',
  majorCodes: [],
  name: 'Student',
  programIds: [],
  roleCodes: ['STUDENT'],
};

describe('RolesGuard', () => {
  it('allows explicitly public endpoints', () => {
    expect(guard({ isPublic: true }).canActivate(context())).toBe(true);
  });

  it('passes through when an endpoint has no role policy (handled by PermissionsGuard)', () => {
    expect(guard({}).canActivate(context(student))).toBe(true);
  });

  it('allows exactly one matching database role', () => {
    expect(guard({ roles: ['STUDENT'] }).canActivate(context(student))).toBe(true);
  });

  it('allows a request context containing multiple roles if at least one matches', () => {
    expect(
      guard({ roles: ['STUDENT'] }).canActivate(
        context({ ...student, roleCodes: ['STUDENT', 'MAJOR_HEAD'] }),
      ),
    ).toBe(true);
  });
});
