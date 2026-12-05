import type { Model } from 'mongoose';

import type { EvaluationCycleDocument } from '../../achievements/schemas/program-cycle.schema';
import type { AuthUser } from '../../auth/auth.types';
import type { AuthUserDocument } from '../../auth/schemas/auth-user.schema';
import type { ProgramEnrollmentDocument } from '../../enrollments/schemas/program-enrollment.schema';
import {
  getPendingActionStatusesForUser,
  isAcademicAffairsUser,
  isSchoolLeadershipUser,
} from '../../programs/program-pending-actions.service';
import type { FacultyDocument } from '../../programs/schemas/faculty.schema';
import { getProgramClasses, type ProgramDocument } from '../../programs/schemas/program.schema';

const NON_DRAFT_PROPOSAL_STATUSES = [
  'SUBMITTED_TO_ACADEMIC_AFFAIRS',
  'SUBMITTED_TO_RECTOR',
  'WAITING_ACADEMIC_AFFAIRS_RETURN',
  'APPROVED_BY_RECTOR',
  'REJECTED',
] as const;

export interface ProposalQueueItem {
  academicAffairsNotes: string | null;
  academicAffairsReturnNotes: string | null;
  academicAffairsReturnedAt: string | null;
  academicAffairsReviewedAt: string | null;
  academicAffairsReviewedByName: string | null;
  academicYear: string;
  cycleId: string;
  cycleName: string;
  cycleStatus: string;
  cycleType: string;
  entryCohortCode: string | null;
  facultyCode: string;
  facultyName: string;
  majorCode: string;
  primaryClassCode: string | null;
  primaryClassId: string | null;
  primaryClassName: string | null;
  programCode: string;
  programId: string;
  programName: string;
  proposalNotes: string | null;
  proposalStatus: string;
  proposedAt: string | null;
  proposedByName: string | null;
  proposedCount: number;
  quota: number | null;
  rectorDecision: string | null;
  rectorDecisionNo: string | null;
  rectorNotes: string | null;
  rectorReviewedAt: string | null;
  requiresMyAction: boolean;
  roundNumber: number;
  updatedAt: string;
}

export interface ProposalQueueResponse {
  items: ProposalQueueItem[];
  pendingActionCount: number;
}

function canReadProgramForProposals(user: AuthUser, program: ProgramDocument): boolean {
  if (
    user.roleCodes.includes('SYSTEM_ADMINISTRATOR') ||
    user.roleCodes.includes('SCHOOL_LEADERSHIP') ||
    user.roleCodes.includes('ACADEMIC_AFFAIRS_REPRESENTATIVE') ||
    Boolean(user.permissions?.includes('PROPOSAL_APPROVE')) ||
    Boolean(user.permissions?.includes('PROGRAM_APPROVE'))
  ) {
    return true;
  }
  if (
    user.roleCodes.some(
      (role) => role === 'FACULTY_ADMINISTRATOR' || role === 'FACULTY_LEADERSHIP_REPRESENTATIVE',
    ) &&
    user.facultyCodes.includes(program.facultyCode)
  ) {
    return true;
  }
  if (user.roleCodes.includes('MAJOR_HEAD') && user.majorCodes.includes(program.majorCode)) {
    return true;
  }
  if (
    user.roleCodes.includes('KSTN_PROGRAM_COORDINATOR') &&
    (user.programIds.includes(String(program._id)) || user.majorCodes.includes(program.majorCode))
  ) {
    return true;
  }
  return false;
}

function getActionStatusesForInbox(user: AuthUser): Set<string> {
  if (user.roleCodes.includes('SYSTEM_ADMINISTRATOR')) {
    return new Set([
      'SUBMITTED_TO_ACADEMIC_AFFAIRS',
      'SUBMITTED_TO_RECTOR',
      'WAITING_ACADEMIC_AFFAIRS_RETURN',
    ]);
  }
  const roleStatuses = getPendingActionStatusesForUser(user);
  if (roleStatuses.length > 0) {
    return new Set(roleStatuses);
  }
  if (!isAcademicAffairsUser(user) && !isSchoolLeadershipUser(user)) {
    return new Set(['REJECTED']);
  }
  return new Set();
}

/** Danh sách toàn bộ tờ trình xét duyệt trong phạm vi quyền đọc của người dùng. */
export class CycleProposalList {
  constructor(
    private readonly cycleModel: Model<EvaluationCycleDocument>,
    private readonly programModel: Model<ProgramDocument>,
    private readonly facultyModel: Model<FacultyDocument>,
    private readonly authUserModel: Model<AuthUserDocument>,
    private readonly enrollmentModel: Model<ProgramEnrollmentDocument>,
  ) {}

  async listCycleProposals(user: AuthUser): Promise<ProposalQueueResponse> {
    const cycles = await this.cycleModel
      .find({
        deletedAt: null,
        'proposal.status': { $in: [...NON_DRAFT_PROPOSAL_STATUSES] },
      })
      .sort({ updatedAt: -1 })
      .lean()
      .exec();

    if (cycles.length === 0) {
      return { items: [], pendingActionCount: 0 };
    }

    const programIds = Array.from(new Set(cycles.map((c) => String(c.programId)).filter(Boolean)));
    const programs = await this.programModel
      .find({ _id: { $in: programIds } })
      .lean()
      .exec();

    const accessibleProgramMap = new Map<string, ProgramDocument>();
    for (const program of programs) {
      if (canReadProgramForProposals(user, program as ProgramDocument)) {
        accessibleProgramMap.set(String(program._id), program as ProgramDocument);
      }
    }

    const visibleCycles = cycles.filter((c) => accessibleProgramMap.has(String(c.programId)));
    if (visibleCycles.length === 0) {
      return { items: [], pendingActionCount: 0 };
    }

    const facultyCodes = Array.from(
      new Set(
        Array.from(accessibleProgramMap.values())
          .map((p) => p.facultyCode)
          .filter(Boolean),
      ),
    );
    const staffIds = Array.from(
      new Set(
        visibleCycles
          .flatMap((c) => [
            c.proposal?.proposedByUserId,
            c.proposal?.academicAffairsReviewedByUserId,
          ])
          .filter((id): id is string => typeof id === 'string' && id.length > 0),
      ),
    );
    const visibleProgramIds = Array.from(accessibleProgramMap.keys());

    const [faculties, staffUsers, enrollments] = await Promise.all([
      facultyCodes.length
        ? this.facultyModel
            .find({ code: { $in: facultyCodes } })
            .select({ code: 1, name: 1 })
            .lean()
            .exec()
        : Promise.resolve([]),
      staffIds.length
        ? this.authUserModel
            .find({ _id: { $in: staffIds } })
            .select({ _id: 1, name: 1 })
            .lean()
            .exec()
        : Promise.resolve([]),
      this.enrollmentModel
        .find({ classId: { $ne: null }, programId: { $in: visibleProgramIds }, status: 'ACTIVE' })
        .select({ classId: 1, programId: 1 })
        .lean()
        .exec(),
    ]);

    const facultyNameByCode = new Map(faculties.map((f) => [f.code, f.name]));
    const staffNameById = new Map(staffUsers.map((u) => [String(u._id), u.name]));
    const primaryClassIdByProgram = new Map<string, string>();
    for (const enrollment of enrollments) {
      const pid = String(enrollment.programId ?? '');
      const cid = enrollment.classId ? String(enrollment.classId) : null;
      if (pid && cid && !primaryClassIdByProgram.has(pid)) {
        primaryClassIdByProgram.set(pid, cid);
      }
    }

    const actionStatuses = getActionStatusesForInbox(user);

    const items: ProposalQueueItem[] = visibleCycles.map((cycle) => {
      const program = accessibleProgramMap.get(String(cycle.programId))!;
      const classes = getProgramClasses(program);
      const enrolledClassId = primaryClassIdByProgram.get(String(program._id)) ?? null;
      const primaryClass =
        (enrolledClassId ? classes.find((c) => String(c._id) === enrolledClassId) : null) ??
        classes[0] ??
        null;
      const proposal = cycle.proposal;
      const status = proposal?.status ?? 'DRAFT';
      const toIso = (d?: Date | string | null) => (d ? new Date(d).toISOString() : null);

      return {
        academicAffairsNotes: proposal?.academicAffairsNotes || null,
        academicAffairsReturnNotes: proposal?.academicAffairsReturnNotes || null,
        academicAffairsReturnedAt: toIso(proposal?.academicAffairsReturnedAt),
        academicAffairsReviewedAt: toIso(proposal?.academicAffairsReviewedAt),
        academicAffairsReviewedByName: proposal?.academicAffairsReviewedByUserId
          ? (staffNameById.get(proposal.academicAffairsReviewedByUserId) ?? null)
          : null,
        academicYear: cycle.academicYear ?? '',
        cycleId: String(cycle._id),
        cycleName: cycle.name ?? '',
        cycleStatus: cycle.status,
        cycleType: cycle.type ?? 'ADMISSION',
        entryCohortCode: program.entryCohortCode ?? null,
        facultyCode: program.facultyCode ?? '',
        facultyName:
          facultyNameByCode.get(program.facultyCode) ??
          (program.facultyCode ? `Khoa ${program.facultyCode}` : ''),
        majorCode: program.majorCode ?? '',
        primaryClassCode: primaryClass?.code ?? null,
        primaryClassId: primaryClass ? String(primaryClass._id) : null,
        primaryClassName: primaryClass?.name ?? null,
        programCode: program.code ?? '',
        programId: String(program._id),
        programName: program.name ?? '',
        proposalNotes: proposal?.proposalNotes || null,
        proposalStatus: status,
        proposedAt: toIso(proposal?.proposedAt),
        proposedByName: proposal?.proposedByUserId
          ? (staffNameById.get(proposal.proposedByUserId) ?? null)
          : null,
        proposedCount: Array.isArray(proposal?.proposedCandidateIds)
          ? proposal.proposedCandidateIds.length
          : 0,
        quota: typeof cycle.quota === 'number' ? cycle.quota : null,
        rectorDecision: proposal?.rectorDecision || null,
        rectorDecisionNo: proposal?.rectorDecisionNo || null,
        rectorNotes: proposal?.rectorNotes || null,
        rectorReviewedAt: toIso(proposal?.rectorReviewedAt),
        requiresMyAction: actionStatuses.has(status),
        roundNumber: cycle.roundNumber ?? 1,
        updatedAt: toIso((cycle as any).updatedAt) ?? new Date().toISOString(),
      };
    });

    items.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());

    const pendingActionCount = items.filter((item) => item.requiresMyAction).length;
    return { items, pendingActionCount };
  }
}
