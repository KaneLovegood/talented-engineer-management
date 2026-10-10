import { SetMetadata } from '@nestjs/common';

import type { RbacScope } from '../rbac.types';

export const REQUIRED_PERMISSIONS_KEY = 'requiredPermissions';

export interface PermissionRequirement {
  permission: string;
  scopeField?: string;
  scopeRequired?: RbacScope;
  anyOf?: string[];
}

export const RequirePermission = (
  permission: string,
  options?: { scopeField?: string; scopeRequired?: RbacScope },
) =>
  SetMetadata(REQUIRED_PERMISSIONS_KEY, [
    {
      permission,
      scopeField: options?.scopeField,
      scopeRequired: options?.scopeRequired,
    },
  ]);

export const RequireAnyPermission = (...permissions: string[]) =>
  SetMetadata(REQUIRED_PERMISSIONS_KEY, [
    {
      permission: permissions[0] ?? '',
      anyOf: permissions,
    },
  ]);

export const RequirePermissions = (...requirements: PermissionRequirement[]) =>
  SetMetadata(REQUIRED_PERMISSIONS_KEY, requirements);
