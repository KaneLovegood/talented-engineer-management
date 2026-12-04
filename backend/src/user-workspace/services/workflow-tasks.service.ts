import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';

import { ApplicationEntity } from '../../achievements/schemas/application.schema';
import { EvaluationCycleEntity } from '../../achievements/schemas/program-cycle.schema';
import type { AuthUser, RoleCode } from '../../auth/auth.types';
import { ProgramEnrollmentEntity } from '../../enrollments/schemas/program-enrollment.schema';
import { getProgramClasses, ProgramEntity } from '../../programs/schemas/program.schema';
import type { TaskResponse } from '../user-workspace.types';
import {
  buildAcademicAffairsPipeline,
  buildRectorPipeline,
  buildUnitPipeline,
  type CycleAppStats,
  type LeanCycle,
  type LeanProgram,
} from './workflow-tasks-builder';

interface LeanApplication {
  attemptNumber?: number;
  evaluationCycleId: string;
  status: string;
  studentId: string;
}

/**
 * Derives live, sequential workflow tasks per program from authoritative domain state
 * (Programs -> EvaluationCycles -> Applications -> Proposals -> Class Announcements).
 * Guaranteed zero stale/zombie tasks while preserving a full ordered pipeline per program.
 */
@Injectable()
export class WorkflowTasksService {
  constructor(
    @InjectModel(ProgramEntity.name)
    private readonly programs: Model<ProgramEntity>,
    @InjectModel(EvaluationCycleEntity.name)
    private readonly cycles: Model<EvaluationCycleEntity>,
    @InjectModel(ApplicationEntity.name)
    private readonly applications: Model<ApplicationEntity>,
    @InjectModel(ProgramEnrollmentEntity.name)
    private readonly enrollments: Model<ProgramEnrollmentEntity>,
  ) {}

  async listForUser(user: AuthUser): Promise<TaskResponse[]> {
    const roles = new Set<RoleCode>(user.roleCodes ?? []);
    if (roles.has('STUDENT') && roles.size === 1) {
      return [];
    }

    const isSystemAdmin = roles.has('SYSTEM_ADMINISTRATOR');
    const isAcademicAffairs =
      roles.has('ACADEMIC_AFFAIRS_REPRESENTATIVE') &&
      !isSystemAdmin &&
      !roles.has('SCHOOL_LEADERSHIP');
    const isSchoolLeadership = roles.has('SCHOOL_LEADERSHIP') && !isSystemAdmin;
    const isUnitManager =
      isSystemAdmin ||
      roles.has('MAJOR_HEAD') ||
      roles.has('KSTN_PROGRAM_COORDINATOR') ||
      roles.has('FACULTY_LEADERSHIP_REPRESENTATIVE');

    if (!isUnitManager && !isAcademicAffairs && !isSchoolLeadership) {
      return [];
    }

    const programFilter = this.buildProgramScopeFilter(
      user,
      isSystemAdmin || isAcademicAffairs || isSchoolLeadership,
    );
    if (!programFilter) {
      return [];
    }

    const rawPrograms = (await this.programs
      .find(programFilter)
      .select('_id code name majorCode facultyCode status classes createdAt')
      .sort({ createdAt: -1 })
      .lean()
      .exec()) as unknown as LeanProgram[];

    if (rawPrograms.length === 0) {
      return [];
    }

    const programIds = rawPrograms.map((p) => String(p._id));
    const [rawCycles, rawEnrollments] = await Promise.all([
      this.cycles
        .find({ deletedAt: null, programId: { $in: programIds } })
        .select('_id name programId status roundNumber reviewEndAt proposal createdAt updatedAt')
        .sort({ updatedAt: -1, createdAt: -1 })
        .lean()
        .exec() as unknown as Promise<LeanCycle[]>,
      this.enrollments
        .find({ classId: { $ne: null }, programId: { $in: programIds }, status: 'ACTIVE' })
        .select('programId classId')
        .lean()
        .exec(),
    ]);

    const cyclesByProgram = new Map<string, LeanCycle[]>();
    for (const cycle of rawCycles) {
      const pid = String(cycle.programId);
      const list = cyclesByProgram.get(pid) ?? [];
      list.push({ ...cycle, _id: String(cycle._id), programId: pid });
      cyclesByProgram.set(pid, list);
    }

    const activeCycleIds = Array.from(cyclesByProgram.values())
      .map((list) => this.pickPrimaryCycle(list))
      .filter((c): c is LeanCycle => Boolean(c))
      .map((c) => c._id);

    const appStatsByCycle = await this.computeCycleAppStats(activeCycleIds);

    const enrollmentCountByProgram = new Map<string, number>();
    const enrolledClassByProgram = new Map<string, string>();
    for (const enr of rawEnrollments) {
      const pid = String(enr.programId);
      enrollmentCountByProgram.set(pid, (enrollmentCountByProgram.get(pid) ?? 0) + 1);
      if (!enrolledClassByProgram.has(pid) && enr.classId) {
        enrolledClassByProgram.set(pid, String(enr.classId));
      }
    }

    const results: TaskResponse[] = [];
    for (const rawProgram of rawPrograms) {
      const program: LeanProgram = { ...rawProgram, _id: String(rawProgram._id) };
      const programCycles = cyclesByProgram.get(program._id) ?? [];
      const primaryCycle = this.pickPrimaryCycle(programCycles);
      const classes = getProgramClasses(program);
      const enrolledClassId = enrolledClassByProgram.get(program._id) ?? null;
      const primaryClass =
        (enrolledClassId ? classes.find((c) => String(c._id) === enrolledClassId) : null) ??
        classes[0] ??
        null;

      if (isSchoolLeadership) {
        results.push(...buildRectorPipeline(program, primaryCycle, primaryClass));
      } else if (isAcademicAffairs) {
        results.push(...buildAcademicAffairsPipeline(program, primaryCycle, primaryClass));
      } else {
        const appStats = primaryCycle
          ? (appStatsByCycle.get(primaryCycle._id) ?? {
              approvedOrAssignedCount: 0,
              pendingCount: 0,
            })
          : { approvedOrAssignedCount: 0, pendingCount: 0 };
        const enrolledCount = enrollmentCountByProgram.get(program._id) ?? 0;
        const canCreateCycle =
          isSystemAdmin ||
          roles.has('MAJOR_HEAD') ||
          Boolean(user.permissions?.includes('PROGRAM_CYCLE_CREATE'));
        const canAnnounceClass =
          isSystemAdmin || roles.has('MAJOR_HEAD') || roles.has('KSTN_PROGRAM_COORDINATOR');

        results.push(
          ...buildUnitPipeline({
            appStats,
            canAnnounceClass,
            canCreateCycle,
            enrolledCount,
            isSystemAdmin,
            primaryClass,
            primaryCycle,
            program,
          }),
        );
      }
    }

    return results;
  }

  private buildProgramScopeFilter(
    user: AuthUser,
    isGlobal: boolean,
  ): Record<string, unknown> | null {
    const baseStatus = { status: { $in: ['DRAFT', 'ACTIVE'] } };
    if (isGlobal) {
      return baseStatus;
    }

    const roles = user.roleCodes ?? [];
    const clauses: Array<Record<string, unknown>> = [];
    const majorCodes = user.majorCodes ?? [];
    const facultyCodes = user.facultyCodes ?? [];
    const programIds = user.programIds ?? [];

    if (roles.includes('FACULTY_LEADERSHIP_REPRESENTATIVE') && facultyCodes.length > 0) {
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

    if (clauses.length === 0) {
      return null;
    }
    return { ...baseStatus, ...(clauses.length === 1 ? clauses[0] : { $or: clauses }) };
  }

  private pickPrimaryCycle(cycles: LeanCycle[]): LeanCycle | null {
    if (cycles.length === 0) {
      return null;
    }
    const pendingProposal = cycles.find(
      (c) => c.proposal?.status && c.proposal.status !== 'DRAFT',
    );
    const inProgress = cycles.find((c) => c.status === 'IN_PROGRESS');
    const draft = cycles.find((c) => c.status === 'DRAFT');
    return inProgress ?? pendingProposal ?? draft ?? cycles[0];
  }

  private async computeCycleAppStats(cycleIds: string[]): Promise<Map<string, CycleAppStats>> {
    const map = new Map<string, CycleAppStats>();
    if (cycleIds.length === 0) {
      return map;
    }

    const apps = (await this.applications
      .find({ evaluationCycleId: { $in: cycleIds }, status: { $ne: 'DRAFT' } })
      .select('evaluationCycleId studentId attemptNumber status')
      .lean()
      .exec()) as unknown as LeanApplication[];

    // Keep highest attemptNumber per (cycleId, studentId)
    const latestByStudent = new Map<string, LeanApplication>();
    for (const app of apps) {
      const key = `${app.evaluationCycleId}:${app.studentId}`;
      const existing = latestByStudent.get(key);
      if (!existing || (app.attemptNumber ?? 1) >= (existing.attemptNumber ?? 1)) {
        latestByStudent.set(key, app);
      }
    }

    for (const app of latestByStudent.values()) {
      const cid = String(app.evaluationCycleId);
      const stats = map.get(cid) ?? { approvedOrAssignedCount: 0, pendingCount: 0 };
      if (app.status === 'PENDING') {
        stats.pendingCount += 1;
      } else if (
        app.status === 'APPROVED' ||
        app.status === 'CLASS_ASSIGNED' ||
        app.status === 'CONTINUED' ||
        app.status === 'COMPLETED'
      ) {
        stats.approvedOrAssignedCount += 1;
      }
      map.set(cid, stats);
    }

    return map;
  }
}
