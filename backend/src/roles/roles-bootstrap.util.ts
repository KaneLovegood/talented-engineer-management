import type { Model } from 'mongoose';

import {
  type RbacScope,
  ROLE_BASE_PERMISSIONS,
  ROLE_DEFAULT_SCOPES,
  SYSTEM_PERMISSIONS,
} from '../auth/rbac.types';
import type { AuthUserDocument } from '../auth/schemas/auth-user.schema';
import type { PermissionDocument } from '../auth/schemas/permission.schema';
import type { RoleDocument, RoleEmbeddedPermission } from '../auth/schemas/role.schema';
import {
  REFERENCE_CACHE_KEYS,
  type ReferenceCacheService,
} from '../common/cache/reference-cache.service';
import { migrateStudentAndProposalPermissions } from './rbac-permission-migration.util';

const MAJOR_HEAD_CYCLE_APPROVE_MIGRATION = 'qa026_major_head_cycle_approve';

export function defaultPermissionsForRole(roleCode: string): RoleEmbeddedPermission[] {
  const basePerms = ROLE_BASE_PERMISSIONS[roleCode] ?? [];
  const defaultScope =
    (ROLE_DEFAULT_SCOPES[roleCode] === 'PROGRAM' ? 'MAJOR' : ROLE_DEFAULT_SCOPES[roleCode]) ||
    'ALL';
  return basePerms.map((permissionCode) => ({
    permissionCode,
    scope: defaultScope as RbacScope,
    scopes: [defaultScope as RbacScope],
  }));
}

export async function bootstrapRolesAndPermissions(options: {
  permissionModel: Model<PermissionDocument>;
  referenceCache?: ReferenceCacheService;
  roleModel: Model<RoleDocument>;
  userModel: Model<AuthUserDocument>;
}): Promise<void> {
  const { permissionModel, referenceCache, roleModel, userModel } = options;

  const [hadStudentCatalog, hadProposalCatalog] =
    typeof permissionModel.exists === 'function'
      ? await Promise.all([
          permissionModel.exists({ code: 'STUDENT_READ' }),
          permissionModel.exists({ code: 'PROPOSAL_READ' }),
        ])
      : [false, false];

  await permissionModel.bulkWrite(
    SYSTEM_PERMISSIONS.map((perm) => ({
      updateOne: {
        filter: { code: perm.code },
        update: {
          $set: {
            action: perm.action,
            code: perm.code,
            description: perm.description,
            name: perm.name,
            resource: perm.resource,
          },
        },
        upsert: true,
      },
    })),
  );

  const rolesWithLegacy = await roleModel.find({
    'permissions.permissionCode': { $regex: /^ACADEMIC_UNIT_/ },
  });
  for (const r of rolesWithLegacy) {
    const newPerms = [...(r.permissions || [])];
    for (const p of r.permissions || []) {
      if (p.permissionCode.startsWith('ACADEMIC_UNIT_')) {
        const action = p.permissionCode.replace('ACADEMIC_UNIT_', '');
        newPerms.push(
          { permissionCode: `FACULTY_${action}`, scope: p.scope, scopes: p.scopes },
          { permissionCode: `MAJOR_${action}`, scope: p.scope, scopes: p.scopes },
        );
      }
    }
    r.permissions = newPerms.filter((p) => !p.permissionCode.startsWith('ACADEMIC_UNIT_'));
    await r.save();
  }

  const rolesWithSysConfig = await roleModel.find({
    'permissions.permissionCode': { $regex: /^SYSTEM_CONFIG_/ },
  });
  for (const r of rolesWithSysConfig) {
    const perms = r.permissions || [];
    const hasSeo = perms.some((p) => p.permissionCode.startsWith('SEO_CONFIG_'));
    if (!hasSeo) {
      const added = perms
        .filter((p) => p.permissionCode.startsWith('SYSTEM_CONFIG_'))
        .map((p) => ({
          permissionCode: p.permissionCode.replace('SYSTEM_CONFIG_', 'SEO_CONFIG_'),
          scope: p.scope,
          scopes: p.scopes,
        }));
      r.permissions = [...perms, ...added];
      await r.save();
    }
  }

  let migratedAny = await migrateStudentAndProposalPermissions({
    hadProposalCatalog: Boolean(hadProposalCatalog),
    hadStudentCatalog: Boolean(hadStudentCatalog),
    roleModel,
    userModel,
  });

  const validCodes = SYSTEM_PERMISSIONS.map((p) => p.code);
  await permissionModel.deleteMany({ code: { $nin: validCodes } });
  await roleModel.updateMany(
    {},
    {
      $pull: {
        permissions: { permissionCode: { $nin: validCodes } },
      },
    },
  );

  for (const [code, scope] of Object.entries(ROLE_DEFAULT_SCOPES)) {
    await roleModel.updateOne(
      { code, $or: [{ scopeType: { $exists: false } }, { scopeType: null }] },
      { $set: { scopeType: scope } },
    );
  }

  for (const [roleCode, perms] of Object.entries(ROLE_BASE_PERMISSIONS)) {
    if (roleCode === 'SYSTEM_ADMINISTRATOR' || roleCode === 'STUDENT') {
      continue;
    }

    const existingRole = await roleModel.findOne({ code: roleCode });
    if (!existingRole) {
      continue;
    }

    if (
      roleCode === 'MAJOR_HEAD' &&
      !(existingRole.appliedMigrations ?? []).includes(MAJOR_HEAD_CYCLE_APPROVE_MIGRATION)
    ) {
      const currentPerms = Array.isArray(existingRole.permissions)
        ? [...existingRole.permissions]
        : [];
      const hasCycleLifecycle =
        currentPerms.some((p) => p.permissionCode === 'PROGRAM_CYCLE_CREATE') ||
        currentPerms.some((p) => p.permissionCode === 'PROGRAM_CYCLE_UPDATE');
      if (
        (hasCycleLifecycle || !existingRole.permissionsConfigured) &&
        !currentPerms.some((p) => p.permissionCode === 'PROGRAM_CYCLE_APPROVE')
      ) {
        currentPerms.push({
          permissionCode: 'PROGRAM_CYCLE_APPROVE',
          scope: 'MAJOR',
          scopes: ['MAJOR'],
        });
        existingRole.permissions = currentPerms;
      }
      existingRole.appliedMigrations = [
        ...(existingRole.appliedMigrations ?? []),
        MAJOR_HEAD_CYCLE_APPROVE_MIGRATION,
      ];
      await existingRole.save();
      migratedAny = true;
    }

    if (!existingRole.permissionsConfigured) {
      const defaultScope =
        (ROLE_DEFAULT_SCOPES[roleCode] === 'PROGRAM' ? 'MAJOR' : ROLE_DEFAULT_SCOPES[roleCode]) ||
        'ALL';

      let modified = false;
      const currentPerms = Array.isArray(existingRole.permissions)
        ? [...existingRole.permissions]
        : [];

      for (const permCode of perms) {
        if (!currentPerms.some((p) => p.permissionCode === permCode)) {
          const scope =
            roleCode === 'MAJOR_HEAD' && permCode === 'PROGRAM_INCREMENT_TALENTED_ENGINEER_YEAR'
              ? 'MAJOR'
              : roleCode === 'KSTN_PROGRAM_COORDINATOR' &&
                  permCode === 'PROGRAM_INCREMENT_TALENTED_ENGINEER_YEAR'
                ? 'OWN'
                : defaultScope;
          currentPerms.push({
            permissionCode: permCode,
            scope: scope as RbacScope,
            scopes: [scope as RbacScope],
          });
          modified = true;
        }
      }

      if (modified) {
        existingRole.permissions = currentPerms;
        await existingRole.save();
        migratedAny = true;
      }
    }
  }

  if (migratedAny) {
    await referenceCache?.invalidate(REFERENCE_CACHE_KEYS.ROLES_ALL);
  }
}
