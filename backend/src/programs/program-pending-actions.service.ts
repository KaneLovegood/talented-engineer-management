import { Injectable, Optional } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';

import {
  type EvaluationCycleDocument,
  EvaluationCycleEntity,
} from '../achievements/schemas/program-cycle.schema';
import type { AuthUser } from '../auth/auth.types';
import {
  type ProgramEnrollmentDocument,
  ProgramEnrollmentEntity,
} from '../enrollments/schemas/program-enrollment.schema';

export const ACADEMIC_AFFAIRS_ACTION_STATUSES = [
  'SUBMITTED_TO_ACADEMIC_AFFAIRS',
  'WAITING_ACADEMIC_AFFAIRS_RETURN',
] as const;

export const RECTOR_ACTION_STATUSES = ['SUBMITTED_TO_RECTOR'] as const;

export type AcademicAffairsActionStatus = (typeof ACADEMIC_AFFAIRS_ACTION_STATUSES)[number];
export type RectorActionStatus = (typeof RECTOR_ACTION_STATUSES)[number];
export type ProgramPendingActionStatus = AcademicAffairsActionStatus | RectorActionStatus;

export interface PendingAcademicAffairsAction {
  cycleId: string;
  cycleName: string;
  primaryClassId?: string | null;
  status: ProgramPendingActionStatus;
}

function hasProposalApprovePermission(user: AuthUser): boolean {
  return Boolean(
    user.permissions?.includes('PROPOSAL_APPROVE') || user.permissions?.includes('PROGRAM_APPROVE'),
  );
}

/**
 * Returns true for Academic Affairs users (excluding School Leadership and System Admin,
 * who also carry `PROPOSAL_APPROVE` in their permission set).
 */
export function isAcademicAffairsUser(user: AuthUser): boolean {
  if (
    user.roleCodes.includes('SCHOOL_LEADERSHIP') ||
    user.roleCodes.includes('SYSTEM_ADMINISTRATOR')
  ) {
    return false;
  }
  if (Array.isArray(user.permissions)) {
    return hasProposalApprovePermission(user);
  }
  return user.roleCodes.includes('ACADEMIC_AFFAIRS_REPRESENTATIVE');
}

/**
 * Returns true for pure School Leadership users (excluding System Admin).
 */
export function isSchoolLeadershipUser(user: AuthUser): boolean {
  if (
    !user.roleCodes.includes('SCHOOL_LEADERSHIP') ||
    user.roleCodes.includes('SYSTEM_ADMINISTRATOR')
  ) {
    return false;
  }
  if (Array.isArray(user.permissions)) {
    return hasProposalApprovePermission(user);
  }
  return true;
}

/**
 * Returns the proposal statuses that require immediate attention from `user`
 * on the `/dashboard/programs` list.
 */
export function getPendingActionStatusesForUser(
  user: AuthUser,
): readonly ProgramPendingActionStatus[] {
  if (isAcademicAffairsUser(user)) {
    return ACADEMIC_AFFAIRS_ACTION_STATUSES;
  }
  if (isSchoolLeadershipUser(user)) {
    return RECTOR_ACTION_STATUSES;
  }
  return [];
}

@Injectable()
export class ProgramPendingActionsService {
  constructor(
    @InjectModel(EvaluationCycleEntity.name)
    private readonly cycleModel: Model<EvaluationCycleDocument>,
    @Optional()
    @InjectModel(ProgramEnrollmentEntity.name)
    private readonly enrollmentModel?: Model<ProgramEnrollmentDocument>,
  ) {}

  /**
   * Finds every non-deleted cycle currently awaiting an action matching `statuses`,
   * keyed by `programId` (most recently updated cycle wins per program) along with
   * a primary enrolled `classId` so reviewers can jump straight to the class roster.
   */
  async findPendingActionsByProgramId(
    statuses: readonly ProgramPendingActionStatus[] = ACADEMIC_AFFAIRS_ACTION_STATUSES,
  ): Promise<Map<string, PendingAcademicAffairsAction>> {
    if (statuses.length === 0) {
      return new Map();
    }
    const allowedStatuses = new Set<string>(statuses);
    const cycles = await this.cycleModel
      .find({
        deletedAt: null,
        'proposal.status': { $in: [...statuses] },
      })
      .select({ _id: 1, name: 1, programId: 1, 'proposal.status': 1, updatedAt: 1 })
      .sort({ updatedAt: -1 })
      .lean()
      .exec();

    const map = new Map<string, PendingAcademicAffairsAction>();
    for (const cycle of cycles) {
      const programId = String(cycle.programId ?? '');
      const status = cycle.proposal?.status;
      if (!programId || map.has(programId) || !status || !allowedStatuses.has(status)) {
        continue;
      }
      map.set(programId, {
        cycleId: String(cycle._id),
        cycleName: cycle.name ?? '',
        primaryClassId: null,
        status: status as ProgramPendingActionStatus,
      });
    }

    if (map.size > 0 && this.enrollmentModel) {
      const programIds = Array.from(map.keys());
      const enrollments = await this.enrollmentModel
        .find({ classId: { $ne: null }, programId: { $in: programIds } })
        .select({ classId: 1, programId: 1 })
        .lean()
        .exec();

      for (const enrollment of enrollments) {
        const programId = String(enrollment.programId ?? '');
        const classId = enrollment.classId ? String(enrollment.classId) : null;
        const entry = map.get(programId);
        if (entry && !entry.primaryClassId && classId) {
          entry.primaryClassId = classId;
        }
      }
    }

    return map;
  }
}
