import { type Logger, NotFoundException } from '@nestjs/common';
import type { Model } from 'mongoose';

import type { AuthUser } from '../auth/auth.types';
import { type RbacScope, ROLE_DEFAULT_SCOPES, SYSTEM_PERMISSIONS } from '../auth/rbac.types';
import type { AuthUserDocument } from '../auth/schemas/auth-user.schema';
import type { PermissionDocument } from '../auth/schemas/permission.schema';
import type { RoleDocument, RoleEmbeddedPermission } from '../auth/schemas/role.schema';
import type { NotificationStreamService } from '../notifications/services/notification-stream.service';
import { defaultPermissionsForRole } from './roles-bootstrap.util';

export function buildRoleMemberScopeFilter(user?: AuthUser): Record<string, unknown> {
  if (!user) {
    return {};
  }
  const allScopeRoles = new Set([
    'SYSTEM_ADMINISTRATOR',
    'SCHOOL_LEADERSHIP',
    'ACADEMIC_AFFAIRS_REPRESENTATIVE',
  ]);
  if (user.roleCodes.some((roleCode) => allScopeRoles.has(roleCode))) {
    return {};
  }
  const facultyScopeRoles = new Set(['FACULTY_ADMINISTRATOR', 'FACULTY_LEADERSHIP_REPRESENTATIVE']);
  if (user.roleCodes.some((roleCode) => facultyScopeRoles.has(roleCode))) {
    return { facultyCodes: { $in: user.facultyCodes ?? [] } };
  }
  return { majorCodes: { $in: user.majorCodes ?? [] } };
}

export async function broadcastRolePermissionsUpdated(options: {
  logger: Logger;
  notificationStreamService?: NotificationStreamService;
  roleCode: string;
  userModel: Model<AuthUserDocument>;
}): Promise<void> {
  const { logger, notificationStreamService, roleCode, userModel } = options;
  if (!notificationStreamService || typeof userModel.find !== 'function') {
    return;
  }
  try {
    const query = userModel.find({ role: roleCode as any });
    if (!query || typeof query.select !== 'function') {
      return;
    }
    const selected = query.select('_id');
    const affectedUsers: Array<{ _id: { toString(): string } }> =
      selected && typeof selected.lean === 'function' ? await selected.lean() : await selected;
    if (Array.isArray(affectedUsers) && affectedUsers.length > 0) {
      notificationStreamService.sendEventToUsers(
        affectedUsers.map((u) => u._id.toString()),
        'permissions.updated',
        { roleCode, updatedAt: new Date().toISOString() },
      );
    }
  } catch (error) {
    logger.warn(
      `Failed to emit permissions.updated for role ${roleCode}: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

export async function buildUserEffectivePermissions(options: {
  permissionModel: Model<PermissionDocument>;
  roleModel: Model<RoleDocument>;
  userId: string;
  userModel: Model<AuthUserDocument>;
}) {
  const { permissionModel, roleModel, userId, userModel } = options;
  const user = await userModel.findById(userId).lean();
  if (!user) {
    throw new NotFoundException('Không tìm thấy tài khoản.');
  }

  const role = await roleModel.findOne({ code: user.role }).lean();
  const isRoleInactive = role?.status === 'INACTIVE' && user.role !== 'SYSTEM_ADMINISTRATOR';
  let permissions: RoleEmbeddedPermission[] = isRoleInactive ? [] : (role?.permissions ?? []);

  if (!isRoleInactive && permissions.length === 0 && !role?.permissionsConfigured) {
    permissions = defaultPermissionsForRole(user.role);
  }

  const allPerms = await permissionModel.find().lean();
  const permDetailMap = new Map<
    string,
    { action: string; description: string; name: string; resource: string }
  >();
  for (const p of SYSTEM_PERMISSIONS) {
    permDetailMap.set(p.code, p);
  }
  for (const p of allPerms) {
    permDetailMap.set(p.code, p);
  }

  const configuredScope = role?.scopeType ?? ROLE_DEFAULT_SCOPES[user.role];
  const directScope: RbacScope =
    configuredScope === 'PROGRAM' ? 'MAJOR' : ((configuredScope as RbacScope | undefined) ?? 'ALL');
  const revokedPermissions = new Set(user.permissionRevocations ?? []);
  const effectiveList = permissions
    .filter((rp) => !revokedPermissions.has(rp.permissionCode))
    .map((rp) => {
      const def = permDetailMap.get(rp.permissionCode);
      return {
        permissionCode: rp.permissionCode,
        resource: def?.resource || rp.permissionCode.split('_')[0],
        action: def?.action || rp.permissionCode.split('_')[1],
        name: def?.name || rp.permissionCode,
        description: def?.description || '',
        scope: rp.scopes?.[0] ?? rp.scope ?? 'ALL',
        scopes: rp.scopes?.length ? rp.scopes : [rp.scope ?? 'ALL'],
      };
    });

  const rolePermissionCodes = new Set(permissions.map((permission) => permission.permissionCode));
  for (const permissionCode of user.permissionGrants ?? []) {
    if (revokedPermissions.has(permissionCode) || rolePermissionCodes.has(permissionCode)) {
      continue;
    }
    const definition = permDetailMap.get(permissionCode);
    effectiveList.push({
      permissionCode,
      resource: definition?.resource || permissionCode.split('_')[0],
      action: definition?.action || permissionCode.split('_').slice(1).join('_'),
      name: definition?.name || permissionCode,
      description: definition?.description || '',
      scope: directScope,
      scopes: [directScope],
    });
  }

  return {
    user: {
      id: user._id.toString(),
      name: user.name,
      email: user.institutionalEmail,
      institutionalCode: user.institutionalCode,
      role: user.role,
      facultyCodes: user.facultyCodes,
      majorCodes: user.majorCodes,
      programIds: user.programIds,
      status: user.status,
      permissionGrants: user.permissionGrants ?? [],
      permissionRevocations: user.permissionRevocations ?? [],
    },
    role: role || { code: user.role, name: user.role },
    permissions: effectiveList,
  };
}
