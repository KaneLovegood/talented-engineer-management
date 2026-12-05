import type { Model } from 'mongoose';

import { type RbacScope, ROLE_BASE_PERMISSIONS, ROLE_DEFAULT_SCOPES } from '../auth/rbac.types';
import type { AuthUserDocument } from '../auth/schemas/auth-user.schema';
import type { RoleDocument, RoleEmbeddedPermission } from '../auth/schemas/role.schema';

function resolveFallbackScope(role: RoleDocument): RbacScope {
  const configuredScope = role.scopeType ?? ROLE_DEFAULT_SCOPES[role.code];
  if (configuredScope === 'PROGRAM') {
    return 'MAJOR';
  }
  if (
    configuredScope === 'ALL' ||
    configuredScope === 'FACULTY' ||
    configuredScope === 'MAJOR' ||
    configuredScope === 'OWN'
  ) {
    return configuredScope;
  }
  return 'ALL';
}

function appendUniquePermissions(
  current: RoleEmbeddedPermission[],
  codes: string[],
  scope: RbacScope,
  scopes?: RbacScope[],
): boolean {
  let changed = false;
  const effectiveScopes = scopes?.length ? scopes : [scope];
  for (const code of codes) {
    if (!current.some((item) => item.permissionCode === code)) {
      current.push({ permissionCode: code, scope, scopes: effectiveScopes });
      changed = true;
    }
  }
  return changed;
}

export interface StudentProposalMigrationOptions {
  hadProposalCatalog: boolean;
  hadStudentCatalog: boolean;
  roleModel: Model<RoleDocument>;
  userModel: Model<AuthUserDocument>;
}

/**
 * Migrates legacy `PROGRAM_APPROVE` grants/revocations to `PROPOSAL_*` and performs a
 * safe one-time backfill for `STUDENT_*` and `PROPOSAL_*` on pre-existing configured roles
 * when those permission catalogs are introduced for the first time.
 */
export async function migrateStudentAndProposalPermissions({
  hadProposalCatalog,
  hadStudentCatalog,
  roleModel,
  userModel,
}: StudentProposalMigrationOptions): Promise<boolean> {
  let rolesChanged = false;

  // 1. Migrate legacy PROGRAM_APPROVE -> PROPOSAL_READ + PROPOSAL_APPROVE on roles
  const rolesWithProgramApprove = await roleModel.find({
    'permissions.permissionCode': 'PROGRAM_APPROVE',
  });
  for (const role of rolesWithProgramApprove) {
    const existing = [...(role.permissions || [])];
    const legacyEntry = existing.find((p) => p.permissionCode === 'PROGRAM_APPROVE');
    const scope = (legacyEntry?.scope ?? resolveFallbackScope(role)) as RbacScope;
    const scopes = legacyEntry?.scopes?.length ? legacyEntry.scopes : [scope];
    appendUniquePermissions(existing, ['PROPOSAL_READ', 'PROPOSAL_APPROVE'], scope, scopes);
    role.permissions = existing.filter((p) => p.permissionCode !== 'PROGRAM_APPROVE');
    await role.save();
    rolesChanged = true;
  }

  // 2. Migrate legacy PROGRAM_APPROVE on per-user permission overrides
  if (typeof userModel.updateMany === 'function') {
    await userModel.updateMany(
      { permissionGrants: 'PROGRAM_APPROVE' },
      { $addToSet: { permissionGrants: { $each: ['PROPOSAL_READ', 'PROPOSAL_APPROVE'] } } },
    );
    await userModel.updateMany(
      { permissionGrants: 'PROGRAM_APPROVE' },
      { $pull: { permissionGrants: 'PROGRAM_APPROVE' } },
    );
    await userModel.updateMany(
      { permissionRevocations: 'PROGRAM_APPROVE' },
      { $addToSet: { permissionRevocations: 'PROPOSAL_APPROVE' } },
    );
    await userModel.updateMany(
      { permissionRevocations: 'PROGRAM_APPROVE' },
      { $pull: { permissionRevocations: 'PROGRAM_APPROVE' } },
    );
  }

  if (hadStudentCatalog && hadProposalCatalog) {
    return rolesChanged;
  }

  // 3. One-time backfill for existing staff roles (including already-configured roles)
  // so upgrading an existing DB never unexpectedly locks users out of Students or Approval.
  const staffRoles = await roleModel.find({
    code: { $nin: ['SYSTEM_ADMINISTRATOR', 'STUDENT'] },
  });

  for (const role of staffRoles) {
    const current = [...(role.permissions || [])];
    const baseRolePerms = ROLE_BASE_PERMISSIONS[role.code];
    const defaultScope = resolveFallbackScope(role);
    let modified = false;

    if (!hadStudentCatalog && !current.some((p) => p.permissionCode.startsWith('STUDENT_'))) {
      if (baseRolePerms) {
        const studentDefaults = baseRolePerms.filter((code) => code.startsWith('STUDENT_'));
        const majorEntry = current.find((p) => p.permissionCode === 'MAJOR_READ');
        const scope = (majorEntry?.scope ?? defaultScope) as RbacScope;
        if (appendUniquePermissions(current, studentDefaults, scope, majorEntry?.scopes)) {
          modified = true;
        }
      } else {
        const majorPerms = current.filter((p) => p.permissionCode.startsWith('MAJOR_'));
        for (const majorPerm of majorPerms) {
          const studentCode = majorPerm.permissionCode.replace(/^MAJOR_/, 'STUDENT_');
          if (
            appendUniquePermissions(
              current,
              [studentCode],
              majorPerm.scope as RbacScope,
              majorPerm.scopes,
            )
          ) {
            modified = true;
          }
        }
      }
    }

    if (!hadProposalCatalog && !current.some((p) => p.permissionCode.startsWith('PROPOSAL_'))) {
      if (baseRolePerms) {
        const proposalDefaults = baseRolePerms.filter((code) => code.startsWith('PROPOSAL_'));
        const cycleEntry = current.find((p) => p.permissionCode === 'PROGRAM_CYCLE_READ');
        const scope = (cycleEntry?.scope ?? defaultScope) as RbacScope;
        if (appendUniquePermissions(current, proposalDefaults, scope, cycleEntry?.scopes)) {
          modified = true;
        }
      } else {
        const cycleRead = current.find((p) => p.permissionCode === 'PROGRAM_CYCLE_READ');
        const cycleApprove = current.find((p) => p.permissionCode === 'PROGRAM_CYCLE_APPROVE');
        const codesToAdd: string[] = [];
        if (cycleRead || cycleApprove) {
          codesToAdd.push('PROPOSAL_READ');
        }
        if (cycleApprove) {
          codesToAdd.push('PROPOSAL_CREATE');
        }
        const refEntry = cycleApprove ?? cycleRead;
        if (
          codesToAdd.length > 0 &&
          appendUniquePermissions(
            current,
            codesToAdd,
            (refEntry?.scope ?? defaultScope) as RbacScope,
            refEntry?.scopes,
          )
        ) {
          modified = true;
        }
      }
    }

    if (modified) {
      role.permissions = current;
      await role.save();
      rolesChanged = true;
    }
  }

  return rolesChanged;
}
