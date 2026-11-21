import type { Model } from 'mongoose';

import type { ApplicationEntity } from '../../achievements/schemas/application.schema';
import type { AuthUser, RoleCode } from '../../auth/auth.types';
import type { ProgramEnrollmentEntity } from '../../enrollments/schemas/program-enrollment.schema';
import type { ProgramEntity } from '../../programs/schemas/program.schema';

const GLOBAL_READ_ROLES = new Set<RoleCode>([
  'SYSTEM_ADMINISTRATOR',
  'SCHOOL_LEADERSHIP',
  'ACADEMIC_AFFAIRS_REPRESENTATIVE',
]);

const CYCLE_MANAGER_ROLES = new Set<RoleCode>([
  'SYSTEM_ADMINISTRATOR',
  'MAJOR_HEAD',
  'KSTN_PROGRAM_COORDINATOR',
  'FACULTY_LEADERSHIP_REPRESENTATIVE',
]);

const STAFF_ROLES = new Set<RoleCode>([
  'SYSTEM_ADMINISTRATOR',
  'SCHOOL_LEADERSHIP',
  'ACADEMIC_AFFAIRS_REPRESENTATIVE',
  'FACULTY_ADMINISTRATOR',
  'FACULTY_LEADERSHIP_REPRESENTATIVE',
  'MAJOR_HEAD',
  'KSTN_PROGRAM_COORDINATOR',
]);

export interface CalendarScopeModels {
  programs: Model<ProgramEntity>;
  enrollments: Model<ProgramEnrollmentEntity>;
  applications: Model<ApplicationEntity>;
}

export interface ResolvedCycleScope {
  filter: Record<string, unknown> | null;
  programNameById: Map<string, string>;
}

function buildStaffProgramClauses(user: AuthUser): Array<Record<string, unknown>> {
  const roles = user.roleCodes ?? [];
  const facultyCodes = user.facultyCodes ?? [];
  const majorCodes = user.majorCodes ?? [];
  const programIds = user.programIds ?? [];
  const clauses: Array<Record<string, unknown>> = [];

  if (
    (roles.includes('FACULTY_ADMINISTRATOR') ||
      roles.includes('FACULTY_LEADERSHIP_REPRESENTATIVE')) &&
    facultyCodes.length > 0
  ) {
    clauses.push({ facultyCode: { $in: facultyCodes } });
  }

  if (roles.includes('MAJOR_HEAD') && majorCodes.length > 0) {
    clauses.push({ majorCode: { $in: majorCodes } });
  }

  if (roles.includes('KSTN_PROGRAM_COORDINATOR')) {
    if (majorCodes.length > 0) {
      clauses.push({ majorCode: { $in: majorCodes } });
    }
    if (programIds.length > 0) {
      clauses.push({ _id: { $in: programIds } });
    }
    if (!majorCodes.length && !programIds.length && facultyCodes.length > 0) {
      clauses.push({ facultyCode: { $in: facultyCodes } });
    }
  }

  return clauses;
}

function buildActiveRecruitmentProgramQuery(user: AuthUser): Record<string, unknown> {
  const majorCodes = user.majorCodes ?? [];
  const facultyCodes = user.facultyCodes ?? [];
  if (majorCodes.length > 0 && facultyCodes.length > 0) {
    return {
      status: 'ACTIVE',
      $or: [{ majorCode: { $in: majorCodes } }, { facultyCode: { $in: facultyCodes } }],
    };
  }
  if (majorCodes.length > 0) {
    return { status: 'ACTIVE', majorCode: { $in: majorCodes } };
  }
  if (facultyCodes.length > 0) {
    return { status: 'ACTIVE', facultyCode: { $in: facultyCodes } };
  }
  return { status: 'ACTIVE' };
}

/**
 * Resolves the MongoDB cycle filter and known program names visible to `user`.
 * Returns `filter: null` when the user has no matching cycles/programs in scope.
 */
export async function resolveUserCycleFilter(
  user: AuthUser,
  models: CalendarScopeModels,
): Promise<ResolvedCycleScope> {
  const roles = user.roleCodes ?? [];
  const programNameById = new Map<string, string>();
  const hasStaffRole = roles.some((role) => STAFF_ROLES.has(role));

  if (hasStaffRole) {
    const canSeeDrafts = roles.some((role) => CYCLE_MANAGER_ROLES.has(role));
    const allowedStatuses = canSeeDrafts
      ? ['DRAFT', 'IN_PROGRESS', 'ENDED']
      : ['IN_PROGRESS', 'ENDED'];

    if (roles.some((role) => GLOBAL_READ_ROLES.has(role))) {
      return { filter: { status: { $in: allowedStatuses } }, programNameById };
    }

    const clauses = buildStaffProgramClauses(user);
    if (!clauses.length) {
      return { filter: null, programNameById };
    }

    const matchedPrograms = await models.programs
      .find(clauses.length === 1 ? clauses[0] : { $or: clauses })
      .select('_id name')
      .lean()
      .exec();

    if (!matchedPrograms.length) {
      return { filter: null, programNameById };
    }

    const allowedProgramIds: string[] = [];
    for (const program of matchedPrograms) {
      const id = String(program._id);
      allowedProgramIds.push(id);
      if (program.name) {
        programNameById.set(id, program.name);
      }
    }

    return {
      filter: { programId: { $in: allowedProgramIds }, status: { $in: allowedStatuses } },
      programNameById,
    };
  }

  if (roles.includes('STUDENT')) {
    const [apps, enrollments, openPrograms] = await Promise.all([
      models.applications.find({ studentId: user.id }).select('evaluationCycleId').lean().exec(),
      models.enrollments
        .find({ studentId: user.id, status: { $in: ['ACTIVE', 'COMPLETED'] } })
        .select('programId')
        .lean()
        .exec(),
      models.programs
        .find(buildActiveRecruitmentProgramQuery(user))
        .select('_id name')
        .lean()
        .exec(),
    ]);

    const appliedCycleIds = Array.from(
      new Set(apps.map((app) => app.evaluationCycleId).filter(Boolean)),
    );
    const enrolledProgramIds = Array.from(
      new Set(enrollments.map((enrollment) => enrollment.programId).filter(Boolean)),
    );
    const openProgramIds: string[] = [];
    for (const program of openPrograms) {
      const id = String(program._id);
      openProgramIds.push(id);
      if (program.name) {
        programNameById.set(id, program.name);
      }
    }

    const orClauses: Array<Record<string, unknown>> = [];
    if (appliedCycleIds.length > 0) {
      orClauses.push({ _id: { $in: appliedCycleIds }, status: { $in: ['IN_PROGRESS', 'ENDED'] } });
    }
    if (enrolledProgramIds.length > 0) {
      orClauses.push({
        programId: { $in: enrolledProgramIds },
        status: { $in: ['IN_PROGRESS', 'ENDED'] },
      });
    }
    if (openProgramIds.length > 0) {
      orClauses.push({
        programId: { $in: openProgramIds },
        status: 'IN_PROGRESS',
        type: { $in: ['ADMISSION', 'SUPPLEMENTARY_RECRUITMENT'] },
      });
    }

    if (!orClauses.length) {
      return { filter: null, programNameById };
    }

    return {
      filter: orClauses.length === 1 ? orClauses[0] : { $or: orClauses },
      programNameById,
    };
  }

  // Fallback for minimal/legacy caller identities without explicit roleCodes
  return { filter: { status: { $in: ['IN_PROGRESS', 'ENDED'] } }, programNameById };
}
