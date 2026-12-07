import { Injectable, Logger, Optional } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';

import {
  REFERENCE_CACHE_KEYS,
  ReferenceCacheService,
} from '../common/cache/reference-cache.service';
import {
  type FacultyDocument,
  FacultyEntity,
  type MajorRecord,
} from '../programs/schemas/faculty.schema';
import { ProgramDocument, ProgramEntity } from '../programs/schemas/program.schema';
import type { AuthUser } from './auth.types';
import {
  evaluateCoordinatorDelegation,
  evaluateHierarchicalScope,
  evaluateOwnershipPolicy,
  findMajorRecordByCode,
} from './authorization-scope.helper';
import { ROLE_BASE_PERMISSIONS, ROLE_DEFAULT_SCOPES, UserScopeAssignment } from './rbac.types';
import { RoleDocument, RoleEntity } from './schemas/role.schema';

export interface ResourceContext {
  facultyCode?: string;
  majorCode?: string;
  ownerId?: string;
  programCode?: string;
  programId?: string;
  studentId?: string;
  targetUserId?: string;
}

export interface AccessEvaluationRequest {
  action: string;
  context?: ResourceContext;
  ownershipRequired?: boolean;
  permissionCode: string;
  resource: string;
  user: AuthUser;
}

export interface AccessEvaluationResult {
  allowed: boolean;
  effectivePermissions: string[];
  reason?: string;
}

@Injectable()
export class AuthorizationEngineService {
  private readonly logger = new Logger(AuthorizationEngineService.name);

  constructor(
    @InjectModel(RoleEntity.name)
    private readonly roleModel: Model<RoleDocument>,
    @InjectModel(ProgramEntity.name)
    private readonly programModel: Model<ProgramDocument>,
    @InjectModel(FacultyEntity.name)
    private readonly facultyModel: Model<FacultyDocument>,
    @Optional()
    private readonly referenceCache?: ReferenceCacheService,
  ) {}

  private findMajorByCode(majorCode: string): Promise<MajorRecord | null> {
    return findMajorRecordByCode(this.facultyModel, this.referenceCache, majorCode);
  }

  private async loadRolesByCodes(codes: string[]): Promise<any[]> {
    if (codes.length === 0) {
      return [];
    }
    if (this.referenceCache) {
      const allRoles = await this.referenceCache.getOrSet(REFERENCE_CACHE_KEYS.ROLES_ALL, () =>
        this.roleModel.find().lean().exec(),
      );
      const codeSet = new Set(codes);
      return allRoles.filter((role) => codeSet.has(role.code));
    }
    return this.roleModel
      .find({ code: { $in: codes } })
      .lean()
      .exec();
  }

  async hasPermission(user: AuthUser, permissionCode: string): Promise<boolean> {
    if (user.roleCodes?.includes('SYSTEM_ADMINISTRATOR')) {
      return true;
    }
    if (user.permissions?.includes(permissionCode)) {
      return true;
    }
    const permissions = await this.resolveBasePermissions(user);
    return permissions.includes(permissionCode);
  }

  async checkAccess(
    user: AuthUser,
    permissionCode: string,
    context?: ResourceContext,
  ): Promise<boolean> {
    const res = await this.evaluate({
      action: permissionCode.split('_').slice(1).join('_') || 'READ',
      context,
      permissionCode,
      resource: permissionCode.split('_')[0] || 'GENERAL',
      user,
    });
    return res.allowed;
  }

  async resolveAccessibleProgramIds(user: AuthUser): Promise<string[] | null> {
    const userScopes = await this.resolveUserScopes(user);
    if (userScopes.some((s) => s.scopeType === 'ALL')) {
      return null;
    }

    const conditions: Array<Record<string, any>> = [];

    for (const scope of userScopes) {
      if (scope.scopeType === 'FACULTY') {
        conditions.push({ facultyCode: scope.scopeId });
      } else if (scope.scopeType === 'MAJOR') {
        conditions.push({ majorCode: scope.scopeId });
      } else if (scope.scopeType === 'PROGRAM') {
        conditions.push({ code: scope.scopeId });
      }
    }

    if (user.programIds && user.programIds.length > 0) {
      conditions.push({ _id: { $in: user.programIds } });
    }

    if (conditions.length === 0) {
      return [];
    }

    const programs = await this.programModel
      .find({ $or: conditions })
      .select({ _id: 1 })
      .lean()
      .exec();

    return programs.map((p) => p._id.toString());
  }

  async evaluate(request: AccessEvaluationRequest): Promise<AccessEvaluationResult> {
    const { user, permissionCode, context, ownershipRequired } = request;

    if (user.roleCodes.includes('SYSTEM_ADMINISTRATOR')) {
      return {
        allowed: true,
        effectivePermissions: [permissionCode],
      };
    }

    const rolesCarrier: { roles?: any[] } = {};
    const basePermissions = await this.resolveBasePermissions(user, rolesCarrier);
    if (!basePermissions.includes(permissionCode)) {
      return {
        allowed: false,
        effectivePermissions: basePermissions,
        reason: `Người dùng không có quyền cơ sở: ${permissionCode}`,
      };
    }

    if (ownershipRequired) {
      const isOwner = this.resolveOwnership(user, context);
      if (!isOwner) {
        return {
          allowed: false,
          effectivePermissions: basePermissions,
          reason: 'Yêu cầu quyền sở hữu tài nguyên (Ownership Policy)',
        };
      }
    }

    const userScopes = await this.resolveUserScopes(user, rolesCarrier.roles, permissionCode);
    const scopeAllowed = await this.resolveHierarchicalScope(userScopes, context, user);
    if (!scopeAllowed) {
      return {
        allowed: false,
        effectivePermissions: basePermissions,
        reason: 'Tài nguyên nằm ngoài phạm vi phân cấp (Hierarchical Scope)',
      };
    }

    if (user.roleCodes.includes('KSTN_PROGRAM_COORDINATOR')) {
      const delegationResult = await this.resolveDelegation(
        user,
        permissionCode,
        context,
        basePermissions,
      );
      if (!delegationResult.allowed) {
        return delegationResult;
      }
    }

    return {
      allowed: true,
      effectivePermissions: basePermissions,
    };
  }

  async resolveBasePermissions(user: AuthUser, outRolesRef?: { roles?: any[] }): Promise<string[]> {
    const userPermissions = new Set<string>(user.permissionGrants ?? []);
    const assignedRoles = user.roleCodes;

    if (assignedRoles.length > 0) {
      const roleDocs = await this.loadRolesByCodes(assignedRoles);
      if (outRolesRef) {
        outRolesRef.roles = roleDocs;
      }
      const roleDocMap = new Map(roleDocs.map((r) => [r.code, r]));

      for (const roleCode of assignedRoles) {
        const roleDoc = roleDocMap.get(roleCode);
        if (roleDoc?.status === 'INACTIVE' && roleCode !== 'SYSTEM_ADMINISTRATOR') {
          continue;
        }
        const embeddedPerms = roleDoc?.permissions ?? [];
        embeddedPerms.forEach((rp) => userPermissions.add(rp.permissionCode));

        if (roleCode === 'SYSTEM_ADMINISTRATOR') {
          (ROLE_BASE_PERMISSIONS['SYSTEM_ADMINISTRATOR'] ?? []).forEach((p) =>
            userPermissions.add(p),
          );
        } else if (!roleDoc?.permissionsConfigured) {
          const staticPerms = ROLE_BASE_PERMISSIONS[roleCode] ?? [];
          staticPerms.forEach((p) => userPermissions.add(p));
        }
      }
    }

    if (user.roleCodes.includes('SYSTEM_ADMINISTRATOR')) {
      (ROLE_BASE_PERMISSIONS['SYSTEM_ADMINISTRATOR'] ?? []).forEach((p) => userPermissions.add(p));
    }

    (user.permissionRevocations ?? []).forEach((permission) => userPermissions.delete(permission));
    return Array.from(userPermissions);
  }

  async resolveUserScopes(
    user: AuthUser,
    preloadedRoles?: any[],
    permissionCode?: string,
  ): Promise<UserScopeAssignment[]> {
    const scopes: UserScopeAssignment[] = [];

    let roles: any[] = preloadedRoles ?? [];
    if (!roles || roles.length === 0) {
      roles = this.referenceCache
        ? await this.loadRolesByCodes(user.roleCodes)
        : await this.roleModel
            .find({ code: { $in: user.roleCodes } })
            .select({ code: 1, scopeType: 1, permissions: 1, status: 1 })
            .lean()
            .exec();
    }

    const activeRoles = roles.filter(
      (role) => role?.status !== 'INACTIVE' || role?.code === 'SYSTEM_ADMINISTRATOR',
    );
    const inactiveRoleCodes = new Set<string>(
      roles
        .filter((role) => role?.status === 'INACTIVE' && role?.code !== 'SYSTEM_ADMINISTRATOR')
        .map((role) => role.code as string),
    );

    const scopeTypes = new Set<string>();
    const roleCodes = new Set<string>(
      [...user.roleCodes, ...activeRoles.map((role) => role.code as string)].filter(
        (code) => !inactiveRoleCodes.has(code),
      ),
    );
    if (permissionCode) {
      for (const role of activeRoles) {
        const embedded = role.permissions?.find(
          (permission: { permissionCode: string }) => permission.permissionCode === permissionCode,
        );
        if (embedded) {
          const grantedScopes = embedded.scopes?.length
            ? embedded.scopes
            : [embedded.scope ?? role.scopeType];
          grantedScopes.forEach((scope: string) => scopeTypes.add(scope));
        }
      }
    }

    if (scopeTypes.size === 0) {
      for (const rc of roleCodes) {
        const foundRole = activeRoles.find((r) => r.code === rc);
        const st = foundRole?.scopeType ?? ROLE_DEFAULT_SCOPES[rc];
        if (st) {
          scopeTypes.add(st);
        }
      }
    }

    if (scopeTypes.has('ALL')) {
      scopes.push({ scopeType: 'ALL', scopeId: '*' });
      return scopes;
    }

    if (scopeTypes.has('FACULTY')) {
      if (user.facultyCodes && user.facultyCodes.length > 0) {
        for (const fc of user.facultyCodes) {
          scopes.push({ scopeType: 'FACULTY', scopeId: fc.toUpperCase() });
        }
      }
    }

    if (scopeTypes.has('MAJOR')) {
      if (user.majorCodes && user.majorCodes.length > 0) {
        for (const mc of user.majorCodes) {
          scopes.push({ scopeType: 'MAJOR', scopeId: mc.toUpperCase() });
        }
      }
    }

    if (scopeTypes.has('PROGRAM')) {
      if (user.programIds && user.programIds.length > 0) {
        const programs = await this.programModel
          .find({ _id: { $in: user.programIds } })
          .select({ code: 1 })
          .lean()
          .exec();
        for (const p of programs) {
          if (p.code) {
            scopes.push({ scopeType: 'PROGRAM', scopeId: p.code.toUpperCase() });
          }
        }
      }
      if (user.majorCodes && user.majorCodes.length > 0) {
        for (const mc of user.majorCodes) {
          scopes.push({ scopeType: 'MAJOR', scopeId: mc.toUpperCase() });
        }
      }
    }

    if (scopeTypes.has('OWN')) {
      scopes.push({ scopeType: 'OWN', scopeId: user.id });
      if (user.facultyCodes && user.facultyCodes.length > 0) {
        for (const fc of user.facultyCodes) {
          scopes.push({ scopeType: 'FACULTY', scopeId: fc.toUpperCase() });
        }
      }
      if (user.majorCodes && user.majorCodes.length > 0) {
        for (const mc of user.majorCodes) {
          scopes.push({ scopeType: 'MAJOR', scopeId: mc.toUpperCase() });
        }
      }
    }

    if (scopes.length > 0) {
      return scopes;
    }

    if (
      scopeTypes.has('FACULTY') ||
      scopeTypes.has('MAJOR') ||
      scopeTypes.has('PROGRAM') ||
      scopeTypes.has('OWN')
    ) {
      return [];
    }

    scopes.push({ scopeType: 'ALL', scopeId: '*' });
    return scopes;
  }

  resolveHierarchicalScope(
    userScopes: UserScopeAssignment[],
    context?: ResourceContext,
    user?: AuthUser,
  ): Promise<boolean> {
    return evaluateHierarchicalScope(
      this.programModel,
      (code) => this.findMajorByCode(code),
      userScopes,
      context,
      user,
    );
  }

  resolveOwnership(user: AuthUser, context?: ResourceContext): boolean {
    return evaluateOwnershipPolicy(user, context);
  }

  resolveDelegation(
    user: AuthUser,
    _permissionCode: string,
    context: ResourceContext | undefined,
    basePermissions: string[],
  ): Promise<AccessEvaluationResult> {
    return evaluateCoordinatorDelegation(this.programModel, user, context, basePermissions);
  }
}
