import type { Model } from 'mongoose';

import {
  REFERENCE_CACHE_KEYS,
  type ReferenceCacheService,
} from '../common/cache/reference-cache.service';
import {
  type FacultyDocument,
  flattenFacultyMajors,
  type MajorRecord,
} from '../programs/schemas/faculty.schema';
import type { ProgramDocument } from '../programs/schemas/program.schema';
import type { AuthUser } from './auth.types';
import type { AccessEvaluationResult, ResourceContext } from './authorization-engine.service';
import type { UserScopeAssignment } from './rbac.types';

export async function findMajorRecordByCode(
  facultyModel: Model<FacultyDocument>,
  referenceCache: ReferenceCacheService | undefined,
  majorCode: string,
): Promise<MajorRecord | null> {
  const normalized = majorCode.toUpperCase();
  if (referenceCache) {
    const faculties = await referenceCache.getOrSet(REFERENCE_CACHE_KEYS.FACULTIES_ALL, () =>
      facultyModel.find().sort({ code: 1 }).lean().exec(),
    );
    return flattenFacultyMajors(faculties).find((m) => m.code.toUpperCase() === normalized) ?? null;
  }
  const faculty = await facultyModel.findOne({ 'majors.code': normalized }).lean().exec();
  if (!faculty) {
    return null;
  }
  return flattenFacultyMajors([faculty]).find((m) => m.code.toUpperCase() === normalized) ?? null;
}

export async function evaluateHierarchicalScope(
  programModel: Model<ProgramDocument>,
  findMajorByCode: (code: string) => Promise<MajorRecord | null>,
  userScopes: UserScopeAssignment[],
  context?: ResourceContext,
  user?: AuthUser,
): Promise<boolean> {
  if (!context) {
    return true;
  }

  if (userScopes.some((s) => s.scopeType === 'ALL')) {
    return true;
  }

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

  let effectiveFacultyCode = context.facultyCode?.toUpperCase();
  let effectiveMajorCode = context.majorCode?.toUpperCase();

  if (context.programId) {
    const program = await programModel.findById(context.programId).lean().exec();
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
    const program = await programModel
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
    const major = await findMajorByCode(effectiveMajorCode);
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
        const majorDoc = await findMajorByCode(scope.scopeId);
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
        const progDoc = await programModel.findOne({ code: scope.scopeId }).lean().exec();
        if (progDoc) {
          if (effectiveMajorCode && progDoc.majorCode?.toUpperCase() === effectiveMajorCode) {
            return true;
          }
          if (effectiveFacultyCode && progDoc.facultyCode?.toUpperCase() === effectiveFacultyCode) {
            return true;
          }
        }
      }
    }
  }

  return false;
}

export function evaluateOwnershipPolicy(user: AuthUser, context?: ResourceContext): boolean {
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

export async function evaluateCoordinatorDelegation(
  programModel: Model<ProgramDocument>,
  user: AuthUser,
  context: ResourceContext | undefined,
  basePermissions: string[],
): Promise<AccessEvaluationResult> {
  if (!context?.programCode && !context?.majorCode) {
    return { allowed: true, effectivePermissions: basePermissions };
  }

  const normalizedMajor = context.majorCode?.toUpperCase();
  const userMajors = (user.majorCodes ?? []).map((m) => m.toUpperCase());
  const userFaculties = (user.facultyCodes ?? []).map((f) => f.toUpperCase());

  if (normalizedMajor && userMajors.includes(normalizedMajor)) {
    return { allowed: true, effectivePermissions: basePermissions };
  }

  if (context.programCode) {
    const normalizedProgram = context.programCode.toUpperCase();
    const program = await programModel.findOne({ code: normalizedProgram }).lean().exec();
    if (program) {
      const isAssigned =
        (user.programIds && program._id && user.programIds.includes(program._id.toString())) ||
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
