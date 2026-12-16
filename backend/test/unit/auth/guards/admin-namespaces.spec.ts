import 'reflect-metadata';

import { ReviewerApplicationsController } from '../../../../src/achievements/reviewer-applications.controller';
import { ADMIN_ROLE_CODES } from '../../../../src/auth/admin-roles.constants';
import type { RoleCode } from '../../../../src/auth/auth.types';
import { REQUIRED_ROLES_KEY } from '../../../../src/auth/decorators/roles.decorator';
import { ProgramCyclesController } from '../../../../src/cycles/program-cycles.controller';
import { ProgramClassesController } from '../../../../src/program-classes/program-classes.controller';
import { ProgramsController } from '../../../../src/programs/programs.controller';
import { RolesController } from '../../../../src/roles/roles.controller';
import { ScoringController } from '../../../../src/scoring/scoring.controller';
import { UsersController } from '../../../../src/users/users.controller';

const ADMIN_NAMESPACES = [
  ProgramsController,
  ProgramClassesController,
  ProgramCyclesController,
  ScoringController,
  ReviewerApplicationsController,
  UsersController,
  RolesController,
];

describe('admin namespaces role boundary', () => {
  it.each(ADMIN_NAMESPACES.map((controller) => ({ controller, name: controller.name })))(
    '$name denies STUDENT at the controller level',
    ({ controller }) => {
      const requiredRoles = Reflect.getMetadata(REQUIRED_ROLES_KEY, controller) as
        RoleCode[] | undefined;

      expect(requiredRoles).toBeDefined();
      expect(requiredRoles).not.toContain('STUDENT');
      expect(requiredRoles).toEqual(expect.arrayContaining([...ADMIN_ROLE_CODES]));
    },
  );
});
