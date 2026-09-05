import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';

import { MajorDocument, MajorEntity } from '../programs/schemas/major.schema';
import { ProgramDocument, ProgramEntity } from '../programs/schemas/program.schema';
import type { AuthUser } from './auth.types';
import {
  calculateEffectivePermissions,
  ROLE_BASE_PERMISSIONS,
  UserScopeAssignment,
} from './rbac.types';
import { DelegationDocument, DelegationEntity } from './schemas/delegation.schema';
import { RolePermissionDocument, RolePermissionEntity } from './schemas/role-permission.schema';
import {
  UserRoleAssignmentDocument,
  UserRoleAssignmentEntity,
} from './schemas/user-role-assignment.schema';

export interface ResourceContext {
  facultyCode?: string;
  majorCode?: string;
  ownerId?: string;
  programCode?: string;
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
    @InjectModel(ProgramEntity.name)
    private readonly programModel: Model<ProgramDocument>,
    @InjectModel(MajorEntity.name)
    private readonly majorModel: Model<MajorDocument>,
  ) {}

  /**
   * Main entry point to evaluate authorization:
   * Evaluates: Base Permission -> Hierarchical Scope -> Ownership Policy -> Delegation Constraint
   */
  async evaluate(request: AccessEvaluationRequest): Promise<AccessEvaluationResult> {
    const { user, permissionCode, context, ownershipRequired } = request;

    // 1. SYSTEM_ADMINISTRATOR: Full technical bypass, but strictly forbidden from business mutations
    if (user.roleCodes.includes('SYSTEM_ADMINISTRATOR')) {
      const isBusinessMutation =
        ['PROGRAM', 'CRITERIA', 'ACHIEVEMENT', 'APPLICATION', 'CYCLE'].includes(request.resource) &&
        request.action !== 'READ';
      if (isBusinessMutation) {
        return {
          allowed: false,
          effectivePermissions: [],
          reason:
            'Quản trị viên hệ thống không được phép thực hiện thao tác ghi trên dữ liệu nghiệp vụ (System Admin Mutation Ban).',
        };
      }
      return {
        allowed: true,
        effectivePermissions: ROLE_BASE_PERMISSIONS['SYSTEM_ADMINISTRATOR'] ?? [],
      };
    }

    // 2. Resolve Base Permissions for User
    const basePermissions = await this.resolveBasePermissions(user);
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
    const userScopes = await this.resolveUserScopes(user);
    const scopeAllowed = await this.resolveHierarchicalScope(userScopes, context);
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
  async resolveBasePermissions(user: AuthUser): Promise<string[]> {
    const assignments = await this.roleAssignmentModel.find({ userId: user.id }).lean().exec();

    const userPermissions = new Set<string>();

    // Map base permissions from assigned roles
    const assignedRoles =
      assignments.length > 0 ? assignments.map((a) => a.roleCode) : user.roleCodes;

    for (const roleCode of assignedRoles) {
      const rolePerms = await this.rolePermissionModel.find({ roleCode }).lean().exec();

      if (rolePerms.length > 0) {
        rolePerms.forEach((rp) => userPermissions.add(rp.permissionCode));
      } else {
        // Fallback to static base roles config
        const staticPerms = ROLE_BASE_PERMISSIONS[roleCode] ?? [];
        staticPerms.forEach((p) => userPermissions.add(p));
      }
    }

    // Bi-directional mapping between CYCLE and APPLICATION permissions for seamless compatibility
    if (userPermissions.has('CYCLE_READ')) {
      userPermissions.add('APPLICATION_READ');
    }
    if (userPermissions.has('CYCLE_CREATE')) {
      userPermissions.add('APPLICATION_CREATE');
    }
    if (userPermissions.has('CYCLE_UPDATE')) {
      userPermissions.add('APPLICATION_UPDATE');
    }
    if (userPermissions.has('CYCLE_DELETE')) {
      userPermissions.add('APPLICATION_DELETE');
    }
    if (userPermissions.has('CYCLE_APPROVE')) {
      userPermissions.add('APPLICATION_REVIEW');
      userPermissions.add('APPLICATION_SCORE');
      userPermissions.add('APPLICATION_APPROVE');
    }
    if (userPermissions.has('APPLICATION_APPROVE')) {
      userPermissions.add('CYCLE_APPROVE');
    }

    return Array.from(userPermissions);
  }

  /**
   * Resolves scopes assigned to the user
   */
  async resolveUserScopes(user: AuthUser): Promise<UserScopeAssignment[]> {
    const scopes: UserScopeAssignment[] = [];

    if (
      user.roleCodes.includes('SYSTEM_ADMINISTRATOR') ||
      user.roleCodes.includes('SCHOOL_LEADERSHIP') ||
      user.roleCodes.includes('ACADEMIC_AFFAIRS_REPRESENTATIVE') ||
      user.roleCodes.includes('STUDENT')
    ) {
      scopes.push({ scopeType: 'ALL', scopeId: '*' });
      return scopes;
    }

    if (user.roleCodes.includes('MAJOR_HEAD')) {
      if (user.majorCodes && user.majorCodes.length > 0) {
        for (const mc of user.majorCodes) {
          scopes.push({ scopeType: 'MAJOR', scopeId: mc.toUpperCase() });
        }
        return scopes;
      }
    }

    if (
      user.roleCodes.includes('FACULTY_ADMINISTRATOR') ||
      user.roleCodes.includes('FACULTY_LEADERSHIP_REPRESENTATIVE')
    ) {
      if (user.facultyCodes && user.facultyCodes.length > 0) {
        for (const fc of user.facultyCodes) {
          scopes.push({ scopeType: 'FACULTY', scopeId: fc.toUpperCase() });
        }
        return scopes;
      }
    }

    if (user.roleCodes.includes('KSTN_PROGRAM_COORDINATOR')) {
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
      if (scopes.length > 0) {
        return scopes;
      }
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
  ): Promise<boolean> {
    if (!context) {
      return true;
    }

    // If user has ALL scope
    if (userScopes.some((s) => s.scopeType === 'ALL')) {
      return true;
    }

    // Derive parent hierarchy for the context if missing
    let effectiveFacultyCode = context.facultyCode?.toUpperCase();
    let effectiveMajorCode = context.majorCode?.toUpperCase();

    if (!effectiveMajorCode && context.programCode) {
      const program = await this.programModel
        .findOne({ code: context.programCode.toUpperCase() })
        .lean()
        .exec();
      if (program) {
        effectiveMajorCode = program.majorCode.toUpperCase();
        effectiveFacultyCode = effectiveFacultyCode ?? program.facultyCode.toUpperCase();
      }
    }

    if (!effectiveFacultyCode && effectiveMajorCode) {
      const major = await this.majorModel.findOne({ code: effectiveMajorCode }).lean().exec();
      if (major) {
        effectiveFacultyCode = major.facultyCode.toUpperCase();
      }
    }

    const hasTargetScope = Boolean(
      effectiveFacultyCode ||
      effectiveMajorCode ||
      context.programCode ||
      context.studentId ||
      context.ownerId ||
      context.targetUserId,
    );
    if (!hasTargetScope) {
      // General catalog resources without specific scope targets are permitted
      return true;
    }

    for (const scope of userScopes) {
      if (scope.scopeType === 'FACULTY') {
        if (effectiveFacultyCode && effectiveFacultyCode === scope.scopeId) {
          return true;
        }
      } else if (scope.scopeType === 'MAJOR') {
        if (effectiveMajorCode && effectiveMajorCode === scope.scopeId) {
          return true;
        }
      } else if (scope.scopeType === 'PROGRAM') {
        if (context.programCode && context.programCode.toUpperCase() === scope.scopeId) {
          return true;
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
    if (!activeDelegation) {
      return {
        allowed: false,
        effectivePermissions: [],
        reason: `Người phụ trách chưa được ủy quyền trên tài nguyên ${context.programCode ?? context.majorCode}`,
      };
    }

    // Apply Intersection Rule: delegation.permissions ⊆ basePermissions
    const effective = calculateEffectivePermissions(basePermissions, activeDelegation.permissions);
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
}
