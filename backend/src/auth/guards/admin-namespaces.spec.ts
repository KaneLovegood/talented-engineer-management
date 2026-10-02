import 'reflect-metadata';

import { ReviewerApplicationsController } from '../../achievements/reviewer-applications.controller';
import { ProgramCyclesController } from '../../cycles/program-cycles.controller';
import { ProgramClassesController } from '../../program-classes/program-classes.controller';
import { ProgramsController } from '../../programs/programs.controller';
import { RolesController } from '../../roles/roles.controller';
import { ScoringController } from '../../scoring/scoring.controller';
import { UsersController } from '../../users/users.controller';
import { ADMIN_ROLE_CODES } from '../admin-roles.constants';
import type { RoleCode } from '../auth.types';
import { REQUIRED_ROLES_KEY } from '../decorators/roles.decorator';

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
