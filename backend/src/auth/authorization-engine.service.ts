import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';

import { MajorDocument, MajorEntity } from '../programs/schemas/major.schema';
import { ProgramDocument, ProgramEntity } from '../programs/schemas/program.schema';
import type { AuthUser } from './auth.types';
import {
  calculateEffectivePermissions,
  ROLE_BASE_PERMISSIONS,
  ROLE_DEFAULT_SCOPES,
  UserScopeAssignment,
} from './rbac.types';
import { DelegationDocument, DelegationEntity } from './schemas/delegation.schema';
import { isRolePermissionsMigrated, RoleDocument, RoleEntity } from './schemas/role.schema';
import { RolePermissionDocument, RolePermissionEntity } from './schemas/role-permission.schema';
import {
  UserRoleAssignmentDocument,
  UserRoleAssignmentEntity,
} from './schemas/user-role-assignment.schema';

export interface ResourceContext {
  facultyCode?: string;
  majorCode?: string;
  ownerId?: string;
  /**
   * Canonical resource key for RBAC scope checks is `programCode`
   * (human-readable program code, e.g. `KSTN-K18-SE`).
   * `AuthUser.programIds` (UUID list) is the persisted assignment on the user;
   * it is resolved to program codes via `programModel` in
   * `resolveUserScopes` / `resolveAccessibleProgramIds` — do not compare
   * `programIds` directly against `ResourceContext` here. Frontend must keep
   * sending `programCode`; no frontend change for this alias.
   */
  programCode?: string;
  programId?: string;
  studentId?: string;
  targetUserId?: string;
}

export interface AccessEvaluationRequest {
  action: string; // e.g. 'READ', 'CREATE', 'UPDATE', 'DELETE', 'APPROVE'
  context?: ResourceContext;
  ownershipRequired?: boolean;
  permissionCode: string; // e.g. 'PROGRAM_CREATE', 'APPLICATION_SCORE'
  resource: string; // e.g. 'PROGRAM', 'APPLICATION'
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
    @InjectModel(DelegationEntity.name)
    private readonly delegationModel: Model<DelegationDocument>,
    @InjectModel(UserRoleAssignmentEntity.name)
    private readonly roleAssignmentModel: Model<UserRoleAssignmentDocument>,
    @InjectModel(RolePermissionEntity.name)
    private readonly rolePermissionModel: Model<RolePermissionDocument>,
    @InjectModel(RoleEntity.name)
    private readonly roleModel: Model<RoleDocument>,
    @InjectModel(ProgramEntity.name)
    private readonly programModel: Model<ProgramDocument>,
    @InjectModel(MajorEntity.name)
    private readonly majorModel: Model<MajorDocument>,
  ) {}

  /**
   * Helper method to quickly check if user has a permission
   */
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

  /**
   * Helper method to check if user has permission and access to specific resource context
   */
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

  /**
   * Resolves list of program IDs the user can access based on their scopes
   */
  async resolveAccessibleProgramIds(user: AuthUser): Promise<string[] | null> {
    const userScopes = await this.resolveUserScopes(user);
    if (userScopes.some((s) => s.scopeType === 'ALL')) {
      return null; // null represents all programs accessible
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

  /**
   * Main entry point to evaluate authorization:
   * Evaluates: Base Permission -> Hierarchical Scope -> Ownership Policy -> Delegation Constraint
   */
  async evaluate(request: AccessEvaluationRequest): Promise<AccessEvaluationResult> {
    const { user, permissionCode, context, ownershipRequired } = request;

    if (user.roleCodes.includes('SYSTEM_ADMINISTRATOR')) {
      return {
        allowed: true,
        effectivePermissions: [permissionCode],
      };
    }

    // 1. Resolve Base Permissions for User
    const rolesCarrier: { roles?: any[] } = {};
    const basePermissions = await this.resolveBasePermissions(user, rolesCarrier);
    if (!basePermissions.includes(permissionCode)) {
      return {
        allowed: false,
        effectivePermissions: basePermissions,
        reason: `Người dùng không có quyền cơ sở: ${permissionCode}`,
      };
    }

    // 3. Resolve Ownership Policy if ownership is required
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

    // 4. Resolve Hierarchical Scope
    const userScopes = await this.resolveUserScopes(user, rolesCarrier.roles, permissionCode);
    const scopeAllowed = await this.resolveHierarchicalScope(userScopes, context, user);
    if (!scopeAllowed) {
      return {
        allowed: false,
        effectivePermissions: basePermissions,
        reason: 'Tài nguyên nằm ngoài phạm vi phân cấp (Hierarchical Scope)',
      };
    }

    // 5. Resolve Delegation Constraint (if user is KSTN_PROGRAM_COORDINATOR or has resource-level delegation)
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

    // 6. Base allow if we passed all guards
    return {
      allowed: true,
      effectivePermissions: basePermissions,
    };
  }

  /**
   * Resolves base permissions (either from static defaults or assignment DB override)
   */
  async resolveBasePermissions(user: AuthUser, outRolesRef?: { roles?: any[] }): Promise<string[]> {
    const now = new Date();
    const assignments = await this.roleAssignmentModel
      .find({
        userId: user.id,
        status: 'ACTIVE',
        validFrom: { $lte: now },
        $or: [{ validTo: null }, { validTo: { $exists: false } }, { validTo: { $gte: now } }],
      })
      .lean()
      .exec();

    const userPermissions = new Set<string>();
    (user.directPermissions ?? []).forEach((permission) => userPermissions.add(permission));
    (user.permissionGrants ?? []).forEach((permission) => userPermissions.add(permission));

    // Map base permissions from assigned roles
    const assignedRoles =
      assignments.length > 0 ? assignments.map((a) => a.roleCode) : user.roleCodes;

    if (assignedRoles.length > 0) {
      // Batch query all roles in a single round-trip instead of N queries
      const roleDocs = await this.roleModel
        .find({ code: { $in: assignedRoles } })
        .lean()
        .exec();
      if (outRolesRef) {
        outRolesRef.roles = roleDocs;
      }
      const roleDocMap = new Map(roleDocs.map((r) => [r.code, r]));

      for (const roleCode of assignedRoles) {
        const roleDoc = roleDocMap.get(roleCode);

        if (isRolePermissionsMigrated(roleDoc)) {
          // Migrated path: embedded permissions are authoritative
          if (roleDoc!.permissions!.length > 0) {
            roleDoc!.permissions!.forEach((rp) => userPermissions.add(rp.permissionCode));
          }
          if (roleCode === 'SYSTEM_ADMINISTRATOR') {
            (ROLE_BASE_PERMISSIONS['SYSTEM_ADMINISTRATOR'] ?? []).forEach((p) =>
              userPermissions.add(p),
            );
          } else if (!roleDoc?.permissionsConfigured) {
            // Only fallback to static base roles config if the role has not been explicitly configured
            const staticPerms = ROLE_BASE_PERMISSIONS[roleCode] ?? [];
            staticPerms.forEach((p) => userPermissions.add(p));
          }
          // Note: if roleDoc.permissionsConfigured is true and permissions is empty,
          // do NOT fall back to legacy or static perms! Permissions were intentionally revoked.
        } else {
          // Legacy fallback path for unmigrated roles
          const rolePerms = await this.rolePermissionModel.find({ roleCode }).lean().exec();

          if (rolePerms.length > 0) {
            rolePerms.forEach((rp) => userPermissions.add(rp.permissionCode));
          }
          if (roleCode === 'SYSTEM_ADMINISTRATOR') {
            (ROLE_BASE_PERMISSIONS['SYSTEM_ADMINISTRATOR'] ?? []).forEach((p) =>
              userPermissions.add(p),
            );
          } else {
            const doc = roleDoc ?? (await this.roleModel.findOne({ code: roleCode }).lean().exec());
            if (!doc?.permissionsConfigured) {
              const staticPerms = ROLE_BASE_PERMISSIONS[roleCode] ?? [];
              staticPerms.forEach((p) => userPermissions.add(p));
            }
          }
        }
      }
    }

    if (user.roleCodes.includes('SYSTEM_ADMINISTRATOR')) {
      (ROLE_BASE_PERMISSIONS['SYSTEM_ADMINISTRATOR'] ?? []).forEach((p) => userPermissions.add(p));
    }

    (user.permissionRevocations ?? []).forEach((permission) => userPermissions.delete(permission));
    return Array.from(userPermissions);
  }

  /**
   * Resolves scopes assigned to the user based on roles' scopeType
   */
  async resolveUserScopes(
    user: AuthUser,
    preloadedRoles?: any[],
    permissionCode?: string,
  ): Promise<UserScopeAssignment[]> {
    const scopes: UserScopeAssignment[] = [];

    // Query roles for user to inspect their defined scopeTypes if not provided
    let roles: any[] = preloadedRoles ?? [];
    if (!roles || roles.length === 0) {
      roles = await this.roleModel
        .find({ code: { $in: user.roleCodes } })
        .select({ code: 1, scopeType: 1 })
        .lean()
        .exec();
    }

    // Permission-specific scope metadata is authoritative when it exists.
    // Keep role scope as a compatibility fallback for direct account grants and legacy roles.
    const scopeTypes = new Set<string>();
    const roleCodes = new Set<string>([
      ...user.roleCodes,
      ...roles.map((role) => role.code as string),
    ]);
    if (permissionCode) {
      const legacyRoleCodes = roles
        .filter((role) => !isRolePermissionsMigrated(role))
        .map((role) => role.code as string);
      const legacyPermissionRows = legacyRoleCodes.length
        ? await this.rolePermissionModel
            .find({ roleCode: { $in: legacyRoleCodes }, permissionCode })
            .lean()
            .exec()
        : [];

      for (const role of roles) {
        const embedded = isRolePermissionsMigrated(role)
          ? role.permissions?.find(
              (permission: { permissionCode: string }) =>
                permission.permissionCode === permissionCode,
            )
          : undefined;
        const legacy = legacyPermissionRows.find((permission) => permission.roleCode === role.code);
        const grantedScopes = embedded
          ? embedded.scopes?.length
            ? embedded.scopes
            : [embedded.scope ?? role.scopeType]
          : legacy
            ? legacy.scopes?.length
              ? legacy.scopes
              : [legacy.scope ?? role.scopeType]
            : [];
        grantedScopes.forEach((scope) => scopeTypes.add(scope));
      }
    }

    if (scopeTypes.size === 0) {
      for (const rc of roleCodes) {
        const foundRole = roles.find((r) => r.code === rc);
        const st = foundRole?.scopeType ?? ROLE_DEFAULT_SCOPES[rc];
        if (st) {
          scopeTypes.add(st);
        }
      }
    }

    // 1. ALL scope
    if (scopeTypes.has('ALL')) {
      scopes.push({ scopeType: 'ALL', scopeId: '*' });
      return scopes;
    }

    // 2. FACULTY scope
    if (scopeTypes.has('FACULTY')) {
      if (user.facultyCodes && user.facultyCodes.length > 0) {
        for (const fc of user.facultyCodes) {
          scopes.push({ scopeType: 'FACULTY', scopeId: fc.toUpperCase() });
        }
      }
    }

    // 3. MAJOR scope
    if (scopeTypes.has('MAJOR')) {
      if (user.majorCodes && user.majorCodes.length > 0) {
        for (const mc of user.majorCodes) {
          scopes.push({ scopeType: 'MAJOR', scopeId: mc.toUpperCase() });
        }
      }
    }

    // 4. PROGRAM scope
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

    // 5. OWN scope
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

    // Fail-closed: If the user's role requires a scoped context (FACULTY, MAJOR, PROGRAM, OWN),
    // but no unit codes are assigned to the user, return an empty array instead of escalating to ALL.
    if (
      scopeTypes.has('FACULTY') ||
      scopeTypes.has('MAJOR') ||
      scopeTypes.has('PROGRAM') ||
      scopeTypes.has('OWN')
    ) {
      return [];
    }

    // Default fallback to ALL if no specific scopes configured
    scopes.push({ scopeType: 'ALL', scopeId: '*' });
    return scopes;
  }

  /**
   * Resolves hierarchical scope: ALL -> FACULTY -> MAJOR -> PROGRAM
   */
  async resolveHierarchicalScope(
    userScopes: UserScopeAssignment[],
    context?: ResourceContext,
    user?: AuthUser,
  ): Promise<boolean> {
    if (!context) {
      return true;
    }

    // If user has ALL scope
    if (userScopes.some((s) => s.scopeType === 'ALL')) {
      return true;
    }

    // If context contains no target identifiers or hierarchical codes,
    // this is an unconstrained or collection-level endpoint where filtering is handled by the service layer
    const hasAnyContext = Boolean(
      context.facultyCode ||
      context.majorCode ||
      context.programCode ||
      context.programId ||
      context.ownerId ||
      context.studentId ||
      context.targetUserId,
    );
    if (!hasAnyContext) {
      return true;
    }

    // Resolve the hierarchy from the target record. Client-supplied parent codes
    // must never override the resource's canonical faculty/major relationship.
    let effectiveFacultyCode = context.facultyCode?.toUpperCase();
    let effectiveMajorCode = context.majorCode?.toUpperCase();

    if (context.programId) {
      const program = await this.programModel.findById(context.programId).lean().exec();
      if (!program) {
        return false;
      }
      if (
        (effectiveMajorCode && effectiveMajorCode !== program.majorCode?.toUpperCase()) ||
        (effectiveFacultyCode && effectiveFacultyCode !== program.facultyCode?.toUpperCase())
      ) {
        return false;
      }
      effectiveMajorCode = program.majorCode?.toUpperCase();
      effectiveFacultyCode = program.facultyCode?.toUpperCase();
    }

    if (context.programCode) {
      const program = await this.programModel
        .findOne({ code: context.programCode.toUpperCase() })
        .lean()
        .exec();
      if (!program) {
        return false;
      }
      if (
        (effectiveMajorCode && effectiveMajorCode !== program.majorCode?.toUpperCase()) ||
        (effectiveFacultyCode && effectiveFacultyCode !== program.facultyCode?.toUpperCase())
      ) {
        return false;
      }
      effectiveMajorCode = program.majorCode?.toUpperCase();
      effectiveFacultyCode = program.facultyCode?.toUpperCase();
    }

    if (effectiveMajorCode && !context.programId && !context.programCode) {
      const major = await this.majorModel.findOne({ code: effectiveMajorCode }).lean().exec();
      if (!major) {
        return false;
      }
      const actualFacultyCode = major.facultyCode?.toUpperCase();
      if (effectiveFacultyCode && effectiveFacultyCode !== actualFacultyCode) {
        return false;
      }
      effectiveFacultyCode = actualFacultyCode;
    }

    for (const scope of userScopes) {
      if (scope.scopeType === 'OWN') {
        if (
          (context.studentId && context.studentId === scope.scopeId) ||
          (context.ownerId && context.ownerId === scope.scopeId) ||
          (context.targetUserId && context.targetUserId === scope.scopeId)
        ) {
          return true;
        }
      } else if (scope.scopeType === 'FACULTY') {
        if (effectiveFacultyCode && effectiveFacultyCode === scope.scopeId) {
          return true;
        }
      } else if (scope.scopeType === 'MAJOR') {
        if (effectiveMajorCode) {
          if (effectiveMajorCode === scope.scopeId) {
            return true;
          }
        } else if (effectiveFacultyCode) {
          if (user?.facultyCodes?.map((f) => f.toUpperCase()).includes(effectiveFacultyCode)) {
            return true;
          }
          const majorDoc = await this.majorModel.findOne({ code: scope.scopeId }).lean().exec();
          if (majorDoc && majorDoc.facultyCode?.toUpperCase() === effectiveFacultyCode) {
            return true;
          }
        }
      } else if (scope.scopeType === 'PROGRAM') {
        if (context.programCode) {
          if (context.programCode.toUpperCase() === scope.scopeId) {
            return true;
          }
        } else if (effectiveMajorCode || effectiveFacultyCode) {
          const progDoc = await this.programModel.findOne({ code: scope.scopeId }).lean().exec();
          if (progDoc) {
            if (effectiveMajorCode && progDoc.majorCode?.toUpperCase() === effectiveMajorCode) {
              return true;
            }
            if (
              effectiveFacultyCode &&
              progDoc.facultyCode?.toUpperCase() === effectiveFacultyCode
            ) {
              return true;
            }
          }
        }
      }
    }

    return false;
  }

  /**
   * Resolves Ownership policy (studentId === user.id or ownerId === user.id)
   */
  resolveOwnership(user: AuthUser, context?: ResourceContext): boolean {
    if (!context) {
      return true;
    }
    if (context.studentId && context.studentId === user.id) {
      return true;
    }
    if (context.ownerId && context.ownerId === user.id) {
      return true;
    }
    if (context.targetUserId && context.targetUserId === user.id) {
      return true;
    }
    return false;
  }

  /**
   * Resolves Resource-level Delegation & applies intersection constraint:
   * Effective = Base ∩ Delegated
   */
  async resolveDelegation(
    user: AuthUser,
    permissionCode: string,
    context: ResourceContext | undefined,
    basePermissions: string[],
  ): Promise<AccessEvaluationResult> {
    if (!context?.programCode && !context?.majorCode) {
      // No specific target resource specified, allow base coordinator operations
      return { allowed: true, effectivePermissions: basePermissions };
    }

    const now = new Date();
    const query: Record<string, unknown> = {
      userId: user.id,
      status: 'ACTIVE',
      validFrom: { $lte: now },
      $or: [{ validTo: { $exists: false } }, { validTo: null }, { validTo: { $gte: now } }],
    };

    if (context.programCode) {
      query.resourceType = 'PROGRAM';
      query.resourceId = context.programCode.toUpperCase();
    } else if (context.majorCode) {
      query.resourceType = 'MAJOR';
      query.resourceId = context.majorCode.toUpperCase();
    }

    const activeDelegation = await this.delegationModel.findOne(query).lean().exec();
    if (activeDelegation) {
      // Apply Intersection Rule: delegation.permissions ⊆ basePermissions
      const effective = calculateEffectivePermissions(
        basePermissions,
        activeDelegation.permissions,
      );
      if (!effective.includes(permissionCode)) {
        return {
          allowed: false,
          effectivePermissions: effective,
          reason: `Quyền ${permissionCode} không nằm trong phạm vi ủy quyền của tài nguyên này`,
        };
      }

      return {
        allowed: true,
        effectivePermissions: effective,
      };
    }

    // Direct assignment check: coordinator directly assigned via majorCodes, programIds, or facultyCodes
    const normalizedMajor = context.majorCode?.toUpperCase();
    const userMajors = (user.majorCodes ?? []).map((m) => m.toUpperCase());
    const userFaculties = (user.facultyCodes ?? []).map((f) => f.toUpperCase());

    if (normalizedMajor && userMajors.includes(normalizedMajor)) {
      return { allowed: true, effectivePermissions: basePermissions };
    }

    if (context.programCode) {
      const normalizedProgram = context.programCode.toUpperCase();
      const program = await this.programModel.findOne({ code: normalizedProgram }).lean().exec();
      if (program) {
        const isAssigned =
          (user.programIds && user.programIds.includes(program._id.toString())) ||
          userMajors.includes(program.majorCode?.toUpperCase()) ||
          userFaculties.includes(program.facultyCode?.toUpperCase());
        if (isAssigned) {
          return { allowed: true, effectivePermissions: basePermissions };
        }
      }
    }

    return {
      allowed: false,
      effectivePermissions: [],
      reason: `Người phụ trách chưa được ủy quyền trên tài nguyên ${context.programCode ?? context.majorCode}`,
    };
  }
}
